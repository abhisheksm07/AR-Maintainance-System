#!/usr/bin/env node
/**
 * Pure Node.js / Khronos glTF-Transform + sharp 4-Channel Procedural PBR Upgrade Pipeline
 * (Zero Blender required — 100% offline, deterministic, standard glTF 2.0 metallicRoughness!)
 *
 * Generates seamless tileable (periodic/toroidal) 4-channel PBR maps via sharp:
 *   - baseColorTexture         (sRGB JPEG q=88, 4:4:4)  — OEM hue + micro-speckle / streak / grime breakup
 *   - metallicRoughnessTexture (linear JPEG q=86, 4:4:4) — R=crevice AO, G=Roughness, B=Metallic
 *   - occlusionTexture         (bound to ORM R channel, strength=0.65 — zero extra texture bytes!)
 *   - normalTexture            (linear JPEG q=92, 4:4:4) — tangent-space GL normal from periodic Sobel gradient
 *
 * Strictly standard glTF 2.0 metallicRoughness (NO KHR_materials_clearcoat on solid industrial parts)
 * so renders match identically in Three.js ^0.160.0 GLTFLoader and Unity glTFast 6.22.0.
 *
 * Preserves EVERY exact node & mesh name (7/7 component mapping intact in Web, Mobile & Unity)
 * and keeps assets-pipeline/originals/ untouched.
 *
 * CLI flags:
 *   --size <px>        Standard material texture resolution (default: 1024)
 *   --hero-size <px>   Hero casing (body_*) texture resolution (default: 2048)
 *   --tile-scale <f>   Box-projection tile size fraction of maxExtent (default: 0.11)
 *   --dry-run          Print planned sizes & material counts without overwriting GLBs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const GLOBAL_NM = 'C:/Program Files/nodejs/node_modules/@gltf-transform/cli/node_modules';

const { NodeIO } = await import(pathToFileURL(`${GLOBAL_NM}/@gltf-transform/core/dist/index.js`).href);
const sharp = require(`${GLOBAL_NM}/sharp`);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MODELS_DIR = path.join(ROOT, 'frontend', 'public', 'assets', 'models');
const ORIG_DIR = path.join(ROOT, 'assets-pipeline', 'originals');
const OUT_BACKUP_DIR = path.join(ROOT, 'assets-pipeline', 'textured');

const REPEAT_WRAP = 10497; // glTF 2.0 / WebGL REPEAT sampler wrap mode

function getArgNum(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    const val = Number(process.argv[idx + 1]);
    if (Number.isFinite(val) && val > 0) return val;
  }
  return fallback;
}

const STD_SIZE = Math.round(getArgNum('--size', 1024));
const HERO_SIZE = Math.round(getArgNum('--hero-size', 2048));
const TILE_SCALE = getArgNum('--tile-scale', 0.11);
const DRY_RUN = process.argv.includes('--dry-run');

// Distinct authentic OEM industrial paint palettes per machine
const MACHINE_PALETTES = {
  'electric_induction_motor.glb': {
    body: [0.09, 0.34, 0.68],      // ABB Industrial Blue
    accent: [0.16, 0.21, 0.28],    // Dark slate end-shields & terminal box
    fan: [0.13, 0.15, 0.18]        // Matte black polyamide cooling fan
  },
  'centrifugal_process_pump.glb': {
    body: [0.04, 0.42, 0.48],      // KSB Process Teal
    accent: [0.18, 0.25, 0.34],    // Drive motor & bearing housing navy-grey
    fan: [0.13, 0.15, 0.18]
  },
  'rotary_screw_compressor.glb': {
    body: [0.23, 0.30, 0.38],      // Atlas Slate crankcase
    accent: [0.10, 0.38, 0.66],    // Bright industrial blue receiver tank
    fan: [0.15, 0.17, 0.20]
  },
  'gearbox_assy.glb': {
    body: [0.16, 0.28, 0.44],      // SEW Steel-Blue housing
    accent: [0.12, 0.18, 0.26],    // Darker inspection cover / ribs
    fan: [0.13, 0.15, 0.18]
  },
  'plate_heat_exchanger.glb': {
    body: [0.08, 0.30, 0.62],      // Alfa Laval Frame Blue
    accent: [0.05, 0.22, 0.48],    // Deep pressure plate blue
    fan: [0.13, 0.15, 0.18]
  },
  'hydraulic_cylinder.glb': {
    body: [0.82, 0.54, 0.06],      // Caterpillar Industrial Yellow-Ochre
    accent: [0.14, 0.28, 0.46],    // Dark steel-blue hydraulic reservoir & manifold
    fan: [0.13, 0.15, 0.18]
  },
  'planetary_gearbox.glb': {
    body: [0.26, 0.30, 0.36],      // Gunmetal powder-coated housing
    accent: [0.16, 0.19, 0.24],    // Dark input/output flanges
    fan: [0.13, 0.15, 0.18]
  },
  'gate_valve.glb': {
    body: [0.24, 0.27, 0.32],      // Ductile cast iron body
    accent: [0.18, 0.21, 0.25],    // Bonnet & yoke dark iron
    fan: [0.13, 0.15, 0.18]
  },
  'synchronous_alternator.glb': {
    body: [0.15, 0.22, 0.31],      // Stamford Deep Navy-Grey
    accent: [0.26, 0.31, 0.38],    // Brushed bracket / frame trim
    fan: [0.17, 0.19, 0.23]
  },
  'turbocharger.glb': {
    body: [0.68, 0.71, 0.76],      // Bead-blasted cast aluminum
    accent: [0.28, 0.22, 0.19],    // Heat-oxidized cast iron center/turbine
    fan: [0.13, 0.15, 0.18]
  }
};

function classifyPart(rawName, modelFileName) {
  const n = (rawName || '').toLowerCase();
  const slug = path.basename(modelFileName, '.glb');
  const pal = MACHINE_PALETTES[modelFileName] || {
    body: [0.17, 0.31, 0.46],
    accent: [0.22, 0.25, 0.30],
    fan: [0.13, 0.15, 0.18]
  };

  // Translucent process fluids & sight glasses (smooth non-textured specular)
  if (n.includes('hot water channel')) {
    return { key: 'fluid_hot', color: [0.92, 0.27, 0.16], alpha: 0.62, metallic: 0.0, rMin: 0.08, rMax: 0.16, pattern: null, normalStrength: 0, hero: false };
  }
  if (n.includes('cold water channel')) {
    return { key: 'fluid_cold', color: [0.05, 0.66, 0.94], alpha: 0.62, metallic: 0.0, rMin: 0.08, rMax: 0.16, pattern: null, normalStrength: 0, hero: false };
  }
  if (n.includes('hydraulic oil') || n.includes('gear oil') || n.includes('crankcase oil')) {
    return { key: 'fluid_oil', color: [0.88, 0.60, 0.10], alpha: 0.72, metallic: 0.0, rMin: 0.06, rMax: 0.14, pattern: null, normalStrength: 0, hero: false };
  }
  if (n.includes('sight glass')) {
    return { key: 'glass', color: [0.86, 0.94, 1.0], alpha: 0.34, metallic: 0.0, rMin: 0.04, rMax: 0.08, pattern: null, normalStrength: 0, hero: false };
  }

  // Enameled copper windings & coils (fine wire-ridge pattern)
  if (['coil', 'winding', 'damper', 'armature'].some((k) => n.includes(k))) {
    return {
      key: 'copper_winding',
      color: [0.86, 0.42, 0.16],
      alpha: 1,
      metallic: 0.96,
      rMin: 0.22,
      rMax: 0.38,
      pattern: 'wire_rib',
      normalStrength: 2.8,
      colorAmp: 0.14,
      grimeAmp: 0.08,
      aoStrength: 0.75,
      hero: false
    };
  }

  // Heat-oxidized cast iron turbine housing & exhaust
  if (['turbine housing', 'turbine inlet', 'turbine outlet'].some((k) => n.includes(k))) {
    return {
      key: 'inconel_cast',
      color: [0.34, 0.22, 0.17],
      alpha: 1,
      metallic: 0.72,
      rMin: 0.62,
      rMax: 0.84,
      pattern: 'sand_cast',
      normalStrength: 3.8,
      colorAmp: 0.20,
      grimeAmp: 0.16,
      aoStrength: 0.80,
      hero: true
    };
  }
  if (['turbine wheel', 'turbine blade', 'wastegate valve', 'heat shield'].some((k) => n.includes(k))) {
    return {
      key: 'inconel_machined',
      color: [0.54, 0.46, 0.38],
      alpha: 1,
      metallic: 0.95,
      rMin: 0.30,
      rMax: 0.46,
      pattern: 'brushed_linear',
      normalStrength: 1.9,
      colorAmp: 0.14,
      grimeAmp: 0.09,
      aoStrength: 0.60,
      hero: false
    };
  }

  // Machined brass & bronze hardware / bushings / valves (fine turned lathe rings)
  if (['journal bearing', 'thrust bearing', 'thrust washer', 'thrust collar', 'wear ring', 'yoke nut', 'backseat bushing', 'banjo', 'grease fitting', 'safety valve', 'check valve', 'drain valve', 'drain plug', 'level plug', 'breather', 'main output terminals', 'pressure relief valve'].some((k) => n.includes(k))) {
    return {
      key: 'bronze_brass',
      color: [0.82, 0.62, 0.24],
      alpha: 1,
      metallic: 1.0,
      rMin: 0.22,
      rMax: 0.38,
      pattern: 'lathe_rings',
      normalStrength: 1.8,
      colorAmp: 0.12,
      grimeAmp: 0.07,
      aoStrength: 0.62,
      hero: false
    };
  }

  // Vulcanized matte rubber gaskets, hoses, belts, seals (crisp stipple)
  if (['gasket', 'seal', 'packing', 'hose', 'belt', 'spider', 'wiper', 'cable gland', 'lining', 'intake air filter', 'terminal block'].some((k) => n.includes(k))) {
    return {
      key: 'rubber_matte',
      color: [0.10, 0.11, 0.13],
      alpha: 1,
      metallic: 0.0,
      rMin: 0.85,
      rMax: 0.95,
      pattern: 'rubber_stipple',
      normalStrength: 2.9,
      colorAmp: 0.16,
      grimeAmp: 0.08,
      aoStrength: 0.72,
      hero: false
    };
  }

  // Red industrial handwheel / safety yellow guards / hot & cold ports (powder-coat enamel)
  if (n.includes('handwheel')) {
    return {
      key: 'paint_red',
      color: [0.72, 0.12, 0.11],
      alpha: 1,
      metallic: 0.0,
      rMin: 0.42,
      rMax: 0.58,
      pattern: 'orange_peel',
      normalStrength: 1.6,
      colorAmp: 0.10,
      grimeAmp: 0.07,
      aoStrength: 0.60,
      hero: false
    };
  }
  if (['belt guard', 'coupling guard', 'tightening bolt cover'].some((k) => n.includes(k))) {
    return {
      key: 'paint_safety_yellow',
      color: [0.89, 0.64, 0.05],
      alpha: 1,
      metallic: 0.0,
      rMin: 0.44,
      rMax: 0.62,
      pattern: 'orange_peel',
      normalStrength: 1.5,
      colorAmp: 0.10,
      grimeAmp: 0.08,
      aoStrength: 0.62,
      hero: false
    };
  }
  if (n.includes('hot water inlet') || n.includes('hot water outlet')) {
    return {
      key: 'paint_hot_port',
      color: [0.76, 0.21, 0.14],
      alpha: 1,
      metallic: 0.0,
      rMin: 0.50,
      rMax: 0.68,
      pattern: 'orange_peel',
      normalStrength: 2.0,
      colorAmp: 0.12,
      grimeAmp: 0.09,
      aoStrength: 0.65,
      hero: false
    };
  }
  if (n.includes('cold water inlet') || n.includes('cold water outlet')) {
    return {
      key: 'paint_cold_port',
      color: [0.07, 0.42, 0.70],
      alpha: 1,
      metallic: 0.0,
      rMin: 0.50,
      rMax: 0.68,
      pattern: 'orange_peel',
      normalStrength: 2.0,
      colorAmp: 0.12,
      grimeAmp: 0.09,
      aoStrength: 0.65,
      hero: false
    };
  }

  // Polished chrome piston rods / coupling hubs (ultra-fine polish micro-scratches)
  if (['piston rod', 'coupling hub'].some((k) => n.includes(k))) {
    return {
      key: 'chrome_mirror',
      color: [0.90, 0.92, 0.95],
      alpha: 1,
      metallic: 1.0,
      rMin: 0.08,
      rMax: 0.18,
      pattern: 'polish_micro',
      normalStrength: 0.85,
      colorAmp: 0.06,
      grimeAmp: 0.03,
      aoStrength: 0.40,
      hero: false
    };
  }

  // Dark black-oxide steel bolts, nuts, studs
  if (['bolt', 'nut', 'stud', 'clamp', 'screw', 'stator core', 'exciter stator', 'lifting eye', 'lifting lug', 'rotating rectifier hub', 'oil drain flange'].some((k) => n.includes(k))) {
    return {
      key: 'fastener_dark_steel',
      color: [0.34, 0.37, 0.42],
      alpha: 1,
      metallic: 0.92,
      rMin: 0.36,
      rMax: 0.52,
      pattern: 'brushed_linear',
      normalStrength: 1.8,
      colorAmp: 0.14,
      grimeAmp: 0.10,
      aoStrength: 0.68,
      hero: false
    };
  }

  // Heavy matte sand-cast iron display stands & baseplates (MUST precede gear/shaft/motor!)
  if (['display stand', 'baseplate', 'base frame', 'base plate', 'saddle plate', 'foot'].some((k) => n.includes(k))) {
    return {
      key: 'stand_cast_iron',
      color: [0.16, 0.18, 0.21],
      alpha: 1,
      metallic: 0.18,
      rMin: 0.65,
      rMax: 0.85,
      pattern: 'sand_cast',
      normalStrength: 3.4,
      colorAmp: 0.18,
      grimeAmp: 0.14,
      aoStrength: 0.78,
      hero: false
    };
  }

  // Brushed machined stainless steel (shafts, gears, impellers, plates, rotors)
  if ([
    'shaft', 'stem', 'gear', 'pinion', 'bearing', 'key', 'tie rod', 'actuator rod',
    'piston', 'connecting rod', 'valve spool', 'valve plate', 'reed valve',
    'heat transfer plate', 'start plate', 'end plate', 'carrying bar', 'guiding bar',
    'compressor wheel', 'compressor blade', 'splitter blade', 'impeller', 'rotor',
    'flexible coupling', 'drive coupling', 'coupling disc', 'seat ring', 'wedge (gate)',
    'planet carrier', 'planet pin', 'pulley', 'discharge tube', 'unloader tube',
    'suction pipe', 'pressure pipe', 'return pipe', 'service (outlet) valve',
    'pressure gauge', 'level and temperature gauge'
  ].some((k) => n.includes(k))) {
    return {
      key: 'stainless_machined',
      color: [0.79, 0.82, 0.86],
      alpha: 1,
      metallic: 1.0,
      rMin: 0.30,
      rMax: 0.45,
      pattern: 'brushed_linear',
      normalStrength: 1.9,
      colorAmp: 0.12,
      grimeAmp: 0.06,
      aoStrength: 0.58,
      hero: false
    };
  }

  // Bead-blasted / anodized cast aluminum housings
  if (['compressor housing', 'compressor inlet', 'compressor backplate', 'intercooler', 'aftercooler', 'manifold', 'terminal box lid', 'nameplate'].some((k) => n.includes(k))) {
    return {
      key: 'aluminum_cast',
      color: [0.72, 0.75, 0.79],
      alpha: 1,
      metallic: 0.92,
      rMin: 0.38,
      rMax: 0.54,
      pattern: 'bead_blast',
      normalStrength: 2.1,
      colorAmp: 0.12,
      grimeAmp: 0.07,
      aoStrength: 0.64,
      hero: false
    };
  }

  // Matte polyamide cooling fans & fan blades
  if (['cooling fan', 'fan blade'].some((k) => n.includes(k))) {
    return {
      key: `polymer_fan_${slug}`,
      color: pal.fan,
      alpha: 1,
      metallic: 0.0,
      rMin: 0.62,
      rMax: 0.80,
      pattern: 'bead_blast',
      normalStrength: 1.8,
      colorAmp: 0.14,
      grimeAmp: 0.08,
      aoStrength: 0.66,
      hero: false
    };
  }

  // Secondary painted steel housings (end shields, terminal box, tanks, bonnets, covers)
  if ([
    'air receiver', 'oil tank', 'separator', 'end shield', 'terminal box', 'fan cover',
    'inspection cover', 'bonnet', 'yoke', 'pressure plate', 'bearing housing'
  ].some((k) => n.includes(k)) || (n.includes('motor') && !n.includes('casing') && !n.includes('housing') && !n.includes('frame') && !n.includes('pulley'))) {
    return {
      key: `accent_${slug}`,
      color: pal.accent,
      alpha: 1,
      metallic: 0.0,
      rMin: 0.48,
      rMax: 0.66,
      pattern: 'orange_peel',
      normalStrength: 2.2,
      colorAmp: 0.14,
      grimeAmp: 0.10,
      aoStrength: 0.68,
      hero: false
    };
  }

  // Primary OEM powder-coated cast iron hero casing (2048px tier!)
  return {
    key: `body_${slug}`,
    color: pal.body,
    alpha: 1,
    metallic: 0.0,
    rMin: 0.55,
    rMax: 0.75,
    pattern: 'orange_peel',
    normalStrength: 2.9,
    colorAmp: 0.15,
    grimeAmp: 0.12,
    aoStrength: 0.72,
    hero: true
  };
}

// ---------------------------------------------------------------------------
// Deterministic Seamless (Periodic / Toroidal) Procedural Noise & Height Kernels
// ---------------------------------------------------------------------------

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hash2Periodic(ix, iy, periodX, periodY, seed) {
  const x = ((ix % periodX) + periodX) % periodX;
  const y = ((iy % periodY) + periodY) % periodY;
  let h = (x * 374761393 + y * 668265263 + seed * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

/**
 * Generates a tileable grid of periodic smooth value noise into target Float32Array.
 */
function addPeriodicOctave(dst, size, freqX, freqY, weight, seed) {
  const invSize = 1 / size;
  const table = new Float32Array(freqX * freqY);
  for (let gy = 0; gy < freqY; gy++) {
    const row = gy * freqX;
    for (let gx = 0; gx < freqX; gx++) {
      table[row + gx] = hash2Periodic(gx, gy, freqX, freqY, seed);
    }
  }

  for (let y = 0; y < size; y++) {
    const fy = y * invSize * freqY;
    const y0 = Math.floor(fy) % freqY;
    const y1 = (y0 + 1) % freqY;
    const ty = smoothstep(fy - Math.floor(fy));
    const r0 = y0 * freqX;
    const r1 = y1 * freqX;
    const dstRow = y * size;

    for (let x = 0; x < size; x++) {
      const fx = x * invSize * freqX;
      const x0 = Math.floor(fx) % freqX;
      const x1 = (x0 + 1) % freqX;
      const tx = smoothstep(fx - Math.floor(fx));

      const v00 = table[r0 + x0];
      const v10 = table[r0 + x1];
      const v01 = table[r1 + x0];
      const v11 = table[r1 + x1];

      const a = v00 + (v10 - v00) * tx;
      const b = v01 + (v11 - v01) * tx;
      dst[dstRow + x] += (a + (b - a) * ty) * weight;
    }
  }
}

/**
 * Generates seamless [0..1] height field + [0..1] macro grime/tonal breakup buffer.
 */
function buildProceduralFields(pattern, size, seed) {
  const height = new Float32Array(size * size);
  const grime = new Float32Array(size * size);

  // Macro tonal/grime breakup (always periodic low-frequency variation)
  addPeriodicOctave(grime, size, 4, 4, 0.55, seed + 101);
  addPeriodicOctave(grime, size, 8, 8, 0.30, seed + 202);
  addPeriodicOctave(grime, size, 16, 16, 0.15, seed + 303);

  if (pattern === 'orange_peel') {
    // Classic powder-coated / cast-enamel micro-peel
    addPeriodicOctave(height, size, 24, 24, 0.28, seed + 1);
    addPeriodicOctave(height, size, 48, 48, 0.36, seed + 2);
    addPeriodicOctave(height, size, 96, 96, 0.24, seed + 3);
    addPeriodicOctave(height, size, 192, 192, 0.12, seed + 4);
  } else if (pattern === 'sand_cast') {
    // Deeper granular sand-cast iron surface
    addPeriodicOctave(height, size, 16, 16, 0.24, seed + 11);
    addPeriodicOctave(height, size, 40, 40, 0.28, seed + 12);
    addPeriodicOctave(height, size, 88, 88, 0.26, seed + 13);
    addPeriodicOctave(height, size, 180, 180, 0.22, seed + 14);
    for (let i = 0; i < height.length; i++) {
      // Slightly sharpen pits for realistic cast iron look
      height[i] = Math.pow(Math.min(1, Math.max(0, height[i])), 1.28);
    }
  } else if (pattern === 'brushed_linear') {
    // Crisp anisotropic horizontal brushed stainless streaks
    addPeriodicOctave(height, size, 4, 128, 0.34, seed + 21);
    addPeriodicOctave(height, size, 8, 256, 0.38, seed + 22);
    addPeriodicOctave(height, size, 12, 384, 0.20, seed + 23);
    addPeriodicOctave(height, size, 32, 32, 0.08, seed + 24);
  } else if (pattern === 'bead_blast') {
    // Uniform satin micro-dimpled bead-blasted aluminum / textured nylon
    addPeriodicOctave(height, size, 32, 32, 0.18, seed + 31);
    addPeriodicOctave(height, size, 96, 96, 0.34, seed + 32);
    addPeriodicOctave(height, size, 224, 224, 0.32, seed + 33);
    addPeriodicOctave(height, size, 320, 320, 0.16, seed + 34);
  } else if (pattern === 'rubber_stipple') {
    // High-frequency crisp vulcanized elastomer stipple
    addPeriodicOctave(height, size, 24, 24, 0.14, seed + 41);
    addPeriodicOctave(height, size, 80, 80, 0.36, seed + 42);
    addPeriodicOctave(height, size, 192, 192, 0.32, seed + 43);
    addPeriodicOctave(height, size, 320, 320, 0.18, seed + 44);
  } else if (pattern === 'lathe_rings') {
    // Fine turned machining grooves for brass/bronze bushings & valves
    const twoPi = Math.PI * 2;
    const ringsA = 96;
    const ringsB = 192;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      const groove = 0.5 + 0.34 * Math.sin(v * twoPi * ringsA) + 0.16 * Math.sin(v * twoPi * ringsB + 1.3);
      const row = y * size;
      for (let x = 0; x < size; x++) height[row + x] = groove * 0.65;
    }
    addPeriodicOctave(height, size, 16, 128, 0.23, seed + 51);
    addPeriodicOctave(height, size, 32, 256, 0.12, seed + 52);
  } else if (pattern === 'wire_rib') {
    // Enameled copper winding parallel wire ribs
    const twoPi = Math.PI * 2;
    const turns = 64;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      const wave = Math.abs(Math.sin(v * Math.PI * turns));
      const rib = Math.pow(wave, 0.55); // rounded wire profile with crisp groove valleys
      const row = y * size;
      for (let x = 0; x < size; x++) height[row + x] = rib * 0.82;
    }
    addPeriodicOctave(height, size, 8, 64, 0.12, seed + 61);
    addPeriodicOctave(height, size, 32, 32, 0.06, seed + 62);
  } else if (pattern === 'polish_micro') {
    // Mirror chrome ultra-fine micro-scratches
    addPeriodicOctave(height, size, 6, 96, 0.30, seed + 71);
    addPeriodicOctave(height, size, 16, 192, 0.25, seed + 72);
    addPeriodicOctave(height, size, 64, 64, 0.45, seed + 73);
  }

  // Normalize height cleanly to [0, 1]
  let hMin = Infinity, hMax = -Infinity;
  for (let i = 0; i < height.length; i++) {
    if (height[i] < hMin) hMin = height[i];
    if (height[i] > hMax) hMax = height[i];
  }
  const hSpan = hMax - hMin || 1;
  for (let i = 0; i < height.length; i++) {
    height[i] = (height[i] - hMin) / hSpan;
  }

  // Normalize grime cleanly to [0, 1]
  let gMin = Infinity, gMax = -Infinity;
  for (let i = 0; i < grime.length; i++) {
    if (grime[i] < gMin) gMin = grime[i];
    if (grime[i] > gMax) gMax = grime[i];
  }
  const gSpan = gMax - gMin || 1;
  for (let i = 0; i < grime.length; i++) {
    grime[i] = (grime[i] - gMin) / gSpan;
  }

  return { height, grime };
}

const bakedTextureCache = new Map();
const sharedFieldCache = new Map();

function getPatternFields(pattern, size) {
  const key = `${pattern}:${size}`;
  if (sharedFieldCache.has(key)) return sharedFieldCache.get(key);
  const fields = buildProceduralFields(pattern, size, hashString(pattern));
  sharedFieldCache.set(key, fields);
  return fields;
}

async function getBakedTexturesForPreset(preset) {
  if (!preset.pattern) return null;
  const size = preset.hero ? HERO_SIZE : STD_SIZE;
  const cacheKey = `${preset.key}:${size}`;
  if (bakedTextureCache.has(cacheKey)) return bakedTextureCache.get(cacheKey);

  const { height, grime } = getPatternFields(preset.pattern, size);
  const pxCount = size * size;

  // 1. BaseColor (sRGB JPEG q=88, 4:4:4): OEM hue + tonal breakup + subtle grime darkening
  const baseRgb = Buffer.allocUnsafe(pxCount * 3);
  const [tr, tg, tb] = preset.color;
  const colorAmp = preset.colorAmp ?? 0.14;
  const grimeAmp = preset.grimeAmp ?? 0.10;
  for (let i = 0; i < pxCount; i++) {
    const h = height[i];
    const g = grime[i];
    // Subtle dark oil/dirt tint in recessed pores (lower height + higher grime mask)
    const dirt = (1 - h) * g * grimeAmp;
    const micro = 1 + (h - 0.5) * colorAmp + (g - 0.5) * grimeAmp * 0.65 - dirt;
    const idx = i * 3;
    // Slight warm-brown oxide shift in grime zones for realistic factory patina
    baseRgb[idx] = Math.round(Math.min(1, Math.max(0, tr * micro + dirt * 0.04)) * 255);
    baseRgb[idx + 1] = Math.round(Math.min(1, Math.max(0, tg * micro + dirt * 0.025)) * 255);
    baseRgb[idx + 2] = Math.round(Math.min(1, Math.max(0, tb * micro)) * 255);
  }
  const baseColor = await sharp(baseRgb, { raw: { width: size, height: size, channels: 3 } })
    .jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toBuffer();

  // 2. Packed ORM (linear JPEG q=86, 4:4:4):
  //    R = Occlusion (crevice darkening derived from height valleys, 0.66..1.0)
  //    G = Roughness (higher roughness inside pores/grime, strictly within [rMin, rMax])
  //    B = Metallic (strictly constant preset.metallic; 1.0 bare metals, 0.0 paint/rubber)
  const ormRgb = Buffer.allocUnsafe(pxCount * 3);
  const metalByte = Math.round(Math.min(1, Math.max(0, preset.metallic)) * 255);
  const aoSpan = 0.34;
  for (let i = 0; i < pxCount; i++) {
    const h = height[i];
    const g = grime[i];
    const ao = 1 - Math.pow(1 - h, 1.35) * aoSpan;
    // Valleys and grime spots scatter light slightly rougher than raised polished ridges
    const rMix = Math.min(1, Math.max(0, (1 - h) * 0.62 + g * 0.38));
    const rVal = preset.rMin + rMix * (preset.rMax - preset.rMin);
    const idx = i * 3;
    ormRgb[idx] = Math.round(Math.min(1, Math.max(0.55, ao)) * 255);
    ormRgb[idx + 1] = Math.round(Math.min(1, Math.max(0.03, rVal)) * 255);
    ormRgb[idx + 2] = metalByte;
  }
  const orm = await sharp(ormRgb, { raw: { width: size, height: size, channels: 3 } })
    .jpeg({ quality: 86, chromaSubsampling: '4:4:4' })
    .toBuffer();

  // 3. Tangent-Space OpenGL Normal Map (linear JPEG q=92, 4:4:4):
  //    Periodic Sobel gradient so seams NEVER appear across box-projected edges
  const normalCacheKey = `norm:${preset.pattern}:${preset.normalStrength}:${size}`;
  let normal = bakedTextureCache.get(normalCacheKey);
  if (!normal) {
    const normRgb = Buffer.allocUnsafe(pxCount * 3);
    const strength = preset.normalStrength ?? 2.0;
    for (let y = 0; y < size; y++) {
      const ym = ((y - 1 + size) % size) * size;
      const yc = y * size;
      const yp = ((y + 1) % size) * size;
      for (let x = 0; x < size; x++) {
        const xm = (x - 1 + size) % size;
        const xp = (x + 1) % size;

        const tl = height[ym + xm], tc = height[ym + x], tr2 = height[ym + xp];
        const ml = height[yc + xm], mr = height[yc + xp];
        const bl = height[yp + xm], bc = height[yp + x], br = height[yp + xp];

        // OpenGL tangent-space convention: +X right, +Y up, +Z out
        const dx = (tr2 + 2 * mr + br - (tl + 2 * ml + bl)) * 0.25 * strength;
        const dy = (tl + 2 * tc + tr2 - (bl + 2 * bc + br)) * 0.25 * strength;
        let nx = -dx;
        let ny = -dy;
        let nz = 1.0;
        const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx *= invLen;
        ny *= invLen;
        nz *= invLen;

        const idx = (yc + x) * 3;
        normRgb[idx] = Math.round((nx * 0.5 + 0.5) * 255);
        normRgb[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        normRgb[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      }
    }
    normal = await sharp(normRgb, { raw: { width: size, height: size, channels: 3 } })
      .jpeg({ quality: 92, chromaSubsampling: '4:4:4' })
      .toBuffer();
    bakedTextureCache.set(normalCacheKey, normal);
  }

  const out = { baseColor, orm, normal, size, normalCacheKey };
  bakedTextureCache.set(cacheKey, out);
  return out;
}

function generateBoxProjectedUVs(doc, primitive, tileSize) {
  const posAcc = primitive.getAttribute('POSITION');
  if (!posAcc) return false;
  const normAcc = primitive.getAttribute('NORMAL');
  const posArr = posAcc.getArray();
  const normArr = normAcc ? normAcc.getArray() : null;
  const oldIndices = primitive.getIndices();
  const triCount = oldIndices ? Math.floor(oldIndices.getCount() / 3) : Math.floor(posAcc.getCount() / 3);
  if (triCount <= 0) return false;

  const getIndex = (i) => (oldIndices ? oldIndices.getScalar(i) : i);
  const invTile = tileSize > 1e-5 ? 1.0 / tileSize : 1.0;

  const remap = new Map();
  const newPos = [];
  const newNorm = normArr ? [] : null;
  const newUv = [];
  const newIndices = [];

  for (let t = 0; t < triCount; t++) {
    const i0 = getIndex(t * 3);
    const i1 = getIndex(t * 3 + 1);
    const i2 = getIndex(t * 3 + 2);

    const x0 = posArr[i0 * 3], y0 = posArr[i0 * 3 + 1], z0 = posArr[i0 * 3 + 2];
    const x1 = posArr[i1 * 3], y1 = posArr[i1 * 3 + 1], z1 = posArr[i1 * 3 + 2];
    const x2 = posArr[i2 * 3], y2 = posArr[i2 * 3 + 1], z2 = posArr[i2 * 3 + 2];
    const ax = x1 - x0, ay = y1 - y0, az = z1 - z0;
    const bx = x2 - x0, by = y2 - y0, bz = z2 - z0;
    const fnx = Math.abs(ay * bz - az * by);
    const fny = Math.abs(az * bx - ax * bz);
    const fnz = Math.abs(ax * by - ay * bx);

    let axis = 2;
    if (fnx >= fny && fnx >= fnz) axis = 0;
    else if (fny >= fnx && fny >= fnz) axis = 1;

    for (const ci of [i0, i1, i2]) {
      const key = ci * 4 + axis;
      let ni = remap.get(key);
      if (ni === undefined) {
        ni = newPos.length / 3;
        remap.set(key, ni);
        const px = posArr[ci * 3];
        const py = posArr[ci * 3 + 1];
        const pz = posArr[ci * 3 + 2];
        newPos.push(px, py, pz);
        if (newNorm) newNorm.push(normArr[ci * 3], normArr[ci * 3 + 1], normArr[ci * 3 + 2]);
        if (axis === 0) newUv.push(pz * invTile, py * invTile);
        else if (axis === 1) newUv.push(px * invTile, pz * invTile);
        else newUv.push(px * invTile, py * invTile);
      }
      newIndices.push(ni);
    }
  }

  const oldUvAcc = primitive.getAttribute('TEXCOORD_0');
  const idxArray = newPos.length / 3 > 65535 ? new Uint32Array(newIndices) : new Uint16Array(newIndices);

  primitive.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(newPos)));
  primitive.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(newUv)));
  if (newNorm) {
    primitive.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(newNorm)));
  }
  primitive.setIndices(doc.createAccessor().setType('SCALAR').setArray(idxArray));

  for (const acc of [posAcc, normAcc, oldUvAcc, oldIndices]) {
    if (acc && acc.listParents().length <= 1) acc.dispose();
  }
  return true;
}

function computeModelMaxExtent(doc) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      const arr = pos.getArray();
      for (let i = 0; i < arr.length; i += 3) {
        if (arr[i] < minX) minX = arr[i];
        if (arr[i] > maxX) maxX = arr[i];
        if (arr[i + 1] < minY) minY = arr[i + 1];
        if (arr[i + 1] > maxY) maxY = arr[i + 1];
        if (arr[i + 2] < minZ) minZ = arr[i + 2];
        if (arr[i + 2] > maxZ) maxZ = arr[i + 2];
      }
    }
  }
  return Math.max(maxX - minX, maxY - minY, maxZ - minZ, 0.5);
}

function setRepeatWrap(texInfo) {
  if (!texInfo) return;
  texInfo.setWrapS(REPEAT_WRAP);
  texInfo.setWrapT(REPEAT_WRAP);
}

async function upgradeModel(fileName) {
  const srcModel = path.join(MODELS_DIR, fileName);
  const origModel = path.join(ORIG_DIR, fileName);
  if (!fs.existsSync(origModel)) fs.copyFileSync(srcModel, origModel);

  const io = new NodeIO(); // Pure standard glTF 2.0 metallicRoughness — zero extra extensions!
  const doc = await io.read(origModel);

  const maxExtent = computeModelMaxExtent(doc);
  const tileSize = maxExtent * TILE_SCALE;

  const meshToNodeName = new Map();
  for (const node of doc.getRoot().listNodes()) {
    const m = node.getMesh();
    if (m && !meshToNodeName.has(m)) meshToNodeName.set(m, node.getName() || m.getName() || '');
  }

  const matCache = new Map();
  const texCache = new Map();

  function getOrCreateTex(cacheKey, buf) {
    if (texCache.has(cacheKey)) return texCache.get(cacheKey);
    const t = doc.createTexture(cacheKey).setImage(buf).setMimeType('image/jpeg');
    texCache.set(cacheKey, t);
    return t;
  }

  let boundAoCount = 0;
  let boundMrCount = 0;
  let boundNormCount = 0;
  let boundColCount = 0;

  async function getOrCreateMaterial(rawName) {
    const preset = classifyPart(rawName, fileName);
    if (matCache.has(preset.key)) return matCache.get(preset.key);

    const mat = doc.createMaterial(`PBR_${preset.key}`);
    const baked = await getBakedTexturesForPreset(preset);

    if (baked?.baseColor) {
      mat.setBaseColorFactor([1, 1, 1, preset.alpha]);
      mat.setBaseColorTexture(getOrCreateTex(`${preset.key}_base`, baked.baseColor));
      setRepeatWrap(mat.getBaseColorTextureInfo());
      boundColCount++;
    } else {
      mat.setBaseColorFactor([preset.color[0], preset.color[1], preset.color[2], preset.alpha]);
    }

    if (baked?.orm) {
      const ormTex = getOrCreateTex(`${preset.key}_orm`, baked.orm);
      // Lock glTF factors to 1.0 so baked Metallic (B) & Roughness (G) maps are never washed out!
      mat.setMetallicFactor(1.0);
      mat.setRoughnessFactor(1.0);
      mat.setMetallicRoughnessTexture(ormTex);
      setRepeatWrap(mat.getMetallicRoughnessTextureInfo());
      boundMrCount++;

      // Bind crevice Ambient Occlusion (R channel of the SAME ORM texture — zero extra bytes!)
      mat.setOcclusionTexture(ormTex);
      mat.setOcclusionStrength(preset.aoStrength ?? 0.65);
      setRepeatWrap(mat.getOcclusionTextureInfo());
      boundAoCount++;
    } else {
      mat.setMetallicFactor(preset.metallic);
      mat.setRoughnessFactor((preset.rMin + preset.rMax) / 2);
    }

    if (baked?.normal) {
      mat.setNormalTexture(getOrCreateTex(`${preset.pattern}_${baked.size}_normal`, baked.normal));
      mat.setNormalScale(1.0); // Full tangent-space gradient baked cleanly from height field
      setRepeatWrap(mat.getNormalTextureInfo());
      boundNormCount++;
    }

    if (preset.alpha < 1) {
      mat.setAlphaMode('BLEND');
      mat.setDoubleSided(true);
    }

    matCache.set(preset.key, mat);
    return mat;
  }

  let primCount = 0;
  let uvCount = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    const label = meshToNodeName.get(mesh) || mesh.getName() || '';
    const mat = await getOrCreateMaterial(label);
    for (const prim of mesh.listPrimitives()) {
      primCount++;
      if (generateBoxProjectedUVs(doc, prim, tileSize)) uvCount++;
      prim.setMaterial(mat);
    }
  }

  // Preserve Engine-X CAD overlap fix: offset MACHINE-003 Belt guard outward (-X) so flywheel
  // fan pulley, motor pulley, and V-belt spin cleanly with ~14 mm clearance.
  if (fileName === 'rotary_screw_compressor.glb') {
    for (const node of doc.getRoot().listNodes()) {
      if ((node.getName() || '').toLowerCase() === 'belt guard') {
        const t = node.getTranslation();
        node.setTranslation([t[0] - 52, t[1], t[2]]);
      }
    }
  }

  // Dispose unused original materials & strip any leftover unsupported extensions
  for (const oldMat of doc.getRoot().listMaterials()) {
    if (!matCache.has(oldMat.getName().replace(/^PBR_/, ''))) oldMat.dispose();
  }
  for (const ext of doc.getRoot().listExtensionsUsed()) {
    ext.dispose();
  }

  const origMb = (fs.statSync(origModel).size / 1024 / 1024).toFixed(2);
  if (DRY_RUN) {
    console.log(
      `[DRY-RUN] ${fileName.padEnd(30)} orig=${origMb} MB | UV=${uvCount}/${primCount} | ` +
        `MAT=${matCache.size} | TEX=${doc.getRoot().listTextures().length} | ` +
        `COL=${boundColCount} MR=${boundMrCount} AO=${boundAoCount} NRM=${boundNormCount}`
    );
    return;
  }

  fs.mkdirSync(OUT_BACKUP_DIR, { recursive: true });
  const backupOut = path.join(OUT_BACKUP_DIR, fileName);
  await io.write(backupOut, doc);
  fs.copyFileSync(backupOut, srcModel);

  const newMb = (fs.statSync(srcModel).size / 1024 / 1024).toFixed(2);
  console.log(
    `[4CH PBR] ${fileName.padEnd(30)} ${origMb} -> ${newMb} MB | UV=${uvCount}/${primCount} | ` +
      `MAT=${matCache.size} | TEX=${doc.getRoot().listTextures().length} | ` +
      `COL=${boundColCount} MR=${boundMrCount} AO=${boundAoCount} NRM=${boundNormCount}`
  );
}

async function main() {
  fs.mkdirSync(ORIG_DIR, { recursive: true });
  const files = fs.readdirSync(MODELS_DIR)
    .filter((f) => f.endsWith('.glb') && !f.includes('_legacy'))
    .sort();

  console.log(
    `Baking 4-channel procedural glTF 2.0 PBR textures ` +
      `(std=${STD_SIZE}px, hero=${HERO_SIZE}px, tile=${TILE_SCALE}, 4:4:4 JPEG, pure metallicRoughness) ` +
      `for ${files.length} GLBs...\n`
  );
  const t0 = Date.now();
  for (const f of files) await upgradeModel(f);
  const sec = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`\nDone in ${sec}s! All machines upgraded with crisp 4-channel PBR maps (Three.js & Unity glTFast ready).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

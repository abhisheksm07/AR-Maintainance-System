#!/usr/bin/env node
/**
 * Pure Node.js / Khronos glTF-Transform + sharp PBR upgrade pipeline (zero Blender needed!).
 *
 * Uses the clean real CC0 ambientCG PBR textures already on disk (NEVER uses PaintedMetal015,
 * which turned out to be a rusted "SECTOR 4B" sci-fi wall!):
 *   - Rubber004  -> pebbled matte rubber AND subtle sand-cast / powder-coat micro-grain normal
 *   - Metal027   -> clean matte gunmetal / anodized dark steel / cast alloy
 *   - Metal032   -> clean satin brushed stainless / machined metal / tinted copper & bronze
 *   - Metal049A  -> micro-scratched mirror chrome (piston rods, bearing races, shiny shafts)
 *
 * Preserves EVERY exact node & mesh name (7/7 component mapping intact in Web & Unity).
 * Generates seam-free triplanar/box-projected UVs (TEXCOORD_0) scaled per machine.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const GLOBAL_NM = 'C:/Program Files/nodejs/node_modules/@gltf-transform/cli/node_modules';

const { NodeIO } = await import(pathToFileURL(`${GLOBAL_NM}/@gltf-transform/core/dist/index.js`).href);
const { KHRMaterialsClearcoat } = await import(pathToFileURL(`${GLOBAL_NM}/@gltf-transform/extensions/dist/index.js`).href);
const sharp = require(`${GLOBAL_NM}/sharp`);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MODELS_DIR = path.join(ROOT, 'frontend', 'public', 'assets', 'models');
const ORIG_DIR = path.join(ROOT, 'assets-pipeline', 'originals');
const TEX_DIR = path.join(ROOT, 'assets-pipeline', 'textures');
const OUT_BACKUP_DIR = path.join(ROOT, 'assets-pipeline', 'textured');

const sizeIdx = process.argv.indexOf('--size');
const TEX_SIZE = sizeIdx !== -1 && process.argv[sizeIdx + 1] ? Number(process.argv[sizeIdx + 1]) : 512;

// Distinct authentic OEM industrial paint palettes per machine
const MACHINE_PALETTES = {
  'electric_induction_motor.glb': {
    body: [0.09, 0.34, 0.68],      // ABB Industrial Blue
    accent: [0.16, 0.21, 0.28],    // Dark slate end-shields & terminal box
    fan: [0.14, 0.16, 0.19]        // Matte black polyamide cooling fan
  },
  'centrifugal_process_pump.glb': {
    body: [0.04, 0.42, 0.48],      // KSB Process Teal
    accent: [0.18, 0.25, 0.34],    // Drive motor & bearing housing navy-grey
    fan: [0.14, 0.16, 0.19]
  },
  'rotary_screw_compressor.glb': {
    body: [0.23, 0.30, 0.38],      // Atlas Slate crankcase
    accent: [0.10, 0.38, 0.66],    // Bright industrial blue receiver tank
    fan: [0.16, 0.18, 0.21]
  },
  'gearbox_assy.glb': {
    body: [0.16, 0.28, 0.44],      // SEW Steel-Blue housing
    accent: [0.12, 0.18, 0.26],    // Darker inspection cover / ribs
    fan: [0.14, 0.16, 0.19]
  },
  'plate_heat_exchanger.glb': {
    body: [0.08, 0.30, 0.62],      // Alfa Laval Frame Blue
    accent: [0.05, 0.22, 0.48],    // Deep pressure plate blue
    fan: [0.14, 0.16, 0.19]
  },
  'hydraulic_cylinder.glb': {
    body: [0.84, 0.56, 0.06],      // Caterpillar Industrial Yellow-Ochre
    accent: [0.14, 0.28, 0.46],    // Dark steel-blue hydraulic reservoir & manifold
    fan: [0.14, 0.16, 0.19]
  },
  'planetary_gearbox.glb': {
    body: [0.26, 0.30, 0.36],      // Gunmetal anodized housing
    accent: [0.16, 0.19, 0.24],    // Dark input/output flanges
    fan: [0.14, 0.16, 0.19]
  },
  'gate_valve.glb': {
    body: [0.24, 0.27, 0.32],      // Ductile cast iron body
    accent: [0.18, 0.21, 0.25],    // Bonnet & yoke dark iron
    fan: [0.14, 0.16, 0.19]
  },
  'synchronous_alternator.glb': {
    body: [0.15, 0.22, 0.31],      // Stamford Deep Navy-Grey
    accent: [0.26, 0.31, 0.38],    // Brushed bracket / frame trim
    fan: [0.18, 0.20, 0.24]
  },
  'turbocharger.glb': {
    body: [0.68, 0.71, 0.76],      // Bead-blasted cast aluminum
    accent: [0.28, 0.22, 0.19],    // Heat-oxidized cast iron center/turbine
    fan: [0.14, 0.16, 0.19]
  }
};

function findTexFile(folder, keywords) {
  const dir = path.join(TEX_DIR, folder);
  if (!fs.existsSync(dir)) return null;
  for (const f of fs.readdirSync(dir)) {
    const fl = f.toLowerCase();
    if (!/\.(jpg|jpeg|png)$/i.test(fl)) continue;
    if (keywords.some((k) => fl.includes(k))) return path.join(dir, f);
  }
  return null;
}

// Verified clean textures ONLY (no PaintedMetal015!)
const TEX_PATHS = {};
for (const folder of ['cast_iron', 'brushed_steel', 'copper', 'rubber']) {
  TEX_PATHS[folder] = {
    color: findTexFile(folder, ['_color', 'albedo', 'diff']),
    rough: findTexFile(folder, ['_roughness', 'rough']),
    metal: findTexFile(folder, ['_metalness', 'metallic']),
    normal: findTexFile(folder, ['_normalgl']) || findTexFile(folder, ['_normal'])
  };
}

// Alias mapping:
//   cast_iron     = Metal049A (micro-scratched mirror chrome!)
//   brushed_steel = Metal027  (clean matte gunmetal)
//   copper        = Metal032  (clean satin brushed metal)
//   rubber        = Rubber004 (uniform pebbled elastomer / sand-cast grain)

function classifyPart(rawName, modelFileName) {
  const n = (rawName || '').toLowerCase();
  const slug = path.basename(modelFileName, '.glb');
  const pal = MACHINE_PALETTES[modelFileName] || {
    body: [0.17, 0.31, 0.46],
    accent: [0.22, 0.25, 0.30],
    fan: [0.14, 0.16, 0.19]
  };

  // Translucent process fluids & sight glasses
  if (n.includes('hot water channel')) {
    return { key: 'fluid_hot', color: [0.92, 0.27, 0.16], alpha: 0.62, metallic: 0.04, rMin: 0.08, rMax: 0.18, tex: null, normalScale: 0, clearcoat: 0.8 };
  }
  if (n.includes('cold water channel')) {
    return { key: 'fluid_cold', color: [0.05, 0.66, 0.94], alpha: 0.62, metallic: 0.04, rMin: 0.08, rMax: 0.18, tex: null, normalScale: 0, clearcoat: 0.8 };
  }
  if (n.includes('hydraulic oil') || n.includes('gear oil') || n.includes('crankcase oil')) {
    return { key: 'fluid_oil', color: [0.88, 0.60, 0.10], alpha: 0.72, metallic: 0.05, rMin: 0.06, rMax: 0.16, tex: null, normalScale: 0, clearcoat: 0.85 };
  }
  if (n.includes('sight glass') || n.includes('gauge')) {
    return { key: 'glass', color: [0.86, 0.94, 1.0], alpha: 0.38, metallic: 0.05, rMin: 0.02, rMax: 0.08, tex: null, normalScale: 0, clearcoat: 0.95 };
  }

  // Rich enameled copper windings & coils (high tint override so it reads unmistakably copper!)
  if (['coil', 'winding', 'damper', 'armature'].some((k) => n.includes(k))) {
    return { key: 'copper_winding', color: [0.88, 0.44, 0.17], alpha: 1, metallic: 0.92, rMin: 0.18, rMax: 0.34, tex: 'copper', tintMode: 'flat', normalScale: 0.35, clearcoat: 0.25 };
  }

  // Heat-oxidized cast iron turbine housing & exhaust
  if (['turbine housing', 'turbine inlet', 'turbine outlet'].some((k) => n.includes(k))) {
    return { key: 'inconel_cast', color: [0.34, 0.23, 0.18], alpha: 1, metallic: 0.68, rMin: 0.56, rMax: 0.80, tex: 'rubber', tintMode: 'flat', normalScale: 0.75, clearcoat: 0 };
  }
  if (['turbine wheel', 'turbine blade', 'heat shield'].some((k) => n.includes(k))) {
    return { key: 'inconel_machined', color: [0.54, 0.46, 0.38], alpha: 1, metallic: 0.92, rMin: 0.20, rMax: 0.38, tex: 'copper', tintMode: 'flat', normalScale: 0.25, clearcoat: 0 };
  }

  // Warm bronze/brass hardware & bushings
  if (['journal bearing', 'thrust bearing', 'thrust washer', 'yoke nut', 'backseat bushing', 'banjo', 'grease fitting', 'safety valve', 'check valve', 'drain valve', 'breather'].some((k) => n.includes(k))) {
    return { key: 'bronze_brass', color: [0.84, 0.64, 0.24], alpha: 1, metallic: 0.92, rMin: 0.16, rMax: 0.32, tex: 'copper', tintMode: 'flat', normalScale: 0.22, clearcoat: 0.15 };
  }

  // Matte pebbled rubber gaskets, hoses, belts & seals
  if (['gasket', 'seal', 'packing', 'hose', 'belt', 'spider', 'wiper', 'cable gland', 'lining', 'intake air filter'].some((k) => n.includes(k))) {
    return { key: 'rubber_matte', color: [0.11, 0.12, 0.14], alpha: 1, metallic: 0.02, rMin: 0.76, rMax: 0.94, tex: 'rubber', tintMode: 'flat', normalScale: 0.65, clearcoat: 0 };
  }

  // Red industrial handwheel / hot ports / safety yellow guards
  if (n.includes('handwheel')) {
    return { key: 'paint_red', color: [0.76, 0.12, 0.11], alpha: 1, metallic: 0.16, rMin: 0.22, rMax: 0.38, tex: 'rubber', tintMode: 'flat', normalScale: 0.16, clearcoat: 0.65 };
  }
  if (['belt guard', 'coupling guard', 'tightening bolt cover'].some((k) => n.includes(k))) {
    return { key: 'paint_safety_yellow', color: [0.92, 0.67, 0.05], alpha: 1, metallic: 0.14, rMin: 0.20, rMax: 0.36, tex: 'rubber', tintMode: 'flat', normalScale: 0.16, clearcoat: 0.55 };
  }
  if (n.includes('hot water inlet') || n.includes('hot water outlet')) {
    return { key: 'paint_hot_port', color: [0.80, 0.22, 0.15], alpha: 1, metallic: 0.24, rMin: 0.34, rMax: 0.54, tex: 'rubber', tintMode: 'flat', normalScale: 0.35, clearcoat: 0.35 };
  }
  if (n.includes('cold water inlet') || n.includes('cold water outlet')) {
    return { key: 'paint_cold_port', color: [0.08, 0.44, 0.72], alpha: 1, metallic: 0.24, rMin: 0.34, rMax: 0.54, tex: 'rubber', tintMode: 'flat', normalScale: 0.35, clearcoat: 0.35 };
  }

  // Mirror-polished chrome (piston rods, bearing balls/rollers)
  if (['piston rod', 'coupling hub'].some((k) => n.includes(k))) {
    return { key: 'chrome_mirror', color: [0.93, 0.95, 0.97], alpha: 1, metallic: 0.98, rMin: 0.04, rMax: 0.12, tex: 'cast_iron', tintMode: 'flat', normalScale: 0.12, clearcoat: 0.4 };
  }

  // Dark gunmetal bolts, fasteners, nuts, studs
  if (['bolt', 'nut', 'stud', 'clamp', 'screw'].some((k) => n.includes(k))) {
    return { key: 'fastener_dark_steel', color: [0.38, 0.41, 0.46], alpha: 1, metallic: 0.88, rMin: 0.28, rMax: 0.46, tex: 'brushed_steel', tintMode: 'flat', normalScale: 0.24, clearcoat: 0.1 };
  }

  // Matte cast-iron display stands & baseplates (MUST precede gear/shaft/motor keyword matches!)
  if (['display stand', 'baseplate', 'base frame', 'base plate', 'saddle plate', 'foot'].some((k) => n.includes(k))) {
    return { key: 'stand_cast_iron', color: [0.15, 0.17, 0.20], alpha: 1, metallic: 0.28, rMin: 0.58, rMax: 0.82, tex: 'rubber', tintMode: 'flat', normalScale: 0.68, clearcoat: 0 };
  }

  // Bright satin machined stainless (shafts, gears, impellers, wheels, plates, stems)
  if ([
    'shaft', 'stem', 'gear', 'pinion', 'bearing', 'key', 'tie rod', 'actuator rod',
    'piston', 'connecting rod', 'valve spool', 'heat transfer plate', 'start plate',
    'end plate', 'carrying bar', 'guiding bar', 'compressor wheel', 'compressor blade',
    'splitter blade', 'impeller', 'rotor'
  ].some((k) => n.includes(k))) {
    return { key: 'stainless_machined', color: [0.80, 0.84, 0.88], alpha: 1, metallic: 0.93, rMin: 0.15, rMax: 0.32, tex: 'copper', tintMode: 'flat', normalScale: 0.22, clearcoat: 0.12 };
  }

  // Bead-blasted cast aluminum (compressor housings, intercoolers, manifolds, terminal box lids)
  if (['compressor housing', 'compressor inlet', 'compressor backplate', 'intercooler', 'aftercooler', 'manifold', 'terminal box lid'].some((k) => n.includes(k))) {
    return { key: 'aluminum_cast', color: [0.74, 0.77, 0.81], alpha: 1, metallic: 0.84, rMin: 0.34, rMax: 0.56, tex: 'rubber', tintMode: 'flat', normalScale: 0.32, clearcoat: 0 };
  }

  // Matte black polyamide cooling fans & fan covers
  if (['cooling fan', 'fan blade'].some((k) => n.includes(k))) {
    return { key: `polymer_fan_${slug}`, color: pal.fan, alpha: 1, metallic: 0.08, rMin: 0.42, rMax: 0.62, tex: 'rubber', tintMode: 'flat', normalScale: 0.22, clearcoat: 0.15 };
  }

  // Secondary painted accent housings (end shields, terminal box, tanks, covers, motor on pump)
  if ([
    'air receiver', 'oil tank', 'separator', 'end shield', 'terminal box', 'fan cover',
    'inspection cover', 'bonnet', 'yoke', 'pressure plate', 'bearing housing', 'motor'
  ].some((k) => n.includes(k))) {
    return { key: `accent_${slug}`, color: pal.accent, alpha: 1, metallic: 0.32, rMin: 0.26, rMax: 0.44, tex: 'rubber', tintMode: 'flat', normalScale: 0.24, clearcoat: 0.58 };
  }

  // Primary OEM painted sand-cast body enamel
  return { key: `body_${slug}`, color: pal.body, alpha: 1, metallic: 0.34, rMin: 0.30, rMax: 0.48, tex: 'rubber', tintMode: 'flat', normalScale: 0.36, clearcoat: 0.52 };
}

const textureBufferCache = new Map();

async function getRawGrayBuffer(filePath) {
  if (!filePath) return null;
  const key = `gray:${filePath}:${TEX_SIZE}`;
  if (textureBufferCache.has(key)) return textureBufferCache.get(key);
  const { data } = await sharp(filePath)
    .resize(TEX_SIZE, TEX_SIZE, { fit: 'cover' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  textureBufferCache.set(key, data);
  return data;
}

async function getBakedTexturesForPreset(preset) {
  if (!preset.tex || !TEX_PATHS[preset.tex]) return null;
  const paths = TEX_PATHS[preset.tex];
  const out = {};

  // 1. Clean tinted BaseColor JPEG (sRGB) driven by real ambientCG luminance variation ONLY
  //    (zero foreign logos/rust patches — pure subtle micro-grain variation over authentic OEM color!)
  if (paths.rough) {
    const cKey = `base:${preset.key}:${TEX_SIZE}`;
    if (!textureBufferCache.has(cKey)) {
      const grain = await getRawGrayBuffer(paths.rough);
      const [tr, tg, tb] = preset.color;
      const outRgb = Buffer.allocUnsafe(TEX_SIZE * TEX_SIZE * 3);

      // Compute mean grain luminance so color stays accurately centered on target OEM shade
      let sum = 0;
      for (let i = 0; i < grain.length; i++) sum += grain[i];
      const mean = sum / grain.length / 255 || 0.5;
      const grainAmp = preset.tex === 'rubber' ? 0.16 : 0.22;

      for (let i = 0; i < TEX_SIZE * TEX_SIZE; i++) {
        const g = grain[i] / 255;
        const factor = 1 + (g - mean) * grainAmp * 2.2;
        const idx = i * 3;
        outRgb[idx] = Math.round(Math.min(1, Math.max(0, tr * factor)) * 255);
        outRgb[idx + 1] = Math.round(Math.min(1, Math.max(0, tg * factor)) * 255);
        outRgb[idx + 2] = Math.round(Math.min(1, Math.max(0, tb * factor)) * 255);
      }

      const jpg = await sharp(outRgb, { raw: { width: TEX_SIZE, height: TEX_SIZE, channels: 3 } })
        .jpeg({ quality: 86, mozjpeg: true })
        .toBuffer();
      textureBufferCache.set(cKey, jpg);
    }
    out.baseColor = textureBufferCache.get(cKey);
  }

  // 2. Packed ORM JPEG (linear): R = 255 (neutral AO), G = Roughness remapped, B = Metallic
  if (paths.rough) {
    const oKey = `orm:${preset.key}:${TEX_SIZE}`;
    if (!textureBufferCache.has(oKey)) {
      const roughData = await getRawGrayBuffer(paths.rough);
      const orm = Buffer.allocUnsafe(TEX_SIZE * TEX_SIZE * 3);

      for (let i = 0; i < TEX_SIZE * TEX_SIZE; i++) {
        const rn = roughData[i] / 255;
        const rVal = preset.rMin + rn * (preset.rMax - preset.rMin);
        const idx = i * 3;
        orm[idx] = 255;
        orm[idx + 1] = Math.round(Math.min(1, Math.max(0.03, rVal)) * 255);
        orm[idx + 2] = Math.round(Math.min(1, Math.max(0, preset.metallic)) * 255);
      }

      const jpg = await sharp(orm, { raw: { width: TEX_SIZE, height: TEX_SIZE, channels: 3 } })
        .jpeg({ quality: 84 })
        .toBuffer();
      textureBufferCache.set(oKey, jpg);
    }
    out.orm = textureBufferCache.get(oKey);
  }

  // 3. NormalGL JPEG (linear) — clean micro-grain bump
  if (paths.normal && preset.normalScale > 0) {
    const nKey = `norm:${preset.tex}:${TEX_SIZE}`;
    if (!textureBufferCache.has(nKey)) {
      const jpg = await sharp(paths.normal)
        .resize(TEX_SIZE, TEX_SIZE, { fit: 'cover' })
        .removeAlpha()
        .jpeg({ quality: 86 })
        .toBuffer();
      textureBufferCache.set(nKey, jpg);
    }
    out.normal = textureBufferCache.get(nKey);
  }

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

async function upgradeModel(fileName) {
  const srcModel = path.join(MODELS_DIR, fileName);
  const origModel = path.join(ORIG_DIR, fileName);
  if (!fs.existsSync(origModel)) fs.copyFileSync(srcModel, origModel);

  const io = new NodeIO().registerExtensions([KHRMaterialsClearcoat]);
  const doc = await io.read(origModel);
  const clearcoatExt = doc.createExtension(KHRMaterialsClearcoat);

  const maxExtent = computeModelMaxExtent(doc);
  const tileSize = maxExtent * 0.22;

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

  async function getOrCreateMaterial(rawName) {
    const preset = classifyPart(rawName, fileName);
    if (matCache.has(preset.key)) return matCache.get(preset.key);

    const mat = doc.createMaterial(`PBR_${preset.key}`);
    const baked = await getBakedTexturesForPreset(preset);

    if (baked?.baseColor) {
      mat.setBaseColorFactor([1, 1, 1, preset.alpha]);
      mat.setBaseColorTexture(getOrCreateTex(`${preset.key}_base`, baked.baseColor));
    } else {
      mat.setBaseColorFactor([preset.color[0], preset.color[1], preset.color[2], preset.alpha]);
    }

    if (baked?.orm) {
      mat.setMetallicFactor(1.0);
      mat.setRoughnessFactor(1.0);
      mat.setMetallicRoughnessTexture(getOrCreateTex(`${preset.key}_orm`, baked.orm));
    } else {
      mat.setMetallicFactor(preset.metallic);
      mat.setRoughnessFactor((preset.rMin + preset.rMax) / 2);
    }

    if (baked?.normal) {
      mat.setNormalTexture(getOrCreateTex(`${preset.tex}_normal`, baked.normal));
      mat.setNormalScale(preset.normalScale);
    }

    if (preset.alpha < 1) {
      mat.setAlphaMode('BLEND');
      mat.setDoubleSided(true);
    }

    if (preset.clearcoat > 0) {
      const cc = clearcoatExt.createClearcoat()
        .setClearcoatFactor(preset.clearcoat)
        .setClearcoatRoughnessFactor(0.16);
      mat.setExtension('KHR_materials_clearcoat', cc);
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

  // Fix Engine-X CAD overlap: offset MACHINE-003 Belt guard outward (-X) so flywheel fan pulley,
  // motor pulley, and V-belt spin cleanly with ~14 mm clearance instead of clipping through the guard.
  if (fileName === 'rotary_screw_compressor.glb') {
    for (const node of doc.getRoot().listNodes()) {
      if ((node.getName() || '').toLowerCase() === 'belt guard') {
        const t = node.getTranslation();
        node.setTranslation([t[0] - 52, t[1], t[2]]);
      }
    }
  }

  for (const oldMat of doc.getRoot().listMaterials()) {
    if (!matCache.has(oldMat.getName().replace(/^PBR_/, ''))) oldMat.dispose();
  }

  fs.mkdirSync(OUT_BACKUP_DIR, { recursive: true });
  const backupOut = path.join(OUT_BACKUP_DIR, fileName);
  await io.write(backupOut, doc);
  fs.copyFileSync(backupOut, srcModel);

  const origMb = (fs.statSync(origModel).size / 1024 / 1024).toFixed(2);
  const newMb = (fs.statSync(srcModel).size / 1024 / 1024).toFixed(2);
  console.log(
    `[CLEAN PBR] ${fileName.padEnd(30)} ${origMb} -> ${newMb} MB | UV=${uvCount}/${primCount} | ` +
      `MAT=${matCache.size} | TEX=${doc.getRoot().listTextures().length}`
  );
}

async function main() {
  fs.mkdirSync(ORIG_DIR, { recursive: true });
  const files = fs.readdirSync(MODELS_DIR)
    .filter((f) => f.endsWith('.glb') && !f.includes('_legacy'))
    .sort();

  console.log(`Baking clean OEM PBR textures (${TEX_SIZE}px JPEG, NO PaintedMetal015/"SECTOR 4B") for ${files.length} GLBs...\n`);
  for (const f of files) await upgradeModel(f);
  console.log('\nDone! Every machine now has distinct clean OEM colors + authentic material finishes.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

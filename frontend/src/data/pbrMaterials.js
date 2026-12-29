import * as THREE from 'three';

/**
 * Procedural PBR Texture & Material Shader Library (zero external downloads, offline-safe).
 * Generates seamless tileable bump + roughness CanvasTextures once per session and maps
 * Engine-X CAD part names onto realistic MeshPhysicalMaterial industrial presets.
 */

const textureCache = new Map();

function createCanvasTexture(key, size, drawFn, repeatX = 2, repeatY = 2) {
  if (textureCache.has(key)) return textureCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

function getTextures() {
  // 1. Cast-iron pebble / sand-cast stipple
  const castBump = createCanvasTexture('cast_bump', 256, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967295;
    };
    for (let i = 0; i < 6500; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const r = 0.8 + rand() * 2.1;
      const v = Math.floor(96 + rand() * 72);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 3, 3);

  // 2. Directional brushed machined steel grain
  const brushedBump = createCanvasTexture('brushed_bump', 256, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967295;
    };
    for (let y = 0; y < s; y++) {
      const v = Math.floor(110 + rand() * 38);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, s, 1);
    }
    for (let i = 0; i < 220; i++) {
      const y = Math.floor(rand() * s);
      const x = Math.floor(rand() * s);
      const w = 30 + rand() * 90;
      const v = Math.floor(85 + rand() * 95);
      ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
      ctx.fillRect(x, y, w, 1);
    }
  }, 2, 2);

  // 3. Enameled copper winding wire ridges
  const coilBump = createCanvasTexture('coil_bump', 256, (ctx, s) => {
    for (let y = 0; y < s; y++) {
      const wave = Math.sin((y / s) * Math.PI * 2 * 24) * 0.5 + 0.5;
      const v = Math.floor(55 + wave * 185);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, s, 1);
    }
  }, 2, 2);

  // 4. Matte rubber / elastomer micro-grain
  const rubberBump = createCanvasTexture('rubber_bump', 256, (ctx, s) => {
    ctx.fillStyle = '#7c7c7c';
    ctx.fillRect(0, 0, s, s);
    let seed = 9001;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967295;
    };
    for (let i = 0; i < 8000; i++) {
      const v = Math.floor(105 + rand() * 48);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * s, rand() * s, 2, 2);
    }
  }, 4, 4);

  return { castBump, brushedBump, coilBump, rubberBump };
}

/**
 * Classifies a CAD part name into a realistic industrial PBR material descriptor.
 * Keeps original glTF vertex/base color when present only if it's already expressive,
 * otherwise applies authentic factory finishes (cast iron enamel, brushed steel, copper,
 * Inconel heat-tint, bronze, elastomer, safety yellow, red handwheel, glass, fluid).
 */
export function buildRealisticMaterial(rawName = '', sourceMat = null, envIntensity = 1.0) {
  const n = rawName.toLowerCase();
  const { castBump, brushedBump, coilBump, rubberBump } = getTextures();

  // Helper to create MeshPhysicalMaterial cleanly
  const make = (opts) =>
    new THREE.MeshPhysicalMaterial({
      envMapIntensity: envIntensity * (opts.envScale ?? 1.0),
      ...opts
    });

  // 1. Translucent process fluids (hot/cold channels & lubricating oil)
  if (n.includes('hot water channel')) {
    return make({
      color: 0xe6492d,
      metalness: 0.05,
      roughness: 0.16,
      transparent: true,
      opacity: 0.58,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      envScale: 1.2
    });
  }
  if (n.includes('cold water channel')) {
    return make({
      color: 0x0ea5e9,
      metalness: 0.05,
      roughness: 0.16,
      transparent: true,
      opacity: 0.58,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      envScale: 1.2
    });
  }
  if (n.includes('hydraulic oil') || n.includes('gear oil') || n.includes('crankcase oil')) {
    return make({
      color: 0xd99b26,
      metalness: 0.08,
      roughness: 0.12,
      transparent: true,
      opacity: 0.68,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envScale: 1.35
    });
  }

  // 2. Sight glasses & gauge lenses
  if (n.includes('sight glass') || n.includes('gauge')) {
    return make({
      color: 0xdceeff,
      metalness: 0.05,
      roughness: 0.06,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envScale: 1.6
    });
  }

  // 3. Enameled copper windings / coils / damper bars
  if (n.includes('coil') || n.includes('winding') || n.includes('damper') || n.includes('armature')) {
    return make({
      color: 0xb8622a,
      metalness: 0.88,
      roughness: 0.28,
      bumpMap: coilBump,
      bumpScale: 0.015,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
      envScale: 1.3
    });
  }

  // 4. Exhaust / high-temp Inconel & Ni-Resist turbine components
  if (n.includes('turbine housing') || n.includes('turbine inlet') || n.includes('turbine outlet')) {
    return make({
      color: 0x5c4738,
      metalness: 0.72,
      roughness: 0.62,
      bumpMap: castBump,
      bumpScale: 0.022,
      envScale: 0.9
    });
  }
  if (n.includes('turbine wheel') || n.includes('turbine blade') || n.includes('heat shield')) {
    return make({
      color: 0x73675b,
      metalness: 0.9,
      roughness: 0.34,
      bumpMap: brushedBump,
      bumpScale: 0.008,
      envScale: 1.25
    });
  }

  // 5. Bronze / brass (journal bearings, yoke nut, banjo bolts, thrust washers, grease fittings)
  if (
    n.includes('journal bearing') ||
    n.includes('thrust bearing') ||
    n.includes('thrust washer') ||
    n.includes('yoke nut') ||
    n.includes('backseat bushing') ||
    n.includes('banjo') ||
    n.includes('grease fitting') ||
    n.includes('brass')
  ) {
    return make({
      color: 0xc29346,
      metalness: 0.9,
      roughness: 0.28,
      bumpMap: brushedBump,
      bumpScale: 0.008,
      envScale: 1.35
    });
  }

  // 6. Elastomers, gaskets, belts, hoses, seals, packing rings
  if (
    n.includes('gasket') ||
    n.includes('seal') ||
    n.includes('packing') ||
    n.includes('hose') ||
    n.includes('belt') ||
    n.includes('spider') ||
    n.includes('wiper') ||
    n.includes('cable gland') ||
    n.includes('lining')
  ) {
    const isPacking = n.includes('packing');
    return make({
      color: isPacking ? 0x373c42 : 0x22262b,
      metalness: isPacking ? 0.25 : 0.04,
      roughness: isPacking ? 0.72 : 0.84,
      bumpMap: rubberBump,
      bumpScale: 0.012,
      envScale: 0.55
    });
  }

  // 7. Safety accents (handwheel, guards, hot-water ports, cold-water ports, solenoid coils)
  if (n.includes('handwheel')) {
    return make({
      color: 0xb92b27,
      metalness: 0.22,
      roughness: 0.36,
      bumpMap: castBump,
      bumpScale: 0.01,
      clearcoat: 0.55,
      clearcoatRoughness: 0.24,
      envScale: 1.1
    });
  }
  if (n.includes('belt guard') || n.includes('coupling guard') || n.includes('tightening bolt cover')) {
    return make({
      color: 0xe3a008,
      metalness: 0.18,
      roughness: 0.34,
      clearcoat: 0.45,
      clearcoatRoughness: 0.25,
      envScale: 1.0
    });
  }
  if (n.includes('hot water inlet') || n.includes('hot water outlet')) {
    return make({
      color: 0xc83e2b,
      metalness: 0.28,
      roughness: 0.42,
      bumpMap: castBump,
      bumpScale: 0.012,
      clearcoat: 0.35
    });
  }
  if (n.includes('cold water inlet') || n.includes('cold water outlet')) {
    return make({
      color: 0x1d6fa5,
      metalness: 0.28,
      roughness: 0.42,
      bumpMap: castBump,
      bumpScale: 0.012,
      clearcoat: 0.35
    });
  }
  if (n.includes('solenoid')) {
    return make({
      color: 0x26323f,
      metalness: 0.15,
      roughness: 0.48,
      clearcoat: 0.3
    });
  }
  if (n.includes('avr') || n.includes('regulator') || n.includes('diode') || n.includes('varistor')) {
    return make({
      color: 0x1f6f54,
      metalness: 0.22,
      roughness: 0.4,
      clearcoat: 0.45
    });
  }

  // 8. Polished chrome / stainless steel (shafts, piston rod, heat transfer plates, bolts, clamps, blades)
  if (n.includes('piston rod')) {
    return make({
      color: 0xe8edf2,
      metalness: 0.98,
      roughness: 0.09,
      clearcoat: 0.3,
      envScale: 1.65
    });
  }
  if (n.includes('heat transfer plate') || n.includes('start plate') || n.includes('end plate') || n.includes('carrying bar') || n.includes('guiding bar')) {
    return make({
      color: 0xd0d7df,
      metalness: 0.92,
      roughness: 0.24,
      bumpMap: brushedBump,
      bumpScale: 0.008,
      envScale: 1.35
    });
  }
  if (
    n.includes('compressor wheel') ||
    n.includes('compressor blade') ||
    n.includes('splitter blade') ||
    n.includes('impeller') ||
    n.includes('cooling fan')
  ) {
    const isPolyFan = n.includes('cooling fan');
    return make({
      color: isPolyFan ? 0x2b3440 : 0xd5dde6,
      metalness: isPolyFan ? 0.12 : 0.93,
      roughness: isPolyFan ? 0.48 : 0.2,
      bumpMap: isPolyFan ? rubberBump : brushedBump,
      bumpScale: 0.006,
      envScale: isPolyFan ? 0.8 : 1.45
    });
  }
  if (
    n.includes('shaft') ||
    n.includes('stem') ||
    n.includes('gear') ||
    n.includes('pinion') ||
    n.includes('bearing') ||
    n.includes('bolt') ||
    n.includes('nut') ||
    n.includes('stud') ||
    n.includes('key') ||
    n.includes('tie rod') ||
    n.includes('actuator rod') ||
    n.includes('clamp') ||
    n.includes('piston') ||
    n.includes('connecting rod') ||
    n.includes('valve spool') ||
    n.includes('lifting') ||
    n.includes('nameplate')
  ) {
    return make({
      color: n.includes('gear') || n.includes('pinion') ? 0xbfc7d1 : 0xd4dbe3,
      metalness: 0.9,
      roughness: n.includes('bearing') ? 0.16 : 0.26,
      bumpMap: brushedBump,
      bumpScale: 0.006,
      envScale: 1.35
    });
  }

  // 9. Aluminum housings (compressor volute, intercooler, intake filter, terminal box, stator core)
  if (n.includes('compressor housing') || n.includes('compressor inlet') || n.includes('compressor backplate') || n.includes('intercooler') || n.includes('aftercooler')) {
    return make({
      color: 0xbac4cf,
      metalness: 0.86,
      roughness: 0.34,
      bumpMap: castBump,
      bumpScale: 0.01,
      envScale: 1.25
    });
  }
  if (n.includes('stator core') || n.includes('rotor core') || n.includes('squirrel cage') || n.includes('main rotor')) {
    return make({
      color: 0x67727e,
      metalness: 0.84,
      roughness: 0.36,
      bumpMap: coilBump,
      bumpScale: 0.01,
      envScale: 1.15
    });
  }
  if (n.includes('intake air filter') || n.includes('return filter') || n.includes('suction strainer')) {
    return make({
      color: 0x3b82a6,
      metalness: 0.22,
      roughness: 0.45,
      clearcoat: 0.35,
      envScale: 0.95
    });
  }

  // 10. Grounding display stands & baseplates (subtle dark slate powder coat)
  if (n.includes('display stand') || n.includes('baseplate') || n.includes('base frame') || n.includes('base plate') || n.includes('saddle plate') || n.includes('foot')) {
    return make({
      color: 0x2a313a,
      metalness: 0.32,
      roughness: 0.62,
      bumpMap: castBump,
      bumpScale: 0.012,
      envScale: 0.75
    });
  }

  // 11. Pressure tanks, air receivers & cylinders (industrial painted enamel)
  if (n.includes('air receiver') || n.includes('oil tank') || n.includes('separator')) {
    return make({
      color: 0x235789,
      metalness: 0.32,
      roughness: 0.34,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22,
      bumpMap: castBump,
      bumpScale: 0.008,
      envScale: 1.15
    });
  }

  // 12. Painted cast-iron housings / frames / casings / bonnets / volutes
  if (
    n.includes('frame') ||
    n.includes('housing') ||
    n.includes('casing') ||
    n.includes('shield') ||
    n.includes('bonnet') ||
    n.includes('yoke') ||
    n.includes('valve body') ||
    n.includes('crankcase') ||
    n.includes('cylinder') ||
    n.includes('barrel') ||
    n.includes('manifold') ||
    n.includes('bracket') ||
    n.includes('terminal box') ||
    n.includes('fan cover') ||
    n.includes('pressure plate') ||
    n.includes('centre housing') ||
    n.includes('chra')
  ) {
    // Preserve distinctive factory tint when the raw GLB already carries a saturated hue
    const rawColor = sourceMat?.color?.clone?.();
    const isGrey = !rawColor || (Math.max(rawColor.r, rawColor.g, rawColor.b) - Math.min(rawColor.r, rawColor.g, rawColor.b)) < 0.08;
    let colorHex = 0x2c4e75;
    if (n.includes('centre housing') || n.includes('chra')) colorHex = 0x454a52;
    else if (n.includes('valve body') || n.includes('bonnet') || n.includes('yoke')) colorHex = 0x3b4654;
    else if (n.includes('pressure plate') || n.includes('frame plate')) colorHex = 0x274c77;
    else if (n.includes('cylinder') || n.includes('barrel')) colorHex = 0x355c7d;
    else if (n.includes('terminal box')) colorHex = 0x32465c;
    else if (n.includes('manifold') || n.includes('crankcase')) colorHex = 0x465260;

    return make({
      color: isGrey ? colorHex : rawColor,
      metalness: 0.44,
      roughness: 0.44,
      bumpMap: castBump,
      bumpScale: 0.018,
      clearcoat: 0.42,
      clearcoatRoughness: 0.28,
      envScale: 1.05
    });
  }

  // Fallback: upgrade whatever the GLB shipped with to physical shading + subtle cast micro-texture
  return make({
    color: sourceMat?.color ? sourceMat.color.clone() : 0x7a8594,
    metalness: Math.max(sourceMat?.metalness ?? 0.35, 0.3),
    roughness: Math.min(sourceMat?.roughness ?? 0.5, 0.52),
    bumpMap: brushedBump,
    bumpScale: 0.005,
    envScale: 1.0
  });
}

/**
 * Per-material envMapIntensity scale calibrated for metallic/dielectric contrast.
 * Bare chrome/steel reflect crisp warehouse highlights (1.20–1.50); matte rubber &
 * cast iron stay grounded without looking washed out (0.50–0.72).
 */
export function getMaterialEnvScale(mat = null, rawName = '') {
  const mName = String(mat?.name || '').toLowerCase();
  const pName = String(rawName || '').toLowerCase();
  const key = `${mName} ${pName}`;

  if (mName.includes('chrome_mirror') || key.includes('piston rod') || key.includes('coupling hub')) {
    return 1.5;
  }
  if (mName.includes('glass') || mName.includes('fluid_') || key.includes('sight glass')) {
    return 1.35;
  }
  if (
    mName.includes('stainless_machined') ||
    mName.includes('bronze_brass') ||
    mName.includes('copper_winding') ||
    mName.includes('inconel_machined')
  ) {
    return 1.32;
  }
  if (mName.includes('aluminum_cast') || mName.includes('fastener_dark_steel')) {
    return 1.2;
  }
  if (mName.includes('rubber_matte') || mName.includes('polymer_fan')) {
    return 0.5;
  }
  if (mName.includes('stand_cast_iron') || mName.includes('inconel_cast')) {
    return 0.58;
  }
  if (mName.includes('body_')) {
    return 0.72;
  }
  if (mName.includes('accent_') || mName.includes('paint_')) {
    return 0.85;
  }

  // Fallback derived straight from metallic factor for arbitrary glTF materials
  const metalness = typeof mat?.metalness === 'number' ? mat.metalness : 0;
  if (metalness >= 0.85) return 1.3;
  if (metalness >= 0.45) return 1.05;
  return 0.65;
}

/**
 * Generates a high-contrast procedural Industrial Warehouse PMREM environment
 * (dark steel rafters + bright overhead LED bay strips + warm skylight window)
 * so bare steel, bolts, and chrome show crisp specular reflections immediately.
 */
export function createIndustrialWarehousePMREM(pmremGenerator) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x141821);

  const addPanel = (color, intensity, pos, size, rot = [0, 0, 0]) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    envScene.add(mesh);
  };

  // Muted warm-grey concrete floor bounce (keeps underside shadows grounded)
  addPanel(0x4b5563, 0.7, [0, -6, 0], [36, 36], [-Math.PI / 2, 0, 0]);
  // Dark high-bay steel ceiling for strong specular contrast
  addPanel(0x0f172a, 0.6, [0, 9.5, 0], [36, 36], [Math.PI / 2, 0, 0]);

  // Crisp overhead high-bay LED strip fixtures (creates unmistakable metallic streak reflections)
  for (const x of [-6, 0, 6]) {
    addPanel(0xf8fafc, 8.5, [x, 8.8, -3.5], [1.4, 9.5], [Math.PI / 2, 0, 0]);
    addPanel(0xfef3c7, 6.5, [x, 8.8, 5.2], [1.1, 6.0], [Math.PI / 2, 0, 0]);
  }

  // Warm side skylight bay + cool opposite steel wall bounce
  addPanel(0xfffbeb, 4.2, [12, 3.2, 4], [10, 5.2], [0, -Math.PI / 2, 0]);
  addPanel(0x93c5fd, 2.2, [-12, 2.8, -2], [14, 6.5], [0, Math.PI / 2, 0]);
  // Strong rear-top rim strip to separate dark housings cleanly
  addPanel(0xe0f2fe, 5.0, [-3, 5.8, -11], [12, 2.4], [0, 0, 0]);
  addPanel(0xfed7aa, 2.4, [4, 2.2, 12], [9, 3.2], [0, Math.PI, 0]);

  const rt = pmremGenerator.fromScene(envScene, 0.02);
  envScene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
  return rt;
}

/**
 * Lighting presets calibrated for Studio viewer and Mobile WebAR camera environments.
 */
export const LIGHTING_PRESETS = {
  studio: {
    label: 'Studio',
    exposure: 1.1,
    envIntensity: 1.0,
    hemiSky: 0xfffdf8,
    hemiGround: 0x9ca3af,
    hemiIntensity: 0.72,
    keyColor: 0xffffff,
    keyIntensity: 1.9,
    fillColor: 0xdbeafe,
    fillIntensity: 0.8,
    rimColor: 0xffedd5,
    rimIntensity: 0.78,
    shadowOpacity: 0.18
  },
  daylight: {
    label: 'Daylight',
    exposure: 1.15,
    envIntensity: 1.15,
    hemiSky: 0xf0f7ff,
    hemiGround: 0x9ca3af,
    hemiIntensity: 1.05,
    keyColor: 0xfffbeb,
    keyIntensity: 2.15,
    fillColor: 0xbfdbfe,
    fillIntensity: 0.88,
    rimColor: 0xffffff,
    rimIntensity: 0.68,
    shadowOpacity: 0.24
  },
  shopfloor: {
    label: 'Shop Floor',
    exposure: 1.05,
    envIntensity: 1.05,
    hemiSky: 0xe2e8f0,
    hemiGround: 0x64748b,
    hemiIntensity: 0.82,
    keyColor: 0xfef3c7,
    keyIntensity: 1.7,
    fillColor: 0xbae6fd,
    fillIntensity: 0.85,
    rimColor: 0xe2e8f0,
    rimIntensity: 0.85,
    shadowOpacity: 0.22
  },
  darkbay: {
    label: 'Dark Bay',
    exposure: 1.0,
    envIntensity: 0.9,
    hemiSky: 0x94a3b8,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.5,
    keyColor: 0xfde68a,
    keyIntensity: 1.55,
    fillColor: 0x60a5fa,
    fillIntensity: 0.75,
    rimColor: 0x38bdf8,
    rimIntensity: 1.15,
    shadowOpacity: 0.34
  }
};

import * as THREE from 'three';

/**
 * Procedural Connected Open-Bay Industrial Environment Kit for all 10 IndusXR machines.
 * Zero extra GLB downloads — instant offline rendering with realistic PBR materials.
 *
 * Two-phase lifecycle:
 *   1. createIndustrialEnvironment(machineId, floorY) — mounts static pad/bay shell immediately.
 *   2. envRig.attachToAssembly(assemblyGroup, machineBox, resolveAnchor) — anchors power cables,
 *      flanged process piping, collars, stanchions, and coupled equipment directly to real CAD
 *      node world-space Box3 faces & outward normals after the GLB finishes loading & grounding.
 */

const POWERED_MACHINES = new Set([
  'MACHINE-001', 'MACHINE-002', 'MACHINE-003', 'MACHINE-004',
  'MACHINE-006', 'MACHINE-007', 'MACHINE-009'
]);

const DEFAULT_UP = new THREE.Vector3(0, 1, 0);

function stdMat(color, metalness = 0.4, roughness = 0.5, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
}

function makeConcreteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c8c4b8';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(70, 66, 58, 0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.strokeRect(256, 2, 254, 252);
  ctx.strokeRect(2, 256, 252, 254);
  ctx.strokeRect(256, 256, 254, 254);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 165 + Math.floor((Math.random() - 0.5) * 44);
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 8},0.32)`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 3.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Radial alpha-feather mask keeping the inner concrete bay (OSHA border, grate, bollards,
 * MCC cabinet, and anchored pipes) crisp while melting the outer perimeter smoothly into
 * the ground-projected warehouse floor with zero hard slab cliff.
 */
function makePadAlphaMask() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, size * 0.28, cx, cx, size * 0.495);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.45, '#ffffff');
  grad.addColorStop(0.75, '#7f7f7f');
  grad.addColorStop(1.0, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makeBeltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#334155';
  for (let x = 0; x < 256; x += 32) {
    ctx.fillRect(x, 0, 10, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function disposeObjectSubtree(root, extraTextures = []) {
  const geos = new Set();
  const mats = new Set();
  root.traverse((o) => {
    if (o.geometry) geos.add(o.geometry);
    if (o.material) {
      if (Array.isArray(o.material)) o.material.forEach((m) => mats.add(m));
      else mats.add(o.material);
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  extraTextures.forEach((t) => t?.dispose());
}

/** Places a bolted flange collar ring flush at `point` aligned to `normal`. */
function addBoltedCollar(parent, point, normal, radius) {
  const collar = new THREE.Group();
  const flangeMat = stdMat(0x475569, 0.82, 0.34);
  const boltMat = stdMat(0x1e293b, 0.9, 0.4);
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.56, radius * 1.56, Math.max(0.035, radius * 0.42), 20),
    flangeMat
  );
  disc.castShadow = true;
  disc.receiveShadow = true;
  collar.add(disc);

  const boltCount = 6;
  const boltGeo = new THREE.CylinderGeometry(radius * 0.14, radius * 0.14, Math.max(0.055, radius * 0.62), 6);
  const boltRadius = radius * 1.28;
  for (let i = 0; i < boltCount; i++) {
    const ang = (i / boltCount) * Math.PI * 2;
    const b = new THREE.Mesh(boltGeo, boltMat);
    b.position.set(Math.cos(ang) * boltRadius, 0, Math.sin(ang) * boltRadius);
    collar.add(b);
  }

  collar.position.copy(point);
  const dir = normal.clone().normalize();
  if (dir.lengthSq() > 1e-4) {
    collar.quaternion.setFromUnitVectors(DEFAULT_UP, dir);
  }
  parent.add(collar);
  return collar;
}

/** Adds a vertical steel pipe stanchion grounded cleanly from pipePoint down to floorY. */
function addStanchion(parent, pipePoint, floorY, radius = 0.04) {
  const h = pipePoint.y - floorY;
  if (h <= 0.06) return;
  const mat = stdMat(0x334155, 0.72, 0.46);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.75, radius * 0.85, h, 10), mat);
  post.position.set(pipePoint.x, floorY + h * 0.5, pipePoint.z);
  post.castShadow = true;
  post.receiveShadow = true;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(radius * 5.2, 0.03, radius * 5.2), mat);
  foot.position.set(pipePoint.x, floorY + 0.015, pipePoint.z);
  foot.receiveShadow = true;
  parent.add(post, foot);
}

/** Adds a recessed floor manifold/header saddle plate at (x, floorY, z). */
function addFloorHeaderBase(parent, x, z, floorY, radius = 0.14) {
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.7, radius * 1.85, 0.055, 16),
    stdMat(0x334155, 0.75, 0.48)
  );
  plate.position.set(x, floorY + 0.0275, z);
  plate.receiveShadow = true;
  parent.add(plate);
}

function addCurvedPipe(parent, points, radius, mat, flangePositions = []) {
  const vecs = points.map((p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2])));
  const curve = new THREE.CatmullRomCurve3(vecs);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, radius, 14, false), mat);
  tube.castShadow = true;
  tube.receiveShadow = true;
  parent.add(tube);

  const flangeMat = stdMat(0x475569, 0.78, 0.35);
  for (const t of flangePositions) {
    const pos = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const fl = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.48, radius * 1.48, Math.max(0.032, radius * 0.44), 16),
      flangeMat
    );
    fl.position.copy(pos);
    fl.quaternion.setFromUnitVectors(DEFAULT_UP, tangent);
    parent.add(fl);
  }
  return curve;
}

function makeFlowPulses(parent, curve, colorHex, count = 4, radius = 0.042) {
  const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92 });
  const geo = new THREE.SphereGeometry(radius, 10, 10);
  const pulses = [];
  for (let i = 0; i < count; i++) {
    const s = new THREE.Mesh(geo, mat);
    parent.add(s);
    pulses.push({ mesh: s, curve, offset: i / count, mat });
  }
  return pulses;
}

/** Grounds any Object3D cleanly so its world Box3.min.y rests exactly on targetY. */
function groundToY(obj, targetY) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (!box.isEmpty()) {
    obj.position.y += targetY - box.min.y;
    obj.updateMatrixWorld(true);
  }
}

/** Pushes a horizontal prop clear of machineBox expanded by margin along dominant X/Z axis. */
function ensureHorizontalClearance(obj, machineBox, margin = 0.35, preferredDir = null) {
  if (!machineBox || machineBox.isEmpty()) return;
  obj.updateMatrixWorld(true);
  const oBox = new THREE.Box3().setFromObject(obj);
  if (oBox.isEmpty()) return;
  const padded = machineBox.clone().expandByScalar(margin);
  // Ignore vertical expansion on floor check; test horizontal X/Z overlap
  padded.min.y = -Infinity;
  padded.max.y = Infinity;
  if (!oBox.intersectsBox(padded)) return;

  const mCenter = machineBox.getCenter(new THREE.Vector3());
  const oCenter = oBox.getCenter(new THREE.Vector3());
  const dx = oCenter.x - mCenter.x;
  const dz = oCenter.z - mCenter.z;
  const pushZ = preferredDir === 'z' || (preferredDir !== 'x' && Math.abs(dz) > Math.abs(dx));

  if (pushZ) {
    const shift = dz >= 0 ? padded.max.z - oBox.min.z : padded.min.z - oBox.max.z;
    obj.position.z += shift;
  } else {
    const shift = dx >= 0 ? padded.max.x - oBox.min.x : padded.min.x - oBox.max.x;
    obj.position.x += shift;
  }
  obj.updateMatrixWorld(true);
}

function addSafetyBollard(parent, x, z, floorY) {
  const bGroup = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.18), stdMat(0x334155, 0.7, 0.45));
  base.position.y = 0.0125;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.68, 14), stdMat(0xeab308, 0.15, 0.35));
  post.position.y = 0.352;
  post.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.057, 0.057, 0.09, 14), stdMat(0x0f172a, 0.1, 0.7));
  stripe.position.y = 0.52;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), stdMat(0x0f172a, 0.2, 0.5));
  cap.position.y = 0.692;
  bGroup.add(base, post, stripe, cap);
  bGroup.position.set(x, floorY, z);
  groundToY(bGroup, floorY);
  parent.add(bGroup);
  return bGroup;
}

function buildBayShell(group, floorY, texturesToDispose) {
  const concreteTex = makeConcreteTexture();
  const padAlpha = makePadAlphaMask();
  texturesToDispose.push(concreteTex, padAlpha);

  // Seamless radial-feathered concrete floor pad (zero hard slab cliff)
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(10.6, 9.6),
    stdMat(0xdcd8cc, 0.04, 0.9, {
      map: concreteTex,
      alphaMap: padAlpha,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, floorY + 0.001, -0.35);
  pad.receiveShadow = true;
  group.add(pad);

  // Yellow OSHA safety boundary box
  const stripeMat = stdMat(0xeab308, 0.05, 0.65);
  const w = 4.6, d = 3.6, th = 0.065;
  const front = new THREE.Mesh(new THREE.BoxGeometry(w, 0.008, th), stripeMat);
  front.position.set(0, floorY + 0.004, d / 2);
  const back = front.clone();
  back.position.z = -d / 2;
  const left = new THREE.Mesh(new THREE.BoxGeometry(th, 0.008, d), stripeMat);
  left.position.set(-w / 2, floorY + 0.004, 0);
  const right = left.clone();
  right.position.x = w / 2;
  group.add(front, back, left, right);

  // Corner safety bollards (grounded cleanly to floorY)
  addSafetyBollard(group, -2.65, 1.95, floorY);
  addSafetyBollard(group, 2.65, 1.95, floorY);
  addSafetyBollard(group, -2.65, -2.05, floorY);
  addSafetyBollard(group, 2.65, -2.05, floorY);

  // Floor recessed steel drain grate (front-right corner)
  const grate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.01, 0.42), stdMat(0x334155, 0.72, 0.48));
  grate.position.set(1.55, floorY + 0.005, 1.25);
  group.add(grate);

  // Rear open structural steel I-beam portal frame (keeps front & sides 100% open for 360° orbit)
  const beamMat = stdMat(0x475569, 0.72, 0.42);
  const colL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.3, 0.18), beamMat);
  colL.position.set(-3.35, floorY + 1.65, -2.95);
  colL.castShadow = true;
  const colR = colL.clone();
  colR.position.x = 3.35;
  const cross = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.18, 0.2), beamMat);
  cross.position.set(0, floorY + 3.22, -2.95);
  cross.castShadow = true;

  // Overhead galvanized cable tray & utility header rail along rear beam (z = -2.62)
  const tray = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.05, 0.34), stdMat(0x94a3b8, 0.78, 0.32));
  tray.position.set(0, floorY + 2.72, -2.62);
  const rearHeaderRail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 6.4, 14),
    stdMat(0x475569, 0.76, 0.36)
  );
  rearHeaderRail.rotation.z = Math.PI / 2;
  rearHeaderRail.position.set(0, floorY + 2.38, -2.62);
  group.add(colL, colR, cross, tray, rearHeaderRail);
}

function buildPowerFeed(dynGroup, floorY, machineId, machineBox, getAnchor) {
  const cabX = -2.35;
  const cabZ = -2.42;

  const cabGroup = new THREE.Group();
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.48, 0.38), stdMat(0x64748b, 0.45, 0.46));
  cab.position.set(0, 0.84, 0);
  cab.castShadow = true;
  cab.receiveShadow = true;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.1, 0.44), stdMat(0x1e293b, 0.4, 0.65));
  plinth.position.set(0, 0.05, 0);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.28, 0.03), stdMat(0x94a3b8, 0.35, 0.4));
  door.position.set(0, 0.86, 0.2);
  const hv = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.02), stdMat(0xfacc15, 0.1, 0.45));
  hv.position.set(0, 1.05, 0.225);
  hv.rotation.z = Math.PI / 4;

  const ledMat = stdMat(0x22c55e, 0.1, 0.2, { emissive: 0x22c55e, emissiveIntensity: 1.0 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), ledMat);
  led.position.set(0.24, 1.22, 0.225);
  cabGroup.add(cab, plinth, door, hv, led);
  cabGroup.position.set(cabX, floorY, cabZ);
  groundToY(cabGroup, floorY);
  ensureHorizontalClearance(cabGroup, machineBox, 0.35, 'z');
  dynGroup.add(cabGroup);

  const cableMat = stdMat(0x1e293b, 0.18, 0.72);
  const cabPos = cabGroup.position;

  // Overhead vertical feeder riser from cable tray down into MCC cabinet
  addCurvedPipe(dynGroup, [
    [cabPos.x, floorY + 2.72, -2.62],
    [cabPos.x, floorY + 2.05, cabPos.z],
    [cabPos.x, floorY + 1.56, cabPos.z]
  ], 0.042, cableMat);

  // Anchor armored power cable directly into 'cable gland' (fallback 'terminal box' or machineBox edge)
  const glandAnchor =
    getAnchor('cable gland') ||
    getAnchor('terminal box') ||
    getAnchor('control panel') ||
    getAnchor('alternator housing');

  const endPt = glandAnchor
    ? glandAnchor.surfacePoint.clone()
    : new THREE.Vector3(machineBox.min.x + 0.2, floorY + 0.78, (machineBox.min.z + machineBox.max.z) * 0.5);
  const endNorm = glandAnchor ? glandAnchor.normal.clone() : new THREE.Vector3(-1, 0, 0);
  const approachPt = endPt.clone().addScaledVector(endNorm, 0.22);

  if (glandAnchor) {
    addBoltedCollar(dynGroup, endPt, endNorm, 0.045);
  }

  const startPt = new THREE.Vector3(cabPos.x + 0.28, floorY + 0.36, cabPos.z + 0.18);
  const floorDrop = new THREE.Vector3(cabPos.x + 0.55, floorY + 0.045, Math.min(cabPos.z + 0.78, machineBox.min.z - 0.35));
  const floorRun = new THREE.Vector3(approachPt.x - 0.22, floorY + 0.045, Math.min(approachPt.z, machineBox.min.z - 0.28));
  const riserMid = new THREE.Vector3(approachPt.x, Math.max(floorY + 0.25, approachPt.y * 0.5 + floorY * 0.5), approachPt.z);

  const mainCableCurve = addCurvedPipe(dynGroup, [
    startPt,
    floorDrop,
    floorRun,
    riserMid,
    approachPt,
    endPt
  ], 0.034, cableMat);

  const powerPulses = makeFlowPulses(dynGroup, mainCableCurve, 0x4ade80, 3, 0.048);
  return { ledMat, powerPulses };
}

function buildCoupledEquipment(dynGroup, floorY, machineId, machineBox, getAnchor, texturesToDispose) {
  const pipeSteel = stdMat(0x64748b, 0.78, 0.32);
  const pipeBlue = stdMat(0x0284c7, 0.28, 0.38);
  const pipeRed = stdMat(0xdc2626, 0.28, 0.38);
  const pipeDark = stdMat(0x334155, 0.65, 0.44);
  const hoseMat = stdMat(0x111827, 0.08, 0.85);
  const pulses = [];
  const animatedBelts = [];
  const rotatingProps = [];

  if (machineId === 'MACHINE-001') {
    // Align coupled pulley + load shaft strictly to 'motor shaft' world Y, Z, and +X end face
    const shaftAnchor = getAnchor('motor shaft');
    const shaftEndX = shaftAnchor ? shaftAnchor.box.max.x : machineBox.max.x;
    const shaftY = shaftAnchor ? shaftAnchor.center.y : (machineBox.min.y + machineBox.max.y) * 0.5;
    const shaftZ = shaftAnchor ? shaftAnchor.center.z : (machineBox.min.z + machineBox.max.z) * 0.5;
    const standHeight = Math.max(0.28, shaftY - floorY - 0.06);

    const coupledGroup = new THREE.Group();
    const stand = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, standHeight, 0.52),
      stdMat(0x334155, 0.6, 0.48)
    );
    stand.position.set(shaftEndX + 0.42, floorY + standHeight * 0.5, shaftZ);
    stand.castShadow = true;
    stand.receiveShadow = true;

    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.16, 0.28),
      stdMat(0x475569, 0.72, 0.4)
    );
    pillow.position.set(shaftEndX + 0.42, shaftY - 0.04, shaftZ);

    const loadShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.68, 16),
      stdMat(0xcbd5e1, 0.92, 0.2)
    );
    loadShaft.rotation.z = Math.PI / 2;
    loadShaft.position.set(shaftEndX + 0.34, shaftY, shaftZ);

    const pulley = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.16, 24),
      stdMat(0x94a3b8, 0.85, 0.28)
    );
    pulley.rotation.z = Math.PI / 2;
    pulley.position.set(shaftEndX + 0.16, shaftY, shaftZ);
    pulley.castShadow = true;

    const couplingCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.09, 16),
      stdMat(0x1e293b, 0.8, 0.35)
    );
    couplingCollar.rotation.z = Math.PI / 2;
    couplingCollar.position.set(shaftEndX + 0.04, shaftY, shaftZ);

    coupledGroup.add(stand, pillow, loadShaft, pulley, couplingCollar);
    groundToY(stand, floorY);
    dynGroup.add(coupledGroup);
    rotatingProps.push(pulley);
  } else if (machineId === 'MACHINE-002') {
    // Anchor suctionCurve flush to 'suction flange' -> floor header/saddle at floorY (no baseplate clipping!)
    const suc = getAnchor('suction flange');
    const sucR = 0.095;
    if (suc) {
      const p0 = suc.surfacePoint.clone();
      const n0 = suc.normal.clone();
      addBoltedCollar(dynGroup, p0, n0, sucR);
      const out1 = p0.clone().addScaledVector(n0, 0.38);
      const clearX = Math.abs(n0.x) > 0.5 ? out1.x + Math.sign(n0.x) * 0.22 : p0.x;
      const clearZ = Math.abs(n0.z) > 0.5 ? out1.z + Math.sign(n0.z) * 0.32 : out1.z;
      const elbow = new THREE.Vector3(clearX, out1.y, clearZ);
      const floorPt = new THREE.Vector3(clearX + (Math.abs(n0.x) > 0.5 ? 0 : 0.28), floorY + 0.055, clearZ);
      const suctionCurve = addCurvedPipe(dynGroup, [p0, out1, elbow, floorPt], sucR, pipeBlue, [0.45]);
      addFloorHeaderBase(dynGroup, floorPt.x, floorPt.z, floorY, sucR);
      pulses.push(...makeFlowPulses(dynGroup, suctionCurve, 0x7dd3fc, 4, 0.048));
    }

    // Anchor dischargeCurve flush to 'discharge flange' -> overhead rear header rail (z = -2.62)
    const dis = getAnchor('discharge flange');
    const disR = 0.082;
    if (dis) {
      const p0 = dis.surfacePoint.clone();
      const n0 = dis.normal.y > 0.2 ? dis.normal.clone() : new THREE.Vector3(0, 1, 0);
      // Solid discharge nozzle neck connecting the flattened horizontal flange cleanly down into the volute casing
      const neckH = 0.22;
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(disR * 1.06, disR * 1.18, neckH, 20),
        stdMat(0x0c7484, 0.32, 0.42)
      );
      neck.position.set(p0.x, p0.y - neckH * 0.5, p0.z);
      neck.castShadow = true;
      neck.receiveShadow = true;
      dynGroup.add(neck);
      addBoltedCollar(dynGroup, p0, n0, disR);
      const topY = floorY + 2.38;
      const rise1 = new THREE.Vector3(p0.x, Math.max(p0.y + 0.35, topY - 0.12), p0.z);
      const backElbow = new THREE.Vector3(p0.x, topY, -1.35);
      const headerJoin = new THREE.Vector3(p0.x, topY, -2.62);
      const dischargeCurve = addCurvedPipe(dynGroup, [p0, rise1, backElbow, headerJoin], disR, pipeBlue, [0.35, 0.72]);
      addBoltedCollar(dynGroup, headerJoin, new THREE.Vector3(0, 0, 1), disR);
      pulses.push(...makeFlowPulses(dynGroup, dischargeCurve, 0x38bdf8, 5, 0.046));
    }
  } else if (machineId === 'MACHINE-005') {
    // Anchor ALL 4 DN100 ports cleanly with bolted collars & floor-grounded pipe stanchions
    const portDefs = [
      { match: 'hot water inlet', mat: pipeRed, pulse: 0xfdba74, isHot: true },
      { match: 'hot water outlet', mat: pipeRed, pulse: 0xfb923c, isHot: true },
      { match: 'cold water inlet', mat: pipeBlue, pulse: 0x7dd3fc, isHot: false },
      { match: 'cold water outlet', mat: pipeBlue, pulse: 0x38bdf8, isHot: false }
    ];
    const portR = 0.072;
    portDefs.forEach((pd, idx) => {
      const a = getAnchor(pd.match);
      if (!a) return;
      const p0 = a.surfacePoint.clone();
      const n0 = a.normal.clone();
      addBoltedCollar(dynGroup, p0, n0, portR);

      const out1 = p0.clone().addScaledVector(n0, 0.34);
      const sideX = Math.min(machineBox.min.x - 0.52, out1.x - 0.25);
      const midZ = -1.25 - (idx % 2) * 0.28;
      const bend = new THREE.Vector3(sideX, out1.y, out1.z);

      if (pd.isHot) {
        // Route upper/hot ports back into overhead rear header (z = -2.62)
        const rearPt = new THREE.Vector3(sideX - 0.12 * (idx % 2), floorY + 2.38, -2.62);
        const midRear = new THREE.Vector3(sideX - 0.12 * (idx % 2), out1.y, midZ);
        const curve = addCurvedPipe(dynGroup, [p0, out1, bend, midRear, rearPt], portR, pd.mat, [0.32, 0.72]);
        addBoltedCollar(dynGroup, rearPt, new THREE.Vector3(0, 0, 1), portR);
        addStanchion(dynGroup, midRear, floorY, 0.036);
        pulses.push(...makeFlowPulses(dynGroup, curve, pd.pulse, 4, 0.042));
      } else {
        // Route cold ports down onto grounded floor header base (z = -1.45 - offset)
        const floorPt = new THREE.Vector3(sideX - 0.24, floorY + 0.055, -1.55 - (idx % 2) * 0.36);
        const dropTop = new THREE.Vector3(sideX - 0.24, out1.y, floorPt.z);
        const curve = addCurvedPipe(dynGroup, [p0, out1, bend, dropTop, floorPt], portR, pd.mat, [0.38, 0.78]);
        addFloorHeaderBase(dynGroup, floorPt.x, floorPt.z, floorY, portR);
        addStanchion(dynGroup, bend, floorY, 0.034);
        pulses.push(...makeFlowPulses(dynGroup, curve, pd.pulse, 4, 0.042));
      }
    });
  } else if (machineId === 'MACHINE-003') {
    const airAnchor = getAnchor('aftercooler') || getAnchor('air receiver');
    const p0 = airAnchor ? airAnchor.surfacePoint.clone() : new THREE.Vector3(machineBox.max.x, floorY + 1.12, -0.1);
    const airCurve = addCurvedPipe(dynGroup, [
      p0,
      [p0.x + 0.45, p0.y + 0.25, p0.z],
      [p0.x + 0.45, floorY + 2.38, -0.8],
      [p0.x + 0.45, floorY + 2.38, -2.62]
    ], 0.072, pipeSteel, [0.22, 0.6]);
    addBoltedCollar(dynGroup, new THREE.Vector3(p0.x + 0.45, floorY + 2.38, -2.62), new THREE.Vector3(0, 0, 1), 0.072);
    pulses.push(...makeFlowPulses(dynGroup, airCurve, 0xbae6fd, 5, 0.042));
  } else if (machineId === 'MACHINE-004') {
    const beltTex = makeBeltTexture();
    texturesToDispose.push(beltTex);
    const convGroup = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.22, 0.9), stdMat(0x475569, 0.65, 0.45));
    frame.position.set(0, 0.72, 0);
    frame.castShadow = true;
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.1), stdMat(0x334155, 0.7, 0.45));
    leg1.position.set(0.62, 0.36, 0.35);
    const leg2 = leg1.clone();
    leg2.position.z = -0.35;
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(1.58, 0.06, 0.76),
      stdMat(0x1e293b, 0.05, 0.85, { map: beltTex })
    );
    belt.position.set(0, 0.86, 0);
    convGroup.add(frame, leg1, leg2, belt);
    convGroup.position.set(machineBox.max.x + 1.25, floorY, 0.15);
    groundToY(convGroup, floorY);
    ensureHorizontalClearance(convGroup, machineBox, 0.35, 'x');
    dynGroup.add(convGroup);
    animatedBelts.push(beltTex);
  } else if (machineId === 'MACHINE-006') {
    const pressGroup = new THREE.Group();
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.95, 0.16), stdMat(0x334155, 0.7, 0.45));
    postL.position.set(0, 0.975, -0.58);
    const postR = postL.clone();
    postR.position.z = 0.58;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 1.38), stdMat(0xd97706, 0.25, 0.4));
    crown.position.set(0, 1.92, 0);
    pressGroup.add(postL, postR, crown);
    pressGroup.position.set(machineBox.max.x + 0.65, floorY, 0);
    groundToY(pressGroup, floorY);
    ensureHorizontalClearance(pressGroup, machineBox, 0.35, 'x');
    dynGroup.add(pressGroup);
  } else if (machineId === 'MACHINE-007') {
    const drumGroup = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.42), stdMat(0x334155, 0.6, 0.48));
    stand.position.set(0, 0.26, 0);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.52, 22), stdMat(0x475569, 0.72, 0.38));
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, 0.72, 0);
    drum.castShadow = true;
    drumGroup.add(stand, drum);
    drumGroup.position.set(0, floorY, machineBox.max.z + 0.78);
    groundToY(drumGroup, floorY);
    ensureHorizontalClearance(drumGroup, machineBox, 0.35, 'z');
    dynGroup.add(drumGroup);
    rotatingProps.push(drum);
  } else if (machineId === 'MACHINE-008') {
    const bodyY = (machineBox.min.y + machineBox.max.y) * 0.42;
    const pipeR = 0.115;
    const pipeL = addCurvedPipe(dynGroup, [
      [machineBox.min.x - 1.7, bodyY, 0],
      [machineBox.min.x, bodyY, 0]
    ], pipeR, pipeSteel, [0.18, 0.9]);
    const pipeRCurve = addCurvedPipe(dynGroup, [
      [machineBox.max.x, bodyY, 0],
      [machineBox.max.x + 1.7, bodyY, 0]
    ], pipeR, pipeSteel, [0.1, 0.82]);
    addBoltedCollar(dynGroup, new THREE.Vector3(machineBox.min.x, bodyY, 0), new THREE.Vector3(-1, 0, 0), pipeR);
    addBoltedCollar(dynGroup, new THREE.Vector3(machineBox.max.x, bodyY, 0), new THREE.Vector3(1, 0, 0), pipeR);
    for (const sx of [machineBox.min.x - 1.05, machineBox.max.x + 1.05]) {
      const sup = new THREE.Mesh(new THREE.BoxGeometry(0.18, Math.max(0.2, bodyY - floorY - pipeR * 0.5), 0.32), pipeDark);
      sup.position.set(sx, floorY, 0);
      groundToY(sup, floorY);
      dynGroup.add(sup);
    }
    pulses.push(...makeFlowPulses(dynGroup, pipeL, 0x38bdf8, 3, 0.05));
    pulses.push(...makeFlowPulses(dynGroup, pipeRCurve, 0x38bdf8, 3, 0.05));
  } else if (machineId === 'MACHINE-009') {
    const engGroup = new THREE.Group();
    const engine = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.96, 0.88), stdMat(0x334155, 0.52, 0.52));
    engine.position.set(0, 0.48, 0);
    engine.castShadow = true;
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.4, 14), pipeDark);
    stack.position.set(0.32, 1.66, -0.22);
    engGroup.add(engine, stack);
    engGroup.position.set(machineBox.max.x + 0.95, floorY, 0);
    groundToY(engGroup, floorY);
    ensureHorizontalClearance(engGroup, machineBox, 0.35, 'x');
    dynGroup.add(engGroup);
  } else if (machineId === 'MACHINE-010') {
    const ex = getAnchor('turbine');
    const comp = getAnchor('compressor inlet') || getAnchor('compressor housing');
    if (ex) {
      const rearPt = new THREE.Vector3(ex.surfacePoint.x + 0.65, floorY + 2.38, -2.62);
      const exCurve = addCurvedPipe(dynGroup, [ex.surfacePoint, ex.surfacePoint.clone().addScaledVector(ex.normal, 0.35), rearPt], 0.095, stdMat(0x7c2d12, 0.4, 0.7), [0.3, 0.75]);
      addBoltedCollar(dynGroup, ex.surfacePoint, ex.normal, 0.095);
      pulses.push(...makeFlowPulses(dynGroup, exCurve, 0xfb923c, 4, 0.048));
    }
    if (comp) {
      const floorPt = new THREE.Vector3(comp.surfacePoint.x - 0.65, floorY + 0.055, -1.35);
      const airCurve = addCurvedPipe(dynGroup, [comp.surfacePoint, comp.surfacePoint.clone().addScaledVector(comp.normal, 0.35), floorPt], 0.085, pipeBlue, [0.35]);
      addBoltedCollar(dynGroup, comp.surfacePoint, comp.normal, 0.085);
      addFloorHeaderBase(dynGroup, floorPt.x, floorPt.z, floorY, 0.085);
      pulses.push(...makeFlowPulses(dynGroup, airCurve, 0x7dd3fc, 4, 0.044));
    }
  }

  return { pulses, animatedBelts, rotatingProps };
}

export function createIndustrialEnvironment(machineId = 'MACHINE-001', floorY = -0.95) {
  const id = String(machineId).toUpperCase();
  const group = new THREE.Group();
  group.name = `env_${id}`;
  const shellTextures = [];
  let dynTextures = [];
  let dynGroup = null;
  let power = null;
  let coupled = { pulses: [], animatedBelts: [], rotatingProps: [] };
  let allPulses = [];
  let powerPulses = [];
  const tmpPt = new THREE.Vector3();

  // Phase 1: static concrete pad + rear open steel portal + bollards (instant mount)
  buildBayShell(group, floorY, shellTextures);

  // Phase 2: anchor power cables, flanged piping & coupled gear to real CAD nodes
  function attachToAssembly(assemblyGroup, machineBox, resolveAnchor) {
    if (dynGroup) {
      group.remove(dynGroup);
      disposeObjectSubtree(dynGroup, dynTextures);
      dynTextures = [];
    }
    dynGroup = new THREE.Group();
    dynGroup.name = `env_dyn_${id}`;
    group.add(dynGroup);

    const getAnchor = (matchStr) =>
      typeof resolveAnchor === 'function' ? resolveAnchor(assemblyGroup, matchStr, null, machineBox) : null;

    power = POWERED_MACHINES.has(id)
      ? buildPowerFeed(dynGroup, floorY, id, machineBox, getAnchor)
      : null;
    coupled = buildCoupledEquipment(dynGroup, floorY, id, machineBox, getAnchor, dynTextures);
    allPulses = [...(coupled.pulses || [])];
    powerPulses = power?.powerPulses || [];
  }

  return {
    group,
    attachToAssembly,
    update(elapsed, dt, { isPowered = true, flowSpeed = 1, exploded = false } = {}) {
      const fSpeed = exploded ? 0 : flowSpeed;

      if (power) {
        power.ledMat.color.setHex(isPowered ? 0x22c55e : 0x334155);
        power.ledMat.emissive.setHex(isPowered ? 0x22c55e : 0x000000);
        power.ledMat.emissiveIntensity = isPowered ? 0.9 + Math.sin(elapsed * 4) * 0.15 : 0;
        for (const p of powerPulses) {
          p.mesh.visible = isPowered && !exploded;
          if (isPowered) {
            const u = (elapsed * 0.55 + p.offset) % 1;
            p.curve.getPoint(u, tmpPt);
            p.mesh.position.copy(tmpPt);
          }
        }
      }

      for (const p of allPulses) {
        p.mesh.visible = fSpeed > 0.05;
        if (p.mesh.visible) {
          const u = (elapsed * 0.35 * fSpeed + p.offset) % 1;
          p.curve.getPoint(u, tmpPt);
          p.mesh.position.copy(tmpPt);
        }
      }

      for (const bt of coupled.animatedBelts) {
        if (isPowered && !exploded) bt.offset.x = (elapsed * 0.55) % 1;
      }

      for (const rp of coupled.rotatingProps) {
        if (isPowered && !exploded) {
          if (id === 'MACHINE-007') rp.rotation.z += dt * 1.1;
          else rp.rotation.x += dt * 2.2;
        }
      }
    },
    dispose() {
      if (dynGroup) disposeObjectSubtree(dynGroup, dynTextures);
      disposeObjectSubtree(group, shellTextures);
    }
  };
}

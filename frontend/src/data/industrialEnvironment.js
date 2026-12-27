import * as THREE from 'three';

/**
 * Procedural Connected Open-Bay Industrial Environment Kit for all 10 IndusXR machines.
 * Zero extra GLB downloads — instant offline rendering with realistic PBR materials:
 *   - Brushed concrete shop floor + painted yellow OSHA safety border + floor drain grate
 *   - 4 corner steel safety bollards + rear open steel I-beam portal + overhead cable tray
 *   - MCC 415V isolator cabinet + curved armored power conduits (live green -> dark on LOTO/trip)
 *   - Tailored coupled downstream equipment & flanged process piping for all 10 machines
 *   - Animated utility flow pulses (water, hot loop, compressed air, oil, power)
 */

const POWERED_MACHINES = new Set([
  'MACHINE-001', 'MACHINE-002', 'MACHINE-003', 'MACHINE-004',
  'MACHINE-006', 'MACHINE-007', 'MACHINE-009'
]);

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
  // Subtle expansion joints
  ctx.strokeStyle = 'rgba(70, 66, 58, 0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.strokeRect(256, 2, 254, 252);
  ctx.strokeRect(2, 256, 252, 254);
  ctx.strokeRect(256, 256, 254, 254);
  // Fine aggregate grain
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

function addCurvedPipe(parent, points, radius, mat, flangePositions = []) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, radius, 12, false), mat);
  tube.castShadow = true;
  tube.receiveShadow = true;
  parent.add(tube);

  const flangeMat = stdMat(0x475569, 0.78, 0.35);
  for (const t of flangePositions) {
    const pos = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.48, radius * 1.48, radius * 0.45, 16), flangeMat);
    fl.position.copy(pos);
    fl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
    parent.add(fl);
  }
  return curve;
}

function makeFlowPulses(parent, curve, colorHex, count = 4, radius = 0.045) {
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

function addSafetyBollard(parent, x, z, floorY) {
  const bGroup = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.18), stdMat(0x334155, 0.7, 0.45));
  base.position.y = floorY + 0.012;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.68, 14), stdMat(0xeab308, 0.15, 0.35));
  post.position.y = floorY + 0.35;
  post.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.057, 0.057, 0.09, 14), stdMat(0x0f172a, 0.1, 0.7));
  stripe.position.y = floorY + 0.52;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), stdMat(0x0f172a, 0.2, 0.5));
  cap.position.y = floorY + 0.69;
  bGroup.add(base, post, stripe, cap);
  bGroup.position.set(x, 0, z);
  parent.add(bGroup);
}

function buildBayShell(group, floorY, texturesToDispose) {
  const concreteTex = makeConcreteTexture();
  texturesToDispose.push(concreteTex);

  // Concrete equipment pad
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 0.08, 7.2),
    stdMat(0xd6d2c6, 0.04, 0.92, { map: concreteTex })
  );
  pad.position.set(0, floorY - 0.045, -0.35);
  pad.receiveShadow = true;
  group.add(pad);

  // Yellow OSHA safety boundary box
  const stripeMat = stdMat(0xeab308, 0.05, 0.65);
  const w = 4.4, d = 3.4, th = 0.065;
  const front = new THREE.Mesh(new THREE.BoxGeometry(w, 0.008, th), stripeMat);
  front.position.set(0, floorY + 0.001, d / 2);
  const back = front.clone();
  back.position.z = -d / 2;
  const left = new THREE.Mesh(new THREE.BoxGeometry(th, 0.008, d), stripeMat);
  left.position.set(-w / 2, floorY + 0.001, 0);
  const right = left.clone();
  right.position.x = w / 2;
  group.add(front, back, left, right);

  // Corner safety bollards
  addSafetyBollard(group, -2.55, 1.85, floorY);
  addSafetyBollard(group, 2.55, 1.85, floorY);
  addSafetyBollard(group, -2.55, -1.95, floorY);
  addSafetyBollard(group, 2.55, -1.95, floorY);

  // Floor recessed steel drain grate (front-right corner)
  const grate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.01, 0.42), stdMat(0x334155, 0.72, 0.48));
  grate.position.set(1.45, floorY + 0.002, 1.15);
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

  // Overhead galvanized cable tray along rear beam
  const tray = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.05, 0.34), stdMat(0x94a3b8, 0.78, 0.32));
  tray.position.set(0, floorY + 2.72, -2.62);
  group.add(colL, colR, cross, tray);
}

function buildPowerFeed(group, floorY, machineId, modelAnchors = null) {
  const cabX = -2.25;
  const cabZ = -2.38;

  // 415V MCC Isolator Cabinet
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.48, 0.38), stdMat(0x64748b, 0.45, 0.46));
  cab.position.set(cabX, floorY + 0.74, cabZ);
  cab.castShadow = true;
  cab.receiveShadow = true;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.1, 0.44), stdMat(0x1e293b, 0.4, 0.65));
  plinth.position.set(cabX, floorY + 0.05, cabZ);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.28, 0.03), stdMat(0x94a3b8, 0.35, 0.4));
  door.position.set(cabX, floorY + 0.8, cabZ + 0.2);

  // High-voltage yellow diamond marker
  const hv = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.02), stdMat(0xfacc15, 0.1, 0.45));
  hv.position.set(cabX, floorY + 1.05, cabZ + 0.225);
  hv.rotation.z = Math.PI / 4;

  // Live power indicator lamp on MCC door
  const ledMat = stdMat(0x22c55e, 0.1, 0.2, { emissive: 0x22c55e, emissiveIntensity: 1.0 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), ledMat);
  led.position.set(cabX + 0.24, floorY + 1.22, cabZ + 0.225);
  group.add(cab, plinth, door, hv, led);

  // Overhead vertical feeder riser from cable tray down into MCC cabinet
  const cableMat = stdMat(0x1e293b, 0.18, 0.72);
  addCurvedPipe(group, [
    [cabX, floorY + 2.72, -2.55],
    [cabX, floorY + 2.1, cabZ],
    [cabX, floorY + 1.48, cabZ]
  ], 0.042, cableMat);

  // Wait to route the machine-side conduit until the real GLB anchors are loaded
  if (!modelAnchors) {
    return { ledMat, powerPulses: [] };
  }

  const find = modelAnchors.findBox;
  const targetBox =
    machineId === 'MACHINE-001' ? (find(/cable gland/) || find(/terminal box/)) :
    machineId === 'MACHINE-002' ? find(/^motor$/) :
    machineId === 'MACHINE-003' ? find(/^motor \(/) :
    machineId === 'MACHINE-004' ? find(/^motor \(/) :
    machineId === 'MACHINE-007' ? find(/^motor \(/) :
    machineId === 'MACHINE-009' ? (find(/cable gland plate/) || find(/terminal box/)) :
    null;

  let endPt;
  let approachPt;
  if (targetBox) {
    const tc = targetBox.getCenter(new THREE.Vector3());
    if (machineId === 'MACHINE-001') {
      endPt = [tc.x, tc.y, targetBox.max.z - 0.02];
      approachPt = [tc.x - 0.25, tc.y - 0.15, targetBox.max.z + 0.22];
    } else if (machineId === 'MACHINE-009') {
      endPt = [targetBox.max.x - 0.02, tc.y, tc.z];
      approachPt = [targetBox.max.x + 0.18, tc.y - 0.22, tc.z - 0.35];
    } else if (machineId === 'MACHINE-007') {
      endPt = [tc.x, tc.y, targetBox.min.z + 0.04];
      approachPt = [tc.x - 0.35, Math.max(floorY + 0.18, tc.y - 0.12), targetBox.min.z - 0.35];
    } else {
      endPt = [targetBox.min.x + 0.04, tc.y, tc.z];
      approachPt = [targetBox.min.x - 0.32, Math.max(floorY + 0.18, tc.y - 0.14), tc.z - 0.25];
    }
  } else {
    endPt = [-0.65, floorY + 0.75, 0];
    approachPt = [-0.95, floorY + 0.45, -0.42];
  }

  const mainCableCurve = addCurvedPipe(group, [
    [cabX + 0.28, floorY + 0.35, cabZ + 0.15],
    [cabX + 0.55, floorY + 0.06, -1.55],
    [-1.45, floorY + 0.06, Math.min(-0.65, endPt[2] - 0.25)],
    approachPt,
    endPt
  ], 0.036, cableMat);

  const powerPulses = makeFlowPulses(group, mainCableCurve, 0x4ade80, 3, 0.052);
  return { ledMat, powerPulses };
}

function buildCoupledEquipment(group, floorY, machineId, texturesToDispose, modelAnchors = null) {
  const pipeSteel = stdMat(0x64748b, 0.78, 0.32);
  const pipeBlue = stdMat(0x0284c7, 0.28, 0.38);
  const pipeRed = stdMat(0xdc2626, 0.28, 0.38);
  const pipeDark = stdMat(0x334155, 0.65, 0.44);
  const hoseMat = stdMat(0x111827, 0.08, 0.85);
  const pulses = [];
  const animatedBelts = [];
  const rotatingProps = [];

  if (!modelAnchors) {
    return { pulses, animatedBelts, rotatingProps };
  }

  const find = modelAnchors.findBox;
  const centerOf = (b) => b.getCenter(new THREE.Vector3());
  const getShaftAnchor = (key) => {
    const b = modelAnchors?.spinBounds?.[key];
    if (!b || b.isEmpty()) return null;
    const c = b.getCenter(new THREE.Vector3());
    return { center: c, min: b.min.clone(), max: b.max.clone() };
  };
  const overall = modelAnchors?.overallBox && !modelAnchors.overallBox.isEmpty()
    ? modelAnchors.overallBox
    : null;

  if (machineId === 'MACHINE-001') {
    // Coupled driven pulley stand & bearing pillow block anchored flush to +X output shaft tip
    const shaft = getShaftAnchor('main_rotor');
    const tipX = shaft ? shaft.max.x : 1.14;
    const shaftY = shaft ? shaft.center.y : floorY + 0.78;
    const shaftZ = shaft ? shaft.center.z : 0;
    const standH = Math.max(0.25, shaftY - floorY - 0.06);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.56, standH, 0.52), stdMat(0x334155, 0.6, 0.48));
    stand.position.set(tipX + 0.38, floorY + standH / 2, shaftZ);
    stand.castShadow = true;
    const pulleyPivot = new THREE.Group();
    pulleyPivot.position.set(tipX + 0.22, shaftY, shaftZ);
    const pulley = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 22), stdMat(0x94a3b8, 0.85, 0.28));
    pulley.rotation.z = Math.PI / 2;
    pulleyPivot.add(pulley);
    const loadShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.62, 16), stdMat(0xcbd5e1, 0.92, 0.2));
    loadShaft.rotation.z = Math.PI / 2;
    loadShaft.position.set(tipX + 0.28, shaftY, shaftZ);
    group.add(stand, pulleyPivot, loadShaft);
    rotatingProps.push({ obj: pulleyPivot, axis: 'x', speed: 2.2 });
  } else if (machineId === 'MACHINE-002') {
    // Suction & discharge flanged water headers anchored flush to real Suction/Discharge flange centers
    const suc = find(/suction flange/);
    const dis = find(/discharge flange/);
    if (suc) {
      const sc = centerOf(suc);
      const suctionCurve = addCurvedPipe(group, [
        [suc.max.x + 1.45, sc.y, sc.z],
        [suc.max.x + 0.65, sc.y, sc.z],
        [suc.max.x - 0.03, sc.y, sc.z]
      ], 0.11, pipeBlue, [0.12, 0.82]);
      pulses.push(...makeFlowPulses(group, suctionCurve, 0x7dd3fc, 4, 0.055));
    }
    if (dis) {
      const dc = centerOf(dis);
      const dischargeCurve = addCurvedPipe(group, [
        [dc.x, dc.y - 0.04, dc.z],
        [dc.x, dis.max.y + 0.65, dc.z],
        [dc.x, dis.max.y + 0.85, -1.6],
        [dc.x + 1.9, dis.max.y + 0.85, -2.2]
      ], 0.095, pipeBlue, [0.18, 0.55]);
      pulses.push(...makeFlowPulses(group, dischargeCurve, 0x38bdf8, 5, 0.052));
    }
  } else if (machineId === 'MACHINE-003') {
    // Compressed air header anchored flush to real Service (outlet) valve
    const out = find(/service.*valve/);
    const oc = out ? centerOf(out) : new THREE.Vector3(1.13, floorY + 0.83, -0.01);
    const ox = out ? out.max.x - 0.03 : 1.15;
    const airCurve = addCurvedPipe(group, [
      [ox, oc.y, oc.z],
      [ox + 0.55, oc.y + 0.25, oc.z],
      [ox + 0.55, floorY + 2.55, -0.4],
      [ox + 0.55, floorY + 2.55, -2.55],
      [3.1, floorY + 2.55, -2.55]
    ], 0.075, pipeSteel, [0.16, 0.55]);
    const drain = find(/drain valve/);
    const dv = drain ? centerOf(drain) : new THREE.Vector3(1.1, floorY + 0.25, 0.35);
    addCurvedPipe(group, [
      [dv.x, dv.y, dv.z],
      [dv.x + 0.35, Math.max(floorY + 0.1, dv.y - 0.1), dv.z + 0.5],
      [dv.x + 0.35, floorY + 0.02, dv.z + 0.7]
    ], 0.032, hoseMat);
    pulses.push(...makeFlowPulses(group, airCurve, 0xbae6fd, 5, 0.042));
  } else if (machineId === 'MACHINE-004') {
    // Short belt conveyor drive head anchored flush to real Output shaft tip
    const shaft = find(/^output shaft$/);
    const tipX = shaft ? shaft.max.x : 1.25;
    const shaftY = shaft ? centerOf(shaft).y : floorY + 0.68;
    const shaftZ = shaft ? centerOf(shaft).z : 0.32;
    const beltTex = makeBeltTexture();
    texturesToDispose.push(beltTex);
    const frameW = 1.75;
    const frameH = 0.22;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(frameW, frameH, 0.92), stdMat(0x475569, 0.65, 0.45));
    frame.position.set(tipX + frameW / 2 - 0.04, shaftY - 0.04, shaftZ);
    frame.castShadow = true;
    const legH = Math.max(0.2, shaftY - 0.04 - frameH / 2 - floorY);
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, legH, 0.1), stdMat(0x334155, 0.7, 0.45));
    leg1.position.set(frame.position.x + frameW * 0.4, floorY + legH / 2, shaftZ + 0.37);
    const leg2 = leg1.clone();
    leg2.position.z = shaftZ - 0.37;
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(frameW - 0.07, 0.06, 0.78),
      stdMat(0x1e293b, 0.05, 0.85, { map: beltTex })
    );
    belt.position.set(frame.position.x, frame.position.y + frameH / 2 + 0.03, shaftZ);
    group.add(frame, leg1, leg2, belt);
    animatedBelts.push(beltTex);
  } else if (machineId === 'MACHINE-005') {
    // Insulated hot (red) & cold (blue) DN100 headers anchored flush to real PHE port faces
    const hot = find(/hot water inlet/);
    const cold = find(/cold water inlet/);
    if (hot) {
      const hc = centerOf(hot);
      const hotCurve = addCurvedPipe(group, [
        [-2.55, hc.y + 0.3, -1.55],
        [hot.min.x - 0.55, hc.y + 0.12, hc.z],
        [hot.min.x + 0.03, hc.y, hc.z]
      ], 0.088, pipeRed, [0.18, 0.82]);
      pulses.push(...makeFlowPulses(group, hotCurve, 0xfdba74, 4, 0.052));
    }
    if (cold) {
      const cc = centerOf(cold);
      const coldCurve = addCurvedPipe(group, [
        [-2.55, cc.y + 0.08, -1.55],
        [cold.min.x - 0.55, cc.y, cc.z],
        [cold.min.x + 0.03, cc.y, cc.z]
      ], 0.088, pipeBlue, [0.18, 0.82]);
      pulses.push(...makeFlowPulses(group, coldCurve, 0x7dd3fc, 4, 0.052));
    }
  } else if (machineId === 'MACHINE-006') {
    // Mini hydraulic press frame anchored directly to the real Rod eye height & position
    const eye = find(/rod eye/);
    const ec = eye ? centerOf(eye) : new THREE.Vector3(0.89, floorY + 2.31, -0.03);
    const pressX = eye ? eye.max.x + 0.12 : 1.16;
    const crownY = ec.y;
    const postH = Math.max(0.5, crownY - floorY);
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.16, postH, 0.16), stdMat(0x334155, 0.7, 0.45));
    postL.position.set(pressX, floorY + postH / 2, ec.z - 0.58);
    const postR = postL.clone();
    postR.position.z = ec.z + 0.58;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 1.38), stdMat(0xd97706, 0.25, 0.4));
    crown.position.set(pressX, crownY, ec.z);
    const man = find(/manifold block/);
    const mc = man ? centerOf(man) : new THREE.Vector3(-0.55, floorY + 0.45, -0.3);
    const hoseCurve = addCurvedPipe(group, [
      [-1.65, floorY + 0.45, -1.9],
      [-1.15, floorY + 0.18, -1.05],
      [man ? man.min.x + 0.04 : mc.x, mc.y, mc.z]
    ], 0.038, hoseMat);
    group.add(postL, postR, crown);
    pulses.push(...makeFlowPulses(group, hoseCurve, 0xfbbf24, 3, 0.04));
  } else if (machineId === 'MACHINE-007') {
    // Heavy torque-reaction arm & coupled mixer/drum output hub anchored flush to +Z output shaft tip
    const carrier = getShaftAnchor('plg_carrier');
    const shaftX = carrier ? carrier.center.x : 0.05;
    const shaftY = carrier ? carrier.center.y : floorY + 0.68;
    const shaftTipZ = carrier ? carrier.max.z : 1.25;
    const armX = overall ? overall.max.x + 0.06 : 0.6;
    const armH = Math.max(0.4, shaftY - floorY + 0.1);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, armH, 0.14), stdMat(0xeab308, 0.25, 0.4));
    arm.position.set(armX, floorY + armH / 2, 0.35);
    const drumLen = 0.55;
    const drumPivot = new THREE.Group();
    drumPivot.position.set(shaftX, shaftY, shaftTipZ + drumLen / 2 - 0.06);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, drumLen, 22), stdMat(0x475569, 0.72, 0.38));
    drum.rotation.x = Math.PI / 2;
    drum.castShadow = true;
    drumPivot.add(drum);
    group.add(arm, drumPivot);
    rotatingProps.push({ obj: drumPivot, axis: 'z', speed: 1.1 });
  } else if (machineId === 'MACHINE-008') {
    // Full horizontal NPS 4 steel pipeline run anchored flush to real End flange 1 & 2 faces
    const f1 = find(/end flange 1/);
    const f2 = find(/end flange 2/);
    const c1 = f1 ? centerOf(f1) : new THREE.Vector3(-0.39, floorY + 0.46, -0.02);
    const c2 = f2 ? centerOf(f2) : new THREE.Vector3(0.39, floorY + 0.46, -0.02);
    const f1x = f1 ? f1.min.x + 0.02 : -0.41;
    const f2x = f2 ? f2.max.x - 0.02 : 0.41;
    const pipeL = addCurvedPipe(group, [
      [-2.75, c1.y, c1.z],
      [f1x, c1.y, c1.z]
    ], 0.125, pipeSteel, [0.18, 0.88]);
    const pipeR = addCurvedPipe(group, [
      [f2x, c2.y, c2.z],
      [2.75, c2.y, c2.z]
    ], 0.125, pipeSteel, [0.12, 0.82]);
    const supH = Math.max(0.16, c1.y - floorY - 0.08);
    for (const sx of [-1.85, 1.85]) {
      const sup = new THREE.Mesh(new THREE.BoxGeometry(0.18, supH, 0.32), pipeDark);
      sup.position.set(sx, floorY + supH / 2, c1.z);
      group.add(sup);
    }
    pulses.push(...makeFlowPulses(group, pipeL, 0x38bdf8, 3, 0.055));
    pulses.push(...makeFlowPulses(group, pipeR, 0x38bdf8, 3, 0.055));
  } else if (machineId === 'MACHINE-009') {
    // Coupled diesel prime-mover housing block & output cable anchored flush to real rotor & gland plate
    const rotor = getShaftAnchor('alt_rotor');
    const shaftTipX = rotor ? rotor.max.x : 1.08;
    const shaftZ = rotor ? rotor.center.z : 0;
    const engineW = 1.25;
    const engine = new THREE.Mesh(new THREE.BoxGeometry(engineW, 0.98, 0.88), stdMat(0x334155, 0.52, 0.52));
    engine.position.set(shaftTipX + engineW / 2 - 0.04, floorY + 0.49, shaftZ);
    engine.castShadow = true;
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.45, 14), pipeDark);
    stack.position.set(engine.position.x + 0.32, floorY + 1.68, shaftZ - 0.25);
    const gland = find(/cable gland plate/) || find(/terminal box/);
    const gc = gland ? centerOf(gland) : new THREE.Vector3(0.42, floorY + 2.0, -0.02);
    const outCable = addCurvedPipe(group, [
      [gland ? gland.max.x - 0.02 : gc.x, gc.y, gc.z],
      [gc.x + 0.35, Math.max(gc.y + 0.35, floorY + 2.45), -1.45],
      [-2.15, floorY + 2.68, -2.55]
    ], 0.044, hoseMat);
    group.add(engine, stack);
    pulses.push(...makeFlowPulses(group, outCable, 0xfacc15, 3, 0.045));
  } else if (machineId === 'MACHINE-010') {
    // Exhaust, charge-air & oil drain anchored flush to real V-band, compressor inlet & drain flange
    const turbOut = find(/turbine outlet/);
    const compIn = find(/compressor inlet/);
    const oilDrain = find(/oil drain flange/);
    const tc = turbOut ? centerOf(turbOut) : new THREE.Vector3(1.03, floorY + 0.87, 0.08);
    const cc = compIn ? centerOf(compIn) : new THREE.Vector3(-1.0, floorY + 0.87, 0.08);
    const oc = oilDrain ? centerOf(oilDrain) : new THREE.Vector3(0.2, floorY + 0.52, 0.08);
    const exCurve = addCurvedPipe(group, [
      [turbOut ? turbOut.max.x - 0.03 : tc.x, tc.y, tc.z],
      [tc.x + 0.65, tc.y + 0.25, -0.85],
      [2.35, floorY + 1.65, -2.15]
    ], 0.11, stdMat(0x7c2d12, 0.4, 0.7), [0.16, 0.7]);
    const airCurve = addCurvedPipe(group, [
      [compIn ? compIn.min.x + 0.03 : cc.x, cc.y, cc.z],
      [cc.x - 0.55, cc.y + 0.1, cc.z],
      [-2.05, floorY + 0.42, -1.2]
    ], 0.095, pipeBlue, [0.16, 0.82]);
    addCurvedPipe(group, [
      [oc.x, oc.y, oc.z],
      [oc.x, floorY + 0.06, -0.35],
      [oc.x, floorY + 0.02, -0.85]
    ], 0.028, hoseMat);
    pulses.push(...makeFlowPulses(group, exCurve, 0xfb923c, 4, 0.055));
    pulses.push(...makeFlowPulses(group, airCurve, 0x7dd3fc, 4, 0.05));
  }

  return { pulses, animatedBelts, rotatingProps };
}

export function createIndustrialEnvironment(machineId = 'MACHINE-001', floorY = -0.95) {
  const normalizedId = String(machineId).toUpperCase();
  const group = new THREE.Group();
  group.name = `env_${normalizedId}`;
  const texturesToDispose = [];

  buildBayShell(group, floorY, texturesToDispose);

  const powerGroup = new THREE.Group();
  powerGroup.name = `power_${normalizedId}`;
  group.add(powerGroup);
  let power = POWERED_MACHINES.has(normalizedId)
    ? buildPowerFeed(powerGroup, floorY, normalizedId, null)
    : null;

  const coupledGroup = new THREE.Group();
  coupledGroup.name = `coupled_${normalizedId}`;
  group.add(coupledGroup);

  let coupled = buildCoupledEquipment(coupledGroup, floorY, normalizedId, texturesToDispose, null);
  let allPulses = [...(coupled.pulses || [])];
  let powerPulses = power?.powerPulses || [];
  const tmpPt = new THREE.Vector3();

  const clearGroup = (target) => {
    const geos = new Set();
    const mats = new Set();
    target.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => mats.add(m));
        else mats.add(o.material);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    target.clear();
  };

  return {
    group,
    alignToModel(modelAnchors) {
      clearGroup(coupledGroup);
      coupled = buildCoupledEquipment(coupledGroup, floorY, normalizedId, texturesToDispose, modelAnchors);
      allPulses = [...(coupled.pulses || [])];
      if (POWERED_MACHINES.has(normalizedId)) {
        clearGroup(powerGroup);
        power = buildPowerFeed(powerGroup, floorY, normalizedId, modelAnchors);
        powerPulses = power?.powerPulses || [];
      }
    },
    update(elapsed, dt, { isPowered = true, flowSpeed = 1, exploded = false } = {}) {
      // Gently hide/clear bay clutter during Exploded View? Keep base pad visible, tuck overhead slightly subtle
      const fSpeed = exploded ? 0 : flowSpeed;

      // Update live MCC LED & energized conduit pulses (turns dark immediately on LOTO/trip!)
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

      // Update fluid / air / exhaust flow pulses along pipes
      for (const p of allPulses) {
        p.mesh.visible = fSpeed > 0.05;
        if (p.mesh.visible) {
          const u = (elapsed * 0.35 * fSpeed + p.offset) % 1;
          p.curve.getPoint(u, tmpPt);
          p.mesh.position.copy(tmpPt);
        }
      }

      // Scroll conveyor belt texture (MACHINE-004)
      for (const bt of coupled.animatedBelts) {
        if (isPowered && !exploded) bt.offset.x = (elapsed * 0.55) % 1;
      }

      // Spin coupled pulley / drum pivots around their explicit world-aligned shaft axis
      for (const rp of coupled.rotatingProps) {
        if (isPowered && !exploded) {
          const axis = rp.axis || 'x';
          const spd = rp.speed ?? 2.2;
          rp.obj.rotation[axis] += dt * spd;
        }
      }
    },
    dispose() {
      const geos = new Set();
      const mats = new Set();
      group.traverse((o) => {
        if (o.geometry) geos.add(o.geometry);
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m) => mats.add(m));
          else mats.add(o.material);
        }
      });
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texturesToDispose.forEach((t) => t.dispose());
    }
  };
}

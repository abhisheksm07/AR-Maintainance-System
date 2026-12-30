import * as THREE from 'three';

/**
 * Reusable procedural PBR 3D XR Tool & Safety Prop Kit (12 props + GuideArrow3D).
 * Zero external GLB downloads — instant offline load in Web, Mobile AR, and Fullscreen HUD.
 * Every prop exposes { group, update(localT, beat, anchorInfoOrPos, ctx), dispose() }.
 */

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const DEFAULT_NORMAL = new THREE.Vector3(0, 0, 1);

const _tmpNorm = new THREE.Vector3();
const _tmpSide = new THREE.Vector3();
const _tmpUp = new THREE.Vector3();
const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpMid = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpSpinQuat = new THREE.Quaternion();
const _tmpMat4 = new THREE.Matrix4();
const _tmpBoxCenter = new THREE.Vector3();

function stdMat(color, metalness = 0.3, roughness = 0.45, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
}

function makeCanvasTexture(width, height, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return { canvas, ctx, tex };
}

function disposeGroup(group, extraTextures = []) {
  const mats = new Set();
  const geos = new Set();
  group.traverse((obj) => {
    if (obj.geometry) geos.add(obj.geometry);
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
      else mats.add(obj.material);
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => {
    if (m.map && !extraTextures.includes(m.map)) m.map.dispose();
    m.dispose();
  });
  extraTextures.forEach((t) => t?.dispose());
}

/** Smooth 0..1 easing */
function easeInOut(t) {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

/**
 * Normalizes either a rich anchor object { center, size, box, normal, surfacePoint }
 * or a legacy THREE.Vector3 position into a guaranteed anchor info object.
 */
function toAnchorInfo(arg) {
  if (arg && arg.surfacePoint && arg.normal && arg.center) {
    return arg;
  }
  const pt = arg && arg.isVector3 ? arg : new THREE.Vector3(0, 0.25, 0.95);
  return {
    center: pt,
    surfacePoint: pt,
    normal: DEFAULT_NORMAL,
    size: new THREE.Vector3(0.3, 0.3, 0.3),
    box: null
  };
}

/** Computes orthonormal tangent basis (side, up) perpendicular to outward normal `n`. */
function buildTangentBasis(normal, outSide, outUp) {
  _tmpNorm.copy(normal);
  if (_tmpNorm.lengthSq() < 1e-6) _tmpNorm.copy(DEFAULT_NORMAL);
  else _tmpNorm.normalize();

  if (Math.abs(_tmpNorm.y) > 0.9) {
    outSide.set(1, 0, 0);
  } else {
    outSide.crossVectors(WORLD_UP, _tmpNorm).normalize();
  }
  outUp.crossVectors(_tmpNorm, outSide).normalize();
  return _tmpNorm;
}

/** Positions & orients a unit-height (Y-axis) cylinder segment mesh between local points `a` and `b`. */
function placeSegment(mesh, a, b) {
  _tmpDir.subVectors(b, a);
  const len = _tmpDir.length();
  if (len < 1e-4) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  _tmpMid.addVectors(a, b).multiplyScalar(0.5);
  mesh.position.copy(_tmpMid);
  mesh.scale.set(1, len, 1);
  _tmpDir.divideScalar(len);
  mesh.quaternion.setFromUnitVectors(WORLD_UP, _tmpDir);
}

/** Quadratic Bezier evaluation into `out`. */
function evalQuadBezier(p0, p1, p2, t, out) {
  const it = 1 - t;
  const w0 = it * it;
  const w1 = 2 * it * t;
  const w2 = t * t;
  out.set(
    w0 * p0.x + w1 * p1.x + w2 * p2.x,
    w0 * p0.y + w1 * p1.y + w2 * p2.y,
    w0 * p0.z + w1 * p1.z + w2 * p2.z
  );
  return out;
}

/** Computes a clean side-clearance position for BreakerUnit / LotoPadlock outside `machineBox`. */
function resolveSafetyPropOrigin(anchor, ctx, isPadlock = false) {
  const mBox = ctx?.machineBox && !ctx.machineBox.isEmpty() ? ctx.machineBox : null;
  const showEnv = Boolean(ctx?.showEnvironment);

  if (mBox) {
    mBox.getCenter(_tmpBoxCenter);
    if (showEnv) {
      // Align cleanly beside the left MCC cabinet (-2.35, floorY, -2.42) while keeping front visibility
      const x = Math.min(mBox.min.x - 0.55, -1.68);
      const z = isPadlock ? -1.84 : -1.96;
      const y = Math.max(-0.08, Math.min(anchor.surfacePoint.y + 0.15, 0.45));
      return { x, y, z };
    }
    const x = mBox.min.x - (isPadlock ? 0.52 : 0.62);
    const z = _tmpBoxCenter.z + (isPadlock ? 0.46 : 0.34);
    const y = Math.max(0.05, Math.min(anchor.surfacePoint.y + 0.12, 0.55));
    return { x, y, z };
  }

  return {
    x: anchor.surfacePoint.x - 1.25,
    y: anchor.surfacePoint.y + (isPadlock ? 0.28 : 0.18),
    z: anchor.surfacePoint.z + (isPadlock ? 0.68 : 0.52)
  };
}

export function createGuideArrow3D(kind = 'PULL_Y') {
  const group = new THREE.Group();
  const mat = stdMat(0xff5a1f, 0.2, 0.3, {
    emissive: 0xff5a1f,
    emissiveIntensity: 0.68,
    transparent: true,
    opacity: 0.92
  });

  if (kind === 'ROTATE') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 10, 28, Math.PI * 1.45), mat);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.13, 10), mat);
    tip.position.set(Math.cos(Math.PI * 1.45) * 0.24, Math.sin(Math.PI * 1.45) * 0.24, 0);
    tip.rotation.z = Math.PI * 1.45;
    group.add(arc, tip);
  } else {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.36, 10), mat);
    shaft.position.y = 0.18;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.145, 12), mat);
    head.position.y = 0.40;
    group.add(shaft, head);
  }

  return {
    group,
    update(localT, _beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = _tmpNorm.copy(anchor.normal).normalize();
      if (n.lengthSq() < 1e-6) n.copy(DEFAULT_NORMAL);

      // Anchor strictly outside the outward surface face so arrows never clip inside casings
      const baseOffset = kind === 'ROTATE' ? 0.14 : 0.1;
      group.position.copy(anchor.surfacePoint).addScaledVector(n, baseOffset);

      if (kind === 'ROTATE') {
        // Align torus plane normal (+Z) with anchor.normal, then spin around local Z
        _tmpQuat.setFromUnitVectors(DEFAULT_NORMAL, n);
        _tmpSpinQuat.setFromAxisAngle(DEFAULT_NORMAL, localT * Math.PI * 2);
        group.quaternion.copy(_tmpQuat).multiply(_tmpSpinQuat);
      } else {
        // Orient linear arrow strictly along outward normal (respecting explicit PULL_NEG_* only as pulse flip)
        group.quaternion.setFromUnitVectors(WORLD_UP, n);
        const pulse = Math.sin(localT * Math.PI * 2) * 0.085;
        group.position.addScaledVector(n, Math.max(-0.02, pulse + 0.04));
      }
      mat.opacity = 0.5 + Math.sin(localT * Math.PI) * 0.45;
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 1. Upstream MCC Isolator Breaker Box + Flip Lever + Removable Fuse Cartridge */
function createBreakerUnit() {
  const group = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.24), stdMat(0x475569, 0.5, 0.45));
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.66, 0.03), stdMat(0x64748b, 0.45, 0.42));
  door.position.set(0, 0, 0.13);

  const ledMat = stdMat(0x22c55e, 0.1, 0.2, { emissive: 0x22c55e, emissiveIntensity: 0.9 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), ledMat);
  led.position.set(-0.14, 0.22, 0.155);

  const leverPivot = new THREE.Group();
  leverPivot.position.set(0.18, 0.08, 0.06);
  const leverBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.05), stdMat(0xdc2626, 0.2, 0.4));
  leverBar.position.set(0.08, 0.1, 0.06);
  const leverGrip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.09), stdMat(0x1e293b, 0.1, 0.7));
  leverGrip.position.set(0.08, 0.22, 0.06);
  leverPivot.add(leverBar, leverGrip);

  const fusePivot = new THREE.Group();
  fusePivot.position.set(0, -0.14, 0.16);
  const fuseBodyMat = stdMat(0x94a3b8, 0.2, 0.4);
  const fuseBody = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.22, 16), fuseBodyMat);
  fuseBody.rotation.z = Math.PI / 2;
  const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 16), stdMat(0xd4a373, 0.9, 0.25));
  capL.rotation.z = Math.PI / 2;
  capL.position.x = -0.11;
  const capR = capL.clone();
  capR.position.x = 0.11;
  fusePivot.add(fuseBody, capL, capR);

  group.add(box, door, led, leverPivot, fusePivot);

  return {
    group,
    update(localT, beat, anchorArg, ctx) {
      const e = easeInOut(localT);
      const anchor = toAnchorInfo(anchorArg);
      const pos = resolveSafetyPropOrigin(anchor, ctx, false);
      group.position.set(pos.x, pos.y, pos.z);
      group.rotation.set(0, ctx?.showEnvironment ? 0.28 : 0.2, 0);

      const action = beat.action || 'FLIP_OFF';
      if (action === 'FLIP_OFF') {
        leverPivot.rotation.x = THREE.MathUtils.lerp(-0.35, 1.35, e);
        const isOff = e > 0.55;
        ledMat.color.setHex(isOff ? 0xef4444 : 0x22c55e);
        ledMat.emissive.setHex(isOff ? 0xef4444 : 0x22c55e);
      } else if (action === 'FLIP_ON') {
        leverPivot.rotation.x = THREE.MathUtils.lerp(1.35, -0.35, e);
        const isOn = e > 0.55;
        ledMat.color.setHex(isOn ? 0x22c55e : 0xef4444);
        ledMat.emissive.setHex(isOn ? 0x22c55e : 0xef4444);
      } else if (action === 'SWAP_FUSE') {
        leverPivot.rotation.x = 1.35;
        ledMat.color.setHex(0xef4444);
        ledMat.emissive.setHex(0xef4444);
        if (localT < 0.5) {
          const p = easeInOut(localT * 2);
          fusePivot.position.z = 0.16 + p * 0.45;
          fuseBodyMat.color.setHex(0x334155);
          fuseBodyMat.emissive.setHex(0x991b1b);
          fuseBodyMat.emissiveIntensity = 0.4;
        } else {
          const p = easeInOut((localT - 0.5) * 2);
          fusePivot.position.z = 0.61 - p * 0.45;
          fuseBodyMat.color.setHex(0x10b981);
          fuseBodyMat.emissive.setHex(0x10b981);
          fuseBodyMat.emissiveIntensity = 0.35;
        }
      }
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 2. Red LOTO Padlock + Danger Tag */
function createLotoPadlock() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.08), stdMat(0xdc2626, 0.15, 0.38));
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 10, 20, Math.PI), stdMat(0xe2e8f0, 0.9, 0.2));
  shackle.position.y = 0.11;

  const { tex } = makeCanvasTexture(128, 192, (ctx, w, h) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(8, 10, w - 16, 48);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DANGER', w / 2, 42);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('LOCKED', w / 2, 96);
    ctx.fillText('OUT', w / 2, 120);
    ctx.font = '13px sans-serif';
    ctx.fillText('DO NOT', w / 2, 152);
    ctx.fillText('OPERATE', w / 2, 170);
  });
  const tag = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.26, 0.012),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 })
  );
  tag.position.set(0.08, -0.22, 0.02);
  group.add(body, shackle, tag);

  return {
    group,
    update(localT, beat, anchorArg, ctx) {
      const e = easeInOut(localT);
      const anchor = toAnchorInfo(anchorArg);
      const release = beat.action === 'RELEASE';
      const lift = release ? e * 0.45 : (1 - e) * 0.45;
      if (beat.sideAnchor || ctx?.machineBox) {
        const pos = resolveSafetyPropOrigin(anchor, ctx, true);
        group.position.set(pos.x + (beat.sideAnchor ? 0.18 : 0), pos.y + 0.08 + lift, pos.z);
        group.rotation.set(0, ctx?.showEnvironment ? 0.28 : 0.18, 0);
      } else {
        group.position.copy(anchor.surfacePoint).addScaledVector(anchor.normal, 0.28);
        group.position.y += 0.12 + lift;
      }
      shackle.position.y = release ? 0.11 + e * 0.05 : 0.16 - e * 0.05;
    },
    dispose() {
      disposeGroup(group, [tex]);
    }
  };
}

/**
 * 3. CAT IV Digital Multimeter + Dual Dynamic Curved Insulated Test Leads (2x6 pooled cylinders).
 *    Meter sits clearly beside the machine; metallic probe tips physically touch `anchorInfo.center`
 *    during localT 0.25–0.90 while the live LCD updates (`415 V AC` -> `0.0 V AC`).
 */
function createMultimeter() {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 0.075), stdMat(0xeab308, 0.1, 0.42));
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.13, 0.02), stdMat(0x1e293b, 0.1, 0.6));
  bezel.position.set(0, 0.095, 0.036);
  const { ctx, tex } = makeCanvasTexture(256, 128, () => {});
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.185, 0.1),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  screen.position.set(0, 0.095, 0.048);

  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.022, 18), stdMat(0x334155, 0.2, 0.55));
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0, -0.04, 0.042);

  // Red & black banana jack sockets on bottom edge
  const jackR = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.024, 12), stdMat(0xdc2626, 0.2, 0.4));
  jackR.position.set(0.055, -0.195, 0.0);
  const jackB = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.024, 12), stdMat(0x0f172a, 0.2, 0.4));
  jackB.position.set(-0.055, -0.195, 0.0);

  bodyGroup.add(body, bezel, screen, dial, jackR, jackB);
  group.add(bodyGroup);

  // Pre-allocated pooled cylinder segments (2 x 6) for curved red & black insulated test leads
  const LEAD_SEGMENTS = 6;
  const segGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 8);
  const redLeadMat = stdMat(0xdc2626, 0.12, 0.48);
  const blackLeadMat = stdMat(0x111827, 0.12, 0.58);
  const metalMat = stdMat(0xe2e8f0, 0.94, 0.18);

  const redSegs = [];
  const blackSegs = [];
  for (let i = 0; i < LEAD_SEGMENTS; i++) {
    const rm = new THREE.Mesh(segGeo, redLeadMat);
    const bm = new THREE.Mesh(segGeo, blackLeadMat);
    redSegs.push(rm);
    blackSegs.push(bm);
    group.add(rm, bm);
  }

  // Insulated probe handles + sharp metallic contact needle tips (origin = needle tip!)
  const makeProbe = (handleColor) => {
    const pGroup = new THREE.Group();
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.065, 8), metalMat);
    tip.rotation.x = Math.PI; // cone tip points down (-Y) or we orient shaft along +Y from tip (0,0,0)
    tip.position.y = 0.0325;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.14, 10), stdMat(handleColor, 0.12, 0.48));
    handle.position.y = 0.135;
    pGroup.add(tip, handle);
    return pGroup;
  };
  const probeR = makeProbe(0xdc2626);
  const probeB = makeProbe(0x1e293b);
  group.add(probeR, probeB);

  const worldJackR = new THREE.Vector3();
  const worldJackB = new THREE.Vector3();
  const localStart = new THREE.Vector3();
  const localCtrl = new THREE.Vector3();
  const localEnd = new THREE.Vector3();
  const probeTipWorldR = new THREE.Vector3();
  const probeTipWorldB = new THREE.Vector3();
  const handleEndR = new THREE.Vector3();
  const handleEndB = new THREE.Vector3();
  const meterPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  let lastText = '';

  const updateLead = (segs, startL, ctrlL, endL) => {
    for (let i = 0; i < LEAD_SEGMENTS; i++) {
      evalQuadBezier(startL, ctrlL, endL, i / LEAD_SEGMENTS, _tmpA);
      evalQuadBezier(startL, ctrlL, endL, (i + 1) / LEAD_SEGMENTS, _tmpB);
      placeSegment(segs[i], _tmpA, _tmpB);
    }
  };

  return {
    group,
    update(localT, beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = buildTangentBasis(anchor.normal, _tmpSide, _tmpUp);

      // Keep group at origin with unit orientation so pooled leads solve accurately in world->local space
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      const invScale = 1 / (group.scale.x || 1);

      // Position meter body cleanly outside the machine (never overlapping TerminalBox)
      meterPos
        .copy(anchor.surfacePoint)
        .addScaledVector(n, 0.42)
        .addScaledVector(_tmpSide, 0.34)
        .addScaledVector(WORLD_UP, 0.16);
      bodyGroup.position.copy(meterPos).multiplyScalar(invScale);

      // Angle meter face outward toward viewer side
      lookTarget.copy(bodyGroup.position).addScaledVector(n, 1.0).addScaledVector(_tmpSide, 0.35).addScaledVector(WORLD_UP, 0.25);
      _tmpMat4.lookAt(lookTarget, bodyGroup.position, WORLD_UP);
      bodyGroup.quaternion.setFromRotationMatrix(_tmpMat4);

      // Smooth probe engagement: approach 0..0.25 -> physical contact 0.25..0.90 -> slight lift 0.90..1.0
      let contact = 0;
      if (localT < 0.25) contact = easeInOut(localT / 0.25);
      else if (localT <= 0.9) contact = 1;
      else contact = 1 - easeInOut((localT - 0.9) / 0.1) * 0.55;

      const hoverDist = THREE.MathUtils.lerp(0.18, 0.0, contact);
      const probeDir = _tmpDir.copy(n).multiplyScalar(0.85).addScaledVector(WORLD_UP, 0.52).normalize();

      // Target physical contact points directly on anchor.center (separated slightly for R/B terminals)
      probeTipWorldR.copy(anchor.center).addScaledVector(_tmpSide, 0.032).addScaledVector(n, hoverDist);
      probeTipWorldB.copy(anchor.center).addScaledVector(_tmpSide, -0.032).addScaledVector(n, hoverDist);

      // Position probes (needle tip at origin!) & orient handle outward along probeDir
      probeR.position.copy(probeTipWorldR).multiplyScalar(invScale);
      probeR.quaternion.setFromUnitVectors(WORLD_UP, probeDir);
      probeB.position.copy(probeTipWorldB).multiplyScalar(invScale);
      probeB.quaternion.setFromUnitVectors(WORLD_UP, probeDir);

      // Compute exact back-of-handle attachment points in local group space
      handleEndR.copy(probeR.position).addScaledVector(probeDir, 0.2);
      handleEndB.copy(probeB.position).addScaledVector(probeDir, 0.2);

      // Meter banana jacks in local group space
      worldJackR.set(0.055, -0.2, 0).applyQuaternion(bodyGroup.quaternion).add(bodyGroup.position);
      worldJackB.set(-0.055, -0.2, 0).applyQuaternion(bodyGroup.quaternion).add(bodyGroup.position);

      // Red curved lead (droops softly downward & outward so it never clips into the motor)
      localStart.copy(worldJackR);
      localEnd.copy(handleEndR);
      localCtrl.addVectors(localStart, localEnd).multiplyScalar(0.5);
      localCtrl.addScaledVector(n, 0.18).addScaledVector(WORLD_UP, -0.14);
      updateLead(redSegs, localStart, localCtrl, localEnd);

      // Black curved lead
      localStart.copy(worldJackB);
      localEnd.copy(handleEndB);
      localCtrl.addVectors(localStart, localEnd).multiplyScalar(0.5);
      localCtrl.addScaledVector(n, 0.22).addScaledVector(WORLD_UP, -0.18);
      updateLead(blackSegs, localStart, localCtrl, localEnd);

      // Dynamic LCD readout: show live voltage dropping to 0.0 V AC once probes seat (or honor beat.reading)
      const targetReading = beat.reading || '0.0 V AC';
      const displayReading =
        targetReading === '0.0 V AC'
          ? (localT >= 0.42 ? '0.0 V AC' : '415 V AC')
          : targetReading;

      if (displayReading !== lastText) {
        lastText = displayReading;
        const safe = displayReading.includes('0.0') || displayReading.includes('OK');
        ctx.fillStyle = safe ? '#064e3b' : '#1e293b';
        ctx.fillRect(0, 0, 256, 128);
        ctx.fillStyle = safe ? '#6ee7b7' : '#fbbf24';
        ctx.font = 'bold 44px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(displayReading, 128, 64);
        tex.needsUpdate = true;
      }
    },
    dispose() {
      disposeGroup(group, [tex]);
    }
  };
}

/** 4. IR Thermal Thermometer Gun + Laser Beam */
function createIrThermometer() {
  const group = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.09), stdMat(0x1e293b, 0.15, 0.6));
  handle.position.set(0, -0.08, 0);
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.26), stdMat(0xf97316, 0.15, 0.4));
  barrel.position.set(0, 0.06, -0.06);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.55, 6),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.78 })
  );
  beam.rotation.x = Math.PI / 2;
  beam.position.set(0, 0.06, -0.45);
  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff2222 })
  );
  dot.position.set(0, 0.06, -0.72);
  group.add(handle, barrel, beam, dot);

  return {
    group,
    update(localT, _beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = buildTangentBasis(anchor.normal, _tmpSide, _tmpUp);
      const sweep = Math.sin(localT * Math.PI * 2) * 0.16;
      group.position
        .copy(anchor.surfacePoint)
        .addScaledVector(n, 0.85)
        .addScaledVector(_tmpSide, sweep)
        .addScaledVector(WORLD_UP, 0.05);
      _tmpMat4.lookAt(group.position, anchor.surfacePoint, WORLD_UP);
      group.quaternion.setFromRotationMatrix(_tmpMat4);
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 5. Torque Wrench: Socket seated flush on `surfacePoint`, handle perpendicular to `normal`, CCW/CW ratchet */
function createTorqueWrench() {
  const group = new THREE.Group();
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.095, 12), stdMat(0x64748b, 0.9, 0.25));
  socket.rotation.x = Math.PI / 2;
  socket.position.z = 0.045;
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 16), stdMat(0x94a3b8, 0.92, 0.2));
  head.rotation.x = Math.PI / 2;
  head.position.z = 0.105;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.52, 10), stdMat(0xcbd5e1, 0.92, 0.2));
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(0.28, 0, 0.105);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 10), stdMat(0x0f172a, 0.1, 0.75));
  grip.rotation.z = Math.PI / 2;
  grip.position.set(0.52, 0, 0.105);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.0 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 8, 24), ringMat);
  ring.position.z = 0.125;
  group.add(socket, head, shaft, grip, ring);

  return {
    group,
    update(localT, beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = _tmpNorm.copy(anchor.normal).normalize();
      if (n.lengthSq() < 1e-6) n.copy(DEFAULT_NORMAL);

      // Seat socket directly onto surfacePoint (zero floating gap)
      group.position.copy(anchor.surfacePoint);
      _tmpQuat.setFromUnitVectors(DEFAULT_NORMAL, n);

      // Clear ratcheting arc around normal axis (CCW for LOOSEN, CW for TORQUE)
      const isLoosen = beat.action === 'LOOSEN';
      const baseAngle = isLoosen ? -localT * Math.PI * 3.5 : localT * Math.PI * 3.5;
      const ratchetPulse = Math.sin(localT * Math.PI * 6) * 0.22;
      _tmpSpinQuat.setFromAxisAngle(DEFAULT_NORMAL, baseAngle + ratchetPulse);
      group.quaternion.copy(_tmpQuat).multiply(_tmpSpinQuat);

      const done = !isLoosen && localT > 0.72;
      ringMat.opacity = done ? Math.sin(((localT - 0.72) / 0.28) * Math.PI) * 0.95 : 0;
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 6. 2-Jaw Bearing / Fan Puller */
function createBearingPuller() {
  const group = new THREE.Group();
  const mat = stdMat(0x334155, 0.85, 0.3);
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.55, 10), stdMat(0xe2e8f0, 0.92, 0.2));
  screw.rotation.x = Math.PI / 2;
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.06), mat);
  crossbar.position.z = 0.18;
  const jawL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.32), mat);
  jawL.position.set(-0.2, 0, 0.02);
  const jawR = jawL.clone();
  jawR.position.x = 0.2;
  group.add(screw, crossbar, jawL, jawR);

  return {
    group,
    update(localT, _beat, anchorArg) {
      const e = easeInOut(localT);
      const anchor = toAnchorInfo(anchorArg);
      const n = _tmpNorm.copy(anchor.normal).normalize();
      if (n.lengthSq() < 1e-6) n.copy(DEFAULT_NORMAL);
      group.position.copy(anchor.surfacePoint).addScaledVector(n, 0.04 + e * 0.42);
      group.quaternion.setFromUnitVectors(DEFAULT_NORMAL, n);
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 7. Compressed Air Nozzle / Brush + Animated Puff Stream */
function createAirNozzle() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.06), stdMat(0x0284c7, 0.2, 0.45));
  const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.42, 8), stdMat(0xe2e8f0, 0.9, 0.2));
  wand.rotation.x = Math.PI / 2;
  wand.position.z = -0.26;
  const puffMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 });
  const puffs = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.05 + i * 0.015, 8, 8), puffMat);
    p.position.z = -0.55 - i * 0.14;
    puffs.push(p);
    group.add(p);
  }
  group.add(body, wand);

  return {
    group,
    update(localT, _beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = buildTangentBasis(anchor.normal, _tmpSide, _tmpUp);
      group.position
        .copy(anchor.surfacePoint)
        .addScaledVector(n, 0.58)
        .addScaledVector(_tmpSide, Math.sin(localT * Math.PI * 3) * 0.18)
        .addScaledVector(_tmpUp, Math.cos(localT * Math.PI * 2) * 0.12);
      group.quaternion.setFromUnitVectors(DEFAULT_NORMAL, n);
      puffs.forEach((p, idx) => {
        const phase = (localT * 3 + idx * 0.25) % 1;
        p.position.z = -0.45 - phase * 0.35;
        p.scale.setScalar(0.55 + phase * 1.0);
      });
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 8. Digital Pressure Gauge mounted flush on port/flange surfacePoint with brass hex fitting collar */
function createPressureGauge() {
  const group = new THREE.Group();
  const brassMat = stdMat(0xd4a373, 0.9, 0.25);

  // Local +Y points outward along anchor.normal from (0,0,0) = exact flange surfacePoint
  const hexCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.045, 6), brassMat);
  hexCollar.position.y = 0.0225;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 12), brassMat);
  stem.position.y = 0.1;

  // Gauge dial housing oriented with face visible on +Z side (tilted cleanly perpendicular to stem)
  const dialGroup = new THREE.Group();
  dialGroup.position.y = 0.29;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.048, 24), stdMat(0x334155, 0.85, 0.28));
  rim.rotation.x = Math.PI / 2;

  const { tex: dialTex } = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 122, 0, Math.PI * 2);
    ctx.fill();
    // Safe green / high red arc
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 92, Math.PI * 0.78, Math.PI * 1.75);
    ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 92, Math.PI * 1.75, Math.PI * 2.22);
    ctx.stroke();
    // Tick marks
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (0.78 + (i / 8) * 1.44);
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * 76, h / 2 + Math.sin(a) * 76);
      ctx.lineTo(w / 2 + Math.cos(a) * 102, h / 2 + Math.sin(a) * 102);
      ctx.stroke();
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BAR', w / 2, h / 2 + 62);
  });

  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.135, 24),
    new THREE.MeshBasicMaterial({ map: dialTex })
  );
  face.position.z = 0.026;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 12), stdMat(0x0f172a, 0.6, 0.35));
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 0.032;

  const needlePivot = new THREE.Group();
  needlePivot.position.z = 0.034;
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.105, 0.008), stdMat(0xdc2626, 0.1, 0.3));
  needle.position.y = 0.042;
  needlePivot.add(needle);

  dialGroup.add(rim, face, hub, needlePivot);
  group.add(hexCollar, stem, dialGroup);

  return {
    group,
    update(localT, beat, anchorArg) {
      const e = easeInOut(localT);
      const anchor = toAnchorInfo(anchorArg);
      const n = _tmpNorm.copy(anchor.normal).normalize();
      if (n.lengthSq() < 1e-6) n.copy(WORLD_UP);

      // Flush mount hex fitting directly on anchor surfacePoint along outward normal
      group.position.copy(anchor.surfacePoint);
      group.quaternion.setFromUnitVectors(WORLD_UP, n);

      // Smooth needle sweep: BLEED (6.5 -> 0.0 bar), RISE (0.0 -> 4.2 bar)
      const rise = beat.action === 'RISE';
      needlePivot.rotation.z = rise
        ? THREE.MathUtils.lerp(2.15, -0.55, e)
        : THREE.MathUtils.lerp(-1.55, 2.15, e);
    },
    dispose() {
      disposeGroup(group, [dialTex]);
    }
  };
}

/**
 * 9. Seal / Gasket / Packing Swap Kit:
 *    0.0–0.4: worn dark ring slides out along normal
 *    0.35–0.85: pulsing translucent green seating ghost at surfacePoint
 *    0.5–1.0: fresh green seal slides flush into surfacePoint
 */
function createSealSwapKit() {
  const group = new THREE.Group();
  const worn = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 12, 28), stdMat(0x1e293b, 0.1, 0.85));
  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  });
  const ghost = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.036, 12, 28), ghostMat);
  const freshMat = stdMat(0x10b981, 0.12, 0.34, { emissive: 0x059669, emissiveIntensity: 0.45 });
  const fresh = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 12, 28), freshMat);
  group.add(worn, ghost, fresh);

  return {
    group,
    update(localT, _beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = _tmpNorm.copy(anchor.normal).normalize();
      if (n.lengthSq() < 1e-6) n.copy(DEFAULT_NORMAL);

      // Anchor flat to the flange/seal plane (ring hole axis = anchor.normal)
      group.position.copy(anchor.surfacePoint);
      group.quaternion.setFromUnitVectors(DEFAULT_NORMAL, n);

      // Old worn ring slides out along normal (0.0 -> 0.4)
      if (localT <= 0.4) {
        const p = easeInOut(localT / 0.4);
        worn.visible = true;
        worn.position.set(0, 0, p * 0.55);
      } else {
        worn.visible = false;
      }

      // Translucent pulsing green seating ghost (0.35 -> 0.85)
      if (localT >= 0.35 && localT <= 0.85) {
        ghost.visible = true;
        const env = Math.sin(((localT - 0.35) / 0.5) * Math.PI);
        const pulse = 0.72 + Math.sin(localT * Math.PI * 10) * 0.28;
        ghostMat.opacity = Math.max(0.1, env * 0.48 * pulse);
      } else {
        ghost.visible = false;
      }

      // Fresh emerald seal slides flush in along normal (0.5 -> 1.0)
      if (localT >= 0.5) {
        const p = easeInOut((localT - 0.5) / 0.5);
        fresh.visible = true;
        fresh.position.set(0, 0, (1 - p) * 0.55);
      } else {
        fresh.visible = false;
      }
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 10. Dial Indicator for gear backlash / turbo shaft play */
function createDialIndicator() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 22), stdMat(0xe2e8f0, 0.85, 0.25));
  body.rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.12, 22), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  face.position.z = 0.028;
  const needlePivot = new THREE.Group();
  needlePivot.position.z = 0.034;
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.095, 0.008), stdMat(0x0f172a, 0.2, 0.4));
  needle.position.y = 0.04;
  needlePivot.add(needle);
  const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.24, 8), stdMat(0xcbd5e1, 0.9, 0.18));
  plunger.position.y = -0.22;
  group.add(body, face, needlePivot, plunger);

  return {
    group,
    update(localT, _beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = _tmpNorm.copy(anchor.normal).normalize();
      if (n.lengthSq() < 1e-6) n.copy(WORLD_UP);
      group.position.copy(anchor.surfacePoint).addScaledVector(n, 0.34);
      needlePivot.rotation.z = Math.sin(localT * Math.PI * 6) * 0.45;
      plunger.position.y = -0.22 + Math.sin(localT * Math.PI * 6) * 0.025;
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 11. Oil Service Kit (drain pan + pouring golden bottle stream) */
function createOilServiceKit() {
  const group = new THREE.Group();
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.09, 20), stdMat(0x334155, 0.4, 0.65));
  pan.position.set(0, -0.58, 0);
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.28, 14), stdMat(0xf59e0b, 0.05, 0.3));
  bottle.position.set(0.24, 0.42, 0.15);
  bottle.rotation.z = 2.15;
  const stream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.012, 0.56, 8),
    stdMat(0xfbbf24, 0.05, 0.12, { transparent: true, opacity: 0.85, emissive: 0xd97706, emissiveIntensity: 0.3 })
  );
  stream.position.set(0.02, 0.14, 0.15);
  group.add(pan, bottle, stream);

  return {
    group,
    update(localT, beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      group.position.copy(anchor.surfacePoint).addScaledVector(anchor.normal, 0.1);
      const isDrain = beat.action === 'DRAIN';
      bottle.visible = !isDrain;
      stream.scale.y = 0.4 + Math.sin(localT * Math.PI) * 0.6;
      stream.position.y = isDrain ? -0.26 : 0.14;
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 12. Diagnostic Probe (laser shaft alignment beam / borescope wand) */
function createDiagnosticProbe() {
  const group = new THREE.Group();
  const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), stdMat(0x1e293b, 0.5, 0.4));
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.85, 8),
    new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.88 })
  );
  beam.rotation.x = Math.PI / 2;
  beam.position.z = -0.45;
  group.add(emitter, beam);

  return {
    group,
    update(localT, _beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = _tmpNorm.copy(anchor.normal).normalize();
      if (n.lengthSq() < 1e-6) n.copy(DEFAULT_NORMAL);
      group.position.copy(anchor.surfacePoint).addScaledVector(n, 0.52);
      group.quaternion.setFromUnitVectors(DEFAULT_NORMAL, n);
      beam.material.opacity = 0.55 + Math.sin(localT * Math.PI * 8) * 0.35;
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 13. Handheld FFT Vibration Analyzer + Magnetic Piezo Puck + Pooled Coiled Lead */
function createVibrationAnalyzer() {
  const group = new THREE.Group();
  const puck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.056, 0.068, 16),
    stdMat(0x94a3b8, 0.92, 0.22)
  );
  puck.position.y = 0.034; // sits flush at (0,0,0) = exact surfacePoint along normal

  const meterGroup = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.07), stdMat(0xf59e0b, 0.12, 0.42));
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.02), stdMat(0x0f172a, 0.1, 0.6));
  bezel.position.set(0, 0.08, 0.034);
  const { ctx, tex } = makeCanvasTexture(256, 128, () => {});
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 0.115),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  screen.position.set(0, 0.08, 0.046);
  meterGroup.add(body, bezel, screen);

  const LEAD_SEGS = 6;
  const segGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 1, 8);
  const wireMat = stdMat(0x1e293b, 0.15, 0.55);
  const segs = [];
  for (let i = 0; i < LEAD_SEGS; i++) {
    const s = new THREE.Mesh(segGeo, wireMat);
    segs.push(s);
    group.add(s);
  }
  group.add(puck, meterGroup);

  const pStart = new THREE.Vector3();
  const pCtrl = new THREE.Vector3();
  const pEnd = new THREE.Vector3();
  const meterWorld = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  let lastReading = '';

  return {
    group,
    update(localT, beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = buildTangentBasis(anchor.normal, _tmpSide, _tmpUp);

      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      const invScale = 1 / (group.scale.x || 1);

      // Snap magnetic piezo puck directly onto surfacePoint along outward normal
      puck.position.copy(anchor.surfacePoint).multiplyScalar(invScale);
      puck.quaternion.setFromUnitVectors(WORLD_UP, n);

      meterWorld
        .copy(anchor.surfacePoint)
        .addScaledVector(n, 0.44)
        .addScaledVector(_tmpSide, 0.34)
        .addScaledVector(WORLD_UP, 0.18);
      meterGroup.position.copy(meterWorld).multiplyScalar(invScale);
      lookTarget.copy(meterGroup.position).addScaledVector(n, 1.0).addScaledVector(_tmpSide, 0.3).addScaledVector(WORLD_UP, 0.25);
      _tmpMat4.lookAt(lookTarget, meterGroup.position, WORLD_UP);
      meterGroup.quaternion.setFromRotationMatrix(_tmpMat4);

      pStart.copy(puck.position).addScaledVector(n, 0.05);
      pEnd.set(0, -0.18, 0).applyQuaternion(meterGroup.quaternion).add(meterGroup.position);
      pCtrl.addVectors(pStart, pEnd).multiplyScalar(0.5).addScaledVector(n, 0.16).addScaledVector(WORLD_UP, -0.12);
      for (let i = 0; i < LEAD_SEGS; i++) {
        evalQuadBezier(pStart, pCtrl, pEnd, i / LEAD_SEGS, _tmpA);
        evalQuadBezier(pStart, pCtrl, pEnd, (i + 1) / LEAD_SEGS, _tmpB);
        placeSegment(segs[i], _tmpA, _tmpB);
      }

      const target = beat.reading || '1.5 mm/s OK';
      const display = localT >= 0.55 ? target : (beat.initialReading || '11.4 mm/s');
      if (display !== lastReading) {
        lastReading = display;
        const ok = display.includes('OK') || parseFloat(display) < 2.8;
        ctx.fillStyle = ok ? '#064e3b' : '#450a0a';
        ctx.fillRect(0, 0, 256, 128);
        ctx.strokeStyle = ok ? '#34d399' : '#f87171';
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let x = 14; x < 242; x += 12) {
          const amp = ok ? 10 : 28;
          const y = 96 - Math.abs(Math.sin(x * (ok ? 0.09 : 0.18))) * amp;
          if (x === 14) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = ok ? '#6ee7b7' : '#fca5a5';
        ctx.font = 'bold 34px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(display, 128, 42);
        tex.needsUpdate = true;
      }
    },
    dispose() {
      disposeGroup(group, [tex]);
    }
  };
}

/** 14. Precision Feeler Gauge Set (fanning blades + gap insertion + green pass ring) */
function createFeelerGaugeSet() {
  const group = new THREE.Group();
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.06, 0.045),
    stdMat(0x475569, 0.85, 0.28)
  );
  housing.position.z = 0.22;

  const bladeMat = stdMat(0xe2e8f0, 0.96, 0.16);
  const fanBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.005, 0.22), bladeMat);
  fanBlade1.position.set(0.03, 0.015, 0.11);
  fanBlade1.rotation.y = 0.25;
  const fanBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.005, 0.22), bladeMat);
  fanBlade2.position.set(-0.03, 0.015, 0.11);
  fanBlade2.rotation.y = -0.25;

  const activeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.006, 0.28), stdMat(0xf1f5f9, 0.98, 0.12));
  activeBlade.position.set(0, 0, 0.08);

  const ringMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.0 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 24), ringMat);
  ring.position.z = 0.02;

  group.add(housing, fanBlade1, fanBlade2, activeBlade, ring);

  return {
    group,
    update(localT, _beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = _tmpNorm.copy(anchor.normal).normalize();
      if (n.lengthSq() < 1e-6) n.copy(DEFAULT_NORMAL);

      group.position.copy(anchor.surfacePoint);
      group.quaternion.setFromUnitVectors(DEFAULT_NORMAL, n);

      // Slide blade smoothly into gap (0..0.45), hold (0.45..0.8), retract (0.8..1.0)
      let insert = 0;
      if (localT < 0.45) insert = easeInOut(localT / 0.45);
      else if (localT <= 0.8) insert = 1;
      else insert = 1 - easeInOut((localT - 0.8) / 0.2) * 0.65;

      const zOff = THREE.MathUtils.lerp(0.16, -0.04, insert);
      activeBlade.position.z = zOff;
      housing.position.z = zOff + 0.18;
      fanBlade1.position.z = zOff + 0.08;
      fanBlade2.position.z = zOff + 0.08;
      ringMat.opacity = localT > 0.62 ? Math.sin(((localT - 0.62) / 0.38) * Math.PI) * 0.95 : 0;
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 15. Pistol-Grip Grease Gun + Zerk Coupler + Growing Amber Lithium EP2 Grease Bead */
function createGreaseGun() {
  const group = new THREE.Group();
  const coupler = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.075, 12), stdMat(0xd4a373, 0.92, 0.25));
  coupler.rotation.x = Math.PI / 2;
  coupler.position.z = 0.035;

  const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 10), stdMat(0x1e293b, 0.2, 0.65));
  wand.rotation.x = Math.PI / 2;
  wand.position.z = 0.19;

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 16), stdMat(0x0284c7, 0.32, 0.38));
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, 0.44);

  const leverPivot = new THREE.Group();
  leverPivot.position.set(0, -0.04, 0.34);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.22, 0.032), stdMat(0xdc2626, 0.2, 0.4));
  lever.position.y = -0.11;
  leverPivot.add(lever);

  const beadMat = stdMat(0xf59e0b, 0.08, 0.22, { emissive: 0xd97706, emissiveIntensity: 0.25 });
  const greaseBead = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 10, 24), beadMat);
  greaseBead.position.z = 0.01;

  group.add(coupler, wand, barrel, leverPivot, greaseBead);

  return {
    group,
    update(localT, _beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = _tmpNorm.copy(anchor.normal).normalize();
      if (n.lengthSq() < 1e-6) n.copy(DEFAULT_NORMAL);
      group.position.copy(anchor.surfacePoint);
      group.quaternion.setFromUnitVectors(DEFAULT_NORMAL, n);

      // Pump trigger 3 times while fresh amber grease ring extrudes at the seam
      leverPivot.rotation.x = Math.sin(localT * Math.PI * 6) * 0.32;
      const fill = easeInOut(Math.min(1, localT * 1.15));
      greaseBead.scale.setScalar(Math.max(0.15, fill));
      greaseBead.visible = localT > 0.08;
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 16. CAT IV Megger Insulation Resistance Tester + Dual Pooled Leads (2x6 segments) */
function createInsulationTester() {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.085), stdMat(0xea580c, 0.12, 0.4));
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.13, 0.02), stdMat(0x0f172a, 0.1, 0.6));
  bezel.position.set(0, 0.095, 0.042);
  const { ctx, tex } = makeCanvasTexture(256, 128, () => {});
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.21, 0.105),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  screen.position.set(0, 0.095, 0.054);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.024, 18), stdMat(0x334155, 0.3, 0.5));
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0, -0.045, 0.045);
  bodyGroup.add(body, bezel, screen, dial);
  group.add(bodyGroup);

  const LEAD_SEGS = 6;
  const segGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 8);
  const redMat = stdMat(0xdc2626, 0.12, 0.48);
  const blkMat = stdMat(0x111827, 0.12, 0.58);
  const tipMat = stdMat(0xe2e8f0, 0.94, 0.18);
  const redSegs = [];
  const blkSegs = [];
  for (let i = 0; i < LEAD_SEGS; i++) {
    const r = new THREE.Mesh(segGeo, redMat);
    const b = new THREE.Mesh(segGeo, blkMat);
    redSegs.push(r);
    blkSegs.push(b);
    group.add(r, b);
  }
  const makeProbe = (c) => {
    const p = new THREE.Group();
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.065, 8), tipMat);
    tip.rotation.x = Math.PI;
    tip.position.y = 0.0325;
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.14, 10), stdMat(c, 0.12, 0.48));
    h.position.y = 0.135;
    p.add(tip, h);
    return p;
  };
  const pR = makeProbe(0xdc2626);
  const pB = makeProbe(0x1e293b);
  group.add(pR, pB);

  const meterPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const tipR = new THREE.Vector3();
  const tipB = new THREE.Vector3();
  const endR = new THREE.Vector3();
  const endB = new THREE.Vector3();
  const jackR = new THREE.Vector3();
  const jackB = new THREE.Vector3();
  const ctrl = new THREE.Vector3();
  let lastText = '';

  const drawLead = (segs, s, c, e) => {
    for (let i = 0; i < LEAD_SEGS; i++) {
      evalQuadBezier(s, c, e, i / LEAD_SEGS, _tmpA);
      evalQuadBezier(s, c, e, (i + 1) / LEAD_SEGS, _tmpB);
      placeSegment(segs[i], _tmpA, _tmpB);
    }
  };

  return {
    group,
    update(localT, beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = buildTangentBasis(anchor.normal, _tmpSide, _tmpUp);
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      const invScale = 1 / (group.scale.x || 1);

      meterPos
        .copy(anchor.surfacePoint)
        .addScaledVector(n, 0.46)
        .addScaledVector(_tmpSide, -0.34)
        .addScaledVector(WORLD_UP, 0.16);
      bodyGroup.position.copy(meterPos).multiplyScalar(invScale);
      lookTarget.copy(bodyGroup.position).addScaledVector(n, 1.0).addScaledVector(_tmpSide, -0.25).addScaledVector(WORLD_UP, 0.25);
      _tmpMat4.lookAt(lookTarget, bodyGroup.position, WORLD_UP);
      bodyGroup.quaternion.setFromRotationMatrix(_tmpMat4);

      const contact = localT < 0.25 ? easeInOut(localT / 0.25) : localT <= 0.9 ? 1 : 0.45;
      const hover = THREE.MathUtils.lerp(0.18, 0.0, contact);
      const dir = _tmpDir.copy(n).multiplyScalar(0.85).addScaledVector(WORLD_UP, 0.52).normalize();

      tipR.copy(anchor.center).addScaledVector(_tmpSide, 0.036).addScaledVector(n, hover);
      tipB.copy(anchor.center).addScaledVector(_tmpSide, -0.036).addScaledVector(n, hover);
      pR.position.copy(tipR).multiplyScalar(invScale);
      pR.quaternion.setFromUnitVectors(WORLD_UP, dir);
      pB.position.copy(tipB).multiplyScalar(invScale);
      pB.quaternion.setFromUnitVectors(WORLD_UP, dir);

      endR.copy(pR.position).addScaledVector(dir, 0.2);
      endB.copy(pB.position).addScaledVector(dir, 0.2);
      jackR.set(0.06, -0.19, 0).applyQuaternion(bodyGroup.quaternion).add(bodyGroup.position);
      jackB.set(-0.06, -0.19, 0).applyQuaternion(bodyGroup.quaternion).add(bodyGroup.position);

      ctrl.addVectors(jackR, endR).multiplyScalar(0.5).addScaledVector(n, 0.18).addScaledVector(WORLD_UP, -0.14);
      drawLead(redSegs, jackR, ctrl, endR);
      ctrl.addVectors(jackB, endB).multiplyScalar(0.5).addScaledVector(n, 0.22).addScaledVector(WORLD_UP, -0.18);
      drawLead(blkSegs, jackB, ctrl, endB);

      const passText = beat.reading || '>250 MΩ OK';
      const display = localT >= 0.48 ? passText : (beat.initialReading || '0.8 MΩ LOW');
      if (display !== lastText) {
        lastText = display;
        const ok = display.includes('OK') || display.includes('250');
        ctx.fillStyle = ok ? '#064e3b' : '#450a0a';
        ctx.fillRect(0, 0, 256, 128);
        ctx.fillStyle = ok ? '#6ee7b7' : '#fbbf24';
        ctx.font = 'bold 34px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(display, 128, 64);
        tex.needsUpdate = true;
      }
    },
    dispose() {
      disposeGroup(group, [tex]);
    }
  };
}

/** 17. High-Pressure CIP / Ultrasonic Descaling Spray Lance */
function createUltrasonicCleanerWand() {
  const group = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.18, 0.08), stdMat(0x1e293b, 0.2, 0.65));
  handle.position.set(0, -0.06, 0.12);
  const lance = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.56, 10), stdMat(0xe2e8f0, 0.94, 0.2));
  lance.rotation.x = Math.PI / 2;
  lance.position.z = -0.14;
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.06, 6), stdMat(0xd4a373, 0.9, 0.25));
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.z = -0.43;

  const sprayMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const sprayFan = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 16, 1, true), sprayMat);
  sprayFan.rotation.x = -Math.PI / 2;
  sprayFan.position.z = -0.64;

  group.add(handle, lance, nozzle, sprayFan);

  return {
    group,
    update(localT, _beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = buildTangentBasis(anchor.normal, _tmpSide, _tmpUp);
      group.position
        .copy(anchor.surfacePoint)
        .addScaledVector(n, 0.72)
        .addScaledVector(_tmpSide, Math.sin(localT * Math.PI * 4) * 0.24)
        .addScaledVector(_tmpUp, Math.cos(localT * Math.PI * 2) * 0.1);
      group.quaternion.setFromUnitVectors(DEFAULT_NORMAL, n);
      sprayMat.opacity = 0.24 + Math.abs(Math.sin(localT * Math.PI * 10)) * 0.28;
      sprayFan.scale.set(0.85 + Math.sin(localT * Math.PI * 8) * 0.18, 1, 0.65);
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 18. Belt Tension & Deflection Gauge (Straightedge bar + center plunger + live mm readout) */
function createBeltTensionGauge() {
  const group = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.045, 0.055), stdMat(0xcbd5e1, 0.9, 0.24));
  const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.28, 10), stdMat(0xdc2626, 0.25, 0.35));
  plunger.position.set(0, -0.1, 0);
  const { ctx, tex } = makeCanvasTexture(256, 96, () => {});
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.09),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  screen.position.set(0, 0.085, 0.032);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.12, 0.045), stdMat(0x1e293b, 0.2, 0.55));
  housing.position.set(0, 0.085, 0);
  group.add(bar, plunger, housing, screen);

  let lastText = '';
  return {
    group,
    update(localT, beat, anchorArg) {
      const anchor = toAnchorInfo(anchorArg);
      const n = _tmpNorm.copy(anchor.normal).normalize();
      if (n.lengthSq() < 1e-6) n.copy(DEFAULT_NORMAL);
      group.position.copy(anchor.surfacePoint).addScaledVector(n, 0.18);
      group.quaternion.setFromUnitVectors(DEFAULT_NORMAL, n);

      const press = Math.sin(localT * Math.PI) * 0.08;
      plunger.position.y = -0.06 - press;

      const target = beat.reading || '7 mm OK';
      const display = localT >= 0.5 ? target : (beat.initialReading || '18 mm LOOSE');
      if (display !== lastText) {
        lastText = display;
        const ok = display.includes('OK');
        ctx.fillStyle = ok ? '#064e3b' : '#450a0a';
        ctx.fillRect(0, 0, 256, 96);
        ctx.fillStyle = ok ? '#6ee7b7' : '#fca5a5';
        ctx.font = 'bold 30px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(display, 128, 48);
        tex.needsUpdate = true;
      }
    },
    dispose() {
      disposeGroup(group, [tex]);
    }
  };
}

const FACTORIES = {
  BreakerUnit: createBreakerUnit,
  LotoPadlock: createLotoPadlock,
  Multimeter: createMultimeter,
  IrThermometer: createIrThermometer,
  TorqueWrench: createTorqueWrench,
  BearingPuller: createBearingPuller,
  AirNozzle: createAirNozzle,
  PressureGauge: createPressureGauge,
  SealSwapKit: createSealSwapKit,
  DialIndicator: createDialIndicator,
  OilServiceKit: createOilServiceKit,
  DiagnosticProbe: createDiagnosticProbe,
  VibrationAnalyzer: createVibrationAnalyzer,
  FeelerGaugeSet: createFeelerGaugeSet,
  GreaseGun: createGreaseGun,
  InsulationTester: createInsulationTester,
  UltrasonicCleanerWand: createUltrasonicCleanerWand,
  BeltTensionGauge: createBeltTensionGauge
};

export const VALID_PROP_TYPES = Object.keys(FACTORIES);

export function createXRProp(type) {
  const fn = FACTORIES[type];
  return fn ? fn() : null;
}

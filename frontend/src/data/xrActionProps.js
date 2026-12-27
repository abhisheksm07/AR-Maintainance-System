import * as THREE from 'three';

/**
 * Reusable procedural PBR 3D XR Tool & Safety Prop Kit (12 props + GuideArrow3D).
 * Zero external GLB downloads — instant offline load in Web, Mobile AR, and Fullscreen HUD.
 * Every prop exposes { group, update(localT, beat, anchorPos, anchorSize), dispose() }.
 */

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

export function createGuideArrow3D(kind = 'PULL_Y') {
  const group = new THREE.Group();
  const mat = stdMat(0xff5a1f, 0.2, 0.3, {
    emissive: 0xff5a1f,
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.9
  });

  if (kind === 'ROTATE') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 10, 28, Math.PI * 1.45), mat);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.14, 10), mat);
    tip.position.set(Math.cos(Math.PI * 1.45) * 0.28, Math.sin(Math.PI * 1.45) * 0.28, 0);
    tip.rotation.z = Math.PI * 1.45;
    group.add(arc, tip);
  } else {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.42, 10), mat);
    shaft.position.y = 0.21;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 12), mat);
    head.position.y = 0.46;
    group.add(shaft, head);
    if (kind === 'PULL_X') group.rotation.z = -Math.PI / 2;
    else if (kind === 'PULL_NEG_X') group.rotation.z = Math.PI / 2;
    else if (kind === 'PULL_Z') group.rotation.x = Math.PI / 2;
    else if (kind === 'PULL_NEG_Z') group.rotation.x = -Math.PI / 2;
    else if (kind === 'PULL_NEG_Y') group.rotation.z = Math.PI;
  }

  return {
    group,
    update(localT, _beat, anchorPos) {
      group.position.copy(anchorPos);
      if (kind === 'ROTATE') {
        group.rotation.z = localT * Math.PI * 2;
      } else {
        const pulse = Math.sin(localT * Math.PI * 2) * 0.09;
        if (kind === 'PULL_X') group.position.x += pulse;
        else if (kind === 'PULL_NEG_X') group.position.x -= pulse;
        else if (kind === 'PULL_Z') group.position.z += pulse;
        else if (kind === 'PULL_NEG_Z') group.position.z -= pulse;
        else if (kind === 'PULL_NEG_Y') group.position.y -= pulse;
        else group.position.y += pulse;
      }
      mat.opacity = 0.45 + Math.sin(localT * Math.PI) * 0.5;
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

  // Status LED lamp (green=ON, red=OFF/isolated)
  const ledMat = stdMat(0x22c55e, 0.1, 0.2, { emissive: 0x22c55e, emissiveIntensity: 0.9 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), ledMat);
  led.position.set(-0.14, 0.22, 0.155);

  // Pivoting breaker handle
  const leverPivot = new THREE.Group();
  leverPivot.position.set(0.18, 0.08, 0.06);
  const leverBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.05), stdMat(0xdc2626, 0.2, 0.4));
  leverBar.position.set(0.08, 0.1, 0.06);
  const leverGrip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.09), stdMat(0x1e293b, 0.1, 0.7));
  leverGrip.position.set(0.08, 0.22, 0.06);
  leverPivot.add(leverBar, leverGrip);

  // Removable cylindrical fuse cartridge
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
    update(localT, beat, anchorPos) {
      const e = easeInOut(localT);
      group.position.set(anchorPos.x - 1.35, anchorPos.y + 0.18, anchorPos.z + 0.55);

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
          // Pull blown dark fuse outward
          const p = easeInOut(localT * 2);
          fusePivot.position.z = 0.16 + p * 0.45;
          fuseBodyMat.color.setHex(0x334155);
          fuseBodyMat.emissive.setHex(0x991b1b);
          fuseBodyMat.emissiveIntensity = 0.4;
        } else {
          // Slide clean emerald/silver replacement fuse home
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
    update(localT, beat, anchorPos) {
      const e = easeInOut(localT);
      const release = beat.action === 'RELEASE';
      const lift = release ? e * 0.6 : (1 - e) * 0.6;
      const offsetX = beat.sideAnchor ? -1.1 : 0.0;
      group.position.set(anchorPos.x + offsetX, anchorPos.y + 0.32 + lift, anchorPos.z + 0.72);
      shackle.position.y = release ? 0.11 + e * 0.05 : 0.16 - e * 0.05;
    },
    dispose() {
      disposeGroup(group, [tex]);
    }
  };
}

/** 3. CAT IV Digital Multimeter + Probes with live animated LCD */
function createMultimeter() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.09), stdMat(0xeab308, 0.1, 0.45));
  const { ctx, tex } = makeCanvasTexture(256, 128, () => {});
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.11),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  screen.position.set(0, 0.11, 0.048);

  const probeR = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.004, 0.34, 8), stdMat(0xdc2626, 0.1, 0.4));
  probeR.position.set(0.14, -0.26, 0.14);
  probeR.rotation.x = 0.65;
  const probeB = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.004, 0.34, 8), stdMat(0x0f172a, 0.1, 0.4));
  probeB.position.set(-0.14, -0.26, 0.14);
  probeB.rotation.x = 0.65;

  group.add(body, screen, probeR, probeB);

  let lastText = '';
  return {
    group,
    update(localT, beat, anchorPos) {
      const e = easeInOut(localT);
      const reading = beat.reading || (localT > 0.45 ? '0.0 V AC' : '415 V AC');
      if (reading !== lastText) {
        lastText = reading;
        ctx.fillStyle = reading.includes('0.0') || reading.includes('OK') ? '#064e3b' : '#1e293b';
        ctx.fillRect(0, 0, 256, 128);
        ctx.fillStyle = reading.includes('0.0') || reading.includes('OK') ? '#6ee7b7' : '#fbbf24';
        ctx.font = 'bold 46px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(reading, 128, 64);
        tex.needsUpdate = true;
      }
      group.position.set(anchorPos.x + 0.35, anchorPos.y + 0.56 - e * 0.12, anchorPos.z + 0.72);
      probeR.position.y = -0.26 - e * 0.08;
      probeB.position.y = -0.26 - e * 0.08;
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
    update(localT, _beat, anchorPos) {
      const sweep = Math.sin(localT * Math.PI * 2) * 0.24;
      group.position.set(anchorPos.x + sweep, anchorPos.y + 0.18, anchorPos.z + 0.92);
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 5. Torque Wrench + Green Torque-OK Confirmation Ring */
function createTorqueWrench() {
  const group = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.58, 10), stdMat(0xcbd5e1, 0.9, 0.22));
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.26;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.2, 10), stdMat(0x0f172a, 0.1, 0.75));
  grip.rotation.z = Math.PI / 2;
  grip.position.x = 0.52;
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 16), stdMat(0x94a3b8, 0.92, 0.2));
  head.rotation.x = Math.PI / 2;
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.0 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 24), ringMat);
  group.add(shaft, grip, head, ring);

  return {
    group,
    update(localT, beat, anchorPos) {
      group.position.set(anchorPos.x, anchorPos.y, anchorPos.z + 0.58);
      const turns = beat.action === 'LOOSEN' ? -localT * Math.PI * 4 : localT * Math.PI * 4;
      group.rotation.z = turns;
      const done = beat.action !== 'LOOSEN' && localT > 0.75;
      ringMat.opacity = done ? Math.sin(((localT - 0.75) / 0.25) * Math.PI) * 0.95 : 0;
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
  screw.rotation.z = Math.PI / 2;
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.06), mat);
  crossbar.position.x = -0.18;
  const jawTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.05), mat);
  jawTop.position.set(-0.02, 0.2, 0);
  const jawBot = jawTop.clone();
  jawBot.position.y = -0.2;
  group.add(screw, crossbar, jawTop, jawBot);

  return {
    group,
    update(localT, _beat, anchorPos) {
      const e = easeInOut(localT);
      group.position.set(anchorPos.x - 0.1 - e * 0.55, anchorPos.y, anchorPos.z);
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
  wand.rotation.z = Math.PI / 2;
  wand.position.x = -0.26;
  const puffMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 });
  const puffs = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.05 + i * 0.015, 8, 8), puffMat);
    p.position.x = -0.55 - i * 0.14;
    puffs.push(p);
    group.add(p);
  }
  group.add(body, wand);

  return {
    group,
    update(localT, _beat, anchorPos) {
      group.position.set(
        anchorPos.x + 0.52,
        anchorPos.y + Math.sin(localT * Math.PI * 3) * 0.22,
        anchorPos.z + Math.cos(localT * Math.PI * 2) * 0.18
      );
      puffs.forEach((p, idx) => {
        const phase = (localT * 3 + idx * 0.25) % 1;
        p.position.x = -0.48 - phase * 0.5;
        p.scale.setScalar(0.6 + phase * 1.1);
      });
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 8. Digital Pressure Gauge with animated dropping/rising needle */
function createPressureGauge() {
  const group = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 24), stdMat(0x334155, 0.8, 0.3));
  rim.rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.155, 24), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  face.position.z = 0.028;
  const needlePivot = new THREE.Group();
  needlePivot.position.z = 0.035;
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.12, 0.008), stdMat(0xdc2626, 0.1, 0.3));
  needle.position.y = 0.05;
  needlePivot.add(needle);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 10), stdMat(0xd4a373, 0.9, 0.25));
  stem.position.y = -0.24;
  group.add(rim, face, needlePivot, stem);

  return {
    group,
    update(localT, beat, anchorPos) {
      const e = easeInOut(localT);
      group.position.set(anchorPos.x + 0.45, anchorPos.y + 0.68, anchorPos.z + 0.85);
      // Bleed: drops high -> 0; Pressurize: rises 0 -> nominal
      const rise = beat.action === 'RISE';
      needlePivot.rotation.z = rise
        ? THREE.MathUtils.lerp(2.1, -0.8, e)
        : THREE.MathUtils.lerp(-1.4, 2.1, e);
    },
    dispose() {
      disposeGroup(group);
    }
  };
}

/** 9. Seal / Gasket / Packing Swap Kit (dark worn out -> fresh emerald in) */
function createSealSwapKit() {
  const group = new THREE.Group();
  const worn = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 12, 28), stdMat(0x1e293b, 0.1, 0.85));
  const freshMat = stdMat(0x10b981, 0.1, 0.35, { emissive: 0x059669, emissiveIntensity: 0.45 });
  const fresh = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 12, 28), freshMat);
  group.add(worn, fresh);

  return {
    group,
    update(localT, _beat, anchorPos) {
      group.position.copy(anchorPos);
      if (localT < 0.5) {
        const p = easeInOut(localT * 2);
        worn.visible = true;
        fresh.visible = false;
        worn.position.set(p * 0.65, 0, p * 0.35);
      } else {
        const p = easeInOut((localT - 0.5) * 2);
        worn.visible = false;
        fresh.visible = true;
        fresh.position.set((1 - p) * 0.65, 0, (1 - p) * 0.35);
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
  const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.28, 8), stdMat(0xcbd5e1, 0.9, 0.18));
  plunger.position.y = -0.24;
  group.add(body, face, needlePivot, plunger);

  return {
    group,
    update(localT, _beat, anchorPos) {
      group.position.set(anchorPos.x, anchorPos.y + 0.52, anchorPos.z + 0.58);
      needlePivot.rotation.z = Math.sin(localT * Math.PI * 6) * 0.45;
      plunger.position.y = -0.24 + Math.sin(localT * Math.PI * 6) * 0.025;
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
    update(localT, beat, anchorPos) {
      group.position.copy(anchorPos);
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
    new THREE.CylinderGeometry(0.009, 0.009, 0.9, 8),
    new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.88 })
  );
  beam.rotation.z = Math.PI / 2;
  beam.position.x = 0.45;
  group.add(emitter, beam);

  return {
    group,
    update(localT, _beat, anchorPos) {
      group.position.set(anchorPos.x - 0.45, anchorPos.y + 0.12, anchorPos.z + 0.25);
      beam.material.opacity = 0.55 + Math.sin(localT * Math.PI * 8) * 0.35;
    },
    dispose() {
      disposeGroup(group);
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
  DiagnosticProbe: createDiagnosticProbe
};

export const VALID_PROP_TYPES = Object.keys(FACTORIES);

export function createXRProp(type) {
  const fn = FACTORIES[type];
  return fn ? fn() : null;
}

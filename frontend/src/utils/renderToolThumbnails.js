import * as THREE from 'three';
import { createXRProp } from '../data/xrActionProps.js';

/**
 * Generates crisp studio-lit 3D PNG preview thumbnails for all 18 procedural XR tools
 * using a SINGLE temporary offscreen WebGLRenderer, then immediately disposes it
 * (zero idle WebGL contexts, zero external image downloads, 100% offline-safe).
 */

const thumbnailCache = new Map();

const SAMPLE_BEATS = {
  BreakerUnit: { action: 'SWAP_FUSE' },
  LotoPadlock: { action: 'CLAMP' },
  Multimeter: { reading: '0.0 V AC' },
  InsulationTester: { initialReading: '0.8 MΩ LOW', reading: '>250 MΩ OK' },
  VibrationAnalyzer: { initialReading: '11.4 mm/s', reading: '1.5 mm/s OK' },
  BeltTensionGauge: { initialReading: '18 mm LOOSE', reading: '7 mm OK' },
  TorqueWrench: { action: 'TORQUE' },
  PressureGauge: { action: 'RISE' },
  OilServiceKit: { action: 'FILL' }
};

export function renderToolThumbnails(toolIds) {
  const missing = toolIds.filter((id) => !thumbnailCache.has(id));
  if (!missing.length) {
    return Object.fromEntries(toolIds.map((id) => [id, thumbnailCache.get(id)]));
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true
    });
  } catch {
    return Object.fromEntries(toolIds.map((id) => [id, thumbnailCache.get(id) || '']));
  }

  const W = 420;
  const H = 260;
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf6f3eb);

  const hemi = new THREE.HemisphereLight(0xfffdf8, 0xcbd5e1, 1.35);
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(3.5, 4.5, 5.0);
  const fill = new THREE.DirectionalLight(0xdbeafe, 1.0);
  fill.position.set(-4.0, 2.0, -3.0);
  const rim = new THREE.DirectionalLight(0xffedd5, 0.9);
  rim.position.set(-1.5, 3.0, 4.0);
  scene.add(hemi, key, fill, rim);

  const camera = new THREE.PerspectiveCamera(34, W / H, 0.05, 50);

  const previewAnchor = {
    center: new THREE.Vector3(0, 0, 0),
    surfacePoint: new THREE.Vector3(0, 0, 0),
    normal: new THREE.Vector3(0, 0, 1),
    size: new THREE.Vector3(0.35, 0.35, 0.35),
    box: new THREE.Box3(new THREE.Vector3(-0.18, -0.18, -0.18), new THREE.Vector3(0.18, 0.18, 0.18))
  };
  const previewCtx = { machineBox: null, showEnvironment: false };

  const box = new THREE.Box3();
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  const viewDir = new THREE.Vector3(0.68, 0.42, 0.95).normalize();

  for (const id of missing) {
    const prop = createXRProp(id);
    if (!prop) continue;

    // Neutral pose mid-action so LCDs, beads, sprays, ghosts, and leads read unmistakably
    const sampleBeat = SAMPLE_BEATS[id] || {};
    const tPose = id === 'SealSwapKit' ? 0.68 : id === 'BreakerUnit' ? 0.38 : 0.62;
    prop.group.scale.setScalar(1);
    scene.add(prop.group);
    prop.update(tPose, sampleBeat, previewAnchor, previewCtx);
    prop.group.updateMatrixWorld(true);

    box.setFromObject(prop.group);
    if (!box.isEmpty()) {
      box.getCenter(center);
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z, 0.25);
      const dist = (maxDim * 0.72) / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * 1.18;
      // Custom front-angled framing for flat meters & gauges so LCD/dials face camera cleanly
      const dir =
        id === 'Multimeter' || id === 'InsulationTester' || id === 'VibrationAnalyzer' || id === 'BeltTensionGauge'
          ? new THREE.Vector3(0.32, 0.22, 1.0).normalize()
          : id === 'PressureGauge' || id === 'DialIndicator'
            ? new THREE.Vector3(0.18, 0.25, 1.0).normalize()
            : viewDir;
      camera.position.copy(center).addScaledVector(dir, dist);
      camera.lookAt(center);
      renderer.render(scene, camera);
      thumbnailCache.set(id, renderer.domElement.toDataURL('image/png'));
    }

    scene.remove(prop.group);
    prop.dispose();
  }

  renderer.dispose();
  renderer.forceContextLoss?.();

  return Object.fromEntries(toolIds.map((id) => [id, thumbnailCache.get(id) || '']));
}

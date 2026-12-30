import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { getMachine3DConfig, isAnchorMesh } from '../data/machine3DConfig.js';
import {
  buildRealisticMaterial,
  createIndustrialWarehousePMREM,
  getMaterialEnvScale,
  LIGHTING_PRESETS
} from '../data/pbrMaterials.js';
import { createXRProp, createGuideArrow3D } from '../data/xrActionProps.js';
import { getActiveBeat } from '../data/stepChoreography.js';
import { createIndustrialEnvironment } from '../data/industrialEnvironment.js';

const HDRI_PATHS = {
  studio: '/assets/hdri/studio_small_09_1k.hdr',
  shopfloor: '/assets/hdri/studio_small_09_1k.hdr',
  daylight: '/assets/hdri/sunflowers_puresky_1k.hdr',
  darkbay: '/assets/hdri/studio_small_09_1k.hdr'
};

/**
 * Real-scale PBR 3D Digital Twin Viewer (Three.js)
 * Loads realistic named-part GLB assemblies driven by `machine3DConfig.js`:
 * - Procedural PBR CanvasTextures (cast iron, brushed steel, copper coils, elastomer)
 * - PMREMGenerator + RoomEnvironment IBL reflections + AR lighting presets
 * - Soft grounding contact shadows in BOTH Studio and transparent AR modes
 * - True coaxial pivot wrapping so shafts, rotors, fans, impellers & gears spin in place
 */

export default function InductionMotor3DViewer({
  machineId = 'MACHINE-001',
  modelUrl = '',
  highlightedComponent = '',
  xray = false,
  exploded = false,
  animationTrigger = '',
  transparentBackground = false,
  lightingPreset = '',
  fillHeight = false,
  containerHeight = '580px',
  modelScale = 1,
  modelOffset = { x: 0, y: 0 },
  autoRotate = false,
  resetSignal = 0,
  callout = null,
  stepPins = [],
  showAllPins = false,
  partLabels = [],
  showPartLabels = false,
  showEnvironment = true,
  animationState = null,
  choreography = null,
  choreoPlaying = true,
  choreoSpeed = 1,
  choreoReplayKey = 0,
  choreoSeek = null,
  onChoreoBeat = null,
  pinSafeInsets = null,
  onSelectPin,
  onSelectComponent
}) {
  const mountRef = useRef(null);
  const calloutRef = useRef(null);
  const hoverBadgeRef = useRef(null);
  const pinRefs = useRef({});
  const labelRefs = useRef({});
  const [loadState, setLoadState] = useState({ loading: true, error: '', partsCount: 0 });
  const lightRefs = useRef(null);

  const effectivePresetKey = lightingPreset || (transparentBackground ? 'shopfloor' : 'studio');

  const stateRef = useRef({
    highlightedComponent,
    xray,
    exploded,
    animationTrigger,
    modelScale,
    modelOffset,
    autoRotate,
    effectivePresetKey,
    callout,
    stepPins,
    showAllPins,
    partLabels,
    showPartLabels,
    showEnvironment,
    animationState,
    choreography,
    choreoPlaying,
    choreoSpeed,
    choreoReplayKey,
    choreoSeek,
    pinSafeInsets
  });
  const onSelectRef = useRef(onSelectComponent);
  const onChoreoBeatRef = useRef(onChoreoBeat);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);

  useEffect(() => {
    onSelectRef.current = onSelectComponent;
    onChoreoBeatRef.current = onChoreoBeat;
  }, [onSelectComponent, onChoreoBeat]);

  useEffect(() => {
    stateRef.current = {
      highlightedComponent,
      xray,
      exploded,
      animationTrigger,
      modelScale,
      modelOffset,
      autoRotate,
      effectivePresetKey,
      callout,
      stepPins,
      showAllPins,
      partLabels,
      showPartLabels,
      showEnvironment,
      animationState,
      choreography,
      choreoPlaying,
      choreoSpeed,
      choreoReplayKey,
      choreoSeek,
      pinSafeInsets
    };
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
    const refs = lightRefs.current;
    if (refs) {
      const p = LIGHTING_PRESETS[effectivePresetKey] || LIGHTING_PRESETS.studio;
      refs.renderer.toneMappingExposure = p.exposure;
      refs.hemiLight.color.setHex(p.hemiSky);
      refs.hemiLight.groundColor.setHex(p.hemiGround);
      refs.hemiLight.intensity = p.hemiIntensity;
      refs.keyLight.color.setHex(p.keyColor);
      refs.keyLight.intensity = p.keyIntensity;
      refs.fillLight.color.setHex(p.fillColor);
      refs.fillLight.intensity = p.fillIntensity;
      refs.rimLight.color.setHex(p.rimColor);
      refs.rimLight.intensity = p.rimIntensity;
      if (refs.floorMat) refs.floorMat.opacity = p.shadowOpacity;
      for (const entry of refs.meshEntries) {
        entry.mat.envMapIntensity = p.envIntensity * entry.envScale;
      }
      refs.applyEnvironment?.(effectivePresetKey);
    }
  }, [highlightedComponent, xray, exploded, animationTrigger, modelScale, modelOffset, autoRotate, effectivePresetKey, callout, stepPins, showAllPins, partLabels, showPartLabels, showEnvironment, animationState, choreography, choreoPlaying, choreoSpeed, choreoReplayKey, choreoSeek, pinSafeInsets]);

  useEffect(() => {
    if (resetSignal > 0 && controlsRef.current && cameraRef.current) {
      cameraRef.current.position.set(2.8, 1.9, 3.2);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [resetSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    setLoadState({ loading: true, error: '', partsCount: 0 });

    const scene = new THREE.Scene();
    scene.background = transparentBackground ? null : new THREE.Color(0xf5f1e8);

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 160);
    camera.position.set(2.8, 1.9, 3.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: transparentBackground,
      powerPreference: 'high-performance'
    });
    if (transparentBackground) {
      renderer.setClearColor(0x000000, 0);
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const initialPreset =
      LIGHTING_PRESETS[stateRef.current.effectivePresetKey] || LIGHTING_PRESETS.studio;

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initialPreset.exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // High-contrast Industrial Warehouse PMREM fallback (dark rafters + bright LED strip bars)
    // upgraded seamlessly by real Poly Haven HDRI (.hdr) and cached per preset for live switching.
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const rgbeLoader = new RGBELoader();
    const fallbackEnvRT = createIndustrialWarehousePMREM(pmremGenerator);
    const hdriCache = new Map();
    const hdriPending = new Set();
    let activeEnvUrl = '';
    scene.environment = fallbackEnvRT.texture;

    // Clean bright daylight studio dome + seamless horizon floor (no stretched HDRI backdrop!)
    // Real HDRI (studio_small_09_1k.hdr) is used strictly for crisp PBR reflections on metals.
    const FLOOR_Y = -0.95;
    const daylightFog = new THREE.FogExp2(0xedeae2, 0.032);
    const bayBgColor = new THREE.Color(0xedeae2);
    const studioBgColor = new THREE.Color(0xf5f1e8);
    let studioDome = null;
    let studioDomeGeo = null;
    let studioDomeMat = null;
    let horizonFloor = null;
    let horizonFloorGeo = null;
    let horizonFloorMat = null;

    if (!transparentBackground) {
      // Soft bright daylight gradient dome (#e8e4da warm stone horizon -> #faf8f3 clean top)
      studioDomeGeo = new THREE.SphereGeometry(75, 32, 24);
      studioDomeMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uHorizon: { value: new THREE.Color(0xedeae2) },
          uTop: { value: new THREE.Color(0xfbfaf6) }
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uHorizon;
          uniform vec3 uTop;
          varying vec3 vDir;
          void main() {
            float t = pow(clamp(vDir.y, 0.0, 1.0), 0.55);
            vec3 col = mix(uHorizon, uTop, t);
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `
      });
      studioDome = new THREE.Mesh(studioDomeGeo, studioDomeMat);
      studioDome.name = 'studio_gradient_dome';
      studioDome.frustumCulled = false;
      studioDome.renderOrder = -10;
      scene.add(studioDome);

      // Seamless infinite-look matte architectural floor for Bay mode (fades softly into daylight fog)
      horizonFloorGeo = new THREE.CircleGeometry(65, 64);
      horizonFloorMat = new THREE.MeshStandardMaterial({
        color: 0xe2ddd2,
        metalness: 0.0,
        roughness: 0.94
      });
      horizonFloor = new THREE.Mesh(horizonFloorGeo, horizonFloorMat);
      horizonFloor.rotation.x = -Math.PI / 2;
      horizonFloor.position.y = FLOOR_Y - 0.004;
      horizonFloor.receiveShadow = true;
      horizonFloor.visible = Boolean(stateRef.current.showEnvironment);
      scene.add(horizonFloor);
    }

    const syncBackdrop = (showBay) => {
      if (transparentBackground) {
        scene.background = null;
        scene.fog = null;
        if (studioDome) studioDome.visible = false;
        if (horizonFloor) horizonFloor.visible = false;
        return;
      }
      if (studioDome) studioDome.visible = true;
      if (showBay) {
        scene.fog = daylightFog;
        scene.background = bayBgColor;
        if (horizonFloor) horizonFloor.visible = true;
      } else {
        scene.fog = null;
        scene.background = studioBgColor;
        if (horizonFloor) horizonFloor.visible = false;
      }
    };
    syncBackdrop(Boolean(stateRef.current.showEnvironment));

    const applyEnvironment = (presetKey) => {
      const targetUrl = HDRI_PATHS[presetKey] || HDRI_PATHS.studio;
      if (targetUrl === activeEnvUrl) {
        syncBackdrop(Boolean(stateRef.current.showEnvironment));
        return;
      }
      activeEnvUrl = targetUrl;
      if (hdriCache.has(targetUrl)) {
        scene.environment = hdriCache.get(targetUrl).texture;
        syncBackdrop(Boolean(stateRef.current.showEnvironment));
        return;
      }
      if (hdriPending.has(targetUrl)) return;
      hdriPending.add(targetUrl);
      rgbeLoader.load(
        targetUrl,
        (hdrData) => {
          hdriPending.delete(targetUrl);
          if (disposed) {
            hdrData.dispose();
            return;
          }
          const nextRT = pmremGenerator.fromEquirectangular(hdrData);
          hdrData.dispose();
          hdriCache.set(targetUrl, nextRT);
          if (activeEnvUrl === targetUrl) {
            scene.environment = nextRT.texture;
          }
        },
        undefined,
        () => {
          hdriPending.delete(targetUrl);
          // Keep high-contrast warehouse PMREM fallback silently when .hdr is unavailable
        }
      );
    };
    applyEnvironment(stateRef.current.effectivePresetKey);

    // Three-point calibrated lighting rig (adapts live in AR & Studio modes)
    const hemiLight = new THREE.HemisphereLight(
      initialPreset.hemiSky,
      initialPreset.hemiGround,
      initialPreset.hemiIntensity
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initialPreset.keyColor, initialPreset.keyIntensity);
    keyLight.position.set(4.5, 6.5, 5.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    const d = 3.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(initialPreset.fillColor, initialPreset.fillIntensity);
    fillLight.position.set(-4.5, 3.0, -3.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(initialPreset.rimColor, initialPreset.rimIntensity);
    rimLight.position.set(-2.0, 2.8, 4.5);
    scene.add(rimLight);

    // Grounding shadow plane enabled in BOTH Studio and transparent AR mode
    const floorGeo = new THREE.CircleGeometry(6, 48);
    const floorMat = new THREE.ShadowMaterial({ opacity: initialPreset.shadowOpacity });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.95;
    floor.receiveShadow = true;
    scene.add(floor);

    let grid = null;
    if (!transparentBackground) {
      grid = new THREE.GridHelper(8, 20, 0xc7c0b0, 0xe2ddd0);
      grid.position.y = -0.952;
      grid.material.transparent = true;
      grid.material.opacity = 0.45;
      grid.visible = !stateRef.current.showEnvironment;
      scene.add(grid);
    }

    const envRig = !transparentBackground ? createIndustrialEnvironment(machineId, -0.95) : null;
    if (envRig) {
      envRig.group.visible = Boolean(stateRef.current.showEnvironment);
      scene.add(envRig.group);
    }

    const machineGroup = new THREE.Group();
    scene.add(machineGroup);

    const explodeNodes = []; // { obj, basePos, offset, componentKey, partName }
    const meshEntries = []; // { mat, mesh, componentKey, isShell, baseOpacity, baseTransparent, baseSide, baseClearcoat, wasXray, envScale, isFluidChannel }
    const spinPivots = []; // { pivot, speed }

    // Single pooled 1-draw-call particle emitter for steam (OVERHEAT), spray (LEAKAGE), and smoke (CONTAMINATION/FAILED)
    const PARTICLE_COUNT = 120;
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
    const particleVelocities = new Float32Array(PARTICLE_COUNT * 3);
    const particleAges = new Float32Array(PARTICLE_COUNT);
    const particleLives = new Float32Array(PARTICLE_COUNT);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particleAges[i] = Math.random();
      particleLives[i] = 0.8 + Math.random() * 1.1;
    }

    const pCanvas = document.createElement('canvas');
    pCanvas.width = 64;
    pCanvas.height = 64;
    const pCtx = pCanvas.getContext('2d');
    const grad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.65)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    pCtx.fillStyle = grad;
    pCtx.fillRect(0, 0, 64, 64);
    const particleTex = new THREE.CanvasTexture(pCanvas);

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      map: particleTex,
      color: 0xfdba74,
      size: 0.22,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      sizeAttenuation: true
    });
    const particleSystem = new THREE.Points(particleGeo, particleMat);
    particleSystem.visible = false;
    particleSystem.frustumCulled = false;
    scene.add(particleSystem);
    const particleOrigin = new THREE.Vector3();

    // Lazy recycled pool of 12 procedural XR tool props & directional guide arrows
    const propPool = new Map();
    const arrowPool = new Map();
    const propsGroup = new THREE.Group();
    scene.add(propsGroup);
    const machineBox = new THREE.Box3();
    const liveMachineBox = new THREE.Box3();
    const propCtx = { machineBox: liveMachineBox, showEnvironment: false };
    const _mCenter = new THREE.Vector3();
    const _bCenter = new THREE.Vector3();
    const _bSize = new THREE.Vector3();
    const _bDelta = new THREE.Vector3();
    const _calloutWorld = new THREE.Vector3();
    let lastChoreoRef = null;
    let lastReplayKey = 0;
    let lastSeekSeq = -1;
    let choreoT = 0;
    let choreoFinished = false;
    let lastReportedBeat = -1;
    let lastReportedFinished = false;
    let lastReportTime = 0;

    /**
     * Shared CAD-node world-space anchor resolver.
     * Matches normalized raw GLB mesh names (substring) first, falling back to `meshesByKey`.
     * Returns { center, size, box, normal, surfacePoint } or null when unmatched.
     */
    const normalizeAnchorName = (s = '') =>
      s.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

    const resolveNodeAnchor = (rootGroup, matchOrKey, keyMap, refMachineBox) => {
      if (!rootGroup || !matchOrKey) return null;
      const needle = normalizeAnchorName(String(matchOrKey));
      const box = new THREE.Box3();
      const tmp = new THREE.Box3();

      // 1. Substring match against raw CAD mesh names
      rootGroup.traverse((obj) => {
        if (!obj.isMesh || !obj.visible) return;
        const candidate = normalizeAnchorName(obj.userData?.partName || obj.name || obj.parent?.name || '');
        if (candidate && candidate.includes(needle)) {
          tmp.setFromObject(obj);
          if (!tmp.isEmpty()) box.union(tmp);
        }
      });

      // 2. Fallback to grouped componentKey mesh map
      if (box.isEmpty() && keyMap && keyMap.has(matchOrKey)) {
        const list = keyMap.get(matchOrKey);
        for (const m of list) {
          if (!m.visible) continue;
          tmp.setFromObject(m);
          if (!tmp.isEmpty()) box.union(tmp);
        }
      }

      if (box.isEmpty()) return null;

      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const normal = new THREE.Vector3(0, 0, 1);

      if (refMachineBox && !refMachineBox.isEmpty()) {
        refMachineBox.getCenter(_mCenter);
        _bCenter.copy(center);
        _bDelta.subVectors(_bCenter, _mCenter);
        const ax = Math.abs(_bDelta.x);
        const ay = Math.abs(_bDelta.y);
        const az = Math.abs(_bDelta.z);
        if (ax + ay + az > 1e-4) {
          if (ax >= ay && ax >= az) normal.set(_bDelta.x >= 0 ? 1 : -1, 0, 0);
          else if (ay >= ax && ay >= az) normal.set(0, _bDelta.y >= 0 ? 1 : -1, 0);
          else normal.set(0, 0, _bDelta.z >= 0 ? 1 : -1);
        }
      }

      const halfExtent =
        Math.abs(normal.x) * (size.x * 0.5) +
        Math.abs(normal.y) * (size.y * 0.5) +
        Math.abs(normal.z) * (size.z * 0.5);
      const surfacePoint = center.clone().addScaledVector(normal, halfExtent);

      return { center, size, box, normal, surfacePoint };
    };

    const getFallbackAnchor = () => ({
      center: new THREE.Vector3(0, 0.25, 0.95),
      surfacePoint: new THREE.Vector3(0, 0.25, 0.95),
      normal: new THREE.Vector3(0, 0, 1),
      size: _bSize.set(0.3, 0.3, 0.3).clone(),
      box: new THREE.Box3(new THREE.Vector3(-0.15, 0.1, 0.8), new THREE.Vector3(0.15, 0.4, 1.1))
    });

    lightRefs.current = {
      renderer,
      hemiLight,
      keyLight,
      fillLight,
      rimLight,
      floorMat,
      meshEntries,
      applyEnvironment
    };

    const cfg = getMachine3DConfig(machineId, modelUrl);
    const modelPath = modelUrl || cfg.modelUrl;
    const loader = new GLTFLoader();

    loader.load(
      modelPath,
      (gltf) => {
        if (disposed) return;

        const root = gltf.scene;
        root.updateMatrixWorld(true);

        // Compute normalized scale & centering in raw assembly space
        const fullBox = new THREE.Box3().setFromObject(root);
        const fullSize = fullBox.getSize(new THREE.Vector3());
        const fullCenter = fullBox.getCenter(new THREE.Vector3());
        const maxDim = Math.max(fullSize.x, fullSize.y, fullSize.z) || 1;
        const normScale = 2.5 / maxDim;

        // Collect all meshes once before reparenting into pivots
        const collectedMeshes = [];
        root.traverse((child) => {
          if (child.isMesh) {
            collectedMeshes.push(child);
          }
        });

        const assemblyGroup = new THREE.Group();
        assemblyGroup.scale.setScalar(normScale);
        assemblyGroup.position.set(
          -fullCenter.x * normScale,
          -fullCenter.y * normScale,
          -fullCenter.z * normScale
        );
        machineGroup.add(assemblyGroup);

        // Prepare coaxial spin pivots so baked-offset meshes spin around their true shaft centerline
        const spinBuckets = new Map();
        const nonSpinMeshes = [];

        // Three.js GLTFLoader runs PropertyBinding.sanitizeNodeName(), turning spaces into '_'.
        // Normalize back to spaces so mapPart / isOuterShell / getSpinGroup / isAnchorMesh match 100%.
        const normalizeName = (s = '') => s.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();

        for (const mesh of collectedMeshes) {
          const rawName = normalizeName(mesh.name || mesh.parent?.name || '');
          const lowerRaw = rawName.toLowerCase();

          // Fix Engine-X CAD orientation bug on MACHINE-002 Discharge flange:
          // Raw GLB exports it as a thin vertical ring (sz=[136,136,12] facing Z) on top of the volute.
          // Rotate flat horizontally (+Y normal) at the volute discharge neck so the vertical pipe bolts flush.
          if (machineId === 'MACHINE-002' && lowerRaw === 'discharge flange' && mesh.geometry) {
            const fixedGeo = mesh.geometry.clone();
            fixedGeo.computeBoundingBox();
            const gCenter = fixedGeo.boundingBox.getCenter(new THREE.Vector3());
            fixedGeo.translate(-gCenter.x, -gCenter.y, -gCenter.z);
            fixedGeo.rotateX(Math.PI / 2);
            fixedGeo.translate(gCenter.x, gCenter.y + 30, gCenter.z); // sit flat above volute rim (y=316.4 mm)
            mesh.geometry = fixedGeo;
          }

          const spinInfo = cfg.getSpinGroup(lowerRaw);
          if (spinInfo) {
            if (!spinBuckets.has(spinInfo.group)) {
              spinBuckets.set(spinInfo.group, { speed: spinInfo.speed, meshes: [] });
            }
            spinBuckets.get(spinInfo.group).meshes.push({ mesh, rawName });
          } else {
            nonSpinMeshes.push({ mesh, rawName });
          }
        }

        const setupMeshVisuals = (mesh, rawName) => {
          const lower = rawName.toLowerCase();
          const compKey = cfg.mapPart(lower);
          const isShell = cfg.isOuterShell(lower);
          const isAnchor = isAnchorMesh(rawName);

          mesh.userData = { componentKey: compKey, partName: rawName, isShell, isAnchor };
          mesh.castShadow = true;
          mesh.receiveShadow = true;

          const baseMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          const activePreset =
            LIGHTING_PRESETS[stateRef.current.effectivePresetKey] || LIGHTING_PRESETS.studio;
          const hasRealEmbeddedTextures = Boolean(
            baseMat &&
              (baseMat.map ||
                baseMat.normalMap ||
                baseMat.roughnessMap ||
                baseMat.metalnessMap ||
                baseMat.aoMap)
          );
          const mat = hasRealEmbeddedTextures
            ? baseMat.clone()
            : buildRealisticMaterial(rawName, baseMat, activePreset.envIntensity);

          // Apply max anisotropic filtering on every loaded PBR texture for crisp grazing angles
          const maxAniso = renderer.capabilities.getMaxAnisotropy();
          for (const texProp of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
            const tex = mat[texProp];
            if (tex && tex.isTexture) {
              tex.anisotropy = maxAniso;
              tex.needsUpdate = true;
            }
          }

          // Calibrate envMapIntensity per material type (bare metal 1.2–1.5, matte cast/rubber 0.5–0.72)
          const envScale = getMaterialEnvScale(mat, rawName);
          mat.envMapIntensity = activePreset.envIntensity * envScale;

          const baseOpacity = mat.opacity ?? 1;
          const baseTransparent = Boolean(mat.transparent);
          const baseSide = mat.side;
          const baseClearcoat = 'clearcoat' in mat ? mat.clearcoat : 0;
          const isFluidChannel = lower.includes('water channel') || lower.includes('oil');
          mesh.material = mat;

          meshEntries.push({
            mat,
            mesh,
            componentKey: compKey,
            isShell,
            baseOpacity,
            baseTransparent,
            baseSide,
            baseClearcoat,
            isFluidChannel,
            wasXray: false,
            envScale
          });

          // Hide Engine-X studio stand in camera AR mode so only the machine floats on camera
          if (transparentBackground && rawName.toLowerCase().includes('display stand')) {
            mesh.visible = false;
          }

          return { compKey, isShell, isAnchor };
        };

        // Add non-spinning meshes directly to assemblyGroup with semantic explode offsets
        for (const { mesh, rawName } of nonSpinMeshes) {
          const { compKey, isAnchor } = setupMeshVisuals(mesh, rawName);
          const worldPos = new THREE.Vector3();
          const worldQuat = new THREE.Quaternion();
          const worldScale = new THREE.Vector3();
          mesh.getWorldPosition(worldPos);
          mesh.getWorldQuaternion(worldQuat);
          mesh.getWorldScale(worldScale);

          assemblyGroup.add(mesh);
          mesh.position.copy(worldPos);
          mesh.quaternion.copy(worldQuat);
          mesh.scale.copy(worldScale);

          if (!isAnchor && compKey) {
            const vecArr = cfg.explodeVectors[compKey] || [0, 0.25, 0];
            const dirVec = new THREE.Vector3(vecArr[0], vecArr[1], vecArr[2]);

            // Clean axial fan-out for multi-part groups (housings, shields, covers, heat-exchanger plate pack)
            const lower = rawName.toLowerCase();
            if (lower.includes('upper housing')) dirVec.set(0, 1.25, 0);
            else if (lower.includes('lower housing')) dirVec.set(0, -0.05, 0);
            else if (lower.includes('inspection cover')) dirVec.set(0, 1.62, 0);
            else if (lower.includes('nde end shield') || lower.includes('fan cover')) dirVec.set(-1.18, 0, 0);
            else if (lower.includes('de end shield')) dirVec.set(1.22, 0, 0);
            else if (lower.includes('terminal box lid')) dirVec.set(0, 1.88, 0);
            else if (lower.includes('heat transfer plate') || lower.includes('water channel')) {
              const relX = (worldPos.x - fullCenter.x) * normScale;
              dirVec.set(relX * 1.65, 0, 0);
            } else if (lower.includes('end shield bolt') || lower.includes('casing joint bolt') || lower.includes('cover bolt') || lower.includes('housing bolt')) {
              const rel = worldPos.clone().sub(fullCenter).multiplyScalar(normScale);
              dirVec.add(rel.multiplyScalar(0.65));
            } else if (compKey === 'Bearings' || compKey === 'TaperedBearings' || compKey === 'CarrierBearings') {
              const rel = worldPos.clone().sub(fullCenter).multiplyScalar(normScale);
              if (cfg.spinAxis === 'z') dirVec.set(0, 0.08, rel.z >= 0 ? 0.92 : -0.92);
              else dirVec.set(rel.x >= 0 ? 0.88 : -0.88, 0.12, 0);
            }

            explodeNodes.push({
              obj: mesh,
              basePos: mesh.position.clone(),
              offset: dirVec.multiplyScalar(1 / normScale),
              componentKey: compKey,
              partName: lower
            });
          }
        }

        // Build concentric pivot groups for coaxial rotating parts
        for (const [groupKey, bucket] of spinBuckets.entries()) {
          const groupBox = new THREE.Box3();
          let shaftMesh = null;
          for (const { mesh, rawName } of bucket.meshes) {
            groupBox.expandByObject(mesh);
            if (!shaftMesh && rawName.toLowerCase().includes('shaft')) {
              shaftMesh = mesh;
            }
          }
          const pivotCenter = groupBox.getCenter(new THREE.Vector3());

          // Lock radial pivot coords to the coaxial shaft centerline so asymmetric parts
          // (e.g. MACHINE-007 3-planet carrier plate) spin with 0.0 mm wobble!
          if (shaftMesh) {
            const shaftBox = new THREE.Box3().setFromObject(shaftMesh);
            if (!shaftBox.isEmpty()) {
              const sCenter = shaftBox.getCenter(new THREE.Vector3());
              if (cfg.spinAxis === 'z') {
                pivotCenter.x = sCenter.x;
                pivotCenter.y = sCenter.y;
              } else {
                pivotCenter.y = sCenter.y;
                pivotCenter.z = sCenter.z;
              }
            }
          }

          const pivot = new THREE.Group();
          pivot.name = `pivot_${groupKey}`;
          pivot.position.copy(pivotCenter);
          assemblyGroup.add(pivot);

          let firstCompKey = '';
          for (const { mesh, rawName } of bucket.meshes) {
            const { compKey } = setupMeshVisuals(mesh, rawName);
            if (!firstCompKey) firstCompKey = compKey;

            const worldPos = new THREE.Vector3();
            const worldQuat = new THREE.Quaternion();
            const worldScale = new THREE.Vector3();
            mesh.getWorldPosition(worldPos);
            mesh.getWorldQuaternion(worldQuat);
            mesh.getWorldScale(worldScale);

            pivot.add(mesh);
            mesh.position.copy(worldPos.sub(pivotCenter));
            mesh.quaternion.copy(worldQuat);
            mesh.scale.copy(worldScale);

            // Individual explode offset relative to pivot when separating shaft/rotor/fan/impeller
            const subVec = cfg.explodeVectors[compKey];
            if (subVec) {
              explodeNodes.push({
                obj: mesh,
                basePos: mesh.position.clone(),
                offset: new THREE.Vector3(subVec[0], subVec[1], subVec[2]).multiplyScalar(1 / normScale),
                componentKey: compKey,
                partName: rawName.toLowerCase()
              });
            }
          }

          spinPivots.push({ pivot, speed: bucket.speed });
        }

        // Frame model cleanly above grounding shadow plane (in both Studio & AR)
        const framedBox = new THREE.Box3().setFromObject(assemblyGroup);
        const minY = framedBox.min.y;
        assemblyGroup.position.y += -0.94 - minY;
        assemblyGroup.updateMatrixWorld(true);
        machineBox.setFromObject(assemblyGroup);
        syncMeshKeyMap();

        // Phase 2: attach pipes, armored power cable, flange collars & coupled gear to real CAD nodes
        if (envRig) {
          envRig.attachToAssembly(assemblyGroup, machineBox, resolveNodeAnchor);
        }

        // Ideal camera framing per machine
        const [cx, cy, cz] = cfg.cameraOffset || [2.6, 1.65, 2.9];
        const camOffset = new THREE.Vector3(cx, cy, cz);
        camera.position.copy(camOffset);

        setLoadState({ loading: false, error: '', partsCount: collectedMeshes.length });
      },
      undefined,
      (err) => {
        if (disposed) return;
        console.error(`Failed to load ${modelPath}:`, err);
        setLoadState({
          loading: false,
          error: `3D model not found yet (${modelPath}). Run scripts/download-models.ps1 to download expanded Engine-X GLB assets.`,
          partsCount: 0
        });
      }
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.minDistance = 1.1;
    controls.maxDistance = 9.0;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.autoRotate = stateRef.current.autoRotate;
    controls.autoRotateSpeed = 1.6;
    controlsRef.current = controls;
    cameraRef.current = camera;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      camGoal = null; // Immediately yield camera framing to the user
    };

    const handlePointerUp = (e) => {
      // Ignore orbit drags; only trigger part selection on crisp click/tap
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 36) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster
        .intersectObjects(machineGroup.children, true)
        .filter((h) => h.object.visible && h.object.userData?.componentKey && !h.object.userData?.isAnchor);

      // In X-Ray mode, click straight through ghosted outer casings to select internal parts
      const isXrayActive = Boolean(stateRef.current.xray);
      const hit = isXrayActive
        ? hits.find((h) => !h.object.userData.isShell) || hits[0]
        : hits[0];
      if (hit && onSelectRef.current) {
        onSelectRef.current(hit.object.userData.componentKey);
      }
    };

    let hoverTimer = 0;
    const handlePointerMove = (e) => {
      if (!hoverBadgeRef.current || !meshMapReady) return;
      const now = performance.now();
      if (now - hoverTimer < 45) return; // throttle raycast ~22 Hz for zero frame drop
      hoverTimer = now;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster
        .intersectObjects(machineGroup.children, true)
        .filter((h) => h.object.visible && h.object.userData?.partName && !h.object.userData?.isAnchor);
      const isXrayActive = Boolean(stateRef.current.xray);
      const hit = isXrayActive ? hits.find((h) => !h.object.userData.isShell) || hits[0] : hits[0];
      if (hit) {
        const pn = hit.object.userData.partName;
        const ck = hit.object.userData.componentKey || '';
        hoverBadgeRef.current.textContent = ck ? `${pn} · ${ck}` : pn;
        hoverBadgeRef.current.style.opacity = '1';
      } else {
        hoverBadgeRef.current.style.opacity = '0';
      }
    };

    const handlePointerLeave = () => {
      if (hoverBadgeRef.current) hoverBadgeRef.current.style.opacity = '0';
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    const clock = new THREE.Clock();
    const targetScale = new THREE.Vector3(1, 1, 1);
    const targetPos = new THREE.Vector3(0, 0, 0);
    const targetExplodePos = new THREE.Vector3();
    const compBoxMap = new Map();
    const projVec = new THREE.Vector3();
    const tempBox = new THREE.Box3();
    const tempCenter = new THREE.Vector3();
    const meshesByKey = new Map();
    let meshMapReady = false;
    let explodeFactor = 0;
    let prevDesiredExplode = -1;
    let camGoal = null; // { pos: THREE.Vector3, target: THREE.Vector3 }
    let lastAutoFocusKey = '';
    let elapsed = 0;

    // Collect live mesh lookup per componentKey once after GLB finishes loading
    const syncMeshKeyMap = () => {
      if (meshMapReady || meshEntries.length === 0) return;
      meshesByKey.clear();
      machineGroup.traverse((obj) => {
        if (obj.isMesh && obj.userData?.componentKey) {
          const k = obj.userData.componentKey;
          if (!meshesByKey.has(k)) meshesByKey.set(k, []);
          meshesByKey.get(k).push(obj);
        }
      });
      meshMapReady = meshesByKey.size > 0;
    };

    const getComponentScreenPos = (compKey, w, h) => {
      const list = meshesByKey.get(compKey);
      if (!list || list.length === 0) return null;
      let box = compBoxMap.get(compKey);
      if (!box) {
        box = new THREE.Box3();
        compBoxMap.set(compKey, box);
      }
      box.makeEmpty();
      for (const m of list) {
        if (!m.visible) continue;
        tempBox.setFromObject(m);
        if (!tempBox.isEmpty()) box.union(tempBox);
      }
      if (box.isEmpty()) return null;
      box.getCenter(tempCenter);
      projVec.copy(tempCenter).project(camera);
      if (projVec.z > 1 || projVec.z < -1) return null;
      const x = (projVec.x * 0.5 + 0.5) * w;
      const y = (-projVec.y * 0.5 + 0.5) * h;
      return { x, y };
    };

    renderer.setAnimationLoop(() => {
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;
      const t = elapsed;
      const {
        highlightedComponent: hl,
        xray: isXray,
        exploded: isExploded,
        animationTrigger: anim,
        modelScale: mScale,
        modelOffset: mOffset,
        callout: activeCallout,
        stepPins: activePins,
        showAllPins: renderAllPins,
        partLabels: activeLabels,
        showPartLabels: renderPartLabels,
        showEnvironment: renderEnv,
        animationState: animState,
        choreography: activeChoreo,
        choreoPlaying: isChoreoPlaying,
        choreoSpeed: cSpeed,
        choreoReplayKey: cReplayKey,
        choreoSeek: cSeek,
        pinSafeInsets: activeSafeInsets
      } = stateRef.current;

      // Ensure mesh lookup map is ready as soon as the GLB finishes loading
      if (meshEntries.length > 0 && !meshMapReady) {
        syncMeshKeyMap();
      }

      // Step Choreography Timeline Clock (waits for GLB load, plays deliberately once, holds final pose)
      if (activeChoreo !== lastChoreoRef || cReplayKey !== lastReplayKey) {
        lastChoreoRef = activeChoreo;
        lastReplayKey = cReplayKey;
        choreoT = 0;
        choreoFinished = false;
        lastReportedBeat = -1;
        lastReportedFinished = false;
        lastReportTime = 0;
      }
      if (cSeek && cSeek.seq !== lastSeekSeq) {
        lastSeekSeq = cSeek.seq;
        choreoT = Math.max(0, Math.min(1, cSeek.t));
        choreoFinished = choreoT >= 1;
        lastReportedBeat = -1;
        lastReportedFinished = false;
      }

      if (activeChoreo && isChoreoPlaying && !choreoFinished && meshMapReady) {
        const beatCount = activeChoreo.beats?.length || 1;
        const dur = Math.max(Number(activeChoreo.durationSec) || 6, beatCount * 2.6);
        choreoT = Math.min(1, choreoT + (dt * (cSpeed || 1)) / dur);
        if (choreoT >= 1) choreoFinished = true;
      }

      const activeBeatInfo = activeChoreo ? getActiveBeat(activeChoreo, choreoT) : null;
      const activeBeat = activeBeatInfo?.beat || null;
      const localBeatT = activeBeatInfo?.localT ?? 0;

      // Notify UI on beat transitions, completion (once), or every ~120ms for smooth scrub bar
      if (activeChoreo && onChoreoBeatRef.current && activeBeatInfo) {
        const finishedEdge = choreoFinished && !lastReportedFinished;
        if (activeBeatInfo.index !== lastReportedBeat || finishedEdge || (!choreoFinished && t - lastReportTime > 0.12)) {
          lastReportedBeat = activeBeatInfo.index;
          lastReportedFinished = choreoFinished;
          lastReportTime = t;
          onChoreoBeatRef.current({
            index: activeBeatInfo.index,
            total: activeBeatInfo.total,
            caption: activeBeat.caption || '',
            progress: choreoT,
            finished: choreoFinished
          });
        }
      }

      // Hide all pooled props & arrows first, then reveal only the current beat's prop/arrow
      propPool.forEach((p) => { p.group.visible = false; });
      arrowPool.forEach((a) => { a.group.visible = false; });

      if (activeBeat?.prop?.type && meshMapReady) {
        let pObj = propPool.get(activeBeat.prop.type);
        if (!pObj) {
          pObj = createXRProp(activeBeat.prop.type);
          if (pObj) {
            pObj.group.scale.setScalar(1.22);
            propPool.set(activeBeat.prop.type, pObj);
            propsGroup.add(pObj.group);
          }
        }
        if (pObj) {
          liveMachineBox.setFromObject(machineGroup);
          propCtx.machineBox = liveMachineBox;
          propCtx.showEnvironment = Boolean(renderEnv && !transparentBackground);
          const propAnchor =
            (activeBeat.prop.nodeMatch &&
              resolveNodeAnchor(machineGroup, activeBeat.prop.nodeMatch, meshesByKey, liveMachineBox)) ||
            resolveNodeAnchor(machineGroup, activeBeat.prop.target || hl, meshesByKey, liveMachineBox) ||
            getFallbackAnchor();
          pObj.group.visible = true;
          pObj.update(localBeatT, activeBeat.prop, propAnchor, propCtx);
        }
      }

      if (activeBeat?.arrow?.kind && meshMapReady) {
        let aObj = arrowPool.get(activeBeat.arrow.kind);
        if (!aObj) {
          aObj = createGuideArrow3D(activeBeat.arrow.kind);
          aObj.group.scale.setScalar(1.2);
          arrowPool.set(activeBeat.arrow.kind, aObj);
          propsGroup.add(aObj.group);
        }
        liveMachineBox.setFromObject(machineGroup);
        const arrowAnchor =
          (activeBeat.arrow.nodeMatch &&
            resolveNodeAnchor(machineGroup, activeBeat.arrow.nodeMatch, meshesByKey, liveMachineBox)) ||
          resolveNodeAnchor(machineGroup, activeBeat.arrow.target || hl, meshesByKey, liveMachineBox) ||
          getFallbackAnchor();
        aObj.group.visible = true;
        aObj.update(localBeatT, activeBeat.arrow, arrowAnchor, propCtx);
      }

      const effectiveXray = Boolean(isXray || activeBeat?.xray);
      const effectiveExplode = Boolean(isExploded || activeBeat?.explode);
      const choreoRunTest = Boolean(activeBeat?.runTest);

      // Gentle one-shot auto-focus / subtle zoom onto the active beat's target component
      // (yields immediately if the user orbits/drags; never fights the user!)
      if (activeChoreo && activeBeat && meshMapReady && !transparentBackground) {
        const focusQuery =
          activeBeat.prop?.nodeMatch ||
          activeBeat.prop?.target ||
          activeBeat.arrow?.nodeMatch ||
          activeBeat.arrow?.target ||
          hl ||
          '';
        const focusKey = `${lastChoreoRef === activeChoreo ? activeBeatInfo?.index : -1}:${lastReplayKey}:${focusQuery}`;
        if (focusQuery && focusKey !== lastAutoFocusKey && !effectiveExplode) {
          lastAutoFocusKey = focusKey;
          liveMachineBox.setFromObject(machineGroup);
          const fAnchor = resolveNodeAnchor(machineGroup, focusQuery, meshesByKey, liveMachineBox);
          if (fAnchor) {
            const viewDir = camera.position.clone().sub(controls.target);
            if (viewDir.lengthSq() < 0.01) viewDir.set(1, 0.55, 1);
            viewDir.normalize();
            const span = Math.max(fAnchor.size.x, fAnchor.size.y, fAnchor.size.z, 0.55);
            const focusDist = THREE.MathUtils.clamp(span * 2.6 + 1.45, 2.0, 3.6);
            camGoal = {
              target: fAnchor.center.clone(),
              pos: fAnchor.center.clone().addScaledVector(viewDir, focusDist)
            };
          }
        }
      }

      const curNormScale = machineGroup.children[0]?.scale?.x || 1;
      const mode = choreoRunTest ? 'RUNNING' : (animState?.mode || 'RUNNING');
      const vibAmp = animState?.vibrationAmp || 0;
      const vibPart = animState?.vibrationPart || '';
      const thermalHeat = animState?.thermalHeat || 0;
      const thermalPart = animState?.thermalPart || '';
      const arcPart = animState?.arcPart || '';
      const strokeSpeed = animState?.strokeSpeed ?? 1;
      const flowSpeed = animState?.flowSpeed ?? 1;
      const rpmFactor = animState?.rpmFactor ?? 1;
      const stutter = Boolean(animState?.stutter);
      const particleMode = animState?.particleMode || 'none';

      targetScale.set(mScale, mScale, mScale);
      targetPos.set(mOffset?.x || 0, mOffset?.y || 0, 0);
      machineGroup.scale.lerp(targetScale, 0.16);
      machineGroup.position.lerp(targetPos, 0.16);

      // Smooth explode transition + one-shot 3/4 wide camera pull-back so all layers separate cleanly
      const desiredExplode = effectiveExplode || anim === 'EXPLODE_INTERNAL_CORE' ? 1 : 0;

      // Toggle connected open industrial bay vs bright studio dome & drive live wire/pipe pulses
      syncBackdrop(Boolean(renderEnv));
      if (grid) {
        grid.visible = !renderEnv;
      }
      if (envRig) {
        const showBay = Boolean(renderEnv && !transparentBackground);
        envRig.group.visible = showBay;
        if (showBay) {
          const isLotoLocked =
            (activeBeat?.prop?.type === 'BreakerUnit' && activeBeat?.prop?.action === 'FLIP_OFF') ||
            (activeBeat?.prop?.type === 'LotoPadlock' && activeBeat?.prop?.action === 'CLAMP');
          const isPowered = mode !== 'FAILED' && mode !== 'START_FAILURE' && !isLotoLocked;
          envRig.update(t, dt, {
            isPowered,
            flowSpeed,
            exploded: desiredExplode === 1
          });
        }
      }
      if (desiredExplode !== prevDesiredExplode) {
        const [cx, cy, cz] = cfg.cameraOffset || [2.6, 1.65, 2.9];
        if (desiredExplode === 1) {
          // 3/4 elevated wide view aligned off the shaft axis so coaxial layers never hide behind each other
          const wide = cfg.spinAxis === 'z'
            ? new THREE.Vector3(3.6, 2.35, 3.8)
            : new THREE.Vector3(2.9, 2.35, 4.4);
          camGoal = { pos: wide, target: new THREE.Vector3(0, 0.28, 0) };
        } else if (prevDesiredExplode !== -1) {
          camGoal = { pos: new THREE.Vector3(cx, cy, cz), target: new THREE.Vector3(0, 0, 0) };
        }
        prevDesiredExplode = desiredExplode;
      }

      if (camGoal) {
        camera.position.lerp(camGoal.pos, 0.08);
        controls.target.lerp(camGoal.target, 0.08);
        if (camera.position.distanceTo(camGoal.pos) < 0.06) {
          camGoal = null;
        }
      }

      explodeFactor = THREE.MathUtils.lerp(explodeFactor, desiredExplode, 0.12);
      const pistonStroke =
        machineId === 'MACHINE-006' && explodeFactor < 0.08 && strokeSpeed > 0
          ? Math.sin(t * 1.45 * strokeSpeed) * 0.16 / curNormScale
          : 0;
      const valveStroke =
        machineId === 'MACHINE-008' && explodeFactor < 0.08 && strokeSpeed > 0
          ? (Math.sin(t * 1.15 * strokeSpeed) * 0.5 + 0.5) * 0.18 / curNormScale
          : 0;

      for (const node of explodeNodes) {
        targetExplodePos.copy(node.basePos).addScaledVector(node.offset, explodeFactor);

        // Non-rotary linear actuators (Hydraulic piston stroke / Gate valve rising stem & wedge)
        if (pistonStroke !== 0 && (node.componentKey === 'PistonRod' || node.componentKey === 'PistonAssembly')) {
          targetExplodePos.x += pistonStroke;
        }
        if (valveStroke !== 0 && (node.componentKey === 'ValveStem' || node.componentKey === 'WedgeGate')) {
          targetExplodePos.y += valveStroke;
        }

        // Per-step choreographed GLB sub-mesh movements (unscrew bolts, lift lids/covers, slide fans/flanges)
        if (activeBeat?.meshMoves?.length && node.partName) {
          for (const mv of activeBeat.meshMoves) {
            if (mv.match && node.partName.includes(mv.match)) {
              const easeM = localBeatT < 0.5 ? 2 * localBeatT * localBeatT : 1 - Math.pow(-2 * localBeatT + 2, 2) / 2;
              const off = mv.offset || [0, 0, 0];
              targetExplodePos.x += (off[0] * easeM) / curNormScale;
              targetExplodePos.y += (off[1] * easeM) / curNormScale;
              targetExplodePos.z += (off[2] * easeM) / curNormScale;
              // Do not spin raw CAD meshes around world origin (causes bolts to orbit the machine);
              // TorqueWrench supplies the rotational visual directly on the bolt head.
            }
          }
        }

        // Per-part vibration / fault jitter (layered cleanly without mutating basePos)
        if (vibAmp > 0 && (!vibPart || node.componentKey === vibPart || mode === 'FAILED')) {
          const jScale = vibAmp / curNormScale;
          targetExplodePos.x += Math.sin(t * 58 + targetExplodePos.y * 7) * jScale;
          targetExplodePos.y += Math.cos(t * 64 + targetExplodePos.x * 7) * jScale * 0.7;
          targetExplodePos.z += Math.sin(t * 52) * jScale * 0.5;
        }

        node.obj.position.copy(targetExplodePos);
      }

      // Spin coaxial rotating parts scaled by live RPM / fault mode (supports stutter, stall & coast-down)
      const spinAxisKey = cfg.spinAxis === 'z' ? 'z' : 'x';
      const allowSpin = explodeFactor < 0.08 && (choreoRunTest || !anim || anim === 'RUN_NOMINAL_TEST' || animState);
      if (allowSpin && (rpmFactor > 0.01 || stutter)) {
        let effectiveSpeed = rpmFactor;
        if (mode === 'START_FAILURE' && stutter) {
          // Micro-jerk stall attempt
          effectiveSpeed = Math.sin(t * 12) > 0.85 ? 0.55 : -0.15;
        } else if (stutter) {
          // Strained torque pulsing on overload / electrical fault
          effectiveSpeed *= 0.55 + Math.max(0, Math.sin(t * 7.5)) * 0.65;
        }
        for (const item of spinPivots) {
          item.pivot.rotation[spinAxisKey] += dt * 2.4 * item.speed * effectiveSpeed;
        }
      } else if (desiredExplode === 1) {
        for (const item of spinPivots) {
          item.pivot.rotation[spinAxisKey] = THREE.MathUtils.lerp(
            item.pivot.rotation[spinAxisKey] % (Math.PI * 2),
            0,
            0.12
          );
        }
      }

      // Highlight & X-Ray material states (triggers needsUpdate only on state transitions)
      // Uses FrontSide + opacity 0.09 + castShadow=false so multi-fin casings never alpha-stack solid
      for (const entry of meshEntries) {
        const { mat, mesh, componentKey, isShell, baseOpacity, baseTransparent, baseSide, baseClearcoat } = entry;
        const isHighlighted = Boolean(hl && componentKey === hl);
        const shouldXray = Boolean(effectiveXray && isShell && !isHighlighted);

        if (shouldXray) {
          if (!entry.wasXray) {
            mat.transparent = true;
            mat.opacity = 0.09;
            mat.depthWrite = false;
            mat.side = THREE.FrontSide;
            if ('clearcoat' in mat) mat.clearcoat = 0;
            if (mesh) mesh.castShadow = false;
            mat.needsUpdate = true;
            entry.wasXray = true;
          }
        } else {
          if (entry.wasXray) {
            mat.transparent = baseTransparent || baseOpacity < 1;
            mat.opacity = baseOpacity;
            mat.depthWrite = !mat.transparent;
            mat.side = baseSide;
            if ('clearcoat' in mat) mat.clearcoat = baseClearcoat;
            if (mesh) mesh.castShadow = true;
            mat.needsUpdate = true;
            entry.wasXray = false;
          }
        }

        if (isHighlighted && mat.emissive) {
          mat.emissive.setHex(0xef4444);
          mat.emissiveIntensity = 0.45 + Math.sin(t * 6) * 0.2;
        } else if (shouldXray && mat.emissive) {
          mat.emissive.setHex(0x38bdf8);
          mat.emissiveIntensity = 0.28;
        } else if (arcPart && componentKey === arcPart && mat.emissive) {
          // Crisp intermittent electrical arc-flash burst
          const flash = Math.sin(t * 37) * Math.sin(t * 11) > 0.72;
          mat.emissive.setHex(flash ? 0xe0f2fe : 0xfacc15);
          mat.emissiveIntensity = flash ? 1.85 : 0.25 + Math.sin(t * 9) * 0.12;
        } else if (mode === 'FAILED' && mat.emissive && (!thermalPart || componentKey === thermalPart)) {
          // Heavy crimson fault strobe
          mat.emissive.setHex(0xdc2626);
          mat.emissiveIntensity = 0.45 + (Math.sin(t * 7.5) * 0.5 + 0.5) * 0.55;
        } else if (thermalHeat > 0 && thermalPart && componentKey === thermalPart && mat.emissive) {
          // Thermal heat-map pulse (amber -> crimson based on severity)
          mat.emissive.setHex(thermalHeat > 0.75 ? 0xea580c : 0xf59e0b);
          mat.emissiveIntensity = thermalHeat * (0.48 + Math.sin(t * 4.2) * 0.2);
        } else if (entry.isFluidChannel && flowSpeed > 0 && mat.emissive) {
          // Animated translucent fluid flow shimmer (PHE water channels / oil sight glass)
          mat.emissive.copy(mat.color);
          mat.emissiveIntensity = 0.16 + (Math.sin(t * 3.8 * flowSpeed) * 0.5 + 0.5) * 0.26;
        } else if (mat.emissive) {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }

      // Pooled 1-draw-call particle emitter (steam / leak spray / dark smoke)
      if (particleMode !== 'none' && animState?.particlePart) {
        syncMeshKeyMap();
        const pList = meshesByKey.get(animState.particlePart);
        if (pList && pList.length > 0) {
          tempBox.makeEmpty();
          for (const pm of pList) {
            if (!pm.visible) continue;
            const mb = new THREE.Box3().setFromObject(pm);
            if (!mb.isEmpty()) tempBox.union(mb);
          }
          if (!tempBox.isEmpty()) {
            tempBox.getCenter(particleOrigin);
            particleSystem.visible = true;
            particleMat.color.setHex(animState.particleColor || 0xfdba74);
            particleMat.size = particleMode === 'leak' ? 0.10 : particleMode === 'smoke' ? 0.34 : 0.26;
            particleMat.opacity = particleMode === 'leak' ? 0.85 : particleMode === 'smoke' ? 0.52 : 0.45;

            for (let i = 0; i < PARTICLE_COUNT; i++) {
              particleAges[i] += dt;
              const idx = i * 3;
              if (particleAges[i] >= particleLives[i]) {
                particleAges[i] = 0;
                particleLives[i] = particleMode === 'leak' ? 0.45 + Math.random() * 0.55 : 0.9 + Math.random() * 1.1;
                particlePositions[idx] = particleOrigin.x + (Math.random() - 0.5) * 0.28;
                particlePositions[idx + 1] = particleOrigin.y + (Math.random() - 0.5) * 0.16;
                particlePositions[idx + 2] = particleOrigin.z + (Math.random() - 0.5) * 0.28;
                if (particleMode === 'leak') {
                  const angle = (i / PARTICLE_COUNT) * Math.PI * 2;
                  particleVelocities[idx] = Math.cos(angle) * (0.45 + Math.random() * 0.35);
                  particleVelocities[idx + 1] = 0.2 + Math.random() * 0.45;
                  particleVelocities[idx + 2] = Math.sin(angle) * (0.45 + Math.random() * 0.35);
                } else {
                  particleVelocities[idx] = (Math.random() - 0.5) * 0.22;
                  particleVelocities[idx + 1] = (particleMode === 'smoke' ? 0.75 : 0.95) + Math.random() * 0.45;
                  particleVelocities[idx + 2] = (Math.random() - 0.5) * 0.22;
                }
              } else {
                particlePositions[idx] += particleVelocities[idx] * dt;
                particlePositions[idx + 1] += particleVelocities[idx + 1] * dt;
                particlePositions[idx + 2] += particleVelocities[idx + 2] * dt;
                if (particleMode === 'leak') {
                  particleVelocities[idx + 1] -= 2.2 * dt; // gravity on spray droplets
                }
              }
            }
            particleGeo.attributes.position.needsUpdate = true;
          } else {
            particleSystem.visible = false;
          }
        } else {
          particleSystem.visible = false;
        }
      } else {
        particleSystem.visible = false;
      }

      controls.update();
      renderer.render(scene, camera);

      // Update 3D→2D projected callout, numbered step pins, and all-part name labels (0 React re-renders)
      if (activeCallout || (renderAllPins && activePins?.length) || (renderPartLabels && activeLabels?.length)) {
        syncMeshKeyMap();
        const w = container.clientWidth || 1;
        const h = container.clientHeight || 1;

        if (calloutRef.current) {
          let pos = null;
          if (activeCallout?.componentKey) {
            liveMachineBox.setFromObject(machineGroup);
            const calloutQuery =
              activeBeat?.prop?.target === activeCallout.componentKey && activeBeat?.prop?.nodeMatch
                ? activeBeat.prop.nodeMatch
                : activeCallout.componentKey;
            const calloutAnchor = resolveNodeAnchor(machineGroup, calloutQuery, meshesByKey, liveMachineBox);
            if (calloutAnchor) {
              // Offset outward along surface normal + slightly upward so the step card never obscures active tools/flanges
              _calloutWorld
                .copy(calloutAnchor.surfacePoint)
                .addScaledVector(calloutAnchor.normal, 0.12);
              _calloutWorld.y += 0.10;
              projVec.copy(_calloutWorld).project(camera);
              if (projVec.z <= 1 && projVec.z >= -1) {
                pos = {
                  x: (projVec.x * 0.5 + 0.5) * w,
                  y: (-projVec.y * 0.5 + 0.5) * h
                };
              }
            }
          }
          if (pos) {
            const cx = Math.min(Math.max(pos.x, 18), w - 18);
            const cy = Math.min(Math.max(pos.y, 18), h - 18);
            calloutRef.current.style.opacity = '1';
            calloutRef.current.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
            const flipRight = cx > w * 0.56;
            const flipUp = cy > h * 0.62;
            calloutRef.current.dataset.side = flipRight ? 'left' : 'right';
            calloutRef.current.dataset.valign = flipUp ? 'top' : 'bottom';
          } else {
            calloutRef.current.style.opacity = '0';
          }
        }

        if (renderAllPins && activePins?.length) {
          const padLeft = activeSafeInsets?.left ?? 28;
          const padRight = activeSafeInsets?.right ?? 28;
          const padTop = activeSafeInsets?.top ?? 52;
          const padBottom = activeSafeInsets?.bottom ?? 76;
          const minX = Math.min(padLeft, w * 0.4);
          const maxX = Math.max(minX + 40, w - Math.min(padRight, w * 0.4));
          const minY = Math.min(padTop, h * 0.35);
          const maxY = Math.max(minY + 40, h - Math.min(padBottom, h * 0.35));

          // Group indices sharing the same componentKey for deterministic side-by-side fan-out
          const keyGroups = new Map();
          for (let i = 0; i < activePins.length; i++) {
            const k = activePins[i].componentKey || '';
            if (!keyGroups.has(k)) keyGroups.set(k, []);
            keyGroups.get(k).push(i);
          }

          const nodes = [];
          for (let i = 0; i < activePins.length; i++) {
            const pin = activePins[i];
            const el = pinRefs.current[pin.stepNumber];
            if (!el) continue;

            // Project component center; fallback to model center if off-axis/unmapped
            let pos = getComponentScreenPos(pin.componentKey, w, h);
            if (!pos) {
              pos = { x: (minX + maxX) * 0.5, y: (minY + maxY) * 0.5 };
            }

            const siblings = keyGroups.get(pin.componentKey || '') || [i];
            const sIdx = siblings.indexOf(i);
            const fanOffset = (sIdx - (siblings.length - 1) / 2) * 32;

            nodes.push({
              el,
              x: Math.min(Math.max(pos.x + fanOffset, minX), maxX),
              y: Math.min(Math.max(pos.y, minY), maxY)
            });
          }

          // Lightweight 2D repulsion so ALL 7 numbered pins stay cleanly separated & clickable
          const MIN_SEP = 34;
          for (let iter = 0; iter < 8; iter++) {
            for (let i = 0; i < nodes.length; i++) {
              for (let j = i + 1; j < nodes.length; j++) {
                let dx = nodes[j].x - nodes[i].x;
                let dy = nodes[j].y - nodes[i].y;
                let dist = Math.hypot(dx, dy);
                if (dist < 0.01) {
                  dx = (j - i) * 0.5 + 0.35;
                  dy = (j % 2 === 0 ? 1 : -1) * 0.5;
                  dist = Math.hypot(dx, dy);
                }
                if (dist < MIN_SEP) {
                  const push = (MIN_SEP - dist) * 0.52;
                  const nx = dx / dist;
                  const ny = dy / dist;
                  nodes[i].x -= nx * push;
                  nodes[i].y -= ny * push;
                  nodes[j].x += nx * push;
                  nodes[j].y += ny * push;
                }
              }
            }
            for (const n of nodes) {
              n.x = Math.min(Math.max(n.x, minX), maxX);
              n.y = Math.min(Math.max(n.y, minY), maxY);
            }
          }

          for (const n of nodes) {
            n.el.style.opacity = '1';
            n.el.style.transform = `translate3d(${n.x.toFixed(1)}px, ${n.y.toFixed(1)}px, 0)`;
          }
        }

        if (renderPartLabels && activeLabels?.length) {
          const padLeft = activeSafeInsets?.left ?? 58;
          const padRight = activeSafeInsets?.right ?? 58;
          const padTop = activeSafeInsets?.top ?? 48;
          const padBottom = activeSafeInsets?.bottom ?? 56;
          const minX = Math.min(padLeft, w * 0.35);
          const maxX = Math.max(minX + 60, w - Math.min(padRight, w * 0.35));
          const minY = Math.min(padTop, h * 0.25);
          const maxY = Math.max(minY + 40, h - Math.min(padBottom, h * 0.25));

          const lNodes = [];
          for (const lbl of activeLabels) {
            const el = labelRefs.current[lbl.componentKey];
            if (!el) continue;
            let pos = getComponentScreenPos(lbl.componentKey, w, h);
            if (!pos) pos = { x: (minX + maxX) * 0.5, y: (minY + maxY) * 0.5 };
            lNodes.push({
              el,
              x: Math.min(Math.max(pos.x, minX), maxX),
              y: Math.min(Math.max(pos.y, minY), maxY)
            });
          }

          // Vertical-biased 2D repulsion so wide part name pills stack cleanly without covering each other
          for (let iter = 0; iter < 10; iter++) {
            for (let i = 0; i < lNodes.length; i++) {
              for (let j = i + 1; j < lNodes.length; j++) {
                let dx = lNodes[j].x - lNodes[i].x;
                let dy = lNodes[j].y - lNodes[i].y;
                if (Math.abs(dx) < 118 && Math.abs(dy) < 29) {
                  const pushY = (29 - Math.abs(dy)) * 0.55;
                  const signY = dy >= 0 ? 1 : -1;
                  if (Math.abs(dy) < 0.01) dy = j % 2 === 0 ? 1 : -1;
                  lNodes[i].y -= signY * pushY;
                  lNodes[j].y += signY * pushY;
                  const pushX = dx >= 0 ? 1.5 : -1.5;
                  lNodes[i].x -= pushX;
                  lNodes[j].x += pushX;
                }
              }
            }
            for (const n of lNodes) {
              n.x = Math.min(Math.max(n.x, minX), maxX);
              n.y = Math.min(Math.max(n.y, minY), maxY);
            }
          }

          for (const n of lNodes) {
            n.el.style.opacity = '1';
            n.el.style.transform = `translate3d(${n.x.toFixed(1)}px, ${n.y.toFixed(1)}px, 0)`;
          }
        }
      }
    });

    return () => {
      disposed = true;
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      controlsRef.current = null;
      cameraRef.current = null;
      lightRefs.current = null;
      particleGeo.dispose();
      particleMat.dispose();
      particleTex.dispose();
      envRig?.dispose();
      propPool.forEach((p) => p.dispose());
      arrowPool.forEach((a) => a.dispose());
      controls.dispose();
      fallbackEnvRT.dispose();
      hdriCache.forEach((rt) => rt.dispose());
      hdriCache.clear();
      studioDomeGeo?.dispose();
      studioDomeMat?.dispose();
      horizonFloorGeo?.dispose();
      horizonFloorMat?.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [machineId, modelUrl, transparentBackground]);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: fillHeight ? '100%' : transparentBackground ? containerHeight : 'clamp(340px, 52vh, 580px)',
        minHeight: fillHeight || transparentBackground ? '100%' : '340px',
        borderRadius: fillHeight || transparentBackground ? '0' : '10px',
        border: fillHeight || transparentBackground ? 'none' : '1px solid var(--line, #e2ded2)',
        overflow: 'hidden',
        background: transparentBackground ? 'transparent' : '#f5f1e8'
      }}
    >
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />

      {/* 3D-Projected Clickable Numbered Step Pins (when showAllPins is enabled) */}
      {showAllPins &&
        !loadState.loading &&
        !loadState.error &&
        stepPins.map((pin) => (
          <button
            key={pin.stepNumber}
            ref={(el) => {
              if (el) pinRefs.current[pin.stepNumber] = el;
              else delete pinRefs.current[pin.stepNumber];
            }}
            type="button"
            className={`viewer-step-pin${pin.active ? ' is-active' : ''}${pin.done ? ' is-done' : ''}${
              pin.isSafetyCritical ? ' is-critical' : ''
            }`}
            style={{ opacity: 0 }}
            title={`Step ${pin.stepNumber}: ${pin.title} (${pin.componentKey})`}
            onClick={() => onSelectPin?.(pin.stepNumber)}
          >
            {String(pin.stepNumber).padStart(2, '0')}
          </button>
        ))}

      {/* 3D-Projected All-Part Name Labels (clickable, de-overlapped, live fault dot) */}
      {showPartLabels &&
        !loadState.loading &&
        !loadState.error &&
        partLabels.map((lbl) => {
          const isSelected = Boolean(highlightedComponent && highlightedComponent === lbl.componentKey);
          const isFaulted = Boolean(animationState?.faultedParts?.includes(lbl.componentKey));
          const shortName = (lbl.name || lbl.componentKey).split(' (')[0];
          return (
            <button
              key={lbl.componentKey}
              ref={(el) => {
                if (el) labelRefs.current[lbl.componentKey] = el;
                else delete labelRefs.current[lbl.componentKey];
              }}
              type="button"
              className={`viewer-part-label${isSelected ? ' is-selected' : ''}${isFaulted ? ' is-faulted' : ''}`}
              style={{ opacity: 0 }}
              title={`${lbl.name}${lbl.partNumber ? ` (${lbl.partNumber})` : ''}`}
              onClick={() => onSelectComponent?.(lbl.componentKey)}
            >
              <span className="viewer-part-dot" aria-hidden="true" />
              <span className="viewer-part-name">{shortName}</span>
            </button>
          );
        })}

      {/* 3D-Projected Active Component Callout Pin & Action Card */}
      {callout && !loadState.loading && !loadState.error && (
        <div
          ref={calloutRef}
          className={`viewer-callout${callout.isSafetyCritical ? ' is-critical' : ''}`}
          data-side="right"
          data-valign="bottom"
          style={{ opacity: 0 }}
        >
          <span className="viewer-callout-dot" aria-hidden="true" />
          <span className="viewer-callout-line" aria-hidden="true" />
          <div className="viewer-callout-card">
            <div className="viewer-callout-top">
              <span className="viewer-callout-step">
                STEP {String(callout.stepNumber || 1).padStart(2, '0')} · {callout.componentKey}
              </span>
              {callout.isSafetyCritical && <span className="viewer-callout-safety">LOTO</span>}
            </div>
            <div className="viewer-callout-title">{callout.title}</div>
            {callout.actionText && <div className="viewer-callout-action">{callout.actionText}</div>}
            {callout.passCriteria && (
              <div className="viewer-callout-spec">Spec: {callout.passCriteria}</div>
            )}
          </div>
        </div>
      )}

      {loadState.loading && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            background: transparentBackground ? 'rgba(250, 248, 243, 0.45)' : 'rgba(250, 248, 243, 0.82)',
            color: 'var(--text-2, #57615a)',
            fontSize: '0.85rem',
            fontWeight: 500,
            pointerEvents: 'none'
          }}
        >
          <span className="spinner" /> Loading realistic 3D assembly…
        </div>
      )}

      {loadState.error && (
        <div
          style={{
            position: 'absolute',
            bottom: '0.75rem',
            left: '0.75rem',
            right: '0.75rem',
            padding: '0.5rem 0.75rem',
            border: '1px solid #f4c7c3',
            borderRadius: '9px',
            background: '#fdeceb',
            color: '#8f211c',
            fontSize: '0.8rem'
          }}
        >
          {loadState.error}
        </div>
      )}

      {!loadState.loading && !loadState.error && (
        <div
          ref={hoverBadgeRef}
          style={{
            position: 'absolute',
            bottom: transparentBackground ? '0.7rem' : '0.5rem',
            left: '0.6rem',
            padding: '0.24rem 0.6rem',
            border: '1px solid var(--line, #e2ded2)',
            borderRadius: '999px',
            background: 'rgba(15, 23, 42, 0.84)',
            color: '#f8fafc',
            fontSize: '0.7rem',
            fontWeight: 600,
            pointerEvents: 'none',
            opacity: 0,
            transition: 'opacity 0.14s ease',
            backdropFilter: 'blur(8px)',
            zIndex: 8
          }}
        />
      )}

      {!loadState.loading && !loadState.error && !transparentBackground && (
        <div
          style={{
            position: 'absolute',
            bottom: '0.5rem',
            right: '0.6rem',
            padding: '0.22rem 0.55rem',
            border: '1px solid var(--line, #e2ded2)',
            borderRadius: '999px',
            background: 'rgba(255, 254, 250, 0.88)',
            color: 'var(--text-2, #57615a)',
            fontSize: '0.66rem',
            pointerEvents: 'none',
            backdropFilter: 'blur(8px)'
          }}
        >
          {loadState.partsCount} CAD parts · Model: Engine-X (CC BY-NC 4.0)
        </div>
      )}
    </div>
  );
}

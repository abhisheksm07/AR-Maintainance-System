import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { getMachine3DConfig, isAnchorMesh } from '../data/machine3DConfig.js';
import { buildRealisticMaterial, LIGHTING_PRESETS } from '../data/pbrMaterials.js';

const HDRI_PATHS = {
  studio: '/assets/hdri/studio_small_09_1k.hdr',
  shopfloor: '/assets/hdri/machine_shop_02_1k.hdr',
  daylight: '/assets/hdri/sunflowers_puresky_1k.hdr',
  darkbay: '/assets/hdri/machine_shop_02_1k.hdr'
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
  pinSafeInsets = null,
  onSelectPin,
  onSelectComponent,
  onReady,
  onError
}) {
  const mountRef = useRef(null);
  const calloutRef = useRef(null);
  const pinRefs = useRef({});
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
    pinSafeInsets
  });
  const onSelectRef = useRef(onSelectComponent);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);

  useEffect(() => {
    onSelectRef.current = onSelectComponent;
  }, [onSelectComponent]);

  useEffect(() => {
    onReadyRef.current = onReady;
    onErrorRef.current = onError;
  }, [onReady, onError]);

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
    }
  }, [highlightedComponent, xray, exploded, animationTrigger, modelScale, modelOffset, autoRotate, effectivePresetKey, callout, stepPins, showAllPins, pinSafeInsets]);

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

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 100);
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

    // Studio Image-Based Lighting (IBL): prefer real Poly Haven HDRI (.hdr) if downloaded,
    // gracefully fall back to synthetic RoomEnvironment when absent.
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    let envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const hdriUrl = HDRI_PATHS[stateRef.current.effectivePresetKey] || HDRI_PATHS.studio;
    new RGBELoader().load(
      hdriUrl,
      (hdrData) => {
        if (disposed) {
          hdrData.dispose();
          return;
        }
        const nextEnv = pmremGenerator.fromEquirectangular(hdrData).texture;
        hdrData.dispose();
        const prevEnv = envTex;
        envTex = nextEnv;
        scene.environment = nextEnv;
        prevEnv?.dispose();
      },
      undefined,
      () => {
        // Keep RoomEnvironment fallback silently when .hdr hasn't been downloaded yet
      }
    );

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

    if (!transparentBackground) {
      const grid = new THREE.GridHelper(8, 20, 0xc7c0b0, 0xe2ddd0);
      grid.position.y = -0.952;
      grid.material.transparent = true;
      grid.material.opacity = 0.45;
      scene.add(grid);
    }

    const machineGroup = new THREE.Group();
    scene.add(machineGroup);

    const explodeNodes = []; // { obj, basePos, offset }
    const meshEntries = []; // { mat, componentKey, isShell, baseOpacity, baseTransparent, envScale }
    const spinPivots = []; // { pivot, speed }

    lightRefs.current = {
      renderer,
      hemiLight,
      keyLight,
      fillLight,
      rimLight,
      floorMat,
      meshEntries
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
          const spinInfo = cfg.getSpinGroup(rawName.toLowerCase());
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
            baseMat && (baseMat.map || baseMat.normalMap || baseMat.roughnessMap || baseMat.metalnessMap)
          );
          const mat = hasRealEmbeddedTextures
            ? baseMat.clone()
            : buildRealisticMaterial(rawName, baseMat, activePreset.envIntensity);
          if (hasRealEmbeddedTextures) {
            mat.envMapIntensity = activePreset.envIntensity;
          }
          const envScale = (mat.envMapIntensity || 1) / (activePreset.envIntensity || 1);

          const baseOpacity = mat.opacity ?? 1;
          const baseTransparent = Boolean(mat.transparent);
          const baseSide = mat.side;
          const baseClearcoat = 'clearcoat' in mat ? mat.clearcoat : 0;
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
              offset: dirVec.multiplyScalar(1 / normScale)
            });
          }
        }

        // Build concentric pivot groups for coaxial rotating parts
        for (const [groupKey, bucket] of spinBuckets.entries()) {
          const groupBox = new THREE.Box3();
          for (const { mesh } of bucket.meshes) {
            groupBox.expandByObject(mesh);
          }
          const pivotCenter = groupBox.getCenter(new THREE.Vector3());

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
                offset: new THREE.Vector3(subVec[0], subVec[1], subVec[2]).multiplyScalar(1 / normScale)
              });
            }
          }

          spinPivots.push({ pivot, speed: bucket.speed });
        }

        // Frame model cleanly above grounding shadow plane (in both Studio & AR)
        const framedBox = new THREE.Box3().setFromObject(assemblyGroup);
        const minY = framedBox.min.y;
        assemblyGroup.position.y += -0.94 - minY;

        // Ideal camera framing per machine
        const [cx, cy, cz] = cfg.cameraOffset || [2.6, 1.65, 2.9];
        const camOffset = new THREE.Vector3(cx, cy, cz);
        camera.position.copy(camOffset);

        setLoadState({ loading: false, error: '', partsCount: collectedMeshes.length });
        onReadyRef.current?.({
          machineId,
          modelUrl: modelPath,
          partsCount: collectedMeshes.length
        });
      },
      undefined,
      (err) => {
        if (disposed) return;
        console.error(`Failed to load ${modelPath}:`, err);
        const message = `3D model not found yet (${modelPath}). Run scripts/download-models.ps1 to download expanded Engine-X GLB assets.`;
        setLoadState({
          loading: false,
          error: message,
          partsCount: 0
        });
        onErrorRef.current?.(message);
      }
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.minDistance = 1.1;
    controls.maxDistance = 9.0;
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

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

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
        pinSafeInsets: activeSafeInsets
      } = stateRef.current;

      targetScale.set(mScale, mScale, mScale);
      targetPos.set(mOffset?.x || 0, mOffset?.y || 0, 0);
      machineGroup.scale.lerp(targetScale, 0.16);
      machineGroup.position.lerp(targetPos, 0.16);

      // Smooth explode transition + one-shot 3/4 wide camera pull-back so all layers separate cleanly
      const desiredExplode = isExploded || anim === 'EXPLODE_INTERNAL_CORE' ? 1 : 0;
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
      for (const node of explodeNodes) {
        targetExplodePos.copy(node.basePos).addScaledVector(node.offset, explodeFactor);
        node.obj.position.copy(targetExplodePos);
      }

      // Spin coaxial rotating parts during nominal assembled operation (respects machine shaft axis)
      const spinAxisKey = cfg.spinAxis === 'z' ? 'z' : 'x';
      if (explodeFactor < 0.02 && (anim === 'RUN_NOMINAL_TEST' || !anim)) {
        for (const item of spinPivots) {
          item.pivot.rotation[spinAxisKey] += dt * 2.2 * item.speed;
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
        const shouldXray = Boolean(isXray && isShell && !isHighlighted);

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
        } else if (mat.emissive) {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      // Update 3D→2D projected callout & numbered step pins directly on DOM refs (0 React re-renders)
      if (activeCallout || (renderAllPins && activePins?.length)) {
        syncMeshKeyMap();
        const w = container.clientWidth || 1;
        const h = container.clientHeight || 1;

        if (calloutRef.current) {
          const pos = activeCallout?.componentKey
            ? getComponentScreenPos(activeCallout.componentKey, w, h)
            : null;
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
      }
    });

    return () => {
      disposed = true;
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controlsRef.current = null;
      cameraRef.current = null;
      lightRefs.current = null;
      controls.dispose();
      envTex.dispose();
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

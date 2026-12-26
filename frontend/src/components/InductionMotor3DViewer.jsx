import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getMachine3DConfig, isAnchorMesh } from '../data/machine3DConfig.js';

/**
 * Real-scale PBR 3D Digital Twin Viewer (Three.js)
 * Loads realistic named-part GLB assemblies driven by `machine3DConfig.js`:
 * - PMREMGenerator + RoomEnvironment IBL reflections for realistic PBR metals
 * - Name-based component mapping for click-to-inspect, highlight, X-ray & explode
 * - True coaxial pivot wrapping so shafts, rotors, fans, impellers & gears spin in place
 */

// Refine raw glTF materials slightly so metals/dielectrics catch studio reflections nicely
function enhanceMaterial(mat, rawName = '') {
  const n = rawName.toLowerCase();
  if (!mat) return;

  if (n.includes('coil') || n.includes('winding')) {
    mat.metalness = Math.max(mat.metalness ?? 0, 0.85);
    mat.roughness = Math.min(mat.roughness ?? 1, 0.28);
  } else if (n.includes('shaft') || n.includes('key') || n.includes('bearing') || n.includes('gear') || n.includes('pinion') || n.includes('bolt') || n.includes('piston') || n.includes('blade') || n.includes('impeller')) {
    mat.metalness = Math.max(mat.metalness ?? 0, 0.82);
    mat.roughness = Math.min(mat.roughness ?? 1, 0.30);
  } else if (n.includes('frame') || n.includes('housing') || n.includes('casing') || n.includes('shield') || n.includes('tank') || n.includes('receiver')) {
    mat.metalness = Math.max(mat.metalness ?? 0, 0.35);
    mat.roughness = Math.min(mat.roughness ?? 1, 0.45);
  } else if (n.includes('sight glass') || n.includes('oil')) {
    mat.roughness = Math.min(mat.roughness ?? 1, 0.18);
  }
}

export default function InductionMotor3DViewer({
  machineId = 'MACHINE-001',
  modelUrl = '',
  highlightedComponent = '',
  xray = false,
  exploded = false,
  animationTrigger = '',
  transparentBackground = false,
  containerHeight = '580px',
  modelScale = 1,
  modelOffset = { x: 0, y: 0 },
  autoRotate = false,
  resetSignal = 0,
  onSelectComponent
}) {
  const mountRef = useRef(null);
  const [loadState, setLoadState] = useState({ loading: true, error: '', partsCount: 0 });

  const stateRef = useRef({
    highlightedComponent,
    xray,
    exploded,
    animationTrigger,
    modelScale,
    modelOffset,
    autoRotate
  });
  const onSelectRef = useRef(onSelectComponent);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);

  useEffect(() => {
    onSelectRef.current = onSelectComponent;
  }, [onSelectComponent]);

  useEffect(() => {
    stateRef.current = {
      highlightedComponent,
      xray,
      exploded,
      animationTrigger,
      modelScale,
      modelOffset,
      autoRotate
    };
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [highlightedComponent, xray, exploded, animationTrigger, modelScale, modelOffset, autoRotate]);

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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !transparentBackground;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Studio Image-Based Lighting (IBL) via RoomEnvironment so metallic PBR materials look realistic
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    // Three-point studio lighting rig (warm light studio)
    scene.add(new THREE.HemisphereLight(0xfffdf8, 0xb8b2a3, 0.8));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
    keyLight.position.set(4.5, 6.5, 5.0);
    if (!transparentBackground) {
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
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.75);
    fillLight.position.set(-4.5, 3.0, -3.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfff7ed, 0.55);
    rimLight.position.set(-2.0, 2.5, 4.5);
    scene.add(rimLight);

    if (!transparentBackground) {
      const floorGeo = new THREE.CircleGeometry(6, 48);
      const floorMat = new THREE.ShadowMaterial({ opacity: 0.14 });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.95;
      floor.receiveShadow = true;
      scene.add(floor);

      const grid = new THREE.GridHelper(8, 20, 0xc7c0b0, 0xe2ddd0);
      grid.position.y = -0.952;
      grid.material.transparent = true;
      grid.material.opacity = 0.45;
      scene.add(grid);
    }

    const machineGroup = new THREE.Group();
    scene.add(machineGroup);

    const explodeNodes = []; // { obj, basePos, offset }
    const meshEntries = []; // { mat, componentKey, isShell, baseOpacity, baseTransparent }
    const spinPivots = []; // { pivot, speed }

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

        for (const mesh of collectedMeshes) {
          const rawName = mesh.name || mesh.parent?.name || '';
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

          mesh.userData = { componentKey: compKey, partName: rawName };
          mesh.castShadow = !transparentBackground;
          mesh.receiveShadow = !transparentBackground;

          const baseMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          const mat = baseMat
            ? baseMat.clone()
            : new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.5, roughness: 0.4 });
          enhanceMaterial(mat, rawName);

          const baseOpacity = mat.opacity ?? 1;
          const baseTransparent = Boolean(mat.transparent);
          mesh.material = mat;

          meshEntries.push({
            mat,
            componentKey: compKey,
            isShell,
            baseOpacity,
            baseTransparent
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

            // Subtle fan-out for multi-part groups (coils, end shield bolts, upper/lower housing)
            const lower = rawName.toLowerCase();
            if (lower.includes('upper housing')) dirVec.set(0, 0.72, 0);
            else if (lower.includes('lower housing')) dirVec.set(0, -0.1, 0);
            else if (lower.includes('inspection cover')) dirVec.set(0, 1.05, 0);
            else if (lower.includes('nde end shield') || lower.includes('fan cover')) dirVec.set(-0.92, 0, 0);
            else if (lower.includes('de end shield')) dirVec.set(0.68, 0, 0);
            else if (lower.includes('terminal box lid')) dirVec.set(0, 0.85, 0);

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

        // Frame model nicely above floor
        if (!transparentBackground) {
          const framedBox = new THREE.Box3().setFromObject(assemblyGroup);
          const minY = framedBox.min.y;
          assemblyGroup.position.y += -0.94 - minY;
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
        setLoadState({ loading: false, error: `Could not load 3D asset (${modelPath}).`, partsCount: 0 });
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
      const hits = raycaster.intersectObjects(machineGroup.children, true);
      const hit = hits.find((h) => h.object.visible && h.object.userData?.componentKey);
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

    const clock = new THREE.Clock();
    const targetScale = new THREE.Vector3(1, 1, 1);
    const targetPos = new THREE.Vector3(0, 0, 0);
    const targetExplodePos = new THREE.Vector3();
    let explodeFactor = 0;
    let elapsed = 0;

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
        modelOffset: mOffset
      } = stateRef.current;

      targetScale.set(mScale, mScale, mScale);
      targetPos.set(mOffset?.x || 0, mOffset?.y || 0, 0);
      machineGroup.scale.lerp(targetScale, 0.16);
      machineGroup.position.lerp(targetPos, 0.16);

      // Smooth explode transition
      const desiredExplode = isExploded || anim === 'EXPLODE_INTERNAL_CORE' ? 1 : 0;
      explodeFactor = THREE.MathUtils.lerp(explodeFactor, desiredExplode, 0.12);
      for (const node of explodeNodes) {
        targetExplodePos.copy(node.basePos).addScaledVector(node.offset, explodeFactor);
        node.obj.position.copy(targetExplodePos);
      }

      // Spin coaxial rotating parts during nominal assembled operation
      if (explodeFactor < 0.02 && (anim === 'RUN_NOMINAL_TEST' || !anim)) {
        for (const item of spinPivots) {
          item.pivot.rotation.x += dt * 2.2 * item.speed;
        }
      } else if (desiredExplode === 1) {
        for (const item of spinPivots) {
          item.pivot.rotation.x = THREE.MathUtils.lerp(item.pivot.rotation.x % (Math.PI * 2), 0, 0.12);
        }
      }

      // Highlight & X-Ray material states
      for (const entry of meshEntries) {
        const { mat, componentKey, isShell, baseOpacity, baseTransparent } = entry;
        const isHighlighted = Boolean(hl && componentKey === hl);

        if (isXray && isShell && !isHighlighted) {
          mat.transparent = true;
          mat.opacity = 0.18;
          mat.depthWrite = false;
        } else {
          mat.transparent = baseTransparent || baseOpacity < 1;
          mat.opacity = baseOpacity;
          mat.depthWrite = !mat.transparent;
        }

        if (isHighlighted && mat.emissive) {
          mat.emissive.setHex(0xef4444);
          mat.emissiveIntensity = 0.45 + Math.sin(t * 6) * 0.2;
        } else if (mat.emissive) {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      disposed = true;
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controlsRef.current = null;
      cameraRef.current = null;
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
        height: transparentBackground ? containerHeight : 'clamp(340px, 52vh, 580px)',
        minHeight: transparentBackground ? '100%' : '340px',
        borderRadius: transparentBackground ? '0' : '10px',
        border: transparentBackground ? 'none' : '1px solid var(--line, #e2ded2)',
        overflow: 'hidden',
        background: transparentBackground ? 'transparent' : '#f5f1e8'
      }}
    >
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />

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

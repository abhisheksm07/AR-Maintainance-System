import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Multi-Machine Interactive 3D Digital Twin (Three.js)
 * Renders bright, component-level 7-part CAD assemblies for:
 * - MACHINE-001: 3-Phase Electric Induction Motor
 * - MACHINE-002: Centrifugal Process Pump
 * - MACHINE-003: Rotary Screw Air Compressor
 */
export default function InductionMotor3DViewer({
  machineId = 'MACHINE-001',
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
  const stateRef = useRef({
    highlightedComponent,
    xray,
    exploded,
    animationTrigger,
    modelScale,
    modelOffset,
    autoRotate
  });
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);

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
      cameraRef.current.position.set(2.5, 1.8, 3.2);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [resetSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = transparentBackground ? null : new THREE.Color(0xeef2f7);

    const camera = new THREE.PerspectiveCamera(
      44,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(2.5, 1.8, 3.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: transparentBackground });
    if (transparentBackground) {
      renderer.setClearColor(0x000000, 0);
    }
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.35));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 1.1);
    rimLight.position.set(-4, 3, -4);
    scene.add(rimLight);

    if (!transparentBackground) {
      const grid = new THREE.GridHelper(8, 20, 0x94a3b8, 0xcbd5e1);
      grid.position.y = -1.05;
      scene.add(grid);
    }

    const machineGroup = new THREE.Group();
    scene.add(machineGroup);

    const partMaterials = {};
    const makeMat = (key, color, metalness = 0.45, roughness = 0.3, transparent = false, opacity = 1) => {
      const m = new THREE.MeshStandardMaterial({
        color,
        metalness,
        roughness,
        transparent,
        opacity
      });
      partMaterials[key] = m;
      return m;
    };

    const tagMesh = (mesh, componentKey) => {
      mesh.userData = { componentKey };
      return mesh;
    };

    // Track per-machine animated parts & exploded offsets
    const explodeNodes = []; // { obj, basePos, offset }
    const spinNodes = []; // { obj, axis }
    const glbMeshEntries = []; // { mat, componentKey }
    let outerShellMat = null;

    if (machineId === 'MACHINE-004') {
      // ================== REAL GLB ASSET (GEARBOX ASSEMBLY) ==================
      const loader = new GLTFLoader();
      const gbxKeys = [
        'GearboxHousing',
        'InputPinion',
        'HelicalBullGear',
        'OutputShaft',
        'TaperedBearings',
        'OilSumpBreather',
        'OilSeals'
      ];
      loader.load('/assets/models/gearbox_assy.glb', (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 2.3 / maxDim;

        model.scale.setScalar(scale);
        model.position.sub(center.multiplyScalar(scale));

        let idx = 0;
        model.traverse((child) => {
          if (child.isMesh) {
            const key = gbxKeys[idx % gbxKeys.length];
            idx++;
            child.userData = { componentKey: key };

            const mat = child.material ? child.material.clone() : new THREE.MeshStandardMaterial({ color: 0x64748b });
            mat.transparent = true;
            mat.opacity = 1;
            child.material = mat;
            glbMeshEntries.push({ mat, componentKey: key });

            // Compute radial explode vector from model center
            const meshBox = new THREE.Box3().setFromObject(child);
            const meshCenter = meshBox.getCenter(new THREE.Vector3());
            const dir = meshCenter.clone().normalize();
            if (dir.lengthSq() < 0.01) dir.set(0, 1, 0);
            explodeNodes.push({
              obj: child,
              basePos: child.position.clone(),
              offset: dir.multiplyScalar(0.45 / scale)
            });
          }
        });

        machineGroup.add(model);
      });
    } else if (machineId === 'MACHINE-002') {
      // ================== CENTRIFUGAL PROCESS PUMP ==================
      outerShellMat = makeMat('VoluteCasing', 0x2563eb, 0.35, 0.32, true, 0.92);
      const voluteGroup = new THREE.Group();
      const voluteBody = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.48, 32), outerShellMat), 'VoluteCasing');
      voluteBody.rotation.z = Math.PI / 2;
      const dischargePipe = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.8, 20), outerShellMat), 'VoluteCasing');
      dischargePipe.position.set(0, 0.68, 0);
      const dischargeFlange = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 24), outerShellMat), 'VoluteCasing');
      dischargeFlange.position.set(0, 1.06, 0);
      voluteGroup.position.set(-0.55, 0, 0);
      voluteGroup.add(voluteBody, dischargePipe, dischargeFlange);
      machineGroup.add(voluteGroup);
      explodeNodes.push({ obj: voluteGroup, basePos: voluteGroup.position.clone(), offset: new THREE.Vector3(-0.35, 0.45, 0) });

      const impMat = makeMat('Impeller', 0xf97316, 0.55, 0.25, true, 1);
      const impGroup = new THREE.Group();
      impGroup.position.set(-0.55, 0, 0);
      const impHub = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.24, 24), impMat), 'Impeller');
      impHub.rotation.z = Math.PI / 2;
      impGroup.add(impHub);
      for (let i = 0; i < 6; i++) {
        const vane = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.05), impMat), 'Impeller');
        const a = (i / 6) * Math.PI * 2;
        vane.position.set(0, Math.cos(a) * 0.32, Math.sin(a) * 0.32);
        vane.rotation.x = a;
        impGroup.add(vane);
      }
      machineGroup.add(impGroup);
      spinNodes.push({ obj: impGroup, axis: 'x' });
      explodeNodes.push({ obj: impGroup, basePos: impGroup.position.clone(), offset: new THREE.Vector3(-0.55, 0, 0) });

      const sealMat = makeMat('MechanicalSeal', 0x8b5cf6, 0.35, 0.3, true, 1);
      const sealMesh = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 24), sealMat), 'MechanicalSeal');
      sealMesh.rotation.z = Math.PI / 2;
      sealMesh.position.set(-0.12, 0, 0);
      machineGroup.add(sealMesh);
      explodeNodes.push({ obj: sealMesh, basePos: sealMesh.position.clone(), offset: new THREE.Vector3(-0.15, 0.5, 0) });

      const shaftMat = makeMat('PumpShaft', 0xf1f5f9, 0.75, 0.15, true, 1);
      const shaftMesh = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.2, 20), shaftMat), 'PumpShaft');
      shaftMesh.rotation.z = Math.PI / 2;
      shaftMesh.position.set(0.15, 0, 0);
      machineGroup.add(shaftMesh);
      spinNodes.push({ obj: shaftMesh, axis: 'x' });

      const brgMat = makeMat('BearingHousing', 0x10b981, 0.45, 0.3, true, 1);
      const brgHousing = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.62, 0.58), brgMat), 'BearingHousing');
      brgHousing.position.set(0.45, -0.05, 0);
      machineGroup.add(brgHousing);
      explodeNodes.push({ obj: brgHousing, basePos: brgHousing.position.clone(), offset: new THREE.Vector3(0.4, -0.35, 0) });

      const sucMat = makeMat('SuctionFlange', 0x06b6d4, 0.35, 0.3, true, 1);
      const sucGroup = new THREE.Group();
      sucGroup.position.set(-1.12, 0, 0);
      const sucPipe = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.55, 24), sucMat), 'SuctionFlange');
      sucPipe.rotation.z = Math.PI / 2;
      const sucRing = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 24), sucMat), 'SuctionFlange');
      sucRing.rotation.z = Math.PI / 2;
      sucRing.position.x = -0.26;
      sucGroup.add(sucPipe, sucRing);
      machineGroup.add(sucGroup);
      explodeNodes.push({ obj: sucGroup, basePos: sucGroup.position.clone(), offset: new THREE.Vector3(-0.7, 0, 0) });

      const guardMat = makeMat('CouplingGuard', 0xfacc15, 0.35, 0.3, true, 1);
      const guardMesh = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.45, 20), guardMat), 'CouplingGuard');
      guardMesh.rotation.z = Math.PI / 2;
      guardMesh.position.set(1.1, 0, 0);
      machineGroup.add(guardMesh);
      explodeNodes.push({ obj: guardMesh, basePos: guardMesh.position.clone(), offset: new THREE.Vector3(0.75, 0.45, 0) });
    } else if (machineId === 'MACHINE-003') {
      // ================== ROTARY SCREW AIR COMPRESSOR ==================
      outerShellMat = makeMat('AirendHousing', 0x2563eb, 0.35, 0.32, true, 0.92);
      const airendMesh = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.72), outerShellMat), 'AirendHousing');
      airendMesh.position.set(-0.35, 0.05, 0);
      machineGroup.add(airendMesh);
      explodeNodes.push({ obj: airendMesh, basePos: airendMesh.position.clone(), offset: new THREE.Vector3(0, 0.55, 0) });

      const screwMat = makeMat('ScrewRotors', 0xfacc15, 0.7, 0.2, true, 1);
      const screw1 = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.75, 20), screwMat), 'ScrewRotors');
      screw1.rotation.z = Math.PI / 2;
      screw1.position.set(-0.35, 0.12, 0.12);
      const screw2 = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.75, 20), screwMat), 'ScrewRotors');
      screw2.rotation.z = Math.PI / 2;
      screw2.position.set(-0.35, 0.0, -0.12);
      machineGroup.add(screw1, screw2);
      spinNodes.push({ obj: screw1, axis: 'x' }, { obj: screw2, axis: 'x' });

      const sepMat = makeMat('OilSeparatorTank', 0xf97316, 0.45, 0.28, true, 1);
      const sepTank = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.15, 28), sepMat), 'OilSeparatorTank');
      sepTank.position.set(0.65, 0.15, -0.45);
      machineGroup.add(sepTank);
      explodeNodes.push({ obj: sepTank, basePos: sepTank.position.clone(), offset: new THREE.Vector3(0.45, 0.35, -0.35) });

      const filterMat = makeMat('IntakeFilter', 0x06b6d4, 0.3, 0.35, true, 1);
      const filterMesh = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.52, 24), filterMat), 'IntakeFilter');
      filterMesh.position.set(-0.55, 0.65, 0);
      machineGroup.add(filterMesh);
      explodeNodes.push({ obj: filterMesh, basePos: filterMesh.position.clone(), offset: new THREE.Vector3(-0.35, 0.65, 0) });

      const coolerMat = makeMat('Aftercooler', 0xf1f5f9, 0.75, 0.2, true, 1);
      const coolerMesh = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.25), coolerMat), 'Aftercooler');
      coolerMesh.position.set(0.1, 0.75, -0.55);
      machineGroup.add(coolerMesh);
      explodeNodes.push({ obj: coolerMesh, basePos: coolerMesh.position.clone(), offset: new THREE.Vector3(0, 0.65, -0.45) });

      const driveMat = makeMat('DriveMotor', 0x10b981, 0.45, 0.3, true, 1);
      const driveMotor = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.85, 24), driveMat), 'DriveMotor');
      driveMotor.rotation.z = Math.PI / 2;
      driveMotor.position.set(0.68, 0.0, 0.32);
      machineGroup.add(driveMotor);
      explodeNodes.push({ obj: driveMotor, basePos: driveMotor.position.clone(), offset: new THREE.Vector3(0.55, 0, 0.35) });

      const plcMat = makeMat('ControlPanel', 0x8b5cf6, 0.3, 0.3, true, 1);
      const plcBox = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.75, 0.38), plcMat), 'ControlPanel');
      plcBox.position.set(-1.12, 0.15, 0.35);
      machineGroup.add(plcBox);
      explodeNodes.push({ obj: plcBox, basePos: plcBox.position.clone(), offset: new THREE.Vector3(-0.55, 0, 0.4) });
    } else {
      // ================== 3-PHASE ELECTRIC INDUCTION MOTOR (MACHINE-001) ==================
      outerShellMat = makeMat('MotorCasing', 0x2563eb, 0.35, 0.32, true, 0.92);
      const casingGroup = new THREE.Group();
      const shell = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.7, 32, 1, true), outerShellMat), 'MotorCasing');
      shell.rotation.z = Math.PI / 2;
      casingGroup.add(shell);
      for (let f = -6; f <= 6; f++) {
        const rib = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.77, 0.022, 8, 32), outerShellMat), 'MotorCasing');
        rib.rotation.y = Math.PI / 2;
        rib.position.x = f * 0.12;
        casingGroup.add(rib);
      }
      machineGroup.add(casingGroup);

      const statorMat = makeMat('Stator', 0xf97316, 0.55, 0.25, true, 1);
      const statorCore = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 1.25, 28), statorMat), 'Stator');
      statorCore.rotation.z = Math.PI / 2;
      machineGroup.add(statorCore);

      const rotorMat = makeMat('Rotor', 0x10b981, 0.5, 0.25, true, 1);
      const rotorMesh = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.15, 24), rotorMat), 'Rotor');
      rotorMesh.rotation.z = Math.PI / 2;
      machineGroup.add(rotorMesh);
      spinNodes.push({ obj: rotorMesh, axis: 'x' });

      const shaftMat = makeMat('Shaft', 0xf1f5f9, 0.75, 0.15, true, 1);
      const shaftMesh = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.55, 20), shaftMat), 'Shaft');
      shaftMesh.rotation.z = Math.PI / 2;
      machineGroup.add(shaftMesh);
      spinNodes.push({ obj: shaftMesh, axis: 'x' });

      const bearingMat = makeMat('Bearings', 0xfacc15, 0.65, 0.2, true, 1);
      const bearingDE = tagMesh(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 14, 28), bearingMat), 'Bearings');
      bearingDE.rotation.y = Math.PI / 2;
      bearingDE.position.x = 0.82;
      const bearingNDE = bearingDE.clone();
      bearingNDE.position.x = -0.82;
      bearingNDE.userData = { componentKey: 'Bearings' };
      machineGroup.add(bearingDE, bearingNDE);
      explodeNodes.push(
        { obj: bearingDE, basePos: bearingDE.position.clone(), offset: new THREE.Vector3(0.45, 0, 0) },
        { obj: bearingNDE, basePos: bearingNDE.position.clone(), offset: new THREE.Vector3(-0.35, 0, 0) }
      );

      const fanMat = makeMat('CoolingFan', 0x06b6d4, 0.25, 0.3, true, 1);
      const fanGroup = new THREE.Group();
      fanGroup.position.x = -1.05;
      const fanHub = tagMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 20), fanMat), 'CoolingFan');
      fanHub.rotation.z = Math.PI / 2;
      fanGroup.add(fanHub);
      for (let b = 0; b < 8; b++) {
        const blade = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.025), fanMat), 'CoolingFan');
        const angle = (b / 8) * Math.PI * 2;
        blade.position.set(0, Math.cos(angle) * 0.34, Math.sin(angle) * 0.34);
        blade.rotation.x = angle;
        fanGroup.add(blade);
      }
      machineGroup.add(fanGroup);
      spinNodes.push({ obj: fanGroup, axis: 'x' });
      explodeNodes.push({ obj: fanGroup, basePos: fanGroup.position.clone(), offset: new THREE.Vector3(-0.65, 0, 0) });

      const tboxMat = makeMat('TerminalBox', 0x8b5cf6, 0.3, 0.3, true, 1);
      const terminalGroup = new THREE.Group();
      terminalGroup.position.set(0.1, 0.92, 0);
      const tboxBase = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.48), tboxMat), 'TerminalBox');
      const tboxLid = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.52), tboxMat), 'TerminalBox');
      tboxLid.position.y = 0.17;
      terminalGroup.add(tboxBase, tboxLid);
      machineGroup.add(terminalGroup);
      explodeNodes.push({ obj: terminalGroup, basePos: terminalGroup.position.clone(), offset: new THREE.Vector3(0, 0.45, 0) });
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = true;
    controls.autoRotate = stateRef.current.autoRotate;
    controls.autoRotateSpeed = 2.0;
    controlsRef.current = controls;
    cameraRef.current = camera;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const handlePointerDown = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(machineGroup.children, true);
      const hit = hits.find((h) => h.object.userData?.componentKey);
      if (hit && onSelectComponent) {
        onSelectComponent(hit.object.userData.componentKey);
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const t = clock.getElapsedTime();
      const {
        highlightedComponent: hl,
        xray: isXray,
        exploded: isExploded,
        animationTrigger: anim,
        modelScale: mScale,
        modelOffset: mOffset
      } = stateRef.current;

      // Smoothly apply mobile scale & screen-plane position nudges
      machineGroup.scale.lerp(new THREE.Vector3(mScale, mScale, mScale), 0.18);
      machineGroup.position.lerp(new THREE.Vector3(mOffset?.x || 0, mOffset?.y || 0, 0), 0.18);

      if (outerShellMat) {
        outerShellMat.opacity = isXray ? 0.18 : 0.92;
      }

      glbMeshEntries.forEach(({ mat, componentKey }) => {
        if (componentKey === 'GearboxHousing') {
          mat.opacity = isXray ? 0.2 : 1;
        }
        if (hl && componentKey === hl) {
          mat.emissive?.setHex(0xef4444);
          mat.emissiveIntensity = 0.45 + Math.sin(t * 6) * 0.25;
        } else {
          mat.emissive?.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      });

      const exp = isExploded || anim === 'EXPLODE_INTERNAL_CORE' ? 1 : 0;
      explodeNodes.forEach(({ obj, basePos, offset }) => {
        obj.position.lerpVectors(basePos, basePos.clone().add(offset), exp);
      });

      if (anim === 'RUN_NOMINAL_TEST' || !anim) {
        spinNodes.forEach(({ obj }) => {
          obj.rotation.x += 0.06;
        });
      }

      Object.entries(partMaterials).forEach(([key, mat]) => {
        if (hl && key === hl) {
          mat.emissive.setHex(0xef4444);
          mat.emissiveIntensity = 0.45 + Math.sin(t * 6) * 0.25;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      });

      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      controlsRef.current = null;
      cameraRef.current = null;
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [machineId, transparentBackground, onSelectComponent]);

  return (
    <div
      ref={mountRef}
      style={{
        width: '100%',
        height: transparentBackground ? containerHeight : 'clamp(340px, 52vh, 580px)',
        minHeight: transparentBackground ? '100%' : '340px',
        borderRadius: transparentBackground ? '0' : '6px',
        border: transparentBackground ? 'none' : '1px solid var(--border-subtle)',
        overflow: 'hidden'
      }}
    />
  );
}

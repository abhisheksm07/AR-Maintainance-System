import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Interactive 3D Electric Induction Motor Digital Twin (Three.js)
 * Models all 7 required machine components:
 * 1. MotorCasing  2. Stator  3. Rotor  4. Shaft  5. Bearings  6. CoolingFan  7. TerminalBox
 * Supports 360-degree OrbitControls, raycast selection, component highlighting, X-Ray transparency,
 * Exploded view, and step-driven disassembly animations.
 */
export default function InductionMotor3DViewer({
  highlightedComponent = '',
  xray = false,
  exploded = false,
  animationTrigger = '',
  onSelectComponent
}) {
  const mountRef = useRef(null);
  const stateRef = useRef({ highlightedComponent, xray, exploded, animationTrigger });

  useEffect(() => {
    stateRef.current = { highlightedComponent, xray, exploded, animationTrigger };
  }, [highlightedComponent, xray, exploded, animationTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b14);

    const camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(2.5, 1.8, 3.1);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.95));
    const keyLight = new THREE.DirectionalLight(0x38bdf8, 1.6);
    keyLight.position.set(4, 5, 4);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xf8fafc, 1.0);
    rimLight.position.set(-4, 2, -3);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(8, 20, 0x0284c7, 0x1e293b);
    grid.position.y = -1.0;
    scene.add(grid);

    const motorGroup = new THREE.Group();
    scene.add(motorGroup);

    const partMaterials = {};
    const makeMat = (key, color, metalness = 0.65, roughness = 0.35, transparent = false, opacity = 1) => {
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

    // 1. MotorCasing (Finned Cylinder + Mounting Feet)
    const casingGroup = new THREE.Group();
    casingGroup.name = 'MotorCasing';
    const casingMat = makeMat('MotorCasing', 0x334155, 0.6, 0.4, true, 0.9);
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 1.7, 32, 1, true),
      casingMat
    );
    shell.rotation.z = Math.PI / 2;
    shell.userData = { componentKey: 'MotorCasing' };
    casingGroup.add(shell);

    for (let f = -6; f <= 6; f++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.77, 0.022, 8, 32), casingMat);
      rib.rotation.y = Math.PI / 2;
      rib.position.x = f * 0.12;
      rib.userData = { componentKey: 'MotorCasing' };
      casingGroup.add(rib);
    }
    motorGroup.add(casingGroup);

    // 2. Stator (Laminated Core + Copper Windings)
    const statorGroup = new THREE.Group();
    statorGroup.name = 'Stator';
    const statorMat = makeMat('Stator', 0xd97706, 0.8, 0.25, true, 1);
    const statorCore = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 1.25, 28), statorMat);
    statorCore.rotation.z = Math.PI / 2;
    statorCore.userData = { componentKey: 'Stator' };
    statorGroup.add(statorCore);
    motorGroup.add(statorGroup);

    // 3. Rotor (Squirrel-Cage Core)
    const rotorGroup = new THREE.Group();
    rotorGroup.name = 'Rotor';
    const rotorMat = makeMat('Rotor', 0x64748b, 0.85, 0.2, true, 1);
    const rotorMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.15, 24), rotorMat);
    rotorMesh.rotation.z = Math.PI / 2;
    rotorMesh.userData = { componentKey: 'Rotor' };
    rotorGroup.add(rotorMesh);
    motorGroup.add(rotorGroup);

    // 4. Shaft (Drive-End to Non-Drive-End Steel Shaft)
    const shaftMat = makeMat('Shaft', 0xe2e8f0, 0.9, 0.15, true, 1);
    const shaftMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.55, 20), shaftMat);
    shaftMesh.rotation.z = Math.PI / 2;
    shaftMesh.userData = { componentKey: 'Shaft' };
    motorGroup.add(shaftMesh);

    // 5. Bearings (DE + NDE Ball Bearings)
    const bearingMat = makeMat('Bearings', 0x38bdf8, 0.85, 0.2, true, 1);
    const bearingDE = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 14, 28), bearingMat);
    bearingDE.rotation.y = Math.PI / 2;
    bearingDE.position.x = 0.82;
    bearingDE.userData = { componentKey: 'Bearings' };

    const bearingNDE = bearingDE.clone();
    bearingNDE.position.x = -0.82;
    bearingNDE.userData = { componentKey: 'Bearings' };
    motorGroup.add(bearingDE, bearingNDE);

    // 6. CoolingFan (Non-Drive End Radial Impeller)
    const fanGroup = new THREE.Group();
    fanGroup.name = 'CoolingFan';
    fanGroup.position.x = -1.05;
    const fanMat = makeMat('CoolingFan', 0x22c55e, 0.45, 0.4, true, 1);
    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 20), fanMat);
    fanHub.rotation.z = Math.PI / 2;
    fanHub.userData = { componentKey: 'CoolingFan' };
    fanGroup.add(fanHub);

    for (let b = 0; b < 8; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.025), fanMat);
      const angle = (b / 8) * Math.PI * 2;
      blade.position.set(0, Math.cos(angle) * 0.34, Math.sin(angle) * 0.34);
      blade.rotation.x = angle;
      blade.userData = { componentKey: 'CoolingFan' };
      fanGroup.add(blade);
    }
    motorGroup.add(fanGroup);

    // 7. TerminalBox (Top IP55 Enclosure + Lid)
    const terminalGroup = new THREE.Group();
    terminalGroup.name = 'TerminalBox';
    terminalGroup.position.set(0.1, 0.92, 0);
    const tboxMat = makeMat('TerminalBox', 0x475569, 0.6, 0.35, true, 1);
    const tboxBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.48), tboxMat);
    tboxBase.userData = { componentKey: 'TerminalBox' };
    const tboxLid = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.52), tboxMat);
    tboxLid.position.y = 0.17;
    tboxLid.userData = { componentKey: 'TerminalBox' };
    terminalGroup.add(tboxBase, tboxLid);
    motorGroup.add(terminalGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const handlePointerDown = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(motorGroup.children, true);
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
      const { highlightedComponent: hl, xray: isXray, exploded: isExploded, animationTrigger: anim } =
        stateRef.current;

      // X-Ray transparency on outer casing
      casingMat.opacity = isXray ? 0.16 : 0.9;

      // Exploded view offsets
      const exp = isExploded || anim === 'EXPLODE_INTERNAL_CORE' ? 1 : 0;
      terminalGroup.position.y = 0.92 + exp * 0.45 + (anim === 'OPEN_TERMINAL_BOX' ? 0.25 : 0);
      tboxLid.position.y = 0.17 + (anim === 'OPEN_TERMINAL_BOX' ? 0.28 + Math.sin(t * 3) * 0.05 : 0);
      bearingDE.position.x = 0.82 + exp * 0.45;
      bearingNDE.position.x = -0.82 - exp * 0.35;

      if (anim === 'REMOVE_COOLING_FAN') {
        fanGroup.position.x = -1.25 - ((Math.sin(t * 2.5) + 1) * 0.5) * 0.65;
      } else {
        fanGroup.position.x = -1.05 - exp * 0.65;
      }

      // Continuous rotation when running nominal
      if (anim === 'RUN_NOMINAL_TEST' || !anim) {
        fanGroup.rotation.x += 0.06;
        rotorGroup.rotation.x += 0.06;
        shaftMesh.rotation.x += 0.06;
      }

      // Highlight active / faulted component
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
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onSelectComponent]);

  return <div ref={mountRef} style={{ width: '100%', height: '420px', borderRadius: '0.65rem', overflow: 'hidden' }} />;
}

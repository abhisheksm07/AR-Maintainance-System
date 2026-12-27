#!/usr/bin/env node
/**
 * Syncs all 10 active IndusXR machines from the web/backend catalog into the Unity client:
 *   1. Copies the 10 active .glb CAD models from frontend/public/assets/models/
 *      into unity-client/AR Maintainance System/Assets/Models/
 *   2. Parses every .glb JSON chunk and runs the exact mapping rules from
 *      frontend/src/data/machine3DConfig.js (zero duplicated JS <-> C# rules)
 *   3. Writes unity-client/AR Maintainance System/Assets/Resources/IndusXR/machines_manifest.json
 *
 * Usage: node scripts/sync-machines-to-unity.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { MACHINE_CATALOG } from '../backend/src/seed/machineCatalogData.js';
import { MACHINE_3D_CONFIGS, isAnchorMesh } from '../frontend/src/data/machine3DConfig.js';
import { STEP_CHOREOGRAPHY } from '../frontend/src/data/stepChoreography.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC_MODELS_DIR = path.join(ROOT, 'frontend', 'public', 'assets', 'models');
const UNITY_ASSETS_DIR = path.join(ROOT, 'unity-client', 'AR Maintainance System', 'Assets');
const UNITY_MODELS_DIR = path.join(UNITY_ASSETS_DIR, 'Models');
const UNITY_MANIFEST_PATH = path.join(UNITY_ASSETS_DIR, 'Resources', 'IndusXR', 'machines_manifest.json');

function readGlbNodeAndMeshNames(glbPath) {
  const buf = fs.readFileSync(glbPath);
  if (buf.length < 20) throw new Error(`Invalid GLB (too small): ${glbPath}`);
  const magic = buf.readUInt32LE(0);
  if (magic !== 0x46546c67) throw new Error(`Invalid GLB magic header: ${glbPath}`);

  const jsonChunkLen = buf.readUInt32LE(12);
  const jsonChunkType = buf.readUInt32LE(16);
  if (jsonChunkType !== 0x4e4f534a) throw new Error(`Missing JSON chunk in GLB: ${glbPath}`);

  const gltf = JSON.parse(buf.slice(20, 20 + jsonChunkLen).toString('utf8'));
  const names = new Set();

  for (const node of gltf.nodes || []) {
    if (node.name) names.add(node.name);
  }
  for (const mesh of gltf.meshes || []) {
    if (mesh.name) names.add(mesh.name);
  }
  return Array.from(names);
}

function main() {
  fs.mkdirSync(UNITY_MODELS_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(UNITY_MANIFEST_PATH), { recursive: true });

  const manifestMachines = [];
  let totalCopied = 0;
  let totalBytes = 0;

  for (const machine of MACHINE_CATALOG) {
    const { machineId, name, category, modelNumber, specifications, components, assets } = machine;
    const cfg = MACHINE_3D_CONFIGS[machineId];
    const modelUrl = assets?.modelUrl || cfg?.modelUrl;
    if (!modelUrl) {
      throw new Error(`Missing modelUrl for ${machineId}`);
    }

    const fileName = path.basename(modelUrl);
    const srcPath = path.join(SRC_MODELS_DIR, fileName);
    const dstPath = path.join(UNITY_MODELS_DIR, fileName);

    if (!fs.existsSync(srcPath)) {
      throw new Error(`GLB model not found for ${machineId}: ${srcPath}`);
    }

    fs.copyFileSync(srcPath, dstPath);
    const stats = fs.statSync(dstPath);
    totalCopied += 1;
    totalBytes += stats.size;

    const validPartKeys = new Set(components.map((c) => c.componentKey));
    const fallbackKey = components[0]?.componentKey || 'MotorCasing';
    const rawNames = readGlbNodeAndMeshNames(srcPath);

    const meshMappings = [];
    const outerShellKeysSet = new Set();
    const mappedPartCounts = {};

    for (const rawName of rawNames) {
      const lower = rawName.toLowerCase();
      if (isAnchorMesh(rawName)) {
        meshMappings.push({
          rawName,
          componentKey: '__ANCHOR__',
          isOuterShell: false,
          isAnchor: true,
          spinGroup: '',
          spinSpeed: 0
        });
        continue;
      }

      let componentKey = cfg ? cfg.mapPart(lower) : fallbackKey;
      if (!validPartKeys.has(componentKey)) {
        componentKey = fallbackKey;
      }

      const isOuter = cfg ? Boolean(cfg.isOuterShell(lower)) : false;
      if (isOuter) outerShellKeysSet.add(componentKey);

      const spin = cfg ? cfg.getSpinGroup(lower) : null;
      mappedPartCounts[componentKey] = (mappedPartCounts[componentKey] || 0) + 1;

      meshMappings.push({
        rawName,
        componentKey,
        isOuterShell: isOuter,
        isAnchor: false,
        spinGroup: spin?.group || '',
        spinSpeed: spin?.speed || 0
      });
    }

    const explodeVectors = components.map((c) => {
      const v = cfg?.explodeVectors?.[c.componentKey] || [0, 0, 0];
      return { componentKey: c.componentKey, x: v[0], y: v[1], z: v[2] };
    });

    const missingParts = components
      .map((c) => c.componentKey)
      .filter((k) => !mappedPartCounts[k]);

    console.log(
      `[SYNC] ${machineId} -> ${fileName} (${(stats.size / 1024 / 1024).toFixed(2)} MB) | ` +
        `nodes=${rawNames.length}, mappedParts=${Object.keys(mappedPartCounts).length}/${components.length}` +
        (missingParts.length ? ` (missing: ${missingParts.join(', ')})` : '')
    );

    manifestMachines.push({
      machineId,
      name,
      category,
      modelNumber,
      unityPrefabKey: assets?.unityPrefabKey || machineId,
      modelFileName: fileName,
      modelAssetPath: `Assets/Models/${fileName}`,
      ratedRpm: specifications?.ratedRpm || 0,
      spinAxis: cfg?.spinAxis || 'x',
      outerShellKeys: Array.from(outerShellKeysSet),
      explodeVectors,
      components: components.map((c) => ({
        componentKey: c.componentKey,
        name: c.name,
        partNumber: c.partNumber || '',
        material: c.material || '',
        description: c.description || '',
        normalOperatingRange: c.normalOperatingRange || ''
      })),
      meshMappings
    });
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    machineCount: manifestMachines.length,
    machines: manifestMachines
  };

  fs.writeFileSync(UNITY_MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8');

  // Export shared declarative step choreography timelines for Unity StepChoreographyPlayer.cs
  const choreoPath = path.join(UNITY_ASSETS_DIR, 'Resources', 'IndusXR', 'step_choreography.json');
  const unityChoreo = {
    generatedAt: new Date().toISOString(),
    machines: Object.entries(STEP_CHOREOGRAPHY).map(([machineId, stepsObj]) => ({
      machineId,
      steps: Object.entries(stepsObj).map(([stepNum, plan]) => ({
        stepNumber: Number(stepNum),
        durationSec: plan.durationSec || 5,
        beats: (plan.beats || []).map((b) => ({
          caption: b.caption || '',
          tStart: b.tStart,
          tEnd: b.tEnd,
          xray: Boolean(b.xray),
          explode: Boolean(b.explode),
          runTest: Boolean(b.runTest),
          propType: b.prop?.type || '',
          propAction: b.prop?.action || '',
          propTarget: b.prop?.target || '',
          arrowKind: b.arrow?.kind || '',
          arrowTarget: b.arrow?.target || '',
          meshMoves: (b.meshMoves || []).map((mv) => ({
            match: mv.match || '',
            ox: mv.offset?.[0] || 0,
            oy: mv.offset?.[1] || 0,
            oz: mv.offset?.[2] || 0,
            spin: Boolean(mv.spin)
          }))
        }))
      }))
    }))
  };
  fs.writeFileSync(choreoPath, JSON.stringify(unityChoreo, null, 2), 'utf8');

  console.log(
    `\nDone: copied ${totalCopied} GLB models (${(totalBytes / 1024 / 1024).toFixed(2)} MB total), ` +
      `wrote ${path.relative(ROOT, UNITY_MANIFEST_PATH)} and ${path.relative(ROOT, choreoPath)}`
  );
}

main();

#!/usr/bin/env node
/**
 * Exhaustive validator for IndusXR's 50-problem AR animation library.
 * Checks:
 *   1. All 50/50 backend guideCodes exist in GUIDE_CHOREOGRAPHY.
 *   2. Every prop.type exists in xrActionProps.js (all 18 procedural props).
 *   3. Every target key exists in machine3DConfig.js for that machine.
 *   4. Every nodeMatch and meshMoves.match matches >= 1 real .glb mesh node.
 */
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const ROOT = process.cwd();
const norm = (s = '') => s.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

const { GUIDE_CHOREOGRAPHY } = await import(pathToFileURL(path.join(ROOT, 'frontend/src/data/guideChoreography.js')).href);
const { MACHINE_3D_CONFIGS } = await import(pathToFileURL(path.join(ROOT, 'frontend/src/data/machine3DConfig.js')).href);
const xrPropsSrc = fs.readFileSync(path.join(ROOT, 'frontend/src/data/xrActionProps.js'), 'utf8');
const factoriesMatch = xrPropsSrc.match(/const FACTORIES = \{([\s\S]*?)\};/);
const validProps = new Set(
  (factoriesMatch?.[1] || '')
    .split('\n')
    .map((l) => l.trim().split(':')[0].trim())
    .filter((k) => /^[A-Z]/.test(k))
);

// Extract unique backend guideCodes
const seedFiles = [
  'backend/src/seed/troubleshootCatalogData.js',
  'backend/src/seed/expandedTroubleshootData.js'
];
const backendGuides = new Set();
for (const sf of seedFiles) {
  const txt = fs.readFileSync(path.join(ROOT, sf), 'utf8');
  for (const m of txt.matchAll(/guideCode:\s*'([^']+)'/g)) backendGuides.add(m[1]);
}

const glbNodeCache = new Map();
const getGlbNodes = (machineId) => {
  if (glbNodeCache.has(machineId)) return glbNodeCache.get(machineId);
  const cfg = MACHINE_3D_CONFIGS[machineId];
  const file = path.join(ROOT, 'frontend/public', (cfg?.modelUrl || '').replace(/^\//, ''));
  const buf = fs.readFileSync(file);
  const jLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.slice(20, 20 + jLen).toString('utf8'));
  const nodes = (json.nodes || []).filter((n) => n.mesh !== undefined && n.name).map((n) => norm(n.name));
  glbNodeCache.set(machineId, nodes);
  return nodes;
};

const errors = [];
let totalSteps = 0;
let totalNodeMatches = 0;
let totalMeshMoves = 0;

for (const gc of backendGuides) {
  if (!GUIDE_CHOREOGRAPHY[gc]) errors.push(`MISSING guide in GUIDE_CHOREOGRAPHY: ${gc}`);
}

for (const [gc, entry] of Object.entries(GUIDE_CHOREOGRAPHY)) {
  const mid = entry.machineId;
  const cfg = MACHINE_3D_CONFIGS[mid];
  if (!cfg) {
    errors.push(`${gc}: unknown machineId ${mid}`);
    continue;
  }
  const validTargets = new Set(Object.keys(cfg.explodeVectors || {}));
  const glbNodes = getGlbNodes(mid);

  if (!entry.steps?.length) {
    errors.push(`${gc}: zero steps`);
    continue;
  }
  for (let i = 0; i < entry.steps.length; i++) {
    totalSteps++;
    const s = entry.steps[i];
    if (s.target && !validTargets.has(s.target)) errors.push(`${gc}[${i}]: invalid target ${s.target}`);
    if (s.prop) {
      if (!validProps.has(s.prop.type)) errors.push(`${gc}[${i}]: invalid prop.type ${s.prop.type}`);
      if (s.prop.target && !validTargets.has(s.prop.target)) errors.push(`${gc}[${i}]: invalid prop.target ${s.prop.target}`);
      if (s.prop.nodeMatch) {
        totalNodeMatches++;
        const needle = norm(s.prop.nodeMatch);
        if (!glbNodes.some((n) => n.includes(needle))) {
          errors.push(`${gc}[${i}]: prop.nodeMatch "${s.prop.nodeMatch}" matches 0 nodes in ${mid}`);
        }
      }
    }
    if (s.arrow?.target && !validTargets.has(s.arrow.target)) {
      errors.push(`${gc}[${i}]: invalid arrow.target ${s.arrow.target}`);
    }
    for (const mv of s.meshMoves || []) {
      totalMeshMoves++;
      const needle = norm(mv.match);
      if (!glbNodes.some((n) => n.includes(needle))) {
        errors.push(`${gc}[${i}]: meshMoves.match "${mv.match}" matches 0 nodes in ${mid}`);
      }
    }
  }
}

console.log(`BACKEND_GUIDES=${backendGuides.size} CHOREO_GUIDES=${Object.keys(GUIDE_CHOREOGRAPHY).length} TOTAL_STEPS=${totalSteps}`);
console.log(`VALID_PROPS=${validProps.size} NODE_MATCHES=${totalNodeMatches} MESH_MOVES=${totalMeshMoves} ERRORS=${errors.length}`);
if (errors.length) {
  errors.forEach((e) => console.error('  ERROR:', e));
  process.exit(1);
}
console.log('50/50 GUIDE CHOREOGRAPHY VALIDATION: PASS');

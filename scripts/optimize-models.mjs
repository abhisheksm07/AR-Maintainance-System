/**
 * Khronos @gltf-transform/cli optimizer + strict UV/texture validation gate.
 *
 * Usage:
 *   node scripts/optimize-models.mjs              # optimizes assets-pipeline/textured/*.glb -> frontend/public/assets/models/
 *   node scripts/optimize-models.mjs --audit-only # validates current frontend/public/assets/models/*.glb only
 *
 * Requires (once):
 *   npm install -g @gltf-transform/cli
 */
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'assets-pipeline', 'textured');
const DEST_DIR = path.join(ROOT, 'frontend', 'public', 'assets', 'models');
const AUDIT_ONLY = process.argv.includes('--audit-only');

function auditGlb(filePath) {
  const buf = fs.readFileSync(filePath);
  const magic = buf.slice(0, 4).toString('ascii');
  if (magic !== 'glTF') throw new Error(`Invalid glTF header in ${filePath}`);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
  let prims = 0;
  let withUV = 0;
  let withNorm = 0;
  for (const m of json.meshes || []) {
    for (const p of m.primitives || []) {
      prims++;
      if (p.attributes?.TEXCOORD_0 !== undefined) withUV++;
      if (p.attributes?.NORMAL !== undefined) withNorm++;
    }
  }
  return {
    mb: (buf.length / 1e6).toFixed(2),
    prims,
    withUV,
    withNorm,
    textures: json.textures?.length || 0,
    materials: json.materials?.length || 0
  };
}

if (!AUDIT_ONLY && fs.existsSync(SRC_DIR)) {
  const files = fs.readdirSync(SRC_DIR).filter((f) => f.endsWith('.glb'));
  if (files.length === 0) {
    console.log('No files in assets-pipeline/textured/ — run Blender script first.');
  }
  for (const f of files) {
    const src = path.join(SRC_DIR, f);
    const out = path.join(DEST_DIR, f);
    console.log(`Optimizing ${f} with @gltf-transform/cli (dedup + weld + webp + meshopt)...`);
    execFileSync(
      process.platform === 'win32' ? 'gltf-transform.cmd' : 'gltf-transform',
      ['optimize', src, out, '--texture-compress', 'webp', '--compress', 'meshopt', '--texture-size', '1024'],
      { stdio: 'inherit' }
    );
  }
}

console.log('\n=== GLB Quality Audit (UVs / Normals / Embedded Textures) ===');
let warnings = 0;
for (const f of fs.readdirSync(DEST_DIR).filter((x) => x.endsWith('.glb') && !x.includes('_legacy'))) {
  const s = auditGlb(path.join(DEST_DIR, f));
  const okUV = s.withUV === s.prims && s.prims > 0;
  const okTex = s.textures > 0;
  if (!okUV || !okTex) warnings++;
  console.log(
    `${f.padEnd(30)} ${s.mb.padStart(5)} MB  UV=${s.withUV}/${s.prims}  NORM=${s.withNorm}/${s.prims}  TEX=${s.textures}  MAT=${s.materials}  ${okUV && okTex ? 'PASS' : 'NEEDS BLENDER TEXTURING'}`
  );
}
console.log(`\nSummary: ${warnings === 0 ? 'ALL MODELS PBR-READY' : `${warnings} model(s) still lack UVs/embedded textures.`}`);

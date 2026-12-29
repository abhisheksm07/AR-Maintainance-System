#!/usr/bin/env node
/**
 * Compresses embedded PNG PBR maps inside Blender-baked GLBs into crisp 4:4:4 JPEG
 * using the existing global @gltf-transform/core + sharp install.
 * Preserves 100% of geometry, Bevel chamfers, WeightedNormals, UVs, AO, edge wear,
 * material bindings, and exact CAD node names.
 *
 * Usage:
 *   node scripts/compress-blender-glbs.mjs [--dir assets-pipeline/baked_blender] [--model foo.glb]
 */
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const GLOBAL_NM = 'C:/Program Files/nodejs/node_modules/@gltf-transform/cli/node_modules';

const { NodeIO } = await import(pathToFileURL(`${GLOBAL_NM}/@gltf-transform/core/dist/index.js`).href);
const sharp = require(`${GLOBAL_NM}/sharp`);

const argv = process.argv.slice(2);
const getArg = (flag, def) => {
  const i = argv.indexOf(flag);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : def;
};

const dir = path.resolve(getArg('--dir', 'assets-pipeline/baked_blender'));
const onlyModel = getArg('--model', null);

const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.glb') && (!onlyModel || f === onlyModel))
  .sort();

if (!files.length) {
  console.log(`No matching GLBs found in ${dir}`);
  process.exit(0);
}

const io = new NodeIO();

for (const file of files) {
  const fullPath = path.join(dir, file);
  const beforeMB = fs.statSync(fullPath).size / 1048576;
  const doc = await io.read(fullPath);
  const root = doc.getRoot();

  const normalSet = new Set();
  const baseColorSet = new Set();
  for (const mat of root.listMaterials()) {
    const nt = mat.getNormalTexture();
    const bt = mat.getBaseColorTexture();
    if (nt) normalSet.add(nt);
    if (bt) baseColorSet.add(bt);
  }

  let converted = 0;
  for (const tex of root.listTextures()) {
    const mime = tex.getMimeType();
    if (mime !== 'image/png') continue;
    const raw = tex.getImage();
    if (!raw || !raw.byteLength) continue;

    // Preserve alpha if any texture actually uses transparency
    const meta = await sharp(raw).metadata();
    if (meta.hasAlpha) {
      const stats = await sharp(raw).stats();
      if (stats.channels[3] && stats.channels[3].min < 250) continue;
    }

    const q = normalSet.has(tex) ? 92 : baseColorSet.has(tex) ? 88 : 86;
    const outBuf = await sharp(raw)
      .removeAlpha()
      .jpeg({ quality: q, chromaSubsampling: '4:4:4', mozjpeg: true })
      .toBuffer();

    tex.setImage(new Uint8Array(outBuf));
    tex.setMimeType('image/jpeg');
    converted++;
  }

  // Write single self-contained binary GLB atomically (never use a .tmp extension with io.write!)
  const glbBytes = await io.writeBinary(doc);
  const tmpPath = `${fullPath}.tmp.glb`;
  fs.writeFileSync(tmpPath, glbBytes);
  fs.renameSync(tmpPath, fullPath);
  const afterMB = fs.statSync(fullPath).size / 1048576;
  console.log(`${file}: ${beforeMB.toFixed(2)} MB -> ${afterMB.toFixed(2)} MB (${converted} PNG->JPEG 4:4:4)`);
}

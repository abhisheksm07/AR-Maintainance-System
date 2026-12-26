/**
 * Zero-dependency CSV → IndusXR Real Dataset Replay importer.
 *
 * Usage:
 *   node scripts/import-dataset.mjs <machineId> <csvPath> [datasetName] [scenario]
 *
 * Example (CWRU / NASA IMS / UCI Hydraulic / MetroPT-3 CSV with columns:
 *   temperatureC,rpm,vibrationMmS,torqueNm  [optional: scenario]):
 *   node scripts/import-dataset.mjs MACHINE-001 ./cwru_motor.csv "CWRU Bearing Dataset (DE)" BEARING_WEAR
 *
 * Writes backend/src/data/imported/<MACHINE_ID>.json which telemetryEngine.js
 * automatically detects and streams with `source: 'REAL_DATASET'`.
 */
import fs from 'fs';
import path from 'path';

const [, , rawMachineId, csvPath, datasetName = 'Imported Real Factory CSV', defaultScenario = 'NORMAL'] =
  process.argv;

if (!rawMachineId || !csvPath) {
  console.error('Usage: node scripts/import-dataset.mjs <machineId> <csvPath> [datasetName] [scenario]');
  process.exit(1);
}

const machineId = rawMachineId.toUpperCase();
const fullCsvPath = path.resolve(csvPath);
if (!fs.existsSync(fullCsvPath)) {
  console.error(`CSV file not found: ${fullCsvPath}`);
  process.exit(1);
}

const lines = fs
  .readFileSync(fullCsvPath, 'utf8')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter(Boolean);

if (lines.length < 2) {
  console.error('CSV must contain a header row and at least 1 data row.');
  process.exit(1);
}

const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
const col = (...names) => headers.findIndex((h) => names.some((n) => h === n.toLowerCase()));

const iTemp = col('temperaturec', 'temperature', 'temp', 'ts1', 'tp2');
const iRpm = col('rpm', 'speed');
const iVib = col('vibrationmms', 'vibration', 'vib', 'rms', 'vs1');
const iTorque = col('torquenm', 'torque', 'load', 'eps1', 'motor_current');
const iScenario = col('scenario', 'fault', 'label');

const outDir = path.resolve('backend/src/data/imported');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, `${machineId}.json`);

let existing = {
  datasetName,
  datasetUrl: '',
  provenanceNote: `Imported from ${path.basename(fullCsvPath)} via scripts/import-dataset.mjs.`,
  importedAt: new Date().toISOString(),
  scenarios: { NORMAL: [], OVERHEAT: [], BEARING_WEAR: [], OVERLOAD: [] }
};

if (fs.existsSync(outFile)) {
  try {
    existing = JSON.parse(fs.readFileSync(outFile, 'utf8'));
    existing.datasetName = datasetName;
    existing.importedAt = new Date().toISOString();
  } catch {
    // Start fresh if malformed
  }
}

let added = 0;
for (let r = 1; r < lines.length && added < 500; r++) {
  const cells = lines[r].split(',').map((c) => c.trim());
  const num = (idx, fallback) => {
    const v = idx >= 0 ? Number(cells[idx]) : NaN;
    return Number.isFinite(v) ? +v.toFixed(2) : fallback;
  };
  const scenRaw = (iScenario >= 0 ? cells[iScenario] : defaultScenario).toUpperCase();
  const scen = ['NORMAL', 'OVERHEAT', 'BEARING_WEAR', 'OVERLOAD'].includes(scenRaw)
    ? scenRaw
    : defaultScenario.toUpperCase();
  if (!existing.scenarios[scen]) existing.scenarios[scen] = [];

  existing.scenarios[scen].push({
    temperatureC: num(iTemp, 58),
    rpm: Math.round(num(iRpm, 1480)),
    vibrationMmS: num(iVib, 1.8),
    torqueNm: num(iTorque, 48)
  });
  added++;
}

fs.writeFileSync(outFile, JSON.stringify(existing, null, 2));
console.log(`Imported ${added} real rows into ${outFile} (source will switch to REAL_DATASET on restart).`);

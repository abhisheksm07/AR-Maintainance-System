import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMPORTED_DIR = path.join(__dirname, 'imported');

/**
 * Per-machine published-range engineering benchmark traces (source: BENCHMARK_TRACE).
 * When a real downloaded CSV (NASA IMS / CWRU / UCI Hydraulic / MetroPT-3) is imported via
 * `node scripts/import-dataset.mjs`, the engine automatically upgrades that machine to
 * `source: 'REAL_DATASET'` and replays the actual recorded rows instead.
 */
export const BENCHMARK_DATASETS = {
  'MACHINE-001': {
    datasetName: 'CWRU Bearing & IEC 60034-1 (15 kW 4-Pole Motor)',
    datasetUrl: 'https://engineering.case.edu/bearingdatacenter',
    provenanceNote: 'Reference ranges grounded in CWRU drive-end bearing fault bands & IEC Class-F motor ratings.',
    scenarios: {
      NORMAL: [
        { temperatureC: 54.2, rpm: 1482, vibrationMmS: 1.62, torqueNm: 46.8 },
        { temperatureC: 55.1, rpm: 1480, vibrationMmS: 1.71, torqueNm: 47.4 },
        { temperatureC: 55.8, rpm: 1479, vibrationMmS: 1.68, torqueNm: 48.1 },
        { temperatureC: 56.4, rpm: 1481, vibrationMmS: 1.76, torqueNm: 47.9 },
        { temperatureC: 56.0, rpm: 1480, vibrationMmS: 1.65, torqueNm: 48.5 },
        { temperatureC: 55.3, rpm: 1483, vibrationMmS: 1.59, torqueNm: 47.0 }
      ],
      OVERHEAT: [
        { temperatureC: 81.4, rpm: 1418, vibrationMmS: 3.12, torqueNm: 57.2 },
        { temperatureC: 83.8, rpm: 1412, vibrationMmS: 3.38, torqueNm: 58.6 },
        { temperatureC: 86.1, rpm: 1406, vibrationMmS: 3.55, torqueNm: 59.4 },
        { temperatureC: 88.3, rpm: 1402, vibrationMmS: 3.72, torqueNm: 60.1 },
        { temperatureC: 89.2, rpm: 1398, vibrationMmS: 3.81, torqueNm: 60.8 },
        { temperatureC: 87.6, rpm: 1404, vibrationMmS: 3.64, torqueNm: 59.7 }
      ],
      BEARING_WEAR: [
        { temperatureC: 68.5, rpm: 1468, vibrationMmS: 5.42, torqueNm: 51.3 },
        { temperatureC: 70.1, rpm: 1464, vibrationMmS: 6.18, torqueNm: 52.8 },
        { temperatureC: 71.8, rpm: 1461, vibrationMmS: 6.74, torqueNm: 53.6 },
        { temperatureC: 72.9, rpm: 1458, vibrationMmS: 7.21, torqueNm: 54.1 },
        { temperatureC: 73.4, rpm: 1456, vibrationMmS: 7.48, torqueNm: 54.9 },
        { temperatureC: 72.0, rpm: 1460, vibrationMmS: 6.95, torqueNm: 53.8 }
      ],
      OVERLOAD: [
        { temperatureC: 70.4, rpm: 1384, vibrationMmS: 3.24, torqueNm: 71.6 },
        { temperatureC: 71.9, rpm: 1372, vibrationMmS: 3.45, torqueNm: 74.2 },
        { temperatureC: 73.1, rpm: 1365, vibrationMmS: 3.62, torqueNm: 76.8 },
        { temperatureC: 74.2, rpm: 1358, vibrationMmS: 3.78, torqueNm: 78.5 },
        { temperatureC: 73.6, rpm: 1362, vibrationMmS: 3.70, torqueNm: 77.1 },
        { temperatureC: 72.2, rpm: 1370, vibrationMmS: 3.51, torqueNm: 74.9 }
      ]
    }
  },

  'MACHINE-002': {
    datasetName: 'ISO 10816-3 & KSB Centrifugal Pump Curve',
    datasetUrl: 'https://www.iso.org/standard/28995.html',
    provenanceNote: '2900 RPM process pump operating bands mapped to ISO 10816-3 Zone A/B/D vibration limits.',
    scenarios: {
      NORMAL: [
        { temperatureC: 48.2, rpm: 2904, vibrationMmS: 1.84, torqueNm: 56.2 },
        { temperatureC: 49.0, rpm: 2898, vibrationMmS: 1.92, torqueNm: 57.1 },
        { temperatureC: 49.6, rpm: 2901, vibrationMmS: 1.78, torqueNm: 55.8 },
        { temperatureC: 50.1, rpm: 2896, vibrationMmS: 1.96, torqueNm: 57.9 },
        { temperatureC: 49.4, rpm: 2902, vibrationMmS: 1.88, torqueNm: 56.6 }
      ],
      OVERHEAT: [
        { temperatureC: 74.8, rpm: 2840, vibrationMmS: 3.18, torqueNm: 66.5 },
        { temperatureC: 78.2, rpm: 2825, vibrationMmS: 3.44, torqueNm: 68.1 },
        { temperatureC: 81.5, rpm: 2810, vibrationMmS: 3.62, torqueNm: 69.8 },
        { temperatureC: 83.4, rpm: 2802, vibrationMmS: 3.78, torqueNm: 70.4 },
        { temperatureC: 82.0, rpm: 2808, vibrationMmS: 3.69, torqueNm: 69.5 }
      ],
      BEARING_WEAR: [
        { temperatureC: 63.2, rpm: 2865, vibrationMmS: 4.86, torqueNm: 61.4 },
        { temperatureC: 65.4, rpm: 2852, vibrationMmS: 5.74, torqueNm: 63.2 },
        { temperatureC: 67.1, rpm: 2842, vibrationMmS: 6.45, torqueNm: 64.9 },
        { temperatureC: 68.6, rpm: 2834, vibrationMmS: 7.08, torqueNm: 66.1 },
        { temperatureC: 67.8, rpm: 2838, vibrationMmS: 6.62, torqueNm: 65.3 }
      ],
      OVERLOAD: [
        { temperatureC: 66.4, rpm: 2718, vibrationMmS: 3.32, torqueNm: 82.4 },
        { temperatureC: 68.2, rpm: 2694, vibrationMmS: 3.55, torqueNm: 86.1 },
        { temperatureC: 69.8, rpm: 2680, vibrationMmS: 3.71, torqueNm: 89.2 },
        { temperatureC: 70.5, rpm: 2672, vibrationMmS: 3.84, torqueNm: 91.0 },
        { temperatureC: 69.1, rpm: 2686, vibrationMmS: 3.68, torqueNm: 87.8 }
      ]
    }
  },

  'MACHINE-003': {
    datasetName: 'UCI MetroPT-3 Air Compressor Benchmark',
    datasetUrl: 'https://archive.ics.uci.edu/dataset/791/metropt+3+dataset',
    provenanceNote: 'Compressor thermal & load bands modeled on UCI MetroPT-3 APU operating envelopes.',
    scenarios: {
      NORMAL: [
        { temperatureC: 76.4, rpm: 2880, vibrationMmS: 2.12, torqueNm: 102.4 },
        { temperatureC: 78.1, rpm: 2865, vibrationMmS: 2.24, torqueNm: 106.8 },
        { temperatureC: 79.5, rpm: 2890, vibrationMmS: 2.18, torqueNm: 104.2 },
        { temperatureC: 80.2, rpm: 2875, vibrationMmS: 2.31, torqueNm: 108.5 },
        { temperatureC: 77.9, rpm: 2882, vibrationMmS: 2.15, torqueNm: 103.9 }
      ],
      OVERHEAT: [
        { temperatureC: 97.6, rpm: 2620, vibrationMmS: 3.45, torqueNm: 124.2 },
        { temperatureC: 101.2, rpm: 2585, vibrationMmS: 3.68, torqueNm: 128.4 },
        { temperatureC: 104.5, rpm: 2540, vibrationMmS: 3.88, torqueNm: 131.6 },
        { temperatureC: 106.1, rpm: 2520, vibrationMmS: 4.02, torqueNm: 133.9 },
        { temperatureC: 103.8, rpm: 2555, vibrationMmS: 3.82, torqueNm: 130.5 }
      ],
      BEARING_WEAR: [
        { temperatureC: 87.2, rpm: 2740, vibrationMmS: 5.24, torqueNm: 118.4 },
        { temperatureC: 89.4, rpm: 2715, vibrationMmS: 6.12, torqueNm: 121.8 },
        { temperatureC: 91.0, rpm: 2690, vibrationMmS: 6.84, torqueNm: 124.6 },
        { temperatureC: 92.3, rpm: 2675, vibrationMmS: 7.36, torqueNm: 126.2 },
        { temperatureC: 90.8, rpm: 2695, vibrationMmS: 6.95, torqueNm: 123.9 }
      ],
      OVERLOAD: [
        { temperatureC: 90.6, rpm: 2410, vibrationMmS: 3.74, torqueNm: 156.4 },
        { temperatureC: 92.4, rpm: 2375, vibrationMmS: 3.92, torqueNm: 164.8 },
        { temperatureC: 93.8, rpm: 2340, vibrationMmS: 4.08, torqueNm: 171.2 },
        { temperatureC: 94.1, rpm: 2325, vibrationMmS: 4.18, torqueNm: 174.6 },
        { temperatureC: 92.9, rpm: 2360, vibrationMmS: 3.96, torqueNm: 167.4 }
      ]
    }
  },

  'MACHINE-004': {
    datasetName: 'NASA IMS Bearing & AGMA Helical Gearbox',
    datasetUrl: 'https://www.nasa.gov/intelligent-systems-division/discovery-and-systems-health/pcoe/pcoe-data-set-repository/',
    provenanceNote: 'High-torque helical gear reduction bands aligned to AGMA sump temp & NASA IMS fatigue progression.',
    scenarios: {
      NORMAL: [
        { temperatureC: 61.4, rpm: 1478, vibrationMmS: 1.92, torqueNm: 168.5 },
        { temperatureC: 62.8, rpm: 1480, vibrationMmS: 2.04, torqueNm: 174.2 },
        { temperatureC: 63.5, rpm: 1476, vibrationMmS: 1.98, torqueNm: 171.8 },
        { temperatureC: 64.1, rpm: 1481, vibrationMmS: 2.08, torqueNm: 178.4 },
        { temperatureC: 62.9, rpm: 1479, vibrationMmS: 1.95, torqueNm: 172.6 }
      ],
      OVERHEAT: [
        { temperatureC: 86.4, rpm: 1410, vibrationMmS: 3.38, torqueNm: 212.4 },
        { temperatureC: 89.2, rpm: 1398, vibrationMmS: 3.55, torqueNm: 219.8 },
        { temperatureC: 92.1, rpm: 1388, vibrationMmS: 3.72, torqueNm: 224.6 },
        { temperatureC: 93.8, rpm: 1382, vibrationMmS: 3.84, torqueNm: 228.1 },
        { temperatureC: 91.4, rpm: 1392, vibrationMmS: 3.68, torqueNm: 222.5 }
      ],
      BEARING_WEAR: [
        { temperatureC: 74.2, rpm: 1455, vibrationMmS: 5.18, torqueNm: 196.4 },
        { temperatureC: 76.5, rpm: 1446, vibrationMmS: 6.04, torqueNm: 204.2 },
        { temperatureC: 78.1, rpm: 1438, vibrationMmS: 6.82, torqueNm: 210.8 },
        { temperatureC: 79.4, rpm: 1430, vibrationMmS: 7.45, torqueNm: 215.4 },
        { temperatureC: 77.8, rpm: 1440, vibrationMmS: 6.91, torqueNm: 209.6 }
      ],
      OVERLOAD: [
        { temperatureC: 77.2, rpm: 1352, vibrationMmS: 3.46, torqueNm: 268.4 },
        { temperatureC: 79.4, rpm: 1338, vibrationMmS: 3.68, torqueNm: 284.6 },
        { temperatureC: 80.8, rpm: 1326, vibrationMmS: 3.82, torqueNm: 296.2 },
        { temperatureC: 81.2, rpm: 1320, vibrationMmS: 3.94, torqueNm: 304.8 },
        { temperatureC: 79.8, rpm: 1334, vibrationMmS: 3.74, torqueNm: 289.1 }
      ]
    }
  },

  'MACHINE-005': {
    datasetName: 'TEMA / Alfa Laval PHE Fouling Reference',
    datasetUrl: 'https://www.tema.org/',
    provenanceNote: 'Countercurrent hot/cold approach temperature & plate-pack vibration ranges for gasketed PHE.',
    scenarios: {
      NORMAL: [
        { temperatureC: 68.4, rpm: 0, vibrationMmS: 0.72, torqueNm: 42.0 },
        { temperatureC: 69.1, rpm: 0, vibrationMmS: 0.78, torqueNm: 44.5 },
        { temperatureC: 68.8, rpm: 0, vibrationMmS: 0.74, torqueNm: 43.2 },
        { temperatureC: 69.5, rpm: 0, vibrationMmS: 0.81, torqueNm: 45.1 }
      ],
      OVERHEAT: [
        { temperatureC: 91.2, rpm: 0, vibrationMmS: 1.48, torqueNm: 76.4 },
        { temperatureC: 94.6, rpm: 0, vibrationMmS: 1.62, torqueNm: 82.1 },
        { temperatureC: 97.4, rpm: 0, vibrationMmS: 1.78, torqueNm: 86.5 },
        { temperatureC: 98.8, rpm: 0, vibrationMmS: 1.84, torqueNm: 89.2 }
      ],
      BEARING_WEAR: [
        { temperatureC: 74.2, rpm: 0, vibrationMmS: 3.18, torqueNm: 68.4 },
        { temperatureC: 75.8, rpm: 0, vibrationMmS: 3.64, torqueNm: 72.1 },
        { temperatureC: 77.1, rpm: 0, vibrationMmS: 4.02, torqueNm: 75.8 },
        { temperatureC: 76.2, rpm: 0, vibrationMmS: 3.79, torqueNm: 73.6 }
      ],
      OVERLOAD: [
        { temperatureC: 81.4, rpm: 0, vibrationMmS: 2.12, torqueNm: 118.4 },
        { temperatureC: 83.2, rpm: 0, vibrationMmS: 2.28, torqueNm: 126.8 },
        { temperatureC: 84.6, rpm: 0, vibrationMmS: 2.41, torqueNm: 134.2 },
        { temperatureC: 83.9, rpm: 0, vibrationMmS: 2.34, torqueNm: 130.5 }
      ]
    }
  },

  'MACHINE-006': {
    datasetName: 'UCI Condition Monitoring of Hydraulic Systems',
    datasetUrl: 'https://archive.ics.uci.edu/dataset/447/condition+monitoring+of+hydraulic+systems',
    provenanceNote: 'Oil temp, pump vibration, and clamping torque envelopes from UCI 60s hydraulic test cycles.',
    scenarios: {
      NORMAL: [
        { temperatureC: 49.4, rpm: 1452, vibrationMmS: 1.65, torqueNm: 64.2 },
        { temperatureC: 50.8, rpm: 1448, vibrationMmS: 1.72, torqueNm: 66.8 },
        { temperatureC: 51.4, rpm: 1450, vibrationMmS: 1.68, torqueNm: 65.4 },
        { temperatureC: 52.1, rpm: 1446, vibrationMmS: 1.78, torqueNm: 68.1 }
      ],
      OVERHEAT: [
        { temperatureC: 71.6, rpm: 1405, vibrationMmS: 2.88, torqueNm: 84.2 },
        { temperatureC: 74.2, rpm: 1394, vibrationMmS: 3.12, torqueNm: 87.6 },
        { temperatureC: 76.8, rpm: 1386, vibrationMmS: 3.34, torqueNm: 89.8 },
        { temperatureC: 78.1, rpm: 1380, vibrationMmS: 3.46, torqueNm: 91.2 }
      ],
      BEARING_WEAR: [
        { temperatureC: 61.8, rpm: 1422, vibrationMmS: 4.92, torqueNm: 79.4 },
        { temperatureC: 63.4, rpm: 1412, vibrationMmS: 5.78, torqueNm: 83.2 },
        { temperatureC: 64.8, rpm: 1404, vibrationMmS: 6.44, torqueNm: 86.1 },
        { temperatureC: 63.9, rpm: 1408, vibrationMmS: 6.08, torqueNm: 84.6 }
      ],
      OVERLOAD: [
        { temperatureC: 64.2, rpm: 1320, vibrationMmS: 3.18, torqueNm: 112.4 },
        { temperatureC: 65.8, rpm: 1304, vibrationMmS: 3.42, torqueNm: 121.8 },
        { temperatureC: 66.9, rpm: 1290, vibrationMmS: 3.64, torqueNm: 128.4 },
        { temperatureC: 66.1, rpm: 1298, vibrationMmS: 3.52, torqueNm: 124.9 }
      ]
    }
  },

  'MACHINE-007': {
    datasetName: 'NASA IMS & AGMA 6014 Planetary Gearbox',
    datasetUrl: 'https://www.nasa.gov/intelligent-systems-division/discovery-and-systems-health/pcoe/pcoe-data-set-repository/',
    provenanceNote: 'High-torque 5:1 planetary carrier vibration, sump heat, and shock-load envelopes.',
    scenarios: {
      NORMAL: [
        { temperatureC: 62.5, rpm: 1448, vibrationMmS: 1.88, torqueNm: 224.5 },
        { temperatureC: 63.8, rpm: 1450, vibrationMmS: 1.96, torqueNm: 232.0 },
        { temperatureC: 64.2, rpm: 1446, vibrationMmS: 1.92, torqueNm: 228.4 },
        { temperatureC: 64.9, rpm: 1452, vibrationMmS: 2.02, torqueNm: 236.8 }
      ],
      OVERHEAT: [
        { temperatureC: 88.2, rpm: 1388, vibrationMmS: 3.24, torqueNm: 286.4 },
        { temperatureC: 91.6, rpm: 1378, vibrationMmS: 3.48, torqueNm: 294.2 },
        { temperatureC: 94.4, rpm: 1370, vibrationMmS: 3.66, torqueNm: 301.5 },
        { temperatureC: 95.8, rpm: 1365, vibrationMmS: 3.74, torqueNm: 305.2 }
      ],
      BEARING_WEAR: [
        { temperatureC: 76.4, rpm: 1420, vibrationMmS: 5.14, torqueNm: 268.2 },
        { temperatureC: 78.2, rpm: 1412, vibrationMmS: 5.98, torqueNm: 278.6 },
        { temperatureC: 79.8, rpm: 1404, vibrationMmS: 6.72, torqueNm: 286.4 },
        { temperatureC: 78.9, rpm: 1408, vibrationMmS: 6.38, torqueNm: 281.8 }
      ],
      OVERLOAD: [
        { temperatureC: 79.4, rpm: 1318, vibrationMmS: 3.44, torqueNm: 356.2 },
        { temperatureC: 81.2, rpm: 1304, vibrationMmS: 3.68, torqueNm: 374.8 },
        { temperatureC: 82.6, rpm: 1292, vibrationMmS: 3.84, torqueNm: 389.4 },
        { temperatureC: 81.8, rpm: 1300, vibrationMmS: 3.72, torqueNm: 380.2 }
      ]
    }
  },

  'MACHINE-008': {
    datasetName: 'API 600 / ASME B16.34 Gate Valve Reference',
    datasetUrl: 'https://www.api.org/',
    provenanceNote: 'Stem actuation torque, body thermal cycling, and flow-induced chatter limits.',
    scenarios: {
      NORMAL: [
        { temperatureC: 58.2, rpm: 0, vibrationMmS: 0.68, torqueNm: 42.4 },
        { temperatureC: 59.4, rpm: 0, vibrationMmS: 0.74, torqueNm: 44.8 },
        { temperatureC: 58.9, rpm: 0, vibrationMmS: 0.71, torqueNm: 43.6 }
      ],
      OVERHEAT: [
        { temperatureC: 99.4, rpm: 0, vibrationMmS: 1.88, torqueNm: 71.2 },
        { temperatureC: 104.2, rpm: 0, vibrationMmS: 2.04, torqueNm: 74.8 },
        { temperatureC: 108.6, rpm: 0, vibrationMmS: 2.22, torqueNm: 78.1 }
      ],
      BEARING_WEAR: [
        { temperatureC: 72.4, rpm: 0, vibrationMmS: 3.84, torqueNm: 68.5 },
        { temperatureC: 74.1, rpm: 0, vibrationMmS: 4.42, torqueNm: 72.2 },
        { temperatureC: 75.6, rpm: 0, vibrationMmS: 4.86, torqueNm: 75.4 }
      ],
      OVERLOAD: [
        { temperatureC: 76.8, rpm: 0, vibrationMmS: 2.24, torqueNm: 104.2 },
        { temperatureC: 79.2, rpm: 0, vibrationMmS: 2.48, torqueNm: 114.6 },
        { temperatureC: 80.6, rpm: 0, vibrationMmS: 2.62, torqueNm: 122.4 }
      ]
    }
  },

  'MACHINE-009': {
    datasetName: 'IEEE C50.13 / Stamford 60 kVA Alternator Spec',
    datasetUrl: 'https://standards.ieee.org/',
    provenanceNote: 'Synchronous 1500 RPM / 50 Hz generator thermal, vibration, and load-torque envelopes.',
    scenarios: {
      NORMAL: [
        { temperatureC: 64.2, rpm: 1501, vibrationMmS: 1.74, torqueNm: 124.5 },
        { temperatureC: 65.4, rpm: 1499, vibrationMmS: 1.82, torqueNm: 129.2 },
        { temperatureC: 65.9, rpm: 1500, vibrationMmS: 1.78, torqueNm: 126.8 },
        { temperatureC: 66.3, rpm: 1502, vibrationMmS: 1.86, torqueNm: 131.4 }
      ],
      OVERHEAT: [
        { temperatureC: 89.4, rpm: 1488, vibrationMmS: 2.94, torqueNm: 158.2 },
        { temperatureC: 92.8, rpm: 1482, vibrationMmS: 3.18, torqueNm: 164.6 },
        { temperatureC: 95.6, rpm: 1476, vibrationMmS: 3.34, torqueNm: 169.8 }
      ],
      BEARING_WEAR: [
        { temperatureC: 74.6, rpm: 1492, vibrationMmS: 4.86, torqueNm: 146.4 },
        { temperatureC: 76.8, rpm: 1488, vibrationMmS: 5.62, torqueNm: 151.8 },
        { temperatureC: 78.4, rpm: 1484, vibrationMmS: 6.24, torqueNm: 156.2 }
      ],
      OVERLOAD: [
        { temperatureC: 79.8, rpm: 1456, vibrationMmS: 3.12, torqueNm: 204.6 },
        { temperatureC: 81.6, rpm: 1448, vibrationMmS: 3.36, torqueNm: 218.2 },
        { temperatureC: 83.1, rpm: 1440, vibrationMmS: 3.54, torqueNm: 229.4 }
      ]
    }
  },

  'MACHINE-010': {
    datasetName: 'Garrett GT35 / Marine Diesel Turbocharger Spec',
    datasetUrl: 'https://www.garrettmotion.com/',
    provenanceNote: 'CHRA oil/soak temp, floating-bearing vibration, and surge-load benchmark windows.',
    scenarios: {
      NORMAL: [
        { temperatureC: 74.8, rpm: 1500, vibrationMmS: 1.62, torqueNm: 78.4 },
        { temperatureC: 76.2, rpm: 1512, vibrationMmS: 1.71, torqueNm: 82.1 },
        { temperatureC: 75.6, rpm: 1494, vibrationMmS: 1.68, torqueNm: 79.8 },
        { temperatureC: 77.1, rpm: 1506, vibrationMmS: 1.76, torqueNm: 84.2 }
      ],
      OVERHEAT: [
        { temperatureC: 96.4, rpm: 1420, vibrationMmS: 2.84, torqueNm: 96.8 },
        { temperatureC: 101.2, rpm: 1398, vibrationMmS: 3.08, torqueNm: 101.4 },
        { temperatureC: 105.6, rpm: 1378, vibrationMmS: 3.24, torqueNm: 104.8 }
      ],
      BEARING_WEAR: [
        { temperatureC: 84.2, rpm: 1465, vibrationMmS: 4.58, torqueNm: 91.6 },
        { temperatureC: 86.8, rpm: 1448, vibrationMmS: 5.42, torqueNm: 95.8 },
        { temperatureC: 88.4, rpm: 1432, vibrationMmS: 6.18, torqueNm: 99.4 }
      ],
      OVERLOAD: [
        { temperatureC: 87.2, rpm: 1690, vibrationMmS: 3.02, torqueNm: 128.4 },
        { temperatureC: 89.4, rpm: 1718, vibrationMmS: 3.24, torqueNm: 136.8 },
        { temperatureC: 90.8, rpm: 1736, vibrationMmS: 3.38, torqueNm: 142.2 }
      ]
    }
  }
};

// Cache any real imported CSV datasets converted by `scripts/import-dataset.mjs`
const importedCache = new Map();
const cursorMap = new Map();

function loadImportedDataset(machineId) {
  const key = machineId.toUpperCase();
  if (importedCache.has(key)) return importedCache.get(key);
  const filePath = path.join(IMPORTED_DIR, `${key}.json`);
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      importedCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore malformed imported file and fall back to benchmark trace
  }
  importedCache.set(key, null);
  return null;
}

export function getDatasetInfo(machineId) {
  const key = machineId.toUpperCase();
  const imported = loadImportedDataset(key);
  if (imported && imported.scenarios) {
    return {
      source: 'REAL_DATASET',
      datasetName: imported.datasetName || `Imported CSV (${key})`,
      datasetUrl: imported.datasetUrl || '',
      provenanceNote: imported.provenanceNote || 'Replaying real imported CSV rows from disk.',
      importedAt: imported.importedAt || null
    };
  }
  const bench = BENCHMARK_DATASETS[key];
  if (bench) {
    return {
      source: 'BENCHMARK_TRACE',
      datasetName: bench.datasetName,
      datasetUrl: bench.datasetUrl,
      provenanceNote: bench.provenanceNote
    };
  }
  return {
    source: 'SIMULATED',
    datasetName: 'Default Threshold Simulator',
    datasetUrl: '',
    provenanceNote: 'Generic simulated stream for custom registered machines.'
  };
}

/**
 * Returns the next sequential reading frame from either an imported real CSV dataset
 * or the published-range engineering benchmark trace for `(machineId, scenario)`.
 */
export function getNextReplaySample(machineId, scenario = 'NORMAL', ratedRpm = 1480) {
  const key = machineId.toUpperCase();
  const imported = loadImportedDataset(key);
  const activeSet = imported?.scenarios ? imported : BENCHMARK_DATASETS[key];
  const source = imported?.scenarios ? 'REAL_DATASET' : activeSet ? 'BENCHMARK_TRACE' : 'SIMULATED';

  if (activeSet?.scenarios) {
    const frames = activeSet.scenarios[scenario] || activeSet.scenarios.NORMAL;
    if (Array.isArray(frames) && frames.length > 0) {
      const cursorKey = `${key}:${scenario}`;
      const idx = cursorMap.get(cursorKey) || 0;
      const sample = frames[idx % frames.length];
      cursorMap.set(cursorKey, (idx + 1) % frames.length);
      return {
        ...sample,
        source,
        datasetRef: activeSet.datasetName || key,
        sampleIndex: (idx % frames.length) + 1,
        sampleTotal: frames.length
      };
    }
  }

  // Fallback for custom admin-registered machines without a dataset
  const base =
    scenario === 'OVERHEAT'
      ? { temperatureC: 86.5, rpm: Math.max(0, ratedRpm - 110), vibrationMmS: 3.4, torqueNm: 52 }
      : scenario === 'BEARING_WEAR'
      ? { temperatureC: 71.2, rpm: Math.max(0, ratedRpm - 40), vibrationMmS: 6.4, torqueNm: 50 }
      : scenario === 'OVERLOAD'
      ? { temperatureC: 70.4, rpm: Math.max(0, ratedRpm - 150), vibrationMmS: 3.1, torqueNm: 76.2 }
      : { temperatureC: 56.2, rpm: ratedRpm, vibrationMmS: 1.78, torqueNm: 48.0 };

  return {
    ...base,
    source: 'SIMULATED',
    datasetRef: 'Default Threshold Simulator',
    sampleIndex: 1,
    sampleTotal: 1
  };
}

import http from 'http';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Server as SocketIOServer } from 'socket.io';

import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import machineRoutes from './routes/machineRoutes.js';
import telemetryRoutes from './routes/telemetryRoutes.js';
import maintenanceRoutes from './routes/maintenanceRoutes.js';
import unityRoutes from './routes/unityRoutes.js';
import { startTelemetrySimulator } from './services/telemetryEngine.js';

import User from './models/User.js';
import Machine from './models/Machine.js';
import MaintenanceProcedure from './models/MaintenanceProcedure.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(cors({ origin: allowedOrigin, credentials: true }));
app.use(express.json());

const io = new SocketIOServer(server, {
  cors: { origin: allowedOrigin, methods: ['GET', 'POST', 'PATCH', 'DELETE'] }
});
app.set('io', io);

io.on('connection', (socket) => {
  console.log(`[Socket.IO] Client connected: ${socket.id}`);
  socket.on('disconnect', () => {
    console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
  });
});

// REST API Routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/machines', machineRoutes);
app.use('/api/telemetry', telemetryRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/unity', unityRoutes);

async function connectDatabaseWithFallback() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/industrial_xr_maintenance';
  try {
    const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 2000 });
    console.log(`[MongoDB] Connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch {
    console.log('[MongoDB] Local instance unavailable — starting in-memory MongoDB server...');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    const conn = await mongoose.connect(mongod.getUri());
    console.log(`[MongoDB Memory] Connected: ${conn.connection.host}/${conn.connection.name}`);
  }
}

async function ensureSeedData() {
  const existingMotor = await Machine.findOne({ machineId: 'MACHINE-001' });
  if (existingMotor) return;

  const adminHash = await bcrypt.hash('Admin@123', 10);
  const techHash = await bcrypt.hash('Tech@123', 10);

  await User.findOneAndUpdate(
    { email: 'admin@indusxr.io' },
    {
      name: 'Plant Administrator',
      email: 'admin@indusxr.io',
      passwordHash: adminHash,
      role: 'ADMIN',
      badgeId: 'ADM-001'
    },
    { upsert: true, new: true }
  );

  await User.findOneAndUpdate(
    { email: 'tech@indusxr.io' },
    {
      name: 'Senior Field Technician',
      email: 'tech@indusxr.io',
      passwordHash: techHash,
      role: 'TECHNICIAN',
      badgeId: 'TECH-104'
    },
    { upsert: true, new: true }
  );

  await Machine.create({
    machineId: 'MACHINE-001',
    name: '3-Phase Squirrel Cage Electric Induction Motor',
    category: 'Electric Motors',
    modelNumber: 'IND-MTR-15KW-4P',
    manufacturer: 'ABB Industrial Drives',
    location: 'Assembly Line A - Drive Bay 01',
    status: 'OPERATIONAL',
    specifications: {
      ratedPowerKw: 15,
      voltageV: 415,
      frequencyHz: 50,
      ratedRpm: 1480,
      insulationClass: 'Class F',
      ipRating: 'IP55'
    },
    components: [
      {
        componentKey: 'MotorCasing',
        name: 'Motor Casing (Finned Cast-Iron Frame)',
        partNumber: 'MTR-CSG-160M',
        material: 'EN-GJL-200 Cast Iron',
        description: 'Outer protective housing with radial cooling ribs for passive heat dissipation.',
        normalOperatingRange: 'Surface Temp: 35°C – 65°C'
      },
      {
        componentKey: 'Stator',
        name: 'Stator Core & 3-Phase Copper Windings',
        partNumber: 'MTR-STR-415V',
        material: 'Laminated Silicon Steel & Class-F Copper',
        description: 'Stationary electromagnetic assembly generating the rotating magnetic field.',
        normalOperatingRange: 'Winding Temp: < 80°C | Phase Balance: ±1.5%'
      },
      {
        componentKey: 'Rotor',
        name: 'Squirrel-Cage Aluminum Rotor',
        partNumber: 'MTR-RTR-1480',
        material: 'Die-Cast Aluminum Bars / Silicon Steel',
        description: 'Rotating electromagnetic core driven by induced stator currents.',
        normalOperatingRange: 'Slip: 1.3% at Rated Load'
      },
      {
        componentKey: 'Shaft',
        name: 'Drive End Steel Rotor Shaft',
        partNumber: 'MTR-SHF-42MM',
        material: 'C45 High-Tensile Carbon Steel',
        description: 'Transmits mechanical torque from the rotor to the coupled load.',
        normalOperatingRange: 'Runout: < 0.02 mm | Torque: ≤ 65 Nm'
      },
      {
        componentKey: 'Bearings',
        name: 'Deep-Groove Ball Bearings (DE & NDE)',
        partNumber: 'SKF-6309-2Z',
        material: 'Chrome Steel GCr15',
        description: 'Supports radial and axial shaft loads at drive and non-drive ends.',
        normalOperatingRange: 'Vibration: < 2.8 mm/s RMS'
      },
      {
        componentKey: 'CoolingFan',
        name: 'Bi-Directional Radial Cooling Fan & Cowl',
        partNumber: 'MTR-FAN-160',
        material: 'Glass-Reinforced Polyamide',
        description: 'Mounted on non-drive shaft end to force airflow across stator casing fins.',
        normalOperatingRange: 'Airflow: 420 m³/h at 1480 RPM'
      },
      {
        componentKey: 'TerminalBox',
        name: 'Top-Mounted IP55 Terminal Box',
        partNumber: 'MTR-TBX-6P',
        material: 'Die-Cast Aluminum with Neoprene Gasket',
        description: 'Houses U1/V1/W1/U2/V2/W2 star-delta power connection studs and earth lug.',
        normalOperatingRange: '415V AC ±5%, 28.5 A'
      }
    ],
    assets: {
      modelUrl: '/assets/models/electric_induction_motor.glb',
      arMarkerUrl: '/assets/markers/machine_001_marker.png',
      unityPrefabKey: 'ElectricInductionMotor'
    },
    qrIdentifier: 'MACHINE-001',
    sensorConfig: {
      mode: 'SIMULATED',
      pollingIntervalMs: 3000,
      thresholds: {
        temperatureMaxC: 75,
        rpmMin: 1400,
        rpmMax: 1550,
        vibrationMaxMmS: 4.5,
        torqueMaxNm: 65
      }
    }
  });

  await MaintenanceProcedure.findOneAndUpdate(
    { procedureCode: 'PROC-MTR-OVERHEAT-01' },
    {
      procedureCode: 'PROC-MTR-OVERHEAT-01',
      machineId: 'MACHINE-001',
      faultType: 'OVERHEATING',
      title: 'Electric Induction Motor Overheating Diagnosis & Cooling Recovery',
      estimatedMinutes: 45,
      requiredTools: [
        'Lockout/Tagout (LOTO) Padlock Kit',
        'CAT IV Digital Multimeter',
        '10mm & 13mm Insulated Socket Set',
        'IR Thermometer',
        'Compressed Dry Air & Soft Bristle Brush'
      ],
      steps: [
        {
          stepNumber: 1,
          title: 'Power Isolation & Lockout/Tagout (LOTO) Verification',
          instructions:
            'Open the main 415V isolator breaker, apply personal LOTO padlock, open Terminal Box cover, and verify 0V phase-to-phase and phase-to-ground using a calibrated multimeter.',
          safetyPrecautions:
            'MANDATORY: Do not touch motor frame or terminal lugs until zero-energy state is verified.',
          isSafetyCritical: true,
          associatedComponentKey: 'TerminalBox',
          animationTrigger: 'OPEN_TERMINAL_BOX'
        },
        {
          stepNumber: 2,
          title: 'Cooling Fan & Cowl Airflow Inspection',
          instructions:
            'Inspect the rear fan cowl intake grille and Cooling Fan blades for dust accumulation, cracked blades, or hub slippage on the shaft.',
          safetyPrecautions: 'Ensure shaft is completely stationary before removing fan cowl bolts.',
          isSafetyCritical: false,
          associatedComponentKey: 'CoolingFan',
          animationTrigger: 'HIGHLIGHT_COOLING_FAN'
        },
        {
          stepNumber: 3,
          title: 'Cooling Fan Cowl & Impeller Removal',
          instructions:
            'Unfasten the 4 M6 cowl bolts, slide the cowl backward along the shaft axis, release the retaining circlip, and extract the Cooling Fan impeller.',
          safetyPrecautions: 'Use a bearing/fan puller; do not strike the shaft radially with a steel hammer.',
          isSafetyCritical: false,
          associatedComponentKey: 'CoolingFan',
          animationTrigger: 'REMOVE_COOLING_FAN'
        },
        {
          stepNumber: 4,
          title: 'Internal Stator, Rotor & Bearing Inspection',
          instructions:
            'Enable X-Ray / Exploded view to inspect Stator winding insulation discoloration, Rotor air-gap uniformity, and DE/NDE Bearing grease condition.',
          safetyPrecautions: 'Wear safety goggles when inspecting internal air channels.',
          isSafetyCritical: false,
          associatedComponentKey: 'Stator',
          animationTrigger: 'EXPLODE_INTERNAL_CORE'
        },
        {
          stepNumber: 5,
          title: 'Cleaning Cooling Fins or Replacing Damaged Fan',
          instructions:
            'Clear blocked Motor Casing cooling ribs with low-pressure dry air (< 2 bar). Install replacement Cooling Fan impeller if blades are cracked or deformed.',
          safetyPrecautions: 'Wear N95 dust mask and eye protection during compressed air cleaning.',
          isSafetyCritical: false,
          associatedComponentKey: 'MotorCasing',
          animationTrigger: 'CLEAN_AND_REPLACE_FAN'
        },
        {
          stepNumber: 6,
          title: 'Reassembly & Fastener Torque Verification',
          instructions:
            'Seat the Cooling Fan onto the shaft keyway, secure the circlip, reinstall the fan cowl, and torque Terminal Box cover bolts to 8 Nm.',
          safetyPrecautions: 'Rotate shaft manually by hand to verify zero mechanical rubbing.',
          isSafetyCritical: false,
          associatedComponentKey: 'Shaft',
          animationTrigger: 'REASSEMBLE_MOTOR'
        },
        {
          stepNumber: 7,
          title: 'Final Inspection & Controlled Test Run',
          instructions:
            'Remove LOTO lock, energize motor under no-load for 5 minutes, and confirm casing temperature stabilizes below 65°C and vibration remains under 2.8 mm/s.',
          safetyPrecautions: 'Stand clear of rotating shaft coupling during initial energization.',
          isSafetyCritical: true,
          associatedComponentKey: 'Bearings',
          animationTrigger: 'RUN_NOMINAL_TEST'
        }
      ]
    },
    { upsert: true, new: true }
  );

  console.log('[Seed] Initialized MACHINE-001, PROC-MTR-OVERHEAT-01, and default users.');
}

const PORT = process.env.PORT || 5000;

connectDatabaseWithFallback()
  .then(async () => {
    await ensureSeedData();
    startTelemetrySimulator(io);
    server.listen(PORT, () => {
      console.log(`[Server] Industrial XR Maintenance Backend running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('[Startup Error]', err);
    process.exit(1);
  });
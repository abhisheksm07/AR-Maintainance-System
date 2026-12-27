import http from 'http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
import { getJwtSecret, getUnityLaunchSecret } from './middleware/authMiddleware.js';

import User from './models/User.js';
import Machine from './models/Machine.js';
import MaintenanceProcedure from './models/MaintenanceProcedure.js';
import TroubleshootGuide from './models/TroubleshootGuide.js';
import { MACHINE_CATALOG, PROCEDURE_CATALOG } from './seed/machineCatalogData.js';
import { TROUBLESHOOT_GUIDE_CATALOG } from './seed/troubleshootCatalogData.js';

dotenv.config();

// Fail fast in production when required signing secrets are missing.
getJwtSecret();
getUnityLaunchSecret();

const app = express();
const server = http.createServer(app);
const serverDir = path.dirname(fileURLToPath(import.meta.url));
const frontendPublicDir = path.resolve(serverDir, '../../frontend/public');

const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(cors({ origin: allowedOrigin, credentials: true }));
app.use(express.json());

// Public 3D assets and the lightweight viewer embedded by IndusXR Field mobile.
// Only these static directories are exposed; env/config files are never served.
app.use('/assets', express.static(path.join(frontendPublicDir, 'assets'), { maxAge: '1h' }));
app.use(
  '/mobile-viewer',
  express.static(path.join(frontendPublicDir, 'mobile-viewer'), { maxAge: '1h' })
);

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
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const techHash = await bcrypt.hash('Tech@123', 10);

  await User.updateOne(
    { email: 'admin@indusxr.io' },
    {
      $setOnInsert: {
        name: 'Plant Administrator',
        email: 'admin@indusxr.io',
        passwordHash: adminHash,
        role: 'ADMIN',
        badgeId: 'ADM-001'
      }
    },
    { upsert: true }
  );

  await User.updateOne(
    { email: 'tech@indusxr.io' },
    {
      $setOnInsert: {
        name: 'Senior Field Technician',
        email: 'tech@indusxr.io',
        passwordHash: techHash,
        role: 'TECHNICIAN',
        badgeId: 'TECH-104'
      }
    },
    { upsert: true }
  );

  for (const machine of MACHINE_CATALOG) {
    await Machine.findOneAndUpdate({ machineId: machine.machineId }, machine, {
      upsert: true,
      new: true
    });
  }

  for (const proc of PROCEDURE_CATALOG) {
    await MaintenanceProcedure.findOneAndUpdate({ procedureCode: proc.procedureCode }, proc, {
      upsert: true,
      new: true
    });
  }

  for (const guide of TROUBLESHOOT_GUIDE_CATALOG) {
    await TroubleshootGuide.findOneAndUpdate({ guideCode: guide.guideCode }, guide, {
      upsert: true,
      new: true
    });
  }

  console.log(
    `[Seed] Initialized ${MACHINE_CATALOG.length} machines, ${PROCEDURE_CATALOG.length} procedures, ${TROUBLESHOOT_GUIDE_CATALOG.length} troubleshoot guides, and default users.`
  );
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
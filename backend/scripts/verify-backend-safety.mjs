import assert from 'node:assert/strict';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

import Machine from '../src/models/Machine.js';
import MaintenanceProcedure from '../src/models/MaintenanceProcedure.js';
import MaintenanceHistory from '../src/models/MaintenanceHistory.js';
import FaultRecord from '../src/models/FaultRecord.js';
import User from '../src/models/User.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '..');

const TEST_JWT_SECRET = 'contract-test-jwt-secret-9f4c2a';
const TEST_UNITY_SECRET = 'contract-test-unity-secret-7b1d3e';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function buildEnv(port, mongoUri, overrides = {}, unset = []) {
  const env = {
    ...process.env,
    PORT: String(port),
    MONGO_URI: mongoUri,
    NODE_ENV: 'development',
    JWT_SECRET: TEST_JWT_SECRET,
    UNITY_LAUNCH_SECRET: TEST_UNITY_SECRET,
    CLIENT_ORIGIN: 'http://localhost:5173',
    ...overrides
  };
  for (const key of unset) delete env[key];
  return env;
}

async function waitForHealth(baseUrl, child, logs, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Server exited before becoming healthy (code ${child.exitCode}).\n${logs.join('')}`);
    }
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.status === 200) {
        const data = await res.json();
        if (data.database === 'CONNECTED') return;
      }
    } catch {
      // Keep polling until timeout.
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Timed out waiting for server health.\n${logs.join('')}`);
}

async function startServer(mongoUri, { overrides = {}, unset = [] } = {}) {
  const port = await getFreePort();
  const logs = [];
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: backendDir,
    env: buildEnv(port, mongoUri, overrides, unset),
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', (chunk) => logs.push(String(chunk)));
  child.stderr.on('data', (chunk) => logs.push(String(chunk)));
  const baseUrl = `http://127.0.0.1:${port}`;
  await waitForHealth(baseUrl, child, logs);
  return { child, baseUrl, logs };
}

async function stopServer(server) {
  if (!server?.child || server.child.exitCode !== null) return;
  server.child.kill();
  await Promise.race([
    once(server.child, 'exit'),
    new Promise((resolve) => setTimeout(resolve, 5000))
  ]);
  if (server.child.exitCode === null) {
    server.child.kill('SIGKILL');
    await Promise.race([
      once(server.child, 'exit'),
      new Promise((resolve) => setTimeout(resolve, 2000))
    ]);
  }
}

async function runExpectFailure(mongoUri, envOverrides, unset = []) {
  const port = await getFreePort();
  const logs = [];
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: backendDir,
    env: buildEnv(port, mongoUri, envOverrides, unset),
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', (chunk) => logs.push(String(chunk)));
  child.stderr.on('data', (chunk) => logs.push(String(chunk)));
  const exit = await Promise.race([
    once(child, 'exit').then(([code]) => ({ exited: true, code })),
    new Promise((resolve) => setTimeout(() => resolve({ exited: false }), 8000))
  ]);
  if (!exit.exited) {
    child.kill();
    await Promise.race([once(child, 'exit'), new Promise((resolve) => setTimeout(resolve, 2000))]);
  }
  return { ...exit, logs: logs.join('') };
}

async function api(baseUrl, method, endpoint, { token, body, headers = {} } = {}) {
  const response = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { status: response.status, data };
}

function makeMachineDoc(machineId) {
  return {
    machineId,
    name: `Test Machine ${machineId}`,
    category: 'Test Rig',
    modelNumber: 'T-100',
    manufacturer: 'IndusXR QA',
    location: 'Test Bay',
    specifications: {
      ratedPowerKw: 7.5,
      voltageV: 415,
      frequencyHz: 50,
      ratedRpm: 1480,
      insulationClass: 'Class F',
      ipRating: 'IP55'
    },
    components: [{ componentKey: 'Bearing', name: 'Bearing', partNumber: 'BRG-1', description: 'Test bearing' }],
    qrIdentifier: machineId,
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
  };
}

function makeProcedureDoc(procedureCode, machineId) {
  return {
    procedureCode,
    machineId,
    faultType: 'GENERAL_INSPECTION',
    title: `${machineId} Contract Test Procedure`,
    estimatedMinutes: 10,
    requiredTools: ['LOTO kit'],
    steps: [
      {
        stepNumber: 1,
        title: 'Isolate & LOTO',
        instructions: 'Isolate power and verify zero energy.',
        safetyPrecautions: 'MANDATORY LOTO verification.',
        isSafetyCritical: true,
        associatedComponentKey: 'Bearing'
      },
      {
        stepNumber: 2,
        title: 'Inspect bearing',
        instructions: 'Inspect bearing condition.',
        safetyPrecautions: 'Keep hands clear.',
        isSafetyCritical: false,
        associatedComponentKey: 'Bearing'
      },
      {
        stepNumber: 3,
        title: 'Verify and restore',
        instructions: 'Verify nominal operation and restore power.',
        safetyPrecautions: 'Confirm guards installed.',
        isSafetyCritical: false,
        associatedComponentKey: 'Bearing'
      }
    ]
  };
}

async function createFixture(machineId, procedureCode = `PROC-${machineId}-A`) {
  await Machine.create(makeMachineDoc(machineId));
  await MaintenanceProcedure.create(makeProcedureDoc(procedureCode, machineId));
  return procedureCode;
}

async function login(baseUrl, email, password) {
  const res = await api(baseUrl, 'POST', '/api/auth/login', { body: { email, password } });
  assert.equal(res.status, 200, `login failed for ${email}: ${JSON.stringify(res.data)}`);
  return res.data;
}

async function activeSession(baseUrl, token, machineId) {
  const res = await api(
    baseUrl,
    'GET',
    `/api/maintenance/sessions/active?machineId=${encodeURIComponent(machineId)}`,
    { token }
  );
  assert.equal(res.status, 200, `active lookup failed: ${JSON.stringify(res.data)}`);
  return res.data.session;
}

async function passSteps(baseUrl, token, sessionId, stepNumbers, safetyByStep = {}) {
  let last = null;
  for (const stepNumber of stepNumbers) {
    const res = await api(baseUrl, 'PATCH', `/api/maintenance/sessions/${sessionId}/step`, {
      token,
      body: {
        stepNumber,
        safetyVerified: safetyByStep[stepNumber] ?? true
      }
    });
    assert.equal(res.status, 200, `step ${stepNumber} failed: ${JSON.stringify(res.data)}`);
    last = res.data.session;
  }
  return last;
}

async function addFault(machineId, { severity = 'WARNING', componentKey = 'Bearing', resolved = false } = {}) {
  return FaultRecord.create({
    machineId,
    faultType: `${severity}_TEST_FAULT`,
    severity,
    parameterName: 'temperatureC',
    observedValue: 90,
    thresholdValue: 75,
    affectedComponentKey: componentKey,
    recommendedGuideCode: 'GUIDE-TEST',
    recommendedProcedureCode: `PROC-${machineId}-A`,
    resolved
  });
}

async function main() {
  const mongod = await MongoMemoryServer.create();
  const mongoUri = mongod.getUri();
  await mongoose.connect(mongoUri);

  let devServer = null;
  let prodServer = null;

  try {
    devServer = await startServer(mongoUri);

    // --- Startup and public/read surfaces ---
    {
      const health = await api(devServer.baseUrl, 'GET', '/api/health');
      assert.equal(health.status, 200);
      assert.equal(health.data.database, 'CONNECTED');

      const devSession = await api(devServer.baseUrl, 'GET', '/api/unity/latest-dev-session');
      assert.equal(devSession.status, 200);
      assert.ok(devSession.data.launchToken, 'latest-dev-session should issue a dev token');
    }

    // --- Authentication, registration role, and write protection ---
    const admin = await login(devServer.baseUrl, 'admin@indusxr.io', 'Admin@123');
    const tech = await login(devServer.baseUrl, 'tech@indusxr.io', 'Tech@123');
    const adminToken = admin.token;
    const techToken = tech.token;

    const registeredAdminAttempt = await api(devServer.baseUrl, 'POST', '/api/auth/register', {
      body: {
        name: 'Self Service',
        email: 'selfservice@example.com',
        password: 'Passw0rd!',
        badgeId: 'SELF-1',
        role: 'ADMIN'
      }
    });
    assert.equal(registeredAdminAttempt.status, 201);
    assert.equal(registeredAdminAttempt.data.user.role, 'TECHNICIAN');
    const secondTech = registeredAdminAttempt.data;

    {
      const unauthChecks = [
        ['POST', '/api/maintenance/sessions', { machineId: 'MACHINE-001', procedureCode: 'PROC-MTR-OVERHEAT-01' }],
        ['PATCH', '/api/maintenance/sessions/000000000000000000000001/step', { stepNumber: 1 }],
        ['PATCH', '/api/maintenance/sessions/000000000000000000000001/abort', {}],
        ['GET', '/api/maintenance/sessions/active?machineId=MACHINE-001', undefined],
        ['POST', '/api/telemetry/MACHINE-001/simulate', { scenario: 'NORMAL' }],
        ['PATCH', '/api/telemetry/faults/000000000000000000000001/resolve', undefined],
        ['PATCH', '/api/telemetry/MACHINE-001/faults/resolve-component', { componentKey: 'Bearing' }],
        ['PATCH', '/api/machines/MACHINE-001/thresholds', { temperatureMaxC: 80 }]
      ];
      for (const [method, endpoint, body] of unauthChecks) {
        const res = await api(devServer.baseUrl, method, endpoint, { body });
        assert.equal(res.status, 401, `${method} ${endpoint} should require auth, got ${res.status}`);
      }
    }

    {
      const techThreshold = await api(
        devServer.baseUrl,
        'PATCH',
        '/api/machines/MACHINE-001/thresholds',
        { token: techToken, body: { temperatureMaxC: 81 } }
      );
      assert.equal(techThreshold.status, 403);
      const adminThreshold = await api(
        devServer.baseUrl,
        'PATCH',
        '/api/machines/MACHINE-001/thresholds',
        { token: adminToken, body: { temperatureMaxC: 82 } }
      );
      assert.equal(adminThreshold.status, 200);
      assert.equal(adminThreshold.data.machine.sensorConfig.thresholds.temperatureMaxC, 82);
    }

    // --- Dual-token component fault resolution and token-derived identity ---
    {
      await Machine.create(makeMachineDoc('COMP-1'));
      await Machine.create(makeMachineDoc('COMP-2'));

      const invalid = await api(
        devServer.baseUrl,
        'PATCH',
        '/api/telemetry/COMP-1/faults/resolve-component',
        { token: 'not-a-real-token', body: { componentKey: 'Bearing' } }
      );
      assert.equal(invalid.status, 401);

      const wrongMachineToken = jwt.sign(
        {
          machineId: 'COMP-2',
          mode: 'DIGITAL_TWIN',
          sessionId: new mongoose.Types.ObjectId().toString(),
          technicianName: 'Unity Wrong Machine',
          badgeId: 'U-000'
        },
        TEST_UNITY_SECRET,
        { expiresIn: '15m' }
      );
      const wrongMachine = await api(
        devServer.baseUrl,
        'PATCH',
        '/api/telemetry/COMP-1/faults/resolve-component',
        { token: wrongMachineToken, body: { componentKey: 'Bearing' } }
      );
      assert.equal(wrongMachine.status, 403);

      const badModeToken = jwt.sign(
        {
          machineId: 'COMP-1',
          mode: 'HACK_MODE',
          sessionId: new mongoose.Types.ObjectId().toString(),
          technicianName: 'Unity Bad Mode',
          badgeId: 'U-001'
        },
        TEST_UNITY_SECRET,
        { expiresIn: '15m' }
      );
      const badMode = await api(
        devServer.baseUrl,
        'PATCH',
        '/api/telemetry/COMP-1/faults/resolve-component',
        { token: badModeToken, body: { componentKey: 'Bearing' } }
      );
      assert.equal(badMode.status, 401);

      const unityToken = jwt.sign(
        {
          machineId: 'COMP-1',
          mode: 'AR',
          sessionId: new mongoose.Types.ObjectId().toString(),
          technicianName: 'Unity Token Tech',
          badgeId: 'U-77'
        },
        TEST_UNITY_SECRET,
        { expiresIn: '15m' }
      );
      await addFault('COMP-1', { severity: 'CRITICAL', componentKey: 'Bearing' });
      const unityResolve = await api(
        devServer.baseUrl,
        'PATCH',
        '/api/telemetry/COMP-1/faults/resolve-component',
        {
          token: unityToken,
          body: {
            componentKey: 'Bearing',
            technicianName: 'Spoofed Name',
            technicianBadgeId: 'SPOOF-1',
            executionMode: 'WEB',
            resolutionNotes: 'Unity resolved'
          }
        }
      );
      assert.equal(unityResolve.status, 200, JSON.stringify(unityResolve.data));
      assert.equal(unityResolve.data.auditRecord.technicianName, 'Unity Token Tech');
      assert.equal(unityResolve.data.auditRecord.technicianBadgeId, 'U-77');
      assert.equal(unityResolve.data.auditRecord.executionMode, 'UNITY_AR');

      await addFault('COMP-1', { severity: 'WARNING', componentKey: 'Stator' });
      const userResolve = await api(
        devServer.baseUrl,
        'PATCH',
        '/api/telemetry/COMP-1/faults/resolve-component',
        {
          token: techToken,
          body: {
            componentKey: 'Stator',
            technicianName: 'Spoofed Name',
            technicianBadgeId: 'SPOOF-1',
            executionMode: 'UNITY_VR',
            resolutionNotes: 'Web resolved'
          }
        }
      );
      assert.equal(userResolve.status, 200, JSON.stringify(userResolve.data));
      assert.equal(userResolve.data.auditRecord.technicianName, tech.user.name);
      assert.equal(userResolve.data.auditRecord.technicianBadgeId, tech.user.badgeId);
      assert.equal(userResolve.data.auditRecord.executionMode, 'WEB');
    }

    // --- Session creation, identity, ownership, safety gates, abort, completion ---
    await createFixture('SESS-1', 'PROC-SESS-1-A');
      await MaintenanceProcedure.create(makeProcedureDoc('PROC-SESS-1-B', 'SESS-1'));
    {
      const forgedCreate = await api(devServer.baseUrl, 'POST', '/api/maintenance/sessions', {
        token: techToken,
        body: {
          machineId: 'sess-1',
          procedureCode: 'PROC-SESS-1-A',
          technicianName: 'Forged Name',
          technicianBadgeId: 'FORGED-9',
          executionMode: 'MOBILE'
        }
      });
      assert.equal(forgedCreate.status, 201, JSON.stringify(forgedCreate.data));
      const session = forgedCreate.data.session;
      assert.equal(session.technicianName, tech.user.name);
      assert.equal(session.technicianBadgeId, tech.user.badgeId);
      assert.equal(session.executionMode, 'MOBILE');
      assert.equal(session.status, 'IN_PROGRESS');

      const active = await activeSession(devServer.baseUrl, techToken, 'SESS-1');
      assert.equal(active._id, session._id);

      const duplicate = await api(devServer.baseUrl, 'POST', '/api/maintenance/sessions', {
        token: techToken,
        body: { machineId: 'SESS-1', procedureCode: 'PROC-SESS-1-B', executionMode: 'MOBILE' }
      });
      assert.equal(duplicate.status, 409);
      assert.equal(duplicate.data.session._id, session._id);
      assert.equal(
        await MaintenanceHistory.countDocuments({ machineId: 'SESS-1', status: 'IN_PROGRESS' }),
        1
      );
      const machineAfterCreate = await Machine.findOne({ machineId: 'SESS-1' }).lean();
      assert.equal(machineAfterCreate.status, 'MAINTENANCE');
      assert.equal(String(machineAfterCreate.activeSessionId), session._id);

      const wrongProc = await api(devServer.baseUrl, 'POST', '/api/maintenance/sessions', {
        token: techToken,
        body: { machineId: 'SESS-1', procedureCode: 'PROC-SESS-1-B', executionMode: 'INVALID' }
      });
      assert.equal(wrongProc.status, 400);

      const otherStep = await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${session._id}/step`,
        { token: secondTech.token, body: { stepNumber: 1, safetyVerified: true } }
      );
      assert.equal(otherStep.status, 403);
      const otherAbort = await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${session._id}/abort`,
        { token: secondTech.token, body: {} }
      );
      assert.equal(otherAbort.status, 403);

      const skipSafety = await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${session._id}/step`,
        { token: techToken, body: { stepNumber: 2, safetyVerified: true } }
      );
      assert.equal(skipSafety.status, 403);

      const missingSafety = await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${session._id}/step`,
        { token: techToken, body: { stepNumber: 1, safetyVerified: false } }
      );
      assert.equal(missingSafety.status, 400);

      await passSteps(devServer.baseUrl, techToken, session._id, [1], { 1: true });

      const warningFault = await addFault('SESS-1', { severity: 'WARNING' });
      const abort = await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${session._id}/abort`,
        { token: techToken, body: {} }
      );
      assert.equal(abort.status, 200);
      assert.equal(abort.data.session.status, 'ABORTED');
      const afterAbortMachine = await Machine.findOne({ machineId: 'SESS-1' }).lean();
      assert.equal(afterAbortMachine.activeSessionId, null);
      assert.equal(afterAbortMachine.status, 'WARNING');
      const faultStillOpen = await FaultRecord.findById(warningFault._id).lean();
      assert.equal(faultStillOpen.resolved, false);

      const repeatAbort = await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${session._id}/abort`,
        { token: adminToken, body: {} }
      );
      assert.equal(repeatAbort.status, 200);
      assert.equal(repeatAbort.data.session.status, 'ABORTED');

      const stepOnAborted = await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${session._id}/step`,
        { token: techToken, body: { stepNumber: 2, safetyVerified: true } }
      );
      assert.equal(stepOnAborted.status, 409);
      const abortedAfter = await MaintenanceHistory.findById(session._id).lean();
      assert.equal(abortedAfter.status, 'ABORTED');
      assert.equal(abortedAfter.completedSteps.length, 1);

      // Completion with a legacy concurrent IN_PROGRESS row must not release faults/status.
      const secondSession = await api(devServer.baseUrl, 'POST', '/api/maintenance/sessions', {
        token: techToken,
        body: { machineId: 'SESS-1', procedureCode: 'PROC-SESS-1-A', executionMode: 'MOBILE' }
      });
      assert.equal(secondSession.status, 201);
      const s2 = secondSession.data.session;
      await passSteps(devServer.baseUrl, techToken, s2._id, [1, 2], { 1: true });

      const legacy = await MaintenanceHistory.create({
        machineId: 'SESS-1',
        procedureCode: 'PROC-SESS-1-A',
        technicianName: 'Legacy Tech',
        technicianBadgeId: 'LEG-1',
        executionMode: 'WEB',
        status: 'IN_PROGRESS',
        completedSteps: []
      });

      await api(devServer.baseUrl, 'POST', '/api/telemetry/SESS-1/simulate', {
        token: techToken,
        body: { scenario: 'OVERHEAT' }
      });

      const finalStep = await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${s2._id}/step`,
        { token: techToken, body: { stepNumber: 3, safetyVerified: true } }
      );
      assert.equal(finalStep.status, 200, JSON.stringify(finalStep.data));
      assert.equal(finalStep.data.session.status, 'COMPLETED');
      const machineAfterBlockedComplete = await Machine.findOne({ machineId: 'SESS-1' }).lean();
      assert.equal(machineAfterBlockedComplete.activeSessionId, null);
      assert.equal(machineAfterBlockedComplete.status, 'MAINTENANCE');
      const stillOpenFault = await FaultRecord.findById(warningFault._id).lean();
      assert.equal(stillOpenFault.resolved, false);

      const abortCompleted = await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${s2._id}/abort`,
        { token: techToken, body: {} }
      );
      assert.equal(abortCompleted.status, 409);

      const stepCompleted = await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${s2._id}/step`,
        { token: techToken, body: { stepNumber: 3, safetyVerified: true } }
      );
      assert.equal(stepCompleted.status, 409);

      // Aborting the remaining legacy row restores status from open faults.
      const abortLegacy = await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${legacy._id}/abort`,
        { token: adminToken, body: {} }
      );
      assert.equal(abortLegacy.status, 200);
      const restored = await Machine.findOne({ machineId: 'SESS-1' }).lean();
      // The OVERHEAT simulation above added a critical fault, so abort restores CRITICAL.
      assert.equal(restored.status, 'CRITICAL');

      // Normal completion with no other active row releases the machine and clears faults.
      const criticalFault = await addFault('SESS-1', { severity: 'CRITICAL' });
      const thirdSession = await api(devServer.baseUrl, 'POST', '/api/maintenance/sessions', {
        token: techToken,
        body: { machineId: 'SESS-1', procedureCode: 'PROC-SESS-1-A', executionMode: 'MOBILE' }
      });
      assert.equal(thirdSession.status, 201);
      const s3 = thirdSession.data.session;
      await passSteps(devServer.baseUrl, techToken, s3._id, [1, 2, 3], { 1: true });
      const machineAfterNormalComplete = await Machine.findOne({ machineId: 'SESS-1' }).lean();
      assert.equal(machineAfterNormalComplete.status, 'OPERATIONAL');
      assert.equal(machineAfterNormalComplete.activeSessionId, null);

      const remainingOpen = await FaultRecord.countDocuments({
        machineId: 'SESS-1',
        resolved: false
      });
      assert.equal(remainingOpen, 0);
      const telemetryAfter = await api(devServer.baseUrl, 'GET', '/api/telemetry/SESS-1');
      assert.equal(telemetryAfter.data.scenario, 'NORMAL');
    }

    // --- Concurrent create race, stale lock, and legacy duplicate handling ---
    await createFixture('RACE-1');
    {
      const requests = Array.from({ length: 5 }, () =>
        api(devServer.baseUrl, 'POST', '/api/maintenance/sessions', {
          token: techToken,
          body: { machineId: 'RACE-1', procedureCode: 'PROC-RACE-1-A', executionMode: 'MOBILE' }
        })
      );
      const results = await Promise.all(requests);
      const created = results.filter((r) => r.status === 201);
      const conflicts = results.filter((r) => r.status === 409);
      assert.equal(created.length, 1, `expected one 201, got ${results.map((r) => r.status)}`);
      assert.equal(conflicts.length, 4);
      assert.equal(
        await MaintenanceHistory.countDocuments({ machineId: 'RACE-1', status: 'IN_PROGRESS' }),
        1
      );
      const machine = await Machine.findOne({ machineId: 'RACE-1' }).lean();
      assert.equal(String(machine.activeSessionId), created[0].data.session._id);
    }

    await createFixture('STALE-1');
    {
      const create1 = await api(devServer.baseUrl, 'POST', '/api/maintenance/sessions', {
        token: techToken,
        body: { machineId: 'STALE-1', procedureCode: 'PROC-STALE-1-A', executionMode: 'MOBILE' }
      });
      assert.equal(create1.status, 201);
      const oldSessionId = create1.data.session._id;
      await MaintenanceHistory.deleteOne({ _id: oldSessionId });
      // Lock still points at a missing session and must be reclaimed.
      const create2 = await api(devServer.baseUrl, 'POST', '/api/maintenance/sessions', {
        token: techToken,
        body: { machineId: 'STALE-1', procedureCode: 'PROC-STALE-1-A', executionMode: 'MOBILE' }
      });
      assert.equal(create2.status, 201, JSON.stringify(create2.data));
      assert.notEqual(create2.data.session._id, oldSessionId);

      // Aborted session leaving a stale lock must also be reclaimed.
      await MaintenanceHistory.updateOne(
        { _id: create2.data.session._id },
        { $set: { status: 'ABORTED' } }
      );
      const create3 = await api(devServer.baseUrl, 'POST', '/api/maintenance/sessions', {
        token: techToken,
        body: { machineId: 'STALE-1', procedureCode: 'PROC-STALE-1-A', executionMode: 'MOBILE' }
      });
      assert.equal(create3.status, 201, JSON.stringify(create3.data));
    }

    await createFixture('LEGACY-1');
    {
      const legacy1 = await MaintenanceHistory.create({
        machineId: 'LEGACY-1',
        procedureCode: 'PROC-LEGACY-1-A',
        technicianName: 'Legacy One',
        technicianBadgeId: 'LEG-1',
        executionMode: 'WEB',
        status: 'IN_PROGRESS',
        completedSteps: []
      });
      const legacy2 = await MaintenanceHistory.create({
        machineId: 'LEGACY-1',
        procedureCode: 'PROC-LEGACY-1-A',
        technicianName: 'Legacy Two',
        technicianBadgeId: 'LEG-2',
        executionMode: 'WEB',
        status: 'IN_PROGRESS',
        completedSteps: []
      });
      const blocked = await api(devServer.baseUrl, 'POST', '/api/maintenance/sessions', {
        token: techToken,
        body: { machineId: 'LEGACY-1', procedureCode: 'PROC-LEGACY-1-A', executionMode: 'MOBILE' }
      });
      assert.equal(blocked.status, 409);
      assert.ok([legacy1._id, legacy2._id].map(String).includes(String(blocked.data.session._id)));

      const active = await activeSession(devServer.baseUrl, techToken, 'LEGACY-1');
      assert.ok([String(legacy1._id), String(legacy2._id)].includes(String(active._id)));

      const abortLegacy1 = await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${legacy1._id}/abort`,
        { token: adminToken, body: {} }
      );
      assert.equal(abortLegacy1.status, 200);
      const blockedAgain = await api(devServer.baseUrl, 'POST', '/api/maintenance/sessions', {
        token: techToken,
        body: { machineId: 'LEGACY-1', procedureCode: 'PROC-LEGACY-1-A', executionMode: 'MOBILE' }
      });
      assert.equal(blockedAgain.status, 409);

      const abortLegacy2 = await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${legacy2._id}/abort`,
        { token: adminToken, body: {} }
      );
      assert.equal(abortLegacy2.status, 200);
      const unblocked = await api(devServer.baseUrl, 'POST', '/api/maintenance/sessions', {
        token: techToken,
        body: { machineId: 'LEGACY-1', procedureCode: 'PROC-LEGACY-1-A', executionMode: 'MOBILE' }
      });
      assert.equal(unblocked.status, 201);
    }

    // Retire test sessions from earlier sections so dev-session lookup targets UNITY-1.
    await MaintenanceHistory.updateMany(
      { machineId: { $in: ['RACE-1', 'STALE-1', 'LEGACY-1'] }, status: 'IN_PROGRESS' },
      { $set: { status: 'ABORTED' } }
    );
    await Machine.updateMany(
      { machineId: { $in: ['RACE-1', 'STALE-1', 'LEGACY-1'] } },
      { $set: { activeSessionId: null } }
    );

    // --- Unity creators, dev-session reuse, token mode normalization, progress release ---
    await createFixture('UNITY-1', 'PROC-UNITY-1-A');
    {
      const mobileCreate = await api(devServer.baseUrl, 'POST', '/api/maintenance/sessions', {
        token: techToken,
        body: { machineId: 'UNITY-1', procedureCode: 'PROC-UNITY-1-A', executionMode: 'MOBILE' }
      });
      assert.equal(mobileCreate.status, 201);
      const mobileSession = mobileCreate.data.session;

      const launchBlocked = await api(devServer.baseUrl, 'POST', '/api/unity/launch-token', {
        token: techToken,
        body: { machineId: 'UNITY-1', procedureCode: 'PROC-UNITY-1-A', mode: 'AR' }
      });
      assert.equal(launchBlocked.status, 409);
      assert.equal(launchBlocked.data.session._id, mobileSession._id);

      const devReuse = await api(devServer.baseUrl, 'GET', '/api/unity/latest-dev-session');
      assert.equal(devReuse.status, 200);
      const devClaims = jwt.verify(devReuse.data.launchToken, TEST_UNITY_SECRET);
      assert.equal(devClaims.sessionId, mobileSession._id);
      assert.equal(devClaims.machineId, 'UNITY-1');
      assert.equal(devClaims.mode, 'DIGITAL_TWIN');
      const bootstrap = await api(devServer.baseUrl, 'GET', '/api/unity/bootstrap', {
        token: devReuse.data.launchToken
      });
      assert.equal(bootstrap.status, 200);
      assert.equal(bootstrap.data.sessionId, mobileSession._id);
      assert.equal(bootstrap.data.mode, 'DIGITAL_TWIN');

      await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${mobileSession._id}/abort`,
        { token: adminToken, body: {} }
      );

      const launch = await api(devServer.baseUrl, 'POST', '/api/unity/launch-token', {
        token: techToken,
        body: { machineId: 'UNITY-1', procedureCode: 'PROC-UNITY-1-A', mode: 'AR' }
      });
      assert.equal(launch.status, 200, JSON.stringify(launch.data));
      const unityClaims = jwt.verify(launch.data.launchToken, TEST_UNITY_SECRET);
      assert.equal(unityClaims.mode, 'AR');
      const unitySessionId = unityClaims.sessionId;
      const unitySession = await MaintenanceHistory.findById(unitySessionId).lean();
      assert.equal(unitySession.executionMode, 'UNITY_AR');

      // Progress marks completion but must not set OPERATIONAL while a legacy active row exists.
      await Machine.updateOne({ machineId: 'UNITY-1' }, { $set: { status: 'MAINTENANCE' } });
      const otherActive = await MaintenanceHistory.create({
        machineId: 'UNITY-1',
        procedureCode: 'PROC-UNITY-1-A',
        technicianName: 'Other Active',
        technicianBadgeId: 'OTH-1',
        executionMode: 'WEB',
        status: 'IN_PROGRESS',
        completedSteps: []
      });
      for (const stepNumber of [1, 2]) {
        const p = await api(devServer.baseUrl, 'POST', '/api/unity/progress', {
          token: launch.data.launchToken,
          body: { stepNumber, safetyVerified: true }
        });
        assert.equal(p.status, 200, JSON.stringify(p.data));
      }
      const finalProgress = await api(devServer.baseUrl, 'POST', '/api/unity/progress', {
        token: launch.data.launchToken,
        body: { stepNumber: 3, safetyVerified: true }
      });
      assert.equal(finalProgress.status, 200, JSON.stringify(finalProgress.data));
      assert.equal(finalProgress.data.session.status, 'COMPLETED');
      const machineDuringOther = await Machine.findOne({ machineId: 'UNITY-1' }).lean();
      assert.equal(machineDuringOther.activeSessionId, null);
      assert.equal(machineDuringOther.status, 'MAINTENANCE');

      await api(
        devServer.baseUrl,
        'PATCH',
        `/api/maintenance/sessions/${otherActive._id}/abort`,
        { token: adminToken, body: {} }
      );

      // Normal Unity completion updates the unlocked machine to OPERATIONAL.
      const launch2 = await api(devServer.baseUrl, 'POST', '/api/unity/launch-token', {
        token: techToken,
        body: { machineId: 'UNITY-1', procedureCode: 'PROC-UNITY-1-A', mode: 'DIGITAL_TWIN' }
      });
      assert.equal(launch2.status, 200);
      for (const stepNumber of [1, 2, 3]) {
        const p = await api(devServer.baseUrl, 'POST', '/api/unity/progress', {
          token: launch2.data.launchToken,
          body: { stepNumber, safetyVerified: true }
        });
        assert.equal(p.status, 200, JSON.stringify(p.data));
      }
      const machineAfterUnityComplete = await Machine.findOne({ machineId: 'UNITY-1' }).lean();
      assert.equal(machineAfterUnityComplete.status, 'OPERATIONAL');
      assert.equal(machineAfterUnityComplete.activeSessionId, null);
    }

    // --- Delete then re-register same ID surfaces retained records ---
    {
      const created = await api(devServer.baseUrl, 'POST', '/api/machines', {
        token: adminToken,
        body: {
          machineId: 'REREG-1',
          name: 'Re-register Machine',
          category: 'Test Rig',
          modelNumber: 'R-1',
          specifications: { ratedPowerKw: 7.5, voltageV: 415, ratedRpm: 1480 },
          components: [{ componentKey: 'Bearing', name: 'Bearing', partNumber: 'BRG-R', description: 'R' }]
        }
      });
      assert.equal(created.status, 201, JSON.stringify(created.data));

      await addFault('REREG-1', { severity: 'WARNING', componentKey: 'Bearing' });
      await MaintenanceHistory.create({
        machineId: 'REREG-1',
        procedureCode: 'PROC-REREG-1-INSPECT-01',
        technicianName: 'Retained History',
        technicianBadgeId: 'HIST-1',
        executionMode: 'WEB',
        status: 'COMPLETED',
        completedSteps: [{ stepNumber: 1, safetyVerified: true }]
      });

      const deleted = await api(devServer.baseUrl, 'DELETE', '/api/machines/REREG-1', {
        token: adminToken
      });
      assert.equal(deleted.status, 200);
      const missing = await api(devServer.baseUrl, 'GET', '/api/machines/REREG-1');
      assert.equal(missing.status, 404);

      const reregistered = await api(devServer.baseUrl, 'POST', '/api/machines', {
        token: adminToken,
        body: {
          machineId: 'REREG-1',
          name: 'Re-register Machine Again',
          category: 'Test Rig',
          modelNumber: 'R-1',
          specifications: { ratedPowerKw: 7.5, voltageV: 415, ratedRpm: 1480 },
          components: [{ componentKey: 'Bearing', name: 'Bearing', partNumber: 'BRG-R', description: 'R' }]
        }
      });
      assert.equal(reregistered.status, 201, JSON.stringify(reregistered.data));
      const detail = await api(devServer.baseUrl, 'GET', '/api/machines/REREG-1');
      assert.equal(detail.status, 200);
      assert.equal(detail.data.openFaults.length, 1);
      assert.ok(detail.data.procedures.length >= 1);
      const history = await api(
        devServer.baseUrl,
        'GET',
        '/api/maintenance/history?machineId=REREG-1'
      );
      assert.ok(history.data.history.some((row) => row.technicianName === 'Retained History'));
    }

    // --- Production guards and secret enforcement ---
    {
      const missingSecrets = await runExpectFailure(
        mongoUri,
        { NODE_ENV: 'production' },
        ['JWT_SECRET', 'UNITY_LAUNCH_SECRET']
      );
      assert.equal(missingSecrets.exited, true, 'production server must exit when secrets are missing');
      assert.notEqual(missingSecrets.code, 0);
      assert.match(missingSecrets.logs, /JWT_SECRET must be set in production/);

      prodServer = await startServer(mongoUri, { overrides: { NODE_ENV: 'production' } });
      const latestSession = await api(prodServer.baseUrl, 'GET', '/api/unity/latest-session');
      assert.equal(latestSession.status, 404);
      const latestDevSession = await api(prodServer.baseUrl, 'GET', '/api/unity/latest-dev-session');
      assert.equal(latestDevSession.status, 404);
      await stopServer(prodServer);
      prodServer = null;
    }

    // --- Restart never resets an existing seeded user ---
    {
      const changedHash = await bcrypt.hash('Changed@123', 10);
      await User.updateOne(
        { email: 'tech@indusxr.io' },
        { $set: { passwordHash: changedHash, name: 'Changed Technician' } }
      );

      await stopServer(devServer);
      devServer = await startServer(mongoUri);

      const oldPassword = await api(devServer.baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'tech@indusxr.io', password: 'Tech@123' }
      });
      assert.equal(oldPassword.status, 401);
      const changedPassword = await api(devServer.baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'tech@indusxr.io', password: 'Changed@123' }
      });
      assert.equal(changedPassword.status, 200);
      assert.equal(changedPassword.data.user.name, 'Changed Technician');
    }

    console.log('Backend safety verification passed.');
  } finally {
    if (prodServer) await stopServer(prodServer);
    if (devServer) await stopServer(devServer);
    await mongoose.disconnect().catch(() => {});
    await mongod.stop().catch(() => {});
  }
}

main().catch((error) => {
  console.error('Backend safety verification failed:', error);
  process.exit(1);
});

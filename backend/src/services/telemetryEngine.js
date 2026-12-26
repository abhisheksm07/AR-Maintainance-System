import Machine from '../models/Machine.js';
import SensorReading from '../models/SensorReading.js';
import FaultRecord from '../models/FaultRecord.js';

// In-memory simulation state per machineId so technicians can inject test faults or reset
const simOverrides = new Map();

export function setSimulationScenario(machineId, scenario) {
  simOverrides.set(machineId.toUpperCase(), scenario); // 'NORMAL' | 'OVERHEAT' | 'BEARING_WEAR' | 'OVERLOAD'
}

export function getSimulationScenario(machineId) {
  return simOverrides.get(machineId.toUpperCase()) || 'NORMAL';
}

// Data-driven fault routing map per machineId (add new machines here instead of chaining ternaries)
const DEFAULT_FAULT_ROUTE = {
  overheatComp: 'CoolingFan',
  overheatGuide: 'GUIDE-MTR-OVERHEAT',
  vibComp: 'Bearings',
  vibGuide: 'GUIDE-MTR-VIBRATION',
  torqueComp: 'Shaft',
  torqueGuide: 'GUIDE-MTR-OVERLOAD',
  proc: 'PROC-MTR-OVERHEAT-01'
};

export const FAULT_ROUTING_MAP = {
  'MACHINE-001': DEFAULT_FAULT_ROUTE,
  'MACHINE-002': {
    overheatComp: 'VoluteCasing',
    overheatGuide: 'GUIDE-PMP-OVERHEAT',
    vibComp: 'Impeller',
    vibGuide: 'GUIDE-PMP-CAVITATION',
    torqueComp: 'PumpShaft',
    torqueGuide: 'GUIDE-PMP-OVERLOAD',
    proc: 'PROC-PMP-CAVITATION-01'
  },
  'MACHINE-003': {
    overheatComp: 'Aftercooler',
    overheatGuide: 'GUIDE-CMP-OVERHEAT',
    vibComp: 'ScrewRotors',
    vibGuide: 'GUIDE-CMP-VIBRATION',
    torqueComp: 'DriveMotor',
    torqueGuide: 'GUIDE-CMP-OVERLOAD',
    proc: 'PROC-CMP-OVERPRESSURE-01'
  },
  'MACHINE-004': {
    overheatComp: 'OilSumpBreather',
    overheatGuide: 'GUIDE-GBX-OVERHEAT',
    vibComp: 'HelicalBullGear',
    vibGuide: 'GUIDE-GBX-GEAR-WEAR',
    torqueComp: 'OutputShaft',
    torqueGuide: 'GUIDE-GBX-OVERLOAD',
    proc: 'PROC-GBX-WEAR-01'
  }
};

export async function evaluateAndRecordTelemetry(machine, rawMetrics, io) {
  const thresholds = machine.sensorConfig?.thresholds || {
    temperatureMaxC: 75,
    rpmMin: 1400,
    rpmMax: 1550,
    vibrationMaxMmS: 4.5,
    torqueMaxNm: 65
  };

  let operatingStatus = 'NORMAL';
  const detectedFaults = [];

  const faultMap = FAULT_ROUTING_MAP[machine.machineId] || DEFAULT_FAULT_ROUTE;

  if (rawMetrics.temperatureC > thresholds.temperatureMaxC) {
    operatingStatus = 'CRITICAL';
    detectedFaults.push({
      faultType: 'OVERHEATING',
      severity: 'CRITICAL',
      parameterName: 'Temperature (°C)',
      observedValue: rawMetrics.temperatureC,
      thresholdValue: thresholds.temperatureMaxC,
      affectedComponentKey: faultMap.overheatComp,
      recommendedGuideCode: faultMap.overheatGuide,
      recommendedProcedureCode: faultMap.proc
    });
  }

  if (rawMetrics.vibrationMmS > thresholds.vibrationMaxMmS) {
    operatingStatus = 'CRITICAL';
    detectedFaults.push({
      faultType: 'EXCESSIVE_VIBRATION',
      severity: 'CRITICAL',
      parameterName: 'Vibration (mm/s)',
      observedValue: rawMetrics.vibrationMmS,
      thresholdValue: thresholds.vibrationMaxMmS,
      affectedComponentKey: faultMap.vibComp,
      recommendedGuideCode: faultMap.vibGuide,
      recommendedProcedureCode: faultMap.proc
    });
  }

  if (rawMetrics.torqueNm > thresholds.torqueMaxNm) {
    if (operatingStatus !== 'CRITICAL') operatingStatus = 'WARNING';
    detectedFaults.push({
      faultType: 'MECHANICAL_OVERLOAD',
      severity: 'WARNING',
      parameterName: 'Torque (Nm)',
      observedValue: rawMetrics.torqueNm,
      thresholdValue: thresholds.torqueMaxNm,
      affectedComponentKey: faultMap.torqueComp,
      recommendedGuideCode: faultMap.torqueGuide,
      recommendedProcedureCode: faultMap.proc
    });
  }

  const reading = await SensorReading.create({
    machineId: machine.machineId,
    source: machine.sensorConfig?.mode || 'SIMULATED',
    temperatureC: rawMetrics.temperatureC,
    rpm: rawMetrics.rpm,
    vibrationMmS: rawMetrics.vibrationMmS,
    torqueNm: rawMetrics.torqueNm,
    operatingStatus
  });

  // Keep sensor_readings capped at last 100 entries per machine
  const count = await SensorReading.countDocuments({ machineId: machine.machineId });
  if (count > 100) {
    const oldest = await SensorReading.find({ machineId: machine.machineId })
      .sort({ createdAt: 1 })
      .limit(count - 100)
      .select('_id');
    await SensorReading.deleteMany({ _id: { $in: oldest.map((o) => o._id) } });
  }

  // Persist new unresolved fault records without duplicating identical open faults
  for (const f of detectedFaults) {
    const existingOpen = await FaultRecord.findOne({
      machineId: machine.machineId,
      faultType: f.faultType,
      resolved: false
    });
    if (!existingOpen) {
      const createdFault = await FaultRecord.create({
        machineId: machine.machineId,
        ...f,
        source: machine.sensorConfig?.mode || 'SIMULATED'
      });
      if (io) io.emit('fault:detected', createdFault);
    }
  }

  const nextMachineStatus =
    operatingStatus === 'CRITICAL'
      ? 'CRITICAL'
      : operatingStatus === 'WARNING'
      ? 'WARNING'
      : 'OPERATIONAL';

  if (machine.status !== nextMachineStatus && machine.status !== 'MAINTENANCE') {
    machine.status = nextMachineStatus;
    await machine.save();
  }

  if (io) {
    io.emit('telemetry:update', {
      machineId: machine.machineId,
      source: reading.source,
      temperatureC: reading.temperatureC,
      rpm: reading.rpm,
      vibrationMmS: reading.vibrationMmS,
      torqueNm: reading.torqueNm,
      operatingStatus: reading.operatingStatus,
      timestamp: reading.createdAt
    });
  }

  return reading;
}

export function startTelemetrySimulator(io) {
  setInterval(async () => {
    try {
      const machines = await Machine.find({ 'sensorConfig.mode': 'SIMULATED' });
      for (const machine of machines) {
        const scenario = getSimulationScenario(machine.machineId);
        const ratedRpm = machine.specifications?.ratedRpm || 1480;

        let temperatureC = +(56 + (Math.random() * 5 - 2.5)).toFixed(1);
        let rpm = Math.round(ratedRpm + (Math.random() * 16 - 8));
        let vibrationMmS = +(1.8 + (Math.random() * 0.6 - 0.3)).toFixed(2);
        let torqueNm = +(48 + (Math.random() * 4 - 2)).toFixed(1);

        if (scenario === 'OVERHEAT') {
          temperatureC = +(84 + Math.random() * 6).toFixed(1);
          rpm = Math.round(ratedRpm - 110 + Math.random() * 15);
          vibrationMmS = +(3.4 + Math.random() * 0.5).toFixed(2);
        } else if (scenario === 'BEARING_WEAR') {
          vibrationMmS = +(6.2 + Math.random() * 1.4).toFixed(2);
          temperatureC = +(71 + Math.random() * 3).toFixed(1);
        } else if (scenario === 'OVERLOAD') {
          torqueNm = +(74 + Math.random() * 6).toFixed(1);
          rpm = Math.round(ratedRpm - 160);
        }

        await evaluateAndRecordTelemetry(
          machine,
          { temperatureC, rpm, vibrationMmS, torqueNm },
          io
        );
      }
    } catch (err) {
      console.error('[TelemetrySimulator] Tick error:', err.message);
    }
  }, 3000);
}

import Machine from '../models/Machine.js';
import SensorReading from '../models/SensorReading.js';
import FaultRecord from '../models/FaultRecord.js';
import { getNextReplaySample, getDatasetInfo } from '../data/benchmarkDatasets.js';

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
  },
  'MACHINE-005': {
    overheatComp: 'PlatePack',
    overheatGuide: 'GUIDE-PHE-FOULING',
    vibComp: 'PortConnections',
    vibGuide: 'GUIDE-PHE-PORT-VIB',
    torqueComp: 'TieBolts',
    torqueGuide: 'GUIDE-PHE-UNEVEN-PACK',
    proc: 'PROC-PHE-FOULING-01'
  },
  'MACHINE-006': {
    overheatComp: 'GearPump',
    overheatGuide: 'GUIDE-HYD-OVERHEAT',
    vibComp: 'CylinderBarrel',
    vibGuide: 'GUIDE-HYD-AERATION',
    torqueComp: 'DirectionalValve',
    torqueGuide: 'GUIDE-HYD-VALVE-STUCK',
    proc: 'PROC-HYD-SEAL-01'
  },
  'MACHINE-007': {
    overheatComp: 'HousingCover',
    overheatGuide: 'GUIDE-PLG-OVERHEAT',
    vibComp: 'PlanetGears',
    vibGuide: 'GUIDE-PLG-SUN-WEAR',
    torqueComp: 'PlanetCarrier',
    torqueGuide: 'GUIDE-PLG-OVERLOAD',
    proc: 'PROC-PLG-OVERHAUL-01'
  },
  'MACHINE-008': {
    overheatComp: 'BonnetGasket',
    overheatGuide: 'GUIDE-VLV-BONNET-WEEP',
    vibComp: 'ValveBody',
    vibGuide: 'GUIDE-VLV-VIBRATION',
    torqueComp: 'ValveStem',
    torqueGuide: 'GUIDE-VLV-STIFF-STEM',
    proc: 'PROC-VLV-PACKING-01'
  },
  'MACHINE-009': {
    overheatComp: 'StatorWindings',
    overheatGuide: 'GUIDE-ALT-OVERHEAT',
    vibComp: 'AltBearings',
    vibGuide: 'GUIDE-ALT-VIBRATION',
    torqueComp: 'CoolingPulley',
    torqueGuide: 'GUIDE-ALT-OVERLOAD',
    proc: 'PROC-ALT-AVR-01'
  },
  'MACHINE-010': {
    overheatComp: 'CenterHousing',
    overheatGuide: 'GUIDE-TRB-OIL-COKE',
    vibComp: 'JournalBearings',
    vibGuide: 'GUIDE-TRB-BEARING-PLAY',
    torqueComp: 'CompressorWheel',
    torqueGuide: 'GUIDE-TRB-SURGE',
    proc: 'PROC-TRB-INSPECT-01'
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

  const activeSource = rawMetrics.source || getDatasetInfo(machine.machineId).source;
  const activeDatasetRef = rawMetrics.datasetRef || getDatasetInfo(machine.machineId).datasetName;

  const reading = await SensorReading.create({
    machineId: machine.machineId,
    source: activeSource,
    datasetRef: activeDatasetRef,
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
        source: activeSource,
        datasetRef: activeDatasetRef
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
      datasetRef: reading.datasetRef,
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
        const sample = getNextReplaySample(machine.machineId, scenario, ratedRpm);

        await evaluateAndRecordTelemetry(machine, sample, io);
      }
    } catch (err) {
      console.error('[TelemetrySimulator] Tick error:', err.message);
    }
  }, 3000);
}

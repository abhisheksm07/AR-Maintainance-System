/**
 * Single pure-state animation & failure resolver for all 10 IndusXR machines.
 * Maps live telemetry + thresholds + active faults (or manual preview selection)
 * into a normalized visual state consumed by InductionMotor3DViewer.jsx.
 *
 * Guarantees finite, NaN-free values (guards ratedRpm === 0 for non-rotary machines).
 */

export const FAULT_MODE_META = {
  RUNNING: { label: 'Running', color: '#16a34a', badge: 'ok' },
  OVERHEATING: { label: 'Overheating', color: '#ea580c', badge: 'warn' },
  EXCESSIVE_VIBRATION: { label: 'Vibration / Bearing Wear', color: '#dc2626', badge: 'crit' },
  MECHANICAL_OVERLOAD: { label: 'Overload / Strain', color: '#d97706', badge: 'warn' },
  LEAKAGE: { label: 'Leakage / Seal Spray', color: '#0284c7', badge: 'warn' },
  ELECTRICAL_FAULT: { label: 'Electrical Arc Fault', color: '#eab308', badge: 'crit' },
  START_FAILURE: { label: 'Start Failure / Stall', color: '#b91c1c', badge: 'crit' },
  LOW_PERFORMANCE: { label: 'Low Performance', color: '#64748b', badge: 'warn' },
  CONTAMINATION: { label: 'Contamination / Soot', color: '#475569', badge: 'warn' },
  BEARING_WEAR: { label: 'Bearing Wear', color: '#dc2626', badge: 'crit' },
  FAILED: { label: 'Failed / Tripped', color: '#991b1b', badge: 'crit' }
};

// Default per-machine target components for each recorded fault category
export const MACHINE_FAULT_TARGETS = {
  'MACHINE-001': {
    OVERHEATING: 'CoolingFan',
    EXCESSIVE_VIBRATION: 'Bearings',
    BEARING_WEAR: 'Bearings',
    MECHANICAL_OVERLOAD: 'Shaft',
    ELECTRICAL_FAULT: 'TerminalBox',
    START_FAILURE: 'Stator',
    LEAKAGE: 'Bearings',
    LOW_PERFORMANCE: 'CoolingFan',
    CONTAMINATION: 'MotorCasing',
    FAILED: 'Stator'
  },
  'MACHINE-002': {
    OVERHEATING: 'VoluteCasing',
    EXCESSIVE_VIBRATION: 'Impeller',
    BEARING_WEAR: 'BearingHousing',
    MECHANICAL_OVERLOAD: 'PumpShaft',
    LEAKAGE: 'MechanicalSeal',
    LOW_PERFORMANCE: 'SuctionFlange',
    ELECTRICAL_FAULT: 'CouplingGuard',
    START_FAILURE: 'PumpShaft',
    CONTAMINATION: 'VoluteCasing',
    FAILED: 'Impeller'
  },
  'MACHINE-003': {
    OVERHEATING: 'Aftercooler',
    EXCESSIVE_VIBRATION: 'ScrewRotors',
    BEARING_WEAR: 'ScrewRotors',
    MECHANICAL_OVERLOAD: 'DriveMotor',
    LOW_PERFORMANCE: 'IntakeFilter',
    CONTAMINATION: 'OilSeparatorTank',
    LEAKAGE: 'OilSeparatorTank',
    ELECTRICAL_FAULT: 'ControlPanel',
    START_FAILURE: 'DriveMotor',
    FAILED: 'ScrewRotors'
  },
  'MACHINE-004': {
    OVERHEATING: 'OilSumpBreather',
    EXCESSIVE_VIBRATION: 'HelicalBullGear',
    BEARING_WEAR: 'TaperedBearings',
    MECHANICAL_OVERLOAD: 'OutputShaft',
    LEAKAGE: 'OilSeals',
    LOW_PERFORMANCE: 'InputPinion',
    CONTAMINATION: 'OilSumpBreather',
    ELECTRICAL_FAULT: 'GearboxHousing',
    START_FAILURE: 'InputPinion',
    FAILED: 'HelicalBullGear'
  },
  'MACHINE-005': {
    OVERHEATING: 'PlatePack',
    EXCESSIVE_VIBRATION: 'PortConnections',
    BEARING_WEAR: 'PortConnections',
    MECHANICAL_OVERLOAD: 'TieBolts',
    LEAKAGE: 'PlateGaskets',
    LOW_PERFORMANCE: 'CarryingBar',
    CONTAMINATION: 'PlatePack',
    ELECTRICAL_FAULT: 'FixedFramePlate',
    START_FAILURE: 'PressurePlate',
    FAILED: 'PlatePack'
  },
  'MACHINE-006': {
    OVERHEATING: 'GearPump',
    EXCESSIVE_VIBRATION: 'CylinderBarrel',
    BEARING_WEAR: 'CylinderBarrel',
    MECHANICAL_OVERLOAD: 'DirectionalValve',
    LEAKAGE: 'RodSeals',
    LOW_PERFORMANCE: 'PistonAssembly',
    CONTAMINATION: 'HydraulicHoses',
    ELECTRICAL_FAULT: 'DirectionalValve',
    START_FAILURE: 'GearPump',
    FAILED: 'PistonRod'
  },
  'MACHINE-007': {
    OVERHEATING: 'HousingCover',
    EXCESSIVE_VIBRATION: 'PlanetGears',
    BEARING_WEAR: 'CarrierBearings',
    MECHANICAL_OVERLOAD: 'PlanetCarrier',
    LEAKAGE: 'OilSeals',
    LOW_PERFORMANCE: 'SunGear',
    CONTAMINATION: 'RingGear',
    ELECTRICAL_FAULT: 'HousingCover',
    START_FAILURE: 'SunGear',
    FAILED: 'PlanetGears'
  },
  'MACHINE-008': {
    OVERHEATING: 'BonnetGasket',
    EXCESSIVE_VIBRATION: 'ValveBody',
    BEARING_WEAR: 'ValveStem',
    MECHANICAL_OVERLOAD: 'ValveStem',
    LEAKAGE: 'StemPacking',
    LOW_PERFORMANCE: 'WedgeGate',
    CONTAMINATION: 'WedgeGate',
    ELECTRICAL_FAULT: 'Handwheel',
    START_FAILURE: 'ValveStem',
    FAILED: 'WedgeGate'
  },
  'MACHINE-009': {
    OVERHEATING: 'StatorWindings',
    EXCESSIVE_VIBRATION: 'AltBearings',
    BEARING_WEAR: 'AltBearings',
    MECHANICAL_OVERLOAD: 'CoolingPulley',
    ELECTRICAL_FAULT: 'VoltageRegulator',
    START_FAILURE: 'RectifierBridge',
    LEAKAGE: 'AltBearings',
    LOW_PERFORMANCE: 'ClawRotor',
    CONTAMINATION: 'AlternatorHousing',
    FAILED: 'StatorWindings'
  },
  'MACHINE-010': {
    OVERHEATING: 'CenterHousing',
    EXCESSIVE_VIBRATION: 'JournalBearings',
    BEARING_WEAR: 'JournalBearings',
    MECHANICAL_OVERLOAD: 'CompressorWheel',
    LEAKAGE: 'CompressorHousing',
    LOW_PERFORMANCE: 'WastegateActuator',
    CONTAMINATION: 'TurbineHousing',
    ELECTRICAL_FAULT: 'WastegateActuator',
    START_FAILURE: 'TurbineWheel',
    FAILED: 'TurbineWheel'
  }
};

function clamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

function normalizeFaultMode(raw) {
  if (!raw) return null;
  const s = String(raw).toUpperCase().trim();
  if (s === 'NORMAL' || s === 'OPERATIONAL' || s === 'RUNNING') return 'RUNNING';
  if (s === 'OVERHEAT' || s === 'OVERHEATING') return 'OVERHEATING';
  if (s === 'BEARING_WEAR') return 'BEARING_WEAR';
  if (s === 'EXCESSIVE_VIBRATION' || s === 'VIBRATION') return 'EXCESSIVE_VIBRATION';
  if (s === 'OVERLOAD' || s === 'MECHANICAL_OVERLOAD') return 'MECHANICAL_OVERLOAD';
  if (s === 'LEAKAGE' || s === 'LEAK') return 'LEAKAGE';
  if (s === 'ELECTRICAL_FAULT' || s === 'ELECTRICAL') return 'ELECTRICAL_FAULT';
  if (s === 'START_FAILURE' || s === 'STALL') return 'START_FAILURE';
  if (s === 'LOW_PERFORMANCE') return 'LOW_PERFORMANCE';
  if (s === 'CONTAMINATION') return 'CONTAMINATION';
  if (s === 'FAILED' || s === 'FAULT' || s === 'CRITICAL') return 'FAILED';
  return 'FAILED';
}

function getLeakColor(machineId) {
  if (machineId === 'MACHINE-002' || machineId === 'MACHINE-005') return 0x38bdf8; // water / coolant
  if (machineId === 'MACHINE-008' || machineId === 'MACHINE-010') return 0xe2e8f0; // steam / boost air
  return 0xd97706; // hydraulic / gear / lube oil
}

/**
 * Resolves a machine's visual animation state from:
 *   - previewMode: optional explicit override ('RUNNING' | 'FAILED' | any faultType)
 *   - openFaults: array of active FaultRecord docs from backend
 *   - reading: latest SensorReading doc { temperatureC, rpm, vibrationMmS, torqueNm }
 *   - machine: Machine doc (status, specifications.ratedRpm, sensorConfig.thresholds)
 */
export function resolveMachineAnimationState({
  machineId = 'MACHINE-001',
  machine = null,
  reading = null,
  openFaults = [],
  previewMode = ''
} = {}) {
  const id = String(machineId || machine?.machineId || 'MACHINE-001').toUpperCase();
  const targets = MACHINE_FAULT_TARGETS[id] || MACHINE_FAULT_TARGETS['MACHINE-001'];
  const thresholds = machine?.sensorConfig?.thresholds || {};
  const tempMax = Number(thresholds.temperatureMaxC) || 75;
  const vibMax = Number(thresholds.vibrationMaxMmS) || 4.5;
  const torqueMax = Number(thresholds.torqueMaxNm) || 65;
  const ratedRpm = Number(machine?.specifications?.ratedRpm) || 0;

  let mode = normalizeFaultMode(previewMode);
  let targetPart = '';

  if (!mode) {
    const activeFault = Array.isArray(openFaults)
      ? openFaults.find((f) => f && !f.resolved)
      : null;
    if (activeFault) {
      mode = normalizeFaultMode(activeFault.faultType) || 'FAILED';
      targetPart = activeFault.affectedComponentKey || '';
    } else if (reading) {
      if (Number(reading.temperatureC) >= tempMax) mode = 'OVERHEATING';
      else if (Number(reading.vibrationMmS) >= vibMax) mode = 'EXCESSIVE_VIBRATION';
      else if (Number(reading.torqueNm) >= torqueMax) mode = 'MECHANICAL_OVERLOAD';
      else mode = 'RUNNING';
    } else {
      const st = String(machine?.status || 'OPERATIONAL').toUpperCase();
      if (st === 'CRITICAL' || st === 'FAULT' || st === 'FAILED') mode = 'FAILED';
      else if (st === 'WARNING') mode = 'OVERHEATING';
      else mode = 'RUNNING';
    }
  }

  if (!targetPart) {
    targetPart = targets[mode] || '';
  }

  const meta = FAULT_MODE_META[mode] || FAULT_MODE_META.RUNNING;

  // Normalized RPM speed factor (safe when ratedRpm === 0 for non-rotary assets)
  let rpmFactor = 1.0;
  if (reading && ratedRpm > 0) {
    rpmFactor = clamp(Number(reading.rpm) / ratedRpm, 0, 1.35);
  }

  // Normalized sensor severity ratios (0..1.5)
  const tempRatio = reading ? clamp(Number(reading.temperatureC) / tempMax, 0, 1.5) : 0.72;
  const vibRatio = reading ? clamp(Number(reading.vibrationMmS) / vibMax, 0, 1.6) : 0.35;

  const state = {
    machineId: id,
    mode,
    label: meta.label,
    color: meta.color,
    badge: meta.badge,
    targetPart,
    rpmFactor,
    stutter: false,
    strokeSpeed: 1.0,
    flowSpeed: 1.0,
    thermalHeat: 0,
    thermalPart: '',
    vibrationAmp: 0,
    vibrationPart: '',
    arcPart: '',
    particleMode: 'none', // 'none' | 'steam' | 'leak' | 'smoke'
    particlePart: '',
    particleColor: 0xe2e8f0,
    faultedParts: []
  };

  if (mode === 'RUNNING') {
    state.rpmFactor = reading && ratedRpm > 0 ? Math.max(0.45, rpmFactor) : 1.0;
    state.strokeSpeed = 1.0;
    state.flowSpeed = 1.0;
    state.faultedParts = [];
  } else if (mode === 'OVERHEATING') {
    state.rpmFactor = Math.min(rpmFactor || 0.85, 0.88);
    state.thermalHeat = clamp(Math.max(0.8, tempRatio * 0.85), 0.75, 1.0);
    state.thermalPart = targetPart;
    state.particleMode = 'steam';
    state.particlePart = targetPart;
    state.particleColor = 0xfdba74;
    state.flowSpeed = 0.55;
    state.faultedParts = [targetPart].filter(Boolean);
  } else if (mode === 'EXCESSIVE_VIBRATION' || mode === 'BEARING_WEAR') {
    state.vibrationAmp = clamp(Math.max(0.022, vibRatio * 0.026), 0.018, 0.042);
    state.vibrationPart = targetPart;
    state.thermalHeat = 0.42;
    state.thermalPart = targetPart;
    state.rpmFactor = 0.92;
    state.faultedParts = [targetPart].filter(Boolean);
  } else if (mode === 'MECHANICAL_OVERLOAD') {
    state.rpmFactor = 0.52;
    state.stutter = true;
    state.strokeSpeed = 0.35;
    state.thermalHeat = 0.65;
    state.thermalPart = targetPart;
    state.vibrationAmp = 0.014;
    state.vibrationPart = targetPart;
    state.faultedParts = [targetPart].filter(Boolean);
  } else if (mode === 'LEAKAGE') {
    state.particleMode = 'leak';
    state.particlePart = targetPart;
    state.particleColor = getLeakColor(id);
    state.strokeSpeed = 0.62;
    state.flowSpeed = 0.58;
    state.faultedParts = [targetPart].filter(Boolean);
  } else if (mode === 'ELECTRICAL_FAULT') {
    state.arcPart = targetPart;
    state.rpmFactor = 0.38;
    state.stutter = true;
    state.faultedParts = [targetPart].filter(Boolean);
  } else if (mode === 'START_FAILURE') {
    state.rpmFactor = 0;
    state.stutter = true;
    state.strokeSpeed = 0;
    state.flowSpeed = 0.15;
    state.thermalHeat = 0.5;
    state.thermalPart = targetPart;
    state.faultedParts = [targetPart].filter(Boolean);
  } else if (mode === 'LOW_PERFORMANCE') {
    state.rpmFactor = 0.48;
    state.strokeSpeed = 0.45;
    state.flowSpeed = 0.35;
    state.faultedParts = [targetPart].filter(Boolean);
  } else if (mode === 'CONTAMINATION') {
    state.particleMode = 'smoke';
    state.particlePart = targetPart;
    state.particleColor = 0x334155;
    state.rpmFactor = 0.72;
    state.flowSpeed = 0.42;
    state.faultedParts = [targetPart].filter(Boolean);
  } else {
    // FAILED / CRITICAL
    state.rpmFactor = 0;
    state.strokeSpeed = 0;
    state.flowSpeed = 0;
    state.thermalHeat = 0.92;
    state.thermalPart = targetPart;
    state.vibrationAmp = 0.012;
    state.vibrationPart = targetPart;
    state.particleMode = 'smoke';
    state.particlePart = targetPart;
    state.particleColor = 0x475569;
    state.faultedParts = [targetPart].filter(Boolean);
  }

  return state;
}

/**
 * Returns the compact preview mode list tailored to a specific machine's recorded assists.
 */
export function getPreviewModesForMachine(assists = []) {
  const base = [{ mode: 'RUNNING', label: 'Running' }];
  const seen = new Set(['RUNNING']);
  for (const g of assists) {
    const m = normalizeFaultMode(g.faultType);
    if (m && !seen.has(m)) {
      seen.add(m);
      base.push({ mode: m, label: FAULT_MODE_META[m]?.label || m });
    }
  }
  if (!seen.has('FAILED')) {
    base.push({ mode: 'FAILED', label: 'Failed' });
  }
  return base;
}

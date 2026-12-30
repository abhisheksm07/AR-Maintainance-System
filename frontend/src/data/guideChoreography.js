/**
 * Full 50-Problem Tailored 3D AR Animation Library (`GUIDE_CHOREOGRAPHY`).
 * Every single one of the 50 IndusXR fault guides across MACHINE-001..MACHINE-010
 * has its own multi-step animated sequence, real CAD `nodeMatch` targets,
 * matching procedural 3D tools (all 18 props), `meshMoves`, and fault mode.
 *
 * Keeps `STEP_CHOREOGRAPHY[machineId][stepNumber]` untouched for Unity compatibility.
 */

const step = (title, caption, target, opts = {}) => ({
  title,
  caption,
  target,
  durationSec: opts.durationSec || 3.4,
  xray: Boolean(opts.xray),
  explode: Boolean(opts.explode),
  runTest: Boolean(opts.runTest),
  prop: opts.prop || null,
  arrow: opts.arrow || null,
  meshMoves: opts.meshMoves || null
});

export const GUIDE_CHOREOGRAPHY = {
  // ── MACHINE-001 · Electric Induction Motor ──────────────────────────────
  'GUIDE-MTR-OVERHEAT': {
    machineId: 'MACHINE-001',
    title: 'Motor Overheating & Blocked Cooling Airflow',
    faultMode: 'OVERHEATING',
    steps: [
      step('Thermal Scan Frame', 'Scan motor frame cooling fins with IR gun (92 °C)', 'MotorCasing', { prop: { type: 'IrThermometer', target: 'MotorCasing', nodeMatch: 'motor frame' } }),
      step('Open Fan Cowl', 'Unscrew end-shield bolts & slide fan cover back', 'CoolingFan', { explode: true, prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'CoolingFan', nodeMatch: 'end shield bolt' }, meshMoves: [{ match: 'end shield bolt', offset: [-0.26, 0, 0] }, { match: 'fan cover', offset: [-0.62, 0, 0] }] }),
      step('Clean Cooling Fins', 'High-pressure blow & descale blocked cooling fins', 'MotorCasing', { prop: { type: 'UltrasonicCleanerWand', target: 'MotorCasing', nodeMatch: 'motor frame' }, arrow: { target: 'CoolingFan', kind: 'PULL_NEG_X' } }),
      step('Verify Cooled Temp', 'Confirm steady operating temp (< 60 °C OK)', 'MotorCasing', { runTest: true, prop: { type: 'IrThermometer', target: 'MotorCasing', nodeMatch: 'motor frame' } })
    ]
  },
  'GUIDE-MTR-VIBRATION': {
    machineId: 'MACHINE-001',
    title: 'Bearing Wear & High Radial Vibration',
    faultMode: 'EXCESSIVE_VIBRATION',
    steps: [
      step('Measure Vibration', 'Seat piezo puck on DE bearing (11.2 mm/s fault)', 'Bearings', { prop: { type: 'VibrationAnalyzer', target: 'Bearings', nodeMatch: 'de bearing', initialReading: '11.2 mm/s', reading: '11.2 mm/s' } }),
      step('Pull Fan & Expose Bearing', 'Open housing in X-Ray & pull cooling fan off shaft', 'CoolingFan', { xray: true, explode: true, prop: { type: 'BearingPuller', target: 'CoolingFan', nodeMatch: 'cooling fan' } }),
      step('Replace & Grease Bearing', 'Swap bearing race & pump fresh lithium EP2 grease', 'Bearings', { xray: true, explode: true, prop: { type: 'GreaseGun', target: 'Bearings', nodeMatch: 'de bearing' } }),
      step('Confirm ISO Green', 'Verify vibration drops to 1.5 mm/s OK', 'Bearings', { runTest: true, prop: { type: 'VibrationAnalyzer', target: 'Bearings', nodeMatch: 'de bearing', initialReading: '4.6 mm/s', reading: '1.5 mm/s OK' } })
    ]
  },
  'GUIDE-MTR-OVERLOAD': {
    machineId: 'MACHINE-001',
    title: 'Mechanical Overload & High Shaft Torque',
    faultMode: 'MECHANICAL_OVERLOAD',
    steps: [
      step('Laser Shaft Alignment', 'Check shaft concentricity & angular alignment', 'Shaft', { prop: { type: 'DiagnosticProbe', target: 'Shaft', nodeMatch: 'motor shaft' } }),
      step('Air-Gap Feeler Check', 'Measure rotor-to-stator radial air-gap clearance', 'Rotor', { xray: true, explode: true, prop: { type: 'FeelerGaugeSet', target: 'Rotor', nodeMatch: 'rotor core' } }),
      step('Load Current Check', 'Verify phase current & torque drop under spec', 'TerminalBox', { prop: { type: 'Multimeter', target: 'TerminalBox', nodeMatch: 'terminal block', reading: '22.0 A OK' }, meshMoves: [{ match: 'terminal box lid', offset: [0, 0.55, 0] }] }),
      step('Steady Thermal Check', 'Confirm nominal run temperature on shaft end', 'Shaft', { runTest: true, prop: { type: 'IrThermometer', target: 'Shaft', nodeMatch: 'motor shaft' } })
    ]
  },
  'GUIDE-MTR-PHASE-IMBALANCE': {
    machineId: 'MACHINE-001',
    title: 'Phase Imbalance & Loose Terminal Connection',
    faultMode: 'ELECTRICAL_FAULT',
    steps: [
      step('LOTO Isolate Feeder', 'Flip 415V breaker OFF & clamp personal LOTO lock', 'TerminalBox', { prop: { type: 'BreakerUnit', action: 'FLIP_OFF', target: 'TerminalBox' } }),
      step('Verify Zero Voltage', 'Lift terminal box lid & probe block (415 → 0.0 V AC)', 'TerminalBox', { prop: { type: 'Multimeter', target: 'TerminalBox', nodeMatch: 'terminal block', reading: '0.0 V AC' }, meshMoves: [{ match: 'terminal box lid', offset: [0, 0.65, 0] }] }),
      step('Torque Phase Lugs', 'Tighten loose U/V/W brass terminal studs', 'TerminalBox', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'TerminalBox', nodeMatch: 'terminal block' }, meshMoves: [{ match: 'terminal box lid', offset: [0, 0.65, 0] }] }),
      step('Confirm Balanced Phases', 'Restore power & confirm balanced 415 V OK', 'TerminalBox', { runTest: true, prop: { type: 'Multimeter', target: 'TerminalBox', nodeMatch: 'terminal block', reading: '415 V OK' } })
    ]
  },
  'GUIDE-MTR-NO-START': {
    machineId: 'MACHINE-001',
    title: 'Motor Fails to Start / Trips Immediately',
    faultMode: 'START_FAILURE',
    steps: [
      step('Swap Blown Fuse', 'Isolate MCC breaker OFF & swap blown phase fuse', 'TerminalBox', { prop: { type: 'BreakerUnit', action: 'SWAP_FUSE', target: 'TerminalBox' } }),
      step('Apply LOTO Lock', 'Clamp padlock & danger tag before opening terminal box', 'TerminalBox', { prop: { type: 'LotoPadlock', action: 'CLAMP', sideAnchor: true, target: 'TerminalBox' }, meshMoves: [{ match: 'terminal box lid', offset: [0, 0.65, 0] }] }),
      step('Megger Winding Test', 'Test stator insulation (0.8 MΩ → >250 MΩ OK)', 'Stator', { xray: true, prop: { type: 'InsulationTester', target: 'Stator', nodeMatch: 'stator coil', initialReading: '0.8 MΩ LOW', reading: '>250 MΩ OK' } }),
      step('Energize & Test Run', 'Flip breaker ON & confirm nominal rotor startup', 'MotorCasing', { runTest: true, prop: { type: 'BreakerUnit', action: 'FLIP_ON', target: 'TerminalBox' } })
    ]
  },

  // ── MACHINE-002 · Centrifugal Process Pump ──────────────────────────────
  'GUIDE-PMP-CAVITATION': {
    machineId: 'MACHINE-002',
    title: 'Cavitation, Gravel Noise & Impeller Pitting',
    faultMode: 'EXCESSIVE_VIBRATION',
    steps: [
      step('Bleed Suction Line', 'Check NPSH & bleed trapped vapor at suction flange', 'SuctionFlange', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'SuctionFlange', nodeMatch: 'suction flange' } }),
      step('Clear Inlet Strainer', 'Slide suction flange open & blow debris clear', 'SuctionFlange', { prop: { type: 'AirNozzle', target: 'SuctionFlange', nodeMatch: 'suction flange' }, meshMoves: [{ match: 'suction flange', offset: [0.48, 0, 0] }] }),
      step('Inspect Impeller Gap', 'X-Ray cutaway: measure wear-ring clearance', 'Impeller', { xray: true, explode: true, prop: { type: 'FeelerGaugeSet', target: 'Impeller', nodeMatch: 'impeller' } }),
      step('Verify Smooth Head', 'Re-prime & confirm steady discharge pressure', 'VoluteCasing', { runTest: true, prop: { type: 'PressureGauge', action: 'RISE', target: 'VoluteCasing', nodeMatch: 'discharge flange' } })
    ]
  },
  'GUIDE-PMP-SEAL-LEAK': {
    machineId: 'MACHINE-002',
    title: 'Mechanical Seal Leakage & Dripping Gland',
    faultMode: 'LEAKAGE',
    steps: [
      step('Isolate & Depressurize', 'Bleed casing to 0.0 bar before opening seal gland', 'VoluteCasing', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'VoluteCasing', nodeMatch: 'discharge flange' } }),
      step('Unbolt Motor Mounts', 'Loosen mounts & retract flexible coupling spacer', 'CouplingGuard', { prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'CouplingGuard', nodeMatch: 'motor mounting bolt' }, meshMoves: [{ match: 'flexible coupling', offset: [-0.42, 0, 0] }] }),
      step('Swap SiC Mechanical Seal', 'Pull worn ring, show green ghost, seat fresh SiC seal', 'MechanicalSeal', { xray: true, explode: true, prop: { type: 'SealSwapKit', target: 'MechanicalSeal', nodeMatch: 'mechanical seal' } }),
      step('Hydro Pressure Check', 'Pressurize slowly & confirm zero gland drip', 'VoluteCasing', { runTest: true, prop: { type: 'PressureGauge', action: 'RISE', target: 'VoluteCasing', nodeMatch: 'discharge flange' } })
    ]
  },
  'GUIDE-PMP-OVERHEAT': {
    machineId: 'MACHINE-002',
    title: 'Volute Overheating / Dead-Head Operation',
    faultMode: 'OVERHEATING',
    steps: [
      step('Scan Volute Temp', 'IR scan hot dead-headed volute casing (88 °C)', 'VoluteCasing', { prop: { type: 'IrThermometer', target: 'VoluteCasing', nodeMatch: 'volute casing' } }),
      step('Relieve Dead-Head', 'Open bypass & bleed excess discharge pressure', 'VoluteCasing', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'VoluteCasing', nodeMatch: 'discharge flange' } }),
      step('Refresh Bearing Oil', 'Drain degraded oil & refill clean ISO VG 68', 'BearingHousing', { xray: true, prop: { type: 'OilServiceKit', action: 'FILL', target: 'BearingHousing', nodeMatch: 'bearing housing' } }),
      step('Confirm Normal Temp', 'Verify volute cools down to 48 °C OK', 'VoluteCasing', { runTest: true, prop: { type: 'IrThermometer', target: 'VoluteCasing', nodeMatch: 'volute casing' } })
    ]
  },
  'GUIDE-PMP-LOW-FLOW': {
    machineId: 'MACHINE-002',
    title: 'Low Discharge Flow & Head Pressure',
    faultMode: 'LOW_PERFORMANCE',
    steps: [
      step('Check Discharge Head', 'Read low head pressure on discharge flange', 'VoluteCasing', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'VoluteCasing', nodeMatch: 'discharge flange' } }),
      step('Flush Suction Strainer', 'Wash scale & buildup from inlet flange screen', 'SuctionFlange', { prop: { type: 'UltrasonicCleanerWand', target: 'SuctionFlange', nodeMatch: 'suction flange' }, meshMoves: [{ match: 'suction flange', offset: [0.45, 0, 0] }] }),
      step('Check Wear Ring Gap', 'Verify radial impeller wear-ring tolerance', 'Impeller', { xray: true, explode: true, prop: { type: 'FeelerGaugeSet', target: 'Impeller', nodeMatch: 'impeller' } }),
      step('Restore 4.2 bar Head', 'Verify discharge rises smoothly to 4.2 bar', 'VoluteCasing', { runTest: true, prop: { type: 'PressureGauge', action: 'RISE', target: 'VoluteCasing', nodeMatch: 'discharge flange' } })
    ]
  },
  'GUIDE-PMP-OVERLOAD': {
    machineId: 'MACHINE-002',
    title: 'Shaft Misalignment & Torque Overload',
    faultMode: 'MECHANICAL_OVERLOAD',
    steps: [
      step('Measure Shaft Vibration', 'Read axial/radial FFT spike on bearing housing', 'BearingHousing', { prop: { type: 'VibrationAnalyzer', target: 'BearingHousing', nodeMatch: 'bearing housing', initialReading: '9.8 mm/s', reading: '9.8 mm/s' } }),
      step('Laser Shaft Alignment', 'Shim motor feet for ±0.02 mm laser alignment', 'PumpShaft', { xray: true, prop: { type: 'DiagnosticProbe', target: 'PumpShaft', nodeMatch: 'pump shaft' } }),
      step('Torque Mount Bolts', 'Cross-torque motor mounting bolts to spec', 'CouplingGuard', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'CouplingGuard', nodeMatch: 'motor mounting bolt' } }),
      step('Confirm Smooth Run', 'Verify vibration drops to 1.4 mm/s OK', 'BearingHousing', { runTest: true, prop: { type: 'VibrationAnalyzer', target: 'BearingHousing', nodeMatch: 'bearing housing', initialReading: '3.9 mm/s', reading: '1.4 mm/s OK' } })
    ]
  },

  // ── MACHINE-003 · Rotary Screw Air Compressor ───────────────────────────
  'GUIDE-CMP-OVERHEAT': {
    machineId: 'MACHINE-003',
    title: 'High Discharge Temperature & Fouled Aftercooler',
    faultMode: 'OVERHEATING',
    steps: [
      step('Scan Intercooler Core', 'Check fouled intercooler hot spot (104 °C)', 'Aftercooler', { prop: { type: 'IrThermometer', target: 'Aftercooler', nodeMatch: 'intercooler' } }),
      step('Bleed Air Receiver', 'Depressurize tank cleanly to 0.0 bar', 'OilSeparatorTank', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'OilSeparatorTank', nodeMatch: 'air receiver' } }),
      step('Wash Cooler Fins', 'Descale & blow dust out of intercooler finned tubes', 'Aftercooler', { explode: true, prop: { type: 'UltrasonicCleanerWand', target: 'Aftercooler', nodeMatch: 'intercooler' } }),
      step('Verify Discharge Temp', 'Confirm steady 62 °C OK under load', 'Aftercooler', { runTest: true, prop: { type: 'IrThermometer', target: 'Aftercooler', nodeMatch: 'intercooler' } })
    ]
  },
  'GUIDE-CMP-VIBRATION': {
    machineId: 'MACHINE-003',
    title: 'Compressor Knocking & Excessive Vibration',
    faultMode: 'EXCESSIVE_VIBRATION',
    steps: [
      step('Capture FFT Spike', 'Mount piezo puck on crankcase housing (13.1 mm/s)', 'ScrewRotors', { prop: { type: 'VibrationAnalyzer', target: 'ScrewRotors', nodeMatch: 'crankcase', initialReading: '13.1 mm/s', reading: '13.1 mm/s' } }),
      step('Slide Belt Guard & Torque', 'Open belt guard & torque frame mounting bolts', 'DriveMotor', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'DriveMotor', nodeMatch: 'motor pulley' }, meshMoves: [{ match: 'belt guard', offset: [-0.52, 0, 0] }] }),
      step('Check Rotor Play', 'Measure shaft runout & axial clearance', 'ScrewRotors', { xray: true, explode: true, prop: { type: 'DialIndicator', target: 'ScrewRotors', nodeMatch: 'flywheel' } }),
      step('Verify Quiet Run', 'Confirm vibration settles to 1.9 mm/s OK', 'ScrewRotors', { runTest: true, prop: { type: 'VibrationAnalyzer', target: 'ScrewRotors', nodeMatch: 'crankcase', initialReading: '4.5 mm/s', reading: '1.9 mm/s OK' } })
    ]
  },
  'GUIDE-CMP-LOW-PRESSURE': {
    machineId: 'MACHINE-003',
    title: 'Low Air Pressure & Restricted Intake Filter',
    faultMode: 'LOW_PERFORMANCE',
    steps: [
      step('Read Low Tank Pressure', 'Verify receiver struggles to reach setpoint', 'OilSeparatorTank', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'OilSeparatorTank', nodeMatch: 'air receiver' } }),
      step('Open Intake Filter', 'Lift filter housing & blow clogged dust clear', 'IntakeFilter', { prop: { type: 'AirNozzle', target: 'IntakeFilter', nodeMatch: 'intake air filter' }, meshMoves: [{ match: 'intake air filter', offset: [0, 0.42, 0] }] }),
      step('Install Fresh Filter', 'Seat new clean intake filter cartridge', 'IntakeFilter', { explode: true, prop: { type: 'SealSwapKit', target: 'IntakeFilter', nodeMatch: 'intake air filter' } }),
      step('Confirm Full Pressure', 'Verify air receiver builds to 7.5 bar OK', 'OilSeparatorTank', { runTest: true, prop: { type: 'PressureGauge', action: 'RISE', target: 'OilSeparatorTank', nodeMatch: 'air receiver' } })
    ]
  },
  'GUIDE-CMP-OIL-CARRYOVER': {
    machineId: 'MACHINE-003',
    title: 'Oil Carryover, Condensate & Separator Clog',
    faultMode: 'CONTAMINATION',
    steps: [
      step('Depressurize Receiver', 'Bleed air receiver safely to 0.0 bar', 'OilSeparatorTank', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'OilSeparatorTank', nodeMatch: 'air receiver' } }),
      step('Replace Separator Element', 'X-Ray cutaway: swap fouled separator cartridge', 'OilSeparatorTank', { xray: true, explode: true, prop: { type: 'SealSwapKit', target: 'OilSeparatorTank', nodeMatch: 'air receiver' } }),
      step('Drain & Refill Oil', 'Drain condensate & refill fresh ISO VG 46 oil', 'AirendHousing', { prop: { type: 'OilServiceKit', action: 'FILL', target: 'AirendHousing', nodeMatch: 'crankcase' } }),
      step('Verify Clean Output', 'Pressurize and confirm dry air discharge', 'OilSeparatorTank', { runTest: true, prop: { type: 'PressureGauge', action: 'RISE', target: 'OilSeparatorTank', nodeMatch: 'air receiver' } })
    ]
  },
  'GUIDE-CMP-OVERLOAD': {
    machineId: 'MACHINE-003',
    title: 'Drive Motor Overload & Belt Slippage',
    faultMode: 'MECHANICAL_OVERLOAD',
    steps: [
      step('LOTO Main Breaker', 'Lock out 415V compressor feeder before guard removal', 'ControlPanel', { prop: { type: 'BreakerUnit', action: 'FLIP_OFF', target: 'ControlPanel' } }),
      step('Check Belt Deflection', 'Slide belt guard off & measure deflection (18 → 7 mm)', 'DriveMotor', { prop: { type: 'BeltTensionGauge', target: 'DriveMotor', nodeMatch: 'motor pulley', initialReading: '18 mm LOOSE', reading: '7 mm OK' }, meshMoves: [{ match: 'belt guard', offset: [-0.52, 0, 0] }] }),
      step('Torque Drive Pulley', 'Tighten motor pulley & flywheel lockbolts', 'ScrewRotors', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'ScrewRotors', nodeMatch: 'flywheel' } }),
      step('Restart Nominal Load', 'Energize breaker & verify smooth amperage', 'ControlPanel', { runTest: true, prop: { type: 'BreakerUnit', action: 'FLIP_ON', target: 'ControlPanel' } })
    ]
  },

  // ── MACHINE-004 · Industrial Helical Gearbox ────────────────────────────
  'GUIDE-GBX-OVERHEAT': {
    machineId: 'MACHINE-004',
    title: 'Oil Sump Overheating & Blocked Breather',
    faultMode: 'OVERHEATING',
    steps: [
      step('Scan Sump Housing', 'IR scan hot lower gearbox sump (96 °C)', 'GearboxHousing', { prop: { type: 'IrThermometer', target: 'GearboxHousing', nodeMatch: 'lower housing' } }),
      step('Clear Blocked Breather', 'Blow lint/sludge from vent breather plug', 'OilSumpBreather', { prop: { type: 'AirNozzle', target: 'OilSumpBreather', nodeMatch: 'breather' } }),
      step('Swap EP Gear Oil', 'Drain oxidized oil & refill ISO VG 220 synthetic', 'OilSumpBreather', { prop: { type: 'OilServiceKit', action: 'FILL', target: 'OilSumpBreather', nodeMatch: 'lower housing' } }),
      step('Verify Thermal Drop', 'Confirm steady 61 °C OK during run', 'GearboxHousing', { runTest: true, prop: { type: 'IrThermometer', target: 'GearboxHousing', nodeMatch: 'lower housing' } })
    ]
  },
  'GUIDE-GBX-GEAR-WEAR': {
    machineId: 'MACHINE-004',
    title: 'Gear Tooth Pitting, Spalling & Vibration',
    faultMode: 'EXCESSIVE_VIBRATION',
    steps: [
      step('Capture Mesh FFT', 'Read gear-mesh vibration spike (10.6 mm/s)', 'HelicalBullGear', { prop: { type: 'VibrationAnalyzer', target: 'HelicalBullGear', nodeMatch: 'upper housing', initialReading: '10.6 mm/s', reading: '10.6 mm/s' } }),
      step('Open Inspection Cover', 'Unbolt cover bolts & lift inspection hatch', 'GearboxHousing', { prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'GearboxHousing', nodeMatch: 'cover bolt' }, meshMoves: [{ match: 'inspection cover', offset: [0, 0.52, 0] }] }),
      step('Measure Tooth Backlash', 'Mount dial indicator across helical bull gear teeth', 'HelicalBullGear', { xray: true, explode: true, prop: { type: 'DialIndicator', target: 'HelicalBullGear', nodeMatch: 'output gear' } }),
      step('Torque Hatch Cover', 'Re-seat gasket & star-torque cover bolts green', 'GearboxHousing', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'GearboxHousing', nodeMatch: 'cover bolt' } })
    ]
  },
  'GUIDE-GBX-SEAL-LEAK': {
    machineId: 'MACHINE-004',
    title: 'Double-Lip Shaft Oil Seal Weepage',
    faultMode: 'LEAKAGE',
    steps: [
      step('Drain Below Shaft', 'Drain sump oil below output seal journal line', 'OilSumpBreather', { prop: { type: 'OilServiceKit', action: 'DRAIN', target: 'OilSumpBreather', nodeMatch: 'lower housing' } }),
      step('Pull Coupling Hub', 'Extract output coupling hub with 2-jaw puller', 'OutputShaft', { explode: true, prop: { type: 'BearingPuller', target: 'OutputShaft', nodeMatch: 'output shaft' } }),
      step('Swap Viton Lip Seal', 'Install fresh double-lip seal + green seating ghost', 'OilSeals', { xray: true, explode: true, prop: { type: 'SealSwapKit', target: 'OilSeals', nodeMatch: 'oil seal' } }),
      step('Grease Lip & Refill', 'Pack lip cavity with EP2 grease & refill sump', 'OilSeals', { prop: { type: 'GreaseGun', target: 'OilSeals', nodeMatch: 'oil seal' } })
    ]
  },
  'GUIDE-GBX-OVERLOAD': {
    machineId: 'MACHINE-004',
    title: 'Output Shaft Torque Overload / Jammed Conveyor',
    faultMode: 'MECHANICAL_OVERLOAD',
    steps: [
      step('LOTO Drive Feeder', 'Isolate conveyor drive & apply personal padlock', 'GearboxHousing', { prop: { type: 'BreakerUnit', action: 'FLIP_OFF', target: 'GearboxHousing' } }),
      step('Laser Align Output', 'Verify output shaft alignment to conveyor head', 'OutputShaft', { prop: { type: 'DiagnosticProbe', target: 'OutputShaft', nodeMatch: 'output shaft' } }),
      step('Torque Cover & Inspect', 'Inspect pinion mesh & torque cover fasteners', 'GearboxHousing', { xray: true, prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'GearboxHousing', nodeMatch: 'cover bolt' } }),
      step('Verify Smooth Load', 'Confirm vibration clears under nominal torque', 'GearboxHousing', { runTest: true, prop: { type: 'VibrationAnalyzer', target: 'GearboxHousing', nodeMatch: 'lower housing', initialReading: '4.1 mm/s', reading: '1.6 mm/s OK' } })
    ]
  },
  'GUIDE-GBX-BEARING-PLAY': {
    machineId: 'MACHINE-004',
    title: 'Tapered Bearing Noise & Axial End-Play',
    faultMode: 'BEARING_WEAR',
    steps: [
      step('Measure Bearing Noise', 'Piezo reading on tapered bearing seat (9.2 mm/s)', 'TaperedBearings', { prop: { type: 'VibrationAnalyzer', target: 'TaperedBearings', nodeMatch: 'output shaft bearing', initialReading: '9.2 mm/s', reading: '9.2 mm/s' } }),
      step('Check Axial End-Play', 'Dial indicator sweep across output shaft end-play', 'TaperedBearings', { xray: true, explode: true, prop: { type: 'DialIndicator', target: 'TaperedBearings', nodeMatch: 'output shaft' } }),
      step('Verify Shim Preload', 'Check bearing retainer shim gap with feeler gauge', 'TaperedBearings', { xray: true, prop: { type: 'FeelerGaugeSet', target: 'TaperedBearings', nodeMatch: 'output shaft bearing' } }),
      step('Grease & Torque Retainer', 'Pack EP2 grease & torque bearing end-cap', 'TaperedBearings', { prop: { type: 'GreaseGun', target: 'TaperedBearings', nodeMatch: 'output shaft bearing' } })
    ]
  },

  // ── MACHINE-005 · Plate Heat Exchanger ──────────────────────────────────
  'GUIDE-PHE-FOULING': {
    machineId: 'MACHINE-005',
    title: 'Plate Pack Scaling, Fouling & Reduced Cooling',
    faultMode: 'OVERHEATING',
    steps: [
      step('Isolate & Bleed Loops', 'Bleed hot/cold loops to 0.0 bar at DN100 inlet', 'PortConnections', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'PortConnections', nodeMatch: 'hot water inlet' } }),
      step('Loosen Tie Bolts', 'Back off tightening nuts evenly to open plate pack', 'TieBolts', { explode: true, prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'TieBolts', nodeMatch: 'tightening nut' } }),
      step('CIP Descale Plates', 'Wash calcium scale off corrugated plates', 'PlatePack', { xray: true, explode: true, prop: { type: 'UltrasonicCleanerWand', target: 'PlatePack', nodeMatch: 'heat transfer plate' } }),
      step('Restore Flow & ΔT', 'Hydro-test & confirm nominal inlet pressure', 'PortConnections', { runTest: true, prop: { type: 'PressureGauge', action: 'RISE', target: 'PortConnections', nodeMatch: 'hot water inlet' } })
    ]
  },
  'GUIDE-PHE-GASKET-LEAK': {
    machineId: 'MACHINE-005',
    title: 'External Drip or Inter-Channel Gasket Bypass',
    faultMode: 'LEAKAGE',
    steps: [
      step('Bleed Loop Pressure', 'Confirm 0.0 bar on hot water inlet port', 'PortConnections', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'PortConnections', nodeMatch: 'hot water inlet' } }),
      step('Open Plate Pack', 'Loosen tie-bolt nuts diagonally without cocking plate', 'TieBolts', { explode: true, prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'TieBolts', nodeMatch: 'tightening nut' } }),
      step('Swap EPDM Gaskets', 'Pull worn gasket, show green ghost, seat fresh seal', 'PlateGaskets', { explode: true, prop: { type: 'SealSwapKit', target: 'PlateGaskets', nodeMatch: 'flange gasket' } }),
      step('Torque & Hydro-Test', 'Torque pack diagonally to dim A & confirm zero drip', 'TieBolts', { runTest: true, prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'TieBolts', nodeMatch: 'tightening nut' } })
    ]
  },
  'GUIDE-PHE-UNEVEN-PACK': {
    machineId: 'MACHINE-005',
    title: 'Uneven Tie-Bolt Tension & Cocked Pressure Plate',
    faultMode: 'MECHANICAL_OVERLOAD',
    steps: [
      step('Check Pack Gap A', 'Measure corner-to-corner pack pitch with feeler gauge', 'TieBolts', { prop: { type: 'FeelerGaugeSet', target: 'TieBolts', nodeMatch: 'tightening nut' } }),
      step('Loosen Evenly', 'Relieve over-tightened top/bottom tie nuts', 'TieBolts', { prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'TieBolts', nodeMatch: 'tightening nut' } }),
      step('Cross-Pattern Torque', 'Tighten diagonally until plate faces sit parallel', 'TieBolts', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'TieBolts', nodeMatch: 'tightening nut' } }),
      step('Verify A ±1 mm', 'Confirm uniform gap tolerance all around pack', 'TieBolts', { prop: { type: 'FeelerGaugeSet', target: 'TieBolts', nodeMatch: 'tightening nut' } })
    ]
  },
  'GUIDE-PHE-PORT-VIB': {
    machineId: 'MACHINE-005',
    title: 'Pipe Strain & Port Flange Water Hammer',
    faultMode: 'EXCESSIVE_VIBRATION',
    steps: [
      step('Measure Port Hammer', 'Capture water-hammer spike on DN100 flange (8.4 mm/s)', 'PortConnections', { prop: { type: 'VibrationAnalyzer', target: 'PortConnections', nodeMatch: 'hot water inlet', initialReading: '8.4 mm/s', reading: '8.4 mm/s' } }),
      step('Dampen Inlet Surge', 'Bleed trapped air pocket causing hydraulic hammer', 'PortConnections', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'PortConnections', nodeMatch: 'hot water inlet' } }),
      step('Torque Flange Studs', 'Re-torque port flange bolts to even gasket load', 'PortConnections', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'PortConnections', nodeMatch: 'flange gasket' } }),
      step('Confirm Stable Flow', 'Verify vibration drops to 1.2 mm/s OK', 'PortConnections', { runTest: true, prop: { type: 'VibrationAnalyzer', target: 'PortConnections', nodeMatch: 'hot water inlet', initialReading: '3.2 mm/s', reading: '1.2 mm/s OK' } })
    ]
  },
  'GUIDE-PHE-CARRY-BAR': {
    machineId: 'MACHINE-005',
    title: 'Plate Misalignment & Sticking Carrying Bar',
    faultMode: 'LOW_PERFORMANCE',
    steps: [
      step('Blow Bar Debris', 'Clear dried scale off upper carrying bar track', 'CarryingBar', { prop: { type: 'AirNozzle', target: 'CarryingBar', nodeMatch: 'carrying bar' } }),
      step('Lube Guide Track', 'Apply light film of synthetic grease along bar', 'CarryingBar', { prop: { type: 'GreaseGun', target: 'CarryingBar', nodeMatch: 'carrying bar' } }),
      step('Check Plate Alignment', 'Verify uniform gap pitch along plate hanger slots', 'PlatePack', { explode: true, prop: { type: 'FeelerGaugeSet', target: 'PlatePack', nodeMatch: 'heat transfer plate' } }),
      step('Close & Torque Pack', 'Re-tighten pack evenly to nominal dimension A', 'TieBolts', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'TieBolts', nodeMatch: 'tightening nut' } })
    ]
  },

  // ── MACHINE-006 · Hydraulic Actuator & Gear Pump ────────────────────────
  'GUIDE-HYD-ROD-LEAK': {
    machineId: 'MACHINE-006',
    title: 'Rod Seal Blow-Out & External Oil Leak',
    faultMode: 'LEAKAGE',
    steps: [
      step('Bleed Hydraulic Line', 'Zero accumulator & cylinder pressure (0.0 bar)', 'HydraulicHoses', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'HydraulicHoses', nodeMatch: 'pressure pipe' } }),
      step('Open Rod Gland', 'Loosen gland nut & extract worn wiper ring', 'RodSeals', { explode: true, prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'RodSeals', nodeMatch: 'rod gland' } }),
      step('Swap Rod Seal Kit', 'Seat fresh polyurethane rod seal & wiper ring', 'RodSeals', { xray: true, explode: true, prop: { type: 'SealSwapKit', target: 'RodSeals', nodeMatch: 'rod gland' } }),
      step('Pressurize & Check Zero Drip', 'Cycle stroke slowly & verify dry chrome rod', 'CylinderBarrel', { runTest: true, prop: { type: 'PressureGauge', action: 'RISE', target: 'CylinderBarrel', nodeMatch: 'pressure pipe' } })
    ]
  },
  'GUIDE-HYD-DRIFT': {
    machineId: 'MACHINE-006',
    title: 'Internal Piston Bypass & Cylinder Load Drift',
    faultMode: 'LOW_PERFORMANCE',
    steps: [
      step('Check Holding Pressure', 'Verify pressure decay under static load hold', 'CylinderBarrel', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'CylinderBarrel', nodeMatch: 'pressure pipe' } }),
      step('Inspect Bore Wear', 'X-Ray cutaway: check piston-to-bore clearance', 'PistonAssembly', { xray: true, explode: true, prop: { type: 'FeelerGaugeSet', target: 'PistonAssembly', nodeMatch: 'piston seal' } }),
      step('Swap Piston U-Cup Seal', 'Replace scored piston seal with fresh emerald ring', 'PistonAssembly', { xray: true, explode: true, prop: { type: 'SealSwapKit', target: 'PistonAssembly', nodeMatch: 'piston seal' } }),
      step('Confirm Solid Hold', 'Verify pressure holds steady with zero drift', 'CylinderBarrel', { runTest: true, prop: { type: 'PressureGauge', action: 'RISE', target: 'CylinderBarrel', nodeMatch: 'pressure pipe' } })
    ]
  },
  'GUIDE-HYD-OVERHEAT': {
    machineId: 'MACHINE-006',
    title: 'Hydraulic Oil Overheating (> 68 °C)',
    faultMode: 'OVERHEATING',
    steps: [
      step('Scan Oil Tank & Pump', 'IR scan hot reservoir & gear pump casing (76 °C)', 'GearPump', { prop: { type: 'IrThermometer', target: 'GearPump', nodeMatch: 'oil tank' } }),
      step('Replace Hydraulic Oil', 'Drain oxidized fluid & refill ISO VG 46 oil', 'GearPump', { prop: { type: 'OilServiceKit', action: 'FILL', target: 'GearPump', nodeMatch: 'oil tank' } }),
      step('Clean Breather & Filter', 'Blow dust from filler breather & return cooler', 'GearPump', { prop: { type: 'AirNozzle', target: 'GearPump', nodeMatch: 'filler breather' } }),
      step('Verify Cooled Temp', 'Confirm steady 46 °C OK under cycling', 'GearPump', { runTest: true, prop: { type: 'IrThermometer', target: 'GearPump', nodeMatch: 'oil tank' } })
    ]
  },
  'GUIDE-HYD-AERATION': {
    machineId: 'MACHINE-006',
    title: 'Oil Aeration, Cavitation & Jerky Stroke',
    faultMode: 'EXCESSIVE_VIBRATION',
    steps: [
      step('Measure Pump Cavitation', 'Detect entrained-air vibration on pump (10.2 mm/s)', 'GearPump', { prop: { type: 'VibrationAnalyzer', target: 'GearPump', nodeMatch: 'pump housing', initialReading: '10.2 mm/s', reading: '10.2 mm/s' } }),
      step('Seal Suction Line', 'Torque suction flange & hose clamps airtight', 'HydraulicHoses', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'HydraulicHoses', nodeMatch: 'suction pipe' } }),
      step('Bleed Trapped Air', 'Bleed air pockets through cylinder vent plug', 'CylinderBarrel', { xray: true, prop: { type: 'PressureGauge', action: 'BLEED', target: 'CylinderBarrel', nodeMatch: 'pressure pipe' } }),
      step('Verify Smooth Stroke', 'Confirm vibration clears to 1.6 mm/s OK', 'GearPump', { runTest: true, prop: { type: 'VibrationAnalyzer', target: 'GearPump', nodeMatch: 'pump housing', initialReading: '3.6 mm/s', reading: '1.6 mm/s OK' } })
    ]
  },
  'GUIDE-HYD-VALVE-STUCK': {
    machineId: 'MACHINE-006',
    title: 'Directional Valve Sticking & Pressure Spike',
    faultMode: 'MECHANICAL_OVERLOAD',
    steps: [
      step('Relieve Line Pressure', 'Bleed manifold pressure safely to 0.0 bar', 'DirectionalValve', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'DirectionalValve', nodeMatch: 'manifold' } }),
      step('Test Solenoid Coils', 'Check solenoid A/B coil continuity & resistance', 'DirectionalValve', { prop: { type: 'Multimeter', target: 'DirectionalValve', nodeMatch: 'solenoid a', reading: 'COIL OK' } }),
      step('Flush Spool Bore', 'Ultrasonic clean sticky spool & replace O-rings', 'DirectionalValve', { explode: true, prop: { type: 'UltrasonicCleanerWand', target: 'DirectionalValve', nodeMatch: 'valve spool' } }),
      step('Verify Crisp Shift', 'Restore pressure & verify smooth spool shifting', 'DirectionalValve', { runTest: true, prop: { type: 'PressureGauge', action: 'RISE', target: 'DirectionalValve', nodeMatch: 'manifold' } })
    ]
  },

  // ── MACHINE-007 · Planetary Gearbox Reducer ─────────────────────────────
  'GUIDE-PLG-OVERHEAT': {
    machineId: 'MACHINE-007',
    title: 'Planetary Sump Overheating (> 84 °C)',
    faultMode: 'OVERHEATING',
    steps: [
      step('Scan Reducer Housing', 'IR scan hot outer ring housing (91 °C)', 'HousingCover', { prop: { type: 'IrThermometer', target: 'HousingCover', nodeMatch: 'gear housing' } }),
      step('Change Synthetic Oil', 'Drain darkened gear oil & refill ISO VG 220', 'HousingCover', { prop: { type: 'OilServiceKit', action: 'FILL', target: 'HousingCover', nodeMatch: 'oil drain' } }),
      step('Blow Housing Fins', 'Remove caked dust from reducer outer shell', 'HousingCover', { prop: { type: 'AirNozzle', target: 'HousingCover', nodeMatch: 'gear housing' } }),
      step('Confirm Cool Run', 'Verify reducer stabilizes at 58 °C OK', 'HousingCover', { runTest: true, prop: { type: 'IrThermometer', target: 'HousingCover', nodeMatch: 'gear housing' } })
    ]
  },
  'GUIDE-PLG-SUN-WEAR': {
    machineId: 'MACHINE-007',
    title: 'Sun & Planet Gear Mesh Wear / Vibration',
    faultMode: 'EXCESSIVE_VIBRATION',
    steps: [
      step('Measure Mesh Spike', 'Capture planetary gear-mesh FFT (12.0 mm/s)', 'PlanetGears', { prop: { type: 'VibrationAnalyzer', target: 'PlanetGears', nodeMatch: 'gear housing', initialReading: '12.0 mm/s', reading: '12.0 mm/s' } }),
      step('Open Planetary Stage', 'X-Ray explode housing to inspect sun & planets', 'SunGear', { xray: true, explode: true, arrow: { target: 'SunGear', kind: 'PULL_Z' } }),
      step('Measure Gear Backlash', 'Dial indicator sweep across sun-planet tooth mesh', 'PlanetGears', { xray: true, explode: true, prop: { type: 'DialIndicator', target: 'PlanetGears', nodeMatch: 'sun gear' } }),
      step('Torque Housing Bolts', 'Close stage & re-torque housing flange bolts', 'HousingCover', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'HousingCover', nodeMatch: 'housing bolt' } })
    ]
  },
  'GUIDE-PLG-OVERLOAD': {
    machineId: 'MACHINE-007',
    title: 'Carrier Torque Overload (> 320 Nm)',
    faultMode: 'MECHANICAL_OVERLOAD',
    steps: [
      step('LOTO Drive Input', 'Lock out drive motor before inspecting output flange', 'HousingCover', { prop: { type: 'BreakerUnit', action: 'FLIP_OFF', target: 'HousingCover' } }),
      step('Laser Align Output', 'Verify concentric output shaft & load drum', 'PlanetCarrier', { prop: { type: 'DiagnosticProbe', target: 'PlanetCarrier', nodeMatch: 'output shaft' } }),
      step('Torque Output Bolts', 'Cross-torque carrier flange & housing fasteners', 'HousingCover', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'HousingCover', nodeMatch: 'housing bolt' } }),
      step('Confirm Smooth Torque', 'Run nominal load & confirm 1.5 mm/s OK', 'PlanetCarrier', { runTest: true, prop: { type: 'VibrationAnalyzer', target: 'PlanetCarrier', nodeMatch: 'output shaft', initialReading: '4.0 mm/s', reading: '1.5 mm/s OK' } })
    ]
  },
  'GUIDE-PLG-SEAL-LEAK': {
    machineId: 'MACHINE-007',
    title: 'Cassette Oil Seal Leak & Dust Ingress',
    faultMode: 'LEAKAGE',
    steps: [
      step('Drain Sump Oil', 'Drain gear oil below output shaft centerline', 'HousingCover', { prop: { type: 'OilServiceKit', action: 'DRAIN', target: 'HousingCover', nodeMatch: 'oil drain' } }),
      step('Pull Output Hub', 'Remove coupling hub with 2-jaw puller', 'PlanetCarrier', { explode: true, prop: { type: 'BearingPuller', target: 'PlanetCarrier', nodeMatch: 'output shaft' } }),
      step('Swap Cassette Seal', 'Install fresh cassette seal & green seating ghost', 'OilSeals', { xray: true, explode: true, prop: { type: 'SealSwapKit', target: 'OilSeals', nodeMatch: 'oil seal' } }),
      step('Grease & Refill Sump', 'Pack dust lip & refill gear oil to sight level', 'OilSeals', { prop: { type: 'GreaseGun', target: 'OilSeals', nodeMatch: 'oil seal' } })
    ]
  },
  'GUIDE-PLG-BEARING': {
    machineId: 'MACHINE-007',
    title: 'Planet Carrier Bearing Wear & Rumble',
    faultMode: 'BEARING_WEAR',
    steps: [
      step('Capture Rumble FFT', 'Read carrier bearing frequency (8.9 mm/s)', 'CarrierBearings', { prop: { type: 'VibrationAnalyzer', target: 'CarrierBearings', nodeMatch: 'output shaft', initialReading: '8.9 mm/s', reading: '8.9 mm/s' } }),
      step('Measure Axial Play', 'Mount dial indicator on carrier output journal', 'CarrierBearings', { xray: true, explode: true, prop: { type: 'DialIndicator', target: 'CarrierBearings', nodeMatch: 'planet carrier' } }),
      step('Pull & Grease Bearing', 'Extract worn bearing & pack fresh EP2 grease', 'CarrierBearings', { xray: true, explode: true, prop: { type: 'GreaseGun', target: 'CarrierBearings', nodeMatch: 'planet carrier' } }),
      step('Verify Quiet Bearing', 'Confirm vibration settles to 1.5 mm/s OK', 'CarrierBearings', { runTest: true, prop: { type: 'VibrationAnalyzer', target: 'CarrierBearings', nodeMatch: 'output shaft', initialReading: '3.4 mm/s', reading: '1.5 mm/s OK' } })
    ]
  },

  // ── MACHINE-008 · OS&Y Rising-Stem Gate Valve ───────────────────────────
  'GUIDE-VLV-STEM-LEAK': {
    machineId: 'MACHINE-008',
    title: 'Stuffing Box / Stem Packing Leak',
    faultMode: 'LEAKAGE',
    steps: [
      step('Bleed Pipeline Pressure', 'Verify line isolated & 0.0 bar at valve body', 'ValveBody', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'ValveBody', nodeMatch: 'valve body' } }),
      step('Loosen Gland Nuts', 'Back off gland follower eye-bolt nuts evenly', 'GlandFollower', { prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'GlandFollower', nodeMatch: 'gland nut' } }),
      step('Swap Packing Rings', 'Remove old rings & install braided graphite packing', 'StemPacking', { xray: true, explode: true, prop: { type: 'SealSwapKit', target: 'StemPacking', nodeMatch: 'packing' } }),
      step('Evenly Torque Gland', 'Snug gland nuts evenly until zero stem weep', 'GlandFollower', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'GlandFollower', nodeMatch: 'gland nut' } })
    ]
  },
  'GUIDE-VLV-PASSING': {
    machineId: 'MACHINE-008',
    title: 'Valve Seat Passing / Incomplete Shutoff',
    faultMode: 'LOW_PERFORMANCE',
    steps: [
      step('Test Downstream Leak', 'Confirm upstream/downstream pressure bypass', 'ValveBody', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'ValveBody', nodeMatch: 'valve body' } }),
      step('Expose Wedge & Seats', 'X-Ray explode bonnet to view gate & seat rings', 'WedgeGate', { xray: true, explode: true, arrow: { target: 'WedgeGate', kind: 'PULL_Z' } }),
      step('Check Gap & Flush Scale', 'Feeler-check seat contact & flush scale debris', 'WedgeGate', { xray: true, explode: true, prop: { type: 'FeelerGaugeSet', target: 'WedgeGate', nodeMatch: 'seat ring' } }),
      step('Verify Bubble-Tight', 'Hydro-test shutoff with zero passing pressure', 'ValveBody', { runTest: true, prop: { type: 'PressureGauge', action: 'RISE', target: 'ValveBody', nodeMatch: 'valve body' } })
    ]
  },
  'GUIDE-VLV-STIFF-STEM': {
    machineId: 'MACHINE-008',
    title: 'Stiff / Seized Handwheel & High Torque (> 85 Nm)',
    faultMode: 'MECHANICAL_OVERLOAD',
    steps: [
      step('Measure Breakaway Torque', 'Confirm excessive stem torque (> 85 Nm)', 'Handwheel', { prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'Handwheel', nodeMatch: 'handwheel' } }),
      step('Clean ACME Threads', 'Blow grit & rust scale off rising stem threads', 'ValveStem', { prop: { type: 'AirNozzle', target: 'ValveStem', nodeMatch: 'stem' } }),
      step('Lubricate Stem & Yoke', 'Pump synthetic anti-seize grease into yoke nut', 'ValveStem', { prop: { type: 'GreaseGun', target: 'ValveStem', nodeMatch: 'yoke nut' } }),
      step('Verify Smooth < 45 Nm', 'Confirm easy handwheel cycle under spec torque', 'Handwheel', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'Handwheel', nodeMatch: 'handwheel' } })
    ]
  },
  'GUIDE-VLV-BONNET-WEEP': {
    machineId: 'MACHINE-008',
    title: 'Bolted Bonnet Gasket Weep & Thermal Stress',
    faultMode: 'OVERHEATING',
    steps: [
      step('Thermal Check Bonnet', 'Scan uneven flange gradient across bonnet joint', 'BonnetGasket', { prop: { type: 'IrThermometer', target: 'BonnetGasket', nodeMatch: 'bonnet' } }),
      step('Loosen Bonnet Studs', 'Back off bonnet joint studs in star sequence', 'BonnetGasket', { prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'BonnetGasket', nodeMatch: 'bonnet' } }),
      step('Swap Spiral-Wound Gasket', 'Replace weeping bonnet gasket cleanly', 'BonnetGasket', { explode: true, prop: { type: 'SealSwapKit', target: 'BonnetGasket', nodeMatch: 'bonnet gasket' } }),
      step('Cross-Torque & Verify', 'Star-torque studs & confirm zero thermal weep', 'BonnetGasket', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'BonnetGasket', nodeMatch: 'bonnet' } })
    ]
  },
  'GUIDE-VLV-VIBRATION': {
    machineId: 'MACHINE-008',
    title: 'Wedge Chatter & Pipeline Flow Vibration',
    faultMode: 'EXCESSIVE_VIBRATION',
    steps: [
      step('Measure Chatter FFT', 'Capture valve body flow chatter (7.8 mm/s)', 'ValveBody', { prop: { type: 'VibrationAnalyzer', target: 'ValveBody', nodeMatch: 'valve body', initialReading: '7.8 mm/s', reading: '7.8 mm/s' } }),
      step('Check Wedge Guide Play', 'Dial indicator sweep on wedge guide clearance', 'WedgeGate', { xray: true, prop: { type: 'DialIndicator', target: 'WedgeGate', nodeMatch: 'wedge' } }),
      step('Torque Gland & Flanges', 'Tighten gland follower nuts & body flanges', 'GlandFollower', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'GlandFollower', nodeMatch: 'gland nut' } }),
      step('Confirm Quiet Flow', 'Verify flow vibration drops to 1.1 mm/s OK', 'ValveBody', { runTest: true, prop: { type: 'VibrationAnalyzer', target: 'ValveBody', nodeMatch: 'valve body', initialReading: '2.9 mm/s', reading: '1.1 mm/s OK' } })
    ]
  },

  // ── MACHINE-009 · Brushless Synchronous Alternator ──────────────────────
  'GUIDE-ALT-VOLTAGE-DROOP': {
    machineId: 'MACHINE-009',
    title: 'Output Voltage Droop / Unstable AVR Regulation',
    faultMode: 'ELECTRICAL_FAULT',
    steps: [
      step('Isolate & Verify Zero V', 'Flip breaker OFF & verify 0.0 V AC at terminals', 'VoltageRegulator', { prop: { type: 'Multimeter', target: 'VoltageRegulator', nodeMatch: 'terminal box', reading: '0.0 V AC' } }),
      step('Torque AVR Sensing Lugs', 'Tighten loose AVR voltage-sensing connections', 'VoltageRegulator', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'VoltageRegulator', nodeMatch: 'avr' } }),
      step('Verify Excitation Volts', 'Probe exciter field output leads', 'RectifierBridge', { xray: true, prop: { type: 'Multimeter', target: 'RectifierBridge', nodeMatch: 'exciter', reading: 'EXCITE OK' } }),
      step('Confirm 415 V Steady', 'Energize & verify rock-steady 415 V OK', 'VoltageRegulator', { runTest: true, prop: { type: 'Multimeter', target: 'VoltageRegulator', nodeMatch: 'terminal box', reading: '415 V OK' } })
    ]
  },
  'GUIDE-ALT-OVERHEAT': {
    machineId: 'MACHINE-009',
    title: 'Stator Winding Overheating (> 85 °C)',
    faultMode: 'OVERHEATING',
    steps: [
      step('Thermal Scan Stator', 'IR scan hot stator core & winding slots (98 °C)', 'StatorWindings', { xray: true, prop: { type: 'IrThermometer', target: 'StatorWindings', nodeMatch: 'stator' } }),
      step('Blow Cooling Ducts', 'Clear dust/lint blocking internal air passages', 'AlternatorHousing', { prop: { type: 'AirNozzle', target: 'AlternatorHousing', nodeMatch: 'alternator frame' } }),
      step('Megger Insulation Check', 'Verify stator insulation (1.2 MΩ → >250 MΩ OK)', 'StatorWindings', { xray: true, prop: { type: 'InsulationTester', target: 'StatorWindings', nodeMatch: 'stator', initialReading: '1.2 MΩ LOW', reading: '>250 MΩ OK' } }),
      step('Confirm Cool Load', 'Verify winding stabilizes at 58 °C OK', 'StatorWindings', { runTest: true, prop: { type: 'IrThermometer', target: 'StatorWindings', nodeMatch: 'stator' } })
    ]
  },
  'GUIDE-ALT-VIBRATION': {
    machineId: 'MACHINE-009',
    title: 'Bearing Wear & Generator Coupling Vibration',
    faultMode: 'EXCESSIVE_VIBRATION',
    steps: [
      step('Measure NDE Bearing', 'Capture vibration spike on NDE bracket (9.4 mm/s)', 'AltBearings', { prop: { type: 'VibrationAnalyzer', target: 'AltBearings', nodeMatch: 'nde bracket', initialReading: '9.4 mm/s', reading: '9.4 mm/s' } }),
      step('Laser Align Coupling', 'Align alternator SAE coupling to prime mover', 'CoolingPulley', { prop: { type: 'DiagnosticProbe', target: 'CoolingPulley', nodeMatch: 'coupling disc' } }),
      step('Relubricate Bearings', 'Pump fresh high-temp bearing grease into race', 'AltBearings', { xray: true, prop: { type: 'GreaseGun', target: 'AltBearings', nodeMatch: 'nde bracket' } }),
      step('Verify ISO Green', 'Confirm vibration settles to 1.3 mm/s OK', 'AltBearings', { runTest: true, prop: { type: 'VibrationAnalyzer', target: 'AltBearings', nodeMatch: 'nde bracket', initialReading: '3.8 mm/s', reading: '1.3 mm/s OK' } })
    ]
  },
  'GUIDE-ALT-DIODE-FAIL': {
    machineId: 'MACHINE-009',
    title: 'Shorted Rotating Diode / Excitation Loss',
    faultMode: 'START_FAILURE',
    steps: [
      step('LOTO Prime Mover', 'Lock out excitation feeder & prime mover start', 'AlternatorHousing', { prop: { type: 'LotoPadlock', action: 'CLAMP', sideAnchor: true, target: 'AlternatorHousing' } }),
      step('Expose Rectifier Hub', 'X-Ray explode housing to access rotating diodes', 'RectifierBridge', { xray: true, explode: true, arrow: { target: 'RectifierBridge', kind: 'PULL_NEG_X' } }),
      step('Test Diode Bridge', 'Probe forward/reverse resistance across diodes', 'RectifierBridge', { xray: true, explode: true, prop: { type: 'Multimeter', target: 'RectifierBridge', nodeMatch: 'rectifier', reading: 'DIODE OK' } }),
      step('Restore 415 V Build-Up', 'Energize exciter & confirm clean 415 V OK', 'VoltageRegulator', { runTest: true, prop: { type: 'Multimeter', target: 'VoltageRegulator', nodeMatch: 'terminal box', reading: '415 V OK' } })
    ]
  },
  'GUIDE-ALT-OVERLOAD': {
    machineId: 'MACHINE-009',
    title: 'Generator Over-Torque & Frequency Sag',
    faultMode: 'MECHANICAL_OVERLOAD',
    steps: [
      step('Check Coupling Tension', 'Inspect SAE coupling deflection under load', 'CoolingPulley', { prop: { type: 'BeltTensionGauge', target: 'CoolingPulley', nodeMatch: 'coupling disc', initialReading: '14 mm HIGH', reading: '4 mm OK' } }),
      step('Check Phase Balance', 'Measure 3-phase current split across terminals', 'VoltageRegulator', { prop: { type: 'Multimeter', target: 'VoltageRegulator', nodeMatch: 'terminal box', reading: 'BALANCED OK' } }),
      step('Torque Coupling Discs', 'Tighten SAE coupling disc bolts in star order', 'CoolingPulley', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'CoolingPulley', nodeMatch: 'coupling disc' } }),
      step('Verify 50 Hz / 415 V', 'Confirm steady frequency & voltage under load', 'VoltageRegulator', { runTest: true, prop: { type: 'Multimeter', target: 'VoltageRegulator', nodeMatch: 'terminal box', reading: '50 Hz OK' } })
    ]
  },

  // ── MACHINE-010 · Journal-Bearing Turbocharger ──────────────────────────
  'GUIDE-TRB-OIL-COKE': {
    machineId: 'MACHINE-010',
    title: 'CHRA Heat Soak & Oil Coking Blockage',
    faultMode: 'OVERHEATING',
    steps: [
      step('Verify Cooled Housing', 'IR check turbine housing cooled safely < 50 °C', 'TurbineHousing', { prop: { type: 'IrThermometer', target: 'TurbineHousing', nodeMatch: 'turbine housing' } }),
      step('Drain Coked Oil', 'Drain baked carbon deposits from oil drain line', 'CenterHousing', { prop: { type: 'OilServiceKit', action: 'DRAIN', target: 'CenterHousing', nodeMatch: 'oil drain' } }),
      step('Flush CHRA Gallery', 'Ultrasonic solvent flush through center bearing core', 'CenterHousing', { xray: true, explode: true, prop: { type: 'UltrasonicCleanerWand', target: 'CenterHousing', nodeMatch: 'centre housing' } }),
      step('Confirm Clean Oil Flow', 'Prime clean synthetic oil through CHRA', 'CenterHousing', { runTest: true, prop: { type: 'OilServiceKit', action: 'FILL', target: 'CenterHousing', nodeMatch: 'centre housing' } })
    ]
  },
  'GUIDE-TRB-BEARING-PLAY': {
    machineId: 'MACHINE-010',
    title: 'Journal Bearing Play & Wheel Scuffing',
    faultMode: 'EXCESSIVE_VIBRATION',
    steps: [
      step('Remove Compressor Cover', 'Unbolt housing & slide compressor cover clear', 'CompressorHousing', { prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'CompressorHousing', nodeMatch: 'compressor housing' }, meshMoves: [{ match: 'compressor housing', offset: [-0.58, 0, 0] }] }),
      step('Measure Shaft Play', 'Dial indicator axial/radial check on shaft nut', 'CompressorWheel', { xray: true, explode: true, prop: { type: 'DialIndicator', target: 'CompressorWheel', nodeMatch: 'compressor wheel' } }),
      step('Swap Floating Bearing', 'Install fresh journal bearing & thrust collar', 'JournalBearings', { xray: true, explode: true, prop: { type: 'SealSwapKit', target: 'JournalBearings', nodeMatch: 'thrust collar' } }),
      step('Verify Spec Clearance', 'Re-check dial indicator runout within tolerance', 'CompressorWheel', { xray: true, prop: { type: 'DialIndicator', target: 'CompressorWheel', nodeMatch: 'compressor wheel' } })
    ]
  },
  'GUIDE-TRB-LOW-BOOST': {
    machineId: 'MACHINE-010',
    title: 'Low Boost Pressure & Stuck Wastegate',
    faultMode: 'LOW_PERFORMANCE',
    steps: [
      step('Check Low Boost', 'Measure deficient charge boost pressure', 'WastegateActuator', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'WastegateActuator', nodeMatch: 'wastegate actuator' } }),
      step('Free Wastegate Hinge', 'Lubricate seized wastegate pivot arm & linkage', 'WastegateActuator', { prop: { type: 'GreaseGun', target: 'WastegateActuator', nodeMatch: 'wastegate' } }),
      step('Verify Flap Seating', 'Check wastegate valve flap shutoff gap', 'WastegateActuator', { explode: true, prop: { type: 'FeelerGaugeSet', target: 'WastegateActuator', nodeMatch: 'wastegate valve' } }),
      step('Verify Target Boost', 'Confirm smooth boost climb to spec bar', 'WastegateActuator', { runTest: true, prop: { type: 'PressureGauge', action: 'RISE', target: 'WastegateActuator', nodeMatch: 'wastegate actuator' } })
    ]
  },
  'GUIDE-TRB-OIL-LEAK': {
    machineId: 'MACHINE-010',
    title: 'Oil Seepage Into Compressor Intake Duct',
    faultMode: 'LEAKAGE',
    steps: [
      step('Slide Compressor Off', 'Pull compressor housing clear to expose wheel', 'CompressorHousing', { prop: { type: 'AirNozzle', target: 'CompressorHousing', nodeMatch: 'compressor housing' }, meshMoves: [{ match: 'compressor housing', offset: [-0.58, 0, 0] }] }),
      step('Degrease Intake Duct', 'Wash oil mist off compressor wheel & shroud', 'CompressorWheel', { explode: true, prop: { type: 'UltrasonicCleanerWand', target: 'CompressorWheel', nodeMatch: 'compressor wheel' } }),
      step('Swap Piston-Ring Seal', 'Replace worn compressor backplate oil seal ring', 'JournalBearings', { xray: true, explode: true, prop: { type: 'SealSwapKit', target: 'JournalBearings', nodeMatch: 'thrust collar' } }),
      step('Confirm Dry Boost', 'Pressurize and confirm clean oil-free intake', 'CompressorHousing', { runTest: true, prop: { type: 'PressureGauge', action: 'RISE', target: 'CompressorHousing', nodeMatch: 'compressor housing' } })
    ]
  },
  'GUIDE-TRB-SURGE': {
    machineId: 'MACHINE-010',
    title: 'Compressor Surge & Over-Boost Spike',
    faultMode: 'MECHANICAL_OVERLOAD',
    steps: [
      step('Capture Surge FFT', 'Detect aerodynamic surge pulsing (11.4 mm/s)', 'CompressorWheel', { prop: { type: 'VibrationAnalyzer', target: 'CompressorWheel', nodeMatch: 'centre housing', initialReading: '11.4 mm/s', reading: '11.4 mm/s' } }),
      step('Test Crack Pressure', 'Verify wastegate diaphragm crack pressure', 'WastegateActuator', { prop: { type: 'PressureGauge', action: 'BLEED', target: 'WastegateActuator', nodeMatch: 'wastegate actuator' } }),
      step('Adjust Rod Locknut', 'Calibrate wastegate actuator rod length & torque', 'WastegateActuator', { prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'WastegateActuator', nodeMatch: 'wastegate' } }),
      step('Confirm Smooth Boost', 'Verify surge-free nominal boost curve', 'WastegateActuator', { runTest: true, prop: { type: 'PressureGauge', action: 'RISE', target: 'WastegateActuator', nodeMatch: 'wastegate actuator' } })
    ]
  }
};

export function getGuideChoreography(guideCode) {
  if (!guideCode) return null;
  return GUIDE_CHOREOGRAPHY[String(guideCode).trim().toUpperCase()] || null;
}

/** Converts one step inside a guide choreography into the single-step object shape expected by InductionMotor3DViewer. */
export function buildViewerChoreoForStep(guideStep) {
  if (!guideStep) return null;
  return {
    durationSec: guideStep.durationSec || 3.4,
    beats: [
      {
        caption: guideStep.caption || guideStep.title || '',
        tStart: 0.0,
        tEnd: 1.0,
        prop: guideStep.prop || null,
        arrow: guideStep.arrow || null,
        meshMoves: guideStep.meshMoves || null,
        xray: Boolean(guideStep.xray),
        explode: Boolean(guideStep.explode),
        runTest: Boolean(guideStep.runTest)
      }
    ]
  };
}

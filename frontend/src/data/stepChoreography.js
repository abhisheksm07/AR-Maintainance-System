/**
 * Declarative 3D step-by-step choreography timelines for ALL 10 IndusXR machines (47 steps).
 * Shared as the single source of truth by both Web Three.js (InductionMotor3DViewer.jsx)
 * and Unity (exported to Assets/Resources/IndusXR/step_choreography.json).
 */

export const STEP_CHOREOGRAPHY = {
  'MACHINE-001': {
    1: {
      durationSec: 6.0,
      beats: [
        { caption: 'Switch 415V MCC isolator breaker OFF', tStart: 0.0, tEnd: 0.25, prop: { type: 'BreakerUnit', action: 'FLIP_OFF', target: 'TerminalBox' } },
        { caption: 'Swap blown phase fuse cartridge', tStart: 0.25, tEnd: 0.5, prop: { type: 'BreakerUnit', action: 'SWAP_FUSE', target: 'TerminalBox' } },
        { caption: 'Clamp personal LOTO padlock & danger tag', tStart: 0.5, tEnd: 0.72, prop: { type: 'LotoPadlock', action: 'CLAMP', sideAnchor: true, target: 'TerminalBox' }, arrow: { target: 'TerminalBox', kind: 'PULL_Y' } },
        { caption: 'Lift terminal box lid & verify 0.0 V AC', tStart: 0.72, tEnd: 1.0, prop: { type: 'Multimeter', target: 'TerminalBox', nodeMatch: 'terminal block', reading: '0.0 V AC' }, meshMoves: [{ match: 'terminal box lid', offset: [0, 0.65, 0] }] }
      ]
    },
    2: {
      durationSec: 4.5,
      beats: [
        { caption: 'Scan motor frame cooling fins with IR gun', tStart: 0.0, tEnd: 0.55, prop: { type: 'IrThermometer', target: 'MotorCasing' } },
        { caption: 'Inspect rear fan cowl intake grille', tStart: 0.55, tEnd: 1.0, prop: { type: 'AirNozzle', target: 'CoolingFan' }, arrow: { target: 'CoolingFan', kind: 'PULL_NEG_X' } }
      ]
    },
    3: {
      durationSec: 5.5,
      beats: [
        { caption: 'Unscrew rear end-shield bolts', tStart: 0.0, tEnd: 0.35, prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'CoolingFan', nodeMatch: 'end shield bolt' }, meshMoves: [{ match: 'end shield bolt', offset: [-0.28, 0, 0], spin: true }] },
        { caption: 'Slide fan cover backward', tStart: 0.35, tEnd: 0.65, arrow: { target: 'CoolingFan', kind: 'PULL_NEG_X' }, meshMoves: [{ match: 'fan cover', offset: [-0.72, 0, 0] }] },
        { caption: 'Pull cooling fan off shaft with 2-jaw puller', tStart: 0.65, tEnd: 1.0, prop: { type: 'BearingPuller', target: 'CoolingFan' }, meshMoves: [{ match: 'fan cover', offset: [-0.72, 0, 0] }, { match: 'cooling fan', offset: [-0.45, 0, 0] }] }
      ]
    },
    4: {
      durationSec: 5.5,
      beats: [
        { caption: 'Open motor housing into X-Ray cutaway', tStart: 0.0, tEnd: 0.45, xray: true, explode: true, arrow: { target: 'Stator', kind: 'PULL_X' } },
        { caption: 'Check stator winding & bearing play', tStart: 0.45, tEnd: 1.0, xray: true, explode: true, prop: { type: 'DialIndicator', target: 'Bearings' } }
      ]
    },
    5: {
      durationSec: 5.0,
      beats: [
        { caption: 'Blow dust & lint off cooling fins (< 2 bar)', tStart: 0.0, tEnd: 0.55, prop: { type: 'AirNozzle', target: 'MotorCasing' } },
        { caption: 'Install fresh replacement cooling fan', tStart: 0.55, tEnd: 1.0, explode: true, prop: { type: 'SealSwapKit', target: 'CoolingFan' } }
      ]
    },
    6: {
      durationSec: 5.0,
      beats: [
        { caption: 'Re-seat fan cowl & end shields', tStart: 0.0, tEnd: 0.45, arrow: { target: 'CoolingFan', kind: 'PULL_X' }, meshMoves: [{ match: 'fan cover', offset: [0, 0, 0] }] },
        { caption: 'Star-pattern torque end-shield bolts (OK)', tStart: 0.45, tEnd: 1.0, prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'Shaft', nodeMatch: 'end shield bolt' } }
      ]
    },
    7: {
      durationSec: 5.0,
      beats: [
        { caption: 'Remove LOTO padlock & danger tag', tStart: 0.0, tEnd: 0.35, prop: { type: 'LotoPadlock', action: 'RELEASE', sideAnchor: true, target: 'TerminalBox' } },
        { caption: 'Switch isolator ON & run nominal test', tStart: 0.35, tEnd: 0.7, prop: { type: 'BreakerUnit', action: 'FLIP_ON', target: 'TerminalBox' }, runTest: true },
        { caption: 'Verify steady casing temperature', tStart: 0.7, tEnd: 1.0, prop: { type: 'IrThermometer', target: 'Bearings' }, runTest: true }
      ]
    }
  },

  'MACHINE-002': {
    1: {
      durationSec: 5.5,
      beats: [
        { caption: 'Switch pump drive breaker OFF & lock out', tStart: 0.0, tEnd: 0.45, prop: { type: 'BreakerUnit', action: 'FLIP_OFF', target: 'SuctionFlange', nodeMatch: 'suction flange' } },
        { caption: 'Apply LOTO tag & bleed casing to 0.0 bar', tStart: 0.45, tEnd: 1.0, prop: { type: 'PressureGauge', action: 'BLEED', target: 'VoluteCasing', nodeMatch: 'discharge flange' } }
      ]
    },
    2: {
      durationSec: 4.5,
      beats: [
        { caption: 'Slide suction flange to inspect strainer', tStart: 0.0, tEnd: 0.5, arrow: { target: 'SuctionFlange', nodeMatch: 'suction flange', kind: 'PULL_X' }, meshMoves: [{ match: 'suction flange', offset: [0.55, 0, 0] }] },
        { caption: 'Clear cavitation debris from inlet', tStart: 0.5, tEnd: 1.0, prop: { type: 'AirNozzle', target: 'SuctionFlange', nodeMatch: 'suction flange' }, meshMoves: [{ match: 'suction flange', offset: [0.55, 0, 0] }] }
      ]
    },
    3: {
      durationSec: 5.0,
      beats: [
        { caption: 'Unbolt coupling guard & motor mounts', tStart: 0.0, tEnd: 0.5, prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'CouplingGuard' }, meshMoves: [{ match: 'motor mounting bolt', offset: [0, 0.25, 0], spin: true }] },
        { caption: 'Pull flexible coupling spacer apart', tStart: 0.5, tEnd: 1.0, arrow: { target: 'CouplingGuard', kind: 'PULL_NEG_X' }, meshMoves: [{ match: 'flexible coupling', offset: [-0.45, 0, 0] }] }
      ]
    },
    4: {
      durationSec: 5.0,
      beats: [
        { caption: 'Open volute casing in X-Ray exploded view', tStart: 0.0, tEnd: 0.5, xray: true, explode: true, arrow: { target: 'Impeller', kind: 'PULL_X' } },
        { caption: 'Inspect impeller vanes & seal faces', tStart: 0.5, tEnd: 1.0, xray: true, explode: true, prop: { type: 'DialIndicator', target: 'Impeller' } }
      ]
    },
    5: {
      durationSec: 5.0,
      beats: [
        { caption: 'Drain & refill bearing housing oil', tStart: 0.0, tEnd: 0.5, xray: true, prop: { type: 'OilServiceKit', action: 'FILL', target: 'BearingHousing' } },
        { caption: 'Swap worn seal ring for new SiC cartridge', tStart: 0.5, tEnd: 1.0, explode: true, xray: true, prop: { type: 'SealSwapKit', target: 'MechanicalSeal', nodeMatch: 'mechanical seal' } }
      ]
    },
    6: {
      durationSec: 5.0,
      beats: [
        { caption: 'Laser-align pump & motor shafts (±0.02 mm)', tStart: 0.0, tEnd: 0.6, prop: { type: 'DiagnosticProbe', target: 'BearingHousing' } },
        { caption: 'Re-torque coupling guard bolts green', tStart: 0.6, tEnd: 1.0, prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'CouplingGuard' } }
      ]
    },
    7: {
      durationSec: 5.0,
      beats: [
        { caption: 'Energize drive & prime volute casing', tStart: 0.0, tEnd: 0.5, prop: { type: 'BreakerUnit', action: 'FLIP_ON', target: 'VoluteCasing' }, runTest: true },
        { caption: 'Verify discharge pressure builds steady', tStart: 0.5, tEnd: 1.0, prop: { type: 'PressureGauge', action: 'RISE', target: 'VoluteCasing', nodeMatch: 'discharge flange' }, runTest: true }
      ]
    }
  },

  'MACHINE-003': {
    1: {
      durationSec: 5.5,
      beats: [
        { caption: 'Lock out 415V compressor breaker', tStart: 0.0, tEnd: 0.45, prop: { type: 'BreakerUnit', action: 'FLIP_OFF', target: 'ControlPanel' } },
        { caption: 'Depressurize air receiver to 0.0 bar', tStart: 0.45, tEnd: 1.0, prop: { type: 'PressureGauge', action: 'BLEED', target: 'OilSeparatorTank' } }
      ]
    },
    2: {
      durationSec: 4.5,
      beats: [
        { caption: 'Lift clogged intake air filter', tStart: 0.0, tEnd: 0.5, arrow: { target: 'IntakeFilter', kind: 'PULL_Y' }, meshMoves: [{ match: 'intake air filter', offset: [0, 0.45, 0] }] },
        { caption: 'Clear dust from filter housing', tStart: 0.5, tEnd: 1.0, prop: { type: 'AirNozzle', target: 'IntakeFilter' } }
      ]
    },
    3: {
      durationSec: 4.5,
      beats: [
        { caption: 'Blow dust off intercooler / aftercooler core', tStart: 0.0, tEnd: 1.0, prop: { type: 'AirNozzle', target: 'Aftercooler' } }
      ]
    },
    4: {
      durationSec: 5.0,
      beats: [
        { caption: 'Inspect separator tank in X-Ray cutaway', tStart: 0.0, tEnd: 0.5, xray: true, explode: true },
        { caption: 'Swap worn oil separator element', tStart: 0.5, tEnd: 1.0, xray: true, prop: { type: 'SealSwapKit', target: 'OilSeparatorTank' } }
      ]
    },
    5: {
      durationSec: 5.0,
      beats: [
        { caption: 'Drain degraded compressor oil', tStart: 0.0, tEnd: 0.5, prop: { type: 'OilServiceKit', action: 'DRAIN', target: 'AirendHousing' } },
        { caption: 'Refill ISO VG 46 synthetic oil to sight line', tStart: 0.5, tEnd: 1.0, prop: { type: 'OilServiceKit', action: 'FILL', target: 'AirendHousing' } }
      ]
    },
    6: {
      durationSec: 4.5,
      beats: [
        { caption: 'Slide belt guard off & check tension', tStart: 0.0, tEnd: 0.5, arrow: { target: 'DriveMotor', kind: 'PULL_NEG_X' }, meshMoves: [{ match: 'belt guard', offset: [-0.55, 0, 0] }] },
        { caption: 'Torque drive pulley & flywheel fasteners', tStart: 0.5, tEnd: 1.0, prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'ScrewRotors' } }
      ]
    },
    7: {
      durationSec: 5.0,
      beats: [
        { caption: 'Energize drive & monitor discharge temp', tStart: 0.0, tEnd: 0.5, prop: { type: 'BreakerUnit', action: 'FLIP_ON', target: 'ControlPanel' }, runTest: true },
        { caption: 'Scan cylinder head & tank temperature', tStart: 0.5, tEnd: 1.0, prop: { type: 'IrThermometer', target: 'AirendHousing' }, runTest: true }
      ]
    }
  },

  'MACHINE-004': {
    1: {
      durationSec: 5.0,
      beats: [
        { caption: 'Switch conveyor drive breaker OFF', tStart: 0.0, tEnd: 0.5, prop: { type: 'BreakerUnit', action: 'FLIP_OFF', target: 'GearboxHousing' } },
        { caption: 'Clamp LOTO lock & mechanical brake tag', tStart: 0.5, tEnd: 1.0, prop: { type: 'LotoPadlock', action: 'CLAMP', sideAnchor: true, target: 'GearboxHousing' } }
      ]
    },
    2: {
      durationSec: 4.5,
      beats: [
        { caption: 'Unscrew drain plug & sample EP oil', tStart: 0.0, tEnd: 0.55, prop: { type: 'OilServiceKit', action: 'DRAIN', target: 'OilSumpBreather' }, meshMoves: [{ match: 'drain plug', offset: [0, -0.25, 0], spin: true }] },
        { caption: 'Lift & inspect breather vent cap', tStart: 0.55, tEnd: 1.0, arrow: { target: 'OilSumpBreather', kind: 'PULL_Y' }, meshMoves: [{ match: 'breather', offset: [0, 0.35, 0] }] }
      ]
    },
    3: {
      durationSec: 5.0,
      beats: [
        { caption: 'Unscrew inspection cover bolts 1..8', tStart: 0.0, tEnd: 0.45, prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'GearboxHousing', nodeMatch: 'cover bolt' }, meshMoves: [{ match: 'cover bolt', offset: [0, 0.28, 0], spin: true }] },
        { caption: 'Lift cover & insert borescope probe', tStart: 0.45, tEnd: 1.0, prop: { type: 'DiagnosticProbe', target: 'HelicalBullGear' }, meshMoves: [{ match: 'inspection cover', offset: [0, 0.65, 0] }] }
      ]
    },
    4: {
      durationSec: 5.0,
      beats: [
        { caption: 'Expose bull gear & pinion in X-Ray explode', tStart: 0.0, tEnd: 0.45, xray: true, explode: true },
        { caption: 'Measure tooth backlash with dial indicator', tStart: 0.45, tEnd: 1.0, xray: true, explode: true, prop: { type: 'DialIndicator', target: 'HelicalBullGear' } }
      ]
    },
    5: {
      durationSec: 5.0,
      beats: [
        { caption: 'Pull worn tapered bearing assembly', tStart: 0.0, tEnd: 0.5, explode: true, xray: true, prop: { type: 'BearingPuller', target: 'TaperedBearings' } },
        { caption: 'Install fresh double-lip oil seals', tStart: 0.5, tEnd: 1.0, explode: true, xray: true, prop: { type: 'SealSwapKit', target: 'OilSeals' } }
      ]
    },
    6: {
      durationSec: 5.0,
      beats: [
        { caption: 'Refill ISO VG 220 synthetic EP oil', tStart: 0.0, tEnd: 0.5, prop: { type: 'OilServiceKit', action: 'FILL', target: 'OilSumpBreather' } },
        { caption: 'Re-torque cover bolts in star sequence', tStart: 0.5, tEnd: 1.0, prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'GearboxHousing', nodeMatch: 'cover bolt' } }
      ]
    },
    7: {
      durationSec: 5.0,
      beats: [
        { caption: 'Unlock & start controlled load run', tStart: 0.0, tEnd: 0.5, prop: { type: 'BreakerUnit', action: 'FLIP_ON', target: 'InputPinion' }, runTest: true },
        { caption: 'Verify bearing housing thermal stability', tStart: 0.5, tEnd: 1.0, prop: { type: 'IrThermometer', target: 'TaperedBearings' }, runTest: true }
      ]
    }
  },

  'MACHINE-005': {
    1: {
      durationSec: 5.0,
      beats: [
        { caption: 'Tag out hot/cold loop port valves', tStart: 0.0, tEnd: 0.45, prop: { type: 'LotoPadlock', action: 'CLAMP', sideAnchor: true, target: 'PortConnections' } },
        { caption: 'Bleed exchanger pressure to 0.0 bar', tStart: 0.45, tEnd: 1.0, prop: { type: 'PressureGauge', action: 'BLEED', target: 'PortConnections', nodeMatch: 'hot water inlet' } }
      ]
    },
    2: {
      durationSec: 4.5,
      beats: [
        { caption: 'Measure pack compression Dimension A', tStart: 0.0, tEnd: 0.5, prop: { type: 'DialIndicator', target: 'TieBolts' } },
        { caption: 'Loosen M24 tie bolts evenly', tStart: 0.5, tEnd: 1.0, prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'TieBolts' } }
      ]
    },
    3: {
      durationSec: 5.5,
      beats: [
        { caption: 'Slide pressure plate open & fan 41 plates', tStart: 0.0, tEnd: 0.5, explode: true, arrow: { target: 'PressurePlate', kind: 'PULL_X' } },
        { caption: 'Sweep fouling scale off corrugated plates', tStart: 0.5, tEnd: 1.0, explode: true, prop: { type: 'AirNozzle', target: 'PlatePack' } }
      ]
    },
    4: {
      durationSec: 5.5,
      beats: [
        { caption: 'Swap worn EPDM gaskets for new green seals', tStart: 0.0, tEnd: 0.5, explode: true, xray: true, prop: { type: 'SealSwapKit', target: 'PlateGaskets', nodeMatch: 'flange gasket' } },
        { caption: 'Compress & evenly torque tie bolts', tStart: 0.5, tEnd: 0.8, prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'TieBolts', nodeMatch: 'tightening nut' } },
        { caption: 'Verify zero leak under flow pressure', tStart: 0.8, tEnd: 1.0, prop: { type: 'PressureGauge', action: 'RISE', target: 'PortConnections', nodeMatch: 'hot water inlet' }, runTest: true }
      ]
    }
  },

  'MACHINE-006': {
    1: {
      durationSec: 5.0,
      beats: [
        { caption: 'Lock out hydraulic power unit', tStart: 0.0, tEnd: 0.45, prop: { type: 'BreakerUnit', action: 'FLIP_OFF', target: 'DirectionalValve' } },
        { caption: 'Bleed cylinder pressure 160 → 0 bar', tStart: 0.45, tEnd: 1.0, prop: { type: 'PressureGauge', action: 'BLEED', target: 'DirectionalValve' } }
      ]
    },
    2: {
      durationSec: 5.0,
      beats: [
        { caption: 'Extend hard-chrome rod & inspect scoring', tStart: 0.0, tEnd: 0.5, explode: true, arrow: { target: 'PistonRod', kind: 'PULL_X' } },
        { caption: 'Check rod straightness with dial indicator', tStart: 0.5, tEnd: 1.0, explode: true, prop: { type: 'DialIndicator', target: 'PistonRod' } }
      ]
    },
    3: {
      durationSec: 5.5,
      beats: [
        { caption: 'Replace rod wiper & piston seal kit', tStart: 0.0, tEnd: 0.5, explode: true, xray: true, prop: { type: 'SealSwapKit', target: 'RodSeals' } },
        { caption: 'Torque gland & bleed trapped air', tStart: 0.5, tEnd: 0.8, prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'RodSeals' } },
        { caption: 'Cycle actuator smooth stroke test', tStart: 0.8, tEnd: 1.0, prop: { type: 'PressureGauge', action: 'RISE', target: 'GearPump' }, runTest: true }
      ]
    }
  },

  'MACHINE-007': {
    1: {
      durationSec: 4.5,
      beats: [
        { caption: 'Switch drive breaker OFF', tStart: 0.0, tEnd: 0.5, prop: { type: 'BreakerUnit', action: 'FLIP_OFF', target: 'HousingCover' } },
        { caption: 'Clamp LOTO lock on reducer input', tStart: 0.5, tEnd: 1.0, prop: { type: 'LotoPadlock', action: 'CLAMP', sideAnchor: true, target: 'HousingCover' } }
      ]
    },
    2: {
      durationSec: 5.5,
      beats: [
        { caption: 'Unscrew housing bolts & open Z-axis cover', tStart: 0.0, tEnd: 0.4, prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'HousingCover' }, meshMoves: [{ match: 'housing bolt', offset: [0, 0, -0.3], spin: true }] },
        { caption: 'Sample oil & inspect sun/planet teeth', tStart: 0.4, tEnd: 1.0, xray: true, explode: true, prop: { type: 'DialIndicator', target: 'PlanetGears' } }
      ]
    },
    3: {
      durationSec: 5.0,
      beats: [
        { caption: 'Verify output oil seal & refill lube', tStart: 0.0, tEnd: 0.45, prop: { type: 'OilServiceKit', action: 'FILL', target: 'SunGear' } },
        { caption: 'Re-torque cover & run Z-axis load test', tStart: 0.45, tEnd: 1.0, prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'HousingCover' }, runTest: true }
      ]
    }
  },

  'MACHINE-008': {
    1: {
      durationSec: 5.0,
      beats: [
        { caption: 'Clamp LOTO lock onto valve handwheel', tStart: 0.0, tEnd: 0.5, prop: { type: 'LotoPadlock', action: 'CLAMP', target: 'Handwheel' } },
        { caption: 'Verify header depressurized to 0.0 bar', tStart: 0.5, tEnd: 1.0, prop: { type: 'PressureGauge', action: 'BLEED', target: 'ValveBody' } }
      ]
    },
    2: {
      durationSec: 5.5,
      beats: [
        { caption: 'Loosen gland nuts & lift gland flange', tStart: 0.0, tEnd: 0.45, prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'GlandFollower', nodeMatch: 'gland nut' }, meshMoves: [{ match: 'gland nut', offset: [0, 0.25, 0], spin: true }, { match: 'gland flange', offset: [0, 0.4, 0] }, { match: 'packing gland', offset: [0, 0.35, 0] }] },
        { caption: 'Extract worn graphite rings & pack fresh set', tStart: 0.45, tEnd: 1.0, explode: true, xray: true, prop: { type: 'SealSwapKit', target: 'StemPacking' } }
      ]
    },
    3: {
      durationSec: 5.0,
      beats: [
        { caption: 'Tighten gland follower evenly', tStart: 0.0, tEnd: 0.45, prop: { type: 'TorqueWrench', action: 'TORQUE', target: 'GlandFollower', nodeMatch: 'gland nut' } },
        { caption: 'Repressurize & verify zero stuffing-box leak', tStart: 0.45, tEnd: 1.0, prop: { type: 'PressureGauge', action: 'RISE', target: 'WedgeGate' }, runTest: true }
      ]
    }
  },

  'MACHINE-009': {
    1: {
      durationSec: 5.5,
      beats: [
        { caption: 'Isolate auto-start controller breaker', tStart: 0.0, tEnd: 0.35, prop: { type: 'BreakerUnit', action: 'FLIP_OFF', target: 'AlternatorHousing' } },
        { caption: 'Check & swap AVR control fuse', tStart: 0.35, tEnd: 0.68, prop: { type: 'BreakerUnit', action: 'SWAP_FUSE', target: 'AlternatorHousing' } },
        { caption: 'Verify zero voltage across terminals', tStart: 0.68, tEnd: 1.0, prop: { type: 'Multimeter', target: 'VoltageRegulator', reading: '0.0 V AC' } }
      ]
    },
    2: {
      durationSec: 5.0,
      beats: [
        { caption: 'Expose rectifier bridge & AVR in X-Ray', tStart: 0.0, tEnd: 0.45, xray: true, explode: true },
        { caption: 'Probe rotating diodes & AVR leads (OK)', tStart: 0.45, tEnd: 1.0, xray: true, prop: { type: 'Multimeter', target: 'RectifierBridge', reading: 'DIODE OK' } }
      ]
    },
    3: {
      durationSec: 5.0,
      beats: [
        { caption: 'Secure terminal box & energize exciter', tStart: 0.0, tEnd: 0.45, prop: { type: 'BreakerUnit', action: 'FLIP_ON', target: 'AlternatorHousing' }, runTest: true },
        { caption: 'Confirm steady 415 V / 50 Hz build-up', tStart: 0.45, tEnd: 1.0, prop: { type: 'Multimeter', target: 'VoltageRegulator', reading: '415 V OK' }, runTest: true }
      ]
    }
  },

  'MACHINE-010': {
    1: {
      durationSec: 5.0,
      beats: [
        { caption: 'Lock out engine & isolate oil supply', tStart: 0.0, tEnd: 0.45, prop: { type: 'BreakerUnit', action: 'FLIP_OFF', target: 'TurbineHousing' } },
        { caption: 'Verify turbine housing cooled < 50 °C', tStart: 0.45, tEnd: 1.0, prop: { type: 'IrThermometer', target: 'TurbineHousing' } }
      ]
    },
    2: {
      durationSec: 5.5,
      beats: [
        { caption: 'Unbolt compressor housing & slide off', tStart: 0.0, tEnd: 0.45, prop: { type: 'TorqueWrench', action: 'LOOSEN', target: 'CompressorHousing' }, meshMoves: [{ match: 'compressor housing', offset: [-0.65, 0, 0] }] },
        { caption: 'Measure axial & radial shaft play', tStart: 0.45, tEnd: 1.0, explode: true, xray: true, prop: { type: 'DialIndicator', target: 'CompressorWheel' }, meshMoves: [{ match: 'compressor housing', offset: [-0.65, 0, 0] }] }
      ]
    },
    3: {
      durationSec: 5.0,
      beats: [
        { caption: 'Verify oil drain line flow', tStart: 0.0, tEnd: 0.45, prop: { type: 'OilServiceKit', action: 'DRAIN', target: 'CenterHousing' } },
        { caption: 'Test wastegate actuator stroke & boost', tStart: 0.45, tEnd: 1.0, prop: { type: 'PressureGauge', action: 'RISE', target: 'WastegateActuator' }, runTest: true }
      ]
    }
  }
};

export { GUIDE_CHOREOGRAPHY, getGuideChoreography, buildViewerChoreoForStep } from './guideChoreography.js';

export function getStepChoreography(machineId, stepNumber) {
  const id = String(machineId || '').toUpperCase();
  const machinePlan = STEP_CHOREOGRAPHY[id];
  if (!machinePlan) return null;
  return machinePlan[Number(stepNumber)] || null;
}

export function getActiveBeat(choreography, progress = 0) {
  if (!choreography?.beats?.length) return null;
  const p = Math.max(0, Math.min(1, progress));
  for (let i = 0; i < choreography.beats.length; i++) {
    const b = choreography.beats[i];
    if (p >= b.tStart && (p < b.tEnd || i === choreography.beats.length - 1)) {
      const span = Math.max(0.0001, b.tEnd - b.tStart);
      return {
        index: i,
        total: choreography.beats.length,
        beat: b,
        localT: Math.max(0, Math.min(1, (p - b.tStart) / span))
      };
    }
  }
  return null;
}

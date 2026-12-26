/**
 * Data-driven 3D Digital Twin configuration for IndusXR machines.
 * Adding a new machine only requires adding one entry here (or matching
 * its `assets.modelUrl` from the backend catalog) instead of editing
 * `InductionMotor3DViewer.jsx`.
 */

export const MACHINE_3D_CONFIGS = {
  'MACHINE-001': {
    modelUrl: '/assets/models/electric_induction_motor.glb',
    cameraOffset: [2.6, 1.65, 2.9],
    mapPart: (n) => {
      if (n.includes('terminal') || n.includes('cable gland')) return 'TerminalBox';
      if (n.includes('cooling fan') || n.includes('fan cover')) return 'CoolingFan';
      if (n.includes('bearing')) return 'Bearings';
      if (n.includes('motor shaft') || n.includes('shaft key')) return 'Shaft';
      if (n.includes('rotor') || n.includes('squirrel cage')) return 'Rotor';
      if (n.includes('stator')) return 'Stator';
      return 'MotorCasing';
    },
    isOuterShell: (n) =>
      n.includes('motor frame') ||
      n.includes('end shield') ||
      n.includes('fan cover') ||
      n.includes('end shield bolt'),
    getSpinGroup: (n) => {
      if (
        n.includes('motor shaft') ||
        n.includes('shaft key') ||
        n.includes('rotor') ||
        n.includes('squirrel cage') ||
        n.includes('cooling fan')
      ) {
        return { group: 'main_rotor', speed: 1.0 };
      }
      return null;
    },
    explodeVectors: {
      MotorCasing: [0, 0.92, 0],
      Stator: [0, 0, 0],
      Rotor: [0.95, 0, 0],
      Shaft: [1.62, 0, 0],
      Bearings: [0, 0, 0],
      CoolingFan: [-1.45, 0, 0],
      TerminalBox: [0, 1.55, 0]
    }
  },

  'MACHINE-002': {
    modelUrl: '/assets/models/centrifugal_process_pump.glb',
    cameraOffset: [2.6, 1.65, 2.9],
    mapPart: (n) => {
      if (n.includes('suction flange')) return 'SuctionFlange';
      if (n.includes('impeller')) return 'Impeller';
      if (n.includes('mechanical seal') || n.includes('seal gland')) return 'MechanicalSeal';
      if (n.includes('pump shaft')) return 'PumpShaft';
      if (n.includes('bearing')) return 'BearingHousing';
      if (n.includes('coupling') || n.includes('motor')) return 'CouplingGuard';
      return 'VoluteCasing';
    },
    isOuterShell: (n) =>
      n.includes('volute casing') ||
      n.includes('casing joint bolt') ||
      n.includes('bearing housing'),
    getSpinGroup: (n) => {
      if (
        n.includes('pump shaft') ||
        n.includes('impeller') ||
        n.includes('rotating ring') ||
        n.includes('flexible coupling')
      ) {
        return { group: 'pump_rotor', speed: 1.1 };
      }
      return null;
    },
    explodeVectors: {
      VoluteCasing: [0.15, 1.05, 0],
      Impeller: [0.95, 0, 0],
      MechanicalSeal: [0.22, 0.55, 0],
      PumpShaft: [-0.32, 0, 0],
      BearingHousing: [-0.35, 0.65, 0],
      SuctionFlange: [1.62, 0, 0],
      CouplingGuard: [-1.25, 0, 0]
    }
  },

  'MACHINE-003': {
    modelUrl: '/assets/models/rotary_screw_compressor.glb',
    cameraOffset: [2.9, 1.8, 3.1],
    mapPart: (n) => {
      if (n.includes('intake air filter')) return 'IntakeFilter';
      if (n.includes('intercooler') || n.includes('discharge tube') || n.includes('unloader tube')) {
        return 'Aftercooler';
      }
      if (
        n.includes('air receiver') ||
        n.includes('saddle') ||
        n.includes('tank foot') ||
        n.includes('drain valve') ||
        n.includes('service')
      ) {
        return 'OilSeparatorTank';
      }
      if (
        n.includes('pressure switch') ||
        n.includes('pressure gauge') ||
        n.includes('safety valve') ||
        n.includes('check valve')
      ) {
        return 'ControlPanel';
      }
      if (n.includes('motor') || n.includes('belt') || n.includes('flywheel')) return 'DriveMotor';
      if (
        n.includes('crankshaft') ||
        n.includes('piston') ||
        n.includes('connecting rod') ||
        n.includes('reed valve') ||
        n.includes('valve plate')
      ) {
        return 'ScrewRotors';
      }
      return 'AirendHousing';
    },
    isOuterShell: (n) =>
      !n.includes('oil') &&
      (n.includes('cylinder barrel') ||
        n.includes('cylinder head') ||
        n.includes('crankcase') ||
        n.includes('belt guard') ||
        n.includes('air receiver')),
    getSpinGroup: (n) => {
      if (n.includes('flywheel')) return { group: 'comp_flywheel', speed: 0.7 };
      if (n.includes('motor pulley')) return { group: 'comp_motor_pulley', speed: 2.2 };
      return null;
    },
    explodeVectors: {
      AirendHousing: [0, 1.08, -0.15],
      ScrewRotors: [0, 0.55, 0.25],
      OilSeparatorTank: [0, -0.12, 0],
      IntakeFilter: [0.15, 1.35, -0.85],
      Aftercooler: [0.95, 0.65, 0.12],
      DriveMotor: [-0.45, 0.18, 1.05],
      ControlPanel: [-0.95, 0.55, -0.12]
    }
  },

  'MACHINE-004': {
    modelUrl: '/assets/models/gearbox_assy.glb',
    cameraOffset: [2.6, 1.65, 2.9],
    mapPart: (n) => {
      if (n.includes('oil seal')) return 'OilSeals';
      if (
        n.includes('breather') ||
        n.includes('sight glass') ||
        n.includes('drain plug') ||
        n.includes('gear oil')
      ) {
        return 'OilSumpBreather';
      }
      if (n.includes('bearing')) return 'TaperedBearings';
      if (n.includes('output shaft')) return 'OutputShaft';
      if (n.includes('input shaft') || n.includes('stage-1 pinion')) return 'InputPinion';
      if (
        n.includes('stage-1 gear') ||
        n.includes('stage-2 pinion') ||
        n.includes('output gear') ||
        n.includes('intermediate shaft')
      ) {
        return 'HelicalBullGear';
      }
      return 'GearboxHousing';
    },
    isOuterShell: (n) =>
      n.includes('upper housing') ||
      n.includes('lower housing') ||
      n.includes('inspection cover') ||
      n.includes('cover bolt'),
    getSpinGroup: (n) => {
      if (n.includes('input shaft') || n.includes('stage-1 pinion') || n.includes('coupling')) {
        return { group: 'gbx_input', speed: 1.2 };
      }
      if (n.includes('intermediate shaft') || n.includes('stage-1 gear') || n.includes('stage-2 pinion')) {
        return { group: 'gbx_mid', speed: -0.3 };
      }
      if (n.includes('output shaft') || n.includes('output gear')) {
        return { group: 'gbx_output', speed: 0.075 };
      }
      return null;
    },
    explodeVectors: {
      GearboxHousing: [0, 1.05, 0],
      InputPinion: [-0.42, 0.28, -1.05],
      HelicalBullGear: [0, 0.35, 0],
      OutputShaft: [0.92, 0.15, 0.95],
      TaperedBearings: [0, 0.25, 0],
      OilSumpBreather: [0.55, 1.25, 0.35],
      OilSeals: [-0.75, 0.15, 0.55]
    }
  },

  'MACHINE-005': {
    modelUrl: '/assets/models/plate_heat_exchanger.glb',
    cameraOffset: [2.8, 1.7, 3.1],
    mapPart: (n) => {
      if (n.includes('flange gasket') || n.includes('port lining')) return 'PlateGaskets';
      if (n.includes('heat transfer plate') || n.includes('start plate') || n.includes('end plate') || n.includes('water channel')) {
        return 'PlatePack';
      }
      if (n.includes('pressure plate')) return 'PressurePlate';
      if (n.includes('tightening bolt') || n.includes('tightening nut') || n.includes('foundation bolt')) return 'TieBolts';
      if (n.includes('water inlet') || n.includes('water outlet')) return 'PortConnections';
      if (n.includes('carrying bar') || n.includes('guiding bar') || n.includes('support column')) return 'CarryingBar';
      return 'FixedFramePlate';
    },
    isOuterShell: (n) =>
      !n.includes('foot') &&
      !n.includes('roller') &&
      (n.includes('frame plate') || n.includes('pressure plate') || n.includes('end plate')),
    getSpinGroup: () => null,
    explodeVectors: {
      FixedFramePlate: [-1.18, 0, 0],
      PlatePack: [0, 0, 0],
      PlateGaskets: [0, 0.92, 0],
      PressurePlate: [1.18, 0, 0],
      TieBolts: [0, -0.25, 0.82],
      PortConnections: [-1.68, 0.15, 0],
      CarryingBar: [0, 1.18, 0]
    }
  },

  'MACHINE-006': {
    modelUrl: '/assets/models/hydraulic_cylinder.glb',
    cameraOffset: [2.9, 1.75, 3.1],
    mapPart: (n) => {
      if (n.includes('hose') || n.includes('pipe')) return 'HydraulicHoses';
      if (n.includes('directional valve') || n.includes('valve spool') || n.includes('solenoid') || n.includes('manifold') || n.includes('relief valve')) {
        return 'DirectionalValve';
      }
      if (n.includes('pump')) return 'GearPump';
      if (n.includes('rod gland') || n.includes('wiper') || n.includes('piston seal')) return 'RodSeals';
      if (n.includes('piston rod') || n.includes('rod eye')) return 'PistonRod';
      if (n.includes('piston')) return 'PistonAssembly';
      return 'CylinderBarrel';
    },
    isOuterShell: (n) =>
      n.includes('cylinder barrel') ||
      n.includes('oil tank') ||
      n.includes('pump housing') ||
      n.includes('pump end plate'),
    getSpinGroup: (n) => {
      if (n.includes('pump drive gear') || n.includes('pump drive shaft') || n.includes('drive coupling')) {
        return { group: 'hyd_pump_drive', speed: 1.4 };
      }
      if (n.includes('pump driven gear')) {
        return { group: 'hyd_pump_driven', speed: -1.4 };
      }
      return null;
    },
    explodeVectors: {
      CylinderBarrel: [0, 0.85, 0],
      PistonRod: [1.35, 0.32, 0],
      PistonAssembly: [-1.15, 0.32, 0],
      RodSeals: [0.55, 0.92, 0],
      GearPump: [-1.05, -0.05, 0.52],
      DirectionalValve: [0.78, 0.32, -0.62],
      HydraulicHoses: [0, 0.28, 0.92]
    }
  },

  'MACHINE-007': {
    modelUrl: '/assets/models/planetary_gearbox.glb',
    cameraOffset: [2.6, 1.65, 2.9],
    mapPart: (n) => {
      if (n.includes('oil seal')) return 'OilSeals';
      if (n.includes('bearing') || n.includes('thrust washer')) return 'CarrierBearings';
      if (n.includes('sun gear') || n.includes('input shaft') || n.includes('input coupling')) return 'SunGear';
      if (n.includes('planet gear') || n.includes('planet pin')) return 'PlanetGears';
      if (n.includes('planet carrier') || n.includes('output shaft')) return 'PlanetCarrier';
      if (n.includes('ring gear')) return 'RingGear';
      return 'HousingCover';
    },
    isOuterShell: (n) => n.includes('gear housing') || n.includes('input housing') || n.includes('output housing') || n.includes('housing bolt'),
    getSpinGroup: (n) => {
      if (n.includes('sun gear') || n.includes('input shaft') || n.includes('input coupling')) {
        return { group: 'plg_sun', speed: 1.5 };
      }
      if (n.includes('planet carrier') || n.includes('output shaft')) {
        return { group: 'plg_carrier', speed: 0.3 };
      }
      return null;
    },
    spinAxis: 'z',
    explodeVectors: {
      RingGear: [0, 0.88, 0],
      SunGear: [0, 0, -1.25],
      PlanetGears: [0, 0.12, -0.35],
      PlanetCarrier: [0, 0, 0.78],
      CarrierBearings: [0, 0.22, 0],
      OilSeals: [0, 0, 1.38],
      HousingCover: [0, 0.65, -0.88]
    }
  },

  'MACHINE-008': {
    modelUrl: '/assets/models/gate_valve.glb',
    cameraOffset: [2.7, 1.85, 3.0],
    mapPart: (n) => {
      if (n.includes('handwheel') || n.includes('yoke nut')) return 'Handwheel';
      if (n.includes('gland flange') || n.includes('packing gland') || n.includes('gland eye') || n.includes('gland nut')) return 'GlandFollower';
      if (n.includes('packing ring')) return 'StemPacking';
      if (n.includes('bonnet gasket')) return 'BonnetGasket';
      if (n.includes('stem') || n.includes('backseat')) return 'ValveStem';
      if (n.includes('wedge') || n.includes('seat ring')) return 'WedgeGate';
      return 'ValveBody';
    },
    isOuterShell: (n) =>
      !n.includes('gasket') &&
      !n.includes('stud') &&
      !n.includes('nut') &&
      (n.includes('valve body') || n.includes('bonnet')),
    getSpinGroup: () => null,
    explodeVectors: {
      ValveBody: [0, -0.10, 0],
      WedgeGate: [0, 0.25, 0.95],
      ValveStem: [0, 1.05, 0],
      StemPacking: [0, 0.62, -0.52],
      BonnetGasket: [0, 0.30, -0.48],
      GlandFollower: [0, 0.88, 0.48],
      Handwheel: [0, 1.62, 0]
    }
  },

  'MACHINE-009': {
    modelUrl: '/assets/models/synchronous_alternator.glb',
    cameraOffset: [2.6, 1.65, 2.9],
    mapPart: (n) => {
      if (n.includes('avr') || n.includes('regulator')) return 'VoltageRegulator';
      if (n.includes('rectifier') || n.includes('diode') || n.includes('varistor') || n.includes('exciter')) return 'RectifierBridge';
      if (n.includes('bearing')) return 'AltBearings';
      if (n.includes('cooling fan') || n.includes('coupling')) return 'CoolingPulley';
      if (n.includes('main rotor') || n.includes('field coil') || n.includes('damper') || n.includes('alternator shaft')) return 'ClawRotor';
      if (n.includes('main stator') || n.includes('output terminals')) return 'StatorWindings';
      return 'AlternatorHousing';
    },
    isOuterShell: (n) =>
      n.includes('alternator frame') ||
      n.includes('nde bracket') ||
      n.includes('sae adaptor') ||
      n.includes('terminal box'),
    getSpinGroup: (n) => {
      if (
        n.includes('alternator shaft') ||
        n.includes('main rotor') ||
        n.includes('field coil') ||
        n.includes('damper') ||
        n.includes('exciter rotor') ||
        n.includes('rotating rectifier') ||
        n.includes('rotating diode') ||
        n.includes('cooling fan') ||
        n.includes('coupling hub')
      ) {
        return { group: 'alt_rotor', speed: 1.0 };
      }
      return null;
    },
    explodeVectors: {
      AlternatorHousing: [0, 1.02, 0],
      StatorWindings: [0, 0, 0],
      ClawRotor: [0.92, 0, 0],
      RectifierBridge: [-0.88, 0.18, 0],
      VoltageRegulator: [-0.15, 1.38, 0],
      AltBearings: [-1.45, 0, 0],
      CoolingPulley: [1.55, 0, 0]
    }
  },

  'MACHINE-010': {
    modelUrl: '/assets/models/turbocharger.glb',
    cameraOffset: [2.6, 1.65, 2.9],
    mapPart: (n) => {
      if (n.includes('wastegate') || n.includes('actuator')) return 'WastegateActuator';
      if (n.includes('bearing') || n.includes('thrust collar') || n.includes('piston-ring seal')) return 'JournalBearings';
      if (n.includes('compressor wheel') || n.includes('compressor blade') || n.includes('splitter blade') || n.includes('compressor nut')) {
        return 'CompressorWheel';
      }
      if (n.includes('compressor')) return 'CompressorHousing';
      if (n.includes('turbine wheel') || n.includes('turbine blade') || n.includes('turbine shaft')) return 'TurbineWheel';
      if (n.includes('turbine')) return 'TurbineHousing';
      return 'CenterHousing';
    },
    isOuterShell: (n) =>
      !n.includes('bolt') &&
      (n.includes('compressor housing') || n.includes('turbine housing') || n.includes('heat shield')),
    getSpinGroup: (n) => {
      if (
        n.includes('compressor wheel') ||
        n.includes('compressor blade') ||
        n.includes('splitter blade') ||
        n.includes('compressor nut') ||
        n.includes('turbine wheel') ||
        n.includes('turbine blade') ||
        n.includes('turbine shaft') ||
        n.includes('thrust collar')
      ) {
        return { group: 'turbo_shaft', speed: 2.4 };
      }
      return null;
    },
    explodeVectors: {
      CompressorHousing: [-1.38, 0, 0],
      CompressorWheel: [-0.78, 0, 0],
      CenterHousing: [0, 0.78, 0],
      JournalBearings: [0, 1.12, 0],
      TurbineWheel: [0.78, 0, 0],
      TurbineHousing: [1.42, 0, 0],
      WastegateActuator: [0.28, 1.15, 0.68]
    }
  }
};

export function getMachine3DConfig(machineId, fallbackModelUrl) {
  const cfg = MACHINE_3D_CONFIGS[machineId];
  if (cfg) return cfg;
  return {
    modelUrl: fallbackModelUrl || '/assets/models/electric_induction_motor.glb',
    cameraOffset: [2.6, 1.65, 2.9],
    mapPart: () => 'MotorCasing',
    isOuterShell: (n) => n.includes('housing') || n.includes('casing') || n.includes('frame') || n.includes('cover'),
    getSpinGroup: () => null,
    explodeVectors: {}
  };
}

export function isAnchorMesh(rawName = '') {
  const n = rawName.replace(/_+/g, ' ').toLowerCase();
  return (
    n.includes('display stand') ||
    n.includes('baseplate') ||
    n.includes('base frame') ||
    n.includes('saddle plate') ||
    n.includes('tank foot')
  );
}

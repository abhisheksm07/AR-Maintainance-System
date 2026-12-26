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
      MotorCasing: [0, 0.25, 0],
      Stator: [0, 0, -0.38],
      Rotor: [0.55, 0, 0],
      Shaft: [0.85, 0, 0],
      Bearings: [0.42, 0.22, 0],
      CoolingFan: [-0.82, 0, 0],
      TerminalBox: [0, 0.62, 0]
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
    isOuterShell: (n) => n.includes('volute casing') || n.includes('casing joint bolt'),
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
      VoluteCasing: [0.42, 0.28, 0],
      Impeller: [0.68, 0, 0],
      MechanicalSeal: [0.18, 0.36, 0],
      PumpShaft: [-0.15, 0, 0],
      BearingHousing: [-0.28, -0.18, 0],
      SuctionFlange: [0.95, 0, 0],
      CouplingGuard: [-0.72, 0, 0]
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
      n.includes('cylinder barrel') ||
      n.includes('cylinder head') ||
      n.includes('crankcase') ||
      n.includes('belt guard'),
    getSpinGroup: (n) => {
      if (n.includes('flywheel')) return { group: 'comp_flywheel', speed: 0.7 };
      if (n.includes('motor pulley')) return { group: 'comp_motor_pulley', speed: 2.2 };
      return null;
    },
    explodeVectors: {
      AirendHousing: [0, 0.38, -0.18],
      ScrewRotors: [0, 0.22, 0.22],
      OilSeparatorTank: [0, -0.25, 0],
      IntakeFilter: [0.22, 0.55, -0.45],
      Aftercooler: [-0.15, 0.62, 0.15],
      DriveMotor: [0.22, 0.18, 0.55],
      ControlPanel: [-0.52, 0.45, 0.22]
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
      GearboxHousing: [0, 0.55, 0],
      InputPinion: [-0.45, 0.18, -0.42],
      HelicalBullGear: [0, 0.25, 0],
      OutputShaft: [0.52, 0, 0.38],
      TaperedBearings: [0.35, 0.32, 0.12],
      OilSumpBreather: [-0.25, 0.62, 0.25],
      OilSeals: [0.55, 0.12, -0.15]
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
  const n = rawName.toLowerCase();
  return (
    n.includes('display stand') ||
    n.includes('baseplate') ||
    n.includes('base frame') ||
    n.includes('saddle plate') ||
    n.includes('tank foot')
  );
}

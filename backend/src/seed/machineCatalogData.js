import { OVERHEAT_PROCEDURE_DATA } from './overheatProcedureData.js';
import {
  BASE_MACHINE_USE_CASES,
  EXPANDED_MACHINES,
  EXPANDED_PROCEDURES
} from './expandedFleetData.js';

const BASE_MACHINE_CATALOG = [
  {
    machineId: 'MACHINE-001',
    name: '3-Phase Electric Induction Motor (15 kW)',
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
  },
  {
    machineId: 'MACHINE-002',
    name: 'Centrifugal Process Pump (22 kW)',
    category: 'Fluid & Pumping Systems',
    modelNumber: 'KSB-ETN-125-400',
    manufacturer: 'KSB Process Pumps',
    location: 'Cooling Loop B - Pump Station 02',
    status: 'OPERATIONAL',
    specifications: {
      ratedPowerKw: 22,
      voltageV: 415,
      frequencyHz: 50,
      ratedRpm: 2900,
      insulationClass: 'Class F',
      ipRating: 'IP55'
    },
    components: [
      {
        componentKey: 'VoluteCasing',
        name: 'Spiral Volute Pump Casing',
        partNumber: 'PMP-VLT-125',
        material: 'EN-GJS-400 Ductile Iron',
        description: 'Converts kinetic velocity energy from the impeller into discharge pressure.',
        normalOperatingRange: 'Case Temp: 25°C – 60°C | Max 16 bar'
      },
      {
        componentKey: 'Impeller',
        name: 'Closed Radial Flow Impeller',
        partNumber: 'PMP-IMP-315',
        material: 'CF8M (316 Stainless Steel)',
        description: '6-vane dynamically balanced impeller imparting centrifugal head to process fluid.',
        normalOperatingRange: 'Flow: 180 m³/h | Head: 42 m'
      },
      {
        componentKey: 'MechanicalSeal',
        name: 'Cartridge Mechanical Shaft Seal',
        partNumber: 'BGR-M7N-45',
        material: 'Silicon Carbide / Viton Elastomer',
        description: 'Prevents process fluid leakage along the rotating pump shaft.',
        normalOperatingRange: 'Zero visible drip | Seal Flush: 2.5 bar'
      },
      {
        componentKey: 'PumpShaft',
        name: 'Heavy-Duty Stainless Pump Shaft',
        partNumber: 'PMP-SHF-45SS',
        material: 'AISI 316L Stainless Steel',
        description: 'Connects the drive coupling to the cantilevered impeller.',
        normalOperatingRange: 'Runout: < 0.03 mm | Torque: ≤ 75 Nm'
      },
      {
        componentKey: 'BearingHousing',
        name: 'Oil-Lubricated Bearing Pedestal',
        partNumber: 'SKF-NU310-7310',
        material: 'Cast Steel with ISO VG 68 Oil',
        description: 'Houses cylindrical roller and angular contact thrust bearings.',
        normalOperatingRange: 'Bearing Temp: < 70°C | Vib: < 3.5 mm/s'
      },
      {
        componentKey: 'SuctionFlange',
        name: 'DN125 Suction & Strainer Flange',
        partNumber: 'PMP-FLG-DN125',
        material: 'PN16 Forged Carbon Steel',
        description: 'Inlet connection with differential pressure tap for NPSH monitoring.',
        normalOperatingRange: 'NPSHa > NPSHr + 1.5 m'
      },
      {
        componentKey: 'CouplingGuard',
        name: 'OSHA-Compliant Spacer Coupling Guard',
        partNumber: 'PMP-CGD-180',
        material: 'Powder-Coated Safety Yellow Steel',
        description: 'Shields the flexible elastomer spacer coupling during operation.',
        normalOperatingRange: 'Alignment: < 0.05 mm parallel'
      }
    ],
    assets: {
      modelUrl: '/assets/models/centrifugal_process_pump.glb',
      arMarkerUrl: '/assets/markers/machine_002_marker.png',
      unityPrefabKey: 'CentrifugalProcessPump'
    },
    qrIdentifier: 'MACHINE-002',
    sensorConfig: {
      mode: 'SIMULATED',
      pollingIntervalMs: 3000,
      thresholds: {
        temperatureMaxC: 72,
        rpmMin: 2750,
        rpmMax: 3000,
        vibrationMaxMmS: 4.0,
        torqueMaxNm: 75
      }
    }
  },
  {
    machineId: 'MACHINE-003',
    name: 'Rotary Screw Air Compressor (75 kW)',
    category: 'Pneumatic & Compression',
    modelNumber: 'AC-GA75-VSD',
    manufacturer: 'Atlas Copco Compressors',
    location: 'Utility Bay C - Compressed Air Header',
    status: 'OPERATIONAL',
    specifications: {
      ratedPowerKw: 75,
      voltageV: 415,
      frequencyHz: 50,
      ratedRpm: 3000,
      insulationClass: 'Class H',
      ipRating: 'IP54'
    },
    components: [
      {
        componentKey: 'AirendHousing',
        name: 'Oil-Injected Twin-Screw Airend Casing',
        partNumber: 'CMP-AIR-75G',
        material: 'Precision-Machined Nodular Cast Iron',
        description: 'Encloses the male/female helical rotors and oil injection ports.',
        normalOperatingRange: 'Discharge Temp: 75°C – 92°C'
      },
      {
        componentKey: 'ScrewRotors',
        name: 'Asymmetric Helical Male & Female Rotors',
        partNumber: 'CMP-RTR-46',
        material: 'Case-Hardened Alloy Steel',
        description: 'Positive-displacement helical screw pair compressing intake air to 8.5 bar.',
        normalOperatingRange: 'Clearance: 0.04 mm | 3000 RPM'
      },
      {
        componentKey: 'OilSeparatorTank',
        name: 'ASME Pressure Oil Separator Vessel',
        partNumber: 'CMP-SEP-85B',
        material: 'SA-516 Gr.70 Pressure Vessel Steel',
        description: 'Separates compressor lubricant from compressed air down to < 3 ppm.',
        normalOperatingRange: 'Working Pressure: 7.5 – 8.5 bar'
      },
      {
        componentKey: 'IntakeFilter',
        name: 'Two-Stage Heavy-Duty Air Intake Filter',
        partNumber: 'CMP-FLT-992',
        material: 'Pleated Cellulose / Steel Mesh',
        description: 'Removes airborne particulates > 2 microns prior to airend compression.',
        normalOperatingRange: 'Delta-P: < 25 mbar'
      },
      {
        componentKey: 'Aftercooler',
        name: 'Aluminum Plate-Fin Air/Oil Aftercooler',
        partNumber: 'CMP-CLR-75A',
        material: 'Brazed Aluminum Alloy',
        description: 'Cools compressed discharge air and recirculated compressor oil.',
        normalOperatingRange: 'Approach Temp: < 10°C above ambient'
      },
      {
        componentKey: 'DriveMotor',
        name: 'VSD Permanent Magnet Drive Motor',
        partNumber: 'CMP-MTR-75V',
        material: 'Cast Iron Frame / Class-H Copper',
        description: 'Direct-coupled variable speed drive motor powering the male rotor.',
        normalOperatingRange: '1200 – 3000 RPM | Temp < 85°C'
      },
      {
        componentKey: 'ControlPanel',
        name: 'Elektronikon PLC & Emergency Stop Cabinet',
        partNumber: 'CMP-PLC-MK5',
        material: 'NEMA 12 Powder-Coated Enclosure',
        description: 'Monitors discharge pressure, oil temperature, and VSD fault interlocks.',
        normalOperatingRange: '24V DC Control / 415V Main'
      }
    ],
    assets: {
      modelUrl: '/assets/models/rotary_screw_compressor.glb',
      arMarkerUrl: '/assets/markers/machine_003_marker.png',
      unityPrefabKey: 'RotaryScrewCompressor'
    },
    qrIdentifier: 'MACHINE-003',
    sensorConfig: {
      mode: 'SIMULATED',
      pollingIntervalMs: 3000,
      thresholds: {
        temperatureMaxC: 95,
        rpmMin: 1200,
        rpmMax: 3100,
        vibrationMaxMmS: 4.5,
        torqueMaxNm: 140
      }
    }
  },
  {
    machineId: 'MACHINE-004',
    name: 'Industrial Helical Gearbox Assembly (37 kW)',
    category: 'Power Transmission & Gearboxes',
    modelNumber: 'SEW-KF87-37KW',
    manufacturer: 'SEW-EURODRIVE',
    location: 'Conveyor Line D - Drive Head 04',
    status: 'OPERATIONAL',
    specifications: {
      ratedPowerKw: 37,
      voltageV: 415,
      frequencyHz: 50,
      ratedRpm: 1480,
      insulationClass: 'AGMA Class II',
      ipRating: 'IP65'
    },
    components: [
      {
        componentKey: 'GearboxHousing',
        name: 'Split Cast-Iron Gearbox Housing',
        partNumber: 'GBX-HSG-KF87',
        material: 'EN-GJL-250 Grey Cast Iron',
        description: 'Rigid oil-tight enclosure supporting gear shafts and dissipating sump heat.',
        normalOperatingRange: 'Sump Temp: 40°C – 75°C'
      },
      {
        componentKey: 'InputPinion',
        name: 'Helical Input Pinion Shaft',
        partNumber: 'GBX-PIN-22T',
        material: '20MnCr5 Case-Hardened Alloy Steel',
        description: 'High-speed input gear meshing with the primary helical stage.',
        normalOperatingRange: '1480 RPM | Backlash: 0.12–0.18 mm'
      },
      {
        componentKey: 'HelicalBullGear',
        name: 'Primary Helical Bull Gear',
        partNumber: 'GBX-BLG-88T',
        material: '18CrNiMo7-6 Ground Alloy Steel',
        description: 'High-torque intermediate reduction gear with precision-ground teeth.',
        normalOperatingRange: 'Tooth Contact > 85% face width'
      },
      {
        componentKey: 'OutputShaft',
        name: 'Heavy-Duty Hollow Output Shaft',
        partNumber: 'GBX-OUT-70MM',
        material: '42CrMo4 Quenched & Tempered Steel',
        description: 'Delivers multiplied torque to the conveyor head pulley.',
        normalOperatingRange: 'Torque: ≤ 240 Nm | Runout < 0.03 mm'
      },
      {
        componentKey: 'TaperedBearings',
        name: 'Tapered Roller Bearings (Input & Output)',
        partNumber: 'TIM-32214-X',
        material: 'Carburized Bearing Steel',
        description: 'Handles combined radial and helical axial thrust loads.',
        normalOperatingRange: 'Vibration: < 3.2 mm/s RMS'
      },
      {
        componentKey: 'OilSumpBreather',
        name: 'Desiccant Breather & Sight Glass',
        partNumber: 'GBX-BRH-ISO220',
        material: 'Polycarbonate / Silica Gel Media',
        description: 'Prevents moisture ingress and equalizes internal crankcase pressure.',
        normalOperatingRange: 'ISO VG 220 Synthetic EP Gear Oil'
      },
      {
        componentKey: 'OilSeals',
        name: 'Double-Lip Viton Shaft Oil Seals',
        partNumber: 'GBX-SEL-7095',
        material: 'FKM Fluoroelastomer / Spring Steel',
        description: 'Retains EP gear oil and blocks abrasive plant dust.',
        normalOperatingRange: 'Zero oil weepage'
      }
    ],
    assets: {
      modelUrl: '/assets/models/gearbox_assy.glb',
      arMarkerUrl: '/assets/markers/machine_004_marker.png',
      unityPrefabKey: 'HelicalGearboxAssembly'
    },
    qrIdentifier: 'MACHINE-004',
    sensorConfig: {
      mode: 'SIMULATED',
      pollingIntervalMs: 3000,
      thresholds: {
        temperatureMaxC: 82,
        rpmMin: 1380,
        rpmMax: 1520,
        vibrationMaxMmS: 4.2,
        torqueMaxNm: 240
      }
    }
  }
];

export const MACHINE_CATALOG = [
  ...BASE_MACHINE_CATALOG.map((m) => ({
    ...m,
    ...(BASE_MACHINE_USE_CASES[m.machineId] || {})
  })),
  ...EXPANDED_MACHINES
];

export const PROCEDURE_CATALOG = [
  OVERHEAT_PROCEDURE_DATA,
  {
    procedureCode: 'PROC-PMP-CAVITATION-01',
    machineId: 'MACHINE-002',
    faultType: 'EXCESSIVE_VIBRATION',
    title: 'Centrifugal Pump Cavitation & Mechanical Seal Recovery',
    estimatedMinutes: 50,
    requiredTools: [
      'LOTO Padlock & Valve Isolation Tag Kit',
      'Digital Pressure & Vacuum Gauge',
      'Laser Shaft Alignment Tool',
      'Torque Wrench (10–80 Nm)',
      'Clean Lint-Free Wipes & Silicon Carbide Seal Kit'
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Electrical LOTO & Suction/Discharge Valve Isolation',
        instructions:
          'Lock out the 22 kW pump drive breaker, close suction and discharge isolation valves, and bleed casing pressure via the drain plug.',
        detailedSteps: [
          'Stop the pump from the local control station and isolate the 415V MCC feeder with your LOTO padlock.',
          'Close the DN125 Suction Flange gate valve and DN100 discharge check/isolation valve.',
          'Slowly open the Volute Casing vent/drain valve into a containment tray until pressure reads 0.0 bar.',
          'Verify zero voltage at the motor isolator before removing the Coupling Guard.'
        ],
        dos: [
          'Always bleed internal casing pressure to 0.0 bar before loosening any flange or seal bolts.',
          'Tag both electrical isolator and process isolation valves.'
        ],
        donts: [
          'Never unbolt the Volute Casing or Mechanical Seal while process header pressure is present.',
          'Never run the pump dry even for a bump test.'
        ],
        requiredPpe: ['Chemical Splash Goggles', 'Nitrile Gloves', 'Safety Shoes'],
        expectedMeasurement: '0.0 V AC & 0.0 bar Casing Pressure',
        safetyPrecautions: 'MANDATORY LOTO & DEPRESSURIZATION GATE: Confirm 0.0 bar and 0.0 V before disassembly.',
        isSafetyCritical: true,
        associatedComponentKey: 'SuctionFlange',
        animationTrigger: 'OPEN_TERMINAL_BOX'
      },
      {
        stepNumber: 2,
        title: 'Suction Strainer & NPSH Blockage Inspection',
        instructions:
          'Inspect the Suction Flange strainer basket for scale, process debris, or air-pocket leaks causing cavitation.',
        detailedSteps: [
          'Remove the suction strainer cover and extract the stainless mesh basket.',
          'Check for trapped solids or collapsed mesh causing high suction pressure drop.',
          'Inspect suction flange gasket for air ingress paths.'
        ],
        dos: [
          'Clean the strainer basket thoroughly and install a new PTFE/EPDM flange gasket.',
          'Verify suction pressure tap is clear.'
        ],
        donts: [
          'Do not operate the pump with a partially throttled suction valve.',
          'Do not reuse crushed or hardened flange gaskets.'
        ],
        requiredPpe: ['Safety Goggles', 'Chemical Gloves'],
        expectedMeasurement: 'Strainer Delta-P < 0.2 bar',
        safetyPrecautions: 'Wear splash goggles in case residual process fluid drains from suction piping.',
        isSafetyCritical: false,
        associatedComponentKey: 'SuctionFlange',
        animationTrigger: 'HIGHLIGHT_COOLING_FAN'
      },
      {
        stepNumber: 3,
        title: 'Coupling Guard & Spacer Coupling Disassembly',
        instructions:
          'Remove the yellow Coupling Guard and disconnect the flexible spacer coupling to isolate the Pump Shaft.',
        detailedSteps: [
          'Unbolt the Coupling Guard mounting brackets and lift the guard clear.',
          'Mark coupling hub orientation with a paint pen and unfasten spacer bolts.',
          'Check elastomer spider for cracking or torsional wear.'
        ],
        dos: [
          'Match-mark coupling halves before disassembly to preserve factory balance.',
          'Inspect shaft keyway for fretting.'
        ],
        donts: [
          'Do not pry on the mechanical seal gland while removing the coupling hub.'
        ],
        requiredPpe: ['Safety Glasses', 'Mechanic Gloves'],
        expectedMeasurement: 'Shaft Runout < 0.03 mm TIR',
        safetyPrecautions: 'Keep hands clear of pinch points when lifting the spacer coupling.',
        isSafetyCritical: false,
        associatedComponentKey: 'CouplingGuard',
        animationTrigger: 'REMOVE_COOLING_FAN'
      },
      {
        stepNumber: 4,
        title: 'Impeller Pitting & Mechanical Seal Inspection',
        instructions:
          'Enable Exploded/X-Ray view to inspect the Impeller vanes for cavitation pitting and the Mechanical Seal faces for scoring.',
        detailedSteps: [
          'Unbolt the Volute Casing back pull-out assembly and slide the rotating element clear.',
          'Inspect Impeller leading edges for honeycomb cavitation erosion.',
          'Check Silicon Carbide seal faces for heat-checking cracks or Viton O-ring swelling.'
        ],
        dos: [
          'Measure impeller wear-ring clearance with a feeler gauge (nominal 0.25–0.35 mm).',
          'Handle new mechanical seal faces only with clean lint-free gloves.'
        ],
        donts: [
          'Never touch lapped silicon carbide seal faces with bare oily fingers.',
          'Never reuse a mechanical seal once the cartridge has been opened.'
        ],
        requiredPpe: ['Safety Glasses', 'Lint-Free Nitrile Gloves'],
        expectedMeasurement: 'Wear-ring clearance 0.25–0.35 mm',
        safetyPrecautions: 'Use a hoist or support strap for heavy back pull-out assemblies (> 25 kg).',
        isSafetyCritical: false,
        associatedComponentKey: 'Impeller',
        animationTrigger: 'EXPLODE_INTERNAL_CORE'
      },
      {
        stepNumber: 5,
        title: 'Bearing Housing Oil & Seal Cartridge Replacement',
        instructions:
          'Flush Bearing Housing ISO VG 68 oil, install the new Cartridge Mechanical Seal, and verify Pump Shaft axial end-play.',
        detailedSteps: [
          'Drain Bearing Housing oil into a clean sample jar and check for water or metallic shimmer.',
          'Slide the new cartridge Mechanical Seal onto the clean Pump Shaft and torque gland nuts evenly.',
          'Refill Bearing Housing to the sight-glass midpoint with ISO VG 68 synthetic oil.'
        ],
        dos: [
          'Tighten seal gland nuts in a star pattern to 22 Nm.',
          'Leave cartridge centering clips installed until the impeller and coupling are locked.'
        ],
        donts: [
          'Never remove seal centering clips before tightening the shaft set-screws.'
        ],
        requiredPpe: ['Safety Glasses', 'Nitrile Gloves'],
        expectedMeasurement: 'Gland Torque: 22 Nm | Oil at Sight-Glass Midpoint',
        safetyPrecautions: 'Dispose of contaminated bearing oil per site environmental rules.',
        isSafetyCritical: false,
        associatedComponentKey: 'MechanicalSeal',
        animationTrigger: 'CLEAN_AND_REPLACE_FAN'
      },
      {
        stepNumber: 6,
        title: 'Laser Shaft Alignment & Coupling Guard Reinstall',
        instructions:
          'Reassemble the Volute Casing, perform laser shaft alignment, and secure the Coupling Guard.',
        detailedSteps: [
          'Torque Volute Casing bolts in a cross-pattern to 55 Nm.',
          'Mount laser alignment heads on Pump Shaft and motor shaft; shim motor feet to < 0.05 mm.',
          'Reinstall spacer coupling, remove seal centering clips, and bolt on the Coupling Guard.'
        ],
        dos: [
          'Verify smooth hand rotation of the Pump Shaft before installing the Coupling Guard.',
          'Confirm zero pipe strain on the Suction Flange.'
        ],
        donts: [
          'Never energize the pump without the OSHA Coupling Guard bolted in place.'
        ],
        requiredPpe: ['Safety Glasses', 'Mechanic Gloves'],
        expectedMeasurement: 'Alignment < 0.05 mm | Casing Bolts 55 Nm',
        safetyPrecautions: 'Ensure Coupling Guard is rigidly fastened before removing LOTO.',
        isSafetyCritical: false,
        associatedComponentKey: 'BearingHousing',
        animationTrigger: 'REASSEMBLE_MOTOR'
      },
      {
        stepNumber: 7,
        title: 'Priming, Venting & Controlled Run Verification',
        instructions:
          'Open suction valve, vent air from the Volute Casing, remove LOTO, and verify vibration < 3.5 mm/s at 2900 RPM.',
        detailedSteps: [
          'Open Suction Flange valve fully and bleed air from the casing vent until solid fluid appears.',
          'Crack discharge valve 25%, remove LOTO locks, and start the pump.',
          'Slowly open discharge valve to operating point and monitor vibration (< 3.5 mm/s) and seal zero-leakage for 5 minutes.'
        ],
        dos: [
          'Confirm zero dripping at the Mechanical Seal flush gland.',
          'Log final discharge pressure, bearing temperature, and vibration.'
        ],
        donts: [
          'Never start the pump with the suction valve closed.'
        ],
        requiredPpe: ['Safety Glasses', 'Hearing Protection'],
        expectedMeasurement: 'Vib < 3.5 mm/s | Temp < 70°C | Zero Seal Leak',
        safetyPrecautions: 'MANDATORY TEST GATE: Stand clear of pressurized flanges during initial start-up.',
        isSafetyCritical: true,
        associatedComponentKey: 'VoluteCasing',
        animationTrigger: 'RUN_NOMINAL_TEST'
      }
    ]
  },
  {
    procedureCode: 'PROC-CMP-OVERPRESSURE-01',
    machineId: 'MACHINE-003',
    faultType: 'OVERHEATING',
    title: 'Rotary Screw Compressor Oil Separator & Airend Maintenance',
    estimatedMinutes: 60,
    requiredTools: [
      'LOTO Padlock & Pressure Vessel Tag Kit',
      'Calibrated Pressure Gauge (0–16 bar)',
      'Strap Filter Wrench & 17mm Socket Set',
      'Infrared Thermometer',
      'ISO VG 46 Synthetic Compressor Oil (20L)'
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Electrical LOTO & Pressure Vessel Depressurization',
        instructions:
          'Shut down compressor, lock out 415V main isolator, and wait for the Oil Separator Tank gauge to reach 0.0 bar.',
        detailedSteps: [
          'Press Stop on the Elektronikon Control Panel and allow the 30-second blowdown cycle to finish.',
          'Open the 415V MCC isolator and apply your personal LOTO padlock + Danger Tag.',
          'Close the plant air header isolation valve and verify the Oil Separator Tank gauge reads 0.0 bar.',
          'Open the manual blowdown valve to confirm zero trapped pressure.'
        ],
        dos: [
          'Wait at least 10 minutes after shutdown for internal oil foam to settle and pressure to reach 0.0 bar.',
          'Verify 0.0 V AC inside the Control Panel before servicing.'
        ],
        donts: [
          'Never loosen the oil fill plug or separator lid if the tank gauge shows > 0.0 bar.',
          'Never bypass the safety relief valve.'
        ],
        requiredPpe: ['Arc-Flash Gloves', 'Safety Goggles', 'Hearing Protection'],
        expectedMeasurement: '0.0 bar Tank Pressure & 0.0 V AC',
        safetyPrecautions: 'MANDATORY PRESSURE & LOTO GATE: Separator vessel is pressurized to 8.5 bar during operation.',
        isSafetyCritical: true,
        associatedComponentKey: 'ControlPanel',
        animationTrigger: 'OPEN_TERMINAL_BOX'
      },
      {
        stepNumber: 2,
        title: 'Two-Stage Air Intake Filter Inspection',
        instructions:
          'Open the Intake Filter housing, inspect the pleated element for dust loading, and check the intake vacuum indicator.',
        detailedSteps: [
          'Unclip the Intake Filter end-cap and slide out the primary filter cartridge.',
          'Inspect inner safety element for oil mist or torn pleats.',
          'Wipe clean the filter housing interior with a damp lint-free cloth.'
        ],
        dos: [
          'Replace the filter element if differential pressure exceeds 25 mbar or after 2000 hours.',
          'Seat the radial rubber seal firmly.'
        ],
        donts: [
          'Never blow out paper intake filters with high-pressure compressed air (tears media).'
        ],
        requiredPpe: ['N95 Dust Mask', 'Safety Glasses'],
        expectedMeasurement: 'Filter Delta-P < 25 mbar',
        safetyPrecautions: 'Ensure no rags or debris drop into the Airend Housing intake throat.',
        isSafetyCritical: false,
        associatedComponentKey: 'IntakeFilter',
        animationTrigger: 'HIGHLIGHT_COOLING_FAN'
      },
      {
        stepNumber: 3,
        title: 'Aftercooler Core & Cooling Airflow Cleaning',
        instructions:
          'Inspect the aluminum Plate-Fin Aftercooler for oil-dust fouling that causes high airend discharge temperatures.',
        detailedSteps: [
          'Remove the top access panel above the Aftercooler core.',
          'Vacuum loose surface dust and blow regulated air (< 2 bar) counter-flow through the aluminum fins.',
          'Check thermostatic bypass valve hoses for leaks or hardening.'
        ],
        dos: [
          'Direct air perpendicular to the fin face to avoid bending thin aluminum louvers.',
          'Check cooling fan rotation freedom.'
        ],
        donts: [
          'Never use caustic degreasers on brazed aluminum aftercooler cores.'
        ],
        requiredPpe: ['N95 Dust Mask', 'Safety Goggles'],
        expectedMeasurement: 'Approach Temp < 10°C above ambient',
        safetyPrecautions: 'Wear eye protection and dust mask during fin cleaning.',
        isSafetyCritical: false,
        associatedComponentKey: 'Aftercooler',
        animationTrigger: 'REMOVE_COOLING_FAN'
      },
      {
        stepNumber: 4,
        title: 'Oil Separator Element & Scavenge Line Inspection',
        instructions:
          'Enable Exploded/X-Ray view to inspect the Oil Separator Tank coalescing element and scavenge return line.',
        detailedSteps: [
          'Unbolt the Oil Separator Tank cover and swing the lid clear.',
          'Lift out the coalescing separator cartridge and inspect for collapsed pleats or oil saturation.',
          'Verify the scavenge line orifice is clear so separated oil returns to the Airend Housing.'
        ],
        dos: [
          'Ensure the grounding staple on the new separator gasket is intact (prevents static discharge).',
          'Clean the tank flange mating surface.'
        ],
        donts: [
          'Never remove the metallic grounding staple from the separator gasket — fire hazard!'
        ],
        requiredPpe: ['Safety Goggles', 'Oil-Resistant Nitrile Gloves'],
        expectedMeasurement: 'Separator Delta-P < 0.8 bar | Oil Carryover < 3 ppm',
        safetyPrecautions: 'Static grounding clip on separator gasket is mandatory for explosion prevention.',
        isSafetyCritical: false,
        associatedComponentKey: 'OilSeparatorTank',
        animationTrigger: 'EXPLODE_INTERNAL_CORE'
      },
      {
        stepNumber: 5,
        title: 'Compressor Oil Drain, Filter & Refill',
        instructions:
          'Drain degraded oil from the Oil Separator Tank, replace the spin-on oil filter, and refill with ISO VG 46 synthetic oil.',
        detailedSteps: [
          'Drain warm compressor oil from the separator sump and Aftercooler drain.',
          'Spin off old oil filter, lubricate new gasket, and tighten 3/4 turn past contact.',
          'Refill Oil Separator Tank with fresh ISO VG 46 synthetic oil to the green sight-glass level.'
        ],
        dos: [
          'Use only OEM-approved ISO VG 46 synthetic rotary screw oil.',
          'Torque separator cover bolts evenly to 45 Nm.'
        ],
        donts: [
          'Never mix mineral and synthetic compressor oils (causes varnish and rotor seizure).'
        ],
        requiredPpe: ['Safety Glasses', 'Nitrile Gloves'],
        expectedMeasurement: 'Oil Level: Green Sight-Glass Band | Cover 45 Nm',
        safetyPrecautions: 'Hot oil hazard: allow oil to cool below 50°C before draining.',
        isSafetyCritical: false,
        associatedComponentKey: 'AirendHousing',
        animationTrigger: 'CLEAN_AND_REPLACE_FAN'
      },
      {
        stepNumber: 6,
        title: 'Drive Motor & Screw Rotors Coupling Check',
        instructions:
          'Inspect the Drive Motor coupling and manually rotate the Screw Rotors to confirm smooth, bind-free compression.',
        detailedSteps: [
          'Inspect the bell-housing coupling between Drive Motor and Airend Housing.',
          'Rotate the shaft slowly by hand to verify smooth Screw Rotors movement.',
          'Reinstall all access panels and verify Control Panel door latches.'
        ],
        dos: [
          'Verify all tools are removed from the compressor canopy before closing panels.'
        ],
        donts: [
          'Never run the compressor with canopy doors open (disrupts cooling airflow).'
        ],
        requiredPpe: ['Safety Glasses', 'Mechanic Gloves'],
        expectedMeasurement: 'Smooth Rotor Rotation | Zero Canopy Gaps',
        safetyPrecautions: 'Verify all guards and canopy doors are secured before re-energizing.',
        isSafetyCritical: false,
        associatedComponentKey: 'ScrewRotors',
        animationTrigger: 'REASSEMBLE_MOTOR'
      },
      {
        stepNumber: 7,
        title: 'Controlled Load Test & Discharge Temp Check',
        instructions:
          'Remove LOTO, open air header valve, start compressor, and verify discharge temp stabilizes between 75°C and 92°C at 8.0 bar.',
        detailedSteps: [
          'Remove LOTO lock, close manual blowdown valve, and open the plant air header valve.',
          'Energize MCC breaker, reset any alarms on Control Panel, and start the compressor.',
          'Monitor 5-minute load cycle: confirm pressure builds smoothly to 8.0 bar and Airend temp stays < 92°C.'
        ],
        dos: [
          'Check for any oil or air leaks around the separator lid and oil filter.',
          'Reset maintenance service timer on the Elektronikon Control Panel.'
        ],
        donts: [
          'Never leave the compressor running if discharge temperature exceeds 98°C.'
        ],
        requiredPpe: ['Safety Glasses', 'Hearing Protection'],
        expectedMeasurement: 'Pressure: 7.5–8.5 bar | Temp: 75°C–92°C',
        safetyPrecautions: 'MANDATORY TEST GATE: Wear hearing protection and stand clear during load transition.',
        isSafetyCritical: true,
        associatedComponentKey: 'DriveMotor',
        animationTrigger: 'RUN_NOMINAL_TEST'
      }
    ]
  },
  {
    procedureCode: 'PROC-GBX-WEAR-01',
    machineId: 'MACHINE-004',
    faultType: 'EXCESSIVE_VIBRATION',
    title: 'Helical Gearbox Gear Tooth, Bearing & EP Oil Inspection',
    estimatedMinutes: 55,
    requiredTools: [
      'LOTO Padlock & Conveyor Brake Tag Kit',
      'Borescope Inspection Camera',
      'Feeler Gauge & Dial Indicator',
      'Torque Wrench (20–120 Nm)',
      'ISO VG 220 Synthetic EP Gear Oil (15L)'
    ],
    steps: [
      {
        stepNumber: 1,
        title: 'Conveyor Drive LOTO & Mechanical Brake Lock',
        instructions:
          'Isolate the 37 kW drive motor at the MCC, apply personal LOTO padlock, and engage the conveyor holdback/mechanical brake.',
        detailedSteps: [
          'Stop Conveyor Line D and confirm zero belt motion.',
          'Open the 415V MCC feeder breaker and attach your personal LOTO padlock + Danger Tag.',
          'Verify 0.0 V AC at the drive VFD output and lock the mechanical backstop.'
        ],
        dos: [
          'Always verify zero belt tension before opening the gearbox inspection cover.'
        ],
        donts: [
          'Never reach inside the Gearbox Housing while the conveyor belt is under inclined load.'
        ],
        requiredPpe: ['Arc-Flash Gloves', 'Safety Glasses', 'Safety Shoes'],
        expectedMeasurement: '0.0 V AC & Zero Belt Tension',
        safetyPrecautions: 'MANDATORY LOTO GATE: Confirm conveyor brake is locked before removing inspection covers.',
        isSafetyCritical: true,
        associatedComponentKey: 'GearboxHousing',
        animationTrigger: 'OPEN_TERMINAL_BOX'
      },
      {
        stepNumber: 2,
        title: 'Oil Level, Magnetic Drain Plug & Breather Check',
        instructions:
          'Inspect the Oil Sump Breather desiccant color and check the magnetic drain plug for metallic wear fuzz.',
        detailedSteps: [
          'Check Oil Sump Breather silica gel (blue/orange = dry; pink/white = saturated).',
          'Draw a 100 ml oil sample and inspect for water emulsion or bronze/steel particles.',
          'Clean the magnetic drain plug and record particle volume.'
        ],
        dos: [
          'Replace the desiccant breather if > 75% saturated.'
        ],
        donts: [
          'Never top up with unapproved non-EP gear oil.'
        ],
        requiredPpe: ['Safety Glasses', 'Nitrile Gloves'],
        expectedMeasurement: 'Zero metallic chips; clear amber oil',
        safetyPrecautions: 'Allow gearbox oil to cool below 50°C before sampling.',
        isSafetyCritical: false,
        associatedComponentKey: 'OilSumpBreather',
        animationTrigger: 'HIGHLIGHT_COOLING_FAN'
      },
      {
        stepNumber: 3,
        title: 'Inspection Cover Removal & Borescope Access',
        instructions:
          'Clean debris around the top inspection hatch and unbolt the cover to expose the Helical Bull Gear and Input Pinion.',
        detailedSteps: [
          'Wipe the Gearbox Housing top cover seam clean so no grit falls into the sump.',
          'Remove the M10 cover bolts and lift the inspection hatch.'
        ],
        dos: [
          'Place all cover bolts in a magnetic tray.'
        ],
        donts: [
          'Never drop tools or rags into the open gear sump.'
        ],
        requiredPpe: ['Safety Glasses', 'Mechanic Gloves'],
        expectedMeasurement: 'Clean sump interior',
        safetyPrecautions: 'Keep loose objects away from the open inspection port.',
        isSafetyCritical: false,
        associatedComponentKey: 'GearboxHousing',
        animationTrigger: 'REMOVE_COOLING_FAN'
      },
      {
        stepNumber: 4,
        title: 'Helical Bull Gear & Input Pinion Tooth Contact Check',
        instructions:
          'Enable Exploded/X-Ray view and inspect gear teeth for pitting, spalling, or uneven contact patterns.',
        detailedSteps: [
          'Inspect Input Pinion and Helical Bull Gear tooth flanks under bright LED light.',
          'Apply Prussian Blue dye to 3 teeth, rotate 1 full turn, and check contact footprint.',
          'Measure backlash with a dial indicator (0.12–0.18 mm).'
        ],
        dos: [
          'Verify contact pattern covers > 85% of the tooth face width.'
        ],
        donts: [
          'Never continue operating a gearbox with cracked or spalled gear teeth.'
        ],
        requiredPpe: ['Safety Goggles', 'Nitrile Gloves'],
        expectedMeasurement: 'Backlash 0.12–0.18 mm | Contact > 85%',
        safetyPrecautions: 'Keep fingers clear of gear mesh pinch points during manual rotation.',
        isSafetyCritical: false,
        associatedComponentKey: 'HelicalBullGear',
        animationTrigger: 'EXPLODE_INTERNAL_CORE'
      },
      {
        stepNumber: 5,
        title: 'Tapered Bearings & Double-Lip Oil Seal Check',
        instructions:
          'Inspect Tapered Bearings axial end-play and check Input/Output Shaft Oil Seals for weeping.',
        detailedSteps: [
          'Mount a dial indicator on the Output Shaft and check axial play.',
          'Inspect Viton Oil Seals at both input and output journals for lip wear or dust grooving.'
        ],
        dos: [
          'Replace weeping oil seals and pack the double-lip cavity with lithium EP2 grease.'
        ],
        donts: [
          'Never reuse stretched or nicked shaft oil seals.'
        ],
        requiredPpe: ['Safety Glasses', 'Nitrile Gloves'],
        expectedMeasurement: 'Axial Play < 0.05 mm | Zero Seal Leak',
        safetyPrecautions: 'Use a proper seal driver to avoid cocking the seal.',
        isSafetyCritical: false,
        associatedComponentKey: 'TaperedBearings',
        animationTrigger: 'CLEAN_AND_REPLACE_FAN'
      },
      {
        stepNumber: 6,
        title: 'EP Oil Refill & Inspection Hatch Torque',
        instructions:
          'Refill with ISO VG 220 Synthetic EP Gear Oil to the sight-glass center and torque hatch bolts to 42 Nm.',
        detailedSteps: [
          'Fill sump with ISO VG 220 Synthetic EP Gear Oil until centered in the sight glass.',
          'Apply anaerobic flange sealant to the inspection cover and torque M10 bolts to 42 Nm.'
        ],
        dos: [
          'Verify breather vent path is unobstructed.'
        ],
        donts: [
          'Never overfill above the sight-glass upper mark (causes foaming and seal blowout).'
        ],
        requiredPpe: ['Safety Glasses', 'Nitrile Gloves'],
        expectedMeasurement: 'Sight-Glass Midpoint | Hatch Torque 42 Nm',
        safetyPrecautions: 'Verify all tools are accounted for before sealing the cover.',
        isSafetyCritical: false,
        associatedComponentKey: 'OutputShaft',
        animationTrigger: 'REASSEMBLE_MOTOR'
      },
      {
        stepNumber: 7,
        title: 'Controlled Load Run & Thermal/Vibration Sign-Off',
        instructions:
          'Remove LOTO locks, run Conveyor Line D for 5 minutes, and confirm vibration < 3.2 mm/s and sump temp < 75°C.',
        detailedSteps: [
          'Clear all personnel from Conveyor Line D and remove LOTO padlocks.',
          'Start drive motor and monitor live telemetry for 5 minutes.',
          'Confirm sump temperature stabilizes < 75°C and vibration < 3.2 mm/s.'
        ],
        dos: [
          'Log final temperature, vibration, and oil change date in the maintenance history.'
        ],
        donts: [
          'Never leave the drive unmonitored if gearbox vibration exceeds 4.2 mm/s.'
        ],
        requiredPpe: ['Safety Glasses', 'Hearing Protection'],
        expectedMeasurement: 'Temp < 75°C | Vib < 3.2 mm/s | Torque <= 240 Nm',
        safetyPrecautions: 'MANDATORY TEST GATE: Stand clear of rotating couplings during start-up.',
        isSafetyCritical: true,
        associatedComponentKey: 'InputPinion',
        animationTrigger: 'RUN_NOMINAL_TEST'
      }
    ]
  },
  ...EXPANDED_PROCEDURES
];

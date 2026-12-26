/**
 * Expanded real-world industrial fleet (MACHINE-005..010) + industry use cases
 * for MACHINE-001..004. Every model references a verified Engine-X CAD asset.
 */

export const BASE_MACHINE_USE_CASES = {
  'MACHINE-001': {
    industrySector: 'Manufacturing & Assembly',
    useCases: ['Conveyor & belt drives', 'Industrial fans & blowers', 'Machine tool spindles']
  },
  'MACHINE-002': {
    industrySector: 'Process & Cooling Loops',
    useCases: ['Chilled-water HVAC circulation', 'Chemical transfer skids', 'Boiler feed boosters']
  },
  'MACHINE-003': {
    industrySector: 'Plant Utilities & Pneumatics',
    useCases: ['Pneumatic automation headers', 'Packaging & bottling lines', 'Paint & blast booths']
  },
  'MACHINE-004': {
    industrySector: 'Bulk Handling & Conveyors',
    useCases: ['Inclined belt conveyors', 'Crushers & rotary kilns', 'Heavy palletizers']
  }
};

export const EXPANDED_MACHINES = [
  {
    machineId: 'MACHINE-005',
    name: 'Gasketed Plate Heat Exchanger (PHE-41)',
    category: 'Thermal & Heat Transfer',
    modelNumber: 'AL-M10-BFM-41P',
    manufacturer: 'Alfa Laval Thermal',
    location: 'Process Utility E - Thermal Skid 05',
    industrySector: 'Dairy, Chemical & HVAC',
    useCases: ['Pasteurization & cooling loops', 'District HVAC heat recovery', 'Hydraulic oil coolers'],
    status: 'OPERATIONAL',
    specifications: {
      ratedPowerKw: 180,
      voltageV: 0,
      frequencyHz: 0,
      ratedRpm: 0,
      insulationClass: 'PED Cat II',
      ipRating: 'PN16'
    },
    components: [
      {
        componentKey: 'PlatePack',
        name: 'Corrugated Stainless Plate Pack (41 Plates)',
        partNumber: 'PHE-PLT-316L',
        material: 'AISI 316L Stainless Steel (0.5 mm)',
        description: 'Chevron-corrugated plates creating turbulent countercurrent heat transfer channels.',
        normalOperatingRange: 'Approach Temp: 3–6 °C | ΔP < 0.8 bar'
      },
      {
        componentKey: 'PlateGaskets',
        name: 'Clip-On EPDM Inter-Channel Gaskets',
        partNumber: 'PHE-GSK-EPDM',
        material: 'Peroxide-Cured EPDM Elastomer',
        description: 'Seals alternating hot/cold flow channels and prevents cross-contamination.',
        normalOperatingRange: 'Max Temp: 130 °C | Zero External Weep'
      },
      {
        componentKey: 'FixedFramePlate',
        name: 'Fixed Carbon-Steel Frame Plate & Nozzles',
        partNumber: 'PHE-FRM-FX10',
        material: 'Epoxy-Coated P355 Carbon Steel',
        description: 'Stationary end frame supporting DN100 hot/cold inlet and outlet connections.',
        normalOperatingRange: 'Max Design: 16 bar'
      },
      {
        componentKey: 'PressurePlate',
        name: 'Movable Pressure Follower Plate',
        partNumber: 'PHE-PRS-MV10',
        material: 'Epoxy-Coated P355 Carbon Steel',
        description: 'Compresses the plate pack uniformly along carrying and guiding bars.',
        normalOperatingRange: 'Pack Length A: 142–146 mm'
      },
      {
        componentKey: 'TieBolts',
        name: 'High-Tensile Clamping Tie Bolts',
        partNumber: 'PHE-BLT-M24',
        material: 'Galvanized 42CrMo4 Alloy Steel',
        description: 'Maintains uniform gasket compression across all 41 stainless plates.',
        normalOperatingRange: 'Tighten evenly ±1 mm parallel'
      },
      {
        componentKey: 'PortConnections',
        name: 'DN100 Hot/Cold Port Flanges & Liners',
        partNumber: 'PHE-PRT-DN100',
        material: '316L Lined Carbon Steel',
        description: 'Isolated port liners preventing corrosive fluid contact with the frame plate.',
        normalOperatingRange: 'Inlet 82 °C / Outlet 42 °C'
      },
      {
        componentKey: 'CarryingBar',
        name: 'Top Carrying Bar & Lower Guide Roller',
        partNumber: 'PHE-BAR-SS10',
        material: 'Stainless-Clad Carbon Steel',
        description: 'Supports plate weight and alignment during pack expansion and CIP cleaning.',
        normalOperatingRange: 'Clean, lightly lubricated'
      }
    ],
    assets: {
      modelUrl: '/assets/models/plate_heat_exchanger.glb',
      arMarkerUrl: '/assets/markers/machine_005_marker.png',
      unityPrefabKey: 'PlateHeatExchanger'
    },
    qrIdentifier: 'MACHINE-005',
    sensorConfig: {
      mode: 'SIMULATED',
      pollingIntervalMs: 3000,
      thresholds: {
        temperatureMaxC: 88,
        rpmMin: 0,
        rpmMax: 50,
        vibrationMaxMmS: 2.5,
        torqueMaxNm: 100
      }
    }
  },
  {
    machineId: 'MACHINE-006',
    name: 'Hydraulic Actuator Cylinder & Gear Pump Unit',
    category: 'Hydraulics & Actuation',
    modelNumber: 'REX-CDH2-160BAR',
    manufacturer: 'Bosch Rexroth Hydraulics',
    location: 'Press Shop F - Stamping Bay 06',
    industrySector: 'Manufacturing & Heavy Handling',
    useCases: ['Hydraulic stamping presses', 'Injection molding clamps', 'Heavy scissor lifts & loaders'],
    status: 'OPERATIONAL',
    specifications: {
      ratedPowerKw: 18.5,
      voltageV: 415,
      frequencyHz: 50,
      ratedRpm: 1450,
      insulationClass: 'ISO VG 46',
      ipRating: 'IP54'
    },
    components: [
      {
        componentKey: 'CylinderBarrel',
        name: 'Honed Seamless Cylinder Barrel',
        partNumber: 'HYD-BRL-100',
        material: 'St52.3 Honed Carbon Steel',
        description: 'High-pressure tubular body guiding the piston under 160 bar oil pressure.',
        normalOperatingRange: 'Oil Temp: 35–60 °C | Max 160 bar'
      },
      {
        componentKey: 'PistonRod',
        name: 'Hard-Chrome Plated Piston Rod',
        partNumber: 'HYD-ROD-56HC',
        material: 'C45 Chrome-Plated Steel',
        description: 'Transmits linear clamping force while resisting scoring and corrosion.',
        normalOperatingRange: 'Surface Ra < 0.2 µm | Zero Oil Film'
      },
      {
        componentKey: 'PistonAssembly',
        name: 'Internal Piston & PTFE Glide Rings',
        partNumber: 'HYD-PST-100K',
        material: 'Ductile Iron / Bronze-Filled PTFE',
        description: 'Separates cap-end and rod-end oil chambers to hold static clamping load.',
        normalOperatingRange: 'Internal Bypass < 5 ml/min'
      },
      {
        componentKey: 'RodSeals',
        name: 'Rod Wiper, U-Cup & Buffer Seals',
        partNumber: 'HYD-SEL-56PK',
        material: 'Polyurethane / NBR Elastomer',
        description: 'Prevents high-pressure oil leakage and blocks abrasive shop dust.',
        normalOperatingRange: 'Zero external dripping'
      },
      {
        componentKey: 'GearPump',
        name: 'External Hydraulic Gear Pump',
        partNumber: 'HYD-PMP-19CC',
        material: 'Cast Iron Body / Hardened Gears',
        description: 'Supplies continuous hydraulic oil flow from the reservoir to the valve block.',
        normalOperatingRange: 'Flow: 27 L/min | Max 160 bar'
      },
      {
        componentKey: 'DirectionalValve',
        name: '4/3 Solenoid Directional Control Valve',
        partNumber: 'HYD-VLV-4WE6',
        material: 'Cast Steel Body / Ground Spool',
        description: 'Directs pressurized oil to extend, retract, or hold the cylinder neutrally.',
        normalOperatingRange: '24V DC Coils | Response < 40 ms'
      },
      {
        componentKey: 'HydraulicHoses',
        name: '2-Wire Braided High-Pressure Hoses',
        partNumber: 'HYD-HSE-R2AT',
        material: 'Synthetic Rubber / Steel Braid',
        description: 'Connects pump, directional valve, and cylinder cap/rod ports.',
        normalOperatingRange: 'Burst Rating: 4× Working Pressure'
      }
    ],
    assets: {
      modelUrl: '/assets/models/hydraulic_cylinder.glb',
      arMarkerUrl: '/assets/markers/machine_006_marker.png',
      unityPrefabKey: 'HydraulicCylinder'
    },
    qrIdentifier: 'MACHINE-006',
    sensorConfig: {
      mode: 'SIMULATED',
      pollingIntervalMs: 3000,
      thresholds: {
        temperatureMaxC: 68,
        rpmMin: 1350,
        rpmMax: 1550,
        vibrationMaxMmS: 4.0,
        torqueMaxNm: 95
      }
    }
  },
  {
    machineId: 'MACHINE-007',
    name: 'Planetary Gearbox Reducer (5:1 Ratio)',
    category: 'Power Transmission & Gearboxes',
    modelNumber: 'BON-309L1-5R',
    manufacturer: 'Bonfiglioli Drives',
    location: 'Mixing Bay G - High-Torque Drive 07',
    industrySector: 'Wind Energy, Mining & Mixing',
    useCases: ['Wind turbine pitch & yaw drives', 'Concrete & chemical agitators', 'Tracked excavator final drives'],
    status: 'OPERATIONAL',
    specifications: {
      ratedPowerKw: 45,
      voltageV: 415,
      frequencyHz: 50,
      ratedRpm: 1450,
      insulationClass: 'AGMA 12',
      ipRating: 'IP66'
    },
    components: [
      {
        componentKey: 'RingGear',
        name: 'Internal Ring Gear Housing (72 Teeth)',
        partNumber: 'PLG-RNG-72T',
        material: '42CrMo4 Nitride-Hardened Steel',
        description: 'Stationary outer internal gear meshing simultaneously with all 3 planet gears.',
        normalOperatingRange: 'Sump Temp: 40–78 °C'
      },
      {
        componentKey: 'SunGear',
        name: 'Input Sun Gear Shaft (18 Teeth)',
        partNumber: 'PLG-SUN-18T',
        material: '18CrNiMo7-6 Carburized Steel',
        description: 'Central high-speed driving gear distributing torque to the planet cluster.',
        normalOperatingRange: '1450 RPM | Backlash 0.10–0.16 mm'
      },
      {
        componentKey: 'PlanetGears',
        name: 'Matched 3-Planet Gear Set (27 Teeth)',
        partNumber: 'PLG-PLT-27T',
        material: '18CrNiMo7-6 Ground Alloy Steel',
        description: 'Shares radial load evenly around the sun gear for compact high-torque reduction.',
        normalOperatingRange: 'Load Share Variance < 8%'
      },
      {
        componentKey: 'PlanetCarrier',
        name: 'Forged Planet Carrier & Output Flange',
        partNumber: 'PLG-CAR-5R',
        material: 'EN-GJS-600 Ductile Iron',
        description: 'Collects planetary orbital motion to deliver 5:1 multiplied output torque.',
        normalOperatingRange: 'Output: 290 RPM | ≤ 320 Nm'
      },
      {
        componentKey: 'CarrierBearings',
        name: 'Heavy-Duty Planet & Carrier Bearings',
        partNumber: 'PLG-BRG-NJ312',
        material: 'Carburized Chrome Bearing Steel',
        description: 'Supports high radial bending and axial thrust inside the compact drum.',
        normalOperatingRange: 'Vibration < 3.5 mm/s RMS'
      },
      {
        componentKey: 'OilSeals',
        name: 'Dual Cassette Input/Output Oil Seals',
        partNumber: 'PLG-SEL-CS80',
        material: 'FKM Fluoroelastomer / Stainless',
        description: 'Retains synthetic PAO gear oil and excludes abrasive mining/mixing dust.',
        normalOperatingRange: 'Zero oil weepage'
      },
      {
        componentKey: 'HousingCover',
        name: 'End Cover, Fill Plug & Sight Glass',
        partNumber: 'PLG-CVR-309',
        material: 'EN-GJS-400 Ductile Iron',
        description: 'Provides oil-tight sealing, inspection access, and magnetic plug sampling.',
        normalOperatingRange: 'ISO VG 320 Synthetic PAO Oil'
      }
    ],
    assets: {
      modelUrl: '/assets/models/planetary_gearbox.glb',
      arMarkerUrl: '/assets/markers/machine_007_marker.png',
      unityPrefabKey: 'PlanetaryGearbox'
    },
    qrIdentifier: 'MACHINE-007',
    sensorConfig: {
      mode: 'SIMULATED',
      pollingIntervalMs: 3000,
      thresholds: {
        temperatureMaxC: 84,
        rpmMin: 1350,
        rpmMax: 1520,
        vibrationMaxMmS: 4.2,
        torqueMaxNm: 320
      }
    }
  },
  {
    machineId: 'MACHINE-008',
    name: 'OS&Y Rising-Stem Gate Valve (NPS 4 / CL150)',
    category: 'Flow Control & Valves',
    modelNumber: 'VEL-GV-4IN-150',
    manufacturer: 'Velan Industrial Valves',
    location: 'Pipeline Rack H - Isolation Header 08',
    industrySector: 'Oil & Gas / Water Treatment',
    useCases: ['Main pipeline block isolation', 'Refinery & chemical tank shutoff', 'Fire-water ring isolation'],
    status: 'OPERATIONAL',
    specifications: {
      ratedPowerKw: 0,
      voltageV: 0,
      frequencyHz: 0,
      ratedRpm: 0,
      insulationClass: 'API 600',
      ipRating: 'Class 150'
    },
    components: [
      {
        componentKey: 'ValveBody',
        name: 'Bolted-Bonnet Flanged Valve Body',
        partNumber: 'VLV-BDY-WCB4',
        material: 'ASTM A216 WCB Carbon Steel',
        description: 'Pressure-containing flanged shell housing internal seats and wedge gate.',
        normalOperatingRange: 'Max 19.6 bar @ 38 °C'
      },
      {
        componentKey: 'WedgeGate',
        name: 'Flexible Solid Wedge Gate & Seats',
        partNumber: 'VLV-WDG-13CR',
        material: '13% Chrome Trim / Stellite 6',
        description: 'Lowers tightly between body seats for full bi-directional shutoff.',
        normalOperatingRange: 'Zero visible passing leak'
      },
      {
        componentKey: 'ValveStem',
        name: 'Outside Screw & Yoke Rising Stem',
        partNumber: 'VLV-STM-410SS',
        material: 'AISI 410 Stainless Steel',
        description: 'Converts handwheel rotation into linear gate travel with visual open indication.',
        normalOperatingRange: 'Light EP grease on ACME threads'
      },
      {
        componentKey: 'StemPacking',
        name: 'Braided Graphite Stuffing Box Packing',
        partNumber: 'VLV-PCK-GRPH',
        material: 'Flexible Graphite Rings',
        description: 'Seals pressurized process fluid around the sliding rising valve stem.',
        normalOperatingRange: 'Zero fugitive stem emission'
      },
      {
        componentKey: 'BonnetGasket',
        name: 'Spiral-Wound Bonnet Joint Gasket',
        partNumber: 'VLV-GSK-SW150',
        material: '316SS / Flexible Graphite',
        description: 'Seals the bolted pressure boundary between valve body and upper bonnet.',
        normalOperatingRange: 'Zero flange weeping'
      },
      {
        componentKey: 'Handwheel',
        name: 'Cast-Iron Spoked Handwheel & Yoke Nut',
        partNumber: 'VLV-HWL-250',
        material: 'Ductile Iron / Bronze Yoke Sleeve',
        description: 'Manual operator interface for smooth quarter-turn-free gate actuation.',
        normalOperatingRange: 'Torque ≤ 85 Nm'
      },
      {
        componentKey: 'GlandFollower',
        name: 'Two-Piece Packing Gland & Eye Bolts',
        partNumber: 'VLV-GLD-410',
        material: '304 Stainless Steel',
        description: 'Applies even axial compression to the graphite stem packing rings.',
        normalOperatingRange: 'Finger-tight + 1/4 turn incremental'
      }
    ],
    assets: {
      modelUrl: '/assets/models/gate_valve.glb',
      arMarkerUrl: '/assets/markers/machine_008_marker.png',
      unityPrefabKey: 'GateValve'
    },
    qrIdentifier: 'MACHINE-008',
    sensorConfig: {
      mode: 'SIMULATED',
      pollingIntervalMs: 3000,
      thresholds: {
        temperatureMaxC: 95,
        rpmMin: 0,
        rpmMax: 50,
        vibrationMaxMmS: 3.0,
        torqueMaxNm: 85
      }
    }
  },
  {
    machineId: 'MACHINE-009',
    name: '3-Phase Brushless Synchronous Alternator',
    category: 'Power Generation & Electrical',
    modelNumber: 'STF-UCI224-60KVA',
    manufacturer: 'Stamford / Cummins GenTech',
    location: 'Substation J - Emergency DG Set 09',
    industrySector: 'Data Centers, Hospitals & Utilities',
    useCases: ['Hospital emergency DG backup', 'Data-center standby power', 'Remote construction site power'],
    status: 'OPERATIONAL',
    specifications: {
      ratedPowerKw: 48,
      voltageV: 415,
      frequencyHz: 50,
      ratedRpm: 1500,
      insulationClass: 'Class H',
      ipRating: 'IP23'
    },
    components: [
      {
        componentKey: 'AlternatorHousing',
        name: 'Vented Steel Stator Frame & Brackets',
        partNumber: 'ALT-HSG-224',
        material: 'Structural Carbon Steel',
        description: 'Protects windings while guiding cooling airflow through intake louvers.',
        normalOperatingRange: 'Frame Temp < 72 °C'
      },
      {
        componentKey: 'StatorWindings',
        name: '3-Phase Skewed Stator Armature Coils',
        partNumber: 'ALT-STR-415H',
        material: 'Silicon Steel / Class-H Copper',
        description: 'Outputs stabilized 415V 50 Hz AC power under dynamic load steps.',
        normalOperatingRange: '415V ±1.5% | Winding < 95 °C'
      },
      {
        componentKey: 'ClawRotor',
        name: 'Salient-Pole / Claw Rotor Field Assembly',
        partNumber: 'ALT-RTR-4P',
        material: 'Forged Steel Core / Copper Field',
        description: 'Rotating DC magnetic field driven by the prime mover at 1500 RPM.',
        normalOperatingRange: '1500 RPM ±1% (50 Hz)'
      },
      {
        componentKey: 'RectifierBridge',
        name: 'Rotating Diode Rectifier Bridge',
        partNumber: 'ALT-RCT-SX46',
        material: 'Silicon Avalanche Diodes',
        description: 'Converts exciter AC into DC current for brushless rotor magnetization.',
        normalOperatingRange: 'Balanced forward drop ~0.6 V'
      },
      {
        componentKey: 'VoltageRegulator',
        name: 'Automatic Voltage Regulator (AVR) Module',
        partNumber: 'ALT-AVR-SX460',
        material: 'Epoxy-Potted PCB Enclosure',
        description: 'Modulates field excitation to hold constant output voltage across load shifts.',
        normalOperatingRange: 'Output 415V ±1%'
      },
      {
        componentKey: 'AltBearings',
        name: 'High-Speed Drive-End / NDE Bearings',
        partNumber: 'ALT-BRG-6314',
        material: 'Chrome Steel GCr15',
        description: 'Carries rotor mass and radial fan load at continuous 1500 RPM.',
        normalOperatingRange: 'Vibration < 3.5 mm/s RMS'
      },
      {
        componentKey: 'CoolingPulley',
        name: 'Internal Cooling Fan & Drive Pulley',
        partNumber: 'ALT-FAN-224',
        material: 'Cast Aluminum / Steel Hub',
        description: 'Draws ambient cooling air across stator coils and rectifier diodes.',
        normalOperatingRange: 'Unobstructed intake louver'
      }
    ],
    assets: {
      modelUrl: '/assets/models/synchronous_alternator.glb',
      arMarkerUrl: '/assets/markers/machine_009_marker.png',
      unityPrefabKey: 'SynchronousAlternator'
    },
    qrIdentifier: 'MACHINE-009',
    sensorConfig: {
      mode: 'SIMULATED',
      pollingIntervalMs: 3000,
      thresholds: {
        temperatureMaxC: 85,
        rpmMin: 1470,
        rpmMax: 1530,
        vibrationMaxMmS: 3.8,
        torqueMaxNm: 180
      }
    }
  },
  {
    machineId: 'MACHINE-010',
    name: 'Journal-Bearing Turbocharger (Ø60 mm)',
    category: 'Turbomachinery & Engines',
    modelNumber: 'GRT-GT35-60MM',
    manufacturer: 'Garrett Motion Industrial',
    location: 'Powerhouse K - DG Exhaust Bank 10',
    industrySector: 'Marine, Power Gen & Heavy Fleet',
    useCases: ['Diesel generator charge-air boost', 'Marine auxiliary engine propulsion', 'Mining haul-truck engines'],
    status: 'OPERATIONAL',
    specifications: {
      ratedPowerKw: 95,
      voltageV: 0,
      frequencyHz: 0,
      ratedRpm: 1500,
      insulationClass: 'Inconel 713C',
      ipRating: 'High-Temp'
    },
    components: [
      {
        componentKey: 'CompressorHousing',
        name: 'Cast Aluminum Compressor Volute',
        partNumber: 'TRB-CMP-A356',
        material: 'A356-T6 Cast Aluminum',
        description: 'Collects compressed intake air and delivers boost pressure to the intercooler.',
        normalOperatingRange: 'Boost: 1.4–2.2 bar abs'
      },
      {
        componentKey: 'CompressorWheel',
        name: 'Ø60 mm Billet Compressor Wheel',
        partNumber: 'TRB-WHL-60AL',
        material: 'Forged 2618 Aluminum Alloy',
        description: 'Spins at ultra-high speed to draw and compress ambient intake air.',
        normalOperatingRange: 'Zero blade-tip scuffing'
      },
      {
        componentKey: 'TurbineHousing',
        name: 'High-Temp Exhaust Turbine Volute',
        partNumber: 'TRB-TRB-NIRE',
        material: 'Ni-Resist Ductile Iron',
        description: 'Channels hot exhaust gas onto the turbine wheel to recover waste energy.',
        normalOperatingRange: 'Exhaust Inlet < 780 °C'
      },
      {
        componentKey: 'TurbineWheel',
        name: 'Exhaust Turbine Wheel & Shaft',
        partNumber: 'TRB-SFT-INC713',
        material: 'Inconel 713C / 42CrMo4 Shaft',
        description: 'Drives the compressor wheel coaxially from exhaust expansion energy.',
        normalOperatingRange: 'Radial Play < 0.08 mm'
      },
      {
        componentKey: 'CenterHousing',
        name: 'CHRA Bearing Housing & Oil Galleries',
        partNumber: 'TRB-CHRA-JB',
        material: 'EN-GJL-250 Cast Iron',
        description: 'Houses floating journal bearings, thrust collar, and oil feed/drain passages.',
        normalOperatingRange: 'Oil Feed: 2.5–4.5 bar'
      },
      {
        componentKey: 'JournalBearings',
        name: 'Floating Bronze Journal & Thrust Bearings',
        partNumber: 'TRB-BRG-BZJB',
        material: 'Leaded Phosphor Bronze',
        description: 'Hydrodynamic oil film supports shaft stability and axial boost thrust.',
        normalOperatingRange: 'Axial Play < 0.05 mm'
      },
      {
        componentKey: 'WastegateActuator',
        name: 'Internal Wastegate Flap & Actuator',
        partNumber: 'TRB-WG-22PSI',
        material: 'Stainless Steel / Diaphragm Can',
        description: 'Bypasses excess exhaust gas to cap peak boost pressure safely.',
        normalOperatingRange: 'Smooth rod travel; no sticking'
      }
    ],
    assets: {
      modelUrl: '/assets/models/turbocharger.glb',
      arMarkerUrl: '/assets/markers/machine_010_marker.png',
      unityPrefabKey: 'Turbocharger'
    },
    qrIdentifier: 'MACHINE-010',
    sensorConfig: {
      mode: 'SIMULATED',
      pollingIntervalMs: 3000,
      thresholds: {
        temperatureMaxC: 92,
        rpmMin: 1200,
        rpmMax: 1650,
        vibrationMaxMmS: 3.5,
        torqueMaxNm: 110
      }
    }
  }
];

function makeStandardProcedure({ procedureCode, machineId, faultType, title, estimatedMinutes, requiredTools, steps }) {
  return { procedureCode, machineId, faultType, title, estimatedMinutes, requiredTools, steps };
}

export const EXPANDED_PROCEDURES = [
  makeStandardProcedure({
    procedureCode: 'PROC-PHE-FOULING-01',
    machineId: 'MACHINE-005',
    faultType: 'OVERHEATING',
    title: 'Plate Heat Exchanger Depressurization, CIP & Gasket Service',
    estimatedMinutes: 55,
    requiredTools: ['LOTO Tag Kit', 'Vernier Caliper / Tape', 'Soft Nylon Brush', 'Wrench Set (M24)', 'EPDM Gasket Kit'],
    steps: [
      {
        stepNumber: 1,
        title: 'Isolate Hot/Cold Loops & Depressurize to 0.0 bar',
        instructions: 'Close all 4 DN100 hot/cold inlet and outlet valves, apply LOTO tags, and drain both loops below 40 °C.',
        detailedSteps: [
          'Shut off circulation pumps and lock out electrical feeders.',
          'Close inlet valves first, then outlet valves on both process sides.',
          'Open drain vents into containment and confirm 0.0 bar and < 40 °C.'
        ],
        dos: ['Verify zero residual pressure on both hot and cold sides before touching tie bolts.'],
        donts: ['Never loosen tie bolts while fluid temperature exceeds 45 °C or pressure > 0.0 bar.'],
        requiredPpe: ['Chemical Splash Goggles', 'Heat-Resistant Gloves', 'Safety Shoes'],
        expectedMeasurement: '0.0 bar & < 40 °C on both loops',
        safetyPrecautions: 'MANDATORY DEPRESSURIZATION GATE: Confirm both hot and cold circuits are drained and cool.',
        isSafetyCritical: true,
        associatedComponentKey: 'PortConnections',
        animationTrigger: 'OPEN_TERMINAL_BOX'
      },
      {
        stepNumber: 2,
        title: 'Measure Pack Dimension A & Inspect Tie Bolts',
        instructions: 'Measure exact compressed pack length A at 4 corners before loosening TieBolts.',
        detailedSteps: ['Record pack dimension A with a caliper/tape at all four corners.', 'Clean and lubricate M24 TieBolts threads.'],
        dos: ['Record dimension A permanently — you must retighten to the exact same value.'],
        donts: ['Never over-compress plates beyond minimum A spec (crushes gaskets).'],
        requiredPpe: ['Safety Glasses', 'Mechanic Gloves'],
        expectedMeasurement: 'Dimension A: 142–146 mm',
        safetyPrecautions: 'Loosen bolts diagonally in small increments to keep PressurePlate parallel.',
        isSafetyCritical: false,
        associatedComponentKey: 'TieBolts',
        animationTrigger: 'HIGHLIGHT_COOLING_FAN'
      },
      {
        stepNumber: 3,
        title: 'Open Pack & Inspect Corrugated Plates for Fouling',
        instructions: 'Slide PressurePlate back along CarryingBar and inspect plates for scale, biofilm, or pinholes.',
        detailedSteps: ['Roll back follower plate slowly.', 'Check chevron channels for calcium scale or product buildup.'],
        dos: ['Use only nylon brushes and approved CIP descaler on 316L plates.'],
        donts: ['Never scrape stainless plates with wire brushes or steel wool.'],
        requiredPpe: ['Chemical Goggles', 'Nitrile Gloves'],
        expectedMeasurement: 'Clear shiny chevron flow channels',
        safetyPrecautions: 'Keep fingers clear between hanging plates.',
        isSafetyCritical: false,
        associatedComponentKey: 'PlatePack',
        animationTrigger: 'EXPLODE_INTERNAL_CORE'
      },
      {
        stepNumber: 4,
        title: 'Replace Leaking EPDM Gaskets & Re-Torque Pack',
        instructions: 'Seat fresh clip-on EPDM gaskets, close PressurePlate, retighten TieBolts evenly to dimension A, and leak-test.',
        detailedSteps: ['Clean gasket grooves dry.', 'Snap new EPDM gaskets cleanly without twist.', 'Tighten TieBolts diagonally to recorded dimension A ±1 mm.'],
        dos: ['Hydro-test slowly to operating pressure and verify zero external weep.'],
        donts: ['Never energize hot loop before confirming cold-side hydrostatic integrity.'],
        requiredPpe: ['Chemical Splash Goggles', 'Nitrile Gloves'],
        expectedMeasurement: 'Dimension A ±1 mm | Zero leak @ 10 bar',
        safetyPrecautions: 'MANDATORY TEST GATE: Stand clear of plate edges during initial pressure rise.',
        isSafetyCritical: true,
        associatedComponentKey: 'PlateGaskets',
        animationTrigger: 'RUN_NOMINAL_TEST'
      }
    ]
  }),
  makeStandardProcedure({
    procedureCode: 'PROC-HYD-SEAL-01',
    machineId: 'MACHINE-006',
    faultType: 'LEAKAGE',
    title: 'Hydraulic Cylinder Depressurization, Seal & Drift Service',
    estimatedMinutes: 50,
    requiredTools: ['LOTO Kit', 'Calibrated Pressure Gauge', 'Seal Pick & Installer', 'Torque Wrench', 'Lint-Free Wipes'],
    steps: [
      {
        stepNumber: 1,
        title: 'LOTO, Lower Load & Bleed Hydraulic Pressure to 0 bar',
        instructions: 'Rest mechanical press/load on safety blocks, lock out pump motor, and bleed accumulator/line pressure to 0 bar.',
        detailedSteps: ['Block suspended loads mechanically.', 'Cycle 4/3 DirectionalValve neutrally after LOTO to vent trapped oil.', 'Confirm gauge reads 0.0 bar.'],
        dos: ['Always pin or block gravity loads before disconnecting any HydraulicHoses.'],
        donts: ['Never search for pinhole hydraulic leaks with bare hands (injection injury hazard!).'],
        requiredPpe: ['Safety Goggles', 'Oil-Resistant Gloves', 'Safety Shoes'],
        expectedMeasurement: '0.0 bar & load mechanically blocked',
        safetyPrecautions: 'MANDATORY ZERO-ENERGY GATE: High-pressure oil injection is a medical emergency.',
        isSafetyCritical: true,
        associatedComponentKey: 'DirectionalValve',
        animationTrigger: 'OPEN_TERMINAL_BOX'
      },
      {
        stepNumber: 2,
        title: 'Inspect Hard-Chrome Piston Rod & Wiper Seal',
        instructions: 'Check PistonRod for nicks, scoring, or rust spots that shred polyurethane RodSeals.',
        detailedSteps: ['Wipe rod dry and inspect under bright light.', 'Check RodSeals lip for extrusion or hardening.'],
        dos: ['Polish minor surface burrs only with fine crocus cloth along the rod.'],
        donts: ['Never install new seals over a deeply scratched chrome rod.'],
        requiredPpe: ['Safety Glasses', 'Nitrile Gloves'],
        expectedMeasurement: 'Smooth chrome surface | Zero weeping',
        safetyPrecautions: 'Place drip tray under cylinder gland before opening.',
        isSafetyCritical: false,
        associatedComponentKey: 'PistonRod',
        animationTrigger: 'EXPLODE_INTERNAL_CORE'
      },
      {
        stepNumber: 3,
        title: 'Replace Piston / Rod Seal Kit & Bleed Trapped Air',
        instructions: 'Install lubricated seal kit, refill ISO VG 46 oil, and cycle full stroke slowly to purge air.',
        detailedSteps: ['Coat new PTFE/PU seals in clean ISO VG 46 oil.', 'Reassemble cylinder cap and torque evenly.', 'Cycle 5 slow strokes to bleed air from CylinderBarrel.'],
        dos: ['Check oil sight glass for foaming or milky water contamination.'],
        donts: ['Never start at full pressure with air trapped inside hoses.'],
        requiredPpe: ['Safety Goggles', 'Nitrile Gloves'],
        expectedMeasurement: 'Zero rod drip | Zero creep under hold test',
        safetyPrecautions: 'MANDATORY TEST GATE: Stand clear of moving piston stroke during pressure test.',
        isSafetyCritical: true,
        associatedComponentKey: 'RodSeals',
        animationTrigger: 'RUN_NOMINAL_TEST'
      }
    ]
  }),
  makeStandardProcedure({
    procedureCode: 'PROC-PLG-OVERHAUL-01',
    machineId: 'MACHINE-007',
    faultType: 'EXCESSIVE_VIBRATION',
    title: 'Planetary Gearbox Gear-Mesh, Carrier & Oil Inspection',
    estimatedMinutes: 60,
    requiredTools: ['LOTO Kit', 'Borescope Camera', 'Dial Indicator', 'Oil Sample Bottle', 'Torque Wrench'],
    steps: [
      {
        stepNumber: 1,
        title: 'Drive LOTO & Lock High-Torque Load',
        instructions: 'Isolate 45 kW feeder at MCC, apply LOTO padlock, and pin the mixer/drum against rotation.',
        detailedSteps: ['Stop drive completely and verify zero motion.', 'Lock MCC breaker and verify 0.0 V AC.', 'Engage mechanical load lock.'],
        dos: ['Verify zero stored torque before opening HousingCover.'],
        donts: ['Never reach into open planetary gears without positive mechanical locking.'],
        requiredPpe: ['Arc-Flash Gloves', 'Safety Glasses', 'Safety Shoes'],
        expectedMeasurement: '0.0 V AC & mechanical lock engaged',
        safetyPrecautions: 'MANDATORY LOTO GATE: High-inertia loads can back-drive the output flange.',
        isSafetyCritical: true,
        associatedComponentKey: 'HousingCover',
        animationTrigger: 'OPEN_TERMINAL_BOX'
      },
      {
        stepNumber: 2,
        title: 'Oil Sample, Magnetic Plug & Sun/Planet Tooth Check',
        instructions: 'Inspect PAO ISO VG 320 oil sample and check SunGear, PlanetGears, and RingGear teeth for pitting.',
        detailedSteps: ['Check magnetic drain plug for steel chips.', 'Inspect all 3 matched planet gears equally for uneven contact.'],
        dos: ['Replace planet gears as a matched set if one gear shows spalling.'],
        donts: ['Never mix mineral oil with synthetic PAO 320 gear oil.'],
        requiredPpe: ['Safety Goggles', 'Nitrile Gloves'],
        expectedMeasurement: 'Backlash 0.10–0.16 mm | Zero spalling',
        safetyPrecautions: 'Allow oil to cool below 50 °C before draining.',
        isSafetyCritical: false,
        associatedComponentKey: 'PlanetGears',
        animationTrigger: 'EXPLODE_INTERNAL_CORE'
      },
      {
        stepNumber: 3,
        title: 'Seal Verification, Oil Refill & Load Run Check',
        instructions: 'Refill synthetic PAO 320 to sight-glass center, verify cassette OilSeals, and monitor vibration < 3.5 mm/s.',
        detailedSteps: ['Check cassette seal tracks for oil weeping.', 'Remove LOTO and run 5-minute monitored test.'],
        dos: ['Record sump temperature, vibration, and oil sample date.'],
        donts: ['Never overfill planetary drum (causes overheating and seal blowout).'],
        requiredPpe: ['Safety Glasses', 'Hearing Protection'],
        expectedMeasurement: 'Temp < 78 °C | Vib < 3.5 mm/s',
        safetyPrecautions: 'MANDATORY TEST GATE: Stand clear of output coupling during initial start-up.',
        isSafetyCritical: true,
        associatedComponentKey: 'SunGear',
        animationTrigger: 'RUN_NOMINAL_TEST'
      }
    ]
  }),
  makeStandardProcedure({
    procedureCode: 'PROC-VLV-PACKING-01',
    machineId: 'MACHINE-008',
    faultType: 'LEAKAGE',
    title: 'OS&Y Gate Valve Stem Packing & Seat Isolation Service',
    estimatedMinutes: 35,
    requiredTools: ['LOTO Valve Tag', 'Torque Wrench', 'Packing Extractor & Rings', 'EP Grease', 'Leak Spray'],
    steps: [
      {
        stepNumber: 1,
        title: 'Isolate Header Pressure & Confirm Safe Backseat / Drain',
        instructions: 'Close upstream/downstream block valves, tag out line, and confirm 0.0 bar before removing GlandFollower nuts.',
        detailedSteps: ['Confirm pipeline fluid & temperature status.', 'Verify line depressurization via upstream drain/bleed.'],
        dos: ['Apply personal Lockout tag on the valve handwheel and adjacent block valves.'],
        donts: ['Never pull stem packing completely on a live pressurized line without OEM live-loading approval.'],
        requiredPpe: ['Chemical Splash Goggles', 'Heavy Gloves', 'Safety Shoes'],
        expectedMeasurement: '0.0 bar isolated line pressure',
        safetyPrecautions: 'MANDATORY ISOLATION GATE: Confirm zero pipeline pressure before unbolting gland.',
        isSafetyCritical: true,
        associatedComponentKey: 'ValveBody',
        animationTrigger: 'OPEN_TERMINAL_BOX'
      },
      {
        stepNumber: 2,
        title: 'Repack Graphite Stem Rings & Grease ACME Threads',
        instructions: 'Stagger new graphite ring cuts by 120°, tighten GlandFollower evenly, and grease rising ValveStem threads.',
        detailedSteps: ['Extract hardened packing carefully without scratching stem.', 'Install new rings with staggered joints 120° apart.'],
        dos: ['Keep ValveStem rising threads clean and lightly coated with EP grease.'],
        donts: ['Never use a cheater pipe on the Handwheel (bends stem or cracks yoke).'],
        requiredPpe: ['Safety Glasses', 'Nitrile Gloves'],
        expectedMeasurement: 'Smooth handwheel travel ≤ 85 Nm',
        safetyPrecautions: 'Tighten gland eye bolts evenly so follower does not bind stem.',
        isSafetyCritical: false,
        associatedComponentKey: 'StemPacking',
        animationTrigger: 'EXPLODE_INTERNAL_CORE'
      },
      {
        stepNumber: 3,
        title: 'Leak-Test Bonnet & Stuffing Box After Repressurizing',
        instructions: 'Slowly crack upstream isolation valve, leak-check StemPacking & BonnetGasket, and record valve stroke.',
        detailedSteps: ['Pressurize slowly while inspecting gland and bonnet seam.', 'Cycle full open/close once to verify zero passing.'],
        dos: ['Document torque and zero fugitive emission result.'],
        donts: ['Never leave valve half-cracked as a throttle (gate valves are open/shut only!).'],
        requiredPpe: ['Safety Goggles', 'Safety Shoes'],
        expectedMeasurement: 'Zero stem/bonnet leak | Smooth full stroke',
        safetyPrecautions: 'MANDATORY TEST GATE: Stand to the side of the bonnet seam during pressurization.',
        isSafetyCritical: true,
        associatedComponentKey: 'WedgeGate',
        animationTrigger: 'RUN_NOMINAL_TEST'
      }
    ]
  }),
  makeStandardProcedure({
    procedureCode: 'PROC-ALT-AVR-01',
    machineId: 'MACHINE-009',
    faultType: 'ELECTRICAL_FAULT',
    title: 'Alternator AVR Voltage Regulation, Diode & Insulation Check',
    estimatedMinutes: 45,
    requiredTools: ['LOTO Kit', 'True-RMS Multimeter', '500V Megger', 'IR Thermometer', 'Insulated Screwdriver'],
    steps: [
      {
        stepNumber: 1,
        title: 'Isolate Auto-Start Controller & Lock DG Prime Mover',
        instructions: 'Switch DG control panel to OFF/LOCKED, disconnect starting battery negative lead, and apply LOTO.',
        detailedSteps: ['Verify auto-transfer switch (ATS) cannot trigger remote start.', 'Verify 0.0 V AC across output lugs.'],
        dos: ['Disconnect battery negative cable so the engine cannot crank unexpectedly.'],
        donts: ['Never Megger-test stator windings with the AVR module still plugged in (destroys AVR!).'],
        requiredPpe: ['Arc-Flash Face Shield', 'Class 0 Insulated Gloves', 'FR Clothing'],
        expectedMeasurement: '0.0 V AC & ATS locked out',
        safetyPrecautions: 'MANDATORY LOTO GATE: Standby DG sets auto-start silently on mains loss!',
        isSafetyCritical: true,
        associatedComponentKey: 'AlternatorHousing',
        animationTrigger: 'OPEN_TERMINAL_BOX'
      },
      {
        stepNumber: 2,
        title: 'Test Rotating Rectifier Diodes & AVR Connections',
        instructions: 'Verify forward/reverse bias of all 6 diodes in RectifierBridge and check AVR sensing wire integrity.',
        detailedSteps: ['Disconnect AVR plug prior to winding insulation tests.', 'Check each rectifier diode for open or shorted condition.'],
        dos: ['Test both positive and negative diode plates symmetrically.'],
        donts: ['Never swap AVR sensing leads onto wrong phase taps.'],
        requiredPpe: ['Safety Glasses', 'Insulated Gloves'],
        expectedMeasurement: 'Diodes ~0.6 V forward / OL reverse',
        safetyPrecautions: 'Verify capacitors discharged before touching terminals.',
        isSafetyCritical: false,
        associatedComponentKey: 'RectifierBridge',
        animationTrigger: 'EXPLODE_INTERNAL_CORE'
      },
      {
        stepNumber: 3,
        title: 'No-Load Voltage Build-Up & Frequency Verification',
        instructions: 'Reconnect AVR, remove LOTO, run DG at 1500 RPM, and confirm steady 415V AC / 50 Hz ±1%.',
        detailedSteps: ['Observe voltage build-up ramp on panel meter.', 'Confirm steady 415V AC line-to-line at 50 Hz.'],
        dos: ['Log voltage stability and bearing vibration (< 3.5 mm/s).'],
        donts: ['Never connect building load if voltage exceeds 435V or fluctuates wildly.'],
        requiredPpe: ['Hearing Protection', 'Safety Glasses'],
        expectedMeasurement: '415V ±1.5% | 50.0 Hz | Vib < 3.5 mm/s',
        safetyPrecautions: 'MANDATORY TEST GATE: Stand clear of rotating fan/pulley shroud during start-up.',
        isSafetyCritical: true,
        associatedComponentKey: 'VoltageRegulator',
        animationTrigger: 'RUN_NOMINAL_TEST'
      }
    ]
  }),
  makeStandardProcedure({
    procedureCode: 'PROC-TRB-INSPECT-01',
    machineId: 'MACHINE-010',
    faultType: 'EXCESSIVE_VIBRATION',
    title: 'Turbocharger Radial/Axial Play, Oil Line & Wastegate Check',
    estimatedMinutes: 40,
    requiredTools: ['LOTO Kit', 'Dial Indicator', 'IR Thermometer', 'Flashlight', 'Vacuum/Pressure Hand Pump'],
    steps: [
      {
        stepNumber: 1,
        title: 'Engine LOTO & Cool-Down Below 50 °C',
        instructions: 'Stop diesel engine after 3-minute idle cool-down, apply LOTO, and wait until TurbineHousing drops below 50 °C.',
        detailedSteps: ['Confirm exhaust turbine side is safe to touch.', 'Isolate engine starting system and air intake.'],
        dos: ['Always allow idle cool-down so oil inside CHRA does not coke on shut-off.'],
        donts: ['Never open exhaust clamps on a glowing/hot turbine housing.'],
        requiredPpe: ['Heat-Resistant Gloves', 'Safety Glasses', 'Safety Shoes'],
        expectedMeasurement: 'Housing temp < 50 °C & engine locked out',
        safetyPrecautions: 'MANDATORY THERMAL GATE: Exhaust side reaches 750 °C+ during full load.',
        isSafetyCritical: true,
        associatedComponentKey: 'TurbineHousing',
        animationTrigger: 'OPEN_TERMINAL_BOX'
      },
      {
        stepNumber: 2,
        title: 'Inspect Compressor Wheel, Radial & Axial Shaft Play',
        instructions: 'Remove intake duct, check CompressorWheel blades for foreign-object damage, and verify bearing play.',
        detailedSteps: ['Measure radial and axial shaft play.', 'Check CompressorHousing wall for blade contact rub marks.'],
        dos: ['Verify zero loose debris or rags in intake pipe before closing.'],
        donts: ['Never push the wheel sideways while spinning it by hand to check clearances.'],
        requiredPpe: ['Safety Glasses', 'Nitrile Gloves'],
        expectedMeasurement: 'Axial < 0.05 mm | Radial < 0.08 mm',
        safetyPrecautions: 'Keep fingers away from sharp billet compressor blade leading edges.',
        isSafetyCritical: false,
        associatedComponentKey: 'CompressorWheel',
        animationTrigger: 'EXPLODE_INTERNAL_CORE'
      },
      {
        stepNumber: 3,
        title: 'Verify Oil Drain, Wastegate Stroke & Boost Build',
        instructions: 'Test WastegateActuator travel with hand pump, confirm unobstructed oil drain, and monitor boost under test run.',
        detailedSteps: ['Check oil drain pipe for carbon coking.', 'Apply pressure to actuator can and confirm smooth flap travel.'],
        dos: ['Prime CHRA oil gallery before initial start after any turbo replacement.'],
        donts: ['Never start a dry turbocharger immediately at high RPM.'],
        requiredPpe: ['Hearing Protection', 'Safety Glasses'],
        expectedMeasurement: 'Smooth wastegate | Boost 1.4–2.2 bar abs',
        safetyPrecautions: 'MANDATORY TEST GATE: Stand clear of turbo intake/exhaust during start-up.',
        isSafetyCritical: true,
        associatedComponentKey: 'WastegateActuator',
        animationTrigger: 'RUN_NOMINAL_TEST'
      }
    ]
  })
];

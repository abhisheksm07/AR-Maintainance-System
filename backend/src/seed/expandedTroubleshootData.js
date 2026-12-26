/**
 * 30 real-world troubleshooting guides for MACHINE-005..010 (5 per machine).
 * Combined with the 20 guides for MACHINE-001..004 -> 50 total guides.
 */
export const EXPANDED_TROUBLESHOOT_GUIDES = [
  // ===================== MACHINE-005: Plate Heat Exchanger =====================
  {
    guideCode: 'GUIDE-PHE-FOULING',
    machineId: 'MACHINE-005',
    category: 'Thermal & Heat Transfer',
    faultType: 'OVERHEATING',
    severity: 'CRITICAL',
    title: 'Plate Pack Scaling, Fouling & Reduced Cooling',
    summary: 'Outlet temperature rises above target while pressure drop climbs across clogged chevron channels.',
    symptoms: [
      'Hot-side outlet stays above target temperature',
      'Pressure drop (ΔP) across exchanger rises past 0.8 bar',
      'Approach temperature widens from 4 °C to > 10 °C'
    ],
    likelyCauses: [
      'Mineral calcium scaling or biofilm coating 316L plate channels',
      'Process debris caught at inlet port distributor zone',
      'Reduced cold-side cooling water flow'
    ],
    quickChecks: [
      'Compare inlet/outlet temperatures on both hot and cold gauges',
      'Check Y-strainer ahead of exchanger inlet',
      'Verify cold-side circulation pump is running at nominal flow'
    ],
    immediateFixes: [
      'Isolate both hot/cold valves, apply LOTO, and depressurize to 0.0 bar',
      'Run Clean-In-Place (CIP) descaler loop before full pack teardown',
      'If ΔP stays high, open pack and brush plates gently with nylon bristles',
      'Flush clean and hydro-test before restarting hot side'
    ],
    affectedComponentKey: 'PlatePack',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Chemical Splash Goggles', 'Nitrile Gloves', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'IR Thermometer', 'CIP Pump / Nylon Brush', 'Tape Measure'],
    safetyWarning: 'Confirm 0.0 bar and < 40 °C on BOTH loops before loosening tie bolts.',
    estimatedMinutes: 45,
    whenToEscalate: 'If plates show chloride pitting or pinholes, isolate immediately to prevent cross-contamination.',
    recommendedProcedureCode: 'PROC-PHE-FOULING-01'
  },
  {
    guideCode: 'GUIDE-PHE-GASKET-LEAK',
    machineId: 'MACHINE-005',
    category: 'Thermal & Heat Transfer',
    faultType: 'LEAKAGE',
    severity: 'WARNING',
    title: 'External Drip or Inter-Channel Gasket Bypass',
    summary: 'Fluid weeps between plate edges or mixes across hot/cold streams due to aged EPDM gaskets.',
    symptoms: [
      'Visible drips along bottom edge of plate pack',
      'Swollen or extruded rubber lip visible between plates',
      'Unexpected conductivity or color shift in cooling loop'
    ],
    likelyCauses: [
      'Over-temperature hardening or chemical attack on EPDM elastomer',
      'Uneven pack compression (dimension A out of tolerance)',
      'Freeze damage or hydraulic pressure spike'
    ],
    quickChecks: [
      'Measure pack dimension A at all 4 corners (spec 142–146 mm)',
      'Mark exact weeping plate gap number with chalk before shutdown',
      'Sample cooling loop for trace hot-side fluid (cross-leak check)'
    ],
    immediateFixes: [
      'Isolate and cool exchanger below 40 °C under LOTO',
      'Open plate pack and remove cracked/swollen clip-on EPDM gaskets',
      'Clean grooves completely dry and install fresh EPDM gaskets',
      'Tighten TieBolts diagonally to recorded dimension A ±1 mm'
    ],
    affectedComponentKey: 'PlateGaskets',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Chemical Splash Goggles', 'Nitrile Gloves', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'Caliper / Tape', '24mm Wrench Set', 'EPDM Gasket Kit'],
    safetyWarning: 'Never tighten leaking tie bolts on a live pressurized hot heat exchanger.',
    estimatedMinutes: 50,
    whenToEscalate: 'If repeated leaks occur at the same port, inspect plate gasket groove for warping.',
    recommendedProcedureCode: 'PROC-PHE-FOULING-01'
  },
  {
    guideCode: 'GUIDE-PHE-UNEVEN-PACK',
    machineId: 'MACHINE-005',
    category: 'Thermal & Heat Transfer',
    faultType: 'MECHANICAL_OVERLOAD',
    severity: 'WARNING',
    title: 'Uneven Tie-Bolt Tension & Cocked Pressure Plate',
    summary: 'Follower plate sits skewed along carrying bar, risking crushed gaskets and plate buckling.',
    symptoms: [
      'Left vs. right dimension A differs by more than 2 mm',
      'Difficulty sliding follower plate during maintenance',
      'Seepage clustered on one side of the frame'
    ],
    likelyCauses: [
      'Asymmetric retightening sequence during prior gasket change',
      'Corroded or dry tie-bolt threads binding torque readings',
      'Debris lodged on lower guide roller'
    ],
    quickChecks: [
      'Measure dimension A top-left, top-right, bottom-left, bottom-right',
      'Inspect TieBolts threads for galling or dry rust',
      'Check CarryingBar and lower guide rail alignment'
    ],
    immediateFixes: [
      'Depressurize both circuits to 0.0 bar under LOTO',
      'Back off bolts evenly in small cross-pattern turns',
      'Clean and lightly grease tie-bolt threads and thrust washers',
      'Retighten symmetrically until all 4 corners match within ±1 mm'
    ],
    affectedComponentKey: 'TieBolts',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Safety Glasses', 'Mechanic Gloves', 'Safety Shoes'],
    requiredTools: ['Tape Measure / Caliper', 'LOTO Kit', 'Anti-Seize', 'Torque Wrench'],
    safetyWarning: 'Do not over-tighten below minimum dimension A — permanently crushes stainless plates.',
    estimatedMinutes: 30,
    whenToEscalate: 'Replace any galled or stretched M24 tie bolt immediately.',
    recommendedProcedureCode: 'PROC-PHE-FOULING-01'
  },
  {
    guideCode: 'GUIDE-PHE-PORT-VIB',
    machineId: 'MACHINE-005',
    category: 'Thermal & Heat Transfer',
    faultType: 'EXCESSIVE_VIBRATION',
    severity: 'ADVISORY',
    title: 'Pipe Strain & Port Flange Water Hammer',
    summary: 'Chatter or vibration transmitted through DN100 nozzle flanges from pump surges or air pockets.',
    symptoms: [
      'Rattling at port flanges during pump start/stop',
      'Flange gasket weep at DN100 inlet connection',
      'Audible hammering inside frame plate'
    ],
    likelyCauses: [
      'Trapped air pockets inside vertical exchanger channels',
      'Rigid unsupported piping pulling port nozzles off-axis',
      'Abrupt solenoid valve closure creating pressure spikes'
    ],
    quickChecks: [
      'Open top air bleed vents slowly to check for entrapped air',
      'Inspect pipe hangers near PortConnections for movement',
      'Check pressure gauge for fast surging needles'
    ],
    immediateFixes: [
      'Vent air completely from both circuits during slow fill',
      'Install or tighten spring pipe supports to relieve nozzle strain',
      'Inspect port flange liner for cracks or displaced gasket',
      'Stage valve opening slowly on pump start-up'
    ],
    affectedComponentKey: 'PortConnections',
    openInXray: false,
    openExploded: false,
    requiredPpe: ['Safety Goggles', 'Hearing Protection', 'Safety Shoes'],
    requiredTools: ['Wrench Set', 'Pressure Gauge', 'LOTO Kit'],
    safetyWarning: 'Verify zero fluid splash hazard when bleeding trapped air from top vents.',
    estimatedMinutes: 20,
    whenToEscalate: 'If nozzle liner cracks, schedule frame port repair before corrosion spreads to carbon steel.',
    recommendedProcedureCode: 'PROC-PHE-FOULING-01'
  },
  {
    guideCode: 'GUIDE-PHE-CARRY-BAR',
    machineId: 'MACHINE-005',
    category: 'Thermal & Heat Transfer',
    faultType: 'LOW_PERFORMANCE',
    severity: 'ADVISORY',
    title: 'Plate Misalignment & Sticking Carrying Bar',
    summary: 'Plates jam or hang crooked during service, making uniform recompression impossible.',
    symptoms: [
      'Top plate hooks bind on CarryingBar',
      'Uneven edge gaps visible along side of pack',
      'Pressure plate roller scrapes during opening'
    ],
    likelyCauses: [
      'Dried product crust or corrosion buildup on CarryingBar',
      'Damaged plate hanger notch',
      'Bent guide roller shaft'
    ],
    quickChecks: [
      'Inspect CarryingBar underside and top track visually',
      'Check that every plate hangs sequentially (A/B chevron pattern)'
    ],
    immediateFixes: [
      'Depressurize and open pack under LOTO',
      'Degrease and wipe CarryingBar clean with stainless-safe cleaner',
      'Verify honeycomb edge pattern alternates evenly across all 41 plates',
      'Apply light food-safe lubricant to roller guide only'
    ],
    affectedComponentKey: 'CarryingBar',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Safety Glasses', 'Mechanic Gloves', 'Safety Shoes'],
    requiredTools: ['Lint-Free Cloths', 'Soft Scraper', 'LOTO Kit'],
    safetyWarning: 'Support heavy hanging plates securely when adjusting positions along the bar.',
    estimatedMinutes: 25,
    whenToEscalate: 'Replace plates with bent hanger notches to prevent future pack skew.',
    recommendedProcedureCode: 'PROC-PHE-FOULING-01'
  },

  // ===================== MACHINE-006: Hydraulic Cylinder & Power Unit =====================
  {
    guideCode: 'GUIDE-HYD-ROD-LEAK',
    machineId: 'MACHINE-006',
    category: 'Hydraulics & Actuation',
    faultType: 'LEAKAGE',
    severity: 'CRITICAL',
    title: 'Rod Seal Blow-Out & External Oil Leak',
    summary: 'Hydraulic oil pools under the cylinder gland or coats the chrome piston rod during stroke.',
    symptoms: [
      'Glossy wet oil film or drips along hard-chrome PistonRod',
      'Dropping reservoir oil sight glass level',
      'Slippery oil puddle around press base'
    ],
    likelyCauses: [
      'Abrasive dust past worn wiper scoring polyurethane U-cup seal',
      'Scored or pitted chrome surface cutting the RodSeals lip',
      'Over-pressure spike above 160 bar or hot oil (> 68 °C)'
    ],
    quickChecks: [
      'Check oil temperature and pressure relief reading',
      'Do NOT touch pressurized mist — inspect visually with flashlight',
      'Check reservoir level before running'
    ],
    immediateFixes: [
      'Block load mechanically, apply LOTO, and bleed pressure to 0.0 bar',
      'Wipe rod dry and inspect for burrs or rust pitting',
      'Replace full wiper/U-cup/buffer RodSeals kit lubricated with clean ISO VG 46 oil',
      'Clean spill thoroughly and verify zero drip on slow stroke test'
    ],
    affectedComponentKey: 'RodSeals',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Safety Goggles', 'Oil-Resistant Gloves', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'Seal Pick & Installer', 'Torque Wrench', 'Absorbent Pads'],
    safetyWarning: 'INJECTION HAZARD: Never run hands along pressurized hydraulic rods or hoses to locate leaks.',
    estimatedMinutes: 45,
    whenToEscalate: 'Deep scoring on chrome PistonRod requires re-chroming or rod replacement.',
    recommendedProcedureCode: 'PROC-HYD-SEAL-01'
  },
  {
    guideCode: 'GUIDE-HYD-DRIFT',
    machineId: 'MACHINE-006',
    category: 'Hydraulics & Actuation',
    faultType: 'LOW_PERFORMANCE',
    severity: 'WARNING',
    title: 'Internal Piston Bypass & Cylinder Load Drift',
    summary: 'Cylinder slowly creeps under static holding load even with zero external oil leak.',
    symptoms: [
      'Press ram drifts downward with DirectionalValve centered',
      'Cylinder barrel warms locally during static hold',
      'Unable to maintain peak 160 bar clamping force'
    ],
    likelyCauses: [
      'Worn PTFE glide/piston seal rings allowing oil bypass between chambers',
      'Leaking spool inside 4/3 DirectionalValve',
      'Scored inner CylinderBarrel bore'
    ],
    quickChecks: [
      'Scan barrel mid-section with IR camera for hot bypass streak',
      'Check if drift persists with dead-head blocked line test'
    ],
    immediateFixes: [
      'Mechanically block load, apply LOTO, and bleed system to 0.0 bar',
      'Open cap end and inspect PistonAssembly PTFE seals and barrel bore',
      'Replace piston seal kit and confirm smooth bore finish',
      'Bleed air over 5 slow strokes and run 10-minute drift check'
    ],
    affectedComponentKey: 'PistonAssembly',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Safety Goggles', 'Oil-Resistant Gloves', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'IR Thermometer', 'Seal Kit', 'Calibrated Pressure Gauge'],
    safetyWarning: 'Always place certified safety blocks under any suspended hydraulic press ram before testing.',
    estimatedMinutes: 55,
    whenToEscalate: 'Honed bore scoring > 0.1 mm requires cylinder barrel re-honing or replacement.',
    recommendedProcedureCode: 'PROC-HYD-SEAL-01'
  },
  {
    guideCode: 'GUIDE-HYD-OVERHEAT',
    machineId: 'MACHINE-006',
    category: 'Hydraulics & Actuation',
    faultType: 'OVERHEATING',
    severity: 'CRITICAL',
    title: 'Hydraulic Oil Overheating (> 68 °C)',
    summary: 'Excess heat thins ISO VG 46 oil, accelerates seal failure, and increases pump wear.',
    symptoms: [
      'Reservoir or CylinderBarrel temp exceeds 68 °C',
      'Sluggish actuator response and varnish smell from oil',
      'Elevated whining from GearPump'
    ],
    likelyCauses: [
      'System continuously dumping over the pressure relief valve',
      'Low reservoir oil level reducing cooling dwell time',
      'Clogged return filter or fouled oil cooler fins',
      'Internal pump or piston bypass turning energy into heat'
    ],
    quickChecks: [
      'Check reservoir oil sight glass level and clarity',
      'Scan relief valve block with IR thermometer (very hot = bypassing)',
      'Check return-line filter ΔP indicator'
    ],
    immediateFixes: [
      'Shut down pump, apply LOTO, and cool oil below 50 °C',
      'Clean oil cooler fins and replace clogged return filter element',
      'Top up with clean ISO VG 46 hydraulic oil to nominal mark',
      'Verify relief valve setpoint matches machine design spec (160 bar)'
    ],
    affectedComponentKey: 'GearPump',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Heat-Resistant Gloves', 'Safety Goggles', 'Safety Shoes'],
    requiredTools: ['IR Thermometer', 'LOTO Kit', 'Filter Wrench', 'Sample Jar'],
    safetyWarning: 'Hot hydraulic oil causes severe burns; never open filler caps while warm and pressurized.',
    estimatedMinutes: 30,
    whenToEscalate: 'If oil heats rapidly at idle with clean filter, test GearPump volumetric efficiency.',
    recommendedProcedureCode: 'PROC-HYD-SEAL-01'
  },
  {
    guideCode: 'GUIDE-HYD-AERATION',
    machineId: 'MACHINE-006',
    category: 'Hydraulics & Actuation',
    faultType: 'EXCESSIVE_VIBRATION',
    severity: 'CRITICAL',
    title: 'Oil Aeration, Cavitation & Jerky Stroke',
    summary: 'Air bubbles entrained in oil cause loud GearPump whine, spongy motion, and vibration > 4.0 mm/s.',
    symptoms: [
      'High-pitched rattling whine from GearPump',
      'Cylinder chatters or surges unevenly during extension',
      'Milky, foamy oil visible in reservoir sight glass'
    ],
    likelyCauses: [
      'Air leak on pump suction hose or shaft lip seal',
      'Low oil level exposing suction strainer',
      'Clogged suction strainer starving GearPump'
    ],
    quickChecks: [
      'Inspect reservoir sight glass for foam layer or bubbles',
      'Check suction line clamps and shaft seal for oil wetness',
      'Verify oil level covers return/suction baffles cleanly'
    ],
    immediateFixes: [
      'Stop unit, apply LOTO, and let oil settle to release trapped air',
      'Tighten suction clamps and replace cracked suction hose gaskets',
      'Clean suction strainer and top up clean ISO VG 46 oil',
      'Bleed cylinder at high point over 5 slow full-stroke cycles'
    ],
    affectedComponentKey: 'CylinderBarrel',
    openInXray: true,
    openExploded: false,
    requiredPpe: ['Hearing Protection', 'Safety Goggles', 'Oil-Resistant Gloves'],
    requiredTools: ['LOTO Kit', 'Torque Wrench', 'Clean ISO VG 46 Oil'],
    safetyWarning: 'Do not run a cavitating gear pump under load — ruins gear flanks in minutes.',
    estimatedMinutes: 25,
    whenToEscalate: 'If foam returns immediately after tightening suction side, test pump shaft seal.',
    recommendedProcedureCode: 'PROC-HYD-SEAL-01'
  },
  {
    guideCode: 'GUIDE-HYD-VALVE-STUCK',
    machineId: 'MACHINE-006',
    category: 'Hydraulics & Actuation',
    faultType: 'MECHANICAL_OVERLOAD',
    severity: 'WARNING',
    title: 'Directional Valve Sticking & Pressure Spike',
    summary: '4/3 solenoid valve fails to center smoothly, causing pressure spikes and overload torque > 95 Nm.',
    symptoms: [
      'Cylinder stalls, refuses to retract, or overshoots end position',
      'Pressure gauge slams into relief (> 160 bar) on command',
      '24V DC solenoid coil feels hot to the touch (> 70 °C)'
    ],
    likelyCauses: [
      'Contaminated silt/varnish jamming the precision ground valve spool',
      'Failed 24V DC solenoid coil or loose DIN connector',
      'Blocked pilot drain port'
    ],
    quickChecks: [
      'Confirm 24V DC reaches solenoid LED connector during command',
      'Check oil ISO cleanliness / return filter bypass indicator'
    ],
    immediateFixes: [
      'Block load, apply LOTO, and vent line pressure to 0.0 bar',
      'Measure solenoid coil resistance and tighten DIN connector gasket',
      'Remove DirectionalValve, inspect spool for silting/scratches, and flush clean',
      'Replace inline filter element before restarting'
    ],
    affectedComponentKey: 'DirectionalValve',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Safety Goggles', 'Nitrile Gloves', 'Safety Shoes'],
    requiredTools: ['Digital Multimeter', 'LOTO Kit', 'Clean Lint-Free Wipes', 'Allen Key Set'],
    safetyWarning: 'Never override manual valve pins with live load supported overhead.',
    estimatedMinutes: 35,
    whenToEscalate: 'Replace complete 4/3 valve if spool land shows scoring or sticks after cleaning.',
    recommendedProcedureCode: 'PROC-HYD-SEAL-01'
  },

  // ===================== MACHINE-007: Planetary Gearbox Reducer =====================
  {
    guideCode: 'GUIDE-PLG-OVERHEAT',
    machineId: 'MACHINE-007',
    category: 'Power Transmission & Gearboxes',
    faultType: 'OVERHEATING',
    severity: 'CRITICAL',
    title: 'Planetary Sump Overheating (> 84 °C)',
    summary: 'Compact high-power planetary drum overheats from oil churning, low level, or degraded PAO oil.',
    symptoms: [
      'RingGear housing temperature exceeds 84 °C',
      'Oil foam or darkened smell through sight glass',
      'Weepage pushed past cassette seals'
    ],
    likelyCauses: [
      'Overfilled synthetic PAO 320 oil causing heavy churning loss',
      'Sustained operation above rated 320 Nm continuous torque',
      'Water or dust contamination degrading oil film'
    ],
    quickChecks: [
      'Check oil level centered in sight glass (stopped & level)',
      'Inspect breather/vent plug for blockage',
      'Compare input vs. output shaft load torque'
    ],
    immediateFixes: [
      'Stop drive, apply LOTO, and lock high-inertia drum load',
      'Allow oil to cool below 50 °C before pulling sample/drain plug',
      'Drain degraded oil and refill exact ISO VG 320 synthetic PAO volume',
      'Clean housing exterior to restore passive heat dissipation'
    ],
    affectedComponentKey: 'HousingCover',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Heat-Resistant Gloves', 'Safety Glasses', 'Nitrile Gloves'],
    requiredTools: ['LOTO Kit', 'IR Thermometer', 'Drain Pan', 'Sample Bottle'],
    safetyWarning: 'Wait until drum cools below 50 °C before opening oil fill or drain plugs.',
    estimatedMinutes: 30,
    whenToEscalate: 'If heat persists with clean PAO oil at nominal load, pull cover to check carrier bearings.',
    recommendedProcedureCode: 'PROC-PLG-OVERHAUL-01'
  },
  {
    guideCode: 'GUIDE-PLG-SUN-WEAR',
    machineId: 'MACHINE-007',
    category: 'Power Transmission & Gearboxes',
    faultType: 'EXCESSIVE_VIBRATION',
    severity: 'CRITICAL',
    title: 'Sun & Planet Gear Mesh Wear / Vibration',
    summary: 'RMS vibration exceeds 4.2 mm/s with gear-pass whine and metal shavings on magnetic plug.',
    symptoms: [
      'High-frequency whine synchronized with input sun-gear speed',
      'Vibration above 4.2 mm/s RMS across outer RingGear',
      'Silver steel flakes caught on magnetic drain plug'
    ],
    likelyCauses: [
      'Fatigue pitting on high-cycle SunGear teeth (18T)',
      'Uneven load sharing across the 3 PlanetGears',
      'Lubrication starvation during inclined or low-speed operation'
    ],
    quickChecks: [
      'Inspect magnetic drain plug for jagged steel chips vs. fine gray fuzz',
      'Record vibration spectrum on input side vs. outer ring housing'
    ],
    immediateFixes: [
      'Apply LOTO and mechanically lock output drum/mixer shaft',
      'Remove HousingCover and inspect SunGear, PlanetGears, and RingGear via borescope',
      'Measure backlash (target 0.10–0.16 mm)',
      'Flush oil sump completely before any return to service'
    ],
    affectedComponentKey: 'PlanetGears',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Hearing Protection', 'Safety Goggles', 'Nitrile Gloves'],
    requiredTools: ['Borescope Camera', 'Dial Indicator', 'LOTO Kit', 'Torque Wrench'],
    safetyWarning: 'Never replace only 1 planet gear — mismatched wear destroys the entire planetary stage.',
    estimatedMinutes: 60,
    whenToEscalate: 'Any cracked tooth or flaking spall mandates immediate shutdown and matched gearset overhaul.',
    recommendedProcedureCode: 'PROC-PLG-OVERHAUL-01'
  },
  {
    guideCode: 'GUIDE-PLG-OVERLOAD',
    machineId: 'MACHINE-007',
    category: 'Power Transmission & Gearboxes',
    faultType: 'MECHANICAL_OVERLOAD',
    severity: 'WARNING',
    title: 'Carrier Torque Overload (> 320 Nm)',
    summary: 'Output torque exceeds 320 Nm rated capacity due to jammed mixer blades or sudden shock loading.',
    symptoms: [
      'Torque spikes past 320 Nm during start or batch thickening',
      'Input speed dips below 1350 RPM',
      'Tripped VFD over-torque fault'
    ],
    likelyCauses: [
      'Hardened sediment/material jamming agitator or conveyor drum',
      'Missing soft-start ramp on drive VFD',
      'Seized carrier output bearing'
    ],
    quickChecks: [
      'Check VFD ramp-up time and torque limit settings',
      'Inspect downstream mixer/drum visually for packed material'
    ],
    immediateFixes: [
      'Stop drive, apply LOTO, and clear obstruction from driven equipment',
      'Verify SunGear input coupling turns smoothly when load is relieved',
      'Increase VFD accel ramp slightly to avoid start-up shock loads',
      'Monitor torque (< 320 Nm) over a 5-minute full-batch run'
    ],
    affectedComponentKey: 'PlanetCarrier',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Hard Hat', 'Safety Glasses', 'Heavy Work Gloves'],
    requiredTools: ['LOTO Kit', 'Clamp Ammeter', 'Torque Wrench'],
    safetyWarning: 'Confirm positive mechanical locking before entering mixer or drum zones.',
    estimatedMinutes: 35,
    whenToEscalate: 'If torque stays high unloaded, inspect CarrierBearings for seizure.',
    recommendedProcedureCode: 'PROC-PLG-OVERHAUL-01'
  },
  {
    guideCode: 'GUIDE-PLG-SEAL-LEAK',
    machineId: 'MACHINE-007',
    category: 'Power Transmission & Gearboxes',
    faultType: 'LEAKAGE',
    severity: 'WARNING',
    title: 'Cassette Oil Seal Leak & Dust Ingress',
    summary: 'Synthetic PAO gear oil leaks from input or output cassette seals, risking sump starvation.',
    symptoms: [
      'Wet oil sludge ring around output flange or input shaft',
      'Gradual oil drop in sight glass',
      'Dust packed inside lip seal labyrinth'
    ],
    likelyCauses: [
      'Abrasive dust cutting FKM cassette seal lips',
      'Over-pressurized housing from blocked breather',
      'Excess radial play from worn CarrierBearings'
    ],
    quickChecks: [
      'Verify breather vent is open first',
      'Measure shaft radial lift with dial indicator'
    ],
    immediateFixes: [
      'Apply LOTO and lock output drum',
      'Pull coupling/flange and extract damaged cassette seal cleanly',
      'Check seal track for grooves and seat new FKM cassette seal squarely',
      'Top up synthetic PAO 320 oil to sight-glass center'
    ],
    affectedComponentKey: 'OilSeals',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Safety Glasses', 'Nitrile Gloves', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'Seal Driver', 'Puller', 'EP2 Grease'],
    safetyWarning: 'Do not hammer directly onto cassette seal faces.',
    estimatedMinutes: 45,
    whenToEscalate: 'Deeply grooved output shaft tracks require Speedi-Sleeve repair.',
    recommendedProcedureCode: 'PROC-PLG-OVERHAUL-01'
  },
  {
    guideCode: 'GUIDE-PLG-BEARING',
    machineId: 'MACHINE-007',
    category: 'Power Transmission & Gearboxes',
    faultType: 'BEARING_WEAR',
    severity: 'WARNING',
    title: 'Planet Carrier Bearing Wear & Rumble',
    summary: 'Rolling noise and radial wobble inside carrier bearings shorten gear tooth contact life.',
    symptoms: [
      'Low-frequency rumble varying with output shaft revolution (290 RPM)',
      'Radial shaft play exceeds OEM spec',
      'Fine bronze cage specks in drained oil'
    ],
    likelyCauses: [
      'Moisture contamination rusting bearing races',
      'Excessive belt/chain overhung load on output flange',
      'High-cycle fatigue'
    ],
    quickChecks: [
      'Scan bearing housing zone with IR camera',
      'Test oil sample for water emulsion'
    ],
    immediateFixes: [
      'Lock out drive (LOTO) and verify zero stored torque',
      'Measure radial and axial play at output flange',
      'Drain and inspect oil for cage metal debris',
      'Schedule bearing cartridge replacement if play exceeds spec'
    ],
    affectedComponentKey: 'CarrierBearings',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Hearing Protection', 'Safety Glasses', 'Nitrile Gloves'],
    requiredTools: ['Dial Indicator', 'LOTO Kit', 'Oil Sample Jar'],
    safetyWarning: 'Never reuse a pulled roller bearing race or cage.',
    estimatedMinutes: 50,
    whenToEscalate: 'Escalate for full bench overhaul when axial/radial play allows gear skew.',
    recommendedProcedureCode: 'PROC-PLG-OVERHAUL-01'
  },

  // ===================== MACHINE-008: OS&Y Gate Valve =====================
  {
    guideCode: 'GUIDE-VLV-STEM-LEAK',
    machineId: 'MACHINE-008',
    category: 'Flow Control & Valves',
    faultType: 'LEAKAGE',
    severity: 'CRITICAL',
    title: 'Stuffing Box / Stem Packing Leak',
    summary: 'Fugitive gas or fluid escapes past the rising valve stem packing rings.',
    symptoms: [
      'Drips, steam wisps, or product odor around GlandFollower',
      'Salt/mineral crust forming up the rising ValveStem',
      'Bubbling during soap-solution leak test'
    ],
    likelyCauses: [
      'Dried or compressed flexible graphite packing rings',
      'Uneven GlandFollower tension cocking the packing',
      'Scored ValveStem surface chewing packing lips'
    ],
    quickChecks: [
      'Inspect GlandFollower parallelism with feeler gauge/ruler',
      'Check if stem surface shows pitting or paint overspray'
    ],
    immediateFixes: [
      'Tighten gland eye bolts evenly by 1/4 turn ONLY if approved for leak control',
      'For full repack: isolate line, apply LOTO, confirm 0.0 bar pressure',
      'Extract old rings cleanly and install new graphite rings staggered 120° apart',
      'Grease ACME stem threads and leak-test after slow repressurization'
    ],
    affectedComponentKey: 'StemPacking',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Chemical Splash Goggles', 'Heavy Gloves', 'Safety Shoes'],
    requiredTools: ['LOTO Valve Tag', 'Packing Puller', 'Torque Wrench', 'Leak Spray'],
    safetyWarning: 'Never loosen or pull packing bolts completely while pipeline is pressurized.',
    estimatedMinutes: 35,
    whenToEscalate: 'If stem is heavily scored or bent, replace complete stem/packing assembly.',
    recommendedProcedureCode: 'PROC-VLV-PACKING-01'
  },
  {
    guideCode: 'GUIDE-VLV-PASSING',
    machineId: 'MACHINE-008',
    category: 'Flow Control & Valves',
    faultType: 'LOW_PERFORMANCE',
    severity: 'WARNING',
    title: 'Valve Seat Passing / Incomplete Shutoff',
    summary: 'Downstream pressure creeps upward even when the OS&Y handwheel is fully closed.',
    symptoms: [
      'Downstream pressure gauge rises with stem visually down',
      'Hissing sound through closed ValveBody',
      'Unable to achieve safe zero-energy bleed downstream'
    ],
    likelyCauses: [
      'Scale, rust, or weld slag trapped inside bottom seat pocket',
      'Erosion/wire-drawing on 13Cr wedge seat from throttling',
      'Bent stem stopping wedge slightly high'
    ],
    quickChecks: [
      'Count full turns to confirm wedge actually reaches bottom stop',
      'Check downstream bleed port for continuous flow'
    ],
    immediateFixes: [
      'Cycle valve open slightly and close firmly (NO cheater bar!) to flush loose grit',
      'If still passing, isolate upstream header, LOTO, and bleed to 0.0 bar',
      'Remove bonnet and inspect WedgeGate and body seat rings for scoring',
      'Clean seat pocket and lap minor scratches or replace trim'
    ],
    affectedComponentKey: 'WedgeGate',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Chemical Splash Goggles', 'Safety Shoes', 'Mechanic Gloves'],
    requiredTools: ['LOTO Kit', 'Torque Wrench', 'Lapping Compound', 'Wire Brush'],
    safetyWarning: 'NEVER use a gate valve partially open to throttle flow — destroys seat trim permanently.',
    estimatedMinutes: 45,
    whenToEscalate: 'Deep wire-drawing across Stellite seat requires valve pull-out for machining.',
    recommendedProcedureCode: 'PROC-VLV-PACKING-01'
  },
  {
    guideCode: 'GUIDE-VLV-STIFF-STEM',
    machineId: 'MACHINE-008',
    category: 'Flow Control & Valves',
    faultType: 'MECHANICAL_OVERLOAD',
    severity: 'WARNING',
    title: 'Stiff / Seized Handwheel & High Torque (> 85 Nm)',
    summary: 'Actuation torque climbs past 85 Nm due to dry ACME threads, over-tight packing, or corrosion.',
    symptoms: [
      'Requires two hands or excessive force to crack open',
      'Squeaking or metallic binding at bronze yoke nut',
      'Stalled stem mid-stroke'
    ],
    likelyCauses: [
      'Dry, dirty, or painted ValveStem ACME threads',
      'Over-compressed graphite StemPacking gripping stem',
      'Internal thermal binding (closed hot, cooled down)'
    ],
    quickChecks: [
      'Inspect rising ValveStem threads for dryness, grit, or paint',
      'Check if gland follower nuts were over-tightened'
    ],
    immediateFixes: [
      'Wire-brush dry dirt/paint off exposed ValveStem threads',
      'Apply fresh high-temp EP2 grease along entire thread travel',
      'Ease GlandFollower nuts slightly (no more than 1/4 turn) ONLY if leak-free',
      'Exercise valve slowly open/closed to confirm torque < 85 Nm'
    ],
    affectedComponentKey: 'ValveStem',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Safety Glasses', 'Leather Work Gloves', 'Safety Shoes'],
    requiredTools: ['Brass Wire Brush', 'EP2 Grease', 'Torque Wrench'],
    safetyWarning: 'NEVER slide a steel cheater pipe onto the Handwheel — snaps the yoke or bends the stem!',
    estimatedMinutes: 20,
    whenToEscalate: 'If torque stays > 85 Nm after greasing threads, isolate line and inspect internal wedge guides.',
    recommendedProcedureCode: 'PROC-VLV-PACKING-01'
  },
  {
    guideCode: 'GUIDE-VLV-BONNET-WEEP',
    machineId: 'MACHINE-008',
    category: 'Flow Control & Valves',
    faultType: 'OVERHEATING',
    severity: 'WARNING',
    title: 'Bolted Bonnet Gasket Weep & Thermal Stress',
    summary: 'Fluid or steam seeps along the body-to-bonnet joint after thermal cycling.',
    symptoms: [
      'Damp staining or vapor trail at bolted BonnetGasket flange',
      'Loosened stud nuts after repeated hot/cold line cycles'
    ],
    likelyCauses: [
      'Thermal relaxation of bonnet stud bolts',
      'Crushed or aged spiral-wound BonnetGasket',
      'External pipe bending stress distorting joint'
    ],
    quickChecks: [
      'Scan bonnet seam with IR camera for hot steam/fluid escape',
      'Check stud bolts for corrosion or uneven gap'
    ],
    immediateFixes: [
      'Isolate line upstream/downstream, apply LOTO, and confirm 0.0 bar & cool',
      'Inspect flange faces for corrosion pits',
      'Install new spiral-wound 316SS/graphite BonnetGasket',
      'Torque bonnet studs in a star pattern evenly in 3 passes'
    ],
    affectedComponentKey: 'BonnetGasket',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Heat-Resistant Gloves', 'Chemical Splash Goggles', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'Torque Wrench', 'New SWG Gasket'],
    safetyWarning: 'Never remove bonnet studs on a live steam or chemical pipeline.',
    estimatedMinutes: 40,
    whenToEscalate: 'Corroded flange ring grooves require valve replacement.',
    recommendedProcedureCode: 'PROC-VLV-PACKING-01'
  },
  {
    guideCode: 'GUIDE-VLV-VIBRATION',
    machineId: 'MACHINE-008',
    category: 'Flow Control & Valves',
    faultType: 'EXCESSIVE_VIBRATION',
    severity: 'ADVISORY',
    title: 'Wedge Chatter & Pipeline Flow Vibration',
    summary: 'Metallic knocking inside valve body when left partially open in turbulent high-velocity flow.',
    symptoms: [
      'Rattling vibration above 3.0 mm/s inside ValveBody',
      'Stem visibly oscillating slightly against yoke sleeve',
      'Loud flow roar downstream'
    ],
    likelyCauses: [
      'Gate valve left partially throttled (not fully open or shut)',
      'Worn wedge guide slots allowing lateral flutter',
      'High-frequency line pulsation from nearby pump'
    ],
    quickChecks: [
      'Verify rising stem height confirms FULL OPEN position',
      'Check upstream/downstream pipe clamps for looseness'
    ],
    immediateFixes: [
      'Open gate valve 100% fully (then back off 1/4 turn to prevent sticking)',
      'Use a globe or butterfly control valve for flow throttling instead',
      'Tighten adjacent pipeline support clamps'
    ],
    affectedComponentKey: 'ValveBody',
    openInXray: true,
    openExploded: false,
    requiredPpe: ['Hearing Protection', 'Safety Glasses', 'Safety Shoes'],
    requiredTools: ['Wrench Set', 'Vibration Meter'],
    safetyWarning: 'Extended chatter can crack wedge tee-slots and drop the gate shut unexpectedly.',
    estimatedMinutes: 15,
    whenToEscalate: 'Pull bonnet to inspect wedge guide clearance if chatter continues when 100% open.',
    recommendedProcedureCode: 'PROC-VLV-PACKING-01'
  },

  // ===================== MACHINE-009: Synchronous Alternator =====================
  {
    guideCode: 'GUIDE-ALT-VOLTAGE-DROOP',
    machineId: 'MACHINE-009',
    category: 'Power Generation & Electrical',
    faultType: 'ELECTRICAL_FAULT',
    severity: 'CRITICAL',
    title: 'Output Voltage Droop / Unstable AVR Regulation',
    summary: 'Alternator voltage swings outside 415V ±1.5% or fails to build up on generator start.',
    symptoms: [
      'Panel voltmeter hunts ±15–40 V under steady load',
      'Residual voltage stuck near 15–30 V AC (no build-up)',
      'Lights flicker across emergency bus'
    ],
    likelyCauses: [
      'Drifted or failed SX460 VoltageRegulator (AVR) module',
      'Open/shorted diode on rotating RectifierBridge',
      'Loss of residual magnetism after long idle storage',
      'Engine speed drooping below 1470 RPM'
    ],
    quickChecks: [
      'Confirm prime mover holds steady 1500 RPM (50.0 Hz)',
      'Check AVR fuse and sensing wire tightness at terminal block'
    ],
    immediateFixes: [
      'Lock DG controller OFF, disconnect starting battery negative lead, apply LOTO',
      'Inspect and test all 6 diodes on RectifierBridge (~0.6 V forward)',
      'Verify AVR jumper settings match 50 Hz / 415V output',
      'Replace suspect AVR module and verify stable 415V no-load ramp'
    ],
    affectedComponentKey: 'VoltageRegulator',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Arc-Flash Face Shield', 'Class 0 Insulated Gloves', 'FR Clothing'],
    requiredTools: ['True-RMS Multimeter', 'LOTO Kit', 'Insulated Screwdriver'],
    safetyWarning: 'Disconnect battery negative cable — standby DG sets auto-start without warning on mains loss!',
    estimatedMinutes: 35,
    whenToEscalate: 'If voltage stays low with known-good AVR & diodes, test rotor/stator windings.',
    recommendedProcedureCode: 'PROC-ALT-AVR-01'
  },
  {
    guideCode: 'GUIDE-ALT-OVERHEAT',
    machineId: 'MACHINE-009',
    category: 'Power Generation & Electrical',
    faultType: 'OVERHEATING',
    severity: 'CRITICAL',
    title: 'Stator Winding Overheating (> 85 °C)',
    summary: 'Cooling louvers clogged or unbalanced load drives Class-H copper coils past safe temperature.',
    symptoms: [
      'Alternator frame temp exceeds 85 °C',
      'Sharp hot-insulation odor near exhaust louvers',
      'High current on one phase relative to others (> 10% imbalance)'
    ],
    likelyCauses: [
      'Blocked air intake louver screens or oil-dust mat on coils',
      'Unbalanced single-phase building loads overloading one winding',
      'Hot exhaust air recirculating inside cramped DG room'
    ],
    quickChecks: [
      'Check all 3 phase amp meters for imbalance',
      'Verify intake louver airflow is clear and room dampers open'
    ],
    immediateFixes: [
      'Shut down, lock out DG controller + battery, cool below 50 °C',
      'Clean intake screens and gently blow dry air (< 2 bar) off stator end-windings',
      'Rebalance single-phase panel loads across L1/L2/L3',
      'Verify louver exit path vents outside canopy room'
    ],
    affectedComponentKey: 'StatorWindings',
    openInXray: true,
    openExploded: false,
    requiredPpe: ['N95 Dust Mask', 'Safety Glasses', 'Arc-Flash Gloves'],
    requiredTools: ['IR Thermometer', 'Clamp Ammeter', 'LOTO Kit', 'Air Wand (< 2 bar)'],
    safetyWarning: 'Never Megger-test stator windings while the AVR module is still connected.',
    estimatedMinutes: 30,
    whenToEscalate: 'Insulation resistance < 2 MΩ requires drying/varnish dip or stator rewind.',
    recommendedProcedureCode: 'PROC-ALT-AVR-01'
  },
  {
    guideCode: 'GUIDE-ALT-VIBRATION',
    machineId: 'MACHINE-009',
    category: 'Power Generation & Electrical',
    faultType: 'EXCESSIVE_VIBRATION',
    severity: 'WARNING',
    title: 'Bearing Wear & Generator Coupling Vibration',
    summary: 'RMS vibration exceeds 3.8 mm/s at 1500 RPM risking rotor-stator rub.',
    symptoms: [
      'Vibration above 3.8 mm/s on drive-end or NDE bearing shield',
      'Whining or rumbling bearing sound at constant 50 Hz speed',
      'Localized bearing cap temp > 75 °C'
    ],
    likelyCauses: [
      'Fatigued 6314 ball bearings from continuous standby vibration',
      'Misaligned flex-disc coupling between engine and ClawRotor',
      'Loose skid anti-vibration isolator mounts'
    ],
    quickChecks: [
      'Inspect skid mount rubber isolators for cracking or collapse',
      'Compare DE vs. NDE bearing housing temps via IR thermometer'
    ],
    immediateFixes: [
      'Lock out DG controller + disconnect battery negative lead',
      'Check coupling bolt torque and rotor axial runout',
      'Replace worn 6314 bearings using puller + induction heater',
      'Confirm vibration < 3.5 mm/s on unloaded 5-minute run'
    ],
    affectedComponentKey: 'AltBearings',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Hearing Protection', 'Safety Glasses', 'Mechanic Gloves'],
    requiredTools: ['Vibration Analyzer', 'LOTO Kit', 'Dial Indicator', 'Bearing Puller'],
    safetyWarning: 'Ensure engine cannot crank automatically before removing coupling guards.',
    estimatedMinutes: 45,
    whenToEscalate: 'Any sign of rotor-to-stator rub demands immediate shutdown and full pull-out.',
    recommendedProcedureCode: 'PROC-ALT-AVR-01'
  },
  {
    guideCode: 'GUIDE-ALT-DIODE-FAIL',
    machineId: 'MACHINE-009',
    category: 'Power Generation & Electrical',
    faultType: 'START_FAILURE',
    severity: 'WARNING',
    title: 'Shorted Rotating Diode / Excitation Loss',
    summary: 'Loss of DC rotor field causes surging voltage, tripping breaker, or hot exciter coils.',
    symptoms: [
      'Voltage collapses under moderate load step',
      'AVR runs hot / blows protective fuse repeatedly',
      'Abnormal humming inside exciter end-bell'
    ],
    likelyCauses: [
      'Lightning/switching surge spiking rotating avalanche diodes',
      'Thermal cycling fatigue on diode crimp leads'
    ],
    quickChecks: [
      'Check AVR fuse condition first',
      'Inspect exciter end-bell through vent slot for scorched lead color'
    ],
    immediateFixes: [
      'Lock DG controller OFF, disconnect battery negative lead, apply LOTO',
      'Disconnect diode leads one at a time and test forward/reverse with multimeter',
      'Replace matched diode set + surge varistor (MOV) together',
      'Test steady 415V AC output during step-load check'
    ],
    affectedComponentKey: 'RectifierBridge',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Arc-Flash Gloves', 'Safety Glasses', 'Safety Shoes'],
    requiredTools: ['Digital Multimeter', 'LOTO Kit', 'Torque Screwdriver'],
    safetyWarning: 'Always replace diodes and MOV surge suppressor as a matched pair.',
    estimatedMinutes: 40,
    whenToEscalate: 'If new diodes blow immediately on start, Megger-test main rotor field for short-to-ground.',
    recommendedProcedureCode: 'PROC-ALT-AVR-01'
  },
  {
    guideCode: 'GUIDE-ALT-OVERLOAD',
    machineId: 'MACHINE-009',
    category: 'Power Generation & Electrical',
    faultType: 'MECHANICAL_OVERLOAD',
    severity: 'WARNING',
    title: 'Generator Over-Torque & Frequency Sag',
    summary: 'Connected load pushes torque past 180 Nm, dragging DG frequency below 49 Hz.',
    symptoms: [
      'Frequency drops below 49.0 Hz (RPM < 1470)',
      'Black smoke from DG engine exhaust',
      'Main ACB breaker trips on overload'
    ],
    likelyCauses: [
      'Too many large motor loads starting simultaneously during outage',
      'Stuck cooling fan pulley belt or engine fuel starvation'
    ],
    quickChecks: [
      'Compare kW demand against 48 kW rated continuous limit',
      'Check automatic load-shedding sequence on ATS panel'
    ],
    immediateFixes: [
      'Shed non-critical circuits to bring load below 85% rated capacity',
      'Inspect CoolingPulley belt tension and air intake filter',
      'Stagger large motor start timers by 5–10 seconds each',
      'Verify frequency stabilizes at 50.0 Hz ±0.5%'
    ],
    affectedComponentKey: 'CoolingPulley',
    openInXray: false,
    openExploded: false,
    requiredPpe: ['Hearing Protection', 'Safety Glasses', 'Safety Shoes'],
    requiredTools: ['Clamp Ammeter', 'LOTO Kit', 'Belt Tension Gauge'],
    safetyWarning: 'Never bypass main generator circuit breaker overload protection.',
    estimatedMinutes: 20,
    whenToEscalate: 'If frequency sags at < 60% electrical load, inspect diesel prime-mover fuel/air system.',
    recommendedProcedureCode: 'PROC-ALT-AVR-01'
  },

  // ===================== MACHINE-010: Journal-Bearing Turbocharger =====================
  {
    guideCode: 'GUIDE-TRB-OIL-COKE',
    machineId: 'MACHINE-010',
    category: 'Turbomachinery & Engines',
    faultType: 'OVERHEATING',
    severity: 'CRITICAL',
    title: 'CHRA Heat Soak & Oil Coking Blockage',
    summary: 'Hardened carbon coke starves floating bearings after hot engine shutdowns without idle cool-down.',
    symptoms: [
      'CenterHousing temp above 92 °C',
      'Blue exhaust smoke on restart',
      'Sluggish boost spool-up'
    ],
    likelyCauses: [
      'Shutting down diesel engine straight from full load without 3-min cool-down',
      'Partially blocked oil drain return pipe backing oil into CHRA',
      'Over-extended engine oil change intervals'
    ],
    quickChecks: [
      'Inspect oil drain line for kinks, carbon crust, or wet seepage',
      'Confirm engine oil pressure at idle/load matches OEM spec (2.5–4.5 bar)'
    ],
    immediateFixes: [
      'Shut down after cool-down, apply LOTO, wait until housing < 50 °C',
      'Disconnect and flush oil drain tube clean of carbon deposits',
      'Change engine oil & filter with high-temp synthetic diesel oil',
      'Enforce 3-minute unloaded idle cool-down before every future stop'
    ],
    affectedComponentKey: 'CenterHousing',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Heat-Resistant Gloves', 'Safety Glasses', 'Nitrile Gloves'],
    requiredTools: ['IR Thermometer', 'LOTO Kit', 'Drain Pan', 'Solvent Flush'],
    safetyWarning: 'Turbine side exceeds 750 °C at load — never touch before verifying < 50 °C.',
    estimatedMinutes: 40,
    whenToEscalate: 'If carbon flakes enter oil feed line or play increases, rebuild complete CHRA cartridge.',
    recommendedProcedureCode: 'PROC-TRB-INSPECT-01'
  },
  {
    guideCode: 'GUIDE-TRB-BEARING-PLAY',
    machineId: 'MACHINE-010',
    category: 'Turbomachinery & Engines',
    faultType: 'EXCESSIVE_VIBRATION',
    severity: 'CRITICAL',
    title: 'Journal Bearing Play & Wheel Scuffing',
    summary: 'Worn phosphor-bronze bearings let the turbine/compressor wheel rub housing walls (> 3.5 mm/s).',
    symptoms: [
      'High-pitched dental-drill screech under boost',
      'Axial play > 0.05 mm or radial play > 0.08 mm',
      'Bright aluminum scrape marks inside CompressorHousing'
    ],
    likelyCauses: [
      'Oil starvation or contaminated debris scoring bronze bearings',
      'Thrust bearing overload from boost surge',
      'Unbalanced wheel from foreign-object impact'
    ],
    quickChecks: [
      'Remove intake hose (cold & LOTO) and inspect blade tips visually',
      'Feel gently for wheel contact against volute wall'
    ],
    immediateFixes: [
      'Apply LOTO and let exhaust cool completely (< 50 °C)',
      'Measure axial & radial shaft play with dial indicator',
      'If over limit or blade scuffing found, replace CHRA cartridge & prime oil',
      'Inspect intake filter and air ducting for debris source'
    ],
    affectedComponentKey: 'JournalBearings',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Safety Glasses', 'Nitrile Gloves', 'Hearing Protection'],
    requiredTools: ['Dial Indicator', 'LOTO Kit', 'Flashlight', 'Clean Engine Oil'],
    safetyWarning: 'A disintegrating billet compressor wheel sends metal straight into the engine cylinders.',
    estimatedMinutes: 50,
    whenToEscalate: 'Any bent blade tip or housing scuffing mandates immediate turbo replacement before restart.',
    recommendedProcedureCode: 'PROC-TRB-INSPECT-01'
  },
  {
    guideCode: 'GUIDE-TRB-LOW-BOOST',
    machineId: 'MACHINE-010',
    category: 'Turbomachinery & Engines',
    faultType: 'LOW_PERFORMANCE',
    severity: 'WARNING',
    title: 'Low Boost Pressure & Stuck Wastegate',
    summary: 'Engine feels down on power because wastegate flap sticks open or charge-air hose leaks.',
    symptoms: [
      'Boost stays below 1.4 bar abs under load',
      'Hissing sound from charge-air silicone boots or clamps',
      'Dark exhaust smoke and rising exhaust temp'
    ],
    likelyCauses: [
      'Carbon-seized internal WastegateActuator flap hanging slightly open',
      'Split silicone boost coupler or loose T-bolt clamp',
      'Ruptured actuator diaphragm or cracked reference hose'
    ],
    quickChecks: [
      'Inspect charge-air hoses and clamps between CompressorHousing and intercooler',
      'Check actuator linkage rod clips and reference hose integrity'
    ],
    immediateFixes: [
      'Apply LOTO and cool turbine below 50 °C',
      'Pressure-test WastegateActuator can with hand pump to confirm smooth travel',
      'Tighten or replace leaking boost hose clamps',
      'Verify wastegate snaps cleanly shut with zero carbon hang-up'
    ],
    affectedComponentKey: 'WastegateActuator',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Heat-Resistant Gloves', 'Safety Glasses', 'Safety Shoes'],
    requiredTools: ['Pressure Hand Pump', 'LOTO Kit', 'Socket Set', 'Leak Spray'],
    safetyWarning: 'Do not over-pressurize actuator diaphragm (> 2.5 bar) during testing.',
    estimatedMinutes: 30,
    whenToEscalate: 'If exhaust turbine flap hinges are cracked or seized solid, replace turbine housing.',
    recommendedProcedureCode: 'PROC-TRB-INSPECT-01'
  },
  {
    guideCode: 'GUIDE-TRB-OIL-LEAK',
    machineId: 'MACHINE-010',
    category: 'Turbomachinery & Engines',
    faultType: 'LEAKAGE',
    severity: 'WARNING',
    title: 'Oil Seepage Into Compressor Intake Duct',
    summary: 'Oil coats the compressor outlet and intercooler from restricted crankcase breather or drain.',
    symptoms: [
      'Pooled engine oil inside CompressorHousing outlet boot',
      'Oily film dripping from intercooler hose joints',
      'High oil consumption with blue smoke'
    ],
    likelyCauses: [
      'Clogged engine crankcase breather raising oil drain back-pressure',
      'Restricted air filter pulling excess vacuum across compressor seal',
      'Worn piston-ring style dynamic oil seal inside CHRA'
    ],
    quickChecks: [
      'Inspect engine air filter restriction gauge FIRST',
      'Verify crankcase breather vent is clear and oil drain flows unobstructed'
    ],
    immediateFixes: [
      'Apply LOTO and cool engine completely',
      'Replace clogged intake air filter and clear crankcase breather hose',
      'Check oil drain pipe angle (must slope downward continuously with zero traps)',
      'Wipe charge pipes clean and monitor for fresh oil after 1-hour run'
    ],
    affectedComponentKey: 'CompressorHousing',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Safety Glasses', 'Nitrile Gloves', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'Lint-Free Wipes', 'Hose Clamp Driver'],
    safetyWarning: 'Excess oil pooled in intercooler can trigger a dangerous diesel engine runaway.',
    estimatedMinutes: 30,
    whenToEscalate: 'Persistent oil pooling with clean breather/filter requires CHRA seal replacement.',
    recommendedProcedureCode: 'PROC-TRB-INSPECT-01'
  },
  {
    guideCode: 'GUIDE-TRB-SURGE',
    machineId: 'MACHINE-010',
    category: 'Turbomachinery & Engines',
    faultType: 'MECHANICAL_OVERLOAD',
    severity: 'WARNING',
    title: 'Compressor Surge & Over-Boost Spike',
    summary: 'Sudden flutter noise and torque spike (> 110 Nm) from stuck-closed wastegate or restricted airflow.',
    symptoms: [
      'Whooshing flutter noise on sudden load drop',
      'Boost spikes past 2.2 bar abs',
      'Elevated compressor outlet temperature'
    ],
    likelyCauses: [
      'Disconnected or ruptured WastegateActuator signal hose (fails closed = over-boost!)',
      'Fouled intercooler restricting downstream flow',
      'Seized exhaust bypass flap'
    ],
    quickChecks: [
      'Check actuator reference tubing immediately for cracks or blown-off ends',
      'Verify intercooler core is clean externally'
    ],
    immediateFixes: [
      'Stop engine immediately to avoid over-boost cylinder/turbine damage',
      'Apply LOTO, let exhaust cool (< 50 °C), and replace damaged signal hose',
      'Verify WastegateActuator cracks open cleanly at rated set pressure',
      'Clean intercooler fins and test under progressive load'
    ],
    affectedComponentKey: 'CompressorWheel',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Hearing Protection', 'Safety Glasses', 'Heat-Resistant Gloves'],
    requiredTools: ['Pressure Hand Pump', 'LOTO Kit', 'Replacement Silicone Hose'],
    safetyWarning: 'Never operate with a disconnected wastegate reference line — catastrophic over-speed risk!',
    estimatedMinutes: 25,
    whenToEscalate: 'Inspect thrust bearing and compressor wheel for fatigue cracks after any severe over-boost.',
    recommendedProcedureCode: 'PROC-TRB-INSPECT-01'
  }
];

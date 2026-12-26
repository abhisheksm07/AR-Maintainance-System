import { EXPANDED_TROUBLESHOOT_GUIDES } from './expandedTroubleshootData.js';

/**
 * 50 realistic industrial troubleshooting & quick-fix guides:
 * 10 machines × 5 problems each, mapped directly to real Engine-X GLB componentKeys.
 */
export const TROUBLESHOOT_GUIDE_CATALOG = [
  // ===================== MACHINE-001: 3-Phase Induction Motor =====================
  {
    guideCode: 'GUIDE-MTR-OVERHEAT',
    machineId: 'MACHINE-001',
    category: 'Electric Motors',
    faultType: 'OVERHEATING',
    severity: 'CRITICAL',
    title: 'Motor Overheating & Blocked Cooling Airflow',
    summary: 'Frame or winding temperature exceeds 75 °C due to fouled cooling fan, clogged fins, or sustained load.',
    symptoms: [
      'Casing surface temp above 75 °C on IR thermometer',
      'Hot varnish/insulation odor near terminal box or fan cowl',
      'Thermal overload relay trips after 15–30 minutes of run'
    ],
    likelyCauses: [
      'Dust or lint blocking the rear CoolingFan cowl intake grille',
      'Cracked or slipped polyamide radial fan impeller',
      'Ambient room temperature above 40 °C or high cyclic load',
      'Unbalanced supply voltage increasing stator I²R losses'
    ],
    quickChecks: [
      'Feel airflow exiting the fan cowl (should be steady and strong)',
      'Scan MotorCasing fins with an IR thermometer for hot spots',
      'Check live phase current balance at the MCC panel (±5% max)'
    ],
    immediateFixes: [
      'Lock out power (LOTO) and verify 0.0 V AC before touching the fan shroud',
      'Vacuum and blow regulated air (< 2 bar) along cooling fins toward the NDE',
      'Remove cowl, inspect CoolingFan blades and hub key for cracks or slip',
      'Confirm rear clearance behind the fan intake is at least 150 mm'
    ],
    affectedComponentKey: 'CoolingFan',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Safety Glasses', 'N95 Dust Mask', 'Arc-Flash Gloves', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'IR Thermometer', 'Vacuum / Air Nozzle (< 2 bar)', '13mm Socket Set'],
    safetyWarning: 'MANDATORY LOTO: Isolate 415V feeder and wait until casing drops below 50 °C before removing the fan cowl.',
    estimatedMinutes: 25,
    whenToEscalate: 'If temperature climbs past 85 °C with clean fins and normal airflow, escalate for stator winding insulation (Megger) testing.',
    recommendedProcedureCode: 'PROC-MTR-OVERHEAT-01'
  },
  {
    guideCode: 'GUIDE-MTR-VIBRATION',
    machineId: 'MACHINE-001',
    category: 'Electric Motors',
    faultType: 'EXCESSIVE_VIBRATION',
    severity: 'CRITICAL',
    title: 'Bearing Wear & High Radial Vibration',
    summary: 'RMS vibration exceeds 4.5 mm/s accompanied by rumbling, whining, or high-frequency bearing noise.',
    symptoms: [
      'Overall vibration above 4.5 mm/s RMS',
      'Grinding or high-pitched metallic whine at DE/NDE end shields',
      'Elevated temperature localized at bearing housings (> 70 °C)'
    ],
    likelyCauses: [
      'Fatigued or contaminated SKF 6309-2Z deep-groove ball bearings',
      'Soft foot or loose foundation mounting bolts',
      'Angular or parallel shaft misalignment with driven load',
      'Grease starvation or over-greasing (heat buildup)'
    ],
    quickChecks: [
      'Listen to DE and NDE bearing seats with a mechanic stethoscope (isolated from spinning shaft)',
      'Check all 4 baseplate anchor bolts for looseness',
      'Compare DE vs. NDE bearing housing temperature via IR camera'
    ],
    immediateFixes: [
      'Lock out power (LOTO) and decouple the load before spinning the shaft by hand',
      'Check rotor shaft for radial play or rough notchiness while turning',
      'Re-torque foundation bolts evenly and shim any soft foot (< 0.05 mm)',
      'Replace noisy DE/NDE bearings using an induction heater and bearing puller'
    ],
    affectedComponentKey: 'Bearings',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Hearing Protection', 'Safety Glasses', 'Mechanic Gloves', 'Safety Shoes'],
    requiredTools: ['Vibration Analyzer', 'LOTO Kit', 'Dial Indicator', 'Bearing Puller & Heater'],
    safetyWarning: 'Never touch rotating couplings or place hands near unguarded shafts during live vibration checks.',
    estimatedMinutes: 45,
    whenToEscalate: 'Shut down immediately if vibration exceeds 7.1 mm/s RMS (ISO 10816 Zone D) or metallic knocking is heard.',
    recommendedProcedureCode: 'PROC-MTR-OVERHEAT-01'
  },
  {
    guideCode: 'GUIDE-MTR-OVERLOAD',
    machineId: 'MACHINE-001',
    category: 'Electric Motors',
    faultType: 'MECHANICAL_OVERLOAD',
    severity: 'WARNING',
    title: 'Mechanical Overload & High Shaft Torque',
    summary: 'Output torque exceeds 65 Nm rated threshold while rotor speed sags below 1400 RPM.',
    symptoms: [
      'Torque reading sustained above 65 Nm',
      'RPM drops below 1400 RPM under steady demand',
      'Higher than nameplate current draw (> 28.5 A at 415V)'
    ],
    likelyCauses: [
      'Binding, jam, or increased friction in the driven machine',
      'Oversized belt tension or seized coupling bearing',
      'Low supply voltage causing motor to pull extra current',
      'Process material surge or incorrect VFD torque limit'
    ],
    quickChecks: [
      'Compare live shaft current against nameplate FLA (28.5 A)',
      'Inspect driven load for jams, debris, or over-tight belts',
      'Check line-to-line voltage at the feeder (expect 415V ±5%)'
    ],
    immediateFixes: [
      'Reduce process feed rate immediately to bring torque below 65 Nm',
      'Perform LOTO, decouple load, and spin the motor shaft alone to isolate friction',
      'Adjust belt deflection or laser-align coupled shafts',
      'Log motor amp draw and torque after restart to confirm nominal slip'
    ],
    affectedComponentKey: 'Shaft',
    openInXray: true,
    openExploded: false,
    requiredPpe: ['Arc-Flash Gloves', 'Safety Glasses', 'Safety Shoes'],
    requiredTools: ['Clamp Ammeter', 'LOTO Kit', 'Laser Alignment Tool', 'Torque Wrench'],
    safetyWarning: 'Confirm zero stored energy in coupled belts, flywheels, or conveyors before uncoupling the shaft.',
    estimatedMinutes: 30,
    whenToEscalate: 'If unloaded motor still pulls > 40% FLA or rubs internally, inspect rotor/stator air gap.',
    recommendedProcedureCode: 'PROC-MTR-OVERHEAT-01'
  },
  {
    guideCode: 'GUIDE-MTR-PHASE-IMBALANCE',
    machineId: 'MACHINE-001',
    category: 'Electric Motors',
    faultType: 'ELECTRICAL_FAULT',
    severity: 'WARNING',
    title: 'Phase Imbalance & Loose Terminal Connection',
    summary: 'Uneven U/V/W phase voltages or high-resistance terminal lugs causing heating and humming.',
    symptoms: [
      'Loud 100 Hz magnetic humming sound under load',
      'Hot spot inside the top-mounted TerminalBox cover',
      'Current imbalance > 5% across L1 / L2 / L3'
    ],
    likelyCauses: [
      'Oxidized or loose U1/V1/W1/U2/V2/W2 stud nuts',
      'Single-phase contact pitting in the starter contactor',
      'Damaged neoprene gasket allowing moisture into TerminalBox',
      'Loose incoming cable gland strain relief'
    ],
    quickChecks: [
      'Scan exterior of TerminalBox lid with IR camera before opening',
      'Measure L1-L2, L2-L3, L3-L1 currents at the MCC cubicle',
      'Check for moisture trails around cable gland entry'
    ],
    immediateFixes: [
      'Perform full LOTO and verify 0.0 V AC across all 6 terminal studs',
      'Inspect studs for bluing, pitting, or melted insulation sleeves',
      'Wire-brush oxidized lugs, replace damaged crimps, and torque terminal nuts evenly',
      'Replace cracked neoprene box gasket and tighten IP55 cable gland'
    ],
    affectedComponentKey: 'TerminalBox',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Arc-Flash Face Shield', 'Class 0 Insulated Gloves', 'FR Clothing'],
    requiredTools: ['Calibrated Multimeter', 'Torque Screwdriver', 'LOTO Kit', 'IR Camera'],
    safetyWarning: 'HIGH VOLTAGE (415V AC): Only qualified electricians may open energized MCC panels or test terminal studs.',
    estimatedMinutes: 25,
    whenToEscalate: 'If voltage imbalance at the bus exceeds 2%, notify electrical utility / substation team immediately.',
    recommendedProcedureCode: 'PROC-MTR-OVERHEAT-01'
  },
  {
    guideCode: 'GUIDE-MTR-NO-START',
    machineId: 'MACHINE-001',
    category: 'Electric Motors',
    faultType: 'START_FAILURE',
    severity: 'CRITICAL',
    title: 'Motor Fails to Start / Trips Immediately',
    summary: 'Feeder breaker or overload trips instantaneously on start, indicating winding fault or locked rotor.',
    symptoms: [
      'Motor hums briefly then trips MCC breaker within 2 seconds',
      'No shaft rotation on start command',
      'Burning electrical smell from stator vents'
    ],
    likelyCauses: [
      'Stator winding short-to-ground or turn-to-turn insulation failure',
      'Mechanically seized bearing or jammed driven equipment',
      'Missing control voltage or welded overload relay contact',
      'Wrong star-delta link bar configuration after service'
    ],
    quickChecks: [
      'Do NOT repeatedly reset and re-energize a tripped breaker',
      'Check overload relay trip flag and fault code on starter/VFD',
      'Verify emergency stop buttons in field are unlatched'
    ],
    immediateFixes: [
      'Apply LOTO and verify 0.0 V AC at motor terminals',
      'Attempt to rotate Shaft by hand — if locked, inspect bearings & load first',
      'Measure phase-to-phase resistance balance and 500V Megger insulation to earth',
      'Verify U2-V2-W2 star-delta links match nameplate voltage (415V)'
    ],
    affectedComponentKey: 'Stator',
    openInXray: true,
    openExploded: false,
    requiredPpe: ['Arc-Flash Gloves', 'Safety Glasses', 'Safety Shoes'],
    requiredTools: ['500V Insulation Tester (Megger)', 'Digital Multimeter', 'LOTO Kit'],
    safetyWarning: 'NEVER repeatedly bump-start a tripping motor — instant arc-flash and stator burnout risk.',
    estimatedMinutes: 35,
    whenToEscalate: 'Insulation resistance below 1 MΩ (or phase imbalance > 5%) requires motor pull-out for rewind shop.',
    recommendedProcedureCode: 'PROC-MTR-OVERHEAT-01'
  },

  // ===================== MACHINE-002: Centrifugal Process Pump =====================
  {
    guideCode: 'GUIDE-PMP-CAVITATION',
    machineId: 'MACHINE-002',
    category: 'Fluid & Pumping Systems',
    faultType: 'EXCESSIVE_VIBRATION',
    severity: 'CRITICAL',
    title: 'Cavitation, Gravel Noise & Impeller Pitting',
    summary: 'Vapor bubbles collapse inside the impeller eye causing vibration > 4.0 mm/s, surging flow, and erosion.',
    symptoms: [
      'Sounds like marbles or gravel rattling inside the VoluteCasing',
      'Fluctuating discharge pressure gauge needle',
      'High vibration (> 4.0 mm/s) accompanied by flow drop'
    ],
    likelyCauses: [
      'Clogged DN125 SuctionFlange strainer restricting NPSHa',
      'Partially closed suction isolation valve',
      'High fluid temperature or low suction tank level',
      'Air ingress through cracked suction gasket or packing'
    ],
    quickChecks: [
      'Confirm suction isolation valve is 100% open (never throttle suction)',
      'Check differential pressure across suction strainer (< 0.2 bar)',
      'Verify supply tank level is well above minimum submergence line'
    ],
    immediateFixes: [
      'Throttle discharge valve slightly to temporarily reduce flow demand',
      'Perform LOTO + depressurize casing to 0.0 bar before cleaning strainer basket',
      'Replace crushed suction flange gaskets to stop air suction leaks',
      'Inspect Impeller leading edges for honeycomb cavitation erosion'
    ],
    affectedComponentKey: 'Impeller',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Chemical Splash Goggles', 'Nitrile Gloves', 'Hearing Protection', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'Pressure/Vacuum Gauge', 'Torque Wrench', 'Feeler Gauge'],
    safetyWarning: 'Depressurize casing to 0.0 bar and verify zero fluid temperature hazard before loosening flange bolts.',
    estimatedMinutes: 35,
    whenToEscalate: 'If impeller vanes show > 2 mm pitting depth or wear-ring gap exceeds 0.6 mm, schedule impeller replacement.',
    recommendedProcedureCode: 'PROC-PMP-CAVITATION-01'
  },
  {
    guideCode: 'GUIDE-PMP-SEAL-LEAK',
    machineId: 'MACHINE-002',
    category: 'Fluid & Pumping Systems',
    faultType: 'LEAKAGE',
    severity: 'WARNING',
    title: 'Mechanical Seal Leakage & Dripping Gland',
    summary: 'Process fluid weeps or streams past the cartridge mechanical seal along the rotating pump shaft.',
    symptoms: [
      'Visible fluid drips or crystallized residue under the seal gland',
      'Steam wisps near seal housing on hot water loops',
      'Flush water pressure gauge reading zero or fluctuating'
    ],
    likelyCauses: [
      'Dry running damaged Silicon Carbide lapped seal faces',
      'Viton O-ring swelling from chemical incompatibility or heat',
      'Excessive shaft runout (> 0.03 mm) from worn bearings',
      'Abrasive solids in seal flush line scoring faces'
    ],
    quickChecks: [
      'Verify seal flush line valve is open and at ~2.5 bar',
      'Check catch tray for oil vs. process fluid to distinguish seal vs. bearing leak',
      'Look for recent dry-run or priming loss events in history'
    ],
    immediateFixes: [
      'Isolate suction/discharge valves, apply LOTO, and bleed casing to 0.0 bar',
      'Contain leaked process fluid with absorbent pads and drip pan',
      'Remove CouplingGuard and replace the entire cartridge MechanicalSeal assembly',
      'Torque gland nuts in a star pattern to 22 Nm before removing centering clips'
    ],
    affectedComponentKey: 'MechanicalSeal',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Chemical Splash Goggles', 'Lint-Free Nitrile Gloves', 'Chemical Apron'],
    requiredTools: ['LOTO Kit', 'Torque Wrench (10–80 Nm)', 'Dial Indicator', 'Containment Tray'],
    safetyWarning: 'Never touch silicon carbide seal faces with bare fingers, and never unbolt gland under line pressure.',
    estimatedMinutes: 50,
    whenToEscalate: 'If a newly replaced seal leaks within 24 hours, check shaft runout and bearing housing condition.',
    recommendedProcedureCode: 'PROC-PMP-CAVITATION-01'
  },
  {
    guideCode: 'GUIDE-PMP-OVERHEAT',
    machineId: 'MACHINE-002',
    category: 'Fluid & Pumping Systems',
    faultType: 'OVERHEATING',
    severity: 'CRITICAL',
    title: 'Volute Overheating / Dead-Head Operation',
    summary: 'Pump casing temp exceeds 72 °C from churning fluid against a closed discharge valve or bearing friction.',
    symptoms: [
      'VoluteCasing surface temp exceeds 72 °C',
      'Zero or minimal flow reading with high discharge pressure',
      'Localized boiling/steam knocking inside volute'
    ],
    likelyCauses: [
      'Discharge isolation valve closed while pump is running (dead-head)',
      'Stuck closed check valve or blocked minimum-flow bypass line',
      'Low ISO VG 68 oil level in bearing pedestal',
      'Internal wear-ring rubbing'
    ],
    quickChecks: [
      'Immediately verify discharge valve and recirculation bypass are open',
      'Check BearingHousing oil sight glass (should be at midpoint)',
      'Compare VoluteCasing temp vs. BearingHousing temp to pinpoint source'
    ],
    immediateFixes: [
      'Shut pump down immediately if dead-headed — let fluid cool below 50 °C',
      'Clear blockage in minimum-flow recirculation line or stuck check valve',
      'Drain and refill ISO VG 68 oil if darkened, milky, or low',
      'Vent trapped air from volute casing before restarting'
    ],
    affectedComponentKey: 'VoluteCasing',
    openInXray: true,
    openExploded: false,
    requiredPpe: ['Heat-Resistant Gloves', 'Chemical Splash Goggles', 'Safety Shoes'],
    requiredTools: ['IR Thermometer', 'LOTO Kit', 'Oil Drain Pan'],
    safetyWarning: 'Superheated fluid hazard: stand clear of casing vents and seals if temperature exceeds 85 °C.',
    estimatedMinutes: 25,
    whenToEscalate: 'Escalate for full back pull-out inspection if casing temperature rises with normal flow open.',
    recommendedProcedureCode: 'PROC-PMP-CAVITATION-01'
  },
  {
    guideCode: 'GUIDE-PMP-LOW-FLOW',
    machineId: 'MACHINE-002',
    category: 'Fluid & Pumping Systems',
    faultType: 'LOW_PERFORMANCE',
    severity: 'ADVISORY',
    title: 'Low Discharge Flow & Head Pressure',
    summary: 'Pump delivers below rated 180 m³/h or 42 m head despite running near 2900 RPM.',
    symptoms: [
      'Flow meter below normal set point with valve fully open',
      'Discharge pressure lower than design curve',
      'Motor current draw lower than usual'
    ],
    likelyCauses: [
      'Air bound volute / incomplete priming after maintenance',
      'Reverse shaft rotation after motor rewiring',
      'Partially blocked suction strainer or debris trapped in impeller eye',
      'Worn impeller wear-ring increasing internal recirculation'
    ],
    quickChecks: [
      'Check rotation direction arrow on VoluteCasing vs. coupling spin',
      'Crack casing top air vent slightly to check for trapped air',
      'Verify discharge pressure vs. suction pressure gauge differential'
    ],
    immediateFixes: [
      'Prime pump completely until steady bubble-free fluid exits top vent',
      'Swap any two motor phase leads (LOTO + electrician) if rotating backward',
      'Clean DN125 SuctionFlange strainer basket and flush inlet piping',
      'Measure impeller wear-ring gap (nominal 0.25–0.35 mm) if flow stays low'
    ],
    affectedComponentKey: 'SuctionFlange',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Safety Goggles', 'Nitrile Gloves', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'Pressure Gauge', 'Strap/Socket Wrench Set'],
    safetyWarning: 'Verify zero air-pocket whip and wear splash goggles when venting pressurized discharge fluid.',
    estimatedMinutes: 20,
    whenToEscalate: 'If priming, rotation, and strainer are all verified OK, schedule impeller wear-ring rebuild.',
    recommendedProcedureCode: 'PROC-PMP-CAVITATION-01'
  },
  {
    guideCode: 'GUIDE-PMP-OVERLOAD',
    machineId: 'MACHINE-002',
    category: 'Fluid & Pumping Systems',
    faultType: 'MECHANICAL_OVERLOAD',
    severity: 'WARNING',
    title: 'Shaft Misalignment & Torque Overload',
    summary: 'Pump shaft torque exceeds 75 Nm due to coupling misalignment, pipe strain, or worn elastomer spider.',
    symptoms: [
      'Torque reading sustained above 75 Nm',
      'Rubber dust or shredded fragments under CouplingGuard',
      '2× running-speed vibration peak on axial/radial axes'
    ],
    likelyCauses: [
      'Parallel or angular shaft misalignment > 0.05 mm',
      'Excessive suction/discharge pipe strain pulling casing off-center',
      'Cracked flexible elastomer spacer spider',
      'Higher specific gravity fluid than pump rating'
    ],
    quickChecks: [
      'Inspect floor beneath CouplingGuard for black rubber powder',
      'Verify process fluid temperature and viscosity match design spec',
      'Check mounting feet for looseness or grout cracks'
    ],
    immediateFixes: [
      'Lock out pump motor (LOTO) and unbolt the yellow CouplingGuard',
      'Match-mark coupling hubs, inspect elastomer spider, and replace if cracked',
      'Loosen flange bolts slightly to check for piping spring-back (pipe strain)',
      'Laser-align motor and PumpShaft to < 0.05 mm, then reinstall CouplingGuard'
    ],
    affectedComponentKey: 'PumpShaft',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Safety Glasses', 'Mechanic Gloves', 'Safety Shoes'],
    requiredTools: ['Laser Shaft Alignment Tool', 'Torque Wrench', 'LOTO Kit', 'Shims'],
    safetyWarning: 'NEVER start or bump-test the pump without the OSHA yellow CouplingGuard bolted back in place.',
    estimatedMinutes: 40,
    whenToEscalate: 'If shaft runout exceeds 0.03 mm TIR after decoupling, remove shaft for straightening/replacement.',
    recommendedProcedureCode: 'PROC-PMP-CAVITATION-01'
  },

  // ===================== MACHINE-003: Air Compressor =====================
  {
    guideCode: 'GUIDE-CMP-OVERHEAT',
    machineId: 'MACHINE-003',
    category: 'Pneumatic & Compression',
    faultType: 'OVERHEATING',
    severity: 'CRITICAL',
    title: 'High Discharge Temperature & Fouled Aftercooler',
    summary: 'Compressor discharge temperature exceeds 95 °C from clogged cooler fins, low oil, or poor ventilation.',
    symptoms: [
      'Discharge/airend temperature above 95 °C (trip approaching 98 °C)',
      'Hot compressed air entering plant header (> 10 °C above ambient)',
      'High-temp warning on pressure switch / control panel'
    ],
    likelyCauses: [
      'Oil-dust mat clogging aluminum plate-fin Aftercooler / intercooler tubes',
      'Low or degraded synthetic compressor oil level',
      'Stuck thermostatic bypass valve keeping oil out of cooler',
      'Canopy doors left open disrupting forced cooling airflow'
    ],
    quickChecks: [
      'Check oil sight glass level (must be in green band when stopped & settled)',
      'Inspect cooling fan airflow across Aftercooler/intercooler fins',
      'Confirm ambient bay ventilation is clear and canopy panels are closed'
    ],
    immediateFixes: [
      'Shut down, apply LOTO, and wait until tank pressure reads 0.0 bar',
      'Blow regulated dry air (< 2 bar) counter-flow through Aftercooler fins',
      'Top up or change with OEM synthetic oil (never mix mineral & synthetic)',
      'Verify thermal bypass hoses warm evenly during load-up'
    ],
    affectedComponentKey: 'Aftercooler',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['N95 Dust Mask', 'Safety Goggles', 'Heat-Resistant Gloves', 'Hearing Protection'],
    requiredTools: ['LOTO Kit', 'IR Thermometer', 'Vacuum / Air Wand (< 2 bar)', 'Strap Wrench'],
    safetyWarning: 'Wait 10 minutes after shutdown and confirm 0.0 bar tank pressure and oil < 50 °C before draining oil.',
    estimatedMinutes: 30,
    whenToEscalate: 'If temp climbs past 98 °C with clean cooler and full oil, isolate and check internal valve plates / rotors.',
    recommendedProcedureCode: 'PROC-CMP-OVERPRESSURE-01'
  },
  {
    guideCode: 'GUIDE-CMP-VIBRATION',
    machineId: 'MACHINE-003',
    category: 'Pneumatic & Compression',
    faultType: 'EXCESSIVE_VIBRATION',
    severity: 'CRITICAL',
    title: 'Compressor Knocking & Excessive Vibration',
    summary: 'Vibration exceeds 4.5 mm/s due to loose mountings, worn rotating/reciprocating internals, or pulley wobble.',
    symptoms: [
      'Vibration above 4.5 mm/s RMS across compressor frame',
      'Rhythmic knocking or metallic slap near pump block / airend',
      'Visible vibration of receiver tank piping or belt whip'
    ],
    likelyCauses: [
      'Loose flywheel pulley taper lock or unbalanced V-belt',
      'Worn main crankshaft / rotor bearings or wrist-pin clearance',
      'Broken reed/delivery valve plate causing pressure hammer',
      'Loose anti-vibration mounting bolts on tank saddle'
    ],
    quickChecks: [
      'Inspect belt guard area for belt slap or pulley runout',
      'Check all 4 pump and motor mounting bolts on the tank saddle plate',
      'Note whether knocking changes strictly between LOAD and UNLOAD cycles'
    ],
    immediateFixes: [
      'Apply LOTO and bleed receiver tank completely to 0.0 bar',
      'Check and re-torque all saddle, pump, and motor anchor bolts',
      'Inspect flywheel pulley, V-belt tension, and alignment',
      'Turn shaft by hand to feel for tight spots, bearing play, or valve knock'
    ],
    affectedComponentKey: 'ScrewRotors',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Hearing Protection', 'Safety Glasses', 'Mechanic Gloves', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'Vibration Meter', 'Torque Wrench', 'Belt Tension Gauge'],
    safetyWarning: 'Confirm 0.0 bar receiver pressure before opening cylinder heads, valve plates, or crankcase covers.',
    estimatedMinutes: 45,
    whenToEscalate: 'Shut down immediately if sharp metallic knocking or > 7.0 mm/s RMS occurs — internal rebuild required.',
    recommendedProcedureCode: 'PROC-CMP-OVERPRESSURE-01'
  },
  {
    guideCode: 'GUIDE-CMP-LOW-PRESSURE',
    machineId: 'MACHINE-003',
    category: 'Pneumatic & Compression',
    faultType: 'LOW_PERFORMANCE',
    severity: 'WARNING',
    title: 'Low Air Pressure & Restricted Intake Filter',
    summary: 'Header pressure fails to hold 7.5–8.5 bar due to choked air intake, leaking unloader, or valve wear.',
    symptoms: [
      'Receiver pressure gauge stays below 7.0 bar while compressor runs loaded',
      'Longer recovery time to reach cut-out pressure',
      'Hissing sound from unloader tube, check valve, or pipe fittings'
    ],
    likelyCauses: [
      'Dust-saturated pleated IntakeFilter cartridge (Delta-P > 25 mbar)',
      'Stuck-open unloader or leaking check valve bleeding tank pressure',
      'Downstream plant air leaks exceeding compressor capacity',
      'Leaking suction/delivery valve plate or worn piston rings'
    ],
    quickChecks: [
      'Check intake filter vacuum indicator / differential pressure gauge',
      'Listen for hissing leaks along unloader tube and service valve with soap water',
      'Close outlet valve briefly to test if compressor builds pressure cleanly dead-ended'
    ],
    immediateFixes: [
      'Perform LOTO and depressurize tank to 0.0 bar',
      'Replace IntakeFilter cartridge (do NOT blow paper media with high-pressure air)',
      'Wipe filter housing clean and ensure radial rubber seal seats tightly',
      'Inspect check valve seat and unloader diaphragm for dirt or tears'
    ],
    affectedComponentKey: 'IntakeFilter',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['N95 Dust Mask', 'Safety Glasses', 'Hearing Protection'],
    requiredTools: ['LOTO Kit', 'Leak Detector Spray', 'Socket Set'],
    safetyWarning: 'Never remove intake housings or check valves while the air receiver holds pressure.',
    estimatedMinutes: 20,
    whenToEscalate: 'If dead-ended pressure still stalls below 7.5 bar with a fresh filter, overhaul reed/delivery valves.',
    recommendedProcedureCode: 'PROC-CMP-OVERPRESSURE-01'
  },
  {
    guideCode: 'GUIDE-CMP-OIL-CARRYOVER',
    machineId: 'MACHINE-003',
    category: 'Pneumatic & Compression',
    faultType: 'CONTAMINATION',
    severity: 'WARNING',
    title: 'Oil Carryover, Condensate & Separator Clog',
    summary: 'Oil mist or milky condensate appearing in discharge air lines from blocked separator or failed scavenge.',
    symptoms: [
      'Oil mist film at downstream pneumatic tools or air line bowls',
      'Excessive oil level drop between scheduled checks',
      'Milky white emulsion visible inside oil sight glass'
    ],
    likelyCauses: [
      'Saturated or collapsed OilSeparatorTank coalescing element',
      'Blocked oil scavenge return orifice preventing oil drainage back to sump',
      'Overfilled oil tank above the green sight-glass band',
      'Condensate drain valve not purged, causing water buildup'
    ],
    quickChecks: [
      'Inspect OilSeparatorTank differential pressure (< 0.8 bar normal)',
      'Open manual tank condensate drain carefully to check water volume',
      'Verify oil level is not overfilled above sight-glass midpoint'
    ],
    immediateFixes: [
      'Shut down, lock out (LOTO), and verify 0.0 bar tank pressure',
      'Drain excess condensate water from receiver tank into containment',
      'Inspect and replace oil separator element (keep metallic grounding staple intact!)',
      'Clear scavenge return orifice and refill to green level with approved synthetic oil'
    ],
    affectedComponentKey: 'OilSeparatorTank',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Oil-Resistant Nitrile Gloves', 'Safety Goggles', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'Strap Filter Wrench', 'Torque Wrench (45 Nm)', 'Drain Pan'],
    safetyWarning: 'FIRE HAZARD: Never remove the metallic grounding staple from a separator gasket (prevents static arc).',
    estimatedMinutes: 40,
    whenToEscalate: 'If oil carryover persists after replacing element & clearing scavenge, inspect minimum-pressure valve.',
    recommendedProcedureCode: 'PROC-CMP-OVERPRESSURE-01'
  },
  {
    guideCode: 'GUIDE-CMP-OVERLOAD',
    machineId: 'MACHINE-003',
    category: 'Pneumatic & Compression',
    faultType: 'MECHANICAL_OVERLOAD',
    severity: 'WARNING',
    title: 'Drive Motor Overload & Belt Slippage',
    summary: 'Drive motor torque exceeds 140 Nm or speed dips during start/load transition.',
    symptoms: [
      'Torque sustained above 140 Nm or motor amp spike during load-up',
      'Squealing sound or burnt rubber smell from V-belt drive',
      'Overload relay tripping on restart under tank pressure'
    ],
    likelyCauses: [
      'Failed unloader valve forcing motor to start against loaded tank pressure',
      'Glazed, loose, or misaligned V-belt between motor pulley and flywheel',
      'Incorrect high-viscosity oil thickening in cold ambient start-ups',
      'Over-pressure switch setting above rated 8.5 bar'
    ],
    quickChecks: [
      'Check if compressor blows down automatically after stop (unloader working)',
      'Verify pressure switch cut-out is set at or below 8.5 bar',
      'Check belt tension and inspect for glazing or edge fraying'
    ],
    immediateFixes: [
      'Apply LOTO and bleed receiver pressure to 0.0 bar',
      'Remove belt guard and inspect V-belt, motor pulley, and flywheel alignment',
      'Replace glazed/cracked belt and set deflection per tension gauge',
      'Verify DriveMotor spins smoothly when belt is slackened'
    ],
    affectedComponentKey: 'DriveMotor',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Safety Glasses', 'Mechanic Gloves', 'Hearing Protection'],
    requiredTools: ['LOTO Kit', 'Belt Tension Gauge', 'Straightedge', 'Clamp Ammeter'],
    safetyWarning: 'Never touch or tension belts while energized or with the tank safety relief bypassed.',
    estimatedMinutes: 25,
    whenToEscalate: 'If motor still overloads with unloader cleared and belt aligned, test motor windings and rotor bearings.',
    recommendedProcedureCode: 'PROC-CMP-OVERPRESSURE-01'
  },

  // ===================== MACHINE-004: Helical Gearbox Assembly =====================
  {
    guideCode: 'GUIDE-GBX-OVERHEAT',
    machineId: 'MACHINE-004',
    category: 'Power Transmission & Gearboxes',
    faultType: 'OVERHEATING',
    severity: 'CRITICAL',
    title: 'Oil Sump Overheating & Blocked Breather',
    summary: 'Gearbox sump temperature exceeds 82 °C due to saturated breather, oil foaming, or overfilling.',
    symptoms: [
      'Sump oil temperature above 82 °C',
      'Oil mist forced past seals or breather cap',
      'Foam or bubbles visible through the oil sight glass'
    ],
    likelyCauses: [
      'Overfilled oil sump causing excessive churning losses',
      'Clogged desiccant OilSumpBreather trapping internal heat & pressure',
      'Degraded or wrong viscosity oil (must be ISO VG 220 synthetic EP)',
      'Heavy dust blanket insulating cast-iron housing fins'
    ],
    quickChecks: [
      'Check sight glass level (stopped: oil should sit centered, not above top line)',
      'Inspect silica gel color in OilSumpBreather (pink/white = saturated)',
      'Feel housing exterior and measure peak sump temp with IR thermometer'
    ],
    immediateFixes: [
      'Stop drive, engage LOTO and conveyor holdback brake',
      'Replace saturated desiccant breather and verify open vent channel',
      'Clean thick dust/product buildup off the GearboxHousing walls',
      'Drain excess oil or perform full ISO VG 220 EP oil change if oxidized/foamy'
    ],
    affectedComponentKey: 'OilSumpBreather',
    openInXray: false,
    openExploded: true,
    requiredPpe: ['Safety Glasses', 'Nitrile Gloves', 'Heat-Resistant Gloves'],
    requiredTools: ['LOTO Kit', 'IR Thermometer', 'Oil Drain Pan', 'Sample Jar'],
    safetyWarning: 'Confirm conveyor brake is locked and oil cools below 50 °C before pulling drain plugs.',
    estimatedMinutes: 25,
    whenToEscalate: 'If sump overheats with fresh oil at proper level and clear breather, inspect gear mesh contact and bearings.',
    recommendedProcedureCode: 'PROC-GBX-WEAR-01'
  },
  {
    guideCode: 'GUIDE-GBX-GEAR-WEAR',
    machineId: 'MACHINE-004',
    category: 'Power Transmission & Gearboxes',
    faultType: 'EXCESSIVE_VIBRATION',
    severity: 'CRITICAL',
    title: 'Gear Tooth Pitting, Spalling & Vibration',
    summary: 'Vibration exceeds 4.2 mm/s with gear-mesh whine or metallic flakes on the magnetic drain plug.',
    symptoms: [
      'Vibration above 4.2 mm/s RMS peaking at gear mesh frequency',
      'Rhythmic clunking or howling sound under conveyor load',
      'Steel flakes or heavy gray paste on magnetic drain plug'
    ],
    likelyCauses: [
      'Fatigue pitting or spalling on Stage-1 pinion or HelicalBullGear teeth',
      'Excessive backlash (> 0.18 mm) from bearing wear',
      'Lubrication film breakdown from water ingress or low oil',
      'Shock loading from conveyor jams or abrupt starts'
    ],
    quickChecks: [
      'Draw a 100 ml oil sample to check for water emulsion or steel shimmer',
      'Inspect magnetic drain plug fuzz volume (fine paste vs. jagged chips)',
      'Record vibration across input, intermediate, and output bearing covers'
    ],
    immediateFixes: [
      'Apply LOTO and lock the inclined conveyor mechanical brake',
      'Wipe top hatch clean, unbolt inspection cover, and inspect gear teeth with borescope',
      'Check tooth contact footprint with Prussian Blue (> 85% face width)',
      'Measure backlash with dial indicator (target 0.12–0.18 mm)'
    ],
    affectedComponentKey: 'HelicalBullGear',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Safety Goggles', 'Nitrile Gloves', 'Hearing Protection', 'Safety Shoes'],
    requiredTools: ['Borescope Camera', 'Dial Indicator', 'LOTO Kit', 'Prussian Blue Dye'],
    safetyWarning: 'NEVER reach into the open gearbox hatch while the conveyor belt holds inclined tension.',
    estimatedMinutes: 55,
    whenToEscalate: 'Any cracked, broken, or heavily spalled gear tooth requires immediate shutdown and gearset replacement.',
    recommendedProcedureCode: 'PROC-GBX-WEAR-01'
  },
  {
    guideCode: 'GUIDE-GBX-SEAL-LEAK',
    machineId: 'MACHINE-004',
    category: 'Power Transmission & Gearboxes',
    faultType: 'LEAKAGE',
    severity: 'WARNING',
    title: 'Double-Lip Shaft Oil Seal Weepage',
    summary: 'EP gear oil seeps around input or output shaft journals, risking low sump level and contamination.',
    symptoms: [
      'Wet oil ring or dust-caked sludge around input/output shaft exit',
      'Slow drop in oil sight glass level over days',
      'Oil drips beneath coupling or drive head frame'
    ],
    likelyCauses: [
      'Worn or heat-hardened Viton double-lip oil seal',
      'Abrasive dust grooving on the shaft seal track',
      'Pressurized crankcase from a blocked OilSumpBreather',
      'Radial shaft play from failing tapered roller bearings'
    ],
    quickChecks: [
      'Check OilSumpBreather FIRST — pressure buildup forces oil out even good seals',
      'Clean journal dry, run 10 min, and verify exact leak path (seal lip vs. split seam)',
      'Measure radial lift on output shaft to rule out bearing wear'
    ],
    immediateFixes: [
      'Apply LOTO, engage conveyor brake, and clear breather vent first',
      'Pull coupling hub to expose the leaking OilSeals housing',
      'Extract worn double-lip seal cleanly without scratching the shaft journal',
      'Pack new Viton seal cavity with lithium EP2 grease and seat squarely with a driver'
    ],
    affectedComponentKey: 'OilSeals',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Safety Glasses', 'Nitrile Gloves', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'Seal Puller & Driver', 'Gear Puller', 'EP2 Grease'],
    safetyWarning: 'Do not hammer directly on seals or bearings — use a proper seal driver to prevent cocking.',
    estimatedMinutes: 40,
    whenToEscalate: 'If shaft seal track has a deep fingernail-catching groove, install a Speedi-Sleeve or replace shaft.',
    recommendedProcedureCode: 'PROC-GBX-WEAR-01'
  },
  {
    guideCode: 'GUIDE-GBX-OVERLOAD',
    machineId: 'MACHINE-004',
    category: 'Power Transmission & Gearboxes',
    faultType: 'MECHANICAL_OVERLOAD',
    severity: 'WARNING',
    title: 'Output Shaft Torque Overload / Jammed Conveyor',
    summary: 'Output torque exceeds 240 Nm due to conveyor obstruction, seized idler, or product pile-up.',
    symptoms: [
      'Torque reading sustained above 240 Nm',
      'Drive motor current near trip limit and RPM dropping below 1380',
      'Hot input coupling spider or gearbox case whine'
    ],
    likelyCauses: [
      'Jammed material, chute blockage, or misaligned conveyor belt',
      'Seized head pulley pillow-block bearing downstream',
      'Over-tensioned conveyor belt increasing radial shaft load',
      'Backstop/holdback brake dragging partially engaged'
    ],
    quickChecks: [
      'Walk conveyor line to visually inspect for belt tracking rub or material jams',
      'Check if mechanical holdback brake released completely',
      'Verify downstream head pulley bearings are not overheating'
    ],
    immediateFixes: [
      'Stop conveyor, apply LOTO, and clear all jammed material or belt obstructions',
      'Inspect OutputShaft keyway and coupling spider for torsional deformation',
      'Verify output torque returns below 240 Nm during a 5-minute monitored restart',
      'Check oil sight glass and log event in maintenance history'
    ],
    affectedComponentKey: 'OutputShaft',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Hard Hat', 'Safety Glasses', 'Heavy Work Gloves', 'Safety Shoes'],
    requiredTools: ['LOTO Kit', 'Torque Wrench', 'IR Thermometer', 'Belt Tension Gauge'],
    safetyWarning: 'Clear all personnel from conveyor line D before restarting after removing a jam.',
    estimatedMinutes: 30,
    whenToEscalate: 'If torque spikes recur with an unloaded belt, pull inspection cover to inspect gears and bearings.',
    recommendedProcedureCode: 'PROC-GBX-WEAR-01'
  },
  {
    guideCode: 'GUIDE-GBX-BEARING-PLAY',
    machineId: 'MACHINE-004',
    category: 'Power Transmission & Gearboxes',
    faultType: 'BEARING_WEAR',
    severity: 'WARNING',
    title: 'Tapered Bearing Noise & Axial End-Play',
    summary: 'Input, intermediate, or output tapered roller bearings show excessive axial play (> 0.05 mm) or rumbling.',
    symptoms: [
      'Axial end-play on shaft exceeds 0.05 mm on dial indicator',
      'Localized heating at bearing end covers (> 75 °C)',
      'Low-frequency rumble changing tone with load reversal'
    ],
    likelyCauses: [
      'Water or metallic contamination degrading carburized bearing races',
      'Incorrect bearing preload shim stack after prior overhaul',
      'Misaligned motor-to-gearbox coupling loading input bearings',
      'Normal fatigue end-of-life under high axial helical thrust'
    ],
    quickChecks: [
      'Scan all 4 bearing covers with IR thermometer and compare symmetry',
      'Check coupling alignment between drive motor and InputPinion shaft',
      'Look for bronze/brass cage particles or milky water in oil sample'
    ],
    immediateFixes: [
      'Apply LOTO and lock conveyor mechanical brake',
      'Mount dial indicator on OutputShaft / InputPinion end and measure axial play',
      'Check bearing cover bolt torques and look for shim leakage',
      'Drain contaminated oil, replace worn tapered bearings, and set preload shims'
    ],
    affectedComponentKey: 'TaperedBearings',
    openInXray: true,
    openExploded: true,
    requiredPpe: ['Hearing Protection', 'Safety Glasses', 'Nitrile Gloves', 'Safety Shoes'],
    requiredTools: ['Dial Indicator & Mag Base', 'LOTO Kit', 'Bearing Puller', 'Torque Wrench'],
    safetyWarning: 'Never reuse a removed tapered roller bearing cone or cup once pulled from its shaft seat.',
    estimatedMinutes: 50,
    whenToEscalate: 'Escalate for full split-housing overhaul if axial play exceeds 0.12 mm or steel spalls appear in sump.',
    recommendedProcedureCode: 'PROC-GBX-WEAR-01'
  },
  ...EXPANDED_TROUBLESHOOT_GUIDES
];

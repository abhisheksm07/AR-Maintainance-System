/**
 * Complete reference catalog for all 18 procedural 3D XR maintenance tools
 * used across IndusXR's 50 problem animations and 10 guided procedures.
 */

export const TOOLS_CATALOG = [
  { id: 'BreakerUnit', name: 'MCC Isolator Breaker & Fuse Kit', category: 'Safety & LOTO', isNew: false, spec: '415 V AC · 3-phase', usage: 'Switch feeder OFF/ON and swap blown phase fuse cartridges during electrical isolation.', safety: 'Always apply LOTO padlock after switching OFF.' },
  { id: 'LotoPadlock', name: 'Red LOTO Padlock & Danger Tag', category: 'Safety & LOTO', isNew: false, spec: 'OSHA 1910.147 compliant', usage: 'Physically lock out breakers and valves with personal technician tag before opening housings.', safety: 'Only the tag owner may remove the padlock.' },
  { id: 'Multimeter', name: 'CAT IV Digital Multimeter', category: 'Electrical & Diagnostics', isNew: false, spec: '0–1000 V AC/DC · Diode test', usage: 'Verify zero energy (415 V → 0.0 V AC), check phase balance, solenoid coils, and rotating diodes.', safety: 'Test meter on known live source before & after.' },
  { id: 'InsulationTester', name: 'Megger Insulation Tester', category: 'Electrical & Diagnostics', isNew: true, spec: '500/1000 V · 0.1–500 MΩ', usage: 'Measure stator winding insulation resistance to catch damp or shorted coils (>250 MΩ OK).', safety: 'De-energize and discharge windings before testing.' },
  { id: 'IrThermometer', name: 'IR Thermal Thermometer Gun', category: 'Electrical & Diagnostics', isNew: false, spec: '-30 to +400 °C · Laser spot', usage: 'Pinpoint overheating frames, bearings, volutes, oil sumps, aftercoolers, and bonnet flanges.', safety: 'Never point laser directly into eyes.' },
  { id: 'VibrationAnalyzer', name: 'FFT Vibration Analyzer + Piezo Puck', category: 'Electrical & Diagnostics', isNew: true, spec: 'ISO 10816 · mm/s RMS', usage: 'Magnetically mounts on bearing caps, housings, and flanges to diagnose wear, cavitation, surge, and chatter.', safety: 'Keep sensor cable clear of rotating shafts.' },
  { id: 'DiagnosticProbe', name: 'Laser Shaft Alignment Tool', category: 'Precision Measurement', isNew: false, spec: '±0.02 mm concentricity', usage: 'Align coupled motor, pump, gearbox, and alternator shafts to eliminate torque overload.', safety: 'Isolate drive before strapping laser brackets.' },
  { id: 'DialIndicator', name: 'Dial Test Indicator & Plunger', category: 'Precision Measurement', isNew: false, spec: '0.01 mm resolution', usage: 'Measure axial end-play, gear tooth backlash, rotor runout, and turbocharger shaft play.', safety: 'Mount magnetic base rigidly on clean machined face.' },
  { id: 'FeelerGaugeSet', name: 'Precision Feeler Gauge Set', category: 'Precision Measurement', isNew: true, spec: '0.05–1.00 mm blades', usage: 'Check rotor air gap, pump wear-ring clearance, plate pack dimension A, and valve seat contact.', safety: 'Avoid bending thin blades; wipe clean after oil contact.' },
  { id: 'BeltTensionGauge', name: 'Belt Tension & Deflection Gauge', category: 'Precision Measurement', isNew: true, spec: '0–25 mm deflection', usage: 'Verify V-belt and coupling deflection so compressor and alternator drives run slip-free.', safety: 'Always remove belt guard with drive locked out.' },
  { id: 'PressureGauge', name: 'Digital/Bourdon Pressure Gauge', category: 'Hydraulic & Fluid', isNew: false, spec: '0–16 bar · Brass hex tap', usage: 'Mount flush on flanges/ports to bleed trapped pressure (0.0 bar) and confirm nominal head/boost.', safety: 'Stand clear of vent jets while bleeding hot fluids.' },
  { id: 'OilServiceKit', name: 'Oil Drain Pan & Refill Kit', category: 'Hydraulic & Fluid', isNew: false, spec: 'ISO VG 46 / 68 / 220', usage: 'Drain degraded or coked oil and refill sumps, hydraulic tanks, and CHRA oil galleries to spec.', safety: 'Use nitrile gloves & spill tray for hot oil.' },
  { id: 'GreaseGun', name: 'Pistol-Grip Grease Gun', category: 'Hydraulic & Fluid', isNew: true, spec: 'Lithium EP2 / Anti-seize', usage: 'Relubricate bearings, seal lip cavities, valve ACME stem threads, and carrying bars.', safety: 'Do not over-grease shielded bearings.' },
  { id: 'TorqueWrench', name: 'Calibrated Ratcheting Torque Wrench', category: 'Mechanical Service', isNew: false, spec: '10–350 Nm · Click ring', usage: 'Loosen and star-pattern torque end shields, cover bolts, gland nuts, mounts, and tie bolts.', safety: 'Reset wrench scale to lowest setting after use.' },
  { id: 'BearingPuller', name: '2-Jaw Bearing & Hub Puller', category: 'Mechanical Service', isNew: false, spec: 'Hardened steel jaws', usage: 'Extract cooling fans, coupling hubs, and worn bearings coaxially without hammering shafts.', safety: 'Wear safety glasses during loaded extraction.' },
  { id: 'SealSwapKit', name: 'Seal, Gasket & Packing Swap Kit', category: 'Mechanical Service', isNew: false, spec: 'SiC / Viton / EPDM / Graphite', usage: 'Guided replacement: slide worn ring out, align translucent green seating ghost, seat fresh seal.', safety: 'Lubricate elastomer seals lightly before seating.' },
  { id: 'AirNozzle', name: 'Compressed Air Nozzle & Wand', category: 'Cleaning & Descaling', isNew: false, spec: '< 2.0 bar regulated air', usage: 'Blow lint, dust, and debris from cooling fins, breathers, intake filters, and stem threads.', safety: 'Keep regulated below 2 bar; wear eye protection.' },
  { id: 'UltrasonicCleanerWand', name: 'CIP / Ultrasonic Descaling Lance', category: 'Cleaning & Descaling', isNew: true, spec: 'Flat-fan spray nozzle', usage: 'Wash fouled PHE plates, clogged aftercoolers, valve spools, oil ducts, and inlet strainers.', safety: 'Wear chemical splash goggles & nitrile gloves.' }
];

export const TOOL_CATEGORIES = [
  'All',
  'Safety & LOTO',
  'Electrical & Diagnostics',
  'Precision Measurement',
  'Hydraulic & Fluid',
  'Mechanical Service',
  'Cleaning & Descaling'
];

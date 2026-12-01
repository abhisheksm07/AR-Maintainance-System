export const OVERHEAT_PROCEDURE_DATA = {
  procedureCode: 'PROC-MTR-OVERHEAT-01',
  machineId: 'MACHINE-001',
  faultType: 'OVERHEATING',
  title: 'Electric Induction Motor Overheating Diagnosis & Cooling Recovery',
  estimatedMinutes: 45,
  requiredTools: [
    'Lockout/Tagout (LOTO) Padlock & Danger Tag Kit',
    'CAT IV 1000V Digital Multimeter (Calibrated)',
    '10mm & 13mm Insulated Torque Socket Set (2–25 Nm)',
    'Infrared (IR) Thermal Thermometer',
    'Regulated Dry Compressed Air (< 2 bar) & Soft Bristle Brush',
    '2-Jaw Bearing & Fan Impeller Puller'
  ],
  steps: [
    {
      stepNumber: 1,
      title: 'Power Isolation & Lockout/Tagout (LOTO) Verification',
      instructions:
        'Open the main 415V 3-phase isolator breaker, apply personal LOTO padlock & tag, unbolt the Terminal Box cover, and verify zero-energy state across all phases.',
      detailedSteps: [
        'Notify control room operator and switch the VFD/MCC feeder to OFF.',
        'Open the upstream 415V MCC isolator breaker and attach your personal LOTO padlock + signed Danger Tag.',
        'Attempt a local start-button bump test to confirm the motor cannot be energized.',
        'Remove the 4 M6 Terminal Box cover bolts and inspect U1/V1/W1 lugs for thermal discoloration.',
        'Using a CAT IV multimeter (prove-test-prove), measure L1-L2, L2-L3, L3-L1, and each phase to PE ground.'
      ],
      dos: [
        'Test your multimeter on a known live source before and after checking the motor terminals.',
        'Apply your own personal padlock and write your badge ID and timestamp on the LOTO tag.'
      ],
      donts: [
        'Never rely solely on the HMI or control switch; always isolate at the physical MCC breaker.',
        'Never touch terminal lugs or motor frame before confirming 0.0 V AC on all phases.'
      ],
      requiredPpe: ['Arc-Flash Insulated Gloves (Class 0)', 'Safety Glasses', 'FR Coveralls'],
      expectedMeasurement: '0.0 V AC (Phase-to-Phase & Phase-to-Ground)',
      safetyPrecautions:
        'MANDATORY LOTO GATE: Do not touch motor frame or terminal lugs until zero-energy state (0.0 V AC) is verified.',
      isSafetyCritical: true,
      associatedComponentKey: 'TerminalBox',
      animationTrigger: 'OPEN_TERMINAL_BOX'
    },
    {
      stepNumber: 2,
      title: 'Cooling Fan & Cowl Airflow Inspection',
      instructions:
        'Inspect the rear fan cowl intake grille and Cooling Fan blades for dust blockage, cracked blades, or hub slippage on the shaft.',
      detailedSteps: [
        'Measure ambient air intake temperature at the rear cowl with the IR thermometer.',
        'Check the perforated intake grille for lint, oil mist buildup, or debris obstructing airflow.',
        'Visually inspect Cooling Fan blades through the grille for missing fins or cracks.',
        'Verify the motor casing temperature has cooled below 45°C before disassembly.'
      ],
      dos: [
        'Document the initial clogged condition with a photo or inspection note for root-cause tracking.',
        'Confirm the rotor shaft has come to a complete mechanical stop.'
      ],
      donts: [
        'Do not insert fingers or metallic probes through the intake grille while inspecting.',
        'Do not skip checking intake airflow clearance (minimum 150 mm from adjacent walls).'
      ],
      requiredPpe: ['Safety Glasses', 'Cut-Resistant Gloves'],
      expectedMeasurement: 'Casing < 45°C & >= 80% unobstructed grille area',
      safetyPrecautions: 'Ensure shaft is completely stationary and cool (< 45°C) before removing fan cowl bolts.',
      isSafetyCritical: false,
      associatedComponentKey: 'CoolingFan',
      animationTrigger: 'HIGHLIGHT_COOLING_FAN'
    },
    {
      stepNumber: 3,
      title: 'Cooling Fan Cowl & Impeller Removal',
      instructions:
        'Unfasten the 4 M6 cowl bolts, slide the cowl backward along the shaft axis, release the retaining circlip, and extract the Cooling Fan impeller.',
      detailedSteps: [
        'Loosen and remove the 4 M6 fan cowl mounting bolts using a 10mm socket; place bolts in a magnetic tray.',
        'Slide the fan cowl straight back along the NDE shaft axis without bending the sheet metal.',
        'Use external circlip pliers to remove the shaft retaining snap-ring.',
        'Mount a 2-jaw puller evenly on the impeller hub and extract the Cooling Fan smoothly.'
      ],
      dos: [
        'Use a proper 2-jaw puller centered on the shaft dimple to extract the fan hub.',
        'Keep the shaft key and retaining circlip together in a labeled parts tray.'
      ],
      donts: [
        'Do not strike the shaft radially or pry against the cast-iron cooling fins with a screwdriver.',
        'Do not reuse a stretched or deformed retaining circlip.'
      ],
      requiredPpe: ['Safety Glasses', 'Mechanic Gloves'],
      expectedMeasurement: 'Zero shaft runout or keyway burrs',
      safetyPrecautions: 'Use a bearing/fan puller; never strike the shaft radially with a steel hammer.',
      isSafetyCritical: false,
      associatedComponentKey: 'CoolingFan',
      animationTrigger: 'REMOVE_COOLING_FAN'
    },
    {
      stepNumber: 4,
      title: 'Internal Stator, Rotor & Bearing Inspection',
      instructions:
        'Enable X-Ray / Exploded view to inspect Stator winding insulation discoloration, Rotor air-gap uniformity, and DE/NDE Bearing grease condition.',
      detailedSteps: [
        'Enable X-Ray or Exploded View in the 3D Twin to locate internal inspection points.',
        'Inspect Stator end-windings for darkened varnish, brittle insulation, or burnt odor.',
        'Check Rotor squirrel-cage bars and air-gap for any signs of rotor-to-stator rub marks.',
        'Inspect Drive-End (DE) and Non-Drive-End (NDE) Bearings for dry, blackened, or metal-contaminated grease.'
      ],
      dos: [
        'Measure phase winding resistances (U-V, V-W, W-U) to confirm balanced impedance (< 2% variance).',
        'Listen for rough bearing rumble while rotating the shaft slowly by hand.'
      ],
      donts: [
        'Do not over-grease sealed bearings or mix incompatible grease thickeners.',
        'Do not ignore localized hot-spots or charred stator slot wedges.'
      ],
      requiredPpe: ['Safety Goggles', 'Nitrile/Mechanic Gloves'],
      expectedMeasurement: 'Phase resistance balance < 2% variance; smooth hand rotation',
      safetyPrecautions: 'Wear safety goggles when inspecting internal air channels and bearing housings.',
      isSafetyCritical: false,
      associatedComponentKey: 'Stator',
      animationTrigger: 'EXPLODE_INTERNAL_CORE'
    },
    {
      stepNumber: 5,
      title: 'Cleaning Cooling Fins or Replacing Damaged Fan',
      instructions:
        'Clear blocked Motor Casing cooling ribs with low-pressure dry air (< 2 bar). Install a new Cooling Fan impeller if blades are cracked or deformed.',
      detailedSteps: [
        'Brush packed dust and debris out of all longitudinal Motor Casing cooling ribs using a soft bristle brush.',
        'Blow out remaining fine dust along the rib channels using regulated dry air (< 2 bar).',
        'Wipe down the casing exterior and Terminal Box gasket seating surface.',
        'Inspect the replacement (or cleaned) Cooling Fan impeller for balance and intact keyway.'
      ],
      dos: [
        'Regulate compressed air strictly below 2 bar and direct airflow away from bearing seals.',
        'Replace the Cooling Fan immediately if even a single blade is cracked or missing.'
      ],
      donts: [
        'Never use high-pressure (> 2 bar) air or water jets near bearing seals or stator windings.',
        'Never use metal wire brushes that strip anti-corrosion paint from cooling fins.'
      ],
      requiredPpe: ['N95 Dust Mask', 'Safety Goggles', 'Hearing Protection'],
      expectedMeasurement: 'Air pressure < 2.0 bar; 100% clear cooling fin channels',
      safetyPrecautions: 'Wear N95 dust mask and eye protection during compressed air cleaning.',
      isSafetyCritical: false,
      associatedComponentKey: 'MotorCasing',
      animationTrigger: 'CLEAN_AND_REPLACE_FAN'
    },
    {
      stepNumber: 6,
      title: 'Reassembly & Fastener Torque Verification',
      instructions:
        'Seat the Cooling Fan onto the shaft keyway, secure the circlip, reinstall the fan cowl, and torque Terminal Box cover bolts to 8 Nm.',
      detailedSteps: [
        'Align the Cooling Fan hub with the shaft keyway and press it home evenly until seated.',
        'Install the retaining circlip into the shaft groove and verify it snaps fully into place.',
        'Reinstall the fan cowl and torque the 4 M6 cowl bolts to 8 Nm in a cross-pattern.',
        'Rotate the Drive-End Shaft manually by hand to confirm smooth, rub-free rotation.',
        'Inspect Terminal Box IP55 rubber gasket and torque cover bolts to 8 Nm.'
      ],
      dos: [
        'Use a calibrated torque wrench (8 Nm for M6 bolts) and mark torqued bolts with a paint pen.',
        'Verify the Terminal Box gasket is seated cleanly for IP55 dust/moisture protection.'
      ],
      donts: [
        'Do not power the motor if any fan blade scrapes the cowl during manual hand rotation.',
        'Do not leave loose tools, rags, or hardware near the coupling or fan intake.'
      ],
      requiredPpe: ['Safety Glasses', 'Mechanic Gloves'],
      expectedMeasurement: 'M6 Bolts: 8.0 Nm; Zero mechanical rubbing on hand spin',
      safetyPrecautions: 'Rotate shaft manually by hand to verify zero mechanical rubbing before energizing.',
      isSafetyCritical: false,
      associatedComponentKey: 'Shaft',
      animationTrigger: 'REASSEMBLE_MOTOR'
    },
    {
      stepNumber: 7,
      title: 'Final Inspection & Controlled Test Run',
      instructions:
        'Remove LOTO lock, energize motor under no-load for 5 minutes, and confirm casing temperature stabilizes below 65°C and vibration remains under 2.8 mm/s.',
      detailedSteps: [
        'Clear all personnel from the rotating shaft and coupling perimeter.',
        'Remove personal LOTO padlock & Danger Tag and restore the 415V MCC isolator.',
        'Start the motor under no-load and observe initial current draw and rotation direction.',
        'Monitor live telemetry for 5 minutes: confirm Temperature < 65°C, Vibration < 2.8 mm/s, and RPM ~1480.'
      ],
      dos: [
        'Verify rotation direction matches the directional arrow cast onto the Motor Casing.',
        'Record final stabilized temperature, vibration, and RPM in the maintenance audit log.'
      ],
      donts: [
        'Never stand in line with the rotating shaft coupling or fan cowl during initial start-up.',
        'Never leave the motor unattended if temperature rises above 75°C or vibration exceeds 4.5 mm/s.'
      ],
      requiredPpe: ['Safety Glasses', 'Hearing Protection', 'Safety Shoes'],
      expectedMeasurement: 'Temp < 65.0 °C | Vibration < 2.8 mm/s | Speed ~1480 RPM',
      safetyPrecautions: 'MANDATORY TEST GATE: Stand clear of rotating shaft coupling during initial energization.',
      isSafetyCritical: true,
      associatedComponentKey: 'Bearings',
      animationTrigger: 'RUN_NOMINAL_TEST'
    }
  ]
};

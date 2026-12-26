import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import {
  getApiErrorMessage,
  getApiErrorStatus,
  machinesApi,
  type CreateMachinePayload
} from '../../../src/api';
import { useAuth } from '../../../src/state';
import { colors, fonts, radii, spacing, type } from '../../../src/theme';
import { AdminOnlyNotice } from '../../../src/ui/admin';
import {
  BackButton,
  Card,
  ErrorBanner,
  PageHeader,
  PrimaryButton,
  Screen,
  SegmentedControl,
  TextField
} from '../../../src/ui/base';

const CATEGORY_OPTIONS = [
  { label: 'Electric Motors', value: 'Electric Motors' },
  { label: 'Pumps & Compressors', value: 'Pumps & Compressors' },
  { label: 'CNC Spindles', value: 'CNC Spindles' }
];

const BASELINE_COMPONENTS: CreateMachinePayload['components'] = [
  {
    componentKey: 'MotorCasing',
    name: 'Motor Casing',
    partNumber: 'CSG-02',
    description: 'Cast aluminum frame'
  },
  {
    componentKey: 'Stator',
    name: 'Stator Windings',
    partNumber: 'STR-02',
    description: '3-phase copper stator'
  },
  {
    componentKey: 'Rotor',
    name: 'Rotor Assembly',
    partNumber: 'RTR-02',
    description: 'Balanced squirrel-cage rotor'
  },
  {
    componentKey: 'Shaft',
    name: 'Drive Shaft',
    partNumber: 'SHF-02',
    description: 'Alloy steel shaft'
  },
  {
    componentKey: 'Bearings',
    name: 'Ball Bearings',
    partNumber: 'BRG-02',
    description: 'Sealed DE/NDE bearings'
  },
  {
    componentKey: 'CoolingFan',
    name: 'Cooling Fan',
    partNumber: 'FAN-02',
    description: 'Rear radial cooling fan'
  },
  {
    componentKey: 'TerminalBox',
    name: 'Terminal Box',
    partNumber: 'TBX-02',
    description: 'IP55 terminal enclosure'
  }
];

function parsePositiveNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  return numeric;
}

export default function AdminRegisterScreen() {
  const router = useRouter();
  const { isAdmin } = useAuth();

  const [machineId, setMachineId] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Electric Motors');
  const [modelNumber, setModelNumber] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [location, setLocation] = useState('');
  const [ratedPowerKw, setRatedPowerKw] = useState('7.5');
  const [voltageV, setVoltageV] = useState('415');
  const [ratedRpm, setRatedRpm] = useState('2900');
  const [temperatureMaxC, setTemperatureMaxC] = useState('75');
  const [vibrationMaxMmS, setVibrationMaxMmS] = useState('4.5');
  const [torqueMaxNm, setTorqueMaxNm] = useState('45');

  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const clearError = (field: string) => {
    setErrors((previous) => (previous[field] ? { ...previous, [field]: undefined } : previous));
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/admin');
  };

  const handleSubmit = async () => {
    if (submitting) return;
    const nextErrors: Record<string, string | undefined> = {};
    if (!machineId.trim()) nextErrors.machineId = 'Machine ID is required.';
    if (!name.trim()) nextErrors.name = 'Machine name is required.';
    if (!category.trim()) nextErrors.category = 'Category is required.';
    if (!modelNumber.trim()) nextErrors.modelNumber = 'Model number is required.';

    const power = parsePositiveNumber(ratedPowerKw);
    const voltage = parsePositiveNumber(voltageV);
    const rpm = parsePositiveNumber(ratedRpm);
    const temp = parsePositiveNumber(temperatureMaxC);
    const vibration = parsePositiveNumber(vibrationMaxMmS);
    const torque = parsePositiveNumber(torqueMaxNm);

    if (power === null) nextErrors.ratedPowerKw = 'Enter a rated power greater than 0.';
    if (voltage === null) nextErrors.voltageV = 'Enter a voltage greater than 0.';
    if (rpm === null) nextErrors.ratedRpm = 'Enter a rated speed greater than 0.';
    if (temp === null) nextErrors.temperatureMaxC = 'Enter a max temperature greater than 0.';
    if (vibration === null) nextErrors.vibrationMaxMmS = 'Enter a max vibration greater than 0.';
    if (torque === null) nextErrors.torqueMaxNm = 'Enter a max torque greater than 0.';

    setErrors(nextErrors);
    setFormError(null);
    if (Object.values(nextErrors).some(Boolean)) return;

    const payload: CreateMachinePayload = {
      machineId: machineId.trim().toUpperCase(),
      name: name.trim(),
      category: category.trim(),
      modelNumber: modelNumber.trim(),
      manufacturer: manufacturer.trim(),
      location: location.trim(),
      specifications: {
        ratedPowerKw: power as number,
        voltageV: voltage as number,
        frequencyHz: 50,
        ratedRpm: rpm as number,
        insulationClass: 'Class F',
        ipRating: 'IP55'
      },
      components: BASELINE_COMPONENTS,
      sensorConfig: {
        mode: 'SIMULATED',
        thresholds: {
          temperatureMaxC: temp as number,
          vibrationMaxMmS: vibration as number,
          torqueMaxNm: torque as number
        }
      }
    };

    setSubmitting(true);
    try {
      const { machine } = await machinesApi.create(payload);
      const targetId = machine?.machineId || payload.machineId;
      router.replace(`/(app)/machines/${targetId}`);
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        'Unable to register the machine. Admin access and a valid payload are required.'
      );
      if (getApiErrorStatus(error) === 409) {
        setErrors((previous) => ({ ...previous, machineId: message }));
      } else {
        setFormError(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!isAdmin) {
    return (
      <Screen testID="admin-register-denied-screen">
        <BackButton onPress={goBack} label="Back" />
        <AdminOnlyNotice />
      </Screen>
    );
  }

  return (
    <Screen testID="admin-register-screen">
      <BackButton onPress={goBack} label="Admin console" testID="register-back" />
      <PageHeader
        eyebrow="ADMIN ONLY"
        title="Register a new machine"
        subtitle="Creates the machine record with baseline components, specs, sensor thresholds, and a linked preventive procedure."
      />

      {formError ? <ErrorBanner message={formError} /> : null}

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Asset identity</Text>
        <TextField
          label="Unique machine ID"
          value={machineId}
          onChangeText={(value) => {
            setMachineId(value);
            clearError('machineId');
          }}
          placeholder="MACHINE-002"
          autoCapitalize="characters"
          autoCorrect={false}
          error={errors.machineId}
          testID="register-machine-id"
          returnKeyType="next"
        />
        <TextField
          label="Machine name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            clearError('name');
          }}
          placeholder="Coolant Pump Motor"
          autoCapitalize="words"
          autoCorrect={false}
          error={errors.name}
          testID="register-name"
          returnKeyType="next"
        />
        <View style={styles.categoryBlock}>
          <Text style={styles.fieldLabel}>Category</Text>
          <SegmentedControl
            options={CATEGORY_OPTIONS}
            value={category}
            onChange={setCategory}
          />
          {errors.category ? (
            <Text style={styles.fieldError} accessibilityRole="alert">
              {errors.category}
            </Text>
          ) : null}
        </View>
        <TextField
          label="Model number"
          value={modelNumber}
          onChangeText={(value) => {
            setModelNumber(value);
            clearError('modelNumber');
          }}
          placeholder="IND-MTR-7.5KW-2P"
          autoCapitalize="characters"
          autoCorrect={false}
          error={errors.modelNumber}
          testID="register-model"
          returnKeyType="next"
        />
        <TextField
          label="Manufacturer"
          value={manufacturer}
          onChangeText={setManufacturer}
          placeholder="Siemens"
          autoCapitalize="words"
          autoCorrect={false}
          testID="register-manufacturer"
          returnKeyType="next"
        />
        <TextField
          label="Plant location"
          value={location}
          onChangeText={setLocation}
          placeholder="Assembly Line B - Bay 03"
          autoCapitalize="words"
          autoCorrect={false}
          testID="register-location"
          returnKeyType="next"
        />
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Electrical &amp; mechanical specs</Text>
        <TextField
          label="Rated power (kW)"
          value={ratedPowerKw}
          onChangeText={(value) => {
            setRatedPowerKw(value);
            clearError('ratedPowerKw');
          }}
          placeholder="7.5"
          keyboardType="decimal-pad"
          error={errors.ratedPowerKw}
          testID="register-power"
        />
        <TextField
          label="Voltage (V)"
          value={voltageV}
          onChangeText={(value) => {
            setVoltageV(value);
            clearError('voltageV');
          }}
          placeholder="415"
          keyboardType="number-pad"
          error={errors.voltageV}
          testID="register-voltage"
        />
        <TextField
          label="Rated speed (RPM)"
          value={ratedRpm}
          onChangeText={(value) => {
            setRatedRpm(value);
            clearError('ratedRpm');
          }}
          placeholder="2900"
          keyboardType="number-pad"
          error={errors.ratedRpm}
          testID="register-rpm"
        />
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Telemetry thresholds</Text>
        <Text style={styles.sectionHint}>
          New assets start in simulated sensor mode. Threshold editing is not available in the app
          after registration.
        </Text>
        <TextField
          label="Max temperature (°C)"
          value={temperatureMaxC}
          onChangeText={(value) => {
            setTemperatureMaxC(value);
            clearError('temperatureMaxC');
          }}
          placeholder="75"
          keyboardType="decimal-pad"
          error={errors.temperatureMaxC}
          testID="register-temp"
        />
        <TextField
          label="Max vibration (mm/s)"
          value={vibrationMaxMmS}
          onChangeText={(value) => {
            setVibrationMaxMmS(value);
            clearError('vibrationMaxMmS');
          }}
          placeholder="4.5"
          keyboardType="decimal-pad"
          error={errors.vibrationMaxMmS}
          testID="register-vibration"
        />
        <TextField
          label="Max torque (Nm)"
          value={torqueMaxNm}
          onChangeText={(value) => {
            setTorqueMaxNm(value);
            clearError('torqueMaxNm');
          }}
          placeholder="45"
          keyboardType="decimal-pad"
          error={errors.torqueMaxNm}
          testID="register-torque"
        />
      </Card>

      <View style={styles.noteRow}>
        <ShieldCheck size={14} color={colors.muted} />
        <Text style={styles.noteText}>
          Baseline components and the preventive inspection procedure are created automatically.
          Duplicate machine IDs are rejected by the server.
        </Text>
      </View>

      <PrimaryButton
        title={submitting ? 'Registering machine...' : 'Register machine'}
        onPress={() => void handleSubmit()}
        loading={submitting}
        testID="register-submit"
        style={styles.submitButton}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionCard: {
    marginBottom: spacing.md,
    gap: spacing.md
  },
  sectionTitle: {
    ...type.section,
    fontSize: 16
  },
  sectionHint: {
    ...type.muted
  },
  categoryBlock: {
    gap: spacing.sm
  },
  fieldLabel: {
    ...type.label,
    color: colors.inkSoft
  },
  fieldError: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.red
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.xs
  },
  noteText: {
    ...type.muted,
    flex: 1,
    fontSize: 12
  },
  submitButton: {
    marginBottom: spacing.xl
  }
});

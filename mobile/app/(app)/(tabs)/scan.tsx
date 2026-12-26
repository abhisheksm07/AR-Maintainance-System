import React, { useCallback, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { Flashlight, QrCode, Settings } from 'lucide-react-native';
import {
  getApiErrorMessage,
  getApiErrorStatus,
  machinesApi
} from '../../../src/api';
import { parseMachineQr } from '../../../src/qr';
import { colors, fonts, radii, spacing, type } from '../../../src/theme';
import {
  Card,
  ErrorBanner,
  PageHeader,
  PrimaryButton,
  Screen,
  SecondaryButton,
  TextField
} from '../../../src/ui/base';

interface ScanFeedback {
  type: 'error' | 'success';
  message: string;
}

async function fireHaptic(kind: 'success' | 'error'): Promise<void> {
  try {
    await Haptics.notificationAsync(
      kind === 'success'
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Error
    );
  } catch {
    // Haptics are a courtesy and never block lookup.
  }
}

export default function ScanScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [attempted, setAttempted] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [manualId, setManualId] = useState('');
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [scanPaused, setScanPaused] = useState(false);
  const scanLockedRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      scanLockedRef.current = false;
      setScanPaused(false);
      setFeedback(null);
      return () => {
        scanLockedRef.current = true;
      };
    }, [])
  );

  const enableCamera = async () => {
    setAttempted(true);
    setFeedback(null);
    try {
      let result = permission;
      if (!result?.granted) {
        result = await requestPermission();
      }
      if (result?.granted) {
        setCameraActive(true);
        setTorchOn(false);
      } else {
        setCameraActive(false);
        setFeedback({
          type: 'error',
          message: result?.canAskAgain === false
            ? 'Camera permission is blocked. Open device settings to allow camera access, or use manual lookup.'
            : 'Camera permission was not granted. You can try again or use manual lookup.'
        });
      }
    } catch {
      setAttempted(true);
      setCameraActive(false);
      setFeedback({
        type: 'error',
        message: 'Unable to request camera access right now. Use manual lookup or try again.'
      });
    }
  };

  const resolveMachine = async (raw: string) => {
    if (lookingUp || scanLockedRef.current) return;
    const trimmed = String(raw || '').trim();
    if (!trimmed) {
      setFeedback({ type: 'error', message: 'Scan a QR label or enter a machine ID first.' });
      return;
    }

    let machineId: string;
    try {
      machineId = parseMachineQr(trimmed);
    } catch (qrError) {
      setFeedback({
        type: 'error',
        message: qrError instanceof Error ? qrError.message : 'QR code is not a valid IndusXR label.'
      });
      await fireHaptic('error');
      return;
    }

    scanLockedRef.current = true;
    setScanPaused(true);
    setLookingUp(true);
    setFeedback(null);
    try {
      const { machine } = await machinesApi.get(machineId);
      setFeedback({ type: 'success', message: `Opening ${machine.machineId}...` });
      await fireHaptic('success');
      // Keep scanning paused until the screen regains focus so the same code
      // cannot fire two navigations in a row.
      router.push(`/(app)/machines/${machine.machineId}`);
    } catch (error) {
      scanLockedRef.current = false;
      setScanPaused(false);
      await fireHaptic('error');
      if (getApiErrorStatus(error) === 404) {
        setFeedback({
          type: 'error',
          message: getApiErrorMessage(error, `Machine ${machineId} was not found in the registry.`)
        });
      } else {
        setFeedback({
          type: 'error',
          message: getApiErrorMessage(error, 'Unable to look up that machine. Check your connection and try again.')
        });
      }
    } finally {
      setLookingUp(false);
    }
  };

  const handleBarcodeScanned = (result: { data: string }) => {
    if (scanLockedRef.current || lookingUp) return;
    void resolveMachine(result.data);
  };

  const denied = permission?.status === 'denied' || (attempted && !permission?.granted);
  const showCamera = cameraActive && permission?.granted === true;

  return (
    <Screen testID="scan-screen">
      <PageHeader
        eyebrow="NATIVE SCANNER"
        title="Scan a machine"
        subtitle="Open the exact asset record, live telemetry, guides, and procedures from its QR label."
      />

      <Card style={styles.valueCard}>
        <View style={styles.valueRow}>
          <View style={styles.valueIcon}>
            <QrCode size={18} color={colors.accentInk} />
          </View>
          <View style={styles.valueCopy}>
            <Text style={styles.valueTitle}>Why scan?</Text>
            <Text style={styles.valueText}>
              Scanning an IndusXR label resolves the machine through the backend before opening it,
              so a mistyped or unknown code never opens the wrong asset.
            </Text>
          </View>
        </View>
      </Card>

      {feedback ? (
        feedback.type === 'error' ? (
          <ErrorBanner message={feedback.message} />
        ) : (
          <View style={styles.successBanner} accessibilityLiveRegion="polite">
            <Text style={styles.successText}>{feedback.message}</Text>
          </View>
        )
      ) : null}

      {showCamera ? (
        <View style={styles.cameraCard}>
          <View style={styles.cameraShell}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torchOn}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={scanPaused ? undefined : handleBarcodeScanned}
            />
            <View pointerEvents="none" style={styles.viewfinderOverlay}>
              <View style={styles.viewfinderFrame} />
              <Text style={styles.viewfinderHint}>Align the QR label inside the frame</Text>
            </View>
          </View>
          <View style={styles.cameraControls}>
            <SecondaryButton
              title={torchOn ? 'Torch off' : 'Torch on'}
              onPress={() => setTorchOn((previous) => !previous)}
              testID="scan-torch"
              style={styles.torchButton}
            />
            <Text style={styles.cameraStatus}>
              {scanPaused ? 'Scanning paused...' : 'Scanning for QR labels'}
            </Text>
          </View>
          <View style={styles.torchHintRow}>
            <Flashlight size={13} color={colors.muted} />
            <Text style={styles.torchHint}>
              Torch is available on supported rear cameras.
            </Text>
          </View>
        </View>
      ) : denied ? (
        <Card style={styles.permissionCard} testID="scan-permission-denied">
          <View style={styles.permissionHeader}>
            <View style={[styles.valueIcon, styles.permissionIcon]}>
              <Settings size={18} color={colors.amber} />
            </View>
            <View style={styles.valueCopy}>
              <Text style={styles.valueTitle}>Camera access is off</Text>
              <Text style={styles.valueText}>
                IndusXR Field only uses the camera to read machine QR labels. Without camera access
                you can still open Settings to allow it, or type a machine ID below.
              </Text>
            </View>
          </View>
          <View style={styles.permissionActions}>
            {permission?.canAskAgain !== false ? (
              <PrimaryButton
                title="Try camera access again"
                onPress={() => void enableCamera()}
                testID="scan-retry-permission"
              />
            ) : null}
            <SecondaryButton
              title="Open Settings"
              onPress={() => {
                void Linking.openSettings().catch(() => {
                  setFeedback({
                    type: 'error',
                    message: 'Unable to open device settings. Open Settings manually and allow camera access.'
                  });
                });
              }}
              testID="scan-open-settings"
            />
          </View>
        </Card>
      ) : (
        <Card style={styles.permissionCard}>
          <View style={styles.permissionHeader}>
            <View style={styles.valueIcon}>
              <QrCode size={18} color={colors.accentInk} />
            </View>
            <View style={styles.valueCopy}>
              <Text style={styles.valueTitle}>Camera is requested only when you tap</Text>
              <Text style={styles.valueText}>
                Tap Enable camera to ask for permission. You can keep using manual lookup if you
                prefer not to grant camera access.
              </Text>
            </View>
          </View>
          <PrimaryButton
            title="Enable camera"
            onPress={() => void enableCamera()}
            testID="scan-enable-camera"
          />
        </Card>
      )}

      <Card style={styles.manualCard}>
        <Text style={styles.manualTitle}>Manual machine lookup</Text>
        <Text style={styles.manualText}>
          Enter the machine ID printed on the asset tag. Manual lookup works even when the camera is
          unavailable.
        </Text>
        <TextField
          label="Machine ID"
          value={manualId}
          onChangeText={setManualId}
          placeholder="MACHINE-001"
          autoCapitalize="characters"
          autoCorrect={false}
          testID="scan-manual-input"
          returnKeyType="go"
          onSubmitEditing={() => void resolveMachine(manualId)}
        />
        <PrimaryButton
          title="Open machine"
          onPress={() => void resolveMachine(manualId)}
          loading={lookingUp}
          disabled={!manualId.trim()}
          testID="scan-manual-submit"
        />
        <Text style={styles.manualHint}>
          Unknown or invalid IDs show a clear error and never navigate to a blank machine page.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  valueCard: {
    marginBottom: spacing.md,
    backgroundColor: colors.surface
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md
  },
  valueCopy: {
    flex: 1,
    gap: 3
  },
  valueIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  valueTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.ink
  },
  valueText: {
    ...type.bodySoft,
    color: colors.muted
  },
  successBanner: {
    backgroundColor: colors.greenSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md
  },
  successText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.green
  },
  permissionCard: {
    marginBottom: spacing.md,
    gap: spacing.md
  },
  permissionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md
  },
  permissionIcon: {
    backgroundColor: colors.amberSoft
  },
  permissionActions: {
    gap: spacing.sm
  },
  cameraCard: {
    marginBottom: spacing.md,
    gap: spacing.sm
  },
  cameraShell: {
    height: 300,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.ink
  },
  viewfinderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md
  },
  viewfinderFrame: {
    width: 208,
    height: 208,
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: colors.white
  },
  viewfinderHint: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.white,
    backgroundColor: 'rgba(23,21,18,0.55)',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    overflow: 'hidden'
  },
  cameraControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md
  },
  torchButton: {
    minWidth: 118
  },
  cameraStatus: {
    ...type.muted,
    flex: 1
  },
  torchHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  torchHint: {
    ...type.muted,
    fontSize: 11
  },
  manualCard: {
    gap: spacing.md
  },
  manualTitle: {
    ...type.section
  },
  manualText: {
    ...type.bodySoft,
    color: colors.muted
  },
  manualHint: {
    ...type.muted,
    fontSize: 12
  }
});

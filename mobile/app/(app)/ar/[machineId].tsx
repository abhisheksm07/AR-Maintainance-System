import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { ArrowLeft } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  getApiErrorMessage,
  machinesApi,
  type Machine,
  type MachineDetailResponse
} from '../../../src/api';
import { readCache } from '../../../src/state';
import { colors, fonts, radii, spacing, type } from '../../../src/theme';
import {
  BackButton,
  Card,
  ErrorBanner,
  LoadingState,
  PageHeader,
  PrimaryButton,
  Screen,
  SecondaryButton
} from '../../../src/ui/base';
import { MachineModelViewer } from '../../../src/ui/viewer';

interface CachedMachineBundle {
  detail: MachineDetailResponse;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function ControlChip({
  label,
  active = false,
  onPress,
  testID
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      testID={testID}
      style={({ pressed }) => [
        styles.chip,
        active ? styles.chipActive : null,
        pressed ? styles.chipPressed : null
      ]}
    >
      <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>{label}</Text>
    </Pressable>
  );
}

export default function MachineARScreen() {
  const router = useRouter();
  const { machineId } = useLocalSearchParams<{ machineId?: string }>();
  const normalizedId = String(machineId || '').trim().toUpperCase();

  const [permission, requestPermission] = useCameraPermissions();
  const [requestingCamera, setRequestingCamera] = useState(false);
  const [machine, setMachine] = useState<Machine | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  const [xray, setXray] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [modelScale, setModelScale] = useState(1);
  const [resetSignal, setResetSignal] = useState(0);
  const [selectedComponentKey, setSelectedComponentKey] = useState('');

  const permissionPromptedRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadMachine() {
      if (!normalizedId) {
        setLoading(false);
        setError('Machine ID is missing.');
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const detail = await machinesApi.get(normalizedId);
        if (cancelled) return;
        setMachine(detail.machine);
        setOffline(false);
      } catch (err) {
        if (cancelled) return;
        try {
          const cached = await readCache<CachedMachineBundle>(`machine.${normalizedId}`);
          if (cancelled) return;
          if (cached?.data?.detail?.machine) {
            setMachine(cached.data.detail.machine);
            setOffline(true);
            return;
          }
        } catch {
          // Fall through to the API error message.
        }
        if (cancelled) return;
        setError(getApiErrorMessage(err, 'Unable to load this machine for AR.'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadMachine();
    return () => {
      cancelled = true;
    };
  }, [normalizedId, retryToken]);

  // Opening this screen is an explicit request for the AR camera, so ask once.
  useEffect(() => {
    if (!permission || permission.granted || permissionPromptedRef.current) return;
    if (permission.canAskAgain === false) return;
    permissionPromptedRef.current = true;
    setRequestingCamera(true);
    void requestPermission()
      .catch(() => undefined)
      .finally(() => {
        if (mountedRef.current) setRequestingCamera(false);
      });
  }, [permission, requestPermission]);

  const goBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    if (normalizedId) router.replace(`/(app)/machines/${normalizedId}`);
    else router.replace('/(app)/(tabs)/machines');
  }, [normalizedId, router]);

  const requestCameraAccess = async () => {
    setRequestingCamera(true);
    try {
      await requestPermission();
    } catch {
      // The permission UI below explains the fallback state.
    } finally {
      if (mountedRef.current) setRequestingCamera(false);
    }
  };

  const cameraGranted = permission?.granted === true;

  if (!cameraGranted) {
    const blocked =
      permission !== null && permission !== undefined && permission.canAskAgain === false;
    return (
      <Screen testID="ar-permission-screen">
        <BackButton onPress={goBack} label="Machine" testID="ar-back" />
        <PageHeader
          eyebrow="MOBILE AR"
          title="Camera overlay AR"
          subtitle={
            normalizedId
              ? `${normalizedId} · place the interactive 3D model over the live rear camera`
              : 'Place the interactive 3D model over the live rear camera'
          }
        />
        <Card style={styles.permissionCard}>
          <Text style={styles.permissionTitle}>Camera access is needed for AR</Text>
          <Text style={styles.permissionText}>
            IndusXR Field uses the rear camera to show the real machine behind the 3D model. The
            overlay is a visual alignment preview, not depth-tracked ARCore.
          </Text>
          {permission === null || permission === undefined ? (
            <LoadingState label="Checking camera permission..." />
          ) : (
            <>
              {blocked ? (
                <Text style={styles.permissionWarning}>
                  Camera access is blocked for this app. Open device settings and allow camera
                  access, then return here.
                </Text>
              ) : (
                <Text style={styles.permissionHint}>
                  Allow camera access to start the live overlay. You can keep using the 3D model
                  and scan lookup without AR.
                </Text>
              )}
              {!blocked ? (
                <PrimaryButton
                  title={requestingCamera ? 'Requesting camera...' : 'Allow camera for AR'}
                  onPress={() => void requestCameraAccess()}
                  loading={requestingCamera}
                  testID="ar-enable-camera"
                />
              ) : null}
              {permission.status === 'denied' || blocked ? (
                <SecondaryButton
                  title="Open Settings"
                  onPress={() => {
                    void Linking.openSettings().catch(() => undefined);
                  }}
                  testID="ar-open-settings"
                />
              ) : null}
            </>
          )}
          <SecondaryButton
            title="Back to 3D view"
            onPress={goBack}
            testID="ar-back-to-3d"
          />
        </Card>
        <Text style={styles.permissionNote}>
          Camera permission is shared with QR scanning. AR mode is read-only and never modifies
          maintenance records.
        </Text>
      </Screen>
    );
  }

  const selectedComponent = machine?.components?.find(
    (component) => component.componentKey === selectedComponentKey
  );

  return (
    <View style={styles.root} testID="ar-screen">
      <SafeAreaView edges={['top']} style={styles.topBar}>
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Back to machine"
          testID="ar-back"
          style={styles.backButton}
        >
          <ArrowLeft size={18} color={colors.white} />
          <Text style={styles.backText}>Machine</Text>
        </Pressable>
        <Text style={styles.topTitle} numberOfLines={1}>
          {machine?.name || normalizedId || 'Machine'}
        </Text>
        <View style={styles.arPill}>
          <Text style={styles.arPillText}>AR</Text>
        </View>
      </SafeAreaView>

      <View style={styles.stage}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          testID="ar-camera-view"
        />

        {machine && offline ? (
          <View style={styles.stageMessage} testID="ar-offline-message">
            <Text style={styles.stageErrorText}>
              Offline — 3D models require a connection to the backend asset server. Showing cached
              machine details only.
            </Text>
            <Pressable
              onPress={() => setRetryToken((value) => value + 1)}
              accessibilityRole="button"
              accessibilityLabel="Retry loading machine model"
              testID="ar-retry-machine"
              style={styles.stageRetry}
            >
              <Text style={styles.stageRetryText}>Retry</Text>
            </Pressable>
          </View>
        ) : machine ? (
          <MachineModelViewer
            machineId={machine.machineId}
            modelUrl={machine.assets?.modelUrl}
            mode="ar"
            xray={xray}
            exploded={exploded}
            highlightedComponent={selectedComponentKey}
            autoRotate={autoRotate}
            modelScale={modelScale}
            resetSignal={resetSignal}
            fill
            transparent
            onSelectComponent={setSelectedComponentKey}
            style={StyleSheet.absoluteFill}
            testID="ar-model-viewer"
          />
        ) : loading ? (
          <View style={styles.stageMessage}>
            <ActivityIndicator color={colors.white} />
            <Text style={styles.stageMessageText}>Loading machine model...</Text>
          </View>
        ) : (
          <View style={styles.stageMessage}>
            <Text style={styles.stageErrorText}>{error || 'Machine not found.'}</Text>
            <Pressable
              onPress={() => setRetryToken((value) => value + 1)}
              accessibilityRole="button"
              accessibilityLabel="Retry loading machine"
              testID="ar-retry-machine"
              style={styles.stageRetry}
            >
              <Text style={styles.stageRetryText}>Retry</Text>
            </Pressable>
          </View>
        )}
      </View>

      <SafeAreaView edges={['bottom']} style={styles.footer}>
        {offline ? (
          <Text style={styles.footerNotice}>Offline - using the cached machine record.</Text>
        ) : null}
        {error && machine ? (
          <Text style={styles.footerNotice}>{error}</Text>
        ) : null}
        {selectedComponent ? (
          <Text style={styles.selectedText} numberOfLines={1}>
            {selectedComponent.name} · {selectedComponent.partNumber}
          </Text>
        ) : null}
        <View style={styles.controlsRow}>
          <ControlChip
            label={xray ? 'X-ray on' : 'X-ray'}
            active={xray}
            onPress={() => setXray((value) => !value)}
            testID="ar-toggle-xray"
          />
          <ControlChip
            label={exploded ? 'Exploded on' : 'Exploded'}
            active={exploded}
            onPress={() => setExploded((value) => !value)}
            testID="ar-toggle-exploded"
          />
          <ControlChip
            label={autoRotate ? 'Spin on' : 'Spin'}
            active={autoRotate}
            onPress={() => setAutoRotate((value) => !value)}
            testID="ar-toggle-spin"
          />
          <ControlChip
            label="Scale -"
            onPress={() => setModelScale((value) => clamp(value - 0.15, 0.4, 2.5))}
            testID="ar-scale-down"
          />
          <ControlChip
            label="Scale +"
            onPress={() => setModelScale((value) => clamp(value + 0.15, 0.4, 2.5))}
            testID="ar-scale-up"
          />
          <ControlChip
            label="Reset"
            onPress={() => {
              setXray(false);
              setExploded(false);
              setAutoRotate(true);
              setModelScale(1);
              setSelectedComponentKey('');
              setResetSignal((value) => value + 1);
            }}
            testID="ar-reset-view"
          />
        </View>
        <Text style={styles.hint}>
          Drag to orbit · Pinch to zoom · Camera overlay preview, not depth-tracked ARCore.
        </Text>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  permissionCard: {
    gap: spacing.sm
  },
  permissionTitle: {
    ...type.section
  },
  permissionText: {
    ...type.bodySoft
  },
  permissionHint: {
    ...type.muted
  },
  permissionWarning: {
    ...type.bodySoft,
    color: colors.amber
  },
  permissionNote: {
    ...type.muted,
    marginTop: spacing.md
  },
  root: {
    flex: 1,
    backgroundColor: '#0f0e0c'
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: '#171512'
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingRight: spacing.sm
  },
  backText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.white
  },
  topTitle: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.white
  },
  arPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.accent
  },
  arPillText: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    color: colors.white,
    letterSpacing: 0.8
  },
  stage: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#2b2823'
  },
  stageMessage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: 'rgba(23, 21, 18, 0.55)'
  },
  stageMessageText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.white
  },
  stageErrorText: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: colors.white,
    textAlign: 'center'
  },
  stageRetry: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.accent
  },
  stageRetryText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.white
  },
  footer: {
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    backgroundColor: '#171512'
  },
  footerNotice: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: colors.amberSoft
  },
  selectedText: {
    fontFamily: fonts.mono,
    fontSize: 11,
    lineHeight: 16,
    color: colors.accentSoft
  },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2
  },
  chip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: '#2b2823',
    borderWidth: 1,
    borderColor: '#3f3a33'
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent
  },
  chipPressed: {
    opacity: 0.75
  },
  chipText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.white
  },
  chipTextActive: {
    fontFamily: fonts.semibold,
    color: colors.white
  },
  hint: {
    fontFamily: fonts.body,
    fontSize: 10,
    lineHeight: 14,
    color: '#a8a299'
  }
});

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Pause,
  Play,
  RotateCcw
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  getApiErrorMessage,
  machinesApi,
  maintenanceApi,
  type Machine,
  type MachineDetailResponse,
  type MaintenanceAssistsResponse,
  type MaintenanceProcedure,
  type ProcedureResponse,
  type TroubleshootGuide
} from '../../../src/api';
import { readCache } from '../../../src/state';
import { colors, fonts, radii, spacing, type } from '../../../src/theme';
import {
  BackButton,
  Card,
  LoadingState,
  PageHeader,
  PrimaryButton,
  Screen,
  SecondaryButton
} from '../../../src/ui/base';
import { MachineModelViewer, type ChoreoBeatInfo } from '../../../src/ui/viewer';

interface CachedMachineBundle {
  detail: MachineDetailResponse;
}

interface FixHudStep {
  kind: 'Check' | 'Fix';
  title: string;
  text: string;
}

type HudMode = 'compact' | 'expanded' | 'hidden';
type InstructionSource = 'fix' | 'proc';

const SPEED_OPTIONS = [0.5, 1, 2];

const INTERNAL_COMPONENTS = new Set([
  'Stator',
  'Rotor',
  'Bearings',
  'Impeller',
  'MechanicalSeal',
  'ScrewRotors',
  'OilSeparatorTank',
  'HelicalBullGear',
  'InputPinion',
  'TaperedBearings',
  'PlatePack',
  'PistonAssembly',
  'RodSeals',
  'SunGear',
  'PlanetGears',
  'CarrierBearings',
  'WedgeGate',
  'StemPacking',
  'ClawRotor',
  'RectifierBridge',
  'JournalBearings',
  'CenterHousing'
]);

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function buildFixSteps(guide: TroubleshootGuide | null): FixHudStep[] {
  if (!guide) return [];
  const items: FixHudStep[] = [];
  (guide.quickChecks || []).forEach((line, idx) => {
    items.push({ kind: 'Check', title: `60-sec check ${idx + 1}`, text: line });
  });
  (guide.immediateFixes || []).forEach((line, idx) => {
    items.push({ kind: 'Fix', title: `Immediate fix ${idx + 1}`, text: line });
  });
  if (items.length === 0 && guide.summary) {
    items.push({ kind: 'Fix', title: guide.title, text: guide.summary });
  }
  return items;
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
  const params = useLocalSearchParams<{
    machineId?: string;
    guideCode?: string;
    procedureCode?: string;
    part?: string;
    step?: string;
  }>();
  const normalizedId = String(params.machineId || '').trim().toUpperCase();
  const guideCode = String(params.guideCode || '').trim();
  const initialProcCode = String(params.procedureCode || '').trim();
  const initialPart = String(params.part || '').trim();
  const initialStepNum = Number(params.step || 0);

  const [permission, requestPermission] = useCameraPermissions();
  const [requestingCamera, setRequestingCamera] = useState(false);
  const [useFallback3D, setUseFallback3D] = useState(false);

  const [machine, setMachine] = useState<Machine | null>(null);
  const [guide, setGuide] = useState<TroubleshootGuide | null>(null);
  const [procedure, setProcedure] = useState<MaintenanceProcedure | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  const [instructionSource, setInstructionSource] = useState<InstructionSource>(
    guideCode ? 'fix' : 'proc'
  );
  const [fixStepIdx, setFixStepIdx] = useState(0);
  const [procStepIdx, setProcStepIdx] = useState(0);
  const [hudMode, setHudMode] = useState<HudMode>(
    guideCode || initialProcCode ? 'compact' : 'hidden'
  );

  const [xray, setXray] = useState(Boolean(initialPart && INTERNAL_COMPONENTS.has(initialPart)));
  const [exploded, setExploded] = useState(false);
  const [showPartLabels, setShowPartLabels] = useState(false);
  const [autoRotate, setAutoRotate] = useState(!guideCode && !initialProcCode);
  const [modelScale, setModelScale] = useState(1);
  const [resetSignal, setResetSignal] = useState(0);
  const [selectedComponentKey, setSelectedComponentKey] = useState(initialPart);
  const [choreoPlaying, setChoreoPlaying] = useState(true);
  const [choreoSpeed, setChoreoSpeed] = useState(1);
  const [choreoReplayKey, setChoreoReplayKey] = useState(0);
  const [choreoStatus, setChoreoStatus] = useState<ChoreoBeatInfo>({
    index: 0,
    total: 1,
    caption: '',
    progress: 0,
    finished: false
  });

  const permissionPromptedRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setInstructionSource(guideCode ? 'fix' : 'proc');
    setHudMode(guideCode || initialProcCode ? 'compact' : 'hidden');
    setFixStepIdx(0);
    setSelectedComponentKey(initialPart);
    setAutoRotate(!guideCode && !initialProcCode);
  }, [guideCode, initialProcCode, initialPart]);

  // Load machine + optional guide & procedure (with offline cache fallback)
  useEffect(() => {
    let cancelled = false;
    async function loadAll() {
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

        let resolvedGuide: TroubleshootGuide | null = null;
        if (guideCode) {
          try {
            const assistsRes = await machinesApi.assists(normalizedId);
            if (!cancelled) {
              resolvedGuide =
                (assistsRes?.assists || []).find((g) => g.guideCode === guideCode) || null;
              setGuide(resolvedGuide);
            }
          } catch {
            // Guide load failure falls back to linked procedure if present.
          }
        } else {
          setGuide(null);
        }

        const procCodeToLoad =
          initialProcCode ||
          resolvedGuide?.recommendedProcedureCode ||
          detail.procedures?.[0]?.procedureCode ||
          '';
        if (procCodeToLoad) {
          try {
            const procRes = await maintenanceApi.procedure(procCodeToLoad);
            if (!cancelled && procRes?.procedure) {
              setProcedure(procRes.procedure);
              const ordered = [...(procRes.procedure.steps || [])].sort(
                (a, b) => a.stepNumber - b.stepNumber
              );
              if (initialStepNum > 0) {
                const foundIdx = ordered.findIndex((s) => s.stepNumber === initialStepNum);
                setProcStepIdx(foundIdx >= 0 ? foundIdx : 0);
              } else {
                setProcStepIdx(0);
              }
            }
          } catch {
            if (!cancelled) setProcedure(null);
          }
        } else {
          setProcedure(null);
        }
      } catch (err) {
        if (cancelled) return;
        let usedCache = false;
        try {
          const cached = await readCache<CachedMachineBundle>(`machine.${normalizedId}`);
          if (!cancelled && cached?.data?.detail?.machine) {
            setMachine(cached.data.detail.machine);
            setOffline(true);
            usedCache = true;
          }
        } catch {
          // Ignore cache errors.
        }
        if (guideCode) {
          try {
            const cachedGuides = await readCache<MaintenanceAssistsResponse>('guides.catalog');
            const found = cachedGuides?.data?.assists?.find((g) => g.guideCode === guideCode);
            if (!cancelled && found) setGuide(found);
          } catch {
            // Ignore cache errors.
          }
        }
        if (initialProcCode) {
          try {
            const cachedProc = await readCache<ProcedureResponse>(
              `procedure.${initialProcCode}`
            );
            if (!cancelled && cachedProc?.data?.procedure) {
              setProcedure(cachedProc.data.procedure);
            }
          } catch {
            // Ignore cache errors.
          }
        }
        if (!usedCache && !cancelled) {
          setError(getApiErrorMessage(err, 'Unable to load this machine for AR.'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadAll();
    return () => {
      cancelled = true;
    };
  }, [normalizedId, guideCode, initialProcCode, initialStepNum, retryToken]);

  // Ask once for rear camera permission when opening AR
  useEffect(() => {
    if (useFallback3D || !permission || permission.granted || permissionPromptedRef.current) return;
    if (permission.canAskAgain === false) return;
    permissionPromptedRef.current = true;
    setRequestingCamera(true);
    void requestPermission()
      .catch(() => undefined)
      .finally(() => {
        if (mountedRef.current) setRequestingCamera(false);
      });
  }, [permission, requestPermission, useFallback3D]);

  const sortedProcSteps = useMemo(
    () =>
      procedure?.steps
        ? [...procedure.steps].sort((a, b) => a.stepNumber - b.stepNumber)
        : [],
    [procedure]
  );
  const fixSteps = useMemo(() => buildFixSteps(guide), [guide]);

  const activeMode: InstructionSource | 'none' =
    instructionSource === 'fix' && fixSteps.length > 0
      ? 'fix'
      : sortedProcSteps.length > 0
      ? 'proc'
      : fixSteps.length > 0
      ? 'fix'
      : 'none';

  const activeProcStep = activeMode === 'proc' ? sortedProcSteps[procStepIdx] || null : null;
  const activeFixStep = activeMode === 'fix' ? fixSteps[fixStepIdx] || null : null;

  const targetComponentKey =
    activeMode === 'proc'
      ? activeProcStep?.associatedComponentKey || ''
      : activeMode === 'fix'
      ? guide?.affectedComponentKey || initialPart
      : selectedComponentKey;

  const activeStepNumberFor3D = activeMode === 'proc' ? activeProcStep?.stepNumber || 0 : 0;

  // Keep X-ray, explode, highlight, and choreography aligned when changing steps
  useEffect(() => {
    if (activeMode === 'proc' && activeProcStep) {
      setSelectedComponentKey(activeProcStep.associatedComponentKey);
      setXray(INTERNAL_COMPONENTS.has(activeProcStep.associatedComponentKey));
      setExploded(activeProcStep.animationTrigger === 'EXPLODE_INTERNAL_CORE');
      setChoreoPlaying(true);
      setChoreoReplayKey((k) => k + 1);
      setChoreoStatus({ index: 0, total: 1, caption: '', progress: 0, finished: false });
    } else if (activeMode === 'fix' && guide?.affectedComponentKey) {
      setSelectedComponentKey(guide.affectedComponentKey);
      setXray(INTERNAL_COMPONENTS.has(guide.affectedComponentKey));
      setExploded(false);
    }
  }, [activeMode, activeProcStep?.stepNumber, activeProcStep?.associatedComponentKey, activeProcStep?.animationTrigger, guide?.affectedComponentKey]);

  const handleChoreoBeat = useCallback((info: ChoreoBeatInfo) => {
    setChoreoStatus((prev) =>
      prev.index === info.index &&
      prev.finished === info.finished &&
      prev.caption === info.caption &&
      Math.abs(prev.progress - info.progress) < 0.02
        ? prev
        : info
    );
    if (info.finished) setChoreoPlaying(false);
  }, []);

  const partLabels = useMemo(
    () =>
      (machine?.components || []).map((c) => ({
        componentKey: c.componentKey,
        name: c.name,
        partNumber: c.partNumber
      })),
    [machine?.components]
  );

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
      // Handled by permission fallback UI below.
    } finally {
      if (mountedRef.current) setRequestingCamera(false);
    }
  };

  const cameraGranted = permission?.granted === true;
  const isLiveCamera = cameraGranted && !useFallback3D;

  if (!cameraGranted && !useFallback3D) {
    const blocked =
      permission !== null && permission !== undefined && permission.canAskAgain === false;
    return (
      <Screen testID="ar-permission-screen">
        <BackButton onPress={goBack} label="Back" testID="ar-back" />
        <PageHeader
          eyebrow="FULLSCREEN AR & 3D"
          title="Camera overlay AR"
          subtitle={
            guide?.title ||
            procedure?.title ||
            (normalizedId
              ? `${normalizedId} · fullscreen guided AR & 3D fix view`
              : 'Fullscreen guided AR & 3D fix view')
          }
        />
        <Card style={styles.permissionCard}>
          <Text style={styles.permissionTitle}>Camera access is needed for live AR</Text>
          <Text style={styles.permissionText}>
            IndusXR Field places the animated 3D model and floating fix instructions over the rear
            camera. No camera? You can still open the full-screen 3D cockpit right now.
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
                  Allow camera access to start the live overlay, or continue in full-screen 3D.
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
          <PrimaryButton
            title="Open Fullscreen 3D (No Camera)"
            onPress={() => setUseFallback3D(true)}
            testID="ar-open-fallback-3d"
          />
          <SecondaryButton
            title="Back"
            onPress={goBack}
            testID="ar-back-to-3d"
          />
        </Card>
      </Screen>
    );
  }

  const selectedComponent = machine?.components?.find(
    (component) => component.componentKey === (targetComponentKey || selectedComponentKey)
  );
  const totalSteps = activeMode === 'proc' ? sortedProcSteps.length : fixSteps.length;
  const currentIdx = activeMode === 'proc' ? procStepIdx : fixStepIdx;
  const hasInstructions = activeMode !== 'none' && totalSteps > 0;

  return (
    <View style={styles.root} testID="ar-screen">
      {/* Compact Top Overlay Bar */}
      <SafeAreaView edges={['top']} style={styles.topBar}>
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Exit AR"
          testID="ar-back"
          style={styles.backButton}
        >
          <ArrowLeft size={18} color={colors.white} />
          <Text style={styles.backText}>Exit</Text>
        </Pressable>
        <Text style={styles.topTitle} numberOfLines={1}>
          {guide?.title || procedure?.title || machine?.name || normalizedId}
        </Text>
        <View style={[styles.arPill, !isLiveCamera ? styles.arPill3d : null]}>
          <Text style={styles.arPillText}>{isLiveCamera ? 'AR' : '3D FS'}</Text>
        </View>
      </SafeAreaView>

      {/* Fullscreen Stage: Live Rear Camera + Transparent Animated 3D Model */}
      <View style={styles.stage}>
        {isLiveCamera ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            testID="ar-camera-view"
          />
        ) : null}

        {machine && offline ? (
          <View style={styles.stageMessage} testID="ar-offline-message">
            <Text style={styles.stageErrorText}>
              Offline — 3D models require a connection to the backend asset server. Step instructions
              below still work offline.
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
            mode={isLiveCamera ? 'ar' : '3d'}
            xray={xray}
            exploded={exploded}
            showPartLabels={showPartLabels}
            showEnvironment={!isLiveCamera}
            partLabels={partLabels}
            stepNumber={activeStepNumberFor3D}
            choreoPlaying={choreoPlaying}
            choreoSpeed={choreoSpeed}
            choreoReplayKey={choreoReplayKey}
            highlightedComponent={targetComponentKey || selectedComponentKey}
            autoRotate={autoRotate}
            modelScale={modelScale}
            resetSignal={resetSignal}
            fill
            transparent={isLiveCamera}
            onSelectComponent={setSelectedComponentKey}
            onChoreoBeat={handleChoreoBeat}
            style={StyleSheet.absoluteFill}
            testID="ar-model-viewer"
          />
        ) : loading ? (
          <View style={styles.stageMessage}>
            <ActivityIndicator color={colors.white} />
            <Text style={styles.stageMessageText}>Loading AR cockpit...</Text>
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

        {/* Mode Switcher Pill (top-left inside stage when both Fix Guide & 3D Procedure exist) */}
        {fixSteps.length > 0 && sortedProcSteps.length > 0 ? (
          <View style={styles.sourceSwitchWrap}>
            <Pressable
              onPress={() => setInstructionSource('fix')}
              style={[
                styles.sourceBtn,
                activeMode === 'fix' ? styles.sourceBtnActive : null
              ]}
              testID="ar-mode-fix"
            >
              <Text style={styles.sourceBtnText}>Fix Steps</Text>
            </Pressable>
            <Pressable
              onPress={() => setInstructionSource('proc')}
              style={[
                styles.sourceBtn,
                activeMode === 'proc' ? styles.sourceBtnActive : null
              ]}
              testID="ar-mode-proc"
            >
              <Text style={styles.sourceBtnText}>3D Proc</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Floating Collapsible Instruction HUD right over the AR stage */}
        {hasInstructions ? (
          hudMode === 'hidden' ? (
            <Pressable
              onPress={() => setHudMode('compact')}
              style={styles.showHudPill}
              accessibilityRole="button"
              accessibilityLabel="Show AR step instructions"
              testID="ar-hud-show"
            >
              <ChevronUp size={14} color={colors.white} />
              <Text style={styles.showHudText}>
                Show Step {currentIdx + 1}/{totalSteps}
              </Text>
            </Pressable>
          ) : (
            <View style={styles.hudCard} testID="ar-instruction-hud">
              <View style={styles.hudTopRow}>
                <View style={styles.hudBadges}>
                  <Text style={styles.hudStepTag}>
                    {activeMode === 'fix'
                      ? `${activeFixStep?.kind?.toUpperCase() || 'FIX'} ${currentIdx + 1}/${totalSteps}`
                      : `STEP ${activeProcStep?.stepNumber || currentIdx + 1}/${totalSteps}`}
                  </Text>
                  <Text style={styles.hudPartTag} numberOfLines={1}>
                    {targetComponentKey || normalizedId}
                  </Text>
                  {activeMode === 'proc' && activeProcStep?.isSafetyCritical ? (
                    <Text style={styles.hudLoto}>LOTO</Text>
                  ) : null}
                </View>
                <View style={styles.hudToggleBtns}>
                  <Pressable
                    onPress={() =>
                      setHudMode((m) => (m === 'expanded' ? 'compact' : 'expanded'))
                    }
                    style={styles.hudIconBtn}
                    accessibilityRole="button"
                    accessibilityLabel={hudMode === 'expanded' ? 'Collapse details' : 'Expand details'}
                    testID="ar-hud-expand"
                  >
                    {hudMode === 'expanded' ? (
                      <ChevronDown size={15} color={colors.white} />
                    ) : (
                      <ChevronUp size={15} color={colors.white} />
                    )}
                  </Pressable>
                  <Pressable
                    onPress={() => setHudMode('hidden')}
                    style={styles.hudIconBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Hide instructions"
                    testID="ar-hud-hide"
                  >
                    <Text style={styles.hudHideText}>Hide</Text>
                  </Pressable>
                </View>
              </View>

              {hudMode === 'expanded' ? (
                <ScrollView style={styles.hudScroll} contentContainerStyle={styles.hudScrollContent}>
                  <Text style={styles.hudTitle}>
                    {activeMode === 'fix' ? activeFixStep?.title : activeProcStep?.title}
                  </Text>
                  <Text style={styles.hudBody}>
                    {activeMode === 'fix' ? activeFixStep?.text : activeProcStep?.instructions}
                  </Text>
                  {activeMode === 'proc' && activeProcStep?.detailedSteps?.map((line, idx) => (
                    <Text key={`ds-${idx}`} style={styles.hudBullet}>
                      {idx + 1}. {line}
                    </Text>
                  ))}
                  {activeMode === 'proc' && activeProcStep?.expectedMeasurement ? (
                    <Text style={styles.hudSpec}>
                      Spec: {activeProcStep.expectedMeasurement}
                    </Text>
                  ) : null}
                  {activeMode === 'proc' && activeProcStep?.safetyPrecautions ? (
                    <Text style={styles.hudWarn}>
                      Safety: {activeProcStep.safetyPrecautions}
                    </Text>
                  ) : null}
                  {activeMode === 'fix' && guide?.safetyWarning ? (
                    <Text style={styles.hudWarn}>Safety: {guide.safetyWarning}</Text>
                  ) : null}
                  {activeMode === 'fix' && guide?.requiredTools?.length ? (
                    <Text style={styles.hudBullet}>
                      Tools: {guide.requiredTools.join(' · ')}
                    </Text>
                  ) : null}
                  {activeMode === 'fix' && guide?.requiredPpe?.length ? (
                    <Text style={styles.hudBullet}>
                      PPE: {guide.requiredPpe.join(' · ')}
                    </Text>
                  ) : null}
                </ScrollView>
              ) : (
                <>
                  <Text style={styles.hudTitle} numberOfLines={1}>
                    {activeMode === 'fix' ? activeFixStep?.title : activeProcStep?.title}
                  </Text>
                  <Text style={styles.hudBody} numberOfLines={2}>
                    {activeMode === 'fix' ? activeFixStep?.text : activeProcStep?.instructions}
                  </Text>
                </>
              )}

              {/* Choreography Playback Bar (only in 3D Procedure mode) */}
              {activeMode === 'proc' ? (
                <View style={styles.choreoBar}>
                  <Pressable
                    onPress={() => {
                      if (choreoStatus.finished) {
                        setChoreoReplayKey((k) => k + 1);
                        setChoreoStatus((prev) => ({ ...prev, progress: 0, finished: false }));
                        setChoreoPlaying(true);
                      } else {
                        setChoreoPlaying((p) => !p);
                      }
                    }}
                    style={styles.choreoPlayBtn}
                    testID="ar-choreo-play"
                  >
                    {choreoStatus.finished ? (
                      <RotateCcw size={13} color={colors.white} />
                    ) : choreoPlaying ? (
                      <Pause size={13} color={colors.white} />
                    ) : (
                      <Play size={13} color={colors.white} />
                    )}
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      setChoreoSpeed(
                        (cur) => SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(cur) + 1) % SPEED_OPTIONS.length]
                      )
                    }
                    style={styles.choreoSpeedPill}
                    testID="ar-choreo-speed"
                  >
                    <Text style={styles.choreoSpeedText}>{choreoSpeed}x</Text>
                  </Pressable>
                  <View style={styles.choreoTrack}>
                    <View
                      style={[
                        styles.choreoFill,
                        { width: `${Math.round(clamp(choreoStatus.progress, 0, 1) * 100)}%` }
                      ]}
                    />
                  </View>
                  {choreoStatus.caption ? (
                    <Text style={styles.choreoCaption} numberOfLines={1}>
                      {choreoStatus.finished ? 'Done · ' : ''}
                      {choreoStatus.caption}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {/* Step Prev / Next Bar */}
              <View style={styles.navRow}>
                <Pressable
                  onPress={() => {
                    if (activeMode === 'fix') setFixStepIdx((i) => Math.max(0, i - 1));
                    else setProcStepIdx((i) => Math.max(0, i - 1));
                  }}
                  disabled={currentIdx <= 0}
                  style={[styles.navBtn, currentIdx <= 0 ? styles.navBtnDisabled : null]}
                  testID="ar-step-prev"
                >
                  <ChevronLeft size={14} color={colors.white} />
                  <Text style={styles.navBtnText}>Prev</Text>
                </Pressable>
                <Text style={styles.navCenterText}>
                  {hudMode === 'expanded' ? 'Scroll for full details' : 'Tap ▲ for full details'}
                </Text>
                <Pressable
                  onPress={() => {
                    if (activeMode === 'fix') {
                      setFixStepIdx((i) => Math.min(fixSteps.length - 1, i + 1));
                    } else {
                      setProcStepIdx((i) => Math.min(sortedProcSteps.length - 1, i + 1));
                    }
                  }}
                  disabled={currentIdx >= totalSteps - 1}
                  style={[
                    styles.navBtn,
                    styles.navBtnPrimary,
                    currentIdx >= totalSteps - 1 ? styles.navBtnDisabled : null
                  ]}
                  testID="ar-step-next"
                >
                  <Text style={styles.navBtnText}>Next</Text>
                  <ChevronRight size={14} color={colors.white} />
                </Pressable>
              </View>
            </View>
          )
        ) : null}
      </View>

      {/* Compact Bottom AR Tool Controls */}
      <SafeAreaView edges={['bottom']} style={styles.footer}>
        {offline ? (
          <Text style={styles.footerNotice}>Offline — showing cached machine & steps.</Text>
        ) : null}
        {error && machine ? <Text style={styles.footerNotice}>{error}</Text> : null}
        {selectedComponent && !hasInstructions ? (
          <Text style={styles.selectedText} numberOfLines={1}>
            {selectedComponent.name} · {selectedComponent.partNumber}
          </Text>
        ) : null}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.controlsRow}
        >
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
            label={showPartLabels ? 'Labels on' : 'Labels'}
            active={showPartLabels}
            onPress={() => setShowPartLabels((value) => !value)}
            testID="ar-toggle-labels"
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
              setShowPartLabels(false);
              setAutoRotate(!hasInstructions);
              setModelScale(1);
              setSelectedComponentKey(activeMode === 'none' ? '' : targetComponentKey);
              setResetSignal((value) => value + 1);
            }}
            testID="ar-reset-view"
          />
        </ScrollView>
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
  root: {
    flex: 1,
    backgroundColor: '#0f0e0c'
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    backgroundColor: '#171512'
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingRight: spacing.xs
  },
  backText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.white
  },
  topTitle: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.white
  },
  arPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.accent
  },
  arPill3d: {
    backgroundColor: '#0284c7'
  },
  arPillText: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    color: colors.white,
    letterSpacing: 0.6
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
    backgroundColor: 'rgba(23, 21, 18, 0.65)'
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
  sourceSwitchWrap: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    flexDirection: 'row',
    backgroundColor: 'rgba(17, 16, 14, 0.78)',
    borderRadius: radii.pill,
    padding: 3,
    gap: 2
  },
  sourceBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill
  },
  sourceBtnActive: {
    backgroundColor: colors.accent
  },
  sourceBtnText: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    color: colors.white
  },
  showHudPill: {
    position: 'absolute',
    bottom: spacing.sm,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(17, 16, 14, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)'
  },
  showHudText: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.white
  },
  hudCard: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
    backgroundColor: 'rgba(17, 16, 14, 0.86)',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    padding: spacing.sm + 2,
    gap: 6
  },
  hudTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs
  },
  hudBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1
  },
  hudStepTag: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    color: colors.accentSoft,
    letterSpacing: 0.4
  },
  hudPartTag: {
    fontFamily: fonts.mono,
    fontSize: 10,
    color: '#cbd5e1',
    flexShrink: 1
  },
  hudLoto: {
    fontFamily: fonts.monoBold,
    fontSize: 9,
    color: colors.white,
    backgroundColor: colors.red,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.pill
  },
  hudToggleBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  hudIconBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.12)'
  },
  hudHideText: {
    fontFamily: fonts.medium,
    fontSize: 10,
    color: colors.white
  },
  hudScroll: {
    maxHeight: 190
  },
  hudScrollContent: {
    gap: 5
  },
  hudTitle: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.white
  },
  hudBody: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: '#e5e0d8'
  },
  hudBullet: {
    fontFamily: fonts.body,
    fontSize: 11,
    lineHeight: 16,
    color: '#d6d1c8'
  },
  hudSpec: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: '#7dd3fc'
  },
  hudWarn: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: '#fcd34d'
  },
  choreoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  choreoPlayBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  choreoSpeedPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.16)'
  },
  choreoSpeedText: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    color: colors.white
  },
  choreoTrack: {
    width: 48,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden'
  },
  choreoFill: {
    height: '100%',
    backgroundColor: colors.accent
  },
  choreoCaption: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 10,
    color: '#cbd5e1'
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.14)'
  },
  navBtnPrimary: {
    backgroundColor: colors.accent
  },
  navBtnDisabled: {
    opacity: 0.35
  },
  navBtnText: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    color: colors.white
  },
  navCenterText: {
    fontFamily: fonts.body,
    fontSize: 10,
    color: '#a8a299'
  },
  footer: {
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs + 2,
    paddingBottom: spacing.xs + 2,
    backgroundColor: '#171512'
  },
  footerNotice: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.amberSoft
  },
  selectedText: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.accentSoft
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2
  },
  chip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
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
    fontSize: 11,
    color: colors.white
  },
  chipTextActive: {
    fontFamily: fonts.semibold,
    color: colors.white
  }
});

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck
} from 'lucide-react-native';
import {
  completedStepCount,
  formatDateTime,
  formatSavedAt
} from '../../../src/format';
import {
  getSortedSteps,
  useProcedureFlow
} from '../../../src/procedure';
import { useAuth } from '../../../src/state';
import { colors, fonts, radii, spacing, type } from '../../../src/theme';
import {
  BackButton,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  PrimaryButton,
  ProgressBar,
  Screen,
  SecondaryButton,
  StaleDataBanner,
  StatusBadge
} from '../../../src/ui/base';
import { ProcedureStepCard, SafetyGate } from '../../../src/ui/domain';
import { MachineModelViewer, type ChoreoBeatInfo } from '../../../src/ui/viewer';
import { buildArRouteParams } from '../../../src/viewer';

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

const SPEED_OPTIONS = [0.5, 1, 2];

export default function ProcedureScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { procedureCode } = useLocalSearchParams<{ procedureCode?: string }>();
  const flow = useProcedureFlow(String(procedureCode || ''));

  const [safetyChecked, setSafetyChecked] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [walkIdx, setWalkIdx] = useState(0);
  const [localDone, setLocalDone] = useState<Record<number, boolean>>({});
  const [xray, setXray] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [showPartLabels, setShowPartLabels] = useState(false);
  const [showEnvironment, setShowEnvironment] = useState(true);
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

  const sortedSteps = useMemo(() => getSortedSteps(flow.procedure), [flow.procedure]);
  const completedNumbers = useMemo(
    () => new Set((flow.session?.completedSteps || []).map((entry) => entry.stepNumber)),
    [flow.session]
  );
  const stepPosition = flow.currentStep
    ? sortedSteps.findIndex((step) => step.stepNumber === flow.currentStep?.stepNumber) + 1
    : 0;
  const activeWalkStep = flow.session ? flow.currentStep : sortedSteps[walkIdx] || null;
  const machineIdForViewer = flow.machine?.machineId || flow.procedure?.machineId || '';
  const partLabels = useMemo(
    () =>
      (flow.machine?.components || []).map((c) => ({
        componentKey: c.componentKey,
        name: c.name,
        partNumber: c.partNumber
      })),
    [flow.machine?.components]
  );

  useEffect(() => {
    setSafetyChecked(false);
  }, [flow.currentStep?.stepNumber, flow.session?._id]);

  useEffect(() => {
    setWalkIdx(0);
    setLocalDone({});
  }, [flow.procedure?.procedureCode]);

  useEffect(() => {
    if (!activeWalkStep) return;
    setXray(INTERNAL_COMPONENTS.has(activeWalkStep.associatedComponentKey));
    setExploded(activeWalkStep.animationTrigger === 'EXPLODE_INTERNAL_CORE');
    setChoreoPlaying(true);
    setChoreoReplayKey((k) => k + 1);
    setChoreoStatus({ index: 0, total: 1, caption: '', progress: 0, finished: false });
  }, [activeWalkStep?.stepNumber, activeWalkStep?.associatedComponentKey, activeWalkStep?.animationTrigger]);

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

  const render3DStage = (step: typeof activeWalkStep) => {
    if (!machineIdForViewer || !step) return null;
    return (
      <Card style={styles.viewerCard} testID="procedure-3d-card">
        <View style={styles.viewerHeader}>
          <Text style={styles.viewerTarget} numberOfLines={1}>
            3D STEP {String(step.stepNumber).padStart(2, '0')} · {step.associatedComponentKey}
          </Text>
          {step.isSafetyCritical ? <Text style={styles.viewerLoto}>LOTO</Text> : null}
          {flow.procedure?.procedureCode ? (
            <Pressable
              onPress={() =>
                router.push(
                  buildArRouteParams({
                    machineId: machineIdForViewer,
                    procedureCode: flow.procedure?.procedureCode,
                    part: step.associatedComponentKey,
                    step: step.stepNumber
                  })
                )
              }
              style={styles.viewerArBtn}
              accessibilityRole="button"
              accessibilityLabel="Open step in fullscreen AR"
              testID="procedure-open-ar"
            >
              <Text style={styles.viewerArBtnText}>Fullscreen AR</Text>
            </Pressable>
          ) : null}
        </View>

        {flow.offline ? (
          <View style={styles.viewerOfflineBox} testID="procedure-3d-offline">
            <Text style={styles.viewerOfflineText}>
              Offline — 3D step animations need a connection to the backend asset server. Text steps
              and checklists below still work offline.
            </Text>
          </View>
        ) : (
          <>
            <MachineModelViewer
              machineId={machineIdForViewer}
              modelUrl={flow.machine?.assets?.modelUrl}
              mode="3d"
              xray={xray}
              exploded={exploded}
              showPartLabels={showPartLabels}
              showEnvironment={showEnvironment}
              partLabels={partLabels}
              stepNumber={step.stepNumber}
              choreoPlaying={choreoPlaying}
              choreoSpeed={choreoSpeed}
              choreoReplayKey={choreoReplayKey}
              highlightedComponent={step.associatedComponentKey}
              height={265}
              onChoreoBeat={handleChoreoBeat}
              testID="procedure-3d-viewer"
            />

            <View style={styles.choreoRow}>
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
                style={styles.choreoBtn}
                accessibilityRole="button"
                accessibilityLabel={choreoPlaying ? 'Pause 3D step' : 'Play 3D step'}
                testID="procedure-choreo-play"
              >
                {choreoStatus.finished ? (
                  <RotateCcw size={14} color={colors.white} />
                ) : choreoPlaying ? (
                  <Pause size={14} color={colors.white} />
                ) : (
                  <Play size={14} color={colors.white} />
                )}
              </Pressable>
              <Pressable
                onPress={() => {
                  setChoreoReplayKey((k) => k + 1);
                  setChoreoStatus((prev) => ({ ...prev, progress: 0, finished: false }));
                  setChoreoPlaying(true);
                }}
                style={styles.choreoBtnMuted}
                accessibilityRole="button"
                accessibilityLabel="Replay 3D step"
                testID="procedure-choreo-replay"
              >
                <RotateCcw size={13} color={colors.ink} />
              </Pressable>
              <Pressable
                onPress={() =>
                  setChoreoSpeed((cur) => SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(cur) + 1) % SPEED_OPTIONS.length])
                }
                style={styles.speedPill}
                accessibilityRole="button"
                accessibilityLabel="Cycle playback speed"
                testID="procedure-choreo-speed"
              >
                <Text style={styles.speedText}>{choreoSpeed}x</Text>
              </Pressable>
              <View style={styles.choreoProgressTrack}>
                <View
                  style={[
                    styles.choreoProgressFill,
                    { width: `${Math.round(Math.max(0, Math.min(1, choreoStatus.progress)) * 100)}%` }
                  ]}
                />
              </View>
            </View>

            {choreoStatus.caption ? (
              <Text style={styles.choreoCaption} testID="procedure-choreo-caption">
                {choreoStatus.finished ? 'Done · ' : ''}
                {choreoStatus.total > 1 ? `Beat ${choreoStatus.index + 1}/${choreoStatus.total}: ` : ''}
                {choreoStatus.caption}
              </Text>
            ) : null}

            <View style={styles.viewerChipRow}>
              <Pressable
                onPress={() => setXray((v) => !v)}
                style={[styles.viewerChip, xray ? styles.viewerChipActive : null]}
                testID="procedure-3d-xray"
              >
                <Text style={[styles.viewerChipText, xray ? styles.viewerChipTextActive : null]}>
                  {xray ? 'Solid' : 'X-Ray'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setExploded((v) => !v)}
                style={[styles.viewerChip, exploded ? styles.viewerChipActive : null]}
                testID="procedure-3d-explode"
              >
                <Text style={[styles.viewerChipText, exploded ? styles.viewerChipTextActive : null]}>
                  {exploded ? 'Assemble' : 'Explode'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setShowPartLabels((v) => !v)}
                style={[styles.viewerChip, showPartLabels ? styles.viewerChipActive : null]}
                testID="procedure-3d-labels"
              >
                <Text style={[styles.viewerChipText, showPartLabels ? styles.viewerChipTextActive : null]}>
                  Labels
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setShowEnvironment((v) => !v)}
                style={[styles.viewerChip, showEnvironment ? styles.viewerChipActive : null]}
                testID="procedure-3d-bay"
              >
                <Text style={[styles.viewerChipText, showEnvironment ? styles.viewerChipTextActive : null]}>
                  Bay
                </Text>
              </Pressable>
            </View>
          </>
        )}
      </Card>
    );
  };

  useEffect(() => {
    setConfirmAbandon(false);
  }, [flow.session?._id, flow.relation, flow.offline]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/(tabs)/fixes');
  };

  const handleStart = () => {
    void flow.start();
  };

  const handleResume = () => {
    setSafetyChecked(false);
    flow.resume();
  };

  const handleComplete = () => {
    if (!flow.currentStep) return;
    const safety = flow.currentStep.isSafetyCritical ? safetyChecked : false;
    void flow.completeStep(flow.currentStep.stepNumber, safety);
  };

  const handleAbandonConfirm = async () => {
    await flow.abandon();
    setConfirmAbandon(false);
  };

  const renderAbandonPanel = () => {
    if (!confirmAbandon) return null;
    return (
      <View style={styles.confirmBox}>
        <Text style={styles.confirmTitle}>Abandon this session?</Text>
        <Text style={styles.confirmText}>
          The session becomes ABORTED. The machine lock is released only when no other active
          session remains, and the completed steps stay in maintenance history.
        </Text>
        <View style={styles.confirmActions}>
          <SecondaryButton
            title="Keep session"
            onPress={() => setConfirmAbandon(false)}
            disabled={flow.aborting}
            testID="procedure-abandon-cancel"
            style={styles.confirmButton}
          />
          <PrimaryButton
            title={flow.aborting ? 'Abandoning...' : 'Confirm abandon'}
            onPress={() => void handleAbandonConfirm()}
            loading={flow.aborting}
            disabled={flow.offline}
            testID="procedure-abandon-confirm"
            style={[styles.confirmButton, styles.dangerButton]}
          />
        </View>
      </View>
    );
  };

  const renderReadOnlySteps = () => (
    <>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Procedure steps</Text>
        <Text style={styles.sectionMeta}>Read-only offline</Text>
      </View>
      {sortedSteps.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={styles.emptyText}>This procedure has no steps defined.</Text>
        </Card>
      ) : (
        sortedSteps.map((step) => (
          <View key={step.stepNumber} style={styles.stepWrap}>
            <ProcedureStepCard step={step} completed={completedNumbers.has(step.stepNumber)} />
          </View>
        ))
      )}
    </>
  );

  const renderOverview = () => {
    const step = sortedSteps[walkIdx] || null;
    const isStepDone = step ? Boolean(localDone[step.stepNumber]) : false;
    return (
      <>
        {sortedSteps.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.stepStrip}
          >
            {sortedSteps.map((s, idx) => {
              const active = idx === walkIdx;
              const done = Boolean(localDone[s.stepNumber]);
              return (
                <Pressable
                  key={s.stepNumber}
                  onPress={() => setWalkIdx(idx)}
                  style={[
                    styles.stepStripPill,
                    active ? styles.stepStripPillActive : null,
                    done && !active ? styles.stepStripPillDone : null
                  ]}
                  testID={`procedure-step-pill-${s.stepNumber}`}
                >
                  <Text
                    style={[
                      styles.stepStripText,
                      active ? styles.stepStripTextActive : null
                    ]}
                  >
                    {String(s.stepNumber).padStart(2, '0')}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {step ? (
          <>
            {render3DStage(step)}

            <View style={styles.walkNavRow}>
              <SecondaryButton
                title="Prev"
                onPress={() => setWalkIdx((i) => Math.max(0, i - 1))}
                disabled={walkIdx <= 0}
                testID="procedure-walk-prev"
                style={styles.walkNavBtn}
              />
              <PrimaryButton
                title={isStepDone ? 'Done ✓' : `Mark step ${step.stepNumber}`}
                onPress={() =>
                  setLocalDone((prev) => ({
                    ...prev,
                    [step.stepNumber]: !prev[step.stepNumber]
                  }))
                }
                testID="procedure-walk-mark"
                style={styles.walkNavBtnWide}
              />
              <SecondaryButton
                title="Next"
                onPress={() => setWalkIdx((i) => Math.min(sortedSteps.length - 1, i + 1))}
                disabled={walkIdx >= sortedSteps.length - 1}
                testID="procedure-walk-next"
                style={styles.walkNavBtn}
              />
            </View>

            <View style={styles.stepWrap}>
              <ProcedureStepCard step={step} completed={isStepDone} />
            </View>
          </>
        ) : (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>This procedure has no steps defined.</Text>
          </Card>
        )}

        <Card style={styles.overviewCard}>
          <View style={styles.overviewHeader}>
            <View style={styles.overviewCopy}>
              <Text style={styles.overviewCode}>{flow.procedure?.procedureCode}</Text>
              <Text style={styles.overviewMachine}>
                {flow.machine?.name || flow.procedure?.machineId}
              </Text>
            </View>
            {flow.machine?.status ? <StatusBadge status={flow.machine.status} /> : null}
          </View>
          <Text style={styles.overviewMeta}>
            No session lock required — browse all 3D steps directly · {sortedSteps.length} steps ·{' '}
            {flow.procedure?.estimatedMinutes || 0} min
          </Text>
          {flow.procedure?.requiredTools && flow.procedure.requiredTools.length > 0 ? (
            <View style={styles.toolsBlock}>
              <Text style={styles.toolsLabel}>REQUIRED TOOLS</Text>
              {flow.procedure.requiredTools.map((tool) => (
                <Text key={tool} style={styles.toolItem}>
                  • {tool}
                </Text>
              ))}
            </View>
          ) : null}
          <SecondaryButton
            title={`Open machine ${flow.procedure?.machineId}`}
            onPress={() =>
              router.push(`/(app)/machines/${flow.procedure?.machineId || ''}`)
            }
            testID="procedure-open-machine"
          />
          {!flow.offline && flow.relation === 'resume' && flow.activeSession ? (
            <SecondaryButton
              title="Resume tracked session"
              onPress={handleResume}
              testID="procedure-resume"
            />
          ) : !flow.offline && flow.relation !== 'blocked' ? (
            <SecondaryButton
              title="Optional: start tracked session"
              onPress={handleStart}
              loading={flow.starting}
              testID="procedure-start"
            />
          ) : null}
        </Card>
      </>
    );
  };

  const renderSession = () => {
    const session = flow.session;
    if (!session) return null;

    if (session.status === 'COMPLETED') {
      return (
        <Card style={styles.completeCard} testID="procedure-complete-card">
          <View style={styles.completeIcon}>
            <CheckCircle2 size={26} color={colors.green} />
          </View>
          <Text style={styles.completeTitle}>Procedure completed</Text>
          <Text style={styles.completeText}>
            {flow.procedure?.title || flow.procedure?.procedureCode} is complete for{' '}
            {session.machineId}. All {completedStepCount(session)} steps are recorded in
            maintenance history.
          </Text>
          <Text style={styles.completeMeta}>
            Completed {formatDateTime(session.completedAt)} · {session.executionMode}
          </Text>
          <PrimaryButton
            title="View maintenance history"
            onPress={() => router.replace('/(app)/history')}
            testID="procedure-view-history"
            style={styles.primaryAction}
          />
          <SecondaryButton
            title={`Open machine ${session.machineId}`}
            onPress={() => router.replace(`/(app)/machines/${session.machineId}`)}
            testID="procedure-open-completed-machine"
          />
        </Card>
      );
    }

    const critical = flow.currentStep?.isSafetyCritical === true;
    const completeDisabled =
      flow.offline ||
      flow.completing ||
      !flow.currentStep ||
      (critical && !safetyChecked);

    return (
      <>
        <Card style={styles.progressCard}>
          <View style={styles.progressTop}>
            <View style={styles.progressCopy}>
              <Text style={styles.progressLabel}>
                {flow.currentStep ? `STEP ${stepPosition} OF ${flow.totalSteps}` : 'SESSION'}
              </Text>
              <Text style={styles.progressTitle}>{flow.procedure?.title}</Text>
            </View>
            <StatusBadge status={session.status} />
          </View>
          <ProgressBar
            value={flow.completedCount}
            max={Math.max(flow.totalSteps, 1)}
          />
          <Text style={styles.progressMeta}>
            {flow.completedCount} of {flow.totalSteps} steps completed · Session{' '}
            {session.executionMode}
          </Text>
          {flow.offline ? (
            <Text style={styles.offlineInline}>
              Offline - progress actions are disabled until the backend is reachable.
            </Text>
          ) : null}
        </Card>

        {flow.stepError && critical ? null : flow.stepError ? (
          <ErrorBanner message={flow.stepError} />
        ) : null}

        {flow.currentStep ? (
          <>
            {render3DStage(flow.currentStep)}

            <View style={styles.stepWrap}>
              <ProcedureStepCard step={flow.currentStep} />
            </View>

            {critical ? (
              <SafetyGate
                checked={safetyChecked}
                onChange={setSafetyChecked}
                disabled={flow.offline || flow.completing}
                error={flow.stepError}
              />
            ) : (
              <Card style={styles.nonCriticalNote}>
                <Text style={styles.nonCriticalText}>
                  This step is not marked safety-critical. No LOTO checkbox is required, but the
                  safety precautions above still apply.
                </Text>
              </Card>
            )}

            {critical && !safetyChecked ? (
              <Text style={styles.completeHint}>
                Confirm the safety isolation and LOTO checks above to enable completion.
              </Text>
            ) : null}

            <PrimaryButton
              title={
                flow.completing
                  ? 'Recording step...'
                  : `Complete step ${flow.currentStep.stepNumber}`
              }
              onPress={handleComplete}
              loading={flow.completing}
              disabled={completeDisabled}
              testID="procedure-complete"
              style={styles.primaryAction}
            />
          </>
        ) : (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              No remaining steps were found for this session. Check the maintenance history or ask
              an administrator to review the session.
            </Text>
          </Card>
        )}

        <Card style={styles.abandonCard}>
          <Text style={styles.abandonTitle}>Need to stop?</Text>
          <Text style={styles.stateText}>
            Abandoning releases the machine lock for other technicians and keeps the audit record.
          </Text>
          <SecondaryButton
            title="Abandon session"
            onPress={() => setConfirmAbandon(true)}
            disabled={flow.offline || flow.aborting}
            testID="procedure-abandon"
          />
          {renderAbandonPanel()}
        </Card>
      </>
    );
  };

  return (
    <Screen
      refreshing={flow.refreshing}
      onRefresh={() => void flow.load(true)}
      testID="procedure-screen"
    >
      <BackButton onPress={goBack} label="Back" testID="procedure-back" />

      {flow.loading && !flow.procedure ? (
        <LoadingState label="Loading procedure..." />
      ) : flow.error && !flow.procedure ? (
        <ErrorBanner message={flow.error} onRetry={() => void flow.load(true)} />
      ) : !flow.procedure ? (
        <EmptyState
          title="Procedure not found"
          description="This procedure code is not available. Open a procedure from a machine or the fixes catalog."
          actionLabel="Back"
          onAction={goBack}
        />
      ) : (
        <>
          <PageHeader
            eyebrow="GUIDED PROCEDURE"
            title={flow.procedure.title}
            subtitle={`${flow.procedure.procedureCode} · ${
              flow.machine?.machineId || flow.procedure.machineId
            }`}
          />

          {flow.offline ? <StaleDataBanner savedAt={flow.savedAt} /> : null}
          {flow.error ? (
            <ErrorBanner message={flow.error} onRetry={() => void flow.load(true)} />
          ) : null}
          {flow.actionError ? <ErrorBanner message={flow.actionError} /> : null}

          {flow.session ? renderSession() : renderOverview()}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  overviewCard: {
    marginBottom: spacing.md,
    gap: spacing.md
  },
  overviewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm
  },
  overviewCopy: {
    flex: 1,
    gap: 2
  },
  overviewCode: {
    ...type.label,
    color: colors.ink
  },
  overviewMachine: {
    ...type.section,
    fontSize: 17
  },
  overviewMeta: {
    ...type.muted
  },
  toolsBlock: {
    gap: 3
  },
  toolsLabel: {
    ...type.label,
    color: colors.muted
  },
  toolItem: {
    ...type.bodySoft
  },
  stateCard: {
    marginBottom: spacing.md,
    gap: spacing.md
  },
  offlineCard: {
    marginBottom: spacing.md,
    gap: spacing.sm
  },
  stateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  stateTitle: {
    ...type.section,
    fontSize: 16,
    flex: 1
  },
  stateText: {
    ...type.bodySoft,
    color: colors.inkSoft
  },
  stateHint: {
    ...type.muted
  },
  offlineHint: {
    ...type.muted,
    fontSize: 12
  },
  primaryAction: {
    marginTop: spacing.xs
  },
  confirmBox: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
    gap: spacing.sm
  },
  confirmTitle: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.ink
  },
  confirmText: {
    ...type.bodySoft,
    color: colors.inkSoft
  },
  confirmActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  confirmButton: {
    flexGrow: 1,
    minWidth: 130
  },
  dangerButton: {
    backgroundColor: colors.red
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    marginBottom: spacing.sm
  },
  sectionTitle: {
    ...type.section
  },
  sectionMeta: {
    ...type.mono,
    color: colors.muted
  },
  stepWrap: {
    marginBottom: spacing.md
  },
  progressCard: {
    marginBottom: spacing.md,
    gap: spacing.sm
  },
  progressTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  progressCopy: {
    flex: 1,
    gap: 2
  },
  progressLabel: {
    ...type.label,
    color: colors.accentInk
  },
  progressTitle: {
    ...type.section,
    fontSize: 16
  },
  progressMeta: {
    ...type.muted
  },
  offlineInline: {
    ...type.muted,
    color: colors.amber
  },
  nonCriticalNote: {
    marginBottom: spacing.md,
    backgroundColor: colors.surfaceMuted
  },
  nonCriticalText: {
    ...type.muted,
    color: colors.inkSoft
  },
  completeHint: {
    ...type.muted,
    marginBottom: spacing.sm
  },
  abandonCard: {
    marginTop: spacing.md,
    gap: spacing.sm
  },
  abandonTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.ink
  },
  completeCard: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl
  },
  completeIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.greenSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  completeTitle: {
    ...type.title,
    textAlign: 'center'
  },
  completeText: {
    ...type.bodySoft,
    textAlign: 'center'
  },
  completeMeta: {
    ...type.mono,
    color: colors.muted,
    textAlign: 'center'
  },
  emptyCard: {
    marginBottom: spacing.md
  },
  emptyText: {
    ...type.muted
  },
  viewerCard: {
    marginBottom: spacing.sm,
    gap: spacing.xs + 2
  },
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  viewerTarget: {
    ...type.label,
    color: colors.accentInk,
    flex: 1
  },
  viewerLoto: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    color: colors.white,
    backgroundColor: colors.red,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill
  },
  viewerArBtn: {
    backgroundColor: colors.accent,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill
  },
  viewerArBtnText: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    color: colors.white
  },
  viewerOfflineBox: {
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.amberSoft
  },
  viewerOfflineText: {
    ...type.bodySoft,
    fontSize: 12,
    color: colors.ink
  },
  choreoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    marginTop: 2
  },
  choreoBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center'
  },
  choreoBtnMuted: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center'
  },
  speedPill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted
  },
  speedText: {
    fontFamily: fonts.monoBold,
    fontSize: 11,
    color: colors.ink
  },
  choreoProgressTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden'
  },
  choreoProgressFill: {
    height: '100%',
    backgroundColor: colors.accent
  },
  choreoCaption: {
    ...type.muted,
    fontSize: 12,
    color: colors.inkSoft
  },
  viewerChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2
  },
  viewerChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted
  },
  viewerChipActive: {
    backgroundColor: colors.ink
  },
  viewerChipText: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.ink
  },
  viewerChipTextActive: {
    color: colors.white
  },
  stepStrip: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    paddingBottom: spacing.sm
  },
  stepStripPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted
  },
  stepStripPillActive: {
    backgroundColor: colors.accent
  },
  stepStripPillDone: {
    backgroundColor: colors.greenSoft
  },
  stepStripText: {
    fontFamily: fonts.monoBold,
    fontSize: 12,
    color: colors.ink
  },
  stepStripTextActive: {
    color: colors.white
  },
  walkNavRow: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    marginBottom: spacing.md
  },
  walkNavBtn: {
    flex: 1
  },
  walkNavBtnWide: {
    flex: 1.5
  }
});

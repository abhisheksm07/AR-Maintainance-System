import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCircle2, Lock, ShieldCheck } from 'lucide-react-native';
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

export default function ProcedureScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { procedureCode } = useLocalSearchParams<{ procedureCode?: string }>();
  const flow = useProcedureFlow(String(procedureCode || ''));

  const [safetyChecked, setSafetyChecked] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);

  const sortedSteps = useMemo(() => getSortedSteps(flow.procedure), [flow.procedure]);
  const completedNumbers = useMemo(
    () => new Set((flow.session?.completedSteps || []).map((entry) => entry.stepNumber)),
    [flow.session]
  );
  const stepPosition = flow.currentStep
    ? sortedSteps.findIndex((step) => step.stepNumber === flow.currentStep?.stepNumber) + 1
    : 0;

  useEffect(() => {
    setSafetyChecked(false);
  }, [flow.currentStep?.stepNumber, flow.session?._id]);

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

  const renderOverview = () => (
    <>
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
          {flow.machine?.machineId || flow.procedure?.machineId} ·{' '}
          {flow.machine?.location || 'Location not set'} · {sortedSteps.length} steps ·{' '}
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
      </Card>

      {flow.offline ? (
        <>
          <Card style={styles.offlineCard}>
            <View style={styles.stateHeader}>
              <ShieldCheck size={18} color={colors.amber} />
              <Text style={styles.stateTitle}>Offline - read only</Text>
            </View>
            <Text style={styles.stateText}>
              Cached procedure saved at {formatSavedAt(flow.savedAt)}. Steps can be read, but
              Start, Resume, Complete, and Abandon stay disabled until the backend is reachable.
            </Text>
            <PrimaryButton
              title="Start guided procedure"
              onPress={handleStart}
              disabled
              testID="procedure-start"
            />
            <Text style={styles.offlineHint}>
              Reconnect to start, resume, complete, or abandon a procedure.
            </Text>
          </Card>
          {renderReadOnlySteps()}
        </>
      ) : flow.relation === 'resume' && flow.activeSession ? (
        <Card style={styles.stateCard} testID="procedure-resume-card">
          <View style={styles.stateHeader}>
            <ShieldCheck size={18} color={colors.green} />
            <Text style={styles.stateTitle}>Resume in-progress session</Text>
          </View>
          <Text style={styles.stateText}>
            You already have an active session for {flow.procedure?.procedureCode} on{' '}
            {flow.activeSession.machineId}. {completedStepCount(flow.activeSession)} of{' '}
            {flow.totalSteps} steps completed.
          </Text>
          <ProgressBar
            value={completedStepCount(flow.activeSession)}
            max={Math.max(flow.totalSteps, 1)}
            color={colors.green}
          />
          <Text style={styles.stateHint}>
            Resume where you left off. Resuming does not create a duplicate session.
          </Text>
          <PrimaryButton
            title="Resume procedure"
            onPress={handleResume}
            testID="procedure-resume"
            style={styles.primaryAction}
          />
          <SecondaryButton
            title="Abandon session"
            onPress={() => setConfirmAbandon(true)}
            disabled={flow.offline || flow.aborting}
            testID="procedure-abandon"
          />
          {renderAbandonPanel()}
        </Card>
      ) : flow.relation === 'blocked' ? (
        <Card style={styles.stateCard} testID="procedure-blocked-card">
          <View style={styles.stateHeader}>
            <Lock size={18} color={colors.amber} />
            <Text style={styles.stateTitle}>Machine lock is held</Text>
          </View>
          <Text style={styles.stateText}>
            {flow.holderMessage ||
              'An active maintenance session already exists for this machine. Starting a duplicate is blocked.'}
          </Text>
          <Text style={styles.stateHint}>
            Only one maintenance session can be in progress on a machine. The holder must resume or
            abandon it before another procedure can start.
          </Text>
          <SecondaryButton
            title="Check again"
            onPress={() => void flow.checkActive()}
            testID="procedure-check-active"
            style={styles.primaryAction}
          />
          {flow.activeSession &&
          user &&
          flow.activeSession.technicianBadgeId === user.badgeId &&
          flow.activeSession.procedureCode !== flow.procedure?.procedureCode ? (
            <SecondaryButton
              title={`Open active ${flow.activeSession.procedureCode}`}
              onPress={() =>
                router.push(`/(app)/procedures/${flow.activeSession?.procedureCode || ''}`)
              }
              testID="procedure-open-active"
            />
          ) : null}
        </Card>
      ) : (
        <Card style={styles.stateCard}>
          <View style={styles.stateHeader}>
            <ShieldCheck size={18} color={colors.accentInk} />
            <Text style={styles.stateTitle}>Ready to start</Text>
          </View>
          <Text style={styles.stateText}>
            Starting opens one server-tracked MOBILE maintenance session for your badge. Every
            safety-critical step requires the LOTO confirmation before it can be completed.
          </Text>
          <PrimaryButton
            title="Start guided procedure"
            onPress={handleStart}
            loading={flow.starting}
            disabled={flow.offline}
            testID="procedure-start"
            style={styles.primaryAction}
          />
        </Card>
      )}
    </>
  );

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
  }
});

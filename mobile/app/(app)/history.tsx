import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { History as HistoryIcon, ShieldCheck } from 'lucide-react-native';
import {
  getApiErrorMessage,
  maintenanceApi,
  type MaintenanceHistoryResponse,
  type MaintenanceSession
} from '../../src/api';
import { completedStepCount, formatDateTime } from '../../src/format';
import { readCache, useAuth, writeCache } from '../../src/state';
import { colors, fonts, radii, spacing, type } from '../../src/theme';
import {
  BackButton,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StaleDataBanner,
  StatusBadge,
  TextField
} from '../../src/ui/base';

function HistoryCard({ session }: { session: MaintenanceSession }) {
  const steps = completedStepCount(session);
  return (
    <Card style={styles.historyCard} testID={`history-card-${session._id}`}>
      <View style={styles.cardTop}>
        <View style={styles.cardIdentity}>
          <Text style={styles.procedureCode} numberOfLines={2}>
            {session.procedureCode}
          </Text>
          <Text style={styles.machineId}>{session.machineId}</Text>
        </View>
        <StatusBadge status={session.status} />
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>TECHNICIAN</Text>
        <Text style={styles.metaValue}>
          {session.technicianName || 'Unknown'} ({session.technicianBadgeId || '-'})
        </Text>
      </View>
      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>EXECUTION</Text>
        <Text style={styles.metaValue}>{session.executionMode || 'UNKNOWN'}</Text>
      </View>
      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>PROGRESS</Text>
        <Text style={styles.metaValue} testID={`history-completed-steps-${session._id}`}>
          {steps} completed step{steps === 1 ? '' : 's'}
        </Text>
      </View>
      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>STARTED</Text>
        <Text style={styles.metaValue}>{formatDateTime(session.createdAt)}</Text>
      </View>
      {session.completedAt ? (
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>COMPLETED</Text>
          <Text style={styles.metaValue}>{formatDateTime(session.completedAt)}</Text>
        </View>
      ) : null}
      {session.notes ? (
        <View style={styles.notesBlock}>
          <Text style={styles.metaLabel}>NOTES</Text>
          <Text style={styles.notesText}>{session.notes}</Text>
        </View>
      ) : null}
    </Card>
  );
}

export default function HistoryScreen() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const [machineFilter, setMachineFilter] = useState('');
  const [debouncedFilter, setDebouncedFilter] = useState('');
  const [rows, setRows] = useState<MaintenanceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [confirmReleaseId, setConfirmReleaseId] = useState<string | null>(null);
  const [releasingId, setReleasingId] = useState<string | null>(null);
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedFilter(machineFilter.trim().toUpperCase()), 300);
    return () => clearTimeout(timer);
  }, [machineFilter]);

  const load = useCallback(
    async (manual = false) => {
      const requestId = ++requestIdRef.current;
      const filter = debouncedFilter;
      const cacheKey = filter ? `maintenance.history.${filter}` : 'maintenance.history';
      if (manual) setRefreshing(true);
      else setLoading(true);
      setError(null);
      setReleaseError(null);
      try {
        const response = await maintenanceApi.history(filter || undefined);
        if (requestId !== requestIdRef.current || !mountedRef.current) return;
        const nextRows = Array.isArray(response?.history) ? response.history : [];
        setRows(nextRows);
        setOffline(false);
        setSavedAt(null);
        setError(null);
        try {
          await writeCache<MaintenanceHistoryResponse>(cacheKey, {
            count: nextRows.length,
            history: nextRows
          });
        } catch {
          // Cache writes are best effort.
        }
      } catch (err) {
        if (requestId !== requestIdRef.current || !mountedRef.current) return;
        const cached = await readCache<MaintenanceHistoryResponse>(cacheKey);
        if (requestId !== requestIdRef.current || !mountedRef.current) return;
        if (cached?.data) {
          setRows(Array.isArray(cached.data.history) ? cached.data.history : []);
          setOffline(true);
          setSavedAt(cached.savedAt);
          setError(null);
        } else {
          setError(getApiErrorMessage(err, 'Unable to load maintenance history.'));
        }
      } finally {
        if (requestId === requestIdRef.current && mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [debouncedFilter]
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load])
  );

  const inProgress = useMemo(
    () => rows.filter((session) => session.status === 'IN_PROGRESS'),
    [rows]
  );

  const handleRelease = async (session: MaintenanceSession) => {
    if (releasingId || offline) return;
    setReleasingId(session._id);
    setReleaseError(null);
    try {
      await maintenanceApi.abortSession(session._id);
      if (!mountedRef.current) return;
      setConfirmReleaseId(null);
      await load(false);
    } catch (err) {
      if (mountedRef.current) {
        setReleaseError(getApiErrorMessage(err, 'Unable to release this machine lock.'));
      }
    } finally {
      if (mountedRef.current) setReleasingId(null);
    }
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/(tabs)/index');
  };

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => void load(true)}
      testID="history-screen"
    >
      <BackButton onPress={goBack} label="Back" testID="history-back" />

      <PageHeader
        eyebrow="AUDIT TRAIL"
        title="Maintenance history"
        subtitle="Completed and abandoned procedures with execution mode and completed-step counts."
      />

      {offline ? <StaleDataBanner savedAt={savedAt} /> : null}
      {error && !offline ? (
        <ErrorBanner message={error} onRetry={() => void load(true)} />
      ) : null}

      <View style={styles.filterBlock}>
        <TextField
          label="Filter by machine ID"
          value={machineFilter}
          onChangeText={setMachineFilter}
          placeholder="MACHINE-001"
          autoCapitalize="characters"
          autoCorrect={false}
          testID="history-filter"
          returnKeyType="search"
        />
        {machineFilter.trim() ? (
          <SecondaryButton
            title="Clear machine filter"
            onPress={() => setMachineFilter('')}
            testID="history-clear-filter"
            style={styles.clearButton}
          />
        ) : null}
      </View>

      {isAdmin ? (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>In-progress sessions</Text>
            <Text style={styles.sectionMeta}>{inProgress.length} open</Text>
          </View>
          {releaseError ? <ErrorBanner message={releaseError} /> : null}
          {inProgress.length === 0 ? (
            <Card style={styles.emptyInline}>
              <Text style={styles.emptyInlineText}>No machine locks are held right now.</Text>
            </Card>
          ) : (
            inProgress.map((session) => {
              const confirming = confirmReleaseId === session._id;
              const busy = releasingId === session._id;
              return (
                <Card
                  key={`lock-${session._id}`}
                  style={styles.lockCard}
                  testID={`history-lock-${session._id}`}
                >
                  <View style={styles.cardTop}>
                    <View style={styles.cardIdentity}>
                      <Text style={styles.procedureCode} numberOfLines={2}>
                        {session.procedureCode}
                      </Text>
                      <Text style={styles.machineId}>{session.machineId}</Text>
                    </View>
                    <StatusBadge status={session.status} />
                  </View>
                  <Text style={styles.lockMeta}>
                    Held by {session.technicianName || 'Unknown'} (
                    {session.technicianBadgeId || '-'}) · {completedStepCount(session)} completed
                    step{completedStepCount(session) === 1 ? '' : 's'} · started{' '}
                    {formatDateTime(session.createdAt)}
                  </Text>

                  {confirming ? (
                    <View style={styles.confirmBox}>
                      <Text style={styles.confirmTitle}>Release this machine lock?</Text>
                      <Text style={styles.confirmText}>
                        The session is marked ABORTED. The machine status is restored from its open
                        faults only when no other active session remains on this machine.
                      </Text>
                      <View style={styles.confirmActions}>
                        <SecondaryButton
                          title="Cancel"
                          onPress={() => {
                            setConfirmReleaseId(null);
                            setReleaseError(null);
                          }}
                          disabled={busy}
                          testID="history-release-cancel"
                          style={styles.confirmButton}
                        />
                        <PrimaryButton
                          title={busy ? 'Releasing...' : 'Confirm release lock'}
                          onPress={() => void handleRelease(session)}
                          loading={busy}
                          disabled={offline}
                          testID="history-release-confirm"
                          style={[styles.confirmButton, styles.dangerButton]}
                        />
                      </View>
                    </View>
                  ) : (
                    <SecondaryButton
                      title="Release lock"
                      onPress={() => {
                        setReleaseError(null);
                        setConfirmReleaseId(session._id);
                      }}
                      disabled={offline || Boolean(releasingId)}
                      testID={`history-release-${session._id}`}
                    />
                  )}
                </Card>
              );
            })
          )}
        </>
      ) : null}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>All maintenance sessions</Text>
        <Text style={styles.sectionMeta}>{rows.length} records</Text>
      </View>

      {loading && rows.length === 0 ? (
        <LoadingState label="Loading maintenance history..." />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<HistoryIcon size={20} color={colors.accentInk} />}
          title="No maintenance history"
          description={
            debouncedFilter
              ? `No maintenance sessions were found for ${debouncedFilter}.`
              : 'Completed and abandoned procedures will appear here after field work is recorded.'
          }
        />
      ) : (
        rows.map((session) => <HistoryCard key={session._id} session={session} />)
      )}

      {isAdmin ? (
        <View style={styles.adminNote}>
          <ShieldCheck size={14} color={colors.muted} />
          <Text style={styles.adminNoteText}>
            Admins can release stale locks here; every release is enforced by the backend.
          </Text>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filterBlock: {
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  clearButton: {
    alignSelf: 'flex-start'
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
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
  emptyInline: {
    marginBottom: spacing.md
  },
  emptyInlineText: {
    ...type.muted
  },
  lockCard: {
    marginBottom: spacing.md,
    gap: spacing.sm
  },
  lockMeta: {
    ...type.muted
  },
  historyCard: {
    marginBottom: spacing.md,
    gap: spacing.xs
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.xs
  },
  cardIdentity: {
    flex: 1,
    gap: 2
  },
  procedureCode: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.ink
  },
  machineId: {
    ...type.label,
    color: colors.inkSoft
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm
  },
  metaValue: {
    ...type.bodySoft,
    flex: 1
  },
  metaLabel: {
    ...type.label,
    fontSize: 10,
    width: 86,
    paddingTop: 3
  },
  notesBlock: {
    marginTop: spacing.xs,
    gap: 2
  },
  notesText: {
    ...type.bodySoft
  },
  confirmBox: {
    marginTop: spacing.xs,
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
  adminNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.sm
  },
  adminNoteText: {
    ...type.muted,
    fontSize: 12,
    textAlign: 'center',
    flexShrink: 1
  }
});

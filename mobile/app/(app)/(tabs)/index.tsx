import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Activity,
  ChevronRight,
  Clock,
  History as HistoryIcon,
  QrCode,
  TriangleAlert,
  Wrench
} from 'lucide-react-native';
import { getApiErrorMessage, maintenanceApi, type MaintenanceHistoryResponse, type MaintenanceSession } from '../../../src/api';
import { formatDateTime, machineStatusLabel, completedStepCount } from '../../../src/format';
import { sortAttentionMachines, useFleetMachines } from '../../../src/fleet';
import { readCache, useAuth, writeCache } from '../../../src/state';
import { colors, fonts, radii, spacing, type } from '../../../src/theme';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  Screen,
  StaleDataBanner,
  StatusBadge
} from '../../../src/ui/base';

const HISTORY_CACHE_KEY = 'maintenance.history';

function QuickAction({
  label,
  hint,
  onPress,
  icon,
  testID
}: {
  label: string;
  hint: string;
  onPress: () => void;
  icon: React.ReactNode;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      style={({ pressed }) => [styles.quickAction, pressed ? styles.pressed : null]}
    >
      <View style={styles.quickIcon}>{icon}</View>
      <View style={styles.quickCopy}>
        <Text style={styles.quickLabel}>{label}</Text>
        <Text style={styles.quickHint}>{hint}</Text>
      </View>
      <ChevronRight size={16} color={colors.muted} />
    </Pressable>
  );
}

function FleetCount({
  label,
  value,
  tone
}: {
  label: string;
  value: number;
  tone: 'ink' | 'green' | 'amber' | 'blue';
}) {
  const color =
    tone === 'green'
      ? colors.green
      : tone === 'amber'
      ? colors.amber
      : tone === 'blue'
      ? colors.blue
      : colors.ink;
  return (
    <View style={styles.countTile}>
      <Text style={[styles.countValue, { color }]}>{value}</Text>
      <Text style={styles.countLabel}>{label}</Text>
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const fleet = useFleetMachines(true);
  const [history, setHistory] = useState<MaintenanceSession[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyRefreshing, setHistoryRefreshing] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyOffline, setHistoryOffline] = useState(false);
  const [historySavedAt, setHistorySavedAt] = useState<string | null>(null);

  const loadHistory = useCallback(async (manual = false) => {
    if (manual) setHistoryRefreshing(true);
    try {
      const response = await maintenanceApi.history();
      const rows = Array.isArray(response?.history) ? response.history : [];
      setHistory(rows);
      setHistoryOffline(false);
      setHistorySavedAt(null);
      setHistoryError(null);
      try {
        await writeCache<MaintenanceHistoryResponse>(HISTORY_CACHE_KEY, {
          count: rows.length,
          history: rows
        });
      } catch {
        // Cache writes are best effort.
      }
    } catch (error) {
      const cached = await readCache<MaintenanceHistoryResponse>(HISTORY_CACHE_KEY);
      if (cached) {
        setHistory(Array.isArray(cached.data?.history) ? cached.data.history : []);
        setHistoryOffline(true);
        setHistorySavedAt(cached.savedAt);
        setHistoryError(null);
      } else {
        setHistoryError(getApiErrorMessage(error, 'Unable to load recent maintenance.'));
      }
    } finally {
      setHistoryLoading(false);
      setHistoryRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadHistory(false);
    }, [loadHistory])
  );

  const attention = useMemo(() => sortAttentionMachines(fleet.machines), [fleet.machines]);
  const recentHistory = history.slice(0, 3);
  const firstName = String(user?.name || 'Technician').split(' ')[0];

  const onRefresh = () => {
    void fleet.refresh(true);
    void loadHistory(true);
  };

  return (
    <Screen
      refreshing={fleet.refreshing || historyRefreshing}
      onRefresh={onRefresh}
      testID="home-screen"
    >
      <PageHeader
        eyebrow="FIELD DESK"
        title={`Hi, ${firstName}`}
        subtitle={`Badge ${user?.badgeId || 'unknown'} · ${user?.role || 'TECHNICIAN'}`}
        right={
          <View
            style={[
              styles.livePill,
              fleet.offline ? styles.livePillOffline : fleet.connected ? styles.livePillLive : null
            ]}
            accessibilityLabel={fleet.offline ? 'Offline' : fleet.connected ? 'Live updates connected' : 'Connecting live updates'}
          >
            <View
              style={[
                styles.liveDot,
                {
                  backgroundColor: fleet.offline
                    ? colors.muted
                    : fleet.connected
                    ? colors.green
                    : colors.amber
                }
              ]}
            />
            <Text style={styles.livePillText}>
              {fleet.offline ? 'Offline' : fleet.connected ? 'Live' : 'Syncing'}
            </Text>
          </View>
        }
      />

      {fleet.offline ? <StaleDataBanner savedAt={fleet.savedAt} /> : null}
      {fleet.error && !fleet.offline ? (
        <ErrorBanner message={fleet.error} onRetry={() => void fleet.refresh(true)} />
      ) : null}

      {fleet.loading && fleet.machines.length === 0 ? (
        <LoadingState label="Loading fleet status..." />
      ) : (
        <>
          <View style={styles.countGrid}>
            <FleetCount label="Machines" value={fleet.counts.total} tone="ink" />
            <FleetCount label="Operational" value={fleet.counts.operational} tone="green" />
            <FleetCount label="Attention" value={fleet.counts.attention} tone="amber" />
            <FleetCount label="Maintenance" value={fleet.counts.maintenance} tone="blue" />
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Quick actions</Text>
          </View>
          <View style={styles.quickGrid}>
            <QuickAction
              label="Scan machine"
              hint="Open a QR label"
              onPress={() => router.push('/(app)/(tabs)/scan')}
              icon={<QrCode size={18} color={colors.accentInk} />}
              testID="quick-scan"
            />
            <QuickAction
              label="Fixes catalog"
              hint="Find a guided fix"
              onPress={() => router.push('/(app)/(tabs)/fixes')}
              icon={<Wrench size={18} color={colors.accentInk} />}
              testID="quick-fixes"
            />
            <QuickAction
              label="History"
              hint="Audit trail"
              onPress={() => router.push('/(app)/history')}
              icon={<HistoryIcon size={18} color={colors.accentInk} />}
              testID="quick-history"
            />
            <QuickAction
              label="Attention list"
              hint={`${fleet.counts.attention} machine${fleet.counts.attention === 1 ? '' : 's'} need a look`}
              onPress={() =>
                router.push({ pathname: '/(app)/(tabs)/machines', params: { attention: '1' } })
              }
              icon={<TriangleAlert size={18} color={colors.accentInk} />}
              testID="quick-attention"
            />
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Attention list</Text>
            <Text style={styles.sectionMeta}>{attention.length} flagged</Text>
          </View>

          {attention.length === 0 ? (
            <Card style={styles.allClear}>
              <View style={styles.allClearRow}>
                <Activity size={18} color={colors.green} />
                <Text style={styles.allClearTitle}>All clear</Text>
              </View>
              <Text style={styles.allClearText}>
                No WARNING or CRITICAL machines in the visible fleet.
              </Text>
            </Card>
          ) : (
            attention.map((machine) => (
              <Card
                key={machine.machineId}
                onPress={() => router.push(`/(app)/machines/${machine.machineId}`)}
                accessibilityLabel={`Open ${machine.machineId}`}
                style={styles.machineCard}
                testID={`attention-${machine.machineId}`}
              >
                <View style={styles.machineTop}>
                  <Text style={styles.machineId}>{machine.machineId}</Text>
                  <StatusBadge status={machine.status} />
                </View>
                <Text style={styles.machineName}>{machine.name}</Text>
                <Text style={styles.machineMeta}>
                  {machine.location || 'Location not set'} · {machine.category}
                </Text>
              </Card>
            ))
          )}
        </>
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Recent maintenance</Text>
        <Pressable
          onPress={() => router.push('/(app)/history')}
          accessibilityRole="button"
          accessibilityLabel="View all maintenance history"
          hitSlop={8}
          style={styles.sectionLink}
        >
          <Text style={styles.sectionLinkText}>View all</Text>
        </Pressable>
      </View>

      {historyOffline ? <StaleDataBanner savedAt={historySavedAt} /> : null}
      {historyError ? (
        <ErrorBanner message={historyError} onRetry={() => void loadHistory(true)} />
      ) : historyLoading ? (
        <LoadingState label="Loading recent maintenance..." />
      ) : recentHistory.length === 0 ? (
        <EmptyState
          title="No maintenance logged yet"
          description="Completed and abandoned procedures will appear here."
          icon={<Clock size={20} color={colors.accentInk} />}
        />
      ) : (
        recentHistory.map((session) => (
          <Card key={session._id} style={styles.historyCard}>
            <View style={styles.machineTop}>
              <Text style={styles.procedureCode} numberOfLines={1}>
                {session.procedureCode}
              </Text>
              <StatusBadge status={session.status} label={machineStatusLabel(session.status)} />
            </View>
            <Text style={styles.machineName}>{session.machineId}</Text>
            <Text style={styles.machineMeta}>
              {completedStepCount(session)} completed step
              {completedStepCount(session) === 1 ? '' : 's'} ·{' '}
              {formatDateTime(session.completedAt || session.createdAt)}
            </Text>
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
    marginTop: 4
  },
  livePillLive: {
    backgroundColor: colors.greenSoft
  },
  livePillOffline: {
    backgroundColor: colors.amberSoft
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4
  },
  livePillText: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    color: colors.inkSoft
  },
  countGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.xl
  },
  countTile: {
    flexGrow: 1,
    flexBasis: '47%',
    minWidth: 130,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    padding: spacing.md,
    gap: 2
  },
  countValue: {
    fontFamily: fonts.bold,
    fontSize: 26,
    lineHeight: 30
  },
  countLabel: {
    ...type.label,
    letterSpacing: 0.5
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    marginBottom: spacing.md
  },
  sectionTitle: {
    ...type.section
  },
  sectionMeta: {
    ...type.mono,
    color: colors.muted
  },
  sectionLink: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs
  },
  sectionLinkText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.accentInk
  },
  quickGrid: {
    gap: spacing.sm,
    marginBottom: spacing.xl
  },
  quickAction: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm
  },
  pressed: {
    backgroundColor: colors.surfaceMuted
  },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  quickCopy: {
    flex: 1,
    gap: 1
  },
  quickLabel: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.ink
  },
  quickHint: {
    ...type.muted
  },
  allClear: {
    marginBottom: spacing.md,
    gap: spacing.xs
  },
  allClearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  allClearTitle: {
    ...type.section
  },
  allClearText: {
    ...type.bodySoft,
    color: colors.muted
  },
  machineCard: {
    marginBottom: spacing.md,
    gap: spacing.xs
  },
  machineTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  machineId: {
    ...type.label,
    color: colors.ink,
    flexShrink: 1
  },
  machineName: {
    ...type.section,
    fontSize: 16
  },
  machineMeta: {
    ...type.muted
  },
  historyCard: {
    marginBottom: spacing.md,
    gap: spacing.xs
  },
  procedureCode: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.ink,
    flex: 1,
    marginRight: spacing.sm
  }
});

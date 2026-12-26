import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Factory, Plus, Trash2 } from 'lucide-react-native';
import { getApiErrorMessage, machinesApi, type Machine } from '../../../src/api';
import { useFleetMachines } from '../../../src/fleet';
import { useAuth } from '../../../src/state';
import { colors, fonts, radii, spacing, type } from '../../../src/theme';
import { AdminOnlyNotice, DeleteMachineDialog } from '../../../src/ui/admin';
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
  StatusBadge
} from '../../../src/ui/base';

function CountTile({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <View style={styles.countTile}>
      <Text style={[styles.countValue, { color: tone }]}>{value}</Text>
      <Text style={styles.countLabel}>{label}</Text>
    </View>
  );
}

export default function AdminConsoleScreen() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const fleet = useFleetMachines(false);
  const [deleteTarget, setDeleteTarget] = useState<Machine | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/(tabs)/profile');
  };

  const handleDelete = async (machineId: string) => {
    if (deleting || !deleteTarget) return;
    if (fleet.offline) {
      setDeleteError('Offline - deleting a machine requires a connection to the backend.');
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      const response = await machinesApi.remove(machineId);
      setDeleteTarget(null);
      setFeedback(response?.message || `Deleted ${machineId}`);
      await fleet.refresh(true);
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, 'Unable to delete this machine.'));
    } finally {
      setDeleting(false);
    }
  };

  if (!isAdmin) {
    return (
      <Screen testID="admin-denied-screen">
        <BackButton onPress={goBack} label="Back" />
        <AdminOnlyNotice />
      </Screen>
    );
  }

  return (
    <Screen
      refreshing={fleet.refreshing}
      onRefresh={() => void fleet.refresh(true)}
      testID="admin-screen"
    >
      <BackButton onPress={goBack} label="Back" testID="admin-back" />
      <PageHeader
        eyebrow="ADMIN CONSOLE"
        title="Fleet administration"
        subtitle="Register new assets or remove machine records. Every action is enforced by the backend for administrators only."
      />

      <PrimaryButton
        title="Register new machine"
        onPress={() => router.push('/(app)/admin/register')}
        testID="admin-register-link"
        style={styles.registerButton}
      />

      {fleet.offline ? <StaleDataBanner savedAt={fleet.savedAt} /> : null}
      {fleet.error && !fleet.offline ? (
        <ErrorBanner message={fleet.error} onRetry={() => void fleet.refresh(true)} />
      ) : null}

      {feedback ? (
        <View style={styles.feedbackBanner} accessibilityLiveRegion="polite">
          <Text style={styles.feedbackText}>{feedback}</Text>
        </View>
      ) : null}

      <View style={styles.countGrid}>
        <CountTile label="Machines" value={fleet.counts.total} tone={colors.ink} />
        <CountTile label="Operational" value={fleet.counts.operational} tone={colors.green} />
        <CountTile label="Attention" value={fleet.counts.attention} tone={colors.amber} />
        <CountTile label="Maintenance" value={fleet.counts.maintenance} tone={colors.blue} />
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Registered machines</Text>
        <Text style={styles.sectionMeta}>{fleet.machines.length} records</Text>
      </View>

      {fleet.loading && fleet.machines.length === 0 ? (
        <LoadingState label="Loading machine records..." />
      ) : fleet.machines.length === 0 ? (
        <EmptyState
          icon={<Factory size={20} color={colors.accentInk} />}
          title="No machines registered"
          description="Register the first machine to make it available in the fleet and scanner."
          actionLabel="Register new machine"
          onAction={() => router.push('/(app)/admin/register')}
        />
      ) : (
        fleet.machines.map((machine) => (
          <Card key={machine.machineId} style={styles.machineCard} testID={`admin-machine-${machine.machineId}`}>
            <View style={styles.machineTop}>
              <View style={styles.machineCopy}>
                <Text style={styles.machineId}>{machine.machineId}</Text>
                <Text style={styles.machineName}>{machine.name}</Text>
              </View>
              <StatusBadge status={machine.status} />
            </View>
            <Text style={styles.machineMeta}>
              {machine.category} · {machine.modelNumber} · {machine.location || 'Location not set'}
            </Text>
            <View style={styles.machineActions}>
              <SecondaryButton
                title="Open"
                onPress={() => router.push(`/(app)/machines/${machine.machineId}`)}
                testID={`admin-open-${machine.machineId}`}
                style={styles.machineAction}
              />
              <SecondaryButton
                title="Delete"
                onPress={() => {
                  setDeleteError(null);
                  setFeedback(null);
                  setDeleteTarget(machine);
                }}
                disabled={fleet.offline || deleting}
                accessibilityLabel={`Delete machine ${machine.machineId}`}
                testID={`admin-delete-${machine.machineId}`}
                style={styles.machineAction}
              />
            </View>
          </Card>
        ))
      )}

      <View style={styles.footNote}>
        <Trash2 size={14} color={colors.muted} />
        <Text style={styles.footNoteText}>
          Deleting removes the machine record only. Related faults, readings, procedures, guides,
          and history remain in the database.
        </Text>
      </View>

      <DeleteMachineDialog
        visible={Boolean(deleteTarget)}
        machine={deleteTarget}
        onCancel={() => {
          if (deleting) return;
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        onConfirm={(machineId) => void handleDelete(machineId)}
        busy={deleting}
        error={deleteError}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  registerButton: {
    marginBottom: spacing.lg
  },
  feedbackBanner: {
    backgroundColor: colors.greenSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md
  },
  feedbackText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.green
  },
  countGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md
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
  machineCard: {
    marginBottom: spacing.md,
    gap: spacing.sm
  },
  machineTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm
  },
  machineCopy: {
    flex: 1,
    gap: 2
  },
  machineId: {
    ...type.label,
    color: colors.ink
  },
  machineName: {
    ...type.section,
    fontSize: 16
  },
  machineMeta: {
    ...type.muted
  },
  machineActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  machineAction: {
    flexGrow: 1,
    minWidth: 120
  },
  footNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xs
  },
  footNoteText: {
    ...type.muted,
    flex: 1,
    fontSize: 12
  }
});

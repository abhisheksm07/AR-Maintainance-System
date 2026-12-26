import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight, Factory, ShieldCheck } from 'lucide-react-native';
import { formatNumber } from '../../../src/format';
import { sortAttentionMachines, useFleetMachines } from '../../../src/fleet';
import { useAuth } from '../../../src/state';
import { colors, fonts, radii, spacing, type } from '../../../src/theme';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  Screen,
  SecondaryButton,
  SegmentedControl,
  StaleDataBanner,
  StatusBadge,
  TextField
} from '../../../src/ui/base';

export default function FleetScreen() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const params = useLocalSearchParams<{ attention?: string }>();
  const fleet = useFleetMachines(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [attentionOnly, setAttentionOnly] = useState(params.attention === '1');

  useEffect(() => {
    if (params.attention === '1') setAttentionOnly(true);
  }, [params.attention]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim().toLowerCase()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const machine of fleet.machines) {
      if (machine.category) unique.add(machine.category);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [fleet.machines]);

  const categoryOptions = useMemo(
    () => [{ label: 'All categories', value: 'ALL' }, ...categories.map((item) => ({ label: item, value: item }))],
    [categories]
  );

  const filteredMachines = useMemo(() => {
    const base = attentionOnly ? sortAttentionMachines(fleet.machines) : fleet.machines;
    return base.filter((machine) => {
      if (category !== 'ALL' && machine.category !== category) return false;
      if (!debouncedSearch) return true;
      const haystack = [
        machine.machineId,
        machine.name,
        machine.modelNumber,
        machine.location,
        machine.qrIdentifier,
        machine.category
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(debouncedSearch);
    });
  }, [fleet.machines, attentionOnly, category, debouncedSearch]);

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCategory('ALL');
    setAttentionOnly(false);
  };

  return (
    <Screen refreshing={fleet.refreshing} onRefresh={() => void fleet.refresh(true)} testID="fleet-screen">
      <PageHeader
        eyebrow="MACHINE LIBRARY"
        title="Fleet"
        subtitle={`${fleet.counts.total} machine${fleet.counts.total === 1 ? '' : 's'} · ${fleet.counts.attention} need attention`}
      />

      {isAdmin ? (
        <SecondaryButton
          title="Admin console"
          onPress={() => router.push('/(app)/admin')}
          testID="fleet-admin-console"
          style={styles.adminShortcut}
        />
      ) : null}

      {fleet.offline ? <StaleDataBanner savedAt={fleet.savedAt} /> : null}
      {fleet.error && !fleet.offline ? (
        <ErrorBanner message={fleet.error} onRetry={() => void fleet.refresh(true)} />
      ) : null}

      <View style={styles.filters}>
        <TextField
          label="Search fleet"
          value={search}
          onChangeText={setSearch}
          placeholder="ID, name, model, or location"
          autoCapitalize="none"
          testID="fleet-search"
        />
        <View style={styles.attentionRow}>
          <Pressable
            onPress={() => setAttentionOnly((previous) => !previous)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: attentionOnly }}
            accessibilityLabel="Show attention machines only"
            style={[styles.filterChip, attentionOnly ? styles.filterChipSelected : null]}
            testID="fleet-attention-only"
          >
            <Text style={[styles.filterChipText, attentionOnly ? styles.filterChipTextSelected : null]}>
              Attention only ({fleet.counts.attention})
            </Text>
          </Pressable>
        </View>
        {categories.length > 0 ? (
          <View style={styles.categoryGroup}>
            <Text style={type.label}>CATEGORY</Text>
            <SegmentedControl
              options={categoryOptions}
              value={category}
              onChange={setCategory}
            />
          </View>
        ) : null}
      </View>

      {fleet.loading && fleet.machines.length === 0 ? (
        <LoadingState label="Loading machines..." />
      ) : filteredMachines.length === 0 ? (
        <EmptyState
          icon={<Factory size={20} color={colors.accentInk} />}
          title={fleet.machines.length === 0 ? 'No machines registered' : 'No machines match these filters'}
          description={
            fleet.machines.length === 0
              ? 'Machines will appear here once an administrator registers them.'
              : 'Try a different search, category, or attention filter.'
          }
          actionLabel={fleet.machines.length > 0 ? 'Clear filters' : undefined}
          onAction={fleet.machines.length > 0 ? clearFilters : undefined}
        />
      ) : (
        filteredMachines.map((machine) => (
          <Card
            key={machine.machineId}
            onPress={() => router.push(`/(app)/machines/${machine.machineId}`)}
            accessibilityLabel={`Open ${machine.machineId}`}
            style={styles.machineCard}
            testID={`fleet-machine-${machine.machineId}`}
          >
            <View style={styles.machineTop}>
              <View style={styles.machineIdentity}>
                <Text style={styles.machineId}>{machine.machineId}</Text>
                <Text style={styles.machineName} numberOfLines={2}>
                  {machine.name}
                </Text>
              </View>
              <StatusBadge status={machine.status} />
            </View>
            <Text style={styles.machineMeta}>
              {machine.modelNumber} · {machine.category}
            </Text>
            <View style={styles.machineFooter}>
              <View style={styles.machineLocation}>
                <Factory size={13} color={colors.muted} />
                <Text style={styles.machineLocationText} numberOfLines={1}>
                  {machine.location || 'Location not set'}
                </Text>
              </View>
              <View style={styles.machineRating}>
                {machine.specifications?.ratedPowerKw ? (
                  <Text style={styles.machineRatingText}>
                    {formatNumber(machine.specifications.ratedPowerKw)} kW
                  </Text>
                ) : null}
                <ChevronRight size={16} color={colors.muted} />
              </View>
            </View>
          </Card>
        ))
      )}

      {isAdmin ? (
        <View style={styles.adminNote}>
          <ShieldCheck size={14} color={colors.muted} />
          <Text style={styles.adminNoteText}>
            Admin actions are enforced by the server on every request.
          </Text>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  adminShortcut: {
    marginBottom: spacing.md
  },
  filters: {
    gap: spacing.md,
    marginBottom: spacing.lg
  },
  attentionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  filterChip: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surfaceRaised,
    justifyContent: 'center'
  },
  filterChipSelected: {
    backgroundColor: colors.ink,
    borderColor: colors.ink
  },
  filterChipText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.ink
  },
  filterChipTextSelected: {
    color: colors.white
  },
  categoryGroup: {
    gap: spacing.sm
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
  machineIdentity: {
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
    ...type.muted,
    color: colors.muted
  },
  machineFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs
  },
  machineLocation: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  machineLocationText: {
    ...type.muted,
    flex: 1
  },
  machineRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  machineRatingText: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.inkSoft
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
    fontSize: 12
  }
});

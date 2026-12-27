import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Wrench } from 'lucide-react-native';
import {
  getApiErrorMessage,
  maintenanceApi,
  type MaintenanceAssistsResponse,
  type TroubleshootGuide
} from '../../../src/api';
import { readCache, writeCache } from '../../../src/state';
import { colors, spacing, type } from '../../../src/theme';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
  Screen,
  SegmentedControl,
  StaleDataBanner,
  TextField
} from '../../../src/ui/base';
import { GuideCard, GuideDetailSheet } from '../../../src/ui/domain';
import { buildArRouteParams } from '../../../src/viewer';

const GUIDES_CACHE_KEY = 'guides.catalog';

const SEVERITY_OPTIONS = [
  { label: 'All severities', value: 'ALL' },
  { label: 'Critical', value: 'CRITICAL' },
  { label: 'Warning', value: 'WARNING' },
  { label: 'Advisory', value: 'ADVISORY' }
];

export default function FixesScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [severity, setSeverity] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [machineId, setMachineId] = useState('ALL');
  const [guides, setGuides] = useState<TroubleshootGuide[]>([]);
  const [facetGuides, setFacetGuides] = useState<TroubleshootGuide[]>([]);
  const [selectedGuide, setSelectedGuide] = useState<TroubleshootGuide | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const params = useMemo(
    () => ({
      ...(debouncedSearch ? { q: debouncedSearch } : {}),
      ...(severity !== 'ALL' ? { severity } : {}),
      ...(category !== 'ALL' ? { category } : {}),
      ...(machineId !== 'ALL' ? { machineId } : {})
    }),
    [debouncedSearch, severity, category, machineId]
  );
  const isUnfiltered =
    !debouncedSearch && severity === 'ALL' && category === 'ALL' && machineId === 'ALL';

  const load = useCallback(
    async (manual = false) => {
      const requestId = ++requestIdRef.current;
      if (manual) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const response = await maintenanceApi.assists(params);
        if (requestId !== requestIdRef.current) return;
        const rows = Array.isArray(response?.assists) ? response.assists : [];
        setGuides(rows);
        if (isUnfiltered) {
          setFacetGuides(rows);
        } else {
          setFacetGuides((previous) => (previous.length === 0 ? rows : previous));
        }
        setOffline(false);
        setSavedAt(null);
        try {
          await writeCache<MaintenanceAssistsResponse>(GUIDES_CACHE_KEY, {
            count: rows.length,
            assists: rows
          });
        } catch {
          // Cache writes are best effort.
        }
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        const cached = await readCache<MaintenanceAssistsResponse>(GUIDES_CACHE_KEY);
        if (requestId !== requestIdRef.current) return;
        if (cached) {
          const rows = Array.isArray(cached.data?.assists) ? cached.data.assists : [];
          setGuides(rows);
          setFacetGuides((previous) => (previous.length === 0 ? rows : previous));
          setOffline(true);
          setSavedAt(cached.savedAt);
          setError(null);
        } else {
          setError(getApiErrorMessage(err, 'Unable to load the troubleshooting catalog.'));
        }
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [params, isUnfiltered]
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const categoryOptions = useMemo(() => {
    const source = facetGuides.length > 0 ? facetGuides : guides;
    const unique = Array.from(new Set(source.map((guide) => guide.category).filter(Boolean))).sort(
      (a, b) => a.localeCompare(b)
    );
    return [{ label: 'All categories', value: 'ALL' }, ...unique.map((item) => ({ label: item, value: item }))];
  }, [facetGuides, guides]);

  const machineOptions = useMemo(() => {
    const source = facetGuides.length > 0 ? facetGuides : guides;
    const unique = Array.from(new Set(source.map((guide) => guide.machineId).filter(Boolean))).sort(
      (a, b) => a.localeCompare(b)
    );
    return [
      { label: 'All machines', value: 'ALL' },
      ...unique.map((item) => ({ label: item, value: item }))
    ];
  }, [facetGuides, guides]);

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => void load(true)}
      testID="fixes-screen"
    >
      <PageHeader
        eyebrow="FIXES CATALOG"
        title="Fixes"
        subtitle="Problem-by-problem guides with likely causes, 60-second checks, immediate fixes, and safety warnings."
      />

      {offline ? <StaleDataBanner savedAt={savedAt} /> : null}
      {error ? <ErrorBanner message={error} onRetry={() => void load(true)} /> : null}

      <View style={styles.filters}>
        <TextField
          label="Search fixes"
          value={search}
          onChangeText={setSearch}
          placeholder="Symptom, fault, or component"
          autoCapitalize="none"
          testID="fixes-search"
        />
        <View style={styles.filterGroup}>
          <Text style={type.label}>SEVERITY</Text>
          <SegmentedControl options={SEVERITY_OPTIONS} value={severity} onChange={setSeverity} />
        </View>
        {categoryOptions.length > 1 ? (
          <View style={styles.filterGroup}>
            <Text style={type.label}>CATEGORY</Text>
            <SegmentedControl options={categoryOptions} value={category} onChange={setCategory} />
          </View>
        ) : null}
        {machineOptions.length > 1 ? (
          <View style={styles.filterGroup}>
            <Text style={type.label}>MACHINE</Text>
            <SegmentedControl options={machineOptions} value={machineId} onChange={setMachineId} />
          </View>
        ) : null}
      </View>

      <View style={styles.resultsHeader}>
        <Text style={styles.resultsCount}>
          {guides.length} guide{guides.length === 1 ? '' : 's'}
        </Text>
        {loading && guides.length > 0 ? <Text style={styles.resultsUpdating}>Updating...</Text> : null}
      </View>

      {loading && guides.length === 0 ? (
        <LoadingState label="Loading troubleshooting guides..." />
      ) : guides.length === 0 ? (
        <EmptyState
          icon={<Wrench size={20} color={colors.accentInk} />}
          title="No guides found"
          description="Try a different search term or clear one of the filters."
        />
      ) : (
        guides.map((guide) => (
          <GuideCard
            key={guide._id || guide.guideCode}
            guide={guide}
            showActiveFault={false}
            onPress={() => setSelectedGuide(guide)}
            onOpenAR={(target) =>
              router.push(
                buildArRouteParams({
                  machineId: target.machineId,
                  guideCode: target.guideCode,
                  procedureCode: target.recommendedProcedureCode,
                  part: target.affectedComponentKey
                })
              )
            }
          />
        ))
      )}

      <GuideDetailSheet
        guide={selectedGuide}
        visible={Boolean(selectedGuide)}
        onClose={() => setSelectedGuide(null)}
        onOpenMachine={(targetMachineId) => {
          setSelectedGuide(null);
          router.push(`/(app)/machines/${targetMachineId}`);
        }}
        onOpenAR={(target) => {
          setSelectedGuide(null);
          router.push(
            buildArRouteParams({
              machineId: target.machineId,
              guideCode: target.guideCode,
              procedureCode: target.recommendedProcedureCode,
              part: target.affectedComponentKey
            })
          );
        }}
        onStartProcedure={(procedureCode) => {
          setSelectedGuide(null);
          router.push(`/(app)/procedures/${procedureCode}`);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: {
    gap: spacing.md,
    marginBottom: spacing.lg
  },
  filterGroup: {
    gap: spacing.sm
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm
  },
  resultsCount: {
    ...type.label,
    color: colors.inkSoft
  },
  resultsUpdating: {
    ...type.muted,
    fontSize: 12
  }
});

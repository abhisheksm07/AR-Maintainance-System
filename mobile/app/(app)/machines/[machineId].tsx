import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Activity, Layers, ShieldAlert, TriangleAlert } from 'lucide-react-native';
import {
  getApiErrorMessage,
  machinesApi,
  telemetryApi,
  toTelemetryReading,
  type FaultRecord,
  type Machine,
  type MachineDetailResponse,
  type MaintenanceProcedure,
  type SensorReading,
  type TelemetryReading,
  type TroubleshootGuide
} from '../../../src/api';
import { formatDateTime, formatNumber } from '../../../src/format';
import {
  evaluateThresholdBreaches,
  useMachineTelemetry
} from '../../../src/realtime';
import { readCache, writeCache } from '../../../src/state';
import { colors, fonts, radii, spacing, type } from '../../../src/theme';
import {
  BackButton,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingState,
  MetricTile,
  PageHeader,
  PrimaryButton,
  Screen,
  SecondaryButton,
  StaleDataBanner,
  StatusBadge
} from '../../../src/ui/base';
import { GuideCard, GuideDetailSheet, SeverityPill, Sparkline } from '../../../src/ui/domain';
import { MachineModelViewer } from '../../../src/ui/viewer';
import { buildArRouteParams } from '../../../src/viewer';

interface CachedMachineBundle {
  detail: MachineDetailResponse;
  assists: TroubleshootGuide[];
}

export default function MachineDetailScreen() {
  const router = useRouter();
  const { machineId } = useLocalSearchParams<{ machineId?: string }>();
  const normalizedId = String(machineId || '').trim().toUpperCase();
  const { width } = useWindowDimensions();

  const [machine, setMachine] = useState<Machine | null>(null);
  const [procedures, setProcedures] = useState<MaintenanceProcedure[]>([]);
  const [detailFaults, setDetailFaults] = useState<FaultRecord[]>([]);
  const [detailReadings, setDetailReadings] = useState<SensorReading[]>([]);
  const [assists, setAssists] = useState<TroubleshootGuide[]>([]);
  const [selectedGuide, setSelectedGuide] = useState<TroubleshootGuide | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [xray, setXray] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [selectedComponentKey, setSelectedComponentKey] = useState('');
  const [confirmFaultId, setConfirmFaultId] = useState<string | null>(null);
  const [resolvingFaultId, setResolvingFaultId] = useState<string | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const assistsRef = useRef<TroubleshootGuide[]>([]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const telemetry = useMachineTelemetry(
    normalizedId,
    machine?.sensorConfig?.thresholds || null
  );

  const applyBundle = useCallback(
    (detail: MachineDetailResponse, bundleAssists: TroubleshootGuide[]) => {
      setMachine(detail.machine);
      setProcedures(Array.isArray(detail.procedures) ? detail.procedures : []);
      setDetailFaults(Array.isArray(detail.openFaults) ? detail.openFaults : []);
      setDetailReadings(Array.isArray(detail.recentReadings) ? detail.recentReadings : []);
      const safeAssists = Array.isArray(bundleAssists) ? bundleAssists : [];
      assistsRef.current = safeAssists;
      setAssists(safeAssists);
    },
    []
  );

  const load = useCallback(
    async (manual = false) => {
      if (!normalizedId) {
        setLoading(false);
        setError('Machine ID is missing.');
        return;
      }
      if (manual) setRefreshing(true);
      try {
        const [detail, assistResponse] = await Promise.all([
          machinesApi.get(normalizedId),
          machinesApi.assists(normalizedId).catch(() => null)
        ]);
        if (!mountedRef.current) return;
        const nextAssists = assistResponse
          ? Array.isArray(assistResponse.assists)
            ? assistResponse.assists
            : []
          : assistsRef.current;
        applyBundle(detail, nextAssists);
        setOffline(false);
        setSavedAt(null);
        setError(null);
        try {
          await writeCache<CachedMachineBundle>(`machine.${normalizedId}`, {
            detail,
            assists: nextAssists
          });
        } catch {
          // Cache writes are best effort.
        }
      } catch (err) {
        if (!mountedRef.current) return;
        const cached = await readCache<CachedMachineBundle>(`machine.${normalizedId}`);
        if (!mountedRef.current) return;
        if (cached?.data?.detail) {
          applyBundle(cached.data.detail, cached.data.assists || []);
          setOffline(true);
          setSavedAt(cached.savedAt);
          setError(null);
        } else {
          setError(getApiErrorMessage(err, 'Unable to load this machine.'));
        }
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [normalizedId, applyBundle]
  );

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load])
  );

  const thresholds = machine?.sensorConfig?.thresholds;
  const selectedComponent = machine?.components?.find(
    (component) => component.componentKey === selectedComponentKey
  );

  const fallbackReadings = useMemo<TelemetryReading[]>(
    () => detailReadings.map((reading) => toTelemetryReading(reading)),
    [detailReadings]
  );

  const effectiveReadings =
    telemetry.readings.length > 0 ? telemetry.readings : fallbackReadings;
  const latest =
    telemetry.latest ||
    (fallbackReadings.length > 0 ? fallbackReadings[fallbackReadings.length - 1] : null);
  const breaches = useMemo(
    () => evaluateThresholdBreaches(latest, thresholds),
    [latest, thresholds]
  );

  const telemetryReady = Boolean(telemetry.lastUpdated || telemetry.faults.length > 0);
  const openFaults = telemetryReady ? telemetry.openFaults : detailFaults;
  const displayStatus =
    machine?.status === 'MAINTENANCE'
      ? 'MAINTENANCE'
      : telemetryReady
      ? telemetry.machineStatus
      : machine?.status || 'OPERATIONAL';

  const isOffline = offline || telemetry.offline;
  const staleSavedAt = offline ? savedAt : telemetry.savedAt || savedAt;
  const chartWidth = Math.max(180, Math.min(width - 96, 460));
  const chartReadings = effectiveReadings.slice(-30);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/(tabs)/machines');
  };

  const handleConfirmResolve = async (fault: FaultRecord) => {
    if (!fault._id || resolvingFaultId || isOffline) return;
    setResolvingFaultId(fault._id);
    setResolveError(null);
    try {
      await telemetryApi.resolveFault(fault._id);
      if (!mountedRef.current) return;
      setConfirmFaultId(null);
      setResolveError(null);
      await Promise.all([telemetry.refresh(), load(false)]);
    } catch (err) {
      if (!mountedRef.current) return;
      setResolveError(getApiErrorMessage(err, 'Unable to resolve this fault.'));
    } finally {
      if (mountedRef.current) setResolvingFaultId(null);
    }
  };

  const limitTemperature =
    typeof thresholds?.temperatureMaxC === 'number'
      ? `Max ${formatNumber(thresholds.temperatureMaxC)} °C`
      : undefined;
  const limitRpm =
    typeof thresholds?.rpmMin === 'number' && typeof thresholds?.rpmMax === 'number'
      ? `Range ${formatNumber(thresholds.rpmMin)}-${formatNumber(thresholds.rpmMax)} rpm`
      : typeof thresholds?.rpmMax === 'number'
      ? `Max ${formatNumber(thresholds.rpmMax)} rpm`
      : undefined;
  const limitVibration =
    typeof thresholds?.vibrationMaxMmS === 'number'
      ? `Max ${formatNumber(thresholds.vibrationMaxMmS)} mm/s`
      : undefined;
  const limitTorque =
    typeof thresholds?.torqueMaxNm === 'number'
      ? `Max ${formatNumber(thresholds.torqueMaxNm)} Nm`
      : undefined;

  const liveLabel = telemetry.offline
    ? 'Offline'
    : telemetry.connected
    ? 'Live'
    : 'Syncing';
  const liveColor = telemetry.offline
    ? colors.amber
    : telemetry.connected
    ? colors.green
    : colors.muted;

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        void load(true);
        void telemetry.refresh();
      }}
      testID="machine-detail-screen"
    >
      <BackButton onPress={goBack} label="Fleet" testID="machine-detail-back" />

      {loading && !machine ? (
        <LoadingState label="Loading machine..." />
      ) : error && !machine ? (
        <>
          <ErrorBanner message={error} onRetry={() => void load(true)} />
        </>
      ) : !machine ? (
        <EmptyState
          title="Machine not found"
          description="This machine record is not available. Check the machine ID or scan its QR label again."
          actionLabel="Back to fleet"
          onAction={goBack}
        />
      ) : (
        <>
          <PageHeader
            eyebrow={`ASSET ${machine.machineId}`}
            title={machine.name}
            subtitle={`${machine.category} · ${machine.manufacturer || 'Manufacturer not set'} · ${
              machine.location || 'Location not set'
            }`}
            right={
              <View style={styles.livePill}>
                <View style={[styles.liveDot, { backgroundColor: liveColor }]} />
                <Text style={styles.livePillText}>{liveLabel}</Text>
              </View>
            }
          />

          {isOffline ? <StaleDataBanner savedAt={staleSavedAt} /> : null}
          {error && machine ? (
            <ErrorBanner message={error} onRetry={() => void load(true)} />
          ) : null}

          <Card style={styles.identityCard}>
            <View style={styles.identityTop}>
              <View style={styles.identityCopy}>
                <Text style={styles.machineId}>{machine.machineId}</Text>
                <Text style={styles.machineName}>{machine.name}</Text>
              </View>
              <StatusBadge status={displayStatus} />
            </View>
            <View style={styles.metaGrid}>
              <View style={styles.metaItem}>
                <Text style={styles.metaLabel}>MODEL</Text>
                <Text style={styles.metaValue}>{machine.modelNumber || '-'}</Text>
              </View>
              <View style={styles.metaItem}>
                <Text style={styles.metaLabel}>CATEGORY</Text>
                <Text style={styles.metaValue}>{machine.category || '-'}</Text>
              </View>
              <View style={styles.metaItem}>
                <Text style={styles.metaLabel}>LOCATION</Text>
                <Text style={styles.metaValue}>{machine.location || '-'}</Text>
              </View>
              <View style={styles.metaItem}>
                <Text style={styles.metaLabel}>QR IDENTIFIER</Text>
                <Text style={styles.metaValue}>{machine.qrIdentifier || machine.machineId}</Text>
              </View>
            </View>
            <Text style={styles.nameplate}>
              {formatNumber(machine.specifications?.ratedPowerKw)} kW ·{' '}
              {formatNumber(machine.specifications?.voltageV)} V ·{' '}
              {formatNumber(machine.specifications?.ratedRpm)} rpm
              {machine.specifications?.frequencyHz
                ? ` · ${formatNumber(machine.specifications.frequencyHz)} Hz`
                : ''}
            </Text>
          </Card>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>3D digital twin</Text>
            <Text style={styles.sectionMeta}>Drag to orbit · Pinch to zoom</Text>
          </View>

          <Card style={styles.viewerCard} testID="machine-3d-card">
            <MachineModelViewer
              machineId={machine.machineId}
              modelUrl={machine.assets?.modelUrl}
              mode="3d"
              xray={xray}
              exploded={exploded}
              highlightedComponent={selectedComponentKey}
              height={300}
              onSelectComponent={setSelectedComponentKey}
              testID="machine-model-viewer"
            />
            <View style={styles.viewerControls}>
              <SecondaryButton
                title={xray ? 'X-ray on' : 'X-ray'}
                onPress={() => setXray((value) => !value)}
                testID="machine-3d-xray"
                style={styles.viewerButton}
              />
              <SecondaryButton
                title={exploded ? 'Exploded on' : 'Exploded'}
                onPress={() => setExploded((value) => !value)}
                testID="machine-3d-exploded"
                style={styles.viewerButton}
              />
            </View>
            {selectedComponent ? (
              <View style={styles.selectedComponentRow} testID="machine-3d-selected-component">
                <Layers size={14} color={colors.accentInk} />
                <Text style={styles.selectedComponentText}>
                  {selectedComponent.name} · {selectedComponent.partNumber}
                </Text>
              </View>
            ) : null}
            <PrimaryButton
              title="Open AR camera overlay"
              onPress={() =>
                router.push({
                  pathname: '/(app)/ar/[machineId]',
                  params: { machineId: machine.machineId }
                })
              }
              testID="machine-open-ar"
            />
            <Text style={styles.viewerHint}>
              Interactive PBR model from the backend asset library. AR places the same model over
              the rear camera as an alignment preview, not depth-tracked ARCore.
            </Text>
          </Card>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Live telemetry</Text>
            <Text style={styles.sectionMeta}>
              {telemetry.lastUpdated || latest?.timestamp
                ? formatDateTime(telemetry.lastUpdated || latest?.timestamp)
                : 'Waiting for readings'}
            </Text>
          </View>

          <View style={styles.metricGrid}>
            <MetricTile
              label="TEMPERATURE"
              value={latest ? formatNumber(latest.temperatureC) : '—'}
              unit="°C"
              limit={limitTemperature}
              breach={breaches.temperatureHigh}
              testID="metric-temperature"
            />
            <MetricTile
              label="SPEED"
              value={latest ? formatNumber(latest.rpm) : '—'}
              unit="rpm"
              limit={limitRpm}
              breach={breaches.rpmLow || breaches.rpmHigh}
              testID="metric-rpm"
            />
            <MetricTile
              label="VIBRATION"
              value={latest ? formatNumber(latest.vibrationMmS) : '—'}
              unit="mm/s"
              limit={limitVibration}
              breach={breaches.vibrationHigh}
              testID="metric-vibration"
            />
            <MetricTile
              label="TORQUE"
              value={latest ? formatNumber(latest.torqueNm) : '—'}
              unit="Nm"
              limit={limitTorque}
              breach={breaches.torqueHigh}
              testID="metric-torque"
            />
          </View>

          {breaches.any ? (
            <View style={styles.breachBanner} accessibilityRole="alert">
              <TriangleAlert size={16} color={colors.red} />
              <Text style={styles.breachText}>
                One or more live readings exceed the configured thresholds.
              </Text>
            </View>
          ) : null}

          <Card style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <Text style={styles.chartTitle}>Temperature trend</Text>
              <Text style={styles.chartMeta}>
                {chartReadings.length} of last {effectiveReadings.length} readings
              </Text>
            </View>
            <Sparkline
              values={chartReadings.map((reading) => reading.temperatureC)}
              width={chartWidth}
              height={56}
              color={breaches.temperatureHigh ? colors.red : colors.accent}
            />
            <Text style={styles.chartHint}>
              {latest
                ? `Latest: ${formatNumber(latest.temperatureC)} °C · ${
                    latest.operatingStatus || 'NORMAL'
                  }`
                : 'Readings will appear as telemetry arrives.'}
            </Text>
          </Card>
          {telemetry.offline ? (
            <Text style={styles.offlineNote}>
              Showing the last cached telemetry snapshot. Fault resolution is disabled until the
              backend is reachable.
            </Text>
          ) : null}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Active faults</Text>
            <Text style={styles.sectionMeta}>{openFaults.length} open</Text>
          </View>

          {resolveError ? <ErrorBanner message={resolveError} /> : null}

          {openFaults.length === 0 ? (
            <Card style={styles.allClearCard}>
              <View style={styles.allClearRow}>
                <Activity size={18} color={colors.green} />
                <Text style={styles.allClearTitle}>No active faults</Text>
              </View>
              <Text style={styles.allClearText}>
                This machine has no unresolved faults in the current snapshot.
              </Text>
            </Card>
          ) : (
            openFaults.map((fault) => {
              const faultKey = fault._id || fault.faultType;
              const isConfirming = confirmFaultId === fault._id && Boolean(fault._id);
              const isResolving = resolvingFaultId === fault._id;
              return (
                <Card key={faultKey} style={styles.faultCard} testID={`fault-card-${faultKey}`}>
                  <View style={styles.faultTop}>
                    <SeverityPill severity={fault.severity} />
                    <Text style={styles.faultType} numberOfLines={1}>
                      {fault.faultType}
                    </Text>
                  </View>
                  <Text style={styles.faultComponent}>
                    Component: {fault.affectedComponentKey || 'Unknown'}
                  </Text>
                  <Text style={styles.faultReading}>
                    {fault.parameterName}: {formatNumber(fault.observedValue)} (limit{' '}
                    {formatNumber(fault.thresholdValue)})
                  </Text>
                  <Text style={styles.faultTime}>
                    Detected {formatDateTime(fault.detectedAt || fault.createdAt)}
                  </Text>

                  {isConfirming ? (
                    <View style={styles.confirmBox}>
                      <Text style={styles.confirmTitle}>Mark this fault resolved?</Text>
                      <Text style={styles.confirmText}>
                        The server records the resolution and refreshes the machine status when no
                        open faults remain.
                      </Text>
                      <View style={styles.confirmActions}>
                        <SecondaryButton
                          title="Cancel"
                          onPress={() => {
                            setConfirmFaultId(null);
                            setResolveError(null);
                          }}
                          disabled={isResolving}
                          testID="cancel-resolve-fault"
                          style={styles.confirmButton}
                        />
                        <PrimaryButton
                          title={isResolving ? 'Resolving...' : 'Confirm resolve'}
                          onPress={() => void handleConfirmResolve(fault)}
                          loading={isResolving}
                          disabled={isOffline}
                          testID="confirm-resolve-fault"
                          style={styles.confirmButton}
                        />
                      </View>
                    </View>
                  ) : (
                    <View style={styles.faultActions}>
                      <PrimaryButton
                        title="Mark resolved"
                        onPress={() => {
                          if (!fault._id || isOffline) return;
                          setResolveError(null);
                          setConfirmFaultId(fault._id);
                        }}
                        disabled={isOffline || !fault._id || Boolean(resolvingFaultId)}
                        testID={`resolve-fault-${fault._id || fault.faultType}`}
                        style={styles.faultResolveButton}
                      />
                      {fault.recommendedProcedureCode ? (
                        <SecondaryButton
                          title="Open procedure"
                          onPress={() =>
                            router.push(
                              `/(app)/procedures/${fault.recommendedProcedureCode}`
                            )
                          }
                          testID={`fault-procedure-${fault._id || fault.faultType}`}
                          style={styles.faultProcedureButton}
                        />
                      ) : null}
                    </View>
                  )}
                </Card>
              );
            })
          )}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Guided procedures</Text>
            <Text style={styles.sectionMeta}>{procedures.length} linked</Text>
          </View>

          {procedures.length === 0 ? (
            <Card style={styles.emptyCard}>
              <ShieldAlert size={18} color={colors.muted} />
              <Text style={styles.emptyText}>
                No maintenance procedures are linked to this machine yet.
              </Text>
            </Card>
          ) : (
            procedures.map((procedure) => (
              <Card
                key={procedure.procedureCode}
                onPress={() => router.push(`/(app)/procedures/${procedure.procedureCode}`)}
                accessibilityLabel={`Open procedure ${procedure.procedureCode}`}
                style={styles.procedureCard}
                testID={`procedure-card-${procedure.procedureCode}`}
              >
                <Text style={styles.procedureCode}>{procedure.procedureCode}</Text>
                <Text style={styles.procedureTitle}>{procedure.title}</Text>
                <Text style={styles.procedureMeta}>
                  {procedure.faultType} · {procedure.steps?.length || 0} 3D steps ·{' '}
                  {procedure.estimatedMinutes || 0} min · No login/session required
                </Text>
                <View style={styles.procedureActionsRow}>
                  <SecondaryButton
                    title="Fullscreen AR Steps"
                    onPress={() =>
                      router.push(
                        buildArRouteParams({
                          machineId: machine.machineId,
                          procedureCode: procedure.procedureCode,
                          step: 1
                        })
                      )
                    }
                    testID={`procedure-ar-${procedure.procedureCode}`}
                  />
                </View>
              </Card>
            ))
          )}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Troubleshooting guides</Text>
            <Text style={styles.sectionMeta}>{assists.length} available</Text>
          </View>

          {assists.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No troubleshooting guides are linked to this machine yet.
              </Text>
            </Card>
          ) : (
            assists.map((guide) => (
              <GuideCard
                key={guide._id || guide.guideCode}
                guide={guide}
                showActiveFault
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
              if (targetMachineId !== machine.machineId) {
                router.push(`/(app)/machines/${targetMachineId}`);
              }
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
        </>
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
  identityCard: {
    marginBottom: spacing.md,
    gap: spacing.md
  },
  identityTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm
  },
  identityCopy: {
    flex: 1,
    gap: 2
  },
  machineId: {
    ...type.label,
    color: colors.ink
  },
  machineName: {
    ...type.section,
    fontSize: 18
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md
  },
  metaItem: {
    flexGrow: 1,
    flexBasis: '45%',
    gap: 2
  },
  metaLabel: {
    ...type.label,
    fontSize: 10
  },
  metaValue: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.ink
  },
  nameplate: {
    ...type.mono,
    color: colors.inkSoft
  },
  viewerCard: {
    marginBottom: spacing.xs,
    gap: spacing.sm
  },
  viewerControls: {
    flexDirection: 'row',
    gap: spacing.sm
  },
  viewerButton: {
    flex: 1
  },
  selectedComponentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft
  },
  selectedComponentText: {
    ...type.mono,
    color: colors.accentInk,
    flex: 1
  },
  viewerHint: {
    ...type.muted,
    fontSize: 11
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
    color: colors.muted,
    flexShrink: 1,
    textAlign: 'right'
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  breachBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.redSoft
  },
  breachText: {
    ...type.bodySoft,
    color: colors.red,
    flex: 1
  },
  chartCard: {
    marginTop: spacing.md,
    gap: spacing.sm
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  chartTitle: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.ink
  },
  chartMeta: {
    ...type.mono,
    color: colors.muted
  },
  chartHint: {
    ...type.muted
  },
  offlineNote: {
    ...type.muted,
    color: colors.amber,
    marginTop: spacing.sm
  },
  allClearCard: {
    gap: spacing.xs
  },
  allClearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  allClearTitle: {
    ...type.section,
    fontSize: 15
  },
  allClearText: {
    ...type.muted
  },
  faultCard: {
    marginBottom: spacing.md,
    gap: spacing.xs
  },
  faultTop: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm
  },
  faultType: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.ink,
    flexShrink: 1
  },
  faultComponent: {
    ...type.mono,
    color: colors.inkSoft
  },
  faultReading: {
    ...type.bodySoft
  },
  faultTime: {
    ...type.muted,
    fontSize: 12
  },
  faultActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm
  },
  faultResolveButton: {
    flexGrow: 1,
    minWidth: 140
  },
  faultProcedureButton: {
    flexGrow: 1,
    minWidth: 140
  },
  confirmBox: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
    gap: spacing.xs
  },
  confirmTitle: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.ink
  },
  confirmText: {
    ...type.muted
  },
  confirmActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm
  },
  confirmButton: {
    flexGrow: 1,
    minWidth: 120
  },
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md
  },
  emptyText: {
    ...type.muted,
    flex: 1
  },
  procedureCard: {
    marginBottom: spacing.md,
    gap: 3
  },
  procedureCode: {
    ...type.label,
    color: colors.ink
  },
  procedureTitle: {
    ...type.section,
    fontSize: 16
  },
  procedureMeta: {
    ...type.muted
  },
  procedureActionsRow: {
    marginTop: spacing.xs
  }
});

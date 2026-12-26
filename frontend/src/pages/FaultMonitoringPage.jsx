import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Gauge,
  RotateCw,
  ShieldAlert,
  SlidersHorizontal,
  Thermometer,
  Wrench
} from 'lucide-react';
import api from '../services/api.js';
import TroubleshootGuidePanel from '../components/TroubleshootGuidePanel.jsx';

const SCENARIOS = [
  { value: 'NORMAL', label: 'Normal', dot: 'normal' },
  { value: 'OVERHEAT', label: 'Overheat', dot: 'overheat' },
  { value: 'BEARING_WEAR', label: 'Bearing wear', dot: 'bearing' },
  { value: 'OVERLOAD', label: 'Overload', dot: 'overload' }
];

const FALLBACK_READING = {
  temperatureC: 56.0,
  rpm: 1480,
  vibrationMmS: 1.8,
  torqueNm: 48.0,
  operatingStatus: 'NORMAL',
  source: 'SIMULATED'
};

function Sparkline({ values, threshold, color, gradientId, label }) {
  const W = 560;
  const H = 96;
  const padX = 4;
  const padY = 12;
  const numeric = values.map(Number).filter(Number.isFinite);
  const series = numeric.length > 0 ? numeric : [0];
  const max = Math.max(threshold ?? 0, ...series, 1) * 1.14;
  const min = Math.min(0, ...series);
  const range = Math.max(max - min, 1);
  const toY = (value) => padY + (1 - (value - min) / range) * (H - padY * 2);
  const points =
    series.length === 1
      ? [
          [padX, toY(series[0])],
          [W - padX, toY(series[0])]
        ]
      : series.map((value, index) => [
          padX + (index / (series.length - 1)) * (W - padX * 2),
          toY(value)
        ]);
  const linePoints = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const areaPath = `M ${padX},${H} L ${points
    .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' L ')} L ${W - padX},${H} Z`;
  const thresholdY = threshold != null ? toY(threshold) : null;
  const lastPoint = points[points.length - 1];

  return (
    <svg
      className="trend-chart"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.24" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>

      {thresholdY != null && (
        <line
          x1="0"
          x2={W}
          y1={thresholdY}
          y2={thresholdY}
          stroke="#d9a39e"
          strokeWidth="1.5"
          strokeDasharray="5 6"
          vectorEffect="non-scaling-stroke"
        />
      )}

      <path d={areaPath} fill={`url(#${gradientId})`} />
      <polyline
        points={linePoints}
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx={lastPoint[0]}
        cy={lastPoint[1]}
        r="4"
        fill={color}
        stroke="#fffefa"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export default function FaultMonitoringPage() {
  const { machineId = 'MACHINE-001' } = useParams();
  const [readings, setReadings] = useState([]);
  const [faults, setFaults] = useState([]);
  const [datasetInfo, setDatasetInfo] = useState(null);
  const [assists, setAssists] = useState([]);
  const [assistsLoading, setAssistsLoading] = useState(true);
  const [assistsError, setAssistsError] = useState('');
  const [scenario, setScenario] = useState('NORMAL');
  const [actionError, setActionError] = useState('');
  const [thresholds, setThresholds] = useState({
    temperatureMaxC: 75,
    rpmMin: 1400,
    rpmMax: 1550,
    vibrationMaxMmS: 4.5,
    torqueMaxNm: 65
  });

  const loadTelemetry = useCallback(() => {
    api
      .get(`/telemetry/${machineId}`)
      .then((res) => {
        setReadings(res.data.readings || []);
        setFaults(res.data.faults || []);
        setScenario(res.data.scenario || 'NORMAL');
        if (res.data.datasetInfo) setDatasetInfo(res.data.datasetInfo);
      })
      .catch(() => {});
  }, [machineId]);

  useEffect(() => {
    let active = true;
    api
      .get(`/machines/${machineId}`)
      .then((res) => {
        if (!active) return;
        const t = res.data.machine?.sensorConfig?.thresholds;
        if (t) {
          setThresholds({
            temperatureMaxC: Number(t.temperatureMaxC) || 75,
            rpmMin: Number(t.rpmMin) || 1400,
            rpmMax: Number(t.rpmMax) || 1550,
            vibrationMaxMmS: Number(t.vibrationMaxMmS) || 4.5,
            torqueMaxNm: Number(t.torqueMaxNm) || 65
          });
        }
      })
      .catch(() => {});

    loadTelemetry();

    setAssistsLoading(true);
    setAssistsError('');
    api
      .get(`/machines/${machineId}/assists`)
      .then((res) => {
        if (active) setAssists(res.data.assists || []);
      })
      .catch(() => {
        if (active) setAssistsError('Unable to load problem & fix guides.');
      })
      .finally(() => {
        if (active) setAssistsLoading(false);
      });

    const socket = io('/', { path: '/socket.io' });

    socket.on('telemetry:update', (tick) => {
      if (tick.machineId === machineId.toUpperCase()) {
        setReadings((prev) => [...prev.slice(-19), tick]);
      }
    });

    socket.on('fault:detected', (fault) => {
      if (fault.machineId === machineId.toUpperCase()) {
        setFaults((prev) =>
          prev.some((item) => item._id === fault._id) ? prev : [fault, ...prev]
        );
      }
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [machineId, loadTelemetry]);

  const handleScenarioChange = async (nextScenario) => {
    setActionError('');
    try {
      await api.post(`/telemetry/${machineId}/simulate`, { scenario: nextScenario });
      setScenario(nextScenario);
      loadTelemetry();
    } catch (err) {
      setActionError(
        err.response?.data?.message || 'Unable to change the simulation scenario. Sign in or try again.'
      );
    }
  };

  const handleResolveFault = async (faultId) => {
    setActionError('');
    try {
      await api.patch(`/telemetry/faults/${faultId}/resolve`);
      loadTelemetry();
    } catch (err) {
      setActionError(
        err.response?.data?.message || 'Unable to resolve this fault. Sign in or try again.'
      );
    }
  };

  const latest = readings[readings.length - 1] || FALLBACK_READING;
  const temperatureValues = readings.map((reading) => reading.temperatureC);
  const vibrationValues = readings.map((reading) => reading.vibrationMmS);

  const tempHigh = latest.temperatureC > thresholds.temperatureMaxC;
  const rpmOut = latest.rpm < thresholds.rpmMin || latest.rpm > thresholds.rpmMax;
  const vibrationHigh = latest.vibrationMmS > thresholds.vibrationMaxMmS;
  const torqueHigh = latest.torqueNm > thresholds.torqueMaxNm;

  const clampPercent = (value) => Math.min(100, Math.max(4, value));

  return (
    <main className="page-container">
      <div className="page-header">
        <div className="page-heading">
          <Link to={`/machines/${machineId}`} className="back-link">
            <ArrowLeft size={14} /> Machine profile
          </Link>
          <span className="eyebrow">Diagnostics · {machineId}</span>
          <h1>
            Telemetry &amp; <span className="title-accent">fault detection</span>
          </h1>
          <p>
            Stream source:{' '}
            <span
              className={`badge ${
                (datasetInfo?.source || latest.source) === 'REAL_DATASET'
                  ? 'badge-ok'
                  : (datasetInfo?.source || latest.source) === 'BENCHMARK_TRACE'
                  ? 'badge-info'
                  : 'badge-warn'
              }`}
            >
              {datasetInfo?.source || latest.source || 'BENCHMARK_TRACE'}
            </span>{' '}
            {datasetInfo?.datasetName ? (
              <strong>{datasetInfo.datasetName}</strong>
            ) : (
              'threshold rules evaluate temperature, speed, vibration, and torque on every tick.'
            )}
          </p>
          {datasetInfo?.provenanceNote && (
            <p style={{ fontSize: '0.78rem', color: 'var(--text-3)', marginTop: '0.2rem' }}>
              {datasetInfo.provenanceNote}
            </p>
          )}
        </div>

        <div className="page-actions">
          <Link to={`/machines/${machineId}`} className="btn btn-secondary">
            <Activity size={15} /> Open digital twin
          </Link>
        </div>
      </div>

      {actionError && (
        <div className="alert-error" role="alert" style={{ marginBottom: '1rem' }}>
          {actionError}
        </div>
      )}

      <section className="scenario-bar" aria-label="Simulation scenarios">
        <div className="scenario-info">
          <span className="scenario-icon">
            <SlidersHorizontal size={18} />
          </span>
          <div>
            <div className="scenario-title">Simulate a machine condition</div>
            <div className="scenario-desc">
              Trigger a scenario to test rule-based fault detection against the live reading stream.
            </div>
          </div>
        </div>

        <div className="scenario-buttons" role="group" aria-label="Choose a simulation scenario">
          {SCENARIOS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`scenario-btn${scenario === item.value ? ' is-active' : ''}`}
              aria-pressed={scenario === item.value}
              onClick={() => handleScenarioChange(item.value)}
            >
              <span className={`scenario-dot ${item.dot}`} aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>
      </section>

      <div className="grid-4 sensor-grid">
        <article className={`sensor-card${tempHigh ? ' is-high' : ''}`}>
          <div className="sensor-head">
            <span className="sensor-label">Stator / casing temp</span>
            <span className="sensor-icon tone-orange">
              <Thermometer size={18} />
            </span>
          </div>
          <div className="sensor-value">
            {latest.temperatureC}
            <span className="unit">°C</span>
          </div>
          <div className="sensor-meter" aria-hidden="true">
            <div
              className={`sensor-meter-fill ${tempHigh ? 'tone-red' : 'tone-orange'}`}
              style={{ width: `${clampPercent((latest.temperatureC / thresholds.temperatureMaxC) * 100)}%` }}
            />
          </div>
          <div className="sensor-limits">
            <span>{tempHigh ? 'Above threshold' : 'Within range'}</span>
            <span>MAX {thresholds.temperatureMaxC.toFixed(1)} °C</span>
          </div>
        </article>

        <article className={`sensor-card${rpmOut ? ' is-high' : ''}`}>
          <div className="sensor-head">
            <span className="sensor-label">Rotor speed</span>
            <span className="sensor-icon tone-blue">
              <Gauge size={18} />
            </span>
          </div>
          <div className="sensor-value">
            {latest.rpm}
            <span className="unit">RPM</span>
          </div>
          <div className="sensor-meter" aria-hidden="true">
            <div
              className={`sensor-meter-fill ${rpmOut ? 'tone-red' : 'tone-blue'}`}
              style={{ width: `${clampPercent((latest.rpm / thresholds.rpmMax) * 100)}%` }}
            />
          </div>
          <div className="sensor-limits">
            <span>{rpmOut ? 'Outside nominal band' : 'Nominal band'}</span>
            <span>{thresholds.rpmMin} – {thresholds.rpmMax} RPM</span>
          </div>
        </article>

        <article className={`sensor-card${vibrationHigh ? ' is-high' : ''}`}>
          <div className="sensor-head">
            <span className="sensor-label">Bearing vibration</span>
            <span className="sensor-icon tone-teal">
              <Activity size={18} />
            </span>
          </div>
          <div className="sensor-value">
            {latest.vibrationMmS}
            <span className="unit">mm/s</span>
          </div>
          <div className="sensor-meter" aria-hidden="true">
            <div
              className={`sensor-meter-fill ${vibrationHigh ? 'tone-red' : 'tone-teal'}`}
              style={{ width: `${clampPercent((latest.vibrationMmS / thresholds.vibrationMaxMmS) * 100)}%` }}
            />
          </div>
          <div className="sensor-limits">
            <span>{vibrationHigh ? 'Above threshold' : 'Within range'}</span>
            <span>MAX {thresholds.vibrationMaxMmS.toFixed(1)} mm/s</span>
          </div>
        </article>

        <article className={`sensor-card${torqueHigh ? ' is-high' : ''}`}>
          <div className="sensor-head">
            <span className="sensor-label">Shaft torque</span>
            <span className="sensor-icon tone-amber">
              <RotateCw size={18} />
            </span>
          </div>
          <div className="sensor-value">
            {latest.torqueNm}
            <span className="unit">Nm</span>
          </div>
          <div className="sensor-meter" aria-hidden="true">
            <div
              className={`sensor-meter-fill ${torqueHigh ? 'tone-red' : 'tone-orange'}`}
              style={{ width: `${clampPercent((latest.torqueNm / thresholds.torqueMaxNm) * 100)}%` }}
            />
          </div>
          <div className="sensor-limits">
            <span>{torqueHigh ? 'Above threshold' : 'Within range'}</span>
            <span>MAX {thresholds.torqueMaxNm.toFixed(1)} Nm</span>
          </div>
        </article>
      </div>

      <div className="grid-2 trend-grid">
        <article className="card trend-card">
          <div className="trend-head">
            <div>
              <div className="trend-title">
                <Thermometer size={16} /> Stator temperature trend
              </div>
              <div className="trend-sub">Rolling sensor window · latest 20 readings</div>
            </div>
            <div className="trend-value">
              {latest.temperatureC}
              <small>°C</small>
            </div>
          </div>
          <Sparkline
            values={temperatureValues}
            threshold={thresholds.temperatureMaxC}
            color="#ff5a1f"
            gradientId="tempTrendGradient"
            label={`Temperature trend. Latest reading ${latest.temperatureC} degrees Celsius, threshold ${thresholds.temperatureMaxC} degrees.`}
          />
        </article>

        <article className="card trend-card">
          <div className="trend-head">
            <div>
              <div className="trend-title">
                <Activity size={16} /> Bearing vibration trend
              </div>
              <div className="trend-sub">Rolling sensor window · latest 20 readings</div>
            </div>
            <div className="trend-value">
              {latest.vibrationMmS}
              <small>mm/s</small>
            </div>
          </div>
          <Sparkline
            values={vibrationValues}
            threshold={thresholds.vibrationMaxMmS}
            color="#0d7a6f"
            gradientId="vibrationTrendGradient"
            label={`Vibration trend. Latest reading ${latest.vibrationMmS} millimeters per second, threshold ${thresholds.vibrationMaxMmS}.`}
          />
        </article>
      </div>

      <section className="card" aria-labelledby="fault-records-title">
        <div className="section-head">
          <div>
            <span className="section-kicker">Rule engine</span>
            <h2 className="section-title" id="fault-records-title">
              <ShieldAlert size={18} /> Detected faults{' '}
              <span className="fault-count">{faults.length}</span>
            </h2>
            <p className="section-sub">
              Threshold violations with linked XR recovery procedures. Resolve a fault once the corrective
              action is verified.
            </p>
          </div>
          <Link to={`/machines/${machineId}`} className="section-link">
            Machine profile <ArrowUpRight size={14} />
          </Link>
        </div>

        {faults.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">
              <CheckCircle2 size={22} />
            </span>
            <h3>No faults recorded</h3>
            <p>
              Every monitored parameter is within its limit. Trigger a simulation scenario above to test
              threshold rules.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table fault-table">
              <thead>
                <tr>
                  <th>Fault type</th>
                  <th>Parameter</th>
                  <th>Observed / threshold</th>
                  <th>Affected component</th>
                  <th>Recommended action</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {faults.map((fault) => (
                  <tr key={fault._id}>
                    <td>
                      <div className="fault-type">
                        <strong>{fault.faultType}</strong>
                        <div style={{ marginTop: '0.2rem' }}>
                          <span className={`badge ${fault.severity === 'CRITICAL' ? 'badge-crit' : 'badge-warn'}`}>
                            {fault.severity || 'WARNING'}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>{fault.parameterName}</td>
                    <td className="fault-observed">
                      <span className={Number(fault.observedValue) > Number(fault.thresholdValue) ? 'over' : ''}>
                        {fault.observedValue}
                      </span>{' '}
                      / {fault.thresholdValue}
                    </td>
                    <td>
                      <span className="badge badge-info">{fault.affectedComponentKey}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.3rem' }}>
                        <Link
                          to={`/procedures/${fault.recommendedProcedureCode}`}
                          className="btn btn-primary btn-sm"
                        >
                          <Wrench size={13} /> Run procedure
                        </Link>
                        <span className="mono" style={{ fontSize: '0.58rem', color: 'var(--text-3)' }}>
                          {fault.recommendedProcedureCode}
                        </span>
                      </div>
                    </td>
                    <td>
                      {fault.resolved ? (
                        <span className="badge badge-ok">
                          <CheckCircle2 size={12} /> Resolved
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleResolveFault(fault._id)}
                        >
                          <AlertTriangle size={13} /> Mark resolved
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <TroubleshootGuidePanel
        guides={assists}
        loading={assistsLoading}
        error={assistsError}
        activeFaultTypes={faults.filter((f) => !f.resolved).map((f) => f.faultType)}
        title="Matched fixes & field assists"
        subtitle="Open faults are pinned and expanded automatically with quick triage steps and direct AR / procedure links."
      />
    </main>
  );
}

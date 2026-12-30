import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Box,
  CheckCircle2,
  Clock,
  Cog,
  Droplets,
  Eye,
  Filter,
  Flame,
  Gauge,
  HardHat,
  Info,
  Layers,
  MapPin,
  PowerOff,
  QrCode,
  RotateCcw,
  Search,
  Server,
  ShieldAlert,
  Smartphone,
  TrendingDown,
  Wrench,
  X,
  Zap
} from 'lucide-react';
import api from '../services/api.js';

const SEVERITY_META = {
  CRITICAL: { label: 'Critical', badgeClass: 'badge-crit', dotClass: 'is-crit', Icon: ShieldAlert },
  WARNING: { label: 'Warning', badgeClass: 'badge-warn', dotClass: 'is-warn', Icon: AlertTriangle },
  ADVISORY: { label: 'Advisory', badgeClass: 'badge-info', dotClass: 'is-info', Icon: Info }
};

const SEVERITY_RANK = { CRITICAL: 0, WARNING: 1, ADVISORY: 2 };

const STATUS_CLASS = {
  OPERATIONAL: 'badge-ok',
  WARNING: 'badge-warn',
  CRITICAL: 'badge-crit',
  MAINTENANCE: 'badge-info'
};

const STATUS_DOT = {
  OPERATIONAL: 'ok',
  WARNING: 'idle',
  CRITICAL: 'crit',
  MAINTENANCE: 'idle'
};

const FAULT_META = {
  OVERHEATING: {
    label: 'Overheating',
    hint: 'Hot casing / temp spike',
    tone: 'fault-tone-hot',
    Icon: Flame
  },
  EXCESSIVE_VIBRATION: {
    label: 'Vibration',
    hint: 'Shake, rattle or hum',
    tone: 'fault-tone-amber',
    Icon: Activity
  },
  LEAKAGE: {
    label: 'Leakage',
    hint: 'Oil, fluid or air loss',
    tone: 'fault-tone-blue',
    Icon: Droplets
  },
  BEARING_WEAR: {
    label: 'Bearing wear',
    hint: 'Grinding or loose play',
    tone: 'fault-tone-amber',
    Icon: Cog
  },
  ELECTRICAL_FAULT: {
    label: 'Electrical',
    hint: 'Trip, arc or low volts',
    tone: 'fault-tone-accent',
    Icon: Zap
  },
  CONTAMINATION: {
    label: 'Contamination',
    hint: 'Fouling, sludge or dust',
    tone: 'fault-tone-teal',
    Icon: Filter
  },
  LOW_PERFORMANCE: {
    label: 'Low output',
    hint: 'Weak flow or pressure',
    tone: 'fault-tone-blue',
    Icon: TrendingDown
  },
  MECHANICAL_OVERLOAD: {
    label: 'Overload',
    hint: 'High load or torque',
    tone: 'fault-tone-hot',
    Icon: Gauge
  },
  START_FAILURE: {
    label: "Won't start",
    hint: 'Stalled or no response',
    tone: 'fault-tone-hot',
    Icon: PowerOff
  }
};

const TIME_OPTIONS = [
  { key: 'ALL', label: 'Any time' },
  { key: '15', label: '≤ 15 min' },
  { key: '30', label: '≤ 30 min' },
  { key: '60', label: '≤ 60 min' }
];

const SHORT_NAMES = {
  'MACHINE-001': 'Induction Motor',
  'MACHINE-002': 'Centrifugal Pump',
  'MACHINE-003': 'Air Compressor',
  'MACHINE-004': 'Helical Gearbox',
  'MACHINE-005': 'Heat Exchanger',
  'MACHINE-006': 'Hydraulic Cylinder',
  'MACHINE-007': 'Planetary Gearbox',
  'MACHINE-008': 'Gate Valve',
  'MACHINE-009': 'Sync Alternator',
  'MACHINE-010': 'Turbocharger'
};

function getMachineThumb(machineId) {
  const normalized = String(machineId || '').toUpperCase();
  if (/^MACHINE-0(0[1-9]|10)$/.test(normalized)) {
    return `/assets/machines/${normalized.toLowerCase()}.jpg`;
  }
  return null;
}

function getShortMachineName(machine) {
  if (!machine) return '';
  if (SHORT_NAMES[machine.machineId]) return SHORT_NAMES[machine.machineId];
  return machine.name.split(' (')[0];
}

function formatToken(value) {
  if (!value) return '';
  return String(value)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getFaultMeta(faultType) {
  return (
    FAULT_META[faultType] || {
      label: formatToken(faultType) || 'Other fault',
      hint: 'General issue',
      tone: 'fault-tone-neutral',
      Icon: AlertOctagon
    }
  );
}

function normalizeMachineParam(raw) {
  if (!raw) return 'ALL';
  const normalized = raw.trim().toUpperCase();
  return normalized || 'ALL';
}

function MachineThumb({ machineId, alt, className = '' }) {
  const [failed, setFailed] = useState(false);
  const src = getMachineThumb(machineId);

  if (!src || failed) {
    return (
      <span className={`fa-thumb-fallback ${className}`} aria-hidden="true">
        <Cog size={24} strokeWidth={1.7} />
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt || machineId}
      className={`fa-thumb-img ${className}`}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export default function FixesCatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const detailRef = useRef(null);
  const listRef = useRef(null);

  const rawMachineParam = searchParams.get('machine');
  const requestedMachine = normalizeMachineParam(rawMachineParam);

  const [machines, setMachines] = useState([]);
  const [registryReady, setRegistryReady] = useState(false);
  const [invalidMachineNotice, setInvalidMachineNotice] = useState('');

  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [search, setSearch] = useState('');
  const [faultTypeFilter, setFaultTypeFilter] = useState('ALL');
  const [componentFilter, setComponentFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [maxMinutesFilter, setMaxMinutesFilter] = useState('ALL');
  const [activeOnly, setActiveOnly] = useState(false);

  const [selectedGuideCode, setSelectedGuideCode] = useState('');
  const [checkedSteps, setCheckedSteps] = useState({});

  // Load machine registry
  useEffect(() => {
    let active = true;
    api
      .get('/machines')
      .then((res) => {
        if (!active) return;
        setMachines(res.data.machines || []);
      })
      .catch(() => {
        if (!active) return;
        setMachines([]);
      })
      .finally(() => {
        if (active) setRegistryReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const machineMap = useMemo(() => {
    const map = new Map();
    machines.forEach((m) => map.set(m.machineId.toUpperCase(), m));
    return map;
  }, [machines]);

  // Validate ?machine= param once registry resolves
  useEffect(() => {
    if (!registryReady) return;
    if (requestedMachine === 'ALL') {
      if (rawMachineParam) {
        const next = new URLSearchParams(searchParams);
        next.delete('machine');
        setSearchParams(next, { replace: true });
      }
      return;
    }
    if (!machineMap.has(requestedMachine)) {
      setInvalidMachineNotice(
        `Machine "${requestedMachine}" was not found in the registry. Showing all machines instead.`
      );
      const next = new URLSearchParams(searchParams);
      next.delete('machine');
      setSearchParams(next, { replace: true });
    }
  }, [registryReady, requestedMachine, rawMachineParam, machineMap, searchParams, setSearchParams]);

  const effectiveMachine = useMemo(() => {
    if (requestedMachine === 'ALL') return 'ALL';
    if (!registryReady) return null;
    return machineMap.has(requestedMachine) ? requestedMachine : 'ALL';
  }, [requestedMachine, registryReady, machineMap]);

  const selectedMachineObj =
    effectiveMachine && effectiveMachine !== 'ALL'
      ? machineMap.get(effectiveMachine) || null
      : null;

  // Fetch guides (machine-scoped when selected so active faults bubble to the top)
  useEffect(() => {
    if (rawMachineParam && !registryReady) return;
    if (effectiveMachine === null) return;

    let active = true;
    setLoading(true);
    setError('');

    const request =
      effectiveMachine !== 'ALL'
        ? api.get(`/machines/${encodeURIComponent(effectiveMachine)}/assists`)
        : api.get('/maintenance/assists');

    request
      .then((res) => {
        if (!active) return;
        setGuides(res.data.assists || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err.response?.data?.message ||
            'Unable to load troubleshooting guides. Check that the backend API is running.'
        );
        setGuides([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [effectiveMachine, rawMachineParam, registryReady, reloadTick]);

  const setMachineSelection = useCallback(
    (machineId) => {
      const normalized = normalizeMachineParam(machineId);
      setInvalidMachineNotice('');
      const next = new URLSearchParams(searchParams);
      if (normalized === 'ALL') {
        next.delete('machine');
      } else {
        next.set('machine', normalized);
      }
      setSearchParams(next, { replace: true });
      setFaultTypeFilter('ALL');
      setComponentFilter('ALL');
      setActiveOnly(false);
    },
    [searchParams, setSearchParams]
  );

  // Fault tile counts (computed from the current machine scope so every tile stays accurate)
  const faultTiles = useMemo(() => {
    const counts = new Map();
    guides.forEach((g) => {
      if (!g.faultType) return;
      counts.set(g.faultType, (counts.get(g.faultType) || 0) + 1);
    });
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([faultType, count]) => ({
        faultType,
        count,
        ...getFaultMeta(faultType)
      }));
  }, [guides]);

  // Component pills (shown when a specific machine or fault type narrows the set nicely)
  const componentOptions = useMemo(() => {
    if ((!effectiveMachine || effectiveMachine === 'ALL') && faultTypeFilter === 'ALL') {
      return [];
    }
    const scoped =
      faultTypeFilter === 'ALL'
        ? guides
        : guides.filter((g) => g.faultType === faultTypeFilter);
    const counts = new Map();
    scoped.forEach((g) => {
      if (!g.affectedComponentKey) return;
      counts.set(g.affectedComponentKey, (counts.get(g.affectedComponentKey) || 0) + 1);
    });
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([key, count]) => ({ key, count }));
  }, [guides, effectiveMachine, faultTypeFilter]);

  const activeFaultCount = useMemo(
    () => guides.filter((g) => g.isActiveFault).length,
    [guides]
  );

  const sortedAndFiltered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return guides
      .filter((g) => {
        if (activeOnly && !g.isActiveFault) return false;
        if (faultTypeFilter !== 'ALL' && g.faultType !== faultTypeFilter) return false;
        if (componentFilter !== 'ALL' && g.affectedComponentKey !== componentFilter) return false;
        if (severityFilter !== 'ALL' && g.severity !== severityFilter) return false;
        if (
          maxMinutesFilter !== 'ALL' &&
          (Number(g.estimatedMinutes) || 0) > Number(maxMinutesFilter)
        ) {
          return false;
        }
        if (!term) return true;
        const haystack = [
          g.title,
          g.summary,
          g.machineId,
          g.guideCode,
          g.category,
          g.faultType,
          formatToken(g.faultType),
          g.affectedComponentKey,
          ...(g.symptoms || []),
          ...(g.likelyCauses || []),
          ...(g.quickChecks || []),
          ...(g.immediateFixes || []),
          ...(g.requiredTools || [])
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(term);
      })
      .sort((a, b) => {
        if (Boolean(a.isActiveFault) !== Boolean(b.isActiveFault)) {
          return a.isActiveFault ? -1 : 1;
        }
        const sevDiff = (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9);
        if (sevDiff !== 0) return sevDiff;
        return (Number(a.estimatedMinutes) || 0) - (Number(b.estimatedMinutes) || 0);
      });
  }, [
    guides,
    search,
    activeOnly,
    faultTypeFilter,
    componentFilter,
    severityFilter,
    maxMinutesFilter
  ]);

  const selectedGuide = useMemo(() => {
    if (!sortedAndFiltered.length) return null;
    return (
      sortedAndFiltered.find((g) => g.guideCode === selectedGuideCode) ||
      sortedAndFiltered[0]
    );
  }, [sortedAndFiltered, selectedGuideCode]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    (effectiveMachine && effectiveMachine !== 'ALL') ||
    faultTypeFilter !== 'ALL' ||
    componentFilter !== 'ALL' ||
    severityFilter !== 'ALL' ||
    maxMinutesFilter !== 'ALL' ||
    activeOnly;

  const resetFilters = () => {
    setSearch('');
    setFaultTypeFilter('ALL');
    setComponentFilter('ALL');
    setSeverityFilter('ALL');
    setMaxMinutesFilter('ALL');
    setActiveOnly(false);
    if (effectiveMachine && effectiveMachine !== 'ALL') {
      const next = new URLSearchParams(searchParams);
      next.delete('machine');
      setSearchParams(next, { replace: true });
    }
  };

  const handleSelectGuide = (guideCode) => {
    setSelectedGuideCode(guideCode);
    if (typeof window !== 'undefined' && window.innerWidth <= 980) {
      window.requestAnimationFrame(() => {
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  const toggleCheck = (guideCode, idx) => {
    const key = `${guideCode}:${idx}`;
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const selectedGuideMeta = selectedGuide
    ? SEVERITY_META[selectedGuide.severity] || SEVERITY_META.WARNING
    : null;
  const SelectedSevIcon = selectedGuideMeta?.Icon;
  const selectedFaultMeta = selectedGuide ? getFaultMeta(selectedGuide.faultType) : null;
  const SelectedFaultIcon = selectedFaultMeta?.Icon;
  const selectedMachineForDetail = selectedGuide
    ? machineMap.get(selectedGuide.machineId?.toUpperCase())
    : null;

  const selectedFixSteps = selectedGuide?.immediateFixes || [];
  const selectedCheckedCount = selectedGuide
    ? selectedFixSteps.filter((_, i) => Boolean(checkedSteps[`${selectedGuide.guideCode}:${i}`]))
        .length
    : 0;

  return (
    <main className="page-container fa-page">
      {/* Header */}
      <div className="page-header fa-header">
        <div className="page-heading">
          <span className="eyebrow">Field assistance</span>
          <h1>
            What needs <span className="title-accent">fixing?</span>
          </h1>
          <p>
            Pick a machine, tap the symptom you see, and get the exact checklist, 3D part, and AR
            guide in seconds.
          </p>
        </div>

        <div className="page-actions">
          <Link to="/scan" className="btn btn-primary">
            <QrCode size={15} /> Scan QR label
          </Link>
          {hasActiveFilters && (
            <button type="button" className="btn btn-secondary" onClick={resetFilters}>
              <RotateCcw size={15} /> Reset
            </button>
          )}
        </div>
      </div>

      {invalidMachineNotice && (
        <div
          className="alert-warn"
          role="status"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}
        >
          <span>{invalidMachineNotice}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setInvalidMachineNotice('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Hero Search Bar */}
      <div className="fa-search-shell">
        <Search size={19} className="fa-search-icon" aria-hidden="true" />
        <input
          type="text"
          className="fa-search-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder='Search symptom, fault or part — e.g. "overheating", "oil leak", "bearing noise"…'
          aria-label="Search symptoms, faults, parts, or fixes"
        />
        {search && (
          <button
            type="button"
            className="fa-search-clear"
            aria-label="Clear search"
            onClick={() => setSearch('')}
          >
            <X size={16} />
          </button>
        )}
        <span className="fa-search-count" aria-live="polite">
          <strong>{loading ? '—' : sortedAndFiltered.length}</strong> match
          {sortedAndFiltered.length === 1 ? '' : 'es'}
        </span>
      </div>

      {/* Step 1: Visual Machine Image Picker */}
      <section className="fa-step" aria-label="Step 1: Choose machine">
        <div className="fa-step-head">
          <div className="fa-step-title">
            <span className="fa-step-num">1</span>
            <strong>Select machine</strong>
            {selectedMachineObj && (
              <span className="fa-step-picked">
                {getShortMachineName(selectedMachineObj)} · {selectedMachineObj.machineId}
              </span>
            )}
          </div>
          {effectiveMachine && effectiveMachine !== 'ALL' && (
            <button
              type="button"
              className="assist-clear-link"
              onClick={() => setMachineSelection('ALL')}
            >
              Show all machines
            </button>
          )}
        </div>

        <div className="fa-machine-strip" role="radiogroup" aria-label="Filter by machine">
          <button
            type="button"
            role="radio"
            aria-checked={!effectiveMachine || effectiveMachine === 'ALL'}
            className={`fa-machine-card fa-machine-all${
              !effectiveMachine || effectiveMachine === 'ALL' ? ' is-active' : ''
            }`}
            onClick={() => setMachineSelection('ALL')}
          >
            <span className="fa-machine-thumb fa-machine-all-icon">
              <Layers size={28} strokeWidth={1.6} />
            </span>
            <span className="fa-machine-meta">
              <span className="fa-machine-id">ALL ASSETS</span>
              <strong className="fa-machine-name">All machines</strong>
              <span className="fa-machine-sub">{machines.length || '—'} units</span>
            </span>
          </button>

          {machines.map((machine) => {
            const isSelected = effectiveMachine === machine.machineId;
            const dotTone = STATUS_DOT[machine.status] || 'idle';
            return (
              <button
                key={machine.machineId}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`fa-machine-card${isSelected ? ' is-active' : ''}`}
                onClick={() => setMachineSelection(machine.machineId)}
              >
                <span className="fa-machine-thumb">
                  <MachineThumb
                    machineId={machine.machineId}
                    alt={getShortMachineName(machine)}
                  />
                  <span
                    className={`status-dot ${dotTone} fa-machine-dot`}
                    title={machine.status}
                    aria-hidden="true"
                  />
                </span>
                <span className="fa-machine-meta">
                  <span className="fa-machine-id">{machine.machineId.replace('MACHINE-', 'M-')}</span>
                  <strong className="fa-machine-name">{getShortMachineName(machine)}</strong>
                  <span className="fa-machine-sub">{machine.category?.split(' & ')[0] || 'Asset'}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Visual Symptom / Fault Icon Tiles */}
      <section className="fa-step" aria-label="Step 2: Choose symptom or fault type">
        <div className="fa-step-head">
          <div className="fa-step-title">
            <span className="fa-step-num">2</span>
            <strong>What problem are you seeing?</strong>
            {faultTypeFilter !== 'ALL' && (
              <span className="fa-step-picked">{getFaultMeta(faultTypeFilter).label}</span>
            )}
          </div>
          {faultTypeFilter !== 'ALL' && (
            <button
              type="button"
              className="assist-clear-link"
              onClick={() => {
                setFaultTypeFilter('ALL');
                setComponentFilter('ALL');
              }}
            >
              All symptoms
            </button>
          )}
        </div>

        <div className="fa-fault-grid" role="group" aria-label="Symptom and fault types">
          {faultTiles.map((tile) => {
            const Icon = tile.Icon;
            const isActive = faultTypeFilter === tile.faultType;
            return (
              <button
                key={tile.faultType}
                type="button"
                className={`fa-fault-tile${isActive ? ' is-active' : ''}`}
                aria-pressed={isActive}
                onClick={() => {
                  setFaultTypeFilter(isActive ? 'ALL' : tile.faultType);
                  setComponentFilter('ALL');
                }}
              >
                <span className={`fa-fault-icon ${tile.tone}`}>
                  <Icon size={18} strokeWidth={2} />
                </span>
                <span className="fa-fault-text">
                  <strong>{tile.label}</strong>
                  <small>{tile.hint}</small>
                </span>
                <span className="fa-fault-count">{tile.count}</span>
              </button>
            );
          })}
        </div>

        {/* Clean visual refinement pills — zero dropdowns */}
        <div className="fa-pills-bar">
          <div className="fa-pill-group" role="group" aria-label="Filter by urgency">
            {activeFaultCount > 0 && (
              <button
                type="button"
                className={`fa-pill fa-pill-live${activeOnly ? ' is-active' : ''}`}
                aria-pressed={activeOnly}
                onClick={() => setActiveOnly((prev) => !prev)}
              >
                <span className="fa-dot is-crit" /> Live faults ({activeFaultCount})
              </button>
            )}
            <button
              type="button"
              className={`fa-pill${severityFilter === 'ALL' ? ' is-active' : ''}`}
              aria-pressed={severityFilter === 'ALL'}
              onClick={() => setSeverityFilter('ALL')}
            >
              All urgency
            </button>
            {['CRITICAL', 'WARNING', 'ADVISORY'].map((sev) => {
              const meta = SEVERITY_META[sev];
              const isActive = severityFilter === sev;
              return (
                <button
                  key={sev}
                  type="button"
                  className={`fa-pill${isActive ? ' is-active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => setSeverityFilter(isActive ? 'ALL' : sev)}
                >
                  <span className={`fa-dot ${meta.dotClass}`} /> {meta.label}
                </button>
              );
            })}
          </div>

          <div className="fa-pill-group" role="group" aria-label="Filter by estimated repair time">
            {TIME_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`fa-pill${maxMinutesFilter === opt.key ? ' is-active' : ''}`}
                aria-pressed={maxMinutesFilter === opt.key}
                onClick={() => setMaxMinutesFilter(opt.key)}
              >
                <Clock size={12} aria-hidden="true" /> {opt.label}
              </button>
            ))}
          </div>
        </div>

        {componentOptions.length > 0 && (
          <div className="fa-part-row" role="group" aria-label="Filter by machine component">
            <span className="fa-part-label">
              <Box size={13} /> Part:
            </span>
            <button
              type="button"
              className={`fa-part-chip${componentFilter === 'ALL' ? ' is-active' : ''}`}
              onClick={() => setComponentFilter('ALL')}
            >
              Any part
            </button>
            {componentOptions.map((part) => (
              <button
                key={part.key}
                type="button"
                className={`fa-part-chip mono${componentFilter === part.key ? ' is-active' : ''}`}
                onClick={() =>
                  setComponentFilter(componentFilter === part.key ? 'ALL' : part.key)
                }
              >
                {part.key} <span>{part.count}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Selected Machine Quick Strip */}
      {selectedMachineObj && (
        <section
          className="card fa-selected-machine"
          aria-label={`Selected machine ${selectedMachineObj.machineId}`}
        >
          <div className="fa-selected-thumb">
            <MachineThumb
              machineId={selectedMachineObj.machineId}
              alt={selectedMachineObj.name}
            />
          </div>
          <div className="assist-machine-info">
            <div className="assist-machine-title-row">
              <span className="badge badge-neutral mono">{selectedMachineObj.machineId}</span>
              <span className={`badge ${STATUS_CLASS[selectedMachineObj.status] || 'badge-neutral'}`}>
                {selectedMachineObj.status}
              </span>
              {activeFaultCount > 0 && (
                <span className="badge badge-crit">
                  {activeFaultCount} active fault{activeFaultCount === 1 ? '' : 's'}
                </span>
              )}
            </div>
            <h2>{selectedMachineObj.name}</h2>
            <p className="assist-machine-meta">
              <span>
                <MapPin size={13} /> {selectedMachineObj.location || 'Plant floor'}
              </span>
              {selectedMachineObj.category && (
                <span>
                  <Box size={13} /> {selectedMachineObj.category}
                </span>
              )}
            </p>
          </div>

          <div className="assist-machine-actions">
            <Link
              to={`/machines/${encodeURIComponent(selectedMachineObj.machineId)}`}
              className="btn btn-secondary btn-sm"
            >
              <Server size={14} /> 3D twin &amp; workspace
            </Link>
            <Link
              to={`/monitoring/${encodeURIComponent(selectedMachineObj.machineId)}`}
              className="btn btn-secondary btn-sm"
            >
              <Activity size={14} /> Telemetry
            </Link>
            <Link
              to={`/ar/${encodeURIComponent(selectedMachineObj.machineId)}`}
              className="btn btn-secondary btn-sm"
            >
              <Smartphone size={14} /> AR view
            </Link>
          </div>
        </section>
      )}

      {error && (
        <div
          className="alert-error"
          role="alert"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}
        >
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setReloadTick((tick) => tick + 1)}
          >
            <RotateCcw size={14} /> Retry
          </button>
        </div>
      )}

      {/* Step 3: Matched Fixes & Focused Guide */}
      {loading ? (
        <section className="card">
          <div className="loading-state" style={{ padding: '2.5rem 0' }}>
            <span className="spinner" /> Loading visual fix guides…
          </div>
        </section>
      ) : sortedAndFiltered.length === 0 ? (
        <section className="card">
          <div className="fixes-empty assist-no-results">
            <CheckCircle2 size={22} />
            <div>
              <strong>No fixes match your selection</strong>
              <p>Try picking a different symptom tile, broadening the time limit, or resetting filters.</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
              <RotateCcw size={14} /> Reset filters
            </button>
          </div>
        </section>
      ) : (
        <div className="assist-workbench">
          {/* Left pane: visual match list */}
          <aside className="card card-flush assist-results-pane" ref={listRef} aria-label="Matched fixes">
            <div className="assist-pane-head">
              <div>
                <span className="section-kicker">Step 3 · Choose exact fix</span>
                <strong className="assist-pane-title">
                  {sortedAndFiltered.length} guide{sortedAndFiltered.length === 1 ? '' : 's'}
                </strong>
              </div>
              <span className="assist-sort-note">By urgency</span>
            </div>

            <div className="assist-result-list" role="listbox" aria-label="Select a fix to view details">
              {sortedAndFiltered.map((guide) => {
                const meta = SEVERITY_META[guide.severity] || SEVERITY_META.WARNING;
                const SevIcon = meta.Icon;
                const fMeta = getFaultMeta(guide.faultType);
                const FaultIcon = fMeta.Icon;
                const isSelected = selectedGuide?.guideCode === guide.guideCode;
                const rowMachine = machineMap.get(guide.machineId?.toUpperCase());

                return (
                  <button
                    key={guide.guideCode}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`fa-result-item${isSelected ? ' is-selected' : ''}${
                      guide.isActiveFault ? ' is-live' : ''
                    }`}
                    onClick={() => handleSelectGuide(guide.guideCode)}
                  >
                    <span className={`fa-result-icon ${fMeta.tone}`}>
                      <FaultIcon size={18} strokeWidth={2} />
                    </span>

                    <span className="fa-result-body">
                      <span className="fa-result-top">
                        <span className="fa-result-badges">
                          {guide.isActiveFault && <span className="badge badge-crit">LIVE</span>}
                          <span className={`badge ${meta.badgeClass}`}>
                            <SevIcon size={10} /> {meta.label}
                          </span>
                          {(!effectiveMachine || effectiveMachine === 'ALL') && (
                            <span className="fa-result-machine">
                              {rowMachine ? getShortMachineName(rowMachine) : guide.machineId}
                            </span>
                          )}
                        </span>
                        <span className="fix-time">
                          <Clock size={11} /> ~{guide.estimatedMinutes}m
                        </span>
                      </span>

                      <span className="assist-result-title">{guide.title}</span>

                      <span className="assist-result-foot">
                        <span className="comp-chip">{guide.affectedComponentKey}</span>
                        <span className="assist-result-cat">{fMeta.label}</span>
                        <ArrowRight size={13} className="assist-result-arrow" aria-hidden="true" />
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right pane: focused visual fix guide */}
          {selectedGuide && (
            <section className="card assist-detail-pane" ref={detailRef} aria-label={selectedGuide.title}>
              <div className="assist-mobile-back">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                >
                  ↑ Back to matched fixes
                </button>
              </div>

              {/* Visual Guide Hero */}
              <div className="fa-detail-hero">
                <div className="fa-detail-thumb">
                  <MachineThumb
                    machineId={selectedGuide.machineId}
                    alt={selectedMachineForDetail?.name || selectedGuide.machineId}
                  />
                </div>
                <div className="assist-detail-header">
                  <div className="fix-badges">
                    {selectedGuide.isActiveFault && (
                      <span className="badge badge-crit">LIVE FAULT</span>
                    )}
                    <span className={`badge ${selectedGuideMeta.badgeClass}`}>
                      <SelectedSevIcon size={11} /> {selectedGuideMeta.label}
                    </span>
                    <span className={`badge fa-fault-badge ${selectedFaultMeta.tone}`}>
                      <SelectedFaultIcon size={11} /> {selectedFaultMeta.label}
                    </span>
                    <span className="badge badge-neutral mono">{selectedGuide.affectedComponentKey}</span>
                    <span className="fix-time">
                      <Clock size={12} /> ~{selectedGuide.estimatedMinutes} min
                    </span>
                  </div>

                  <h2 className="assist-detail-title">{selectedGuide.title}</h2>
                  <p className="assist-detail-summary">{selectedGuide.summary}</p>
                </div>
              </div>

              <div className="fix-safety" role="note" style={{ marginTop: 0 }}>
                <ShieldAlert size={15} />
                <span>{selectedGuide.safetyWarning}</span>
              </div>

              <div className="fix-actions assist-detail-actions">
                <Link
                  to={`/machines/${encodeURIComponent(selectedGuide.machineId)}?part=${encodeURIComponent(
                    selectedGuide.affectedComponentKey
                  )}&xray=${selectedGuide.openInXray ? '1' : '0'}&explode=${
                    selectedGuide.openExploded ? '1' : '0'
                  }`}
                  className="btn btn-secondary btn-sm"
                >
                  <Eye size={14} /> View in 3D twin
                </Link>

                <Link
                  to={`/ar/${encodeURIComponent(selectedGuide.machineId)}?guide=${encodeURIComponent(
                    selectedGuide.guideCode
                  )}&part=${encodeURIComponent(
                    selectedGuide.affectedComponentKey
                  )}&xray=${selectedGuide.openInXray ? '1' : '0'}&explode=${
                    selectedGuide.openExploded ? '1' : '0'
                  }`}
                  className="btn btn-secondary btn-sm"
                >
                  <Smartphone size={14} /> Open AR guide
                </Link>

                {selectedGuide.recommendedProcedureCode && (
                  <Link
                    to={`/procedures/${encodeURIComponent(
                      selectedGuide.recommendedProcedureCode
                    )}?guide=${encodeURIComponent(selectedGuide.guideCode)}`}
                    className="btn btn-primary btn-sm"
                  >
                    <Wrench size={14} /> Start guided fix
                  </Link>
                )}
              </div>

              <div className="assist-detail-sections">
                <div className="fix-block fix-block-accent">
                  <div className="assist-checklist-head">
                    <h4>Step-by-step quick fix checklist</h4>
                    <span className="mono assist-progress-label">
                      {selectedCheckedCount} / {selectedFixSteps.length} done
                    </span>
                  </div>
                  <div className="assist-progress-track" aria-hidden="true">
                    <span
                      style={{
                        width: `${
                          selectedFixSteps.length
                            ? Math.round((selectedCheckedCount / selectedFixSteps.length) * 100)
                            : 0
                        }%`
                      }}
                    />
                  </div>
                  <div className="fix-checklist">
                    {selectedFixSteps.map((item, i) => {
                      const checked = Boolean(checkedSteps[`${selectedGuide.guideCode}:${i}`]);
                      return (
                        <label
                          key={i}
                          className={`fix-check-item${checked ? ' is-checked' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCheck(selectedGuide.guideCode, i)}
                          />
                          <span>{item}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="fix-block">
                  <h4>60-second triage checks</h4>
                  <ol className="fa-check-steps">
                    {(selectedGuide.quickChecks || []).map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ol>
                </div>

                <div className="fix-grid">
                  <div className="fix-block">
                    <h4>Symptoms</h4>
                    <ul>
                      {(selectedGuide.symptoms || []).map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="fix-block">
                    <h4>Likely causes</h4>
                    <ul>
                      {(selectedGuide.likelyCauses || []).map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="fix-meta-row">
                  <div>
                    <span className="fix-meta-label">
                      <HardHat size={12} /> Required PPE
                    </span>
                    <div className="fix-tag-list">
                      {(selectedGuide.requiredPpe || []).map((ppe, i) => (
                        <span key={i} className="badge badge-neutral">
                          {ppe}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="fix-meta-label">
                      <Wrench size={12} /> Required tools
                    </span>
                    <div className="fix-tag-list">
                      {(selectedGuide.requiredTools || []).map((tool, i) => (
                        <span key={i} className="badge badge-neutral">
                          {tool}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <p className="fix-escalate">
                  <strong>When to escalate:</strong> {selectedGuide.whenToEscalate}
                </p>
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}

import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  HardHat,
  Info,
  Search,
  ShieldAlert,
  Smartphone,
  Wrench,
  X
} from 'lucide-react';

const SEVERITY_META = {
  CRITICAL: { label: 'Critical', badgeClass: 'badge-crit', Icon: ShieldAlert },
  WARNING: { label: 'Warning', badgeClass: 'badge-warn', Icon: AlertTriangle },
  ADVISORY: { label: 'Advisory', badgeClass: 'badge-info', Icon: Info }
};

const FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'ACTIVE', label: 'Active faults' },
  { key: 'CRITICAL', label: 'Critical' },
  { key: 'WARNING', label: 'Warning' },
  { key: 'ADVISORY', label: 'Advisory' }
];

export default function TroubleshootGuidePanel({
  guides = [],
  loading = false,
  error = '',
  compact = false,
  showMachineBadge = false,
  activeFaultTypes = [],
  highlightedGuideCode = '',
  onInspectIn3D,
  onStartProcedure,
  title = 'Problems, Quick Fixes & Assists',
  subtitle = 'Pick the symptom you see to get causes, 60-second checks, safe fixes, and direct 3D/AR guidance.'
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [expandedCode, setExpandedCode] = useState('');
  const [checkedSteps, setCheckedSteps] = useState({});

  const activeSet = useMemo(() => new Set(activeFaultTypes), [activeFaultTypes]);

  const enriched = useMemo(() => {
    const severityRank = { CRITICAL: 0, WARNING: 1, ADVISORY: 2 };
    return guides
      .map((g) => ({
        ...g,
        isLiveMatch: Boolean(g.isActiveFault || activeSet.has(g.faultType))
      }))
      .sort((a, b) => {
        if (a.isLiveMatch !== b.isLiveMatch) return a.isLiveMatch ? -1 : 1;
        return (severityRank[a.severity] ?? 9) - (severityRank[b.severity] ?? 9);
      });
  }, [guides, activeSet]);

  const visibleGuides = useMemo(() => {
    const term = search.trim().toLowerCase();
    return enriched.filter((g) => {
      if (filter === 'ACTIVE' && !g.isLiveMatch) return false;
      if ((filter === 'CRITICAL' || filter === 'WARNING' || filter === 'ADVISORY') && g.severity !== filter) {
        return false;
      }
      if (!term) return true;
      const haystack = [
        g.title,
        g.summary,
        g.machineId,
        g.category,
        g.faultType,
        g.affectedComponentKey,
        ...(g.symptoms || []),
        ...(g.likelyCauses || []),
        ...(g.immediateFixes || [])
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [enriched, filter, search]);

  const activeCount = enriched.filter((g) => g.isLiveMatch).length;

  const toggleCheck = (guideCode, idx) => {
    const key = `${guideCode}:${idx}`;
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section className={`card fixes-panel${compact ? ' is-compact' : ''}`} aria-label={title}>
      <div className="fixes-head">
        <div>
          <span className="section-kicker">Troubleshooting library</span>
          <h2 className="section-title">
            <Wrench size={18} /> {title}{' '}
            <span className="fault-count">{visibleGuides.length}</span>
          </h2>
          <p className="section-sub">{subtitle}</p>
        </div>
      </div>

      <div className="fixes-toolbar">
        <div className="fixes-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="text"
            className="input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search symptoms (e.g. leak, vibration, hot, pressure, seal)…"
            aria-label="Search problems and fixes"
          />
          {search && (
            <button
              type="button"
              className="fixes-search-clear"
              aria-label="Clear search"
              onClick={() => setSearch('')}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="fixes-filter-row" role="group" aria-label="Filter problems">
          {FILTERS.map((f) => {
            if (f.key === 'ACTIVE' && activeCount === 0 && !activeFaultTypes.length) return null;
            return (
              <button
                key={f.key}
                type="button"
                className={`fixes-chip${filter === f.key ? ' is-active' : ''}`}
                aria-pressed={filter === f.key}
                onClick={() => setFilter(f.key)}
              >
                {f.key === 'ACTIVE' ? `${f.label} (${activeCount})` : f.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="loading-state" style={{ padding: '1.5rem 0' }}>
          <span className="spinner" /> Loading problem &amp; fix guides…
        </div>
      ) : visibleGuides.length === 0 ? (
        <div className="fixes-empty">
          <CheckCircle2 size={20} />
          <div>
            <strong>No matching guides</strong>
            <p>Try clearing your search or switching back to &ldquo;All&rdquo;.</p>
          </div>
        </div>
      ) : (
        <div className="fixes-list">
          {visibleGuides.map((guide) => {
            const meta = SEVERITY_META[guide.severity] || SEVERITY_META.WARNING;
            const SevIcon = meta.Icon;
            const isOpen =
              expandedCode === guide.guideCode ||
              (expandedCode === '' && highlightedGuideCode === guide.guideCode) ||
              (expandedCode === '' && guide.isLiveMatch);

            const arUrl = `/ar/${guide.machineId}?part=${encodeURIComponent(
              guide.affectedComponentKey
            )}&xray=${guide.openInXray ? '1' : '0'}&explode=${guide.openExploded ? '1' : '0'}`;

            return (
              <article
                key={guide.guideCode}
                className={`fix-card${isOpen ? ' is-open' : ''}${guide.isLiveMatch ? ' is-live' : ''}`}
              >
                <button
                  type="button"
                  className="fix-card-toggle"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedCode(isOpen ? '__none__' : guide.guideCode)}
                >
                  <div className="fix-card-main">
                    <div className="fix-badges">
                      {guide.isLiveMatch && (
                        <span className="badge badge-crit">LIVE FAULT</span>
                      )}
                      <span className={`badge ${meta.badgeClass}`}>
                        <SevIcon size={11} /> {meta.label}
                      </span>
                      {showMachineBadge && (
                        <span className="badge badge-info mono">{guide.machineId}</span>
                      )}
                      <span className="badge badge-neutral mono">{guide.affectedComponentKey}</span>
                      <span className="fix-time">
                        <Clock size={12} /> ~{guide.estimatedMinutes} min
                      </span>
                    </div>
                    <h3 className="fix-title">{guide.title}</h3>
                    <p className="fix-summary">{guide.summary}</p>
                  </div>
                  <span className="fix-chevron" aria-hidden="true">
                    {isOpen ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                  </span>
                </button>

                {isOpen && (
                  <div className="fix-body">
                    <div className="fix-safety" role="note">
                      <ShieldAlert size={15} />
                      <span>{guide.safetyWarning}</span>
                    </div>

                    <div className="fix-grid">
                      <div className="fix-block">
                        <h4>Symptoms</h4>
                        <ul>
                          {(guide.symptoms || []).map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="fix-block">
                        <h4>Likely causes</h4>
                        <ul>
                          {(guide.likelyCauses || []).map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="fix-grid">
                      <div className="fix-block">
                        <h4>60-second triage checks</h4>
                        <ol>
                          {(guide.quickChecks || []).map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ol>
                      </div>

                      <div className="fix-block fix-block-accent">
                        <h4>Quick fix checklist</h4>
                        <div className="fix-checklist">
                          {(guide.immediateFixes || []).map((item, i) => {
                            const checked = Boolean(checkedSteps[`${guide.guideCode}:${i}`]);
                            return (
                              <label
                                key={i}
                                className={`fix-check-item${checked ? ' is-checked' : ''}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleCheck(guide.guideCode, i)}
                                />
                                <span>{item}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="fix-meta-row">
                      <div>
                        <span className="fix-meta-label">
                          <HardHat size={12} /> PPE
                        </span>
                        <div className="fix-tag-list">
                          {(guide.requiredPpe || []).map((ppe, i) => (
                            <span key={i} className="badge badge-neutral">
                              {ppe}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <span className="fix-meta-label">
                          <Wrench size={12} /> Tools
                        </span>
                        <div className="fix-tag-list">
                          {(guide.requiredTools || []).map((tool, i) => (
                            <span key={i} className="badge badge-neutral">
                              {tool}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <p className="fix-escalate">
                      <strong>When to escalate:</strong> {guide.whenToEscalate}
                    </p>

                    <div className="fix-actions">
                      {onInspectIn3D ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onInspectIn3D(guide)}
                        >
                          <Eye size={14} /> Inspect {guide.affectedComponentKey} in 3D
                        </button>
                      ) : (
                        <Link
                          to={`/machines/${guide.machineId}?part=${encodeURIComponent(
                            guide.affectedComponentKey
                          )}&xray=${guide.openInXray ? '1' : '0'}&explode=${
                            guide.openExploded ? '1' : '0'
                          }`}
                          className="btn btn-secondary btn-sm"
                        >
                          <Eye size={14} /> View in 3D twin
                        </Link>
                      )}

                      <Link to={arUrl} className="btn btn-secondary btn-sm">
                        <Smartphone size={14} /> Open AR guide
                      </Link>

                      {guide.recommendedProcedureCode &&
                        (onStartProcedure ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onStartProcedure(guide.recommendedProcedureCode)}
                          >
                            <Wrench size={14} /> Start guided fix
                          </button>
                        ) : (
                          <Link
                            to={`/procedures/${guide.recommendedProcedureCode}`}
                            className="btn btn-primary btn-sm"
                          >
                            <Wrench size={14} /> Start guided fix
                          </Link>
                        ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

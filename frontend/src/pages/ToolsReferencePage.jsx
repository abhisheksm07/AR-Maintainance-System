import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Compass,
  Droplets,
  Gauge,
  Lock,
  Power,
  Ruler,
  Scan,
  Search,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Wind,
  Wrench,
  Zap
} from 'lucide-react';
import { TOOLS_CATALOG, TOOL_CATEGORIES } from '../data/toolsCatalog.js';
import { GUIDE_CHOREOGRAPHY } from '../data/guideChoreography.js';
import { renderToolThumbnails } from '../utils/renderToolThumbnails.js';

const TOOL_ICONS = {
  BreakerUnit: { Icon: Power, bg: '#fee2e2', fg: '#b91c1c' },
  LotoPadlock: { Icon: Lock, bg: '#fef2f2', fg: '#dc2626' },
  Multimeter: { Icon: Zap, bg: '#fef3c7', fg: '#b45309' },
  InsulationTester: { Icon: Zap, bg: '#ffedd5', fg: '#c2410c' },
  IrThermometer: { Icon: Thermometer, bg: '#ffedd5', fg: '#ea580c' },
  VibrationAnalyzer: { Icon: Activity, bg: '#fef3c7', fg: '#d97706' },
  DiagnosticProbe: { Icon: Scan, bg: '#dcfce7', fg: '#15803d' },
  DialIndicator: { Icon: Gauge, bg: '#e2e8f0', fg: '#334155' },
  FeelerGaugeSet: { Icon: Ruler, bg: '#e0f2fe', fg: '#0369a1' },
  BeltTensionGauge: { Icon: Compass, bg: '#e0e7ff', fg: '#4338ca' },
  PressureGauge: { Icon: Gauge, bg: '#dbeafe', fg: '#1d4ed8' },
  OilServiceKit: { Icon: Droplets, bg: '#fef3c7', fg: '#a16207' },
  GreaseGun: { Icon: Droplets, bg: '#e0f2fe', fg: '#0284c7' },
  TorqueWrench: { Icon: Wrench, bg: '#f1f5f9', fg: '#334155' },
  BearingPuller: { Icon: Wrench, bg: '#e2e8f0', fg: '#1e293b' },
  SealSwapKit: { Icon: ShieldCheck, bg: '#d1fae5', fg: '#047857' },
  AirNozzle: { Icon: Wind, bg: '#e0f2fe', fg: '#0369a1' },
  UltrasonicCleanerWand: { Icon: Sparkles, bg: '#cffafe', fg: '#0e7490' }
};

/**
 * Dedicated XR Maintenance Tools Reference Page (/tools).
 * Renders live studio-lit 3D thumbnails + color-coded icons for all 18 procedural
 * 3D tools (12 core + 6 newly added), plus specs, safety notes, and live usage counts.
 */
export default function ToolsReferencePage() {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [thumbs, setThumbs] = useState({});

  // Render crisp 3D product snapshots of every tool once on mount (single disposed offscreen renderer)
  useEffect(() => {
    const ids = TOOLS_CATALOG.map((t) => t.id);
    const raf = requestAnimationFrame(() => {
      setThumbs(renderToolThumbnails(ids));
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  // Derive exact live usage counts & sample machines straight from GUIDE_CHOREOGRAPHY
  const usageMap = useMemo(() => {
    const map = {};
    for (const [guideCode, entry] of Object.entries(GUIDE_CHOREOGRAPHY)) {
      for (const s of entry.steps || []) {
        const t = s.prop?.type;
        if (!t) continue;
        if (!map[t]) map[t] = { guides: new Set(), machines: new Set() };
        map[t].guides.add(guideCode);
        map[t].machines.add(entry.machineId);
      }
    }
    return map;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOOLS_CATALOG.filter((tool) => {
      if (category !== 'All' && tool.category !== category) return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.id.toLowerCase().includes(q) ||
        tool.usage.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <main className="page-container">
      <div className="page-header">
        <div className="page-heading">
          <Link to="/fixes" className="back-link">
            <ArrowLeft size={14} /> Field assistance
          </Link>
          <div className="header-badges">
            <span className="badge badge-info">18 Procedural 3D Tools</span>
            <span className="badge badge-ok">6 Newly Added</span>
          </div>
          <h1>Maintenance Tools Reference</h1>
          <p className="meta-line">
            Every tool prop rendered inside IndusXR’s 50 problem-specific 3D &amp; Camera AR animations — zero external downloads.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1rem', padding: '0.9rem 1rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="chip-row" role="tablist" aria-label="Filter tools by category">
            {TOOL_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                className={`state-pill${category === cat ? ' is-active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: '220px' }}>
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              className="input"
              placeholder="Search tools, specs, usage…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ width: '100%' }}
            />
          </label>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
          gap: '0.95rem'
        }}
      >
        {filtered.map((tool) => {
          const stats = usageMap[tool.id];
          const guideCount = stats ? stats.guides.size : 0;
          const machineList = stats ? Array.from(stats.machines).sort() : [];
          const iconMeta = TOOL_ICONS[tool.id] || { Icon: Wrench, bg: '#f1f5f9', fg: '#334155' };
          const ToolIcon = iconMeta.Icon;
          const thumbSrc = thumbs[tool.id] || '';
          return (
            <article key={tool.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', padding: '0.9rem', overflow: 'hidden' }}>
              {/* Live Rendered 3D Tool Thumbnail (exact model used inside AR/VR!) */}
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '160px',
                  borderRadius: '8px',
                  background: thumbSrc ? '#f6f3eb' : iconMeta.bg,
                  border: '1px solid var(--line, #e2ded2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden'
                }}
              >
                {thumbSrc ? (
                  <img
                    src={thumbSrc}
                    alt={`${tool.name} 3D model`}
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                ) : (
                  <ToolIcon size={44} style={{ color: iconMeta.fg, opacity: 0.78 }} aria-hidden="true" />
                )}
                {tool.isNew && (
                  <span
                    className="badge badge-ok"
                    style={{ position: 'absolute', top: '0.45rem', right: '0.45rem', fontSize: '0.66rem' }}
                  >
                    New
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <span
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '8px',
                    background: iconMeta.bg,
                    color: iconMeta.fg,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                  aria-hidden="true"
                >
                  <ToolIcon size={17} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ margin: 0, fontSize: '0.98rem', lineHeight: 1.25 }}>{tool.name}</h3>
                  <div className="mono" style={{ fontSize: '0.72rem', opacity: 0.72, marginTop: '0.1rem' }}>
                    {tool.category} · {tool.spec}
                  </div>
                </div>
              </div>

              <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.45 }}>{tool.usage}</p>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.4rem',
                  fontSize: '0.78rem',
                  background: 'rgba(234, 179, 8, 0.1)',
                  border: '1px solid rgba(234, 179, 8, 0.28)',
                  borderRadius: '6px',
                  padding: '0.45rem 0.6rem'
                }}
              >
                <ShieldCheck size={14} style={{ flexShrink: 0, marginTop: '1px', color: '#b45309' }} />
                <span>{tool.safety}</span>
              </div>

              <div style={{ marginTop: 'auto', paddingTop: '0.4rem', borderTop: '1px solid var(--line, #e2ded2)', fontSize: '0.76rem', display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span>
                  Used in <strong>{guideCount}</strong> problem{guideCount === 1 ? '' : 's'}
                </span>
                <span className="mono" style={{ opacity: 0.78 }}>
                  {machineList.length ? `${machineList.length} machine${machineList.length === 1 ? '' : 's'}` : 'General'}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '2rem', marginTop: '1rem' }}>
          No tools match “{query}”. Clear the search filter to view all 18 tools.
        </div>
      )}
    </main>
  );
}

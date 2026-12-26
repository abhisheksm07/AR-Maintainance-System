import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cog,
  Cpu,
  Droplets,
  Factory,
  Layers,
  MapPin,
  PlusCircle,
  QrCode,
  Search,
  Wrench
} from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const DEFAULT_CATEGORIES = [{ value: 'ALL', label: 'All assets' }];

const STATUS_META = {
  OPERATIONAL: { className: 'badge-ok', Icon: CheckCircle2 },
  WARNING: { className: 'badge-warn', Icon: AlertTriangle },
  CRITICAL: { className: 'badge-crit', Icon: AlertTriangle },
  MAINTENANCE: { className: 'badge-info', Icon: Wrench }
};

function categoryIcon(category) {
  if (category === 'Electric Motors') return Cog;
  if (category === 'Pumps & Compressors' || category === 'Fluid & Pumping Systems') return Droplets;
  if (category === 'CNC Spindles') return Cpu;
  return Factory;
}

export default function MachineLibrary() {
  const { user } = useAuth();
  const [machines, setMachines] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/machines')
      .then((res) => {
        if (!active) return;
        const unique = [...new Set((res.data.machines || []).map((m) => m.category).filter(Boolean))];
        setCategories([
          { value: 'ALL', label: 'All assets' },
          ...unique.map((c) => ({ value: c, label: c }))
        ]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    api
      .get('/machines', { params: { search, category } })
      .then((res) => {
        if (!active) return;
        setMachines(res.data.machines || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.message || 'Failed to load machine library');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, category]);

  const hasFilters = search.trim() !== '' || category !== 'ALL';
  const clearFilters = () => {
    setSearch('');
    setCategory('ALL');
  };

  return (
    <main className="page-container">
      <div className="page-header">
        <div className="page-heading">
          <span className="eyebrow">Asset registry · Digital twin ready</span>
          <h1>
            The machine <span className="title-accent">library</span>
          </h1>
          <p>
            Inspect registered machinery, explore component hierarchies, check live sensor status, and
            launch XR maintenance procedures from one catalog.
          </p>
        </div>
        <div className="page-actions">
          <Link to="/scan" className="btn btn-secondary">
            <QrCode size={16} /> Scan QR label
          </Link>
          {user?.role === 'ADMIN' && (
            <Link to="/machines/register" className="btn btn-primary">
              <PlusCircle size={16} /> Register new machine
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="filter-bar">
        <div className="filter-search input-with-icon">
          <Search size={16} />
          <input
            className="input"
            aria-label="Search machines"
            placeholder="Search by machine ID, name, model, or location…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="filter-chips" role="group" aria-label="Filter machines by category">
          {categories.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`filter-chip${category === item.value ? ' active' : ''}`}
              aria-pressed={category === item.value}
              onClick={() => setCategory(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <span className="filter-count">
          {loading ? 'Scanning registry…' : `${machines.length} asset${machines.length === 1 ? '' : 's'}`}
        </span>
      </div>

      {loading ? (
        <div className="library-grid" aria-label="Loading machines">
          {[0, 1, 2].map((item) => (
            <div className="skeleton-card" key={item}>
              <div className="skeleton skeleton-hero" />
              <div className="skeleton-card-body">
                <div className="skeleton" style={{ width: '68%', height: 20 }} />
                <div className="skeleton" style={{ width: '46%', height: 12 }} />
                <div className="skeleton" style={{ width: '100%', height: 60, borderRadius: 12 }} />
                <div className="skeleton" style={{ width: '84%', height: 12 }} />
                <div className="skeleton" style={{ width: '100%', height: 40, borderRadius: 10 }} />
              </div>
            </div>
          ))}
        </div>
      ) : machines.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">
            <Search size={22} />
          </span>
          <h3>No machines match this view</h3>
          <p>
            {hasFilters
              ? 'Try a different search term or clear the category filter to see the full registry.'
              : 'The asset registry is empty. Register a machine to generate its digital twin and QR label.'}
          </p>
          {hasFilters && (
            <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: '0.35rem' }} onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="library-grid">
          {machines.map((machine) => {
            const statusMeta = STATUS_META[machine.status] || STATUS_META.MAINTENANCE;
            const StatusIcon = statusMeta.Icon;
            const CategoryIcon = categoryIcon(machine.category);
            const assetNumber = machine.machineId?.split('-').pop() || '01';

            return (
              <article className="asset-card" key={machine.machineId}>
                <div className="asset-visual">
                  <div className="asset-visual-top">
                    <span className="asset-cat">
                      <CategoryIcon size={12} /> {machine.category}
                    </span>
                    <span className="asset-visual-icon">
                      <CategoryIcon size={22} />
                    </span>
                  </div>
                  <span className="asset-visual-id">{machine.machineId}</span>
                  <span className="asset-watermark" aria-hidden="true">
                    {assetNumber}
                  </span>
                </div>

                <div className="asset-body">
                  <div className="asset-head">
                    <div>
                      <h2 className="asset-title">{machine.name}</h2>
                      <p className="asset-maker">
                        {machine.modelNumber} · {machine.manufacturer}
                      </p>
                    </div>
                    <span className={`badge ${statusMeta.className}`}>
                      <StatusIcon size={12} /> {machine.status}
                    </span>
                  </div>

                  <div className="asset-location">
                    <MapPin size={14} />
                    <span>{machine.location}</span>
                  </div>

                  {(machine.industrySector || machine.useCases?.length > 0) && (
                    <div className="asset-usecases">
                      {machine.industrySector && (
                        <span className="badge badge-info">{machine.industrySector}</span>
                      )}
                      {(machine.useCases || []).slice(0, 2).map((uc) => (
                        <span key={uc} className="comp-chip">
                          {uc}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="spec-pair">
                    <div>
                      <span className="spec-label">Power / Voltage</span>
                      <span className="spec-value">
                        {machine.specifications?.ratedPowerKw} kW / {machine.specifications?.voltageV} V
                      </span>
                    </div>
                    <div>
                      <span className="spec-label">Rated speed</span>
                      <span className="spec-value">{machine.specifications?.ratedRpm} RPM</span>
                    </div>
                  </div>

                  <div>
                    <div className="components-label">
                      <Layers size={12} /> {machine.components?.length || 0} sub-components
                    </div>
                    <div className="chip-row">
                      {(machine.components || []).map((component) => (
                        <span key={component.componentKey} className="comp-chip">
                          {component.componentKey}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="asset-actions">
                    <Link to={`/machines/${machine.machineId}`} className="btn btn-primary">
                      Inspect digital twin <ArrowRight size={14} />
                    </Link>
                    <Link
                      to={`/monitoring/${machine.machineId}`}
                      className="btn btn-secondary btn-icon"
                      title={`Live telemetry for ${machine.machineId}`}
                      aria-label={`Open live telemetry for ${machine.machineId}`}
                    >
                      <Activity size={16} />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Layers, MapPin, ArrowRight, Activity, PlusCircle } from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function MachineLibrary() {
  const { user } = useAuth();
  const [machines, setMachines] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .get('/machines', { params: { search, category } })
      .then((res) => {
        setMachines(res.data.machines || []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to load machine library');
        setLoading(false);
      });
  }, [search, category]);

  return (
    <main className="page-container">
      <div className="page-header">
        <div>
          <h1>Centralized Industrial Machine Library</h1>
          <p>Inspect registered machinery, component hierarchies, live sensor status, and XR procedures.</p>
        </div>
        {user?.role === 'ADMIN' && (
          <Link to="/machines/register" className="btn btn-primary">
            <PlusCircle size={16} /> Register New Machine
          </Link>
        )}
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
          <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            className="input"
            style={{ paddingLeft: '36px' }}
            placeholder="Search by Machine ID (MACHINE-001), name, model, or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="select" style={{ width: '210px' }} value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="ALL">All Categories</option>
          <option value="Electric Motors">Electric Motors</option>
          <option value="Pumps & Compressors">Pumps & Compressors</option>
          <option value="CNC Spindles">CNC Spindles</option>
        </select>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {loading ? (
        <p style={{ color: '#94a3b8' }}>Loading machines...</p>
      ) : (
        <div className="grid-3">
          {machines.map((m) => (
            <article key={m.machineId} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <span className="badge badge-info mono">{m.machineId}</span>
                  <h2 style={{ fontSize: '1.05rem', marginTop: '0.4rem' }}>{m.name}</h2>
                  <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                    {m.modelNumber} • {m.manufacturer}
                  </p>
                </div>
                <span className={`badge ${m.status === 'OPERATIONAL' ? 'badge-ok' : 'badge-crit'}`}>
                  {m.status}
                </span>
              </div>

              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <MapPin size={14} color="#0f4c81" /> {m.location}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', background: 'var(--bg-muted)', border: '1px solid var(--border-subtle)', padding: '0.7rem', borderRadius: '6px', fontSize: '0.8rem' }}>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.72rem' }}>Power / Voltage</span>
                  <strong>{m.specifications?.ratedPowerKw} kW / {m.specifications?.voltageV} V</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.72rem' }}>Rated Speed</span>
                  <strong>{m.specifications?.ratedRpm} RPM</strong>
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Layers size={13} color="#0f4c81" /> {m.components?.length || 0} Sub-Components
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                  {m.components?.map((c) => (
                    <span key={c.componentKey} style={{ fontSize: '0.72rem', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)', padding: '0.18rem 0.45rem', borderRadius: '4px' }}>
                      {c.componentKey}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto', paddingTop: '0.5rem' }}>
                <Link to={`/machines/${m.machineId}`} className="btn btn-primary" style={{ flex: 1 }}>
                  Inspect Digital Twin <ArrowRight size={14} />
                </Link>
                <Link to={`/monitoring/${m.machineId}`} className="btn btn-secondary">
                  <Activity size={14} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QrCode, Server, Wrench } from 'lucide-react';
import api from '../services/api.js';
import TroubleshootGuidePanel from '../components/TroubleshootGuidePanel.jsx';

export default function FixesCatalogPage() {
  const [machineTabs, setMachineTabs] = useState([{ id: 'ALL', label: 'All machines' }]);
  const [selectedMachine, setSelectedMachine] = useState('ALL');
  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/machines')
      .then((res) => {
        if (!active) return;
        const dynamicTabs = (res.data.machines || []).map((m) => ({
          id: m.machineId,
          label: m.name.split(' (')[0]
        }));
        setMachineTabs([{ id: 'ALL', label: 'All machines' }, ...dynamicTabs]);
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

    const params = selectedMachine !== 'ALL' ? { machineId: selectedMachine } : {};
    api
      .get('/maintenance/assists', { params })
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
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedMachine]);

  return (
    <main className="page-container">
      <div className="page-header">
        <div className="page-heading">
          <span className="eyebrow">Field diagnostics</span>
          <h1>
            Fixes &amp; <span className="title-accent">assists catalog</span>
          </h1>
          <p>
            Browse every registered machine type and pick a problem to see symptoms, root causes,
            60-second checks, safe quick fixes, and direct 3D / AR guidance.
          </p>
        </div>

        <div className="page-actions">
          <Link to="/scan" className="btn btn-secondary">
            <QrCode size={15} /> Scan machine QR
          </Link>
          <Link to="/machines" className="btn btn-primary">
            <Server size={15} /> Machine registry
          </Link>
        </div>
      </div>

      <div className="fixes-machine-tabs" role="tablist" aria-label="Filter by machine type">
        {machineTabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selectedMachine === item.id}
            className={`fixes-machine-tab${selectedMachine === item.id ? ' is-active' : ''}`}
            onClick={() => setSelectedMachine(item.id)}
          >
            <Wrench size={14} />
            <span>{item.label}</span>
            {item.id !== 'ALL' && <small className="mono">{item.id}</small>}
          </button>
        ))}
      </div>

      <TroubleshootGuidePanel
        guides={guides}
        loading={loading}
        error={error}
        showMachineBadge={selectedMachine === 'ALL'}
        title={
          selectedMachine === 'ALL'
            ? 'All machine problems & fixes'
            : `${machineTabs.find((m) => m.id === selectedMachine)?.label || selectedMachine} assists`
        }
        subtitle="Expand any problem to run the quick fix checklist or jump directly to the highlighted 3D CAD part."
      />
    </main>
  );
}

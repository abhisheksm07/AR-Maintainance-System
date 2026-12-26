import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Factory,
  Gauge,
  Layers,
  QrCode,
  ShieldCheck,
  Sparkles,
  Zap
} from 'lucide-react';
import api from '../services/api.js';

export default function MachineRegistrationPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    machineId: 'MACHINE-002',
    name: 'Secondary Induction Coolant Pump Motor',
    category: 'Electric Motors',
    modelNumber: 'IND-MTR-7.5KW-2P',
    manufacturer: 'Siemens',
    location: 'Assembly Line B - Bay 03',
    ratedPowerKw: 7.5,
    voltageV: 415,
    ratedRpm: 2900,
    temperatureMaxC: 75,
    vibrationMaxMmS: 4.5,
    torqueMaxNm: 45
  });

  const updateField = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        machineId: form.machineId,
        name: form.name,
        category: form.category,
        modelNumber: form.modelNumber,
        manufacturer: form.manufacturer,
        location: form.location,
        specifications: {
          ratedPowerKw: Number(form.ratedPowerKw),
          voltageV: Number(form.voltageV),
          frequencyHz: 50,
          ratedRpm: Number(form.ratedRpm),
          insulationClass: 'Class F',
          ipRating: 'IP55'
        },
        components: [
          {
            componentKey: 'MotorCasing',
            name: 'Motor Casing',
            partNumber: 'CSG-02',
            description: 'Cast aluminum frame'
          },
          {
            componentKey: 'Stator',
            name: 'Stator Windings',
            partNumber: 'STR-02',
            description: '3-phase copper stator'
          },
          {
            componentKey: 'Rotor',
            name: 'Rotor Assembly',
            partNumber: 'RTR-02',
            description: 'Balanced squirrel-cage rotor'
          },
          {
            componentKey: 'Shaft',
            name: 'Drive Shaft',
            partNumber: 'SHF-02',
            description: 'Alloy steel shaft'
          },
          {
            componentKey: 'Bearings',
            name: 'Ball Bearings',
            partNumber: 'BRG-02',
            description: 'Sealed DE/NDE bearings'
          },
          {
            componentKey: 'CoolingFan',
            name: 'Cooling Fan',
            partNumber: 'FAN-02',
            description: 'Rear radial cooling fan'
          },
          {
            componentKey: 'TerminalBox',
            name: 'Terminal Box',
            partNumber: 'TBX-02',
            description: 'IP55 terminal enclosure'
          }
        ],
        sensorConfig: {
          mode: 'SIMULATED',
          thresholds: {
            temperatureMaxC: Number(form.temperatureMaxC),
            vibrationMaxMmS: Number(form.vibrationMaxMmS),
            torqueMaxNm: Number(form.torqueMaxNm)
          }
        }
      };
      const { data } = await api.post('/machines', payload);
      navigate(`/machines/${data.machine.machineId}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration requires ADMIN login.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-container page-container-narrow">
      <div className="page-header">
        <div className="page-heading">
          <Link to="/machines" className="back-link">
            <ArrowLeft size={14} /> Machine library
          </Link>
          <span className="eyebrow">Asset onboarding · Admin only</span>
          <h1>
            Register a <span className="title-accent">new machine</span>
          </h1>
          <p>
            Create a normalized asset record, auto-generate its unique QR label, and link a guided XR
            inspection procedure in one step.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="form-layout">
        <form className="card form-card" onSubmit={handleSubmit}>
          <section className="form-section">
            <div className="form-section-head">
              <span className="form-section-icon">
                <Factory size={18} />
              </span>
              <div>
                <h2 className="form-section-title">Asset identity</h2>
                <p className="form-section-desc">
                  How this machine will appear across the registry, QR labels, and XR sessions.
                </p>
              </div>
            </div>

            <div className="form-section-fields">
              <div className="form-grid-2">
                <div className="field">
                  <label className="field-label" htmlFor="reg-machine-id">
                    Unique machine ID <span className="field-hint">Uppercase</span>
                  </label>
                  <input
                    id="reg-machine-id"
                    className="input mono"
                    required
                    value={form.machineId}
                    onChange={updateField('machineId')}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="reg-category">
                    Category
                  </label>
                  <select id="reg-category" className="select" value={form.category} onChange={updateField('category')}>
                    <option value="Electric Motors">Electric Motors</option>
                    <option value="Pumps & Compressors">Pumps &amp; Compressors</option>
                    <option value="CNC Spindles">CNC Spindles</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="reg-name">
                  Machine name
                </label>
                <input id="reg-name" className="input" required value={form.name} onChange={updateField('name')} />
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label className="field-label" htmlFor="reg-model">
                    Model number
                  </label>
                  <input
                    id="reg-model"
                    className="input"
                    required
                    value={form.modelNumber}
                    onChange={updateField('modelNumber')}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="reg-manufacturer">
                    Manufacturer
                  </label>
                  <input
                    id="reg-manufacturer"
                    className="input"
                    required
                    value={form.manufacturer}
                    onChange={updateField('manufacturer')}
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="reg-location">
                  Plant location
                </label>
                <input
                  id="reg-location"
                  className="input"
                  required
                  value={form.location}
                  onChange={updateField('location')}
                />
              </div>
            </div>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <span className="form-section-icon">
                <Zap size={18} />
              </span>
              <div>
                <h2 className="form-section-title">Electrical &amp; mechanical specs</h2>
                <p className="form-section-desc">
                  Nameplate ratings used in the digital twin and maintenance reference data.
                </p>
              </div>
            </div>

            <div className="form-section-fields">
              <div className="form-grid-3">
                <div className="field">
                  <label className="field-label" htmlFor="reg-power">
                    Rated power <span className="field-hint">kW</span>
                  </label>
                  <input
                    id="reg-power"
                    type="number"
                    step="0.1"
                    className="input"
                    value={form.ratedPowerKw}
                    onChange={updateField('ratedPowerKw')}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="reg-voltage">
                    Voltage <span className="field-hint">V</span>
                  </label>
                  <input
                    id="reg-voltage"
                    type="number"
                    className="input"
                    value={form.voltageV}
                    onChange={updateField('voltageV')}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="reg-rpm">
                    Rated speed <span className="field-hint">RPM</span>
                  </label>
                  <input
                    id="reg-rpm"
                    type="number"
                    className="input"
                    value={form.ratedRpm}
                    onChange={updateField('ratedRpm')}
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <span className="form-section-icon">
                <Gauge size={18} />
              </span>
              <div>
                <h2 className="form-section-title">Telemetry thresholds</h2>
                <p className="form-section-desc">
                  Rule-based fault detection compares live readings against these limits. New assets start
                  in simulated sensor mode.
                </p>
              </div>
            </div>

            <div className="form-section-fields">
              <div className="form-grid-3">
                <div className="field">
                  <label className="field-label" htmlFor="reg-temp">
                    Max temperature <span className="field-hint">°C</span>
                  </label>
                  <input
                    id="reg-temp"
                    type="number"
                    className="input"
                    value={form.temperatureMaxC}
                    onChange={updateField('temperatureMaxC')}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="reg-vibration">
                    Max vibration <span className="field-hint">mm/s</span>
                  </label>
                  <input
                    id="reg-vibration"
                    type="number"
                    step="0.1"
                    className="input"
                    value={form.vibrationMaxMmS}
                    onChange={updateField('vibrationMaxMmS')}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="reg-torque">
                    Max torque <span className="field-hint">Nm</span>
                  </label>
                  <input
                    id="reg-torque"
                    type="number"
                    className="input"
                    value={form.torqueMaxNm}
                    onChange={updateField('torqueMaxNm')}
                  />
                </div>
              </div>
            </div>
          </section>

          <div className="form-footer">
            <Link to="/machines" className="btn btn-secondary">
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner spinner-light" /> Registering asset…
                </>
              ) : (
                <>
                  <QrCode size={16} /> Register machine &amp; generate QR
                </>
              )}
            </button>
          </div>
        </form>

        <aside className="info-panel" aria-label="Registration summary">
          <span className="info-panel-kicker">
            <Sparkles size={13} /> Automated setup
          </span>
          <h2 className="info-panel-title">
            Register once. <em>Ready everywhere.</em>
          </h2>

          <div className="info-steps">
            <div className="info-step">
              <span className="info-step-num">01</span>
              <div>
                <div className="info-step-title">Normalized asset record</div>
                <p className="info-step-text">Saved to MongoDB with specifications, components, and sensor thresholds.</p>
              </div>
            </div>
            <div className="info-step">
              <span className="info-step-num">02</span>
              <div>
                <div className="info-step-title">QR label &amp; digital twin</div>
                <p className="info-step-text">A scannable PNG label is generated instantly for the physical machine housing.</p>
              </div>
            </div>
            <div className="info-step">
              <span className="info-step-num">03</span>
              <div>
                <div className="info-step-title">Guided XR procedure</div>
                <p className="info-step-text">A preventive inspection workflow is linked for Web, AR, and VR execution.</p>
              </div>
            </div>
          </div>

          <div className="info-summary">
            <div className="info-summary-row">
              <span>Asset ID</span>
              <strong>{form.machineId ? form.machineId.toUpperCase() : '—'}</strong>
            </div>
            <div className="info-summary-row">
              <span>Category</span>
              <strong>{form.category}</strong>
            </div>
            <div className="info-summary-row">
              <span>Sensor mode</span>
              <strong>Simulated</strong>
            </div>
            <div className="info-summary-row">
              <span>Linked procedure</span>
              <strong>Auto-generated</strong>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', marginTop: '1.1rem', color: '#96a39c', fontSize: '0.7rem', lineHeight: 1.5 }}>
            <ShieldCheck size={14} style={{ flexShrink: 0, marginTop: '0.12rem', color: 'var(--accent)' }} />
            <span>
              Admin credentials required. Duplicate machine IDs are rejected by the registry.
            </span>
          </div>
        </aside>
      </div>
    </main>
  );
}

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api.js';

export default function MachineRegistrationPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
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
          { componentKey: 'MotorCasing', name: 'Motor Casing', partNumber: 'CSG-02', description: 'Cast aluminum frame' },
          { componentKey: 'Stator', name: 'Stator Windings', partNumber: 'STR-02', description: '3-phase copper stator' },
          { componentKey: 'Rotor', name: 'Rotor Assembly', partNumber: 'RTR-02', description: 'Balanced squirrel-cage rotor' },
          { componentKey: 'Shaft', name: 'Drive Shaft', partNumber: 'SHF-02', description: 'Alloy steel shaft' },
          { componentKey: 'Bearings', name: 'Ball Bearings', partNumber: 'BRG-02', description: 'Sealed DE/NDE bearings' },
          { componentKey: 'CoolingFan', name: 'Cooling Fan', partNumber: 'FAN-02', description: 'Rear radial cooling fan' },
          { componentKey: 'TerminalBox', name: 'Terminal Box', partNumber: 'TBX-02', description: 'IP55 terminal enclosure' }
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
    }
  };

  return (
    <main className="page-container" style={{ maxWidth: '720px' }}>
      <div className="page-header">
        <div>
          <h1>Register Industrial Machine Asset</h1>
          <p>Creates a normalized MongoDB machine record, auto-generates a unique QR code, and links XR procedures.</p>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <form onSubmit={handleSubmit} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Unique Machine ID</label>
            <input className="input" required value={form.machineId} onChange={(e) => setForm({ ...form, machineId: e.target.value })} />
          </div>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Category</label>
            <select className="select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="Electric Motors">Electric Motors</option>
              <option value="Pumps & Compressors">Pumps & Compressors</option>
              <option value="CNC Spindles">CNC Spindles</option>
            </select>
          </div>
        </div>

        <div>
          <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Machine Name</label>
          <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>

        <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Model Number</label>
            <input className="input" required value={form.modelNumber} onChange={(e) => setForm({ ...form, modelNumber: e.target.value })} />
          </div>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Plant Location</label>
            <input className="input" required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </div>
        </div>

        <div className="grid-3" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Rated Power (kW)</label>
            <input type="number" step="0.1" className="input" value={form.ratedPowerKw} onChange={(e) => setForm({ ...form, ratedPowerKw: e.target.value })} />
          </div>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Voltage (V)</label>
            <input type="number" className="input" value={form.voltageV} onChange={(e) => setForm({ ...form, voltageV: e.target.value })} />
          </div>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Rated RPM</label>
            <input type="number" className="input" value={form.ratedRpm} onChange={(e) => setForm({ ...form, ratedRpm: e.target.value })} />
          </div>
        </div>

        <div className="grid-3" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Max Temp Threshold (°C)</label>
            <input type="number" className="input" value={form.temperatureMaxC} onChange={(e) => setForm({ ...form, temperatureMaxC: e.target.value })} />
          </div>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Max Vibration (mm/s)</label>
            <input type="number" step="0.1" className="input" value={form.vibrationMaxMmS} onChange={(e) => setForm({ ...form, vibrationMaxMmS: e.target.value })} />
          </div>
          <div>
            <label style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Max Torque (Nm)</label>
            <input type="number" className="input" value={form.torqueMaxNm} onChange={(e) => setForm({ ...form, torqueMaxNm: e.target.value })} />
          </div>
        </div>

        <button type="submit" className="btn btn-primary">Register Machine & Generate QR</button>
      </form>
    </main>
  );
}

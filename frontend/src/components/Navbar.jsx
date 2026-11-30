import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Cpu,
  LayoutDashboard,
  Server,
  QrCode,
  Activity,
  History,
  ShieldAlert,
  LogOut,
  LogIn
} from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [apiOnline, setApiOnline] = useState(null);

  useEffect(() => {
    api
      .get('/health')
      .then(() => setApiOnline(true))
      .catch(() => setApiOnline(false));
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <NavLink to="/dashboard" className="brand">
        <Cpu size={22} color="#38bdf8" />
        <span>IndusXR Maintenance</span>
      </NavLink>

      <nav className="nav-links">
        <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <LayoutDashboard size={15} /> Dashboard
        </NavLink>
        <NavLink to="/machines" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <Server size={15} /> Machine Library
        </NavLink>
        <NavLink to="/scan" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <QrCode size={15} /> QR Scanner
        </NavLink>
        <NavLink to="/monitoring/MACHINE-001" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <Activity size={15} /> Fault Monitor
        </NavLink>
        <NavLink to="/history" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <History size={15} /> History
        </NavLink>
        {user?.role === 'ADMIN' && (
          <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <ShieldAlert size={15} /> Admin
          </NavLink>
        )}
      </nav>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
        <span className={`badge ${apiOnline ? 'badge-ok' : 'badge-crit'}`}>
          {apiOnline === null ? 'CHECKING API' : apiOnline ? 'API & DB ONLINE' : 'API OFFLINE'}
        </span>

        {user ? (
          <>
            <span className="badge badge-info">
              {user.name} ({user.role})
            </span>
            <button className="btn btn-secondary" style={{ padding: '0.35rem 0.65rem' }} onClick={handleLogout}>
              <LogOut size={14} />
            </button>
          </>
        ) : (
          <NavLink to="/login" className="btn btn-primary" style={{ padding: '0.35rem 0.75rem' }}>
            <LogIn size={14} /> Sign In
          </NavLink>
        )}
      </div>
    </header>
  );
}

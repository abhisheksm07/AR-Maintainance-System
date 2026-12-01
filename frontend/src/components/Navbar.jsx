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
  Smartphone,
  LogOut,
  LogIn,
  Menu,
  X
} from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [apiOnline, setApiOnline] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    api
      .get('/health')
      .then(() => setApiOnline(true))
      .catch(() => setApiOnline(false));
  }, []);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/login');
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <div className="sidebar-header-row">
          <NavLink to="/dashboard" className="brand" onClick={closeMenu}>
            <span className="brand-mark">
              <Cpu size={17} />
            </span>
            <div>
              <div className="brand-title">IndusXR</div>
              <div className="brand-sub">Asset &amp; XR Ops</div>
            </div>
          </NavLink>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Toggle navigation menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        <div className={`sidebar-collapsible ${menuOpen ? 'open' : ''}`}>
          <div className="nav-section-label">Operations</div>
          <nav className="nav-links">
            <NavLink to="/dashboard" onClick={closeMenu} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <LayoutDashboard size={15} /> Overview
            </NavLink>
            <NavLink to="/machines" onClick={closeMenu} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Server size={15} /> Machine Registry
            </NavLink>
            <NavLink to="/scan" onClick={closeMenu} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <QrCode size={15} /> QR Asset Scan
            </NavLink>
            <NavLink to="/ar/MACHINE-001" onClick={closeMenu} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Smartphone size={15} /> Mobile WebAR
            </NavLink>
          </nav>

          <div className="nav-section-label" style={{ marginTop: '0.65rem' }}>
            Diagnostics &amp; Audit
          </div>
          <nav className="nav-links">
            <NavLink to="/monitoring/MACHINE-001" onClick={closeMenu} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Activity size={15} /> Fault Telemetry
            </NavLink>
            <NavLink to="/history" onClick={closeMenu} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <History size={15} /> Audit History
            </NavLink>
            {user?.role === 'ADMIN' && (
              <NavLink to="/admin" onClick={closeMenu} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <ShieldAlert size={15} /> Admin Console
              </NavLink>
            )}
          </nav>
        </div>
      </div>

      <div className={`sidebar-footer ${menuOpen ? 'open' : ''}`}>
        <div className="sys-status-pill">
          <span className={`status-dot ${apiOnline ? 'ok' : 'crit'}`} />
          <span>{apiOnline === null ? 'CHECKING API...' : apiOnline ? 'API & DB ONLINE' : 'API OFFLINE'}</span>
        </div>

        {user ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              padding: '0.45rem 0.6rem',
              borderRadius: '5px',
              background: '#18202c',
              border: '1px solid #242e3d'
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: '#f8fafc',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {user.name}
              </div>
              <div style={{ fontSize: '0.66rem', color: '#7c8b9e', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {user.role} • {user.badgeId || 'OP'}
              </div>
            </div>
            <button
              className="btn"
              title="Sign Out"
              style={{
                padding: '0.35rem 0.45rem',
                background: '#242e3d',
                color: '#cbd5e1',
                border: '1px solid #334155'
              }}
              onClick={handleLogout}
            >
              <LogOut size={13} />
            </button>
          </div>
        ) : (
          <NavLink to="/login" onClick={closeMenu} className="btn btn-primary" style={{ width: '100%' }}>
            <LogIn size={14} /> Operator Sign In
          </NavLink>
        )}
      </div>
    </aside>
  );
}

import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Cpu,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  PanelLeftClose,
  QrCode,
  Server,
  ShieldAlert,
  Wrench,
  X
} from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

function navClass({ isActive }) {
  return `nav-link${isActive ? ' active' : ''}`;
}

export default function Navbar({ open, onClose, onCollapse }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [apiOnline, setApiOnline] = useState(null);

  useEffect(() => {
    api
      .get('/health')
      .then(() => setApiOnline(true))
      .catch(() => setApiOnline(false));
  }, []);

  useEffect(() => {
    if (onClose) onClose();
  }, [pathname, onClose]);

  const handleLogout = () => {
    onClose?.();
    logout();
    navigate('/login');
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase()
    : 'IX';

  return (
    <>
      <button
        type="button"
        className={`sidebar-backdrop${open ? ' open' : ''}`}
        aria-label="Close navigation menu"
        tabIndex={open ? 0 : -1}
        onClick={onClose}
      />

      <aside className={`sidebar${open ? ' open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar-top">
          <div className="sidebar-header-row">
            <NavLink to="/dashboard" className="brand" onClick={onClose}>
              <span className="brand-mark">
                <Cpu size={20} strokeWidth={2.2} />
              </span>
              <span className="brand-copy">
                <span className="brand-title">
                  Indus<em>XR</em>
                </span>
                <span className="brand-sub">Asset &amp; XR Operations</span>
              </span>
            </NavLink>

            <button
              type="button"
              className="sidebar-collapse-btn"
              aria-label="Hide side menu"
              title="Hide side menu"
              onClick={onCollapse}
            >
              <PanelLeftClose size={17} />
            </button>

            <button type="button" className="sidebar-close" aria-label="Close navigation menu" onClick={onClose}>
              <X size={18} />
            </button>
          </div>

          <div className="sidebar-collapsible">
            <NavLink
              to="/fixes"
              className={({ isActive }) => `sidebar-assist-cta${isActive ? ' active' : ''}`}
              onClick={onClose}
            >
              <span className="sidebar-assist-icon">
                <Wrench size={16} />
              </span>
              <span className="sidebar-assist-copy">
                <strong>Field assistance</strong>
                <small>Visual symptom &amp; fix finder</small>
              </span>
            </NavLink>

            <div className="nav-section">
              <div className="nav-section-label">Operations</div>
              <nav className="nav-links">
                <NavLink to="/dashboard" className={navClass}>
                  <LayoutDashboard size={16} /> Overview
                </NavLink>
                <NavLink to="/scan" className={navClass}>
                  <QrCode size={16} /> QR asset scan
                </NavLink>
                <NavLink to="/history" className={navClass}>
                  <History size={16} /> Maintenance history
                </NavLink>
                <NavLink to="/tools" className={navClass}>
                  <Wrench size={16} /> Tools reference
                </NavLink>
                {user?.role === 'ADMIN' && (
                  <NavLink to="/admin" className={navClass}>
                    <ShieldAlert size={16} /> Admin console
                  </NavLink>
                )}
              </nav>
            </div>

            <div className="nav-section">
              <div className="nav-section-label">Assets</div>
              <nav className="nav-links">
                <NavLink to="/machines" end className={navClass}>
                  <Server size={16} /> Machine registry
                </NavLink>
              </nav>
            </div>
          </div>

          <div className="sidebar-spacer" />
        </div>

        <div className="sidebar-footer">
          <div className="sys-status-pill">
            <span
              className={`status-dot ${apiOnline === null ? 'idle' : apiOnline ? 'ok' : 'crit'}`}
              aria-hidden="true"
            />
            <span>
              {apiOnline === null ? 'Checking API…' : apiOnline ? 'API & DB online' : 'API offline'}
            </span>
          </div>

          {user ? (
            <div className="user-card">
              <span className="avatar">{initials}</span>
              <div className="user-info">
                <div className="user-name">{user.name}</div>
                <div className="user-role">
                  {user.role} · {user.badgeId || 'OP'}
                </div>
              </div>
              <button type="button" className="logout-btn" title="Sign out" aria-label="Sign out" onClick={handleLogout}>
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <NavLink to="/login" onClick={onClose} className="btn btn-primary sidebar-signin">
              <LogIn size={15} /> Operator sign in
            </NavLink>
          )}
        </div>
      </aside>
    </>
  );
}

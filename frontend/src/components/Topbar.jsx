import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Clock3, ListChecks, PanelLeftClose, PanelLeftOpen, QrCode } from 'lucide-react';

function getRouteMeta(pathname) {
  if (pathname.startsWith('/machines/register')) {
    return { section: 'Assets', page: 'Register machine' };
  }
  if (pathname.startsWith('/machines/')) {
    return { section: 'Assets', page: 'Machine profile' };
  }
  if (pathname === '/machines') {
    return { section: 'Assets', page: 'Machine registry' };
  }
  if (pathname === '/scan') {
    return { section: 'Field tools', page: 'QR asset scan' };
  }
  if (pathname === '/assist') {
    return { section: 'Field tools', page: 'Quick assist' };
  }
  if (pathname === '/fixes') {
    return { section: 'Field tools', page: 'Fixes & assists' };
  }
  if (pathname.startsWith('/monitoring/')) {
    return { section: 'Diagnostics', page: 'Fault telemetry' };
  }
  if (pathname.startsWith('/procedures/')) {
    return { section: 'Maintenance', page: 'Guided procedure' };
  }
  if (pathname === '/history') {
    return { section: 'Audit', page: 'Maintenance history' };
  }
  if (pathname === '/admin') {
    return { section: 'Administration', page: 'Fleet console' };
  }
  return { section: 'Operations', page: 'Overview' };
}

export default function Topbar({ onMenuClick, sidebarOpen = true }) {
  const { pathname } = useLocation();
  const [now, setNow] = useState(() => new Date());
  const meta = getRouteMeta(pathname);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const dateLabel = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
  const timeLabel = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          aria-label={sidebarOpen ? 'Hide side menu' : 'Show side menu'}
          title={sidebarOpen ? 'Hide side menu' : 'Show side menu'}
          aria-expanded={sidebarOpen}
          onClick={onMenuClick}
        >
          {sidebarOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
        </button>

        <div className="topbar-breadcrumbs" aria-label="Breadcrumb">
          <span className="crumb-root">IndusXR</span>
          <ChevronRight size={12} className="crumb-sep-root" aria-hidden="true" />
          <span>{meta.section}</span>
          <ChevronRight size={12} aria-hidden="true" />
          <span className="crumb-current">{meta.page}</span>
        </div>
      </div>

      <div className="topbar-right">
        <div className="topbar-clock" aria-label="Current plant time">
          <Clock3 size={14} aria-hidden="true" />
          <span>{dateLabel}</span>
          <span className="clock-time">{timeLabel}</span>
        </div>
        <Link
          to="/assist"
          className="btn btn-secondary topbar-scan topbar-assist"
          aria-label="Open Quick Assist"
        >
          <ListChecks size={15} />
          <span className="btn-label">Quick assist</span>
        </Link>
        <Link to="/scan" className="btn btn-secondary topbar-scan" aria-label="Scan asset QR code">
          <QrCode size={15} />
          <span className="btn-label">Scan asset</span>
        </Link>
      </div>
    </header>
  );
}

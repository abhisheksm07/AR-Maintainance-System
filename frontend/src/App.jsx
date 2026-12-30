import React, { useCallback, useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Topbar from './components/Topbar.jsx';
import LoginRegisterPage from './pages/LoginRegisterPage.jsx';
import MainDashboard from './pages/MainDashboard.jsx';
import MachineLibrary from './pages/MachineLibrary.jsx';
import MachineRegistrationPage from './pages/MachineRegistrationPage.jsx';
import QRScannerPage from './pages/QRScannerPage.jsx';
import MachineDetailsPage from './pages/MachineDetailsPage.jsx';
import FaultMonitoringPage from './pages/FaultMonitoringPage.jsx';
import MaintenanceProcedurePage from './pages/MaintenanceProcedurePage.jsx';
import MaintenanceHistoryPage from './pages/MaintenanceHistoryPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import MobileARPage from './pages/MobileARPage.jsx';
import FixesCatalogPage from './pages/FixesCatalogPage.jsx';
import ToolsReferencePage from './pages/ToolsReferencePage.jsx';

function LegacyAssistRedirect() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const machine = params.get('machine');
  const target = machine
    ? `/fixes?machine=${encodeURIComponent(machine)}`
    : '/fixes';
  return <Navigate to={target} replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/login" element={<LoginRegisterPage />} />
      <Route path="/dashboard" element={<MainDashboard />} />
      <Route path="/machines" element={<MachineLibrary />} />
      <Route path="/machines/register" element={<MachineRegistrationPage />} />
      <Route path="/machines/:machineId" element={<MachineDetailsPage />} />
      <Route path="/scan" element={<QRScannerPage />} />
      <Route path="/assist" element={<LegacyAssistRedirect />} />
      <Route path="/fixes" element={<FixesCatalogPage />} />
      <Route path="/tools" element={<ToolsReferencePage />} />
      <Route path="/monitoring/:machineId" element={<FaultMonitoringPage />} />
      <Route path="/procedures/:procedureCode" element={<MaintenanceProcedurePage />} />
      <Route path="/history" element={<MaintenanceHistoryPage />} />
      <Route path="/admin" element={<AdminDashboardPage />} />
      <Route path="/ar/:machineId" element={<MobileARPage />} />
    </Routes>
  );
}

const SIDEBAR_STORAGE_KEY = 'indusxr_sidebar_open';

function readSidebarPref() {
  try {
    const raw = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export default function App() {
  const { pathname } = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(readSidebarPref);
  const closeNav = useCallback(() => setMobileNavOpen(false), []);

  const handleMenuToggle = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth <= 1100) {
      setMobileNavOpen((open) => !open);
    } else {
      setDesktopSidebarOpen((open) => {
        const next = !open;
        try {
          localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
        } catch {
          // Ignore storage failures
        }
        return next;
      });
    }
  }, []);

  const isBareRoute = pathname === '/login' || pathname.startsWith('/ar/');

  useEffect(() => {
    closeNav();
  }, [pathname, closeNav]);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileNavOpen]);

  if (isBareRoute) {
    return <AppRoutes />;
  }

  return (
    <div className={`app-shell${desktopSidebarOpen ? '' : ' sidebar-collapsed'}`}>
      <Navbar open={mobileNavOpen} onClose={closeNav} onCollapse={handleMenuToggle} />
      <div className="main-workspace">
        <Topbar onMenuClick={handleMenuToggle} sidebarOpen={desktopSidebarOpen} />
        <div className="content-area">
          <AppRoutes />
        </div>
      </div>
    </div>
  );
}

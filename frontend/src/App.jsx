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
import AssistPage from './pages/AssistPage.jsx';
import FixesCatalogPage from './pages/FixesCatalogPage.jsx';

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
      <Route path="/assist" element={<AssistPage />} />
      <Route path="/fixes" element={<FixesCatalogPage />} />
      <Route path="/monitoring/:machineId" element={<FaultMonitoringPage />} />
      <Route path="/procedures/:procedureCode" element={<MaintenanceProcedurePage />} />
      <Route path="/history" element={<MaintenanceHistoryPage />} />
      <Route path="/admin" element={<AdminDashboardPage />} />
      <Route path="/ar/:machineId" element={<MobileARPage />} />
    </Routes>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const closeNav = useCallback(() => setMobileNavOpen(false), []);

  const isBareRoute = pathname === '/login' || pathname === '/assist' || pathname.startsWith('/ar/');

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
    <div className="app-shell">
      <Navbar open={mobileNavOpen} onClose={closeNav} />
      <div className="main-workspace">
        <Topbar onMenuClick={() => setMobileNavOpen(true)} />
        <div className="content-area">
          <AppRoutes />
        </div>
      </div>
    </div>
  );
}

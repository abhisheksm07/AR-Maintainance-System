import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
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

export default function App() {
  return (
    <div className="app-shell">
      <Navbar />
      <div className="main-workspace">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<LoginRegisterPage />} />
          <Route path="/dashboard" element={<MainDashboard />} />
          <Route path="/machines" element={<MachineLibrary />} />
          <Route path="/machines/register" element={<MachineRegistrationPage />} />
          <Route path="/machines/:machineId" element={<MachineDetailsPage />} />
          <Route path="/scan" element={<QRScannerPage />} />
          <Route path="/monitoring/:machineId" element={<FaultMonitoringPage />} />
          <Route path="/procedures/:procedureCode" element={<MaintenanceProcedurePage />} />
          <Route path="/history" element={<MaintenanceHistoryPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/ar/:machineId" element={<MobileARPage />} />
        </Routes>
      </div>
    </div>
  );
}

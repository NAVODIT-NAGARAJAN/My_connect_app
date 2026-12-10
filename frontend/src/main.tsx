import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { WorkspaceProvider } from './workspace';
import { RealtimeProvider } from './realtimeContext';
import { AppLayout } from './layout/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { OrganizationsPage } from './pages/OrganizationsPage';
import { BranchesPage } from './pages/BranchesPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { CustomersPage } from './pages/CustomersPage';
import { LeadsPage } from './pages/LeadsPage';
import { FollowUpsPage } from './pages/FollowUpsPage';
import { CallLogsPage } from './pages/CallLogsPage';
import { TelephonyConfigPage } from './pages/TelephonyConfigPage';
import { ReportsPage } from './pages/ReportsPage';
import './app.css';

function ProtectedLayout() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">Loading workspace…</div>;
  return user ? <RealtimeProvider><AppLayout /></RealtimeProvider> : <Navigate to="/login" replace />;
}

function LoginRoute() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">Loading…</div>;
  return user ? <Navigate to="/" replace /> : <LoginPage />;
}

function App() {
  return <AuthProvider><WorkspaceProvider><Routes><Route path="/login" element={<LoginRoute />} /><Route element={<ProtectedLayout />}><Route path="/" element={<OverviewPage />} /><Route path="/organizations" element={<OrganizationsPage />} /><Route path="/branches" element={<BranchesPage />} /><Route path="/employees" element={<EmployeesPage />} /><Route path="/customers" element={<CustomersPage />} /><Route path="/leads" element={<LeadsPage />} /><Route path="/follow-ups" element={<FollowUpsPage />} /><Route path="/call-logs" element={<CallLogsPage />} /><Route path="/telephony" element={<TelephonyConfigPage />} /><Route path="/reports" element={<ReportsPage />} /></Route><Route path="*" element={<Navigate to="/" replace />} /></Routes></WorkspaceProvider></AuthProvider>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);

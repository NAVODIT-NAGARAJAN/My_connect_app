import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { useWorkspace } from '../workspace';
import { RealtimeConnectionStatus } from '../components/RealtimeConnectionStatus';
import { NotificationCenter } from '../components/NotificationCenter';

const nav = [
  { to: '/', label: 'Overview', icon: '◈' },
  { to: '/organizations', label: 'Organizations', icon: '▦', roles: ['super_admin'] },
  { to: '/branches', label: 'Branches', icon: '⌂', roles: ['super_admin', 'org_admin', 'branch_manager', 'employee'] },
  { to: '/employees', label: 'Employees', icon: '♙', roles: ['super_admin', 'org_admin', 'branch_manager'] },
  { to: '/customers', label: 'Customers', icon: '◎', roles: ['super_admin', 'org_admin', 'branch_manager', 'employee'] },
  { to: '/leads', label: 'Leads', icon: '↗', roles: ['super_admin', 'org_admin', 'branch_manager', 'employee'] },
  { to: '/follow-ups', label: 'Follow-ups', icon: '◷', roles: ['super_admin', 'org_admin', 'branch_manager', 'employee'] },
  { to: '/call-logs', label: 'Call logs', icon: '☎', roles: ['super_admin', 'org_admin', 'branch_manager', 'employee'] },
  { to: '/telephony', label: 'Telephony', icon: '⌁', roles: ['super_admin', 'org_admin', 'branch_manager', 'employee'] },
  { to: '/reports', label: 'Reports', icon: '▤' },
];

export function AppLayout() {
  const { user, signOut } = useAuth();
  const { organizations, organizationId, selectOrganization } = useWorkspace();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => { setMobileNavOpen(false); }, [location.pathname]);
  const visibleNav = nav.filter((item) => !item.roles || (user && item.roles.includes(user.role)));
  const initials = user?.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase() || 'MC';
  const current = visibleNav.find((item) => item.to !== '/' && location.pathname.startsWith(item.to))?.label || 'Overview';

  return <div className={`app-shell ${mobileNavOpen ? 'nav-open' : ''}`}>
    <aside className="sidebar">
      <div className="brand">MY CONNECT<span>OPERATIONS PLATFORM</span></div>
      <div className="nav-label">Workspace</div>
      {user?.role === 'super_admin' && <label className="workspace-picker"><span>Viewing organization</span><select value={organizationId || ''} onChange={(event) => selectOrganization(event.target.value)}><option value="">Select organization</option>{organizations.map((organization) => <option key={organization._id} value={organization._id}>{organization.name}</option>)}</select></label>}
      <nav className="nav-list">{visibleNav.map((item) => <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}><span className="nav-icon">{item.icon}</span>{item.label}</NavLink>)}</nav>
      <div className="sidebar-spacer" />
      <div className="user-card"><div className="avatar">{initials}</div><div><div className="user-name">{user?.name}</div><div className="user-role">{user?.role.replace('_', ' ')}</div></div><button className="logout" onClick={signOut} title="Sign out">↪</button></div>
    </aside>
    <div className="main"><header className="topbar"><button type="button" className="mobile-nav-toggle" aria-expanded={mobileNavOpen} aria-controls="primary-navigation" onClick={() => setMobileNavOpen((open) => !open)}>{mobileNavOpen ? 'Close' : 'Menu'}</button><div className="topbar-context"><strong>{current}</strong><span>/</span> MY CONNECT</div><div className="health"><span className="health-dot" /> System operational <RealtimeConnectionStatus /><NotificationCenter /></div></header><main className="content"><Outlet /></main></div>
  </div>;
}

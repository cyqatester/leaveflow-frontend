import { NavLink, Outlet, useNavigate, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bell, Building2, CalendarDays, CalendarPlus, ChartNoAxesCombined, CircleHelp, KeyRound,
  ClipboardList, LayoutDashboard, LogOut, Users,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const signOut = () => { queryClient.clear(); logout(); navigate('/login'); };
  if (!user) return null;

  const navItems = user.role === 'EMPLOYEE'
    ? [
        { label: 'Dashboard', to: '/', icon: LayoutDashboard },
        { label: 'Apply for Leave', to: '/apply-leave', icon: CalendarPlus },
        { label: 'My Requests', to: '/requests', icon: ClipboardList },
        { label: 'Change Password', to: '/account/password', icon: KeyRound },
      ]
    : user.role === 'MANAGER'
      ? [
          { label: 'Team Dashboard', to: '/', icon: LayoutDashboard },
          { label: 'Approval Queue', to: '/requests', icon: ClipboardList },
          { label: 'Apply for Leave', to: '/apply-leave', icon: CalendarPlus },
          { label: 'My Leave Requests', to: '/my-requests', icon: ClipboardList },
          { label: 'Team Members', to: '/team', icon: Users },
          { label: 'Change Password', to: '/account/password', icon: KeyRound },
        ]
      : [
          { label: 'Admin Dashboard', to: '/', icon: LayoutDashboard },
          { label: 'All Requests', to: '/requests', icon: ClipboardList },
          { label: 'Employees', to: '/employees', icon: Users },
          { label: 'Administrators', to: '/administrators', icon: Users },
          { label: 'Departments', to: '/departments', icon: Building2 },
          { label: 'Reports', to: '/reports', icon: ChartNoAxesCombined },
        ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><CalendarDays size={21} /></div>
          <div><div className="brand-name">LeaveFlow</div><div className="brand-caption">Leave Management</div></div>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="side-nav">
          {navItems.map(({ label, to, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon size={18} strokeWidth={1.9} /> <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <div className="help-card">
          <div className="help-icon"><CircleHelp size={17} /></div>
          <strong>Need assistance?</strong>
          <p>Contact HR for questions about your leave balance or company policies.</p>
        </div>
        <div className="sidebar-user">
          <div className="avatar">{user.firstName[0]}{user.lastName[0]}</div>
          <div className="sidebar-user-info"><strong>{user.fullName}</strong><span>{user.role.toLowerCase()}</span></div>
          <button className="icon-button sidebar-logout" title="Sign out" onClick={signOut}><LogOut size={17} /></button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">LeaveFlow <span>/</span> {user.role === 'EMPLOYEE' ? 'Employee workspace' : user.role === 'MANAGER' ? 'Manager workspace' : 'Administration'}</div>
          <div className="topbar-actions">
            <button className="icon-button notification-button" title="Notifications"><Bell size={18} /><i /></button>
            <div className="topbar-user"><div className="avatar avatar-small">{user.firstName[0]}{user.lastName[0]}</div><span>{user.fullName}</span></div>
            <button className="icon-button mobile-logout" title="Sign out" onClick={signOut}><LogOut size={17} /></button>
          </div>
        </header>
        <div className="page-content"><Outlet /></div>
      </main>
    </div>
  );
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

import React, { useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  Bell,
  Building2,
  CalendarX2,
  Clock,
  DatabaseBackup,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import type { AppPageId, UserRole } from '../../core/types';
import { BcasLogo } from './BcasLogo';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  timeLabel: string;
  targetPage?: AppPageId;
}

interface AppShellProps {
  activePage: AppPageId;
  onNavigate: (page: AppPageId) => void;
  notifications: AppNotification[];
  children: React.ReactNode;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  data_manager: 'Data Manager',
  edit_only: 'Edit Only',
  view_only: 'View Only',
  pending: 'Pending Approval',
};

interface NavItem {
  id: AppPageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
  section: 'module' | 'admin';
}

export const AppShell: React.FC<AppShellProps> = ({
  activePage,
  onNavigate,
  notifications,
  children,
}) => {
  const { userProfile, permissions, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      visible: true,
      section: 'module',
    },
    {
      id: 'late_arrivals',
      label: 'Lecturer Late Arrivals',
      icon: Clock,
      visible: true,
      section: 'module',
    },
    {
      id: 'lecture_exchanges',
      label: 'Mutual Lecture Exchange',
      icon: ArrowLeftRight,
      visible: true,
      section: 'module',
    },
    {
      id: 'lecture_cancellations',
      label: 'Lecture Cancellations',
      icon: CalendarX2,
      visible: true,
      section: 'module',
    },
    {
      id: 'lecturers',
      label: 'Lecturers',
      icon: Users,
      visible: true,
      section: 'module',
    },
    {
      id: 'departments',
      label: 'Departments',
      icon: Building2,
      visible: true,
      section: 'module',
    },
    {
      id: 'reports',
      label: 'Reports',
      icon: BarChart3,
      visible: permissions.canGenerateReports || permissions.canEditRecords,
      section: 'module',
    },
    {
      id: 'backup_restore',
      label: 'Backup & Restore',
      icon: DatabaseBackup,
      visible: permissions.canAccessBackup,
      section: 'admin',
    },
    {
      id: 'user_management',
      label: 'User Management',
      icon: ShieldCheck,
      visible: permissions.canManageUsers,
      section: 'admin',
    },
    {
      id: 'audit_logs',
      label: 'Audit Logs',
      icon: Activity,
      visible: permissions.canViewAuditLogs,
      section: 'admin',
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      visible: permissions.canManageSettings,
      section: 'admin',
    },
  ];

  const visibleItems = navItems.filter((item) => item.visible);
  const moduleItems = visibleItems.filter((item) => item.section === 'module');
  const adminItems = visibleItems.filter((item) => item.section === 'admin');

  const activeItem = visibleItems.find((i) => i.id === activePage);
  const roleLabel = userProfile ? ROLE_LABELS[userProfile.role] : 'Staff';

  const handleNavClick = (page: AppPageId) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200">
        <BcasLogo size="md" />
        <div className="min-w-0">
          <p className="font-display text-sm font-bold text-[#0F2D52] truncate">
            BCAS ScheduleHub
          </p>
          <p className="text-[11px] text-slate-500 truncate">Colombo City Campus</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Main navigation">
        <div>
          <p className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-slate-400">
            Schedule Modules
          </p>
          <div className="space-y-1">
            {moduleItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#0F2D52] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-amber-300' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {adminItems.length > 0 && (
          <div>
            <p className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-slate-400">
              System Administration
            </p>
            <div className="space-y-1">
              {adminItems.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#0F2D52] text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-amber-300' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      <div className="border-t border-slate-200 p-4">
        <div className="flex items-center gap-3">
          {userProfile?.photoURL ? (
            <img
              src={userProfile.photoURL}
              alt={userProfile.displayName}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-lg object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-[#0F2D52] border border-slate-200">
              {(userProfile?.displayName || 'U').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {userProfile?.displayName}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {roleLabel} · Asia/Colombo
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5 text-slate-500" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-3.5 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2.5 lg:hidden">
              <BcasLogo size="sm" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
                <span className="font-medium text-slate-700">BCAS ScheduleHub</span>
                <span aria-hidden="true">/</span>
                <span className="truncate">{activeItem?.label || 'Dashboard'}</span>
              </div>
              <p className="hidden sm:block text-[11px] text-slate-400 truncate">
                BCAS City Campus – Schedule Management System · Lecturer Late Arrival Management
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton />

            {/* Real Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((v) => !v)}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors"
                aria-label="System notifications"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0F2D52] px-1 text-[10px] font-bold text-white tabular-nums">
                    {notifications.length > 9 ? '9+' : notifications.length}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotificationsOpen(false)}
                  />
                  <div className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-bold text-slate-900">Campus Notifications</span>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {notifications.length} items
                      </span>
                    </div>
                    <div className="mt-2 max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <p className="py-6 text-center text-xs text-slate-500">
                          No recent notifications.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (n.targetPage) onNavigate(n.targetPage);
                              setNotificationsOpen(false);
                            }}
                            className="w-full py-2.5 text-left hover:bg-slate-50 rounded-md px-1.5 transition-colors"
                          >
                            <p className="text-xs font-semibold text-slate-800">{n.title}</p>
                            <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">
                              {n.detail}
                            </p>
                            <p className="mt-1 text-[10px] font-mono-tabular text-slate-400">
                              {n.timeLabel}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="hidden md:flex items-center gap-2.5 border-l border-slate-200 pl-3">
              <div className="text-right">
                <p className="text-xs font-semibold text-slate-800 whitespace-nowrap">
                  {userProfile?.displayName}
                </p>
                <p className="text-[11px] text-slate-500 whitespace-nowrap">
                  {roleLabel} · {userProfile?.email}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <OfflineIndicator />
    </div>
  );
};

import { useState } from 'react';
import { Bell, Globe, LogOut, Menu, X } from 'lucide-react';
import { AppSection, PortalRole } from '../../types';
import { INSTITUTE_INFO } from '../../data/mockData';
import { useInstitute } from '../../context/InstituteContext';
import { BrandMark } from '../common/BrandMark';
import { NotificationDrawer } from '../common/NotificationDrawer';

export interface PortalNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface PortalLayoutProps {
  role: PortalRole;
  roleTitle: string;
  userName: string;
  userSubtitle: string;
  navItems: PortalNavItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  headerControls?: React.ReactNode;
  children: React.ReactNode;
}

export function PortalLayout({
  role,
  roleTitle,
  userName,
  userSubtitle,
  navItems,
  activeTab,
  onSelectTab,
  headerControls,
  children,
}: PortalLayoutProps) {
  const { navigateToSection, navigateToPublicPage, notifications, signOut } = useInstitute();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter(
    (n) => n.audience.includes(role as AppSection) && !n.read
  ).length;

  const activeNavLabel = navItems.find((i) => i.id === activeTab)?.label ?? 'Overview';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-royal-950 text-slate-200">
      <div className="px-5 h-16 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => navigateToPublicPage('home')}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <BrandMark size={28} variant="light" />
          <div className="min-w-0">
            <p className="font-serif text-base font-semibold text-white leading-none truncate">
              {INSTITUTE_INFO.name}
            </p>
            <p className="text-[10px] text-gold-400 mt-1 truncate">{roleTitle}</p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 text-slate-300 hover:text-white cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label={`${roleTitle} navigation`}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-royal-800 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-gold-400' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-gold-400">{item.badge}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-white/10 space-y-3 shrink-0">
        <div>
          <p className="text-[10px] font-medium text-slate-400 mb-2">Navigate Sections</p>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'student', label: 'Student' },
                { id: 'parent', label: 'Parent' },
                { id: 'tutor', label: 'Tutor' },
              ] as Array<{ id: PortalRole; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  navigateToSection(opt.id);
                  setSidebarOpen(false);
                }}
                className={`py-1.5 text-[11px] rounded font-medium transition-colors cursor-pointer ${
                  role === opt.id
                    ? 'bg-gold-500 text-royal-950'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => navigateToPublicPage('home')}
            className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 hover:text-white cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            Public Site
          </button>
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-gold-400 cursor-pointer"
          >
            <LogOut className="w-3 h-3" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F1E36]">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-royal-950/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[85vw] h-full shadow-2xl">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
              <span className="hidden sm:inline truncate">{roleTitle}</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-[#0F1E36] truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {headerControls}

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative p-2 text-slate-600 hover:text-royal-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
              aria-label={`Open notifications (${unreadCount} unread)`}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-gold-500 text-royal-950 font-mono text-[10px] font-semibold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <div className="hidden sm:flex items-center gap-3 pl-3 border-l border-slate-200">
              <div className="text-right leading-tight">
                <p className="text-xs font-semibold text-[#0F1E36] whitespace-nowrap">{userName}</p>
                <p className="text-[11px] text-slate-500 whitespace-nowrap font-mono">{userSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="p-2 text-slate-500 hover:text-royal-900 hover:bg-slate-100 rounded-md cursor-pointer"
                aria-label="Sign out to public site"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      <NotificationDrawer open={notifOpen} onClose={() => setNotifOpen(false)} audience={role} />
    </div>
  );
}

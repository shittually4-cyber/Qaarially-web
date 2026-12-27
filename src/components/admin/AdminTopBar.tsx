import { useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Loader2,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { BrandMark } from '../common/BrandMark';
import { ADMIN_ROUTE_BY_KEY, AdminModuleKey } from './adminRoutes';

interface AdminTopBarProps {
  activeModule: AdminModuleKey;
  onSelectModule: (key: AdminModuleKey) => void;
  onOpenMobileSidebar: () => void;
  onBackToWebsite: () => void;
  signingOut: boolean;
  onLogout: () => void;
}

const formatTime = (iso?: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export function AdminTopBar({
  activeModule,
  onSelectModule,
  onOpenMobileSidebar,
  onBackToWebsite,
  signingOut,
  onLogout,
}: AdminTopBarProps) {
  const { publishedContent, adminSession, adminAuthStatus } = useCms();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const global = publishedContent.global;
  const activeRoute = ADMIN_ROUTE_BY_KEY[activeModule];
  const displayName = adminSession?.displayName || 'Administrator';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

  const systemNotices: Array<{ id: string; title: string; detail: string }> = [
    {
      id: 'notice-db',
      title: 'Database Connection Pending',
      detail:
        'Student, parent, tutor, and admission counts will populate automatically once database services are linked in upcoming stages.',
    },
  ];
  if (adminAuthStatus && !adminAuthStatus.emailDeliveryConfigured) {
    systemNotices.push({
      id: 'notice-email',
      title: 'Email Reset Delivery Not Configured',
      detail:
        'Connect SMTP or Resend credentials on the server to enable automated Forgot Password emails.',
    });
  }

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
      {/* Left: Mobile trigger + Institute Identity & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="lg:hidden p-2 text-slate-600 hover:text-royal-900 border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="lg:hidden flex items-center gap-2 shrink-0">
          <BrandMark logoSrc={global.logoUrl || undefined} size={26} />
        </div>

        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs min-w-0"
        >
          <button
            type="button"
            onClick={() => onSelectModule('dashboard')}
            className="hidden sm:inline font-medium text-slate-500 hover:text-royal-900 whitespace-nowrap cursor-pointer"
          >
            {global.name} Admin
          </button>
          <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-slate-300 shrink-0" />
          <span className="font-semibold text-[#0F1E36] truncate">{activeRoute.label}</span>
        </nav>
      </div>

      {/* Right: Public site link, Notifications, Profile/Account Menu, Logout */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onBackToWebsite}
          className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50 hover:text-royal-900 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Public Website
        </button>

        {/* Notifications Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            className="relative p-2 text-slate-600 hover:text-royal-900 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            aria-label="Administrative notifications"
          >
            <Bell className="w-4 h-4" />
            {systemNotices.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-gold-500 text-royal-950 text-[10px] font-bold flex items-center justify-center tabular-nums">
                {systemNotices.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white border border-slate-200 rounded-lg shadow-xl z-40 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0F1E36]">System Notices</span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Close notifications"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {systemNotices.map((n) => (
                  <div key={n.id} className="px-4 py-3 space-y-1">
                    <p className="text-xs font-semibold text-[#0F1E36]">{n.title}</p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{n.detail}</p>
                  </div>
                ))}
              </div>
              <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onSelectModule('notifications');
                  }}
                  className="text-[11px] font-semibold text-royal-800 hover:underline cursor-pointer"
                >
                  View Notifications module →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Profile / Account Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            aria-label="Administrator account menu"
          >
            <div className="w-7 h-7 rounded bg-royal-900 text-gold-400 text-[11px] font-semibold flex items-center justify-center shrink-0">
              {initials || 'A'}
            </div>
            <div className="hidden sm:block text-left min-w-0">
              <p className="text-xs font-semibold text-[#0F1E36] leading-tight truncate max-w-[140px]">
                {displayName}
              </p>
              <p className="text-[10px] text-slate-500 leading-tight truncate max-w-[140px]">
                {adminSession?.role || 'Administrator'}
              </p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block shrink-0" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-72 max-w-[90vw] bg-white border border-slate-200 rounded-lg shadow-xl z-40 overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-100 space-y-1">
                <p className="text-xs font-semibold text-[#0F1E36] truncate">{displayName}</p>
                <p className="text-[11px] text-slate-600 break-all">
                  {adminSession?.email || '—'}
                </p>
                <p className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 pt-1">
                  <ShieldCheck className="w-3 h-3" />
                  Verified Server Session
                </p>
              </div>
              <div className="px-4 py-2.5 border-b border-slate-100 text-[11px] text-slate-500 font-mono space-y-0.5">
                <p>Signed in: {formatTime(adminSession?.signedInAt)}</p>
                <p>Expires: {formatTime(adminSession?.expiresAt)}</p>
              </div>
              <div className="p-1.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onBackToWebsite();
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 rounded cursor-pointer flex items-center gap-2"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                  Open Public Website
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onSelectModule('settings');
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 rounded cursor-pointer"
                >
                  Settings (Planned)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onLogout();
                  }}
                  disabled={signingOut}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 rounded cursor-pointer flex items-center gap-2 disabled:opacity-60"
                >
                  {signingOut ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LogOut className="w-3.5 h-3.5" />
                  )}
                  Log Out
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Direct Logout Button on Desktop */}
        <button
          type="button"
          onClick={onLogout}
          disabled={signingOut}
          className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 bg-rose-50/60 hover:bg-rose-100 rounded-md transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
        >
          {signingOut ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <LogOut className="w-3.5 h-3.5" />
          )}
          Log Out
        </button>
      </div>
    </header>
  );
}

import { Loader2, LogOut, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { BrandMark } from '../common/BrandMark';
import { ADMIN_ROUTES, AdminModuleKey } from './adminRoutes';

interface AdminSidebarProps {
  activeModule: AdminModuleKey;
  onSelectModule: (key: AdminModuleKey) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  signingOut: boolean;
  onLogout: () => void;
}

export function AdminSidebar({
  activeModule,
  onSelectModule,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  signingOut,
  onLogout,
}: AdminSidebarProps) {
  const { publishedContent } = useCms();
  const global = publishedContent.global;

  const renderNavList = (isCollapsed: boolean) => (
    <nav
      aria-label="Administrative navigation"
      className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5"
    >
      {ADMIN_ROUTES.map((item) => {
        const Icon = item.icon;
        const active = activeModule === item.key;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              onSelectModule(item.key);
              onCloseMobile();
            }}
            title={isCollapsed ? item.label : undefined}
            aria-current={active ? 'page' : undefined}
            className={`w-full flex items-center gap-3 px-2.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              isCollapsed ? 'justify-center' : 'justify-start'
            } ${
              active
                ? 'bg-gold-500/20 text-gold-300 border border-gold-400/30'
                : 'text-slate-200/90 hover:bg-white/10 hover:text-white border border-transparent'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0 opacity-90" />
            {!isCollapsed && (
              <span className="truncate text-left flex-1 leading-snug">{item.label}</span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-royal-950 text-white border-r border-white/10 shrink-0 sticky top-0 h-screen transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-72'
        }`}
      >
        <div
          className={`h-16 border-b border-white/10 flex items-center shrink-0 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4 gap-2'
          }`}
        >
          {!collapsed && (
            <button
              type="button"
              onClick={() => onSelectModule('dashboard')}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
            >
              <BrandMark logoSrc={global.logoUrl || undefined} size={30} variant="light" />
              <div className="min-w-0">
                <p className="font-serif text-base font-semibold text-white leading-tight truncate">
                  {global.name}
                </p>
                <p className="text-[10px] tracking-[0.14em] uppercase text-gold-400 leading-tight truncate">
                  Admin Control Centre
                </p>
              </div>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded transition-colors cursor-pointer shrink-0"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {renderNavList(collapsed)}

        <div className="p-2.5 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={onLogout}
            disabled={signingOut}
            title={collapsed ? 'Log Out' : undefined}
            className={`w-full flex items-center gap-3 px-2.5 py-2.5 text-xs font-medium text-rose-200 hover:bg-rose-500/15 hover:text-rose-100 rounded-md transition-colors cursor-pointer disabled:opacity-60 ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            {signingOut ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4 shrink-0" />
            )}
            {!collapsed && <span>{signingOut ? 'Signing out...' : 'Log Out'}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-royal-950/65"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-royal-950 text-white flex flex-col h-full shadow-2xl border-r border-white/10">
            <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onSelectModule('dashboard');
                  onCloseMobile();
                }}
                className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
              >
                <BrandMark logoSrc={global.logoUrl || undefined} size={30} variant="light" />
                <div className="min-w-0">
                  <p className="font-serif text-base font-semibold leading-tight truncate">
                    {global.name}
                  </p>
                  <p className="text-[10px] tracking-[0.14em] uppercase text-gold-400 leading-tight truncate">
                    Admin Control Centre
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1.5 text-slate-300 hover:text-white rounded hover:bg-white/10 cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {renderNavList(false)}

            <div className="p-2.5 border-t border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  onLogout();
                }}
                disabled={signingOut}
                className="w-full flex items-center gap-3 px-2.5 py-2.5 text-xs font-medium text-rose-200 hover:bg-rose-500/15 rounded-md cursor-pointer disabled:opacity-60"
              >
                {signingOut ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                ) : (
                  <LogOut className="w-4 h-4 shrink-0" />
                )}
                <span>{signingOut ? 'Signing out...' : 'Log Out'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

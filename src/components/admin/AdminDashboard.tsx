import { useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Compass,
  ExternalLink,
  FilePlus2,
  Globe,
  HelpCircle,
  History,
  Home,
  Image as ImageIcon,
  Info,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  UserCircle,
  X,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { useInstitute } from '../../context/InstituteContext';
import { AdminSectionTab } from '../../types/cms';
import { BrandMark } from '../common/BrandMark';
import { ConfirmDialog } from '../common/UiPrimitives';
import { AdminOverviewView } from './AdminOverviewView';
import { AdminProfileView } from './AdminProfileView';
import { ContentHistoryView } from './ContentHistoryView';
import { GlobalSettingsView } from './GlobalSettingsView';
import { MediaLibraryView } from './MediaLibraryView';
import { NavigationManagerView } from './NavigationManagerView';
import { AboutEditor } from './editors/AboutEditor';
import { AdmissionEditor } from './editors/AdmissionEditor';
import { ContactEditor } from './editors/ContactEditor';
import { CoursesEditor } from './editors/CoursesEditor';
import { FaqEditor } from './editors/FaqEditor';
import { HomeEditor } from './editors/HomeEditor';
import { OtherPagesEditor } from './editors/OtherPagesEditor';

const WEBSITE_SUBMENU: Array<{ id: AdminSectionTab; label: string; icon: typeof Home; pageId: string }> = [
  { id: 'page-home', label: 'Home Page', icon: Home, pageId: 'home' },
  { id: 'page-about', label: 'About Page', icon: Info, pageId: 'about' },
  { id: 'page-courses', label: 'Services / Courses', icon: BookOpen, pageId: 'courses' },
  { id: 'page-admission', label: 'Admission Page', icon: ClipboardList, pageId: 'admission' },
  { id: 'page-contact', label: 'Contact Page', icon: Mail, pageId: 'contact' },
  { id: 'page-faq', label: 'FAQ Page', icon: HelpCircle, pageId: 'faq' },
  { id: 'page-other', label: 'Other Pages', icon: FilePlus2, pageId: 'custom:all' },
];

const TAB_BREADCRUMBS: Record<AdminSectionTab, string[]> = {
  overview: ['Overview'],
  'page-home': ['Website Management', 'Home Page'],
  'page-about': ['Website Management', 'About Page'],
  'page-courses': ['Website Management', 'Services / Courses'],
  'page-admission': ['Website Management', 'Admission Page'],
  'page-contact': ['Website Management', 'Contact Page'],
  'page-faq': ['Website Management', 'FAQ Page'],
  'page-other': ['Website Management', 'Other Pages'],
  media: ['Media Library'],
  settings: ['Global Website Settings'],
  navigation: ['Navigation Management'],
  history: ['Content History'],
  profile: ['Admin Profile'],
};

interface SearchItem {
  label: string;
  category: string;
  tab: AdminSectionTab;
}

export function AdminDashboard() {
  const {
    draftContent,
    publishedContent,
    pageMeta,
    storageWarning,
    adminProfile,
    previewReturnTab,
    logoutAdmin,
    setActiveCustomSlug,
  } = useCms();
  const { navigateToPublicPage, showToast } = useInstitute();

  const [activeTab, setActiveTab] = useState<AdminSectionTab>(previewReturnTab || 'overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [websiteGroupOpen, setWebsiteGroupOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const dirtyEntries = useMemo(
    () =>
      Object.entries(pageMeta)
        .filter(([, meta]) => meta.hasUnpublishedChanges)
        .map(([id]) => id),
    [pageMeta]
  );

  const notificationCount = dirtyEntries.length + (storageWarning ? 1 : 0);

  const searchIndex = useMemo<SearchItem[]>(() => {
    const base: SearchItem[] = [
      { label: 'Overview', category: 'Dashboard', tab: 'overview' },
      { label: 'Home Page Hero, Highlights & Sections', category: 'Page', tab: 'page-home' },
      { label: 'About Page, Mission, Vision & Founder', category: 'Page', tab: 'page-about' },
      { label: 'Courses & Programmes Catalogue', category: 'Page', tab: 'page-courses' },
      { label: 'Admission Process & Requirements', category: 'Page', tab: 'page-admission' },
      { label: 'Contact Details & Enquiry Form', category: 'Page', tab: 'page-contact' },
      { label: 'Frequently Asked Questions (FAQ)', category: 'Page', tab: 'page-faq' },
      { label: 'Custom / Other Pages Builder', category: 'Page', tab: 'page-other' },
      { label: 'Media Library (Images, Logos, Banners)', category: 'Assets', tab: 'media' },
      { label: 'Global Settings, Logo, Brand Colours & Footer', category: 'Settings', tab: 'settings' },
      { label: 'Navigation Menu & Header Links', category: 'Settings', tab: 'navigation' },
      { label: 'Content History & Restore Snapshots', category: 'System', tab: 'history' },
      { label: 'Admin Profile', category: 'Account', tab: 'profile' },
    ];
    draftContent.courses.items.forEach((course) => {
      base.push({ label: course.title, category: 'Course', tab: 'page-courses' });
    });
    draftContent.faq.items.forEach((faq) => {
      base.push({ label: faq.question, category: 'FAQ', tab: 'page-faq' });
    });
    draftContent.customPages.forEach((cp) => {
      base.push({ label: cp.title, category: 'Custom Page', tab: 'page-other' });
    });
    return base;
  }, [draftContent.courses.items, draftContent.faq.items, draftContent.customPages]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return searchIndex.filter(
      (item) => item.label.toLowerCase().includes(q) || item.category.toLowerCase().includes(q)
    ).slice(0, 7);
  }, [searchQuery, searchIndex]);

  const selectTab = (tab: AdminSectionTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setSearchQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return <AdminOverviewView onSelectTab={selectTab} />;
      case 'page-home':
        return <HomeEditor />;
      case 'page-about':
        return <AboutEditor />;
      case 'page-courses':
        return <CoursesEditor />;
      case 'page-admission':
        return <AdmissionEditor />;
      case 'page-contact':
        return <ContactEditor />;
      case 'page-faq':
        return <FaqEditor />;
      case 'page-other':
        return <OtherPagesEditor />;
      case 'media':
        return <MediaLibraryView />;
      case 'settings':
        return <GlobalSettingsView />;
      case 'navigation':
        return <NavigationManagerView />;
      case 'history':
        return <ContentHistoryView />;
      case 'profile':
        return <AdminProfileView />;
      default:
        return <AdminOverviewView onSelectTab={selectTab} />;
    }
  };

  const sidebarLinkClass = (active: boolean) =>
    `w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
      active
        ? 'bg-gold-500/20 text-gold-300 border border-gold-400/30'
        : 'text-slate-200 hover:bg-white/10 hover:text-white border border-transparent'
    }`;

  const renderNavItems = (collapsed: boolean) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {/* 1. Overview */}
      <button
        type="button"
        onClick={() => selectTab('overview')}
        className={sidebarLinkClass(activeTab === 'overview')}
        title={collapsed ? 'Overview' : undefined}
      >
        <LayoutDashboard className="w-4 h-4 shrink-0" />
        {!collapsed && <span className="truncate">Overview</span>}
      </button>

      {/* 2. Website Management (Expandable) */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => {
            if (collapsed) {
              setSidebarCollapsed(false);
              setWebsiteGroupOpen(true);
            } else {
              setWebsiteGroupOpen((v) => !v);
            }
          }}
          className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            activeTab.startsWith('page-')
              ? 'text-gold-300 bg-white/5'
              : 'text-slate-200 hover:bg-white/10 hover:text-white'
          }`}
          title={collapsed ? 'Website Management' : undefined}
        >
          <Globe className="w-4 h-4 shrink-0" />
          {!collapsed && (
            <>
              <span className="truncate flex-1 text-left">Website Management</span>
              {websiteGroupOpen ? (
                <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-75" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-75" />
              )}
            </>
          )}
        </button>

        {!collapsed && websiteGroupOpen && (
          <div className="mt-1 ml-3 pl-3 border-l border-white/15 space-y-0.5">
            {WEBSITE_SUBMENU.map(({ id, label, icon: Icon, pageId }) => {
              const dirty = pageMeta[pageId]?.hasUnpublishedChanges ?? false;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectTab(id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs rounded-md transition-colors cursor-pointer ${
                    activeTab === id
                      ? 'bg-gold-500/20 text-gold-300 font-semibold'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                  <span className="truncate flex-1 text-left">{label}</span>
                  {dirty && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-gold-400 shrink-0"
                      title="Unpublished draft changes"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Media Library */}
      <button
        type="button"
        onClick={() => selectTab('media')}
        className={sidebarLinkClass(activeTab === 'media')}
        title={collapsed ? 'Media Library' : undefined}
      >
        <ImageIcon className="w-4 h-4 shrink-0" />
        {!collapsed && <span className="truncate">Media Library</span>}
      </button>

      {/* 4. Global Website Settings */}
      <button
        type="button"
        onClick={() => selectTab('settings')}
        className={sidebarLinkClass(activeTab === 'settings')}
        title={collapsed ? 'Global Website Settings' : undefined}
      >
        <Settings className="w-4 h-4 shrink-0" />
        {!collapsed && (
          <>
            <span className="truncate flex-1 text-left">Global Settings</span>
            {pageMeta['global']?.hasUnpublishedChanges && (
              <span className="w-1.5 h-1.5 rounded-full bg-gold-400 shrink-0" />
            )}
          </>
        )}
      </button>

      {/* 5. Navigation Management */}
      <button
        type="button"
        onClick={() => selectTab('navigation')}
        className={sidebarLinkClass(activeTab === 'navigation')}
        title={collapsed ? 'Navigation Management' : undefined}
      >
        <Compass className="w-4 h-4 shrink-0" />
        {!collapsed && (
          <>
            <span className="truncate flex-1 text-left">Navigation</span>
            {pageMeta['navigation']?.hasUnpublishedChanges && (
              <span className="w-1.5 h-1.5 rounded-full bg-gold-400 shrink-0" />
            )}
          </>
        )}
      </button>

      {/* 6. Content History */}
      <button
        type="button"
        onClick={() => selectTab('history')}
        className={sidebarLinkClass(activeTab === 'history')}
        title={collapsed ? 'Content History' : undefined}
      >
        <History className="w-4 h-4 shrink-0" />
        {!collapsed && <span className="truncate">Content History</span>}
      </button>

      {/* 7. Admin Profile */}
      <button
        type="button"
        onClick={() => selectTab('profile')}
        className={sidebarLinkClass(activeTab === 'profile')}
        title={collapsed ? 'Admin Profile' : undefined}
      >
        <UserCircle className="w-4 h-4 shrink-0" />
        {!collapsed && <span className="truncate">Admin Profile</span>}
      </button>
    </nav>
  );

  const breadcrumbs = TAB_BREADCRUMBS[activeTab] || ['Overview'];

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-royal-950 text-white shrink-0 transition-all duration-200 border-r border-royal-900 sticky top-0 h-screen ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark
              logoSrc={publishedContent.global.logoUrl || undefined}
              size={30}
              variant="light"
            />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="font-serif text-sm font-semibold text-white truncate">
                  {publishedContent.global.name}
                </p>
                <p className="text-[10px] tracking-[0.14em] uppercase text-gold-400">
                  Website CMS
                </p>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="p-1.5 text-slate-300 hover:text-white rounded hover:bg-white/10 cursor-pointer shrink-0"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="px-3 pt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="p-1.5 text-slate-300 hover:text-white rounded hover:bg-white/10 cursor-pointer"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {renderNavItems(sidebarCollapsed)}

        {/* 8. Logout */}
        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium text-rose-200 hover:bg-rose-500/15 hover:text-rose-100 rounded-md transition-colors cursor-pointer"
            title={sidebarCollapsed ? 'Logout' : undefined}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-royal-950/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-royal-950 text-white flex flex-col h-full shadow-2xl">
            <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BrandMark
                  logoSrc={publishedContent.global.logoUrl || undefined}
                  size={30}
                  variant="light"
                />
                <div>
                  <p className="font-serif text-sm font-semibold">{publishedContent.global.name}</p>
                  <p className="text-[10px] tracking-[0.14em] uppercase text-gold-400">
                    Website CMS
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white rounded cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavItems(false)}
            <div className="p-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setConfirmLogout(true);
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium text-rose-200 hover:bg-rose-500/15 rounded-md cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-[#0F1E36] rounded border border-slate-200 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 truncate">
              <span className="font-semibold text-royal-900">CMS</span>
              {breadcrumbs.map((crumb, idx) => (
                <span key={crumb} className="flex items-center gap-1.5 truncate">
                  <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                  <span
                    className={
                      idx === breadcrumbs.length - 1 ? 'text-[#0F1E36] font-medium truncate' : 'truncate'
                    }
                  >
                    {crumb}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Search */}
            <div className="relative hidden md:block w-60 lg:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search pages, courses, FAQs..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-royal-700/20"
              />
              {searchOpen && searchQuery.trim() && (
                <div className="absolute right-0 left-0 mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden z-40">
                  {searchResults.length === 0 ? (
                    <p className="px-3 py-3 text-xs text-slate-500">No matching CMS entries found.</p>
                  ) : (
                    searchResults.map((res, idx) => (
                      <button
                        key={`${res.tab}-${idx}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          selectTab(res.tab);
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50 border-b border-slate-100 last:border-b-0 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="text-xs font-medium text-[#0F1E36] truncate">{res.label}</span>
                        <span className="text-[10px] text-slate-500 shrink-0">{res.category}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Live Site */}
            <button
              type="button"
              onClick={() => {
                setActiveCustomSlug(null);
                navigateToPublicPage('home');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View Live Site</span>
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((v) => !v)}
                className="relative p-2 text-slate-600 hover:text-[#0F1E36] rounded-md border border-slate-200 hover:bg-slate-50 cursor-pointer"
                aria-label="CMS Notifications"
              >
                <Bell className="w-4 h-4" />
                {notificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-gold-500 text-royal-950 text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {notificationCount}
                  </span>
                )}
              </button>
              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-lg shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0F1E36]">CMS Notifications</span>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label="Close notifications"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                    {storageWarning && (
                      <div className="px-4 py-3 text-xs text-amber-900 bg-amber-50/70">
                        {storageWarning}
                      </div>
                    )}
                    {dirtyEntries.length > 0 ? (
                      dirtyEntries.map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setNotificationsOpen(false);
                            if (id === 'global') selectTab('settings');
                            else if (id === 'navigation') selectTab('navigation');
                            else if (id === 'custom:all') selectTab('page-other');
                            else selectTab(`page-${id}` as AdminSectionTab);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 cursor-pointer"
                        >
                          <p className="text-xs font-medium text-[#0F1E36]">
                            Unpublished draft: <span className="capitalize">{id.replace('custom:all', 'other pages')}</span>
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Click to review, preview, or publish.
                          </p>
                        </button>
                      ))
                    ) : !storageWarning ? (
                      <p className="px-4 py-5 text-xs text-slate-500 text-center">
                        All website sections are published and up to date.
                      </p>
                    ) : null}
                  </div>
                </div>
              )}
            </div>

            {/* Profile chip */}
            <button
              type="button"
              onClick={() => selectTab('profile')}
              className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1 rounded-md border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <div className="w-6 h-6 rounded-full bg-royal-900 text-gold-400 text-[10px] font-bold flex items-center justify-center">
                {(adminProfile.name || 'A').charAt(0).toUpperCase()}
              </div>
              <span className="text-xs font-medium text-[#0F1E36] max-w-[120px] truncate">
                {adminProfile.name}
              </span>
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {renderContent()}
        </main>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title="Sign out of Admin CMS?"
        description="Your saved drafts remain stored locally in this browser. You will be returned to the Admin Login screen."
        confirmLabel="Sign Out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          logoutAdmin();
          showToast('Signed out of the Admin CMS.');
        }}
      />
    </div>
  );
}

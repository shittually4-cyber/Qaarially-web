import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ClipboardList,
  Compass,
  Eye,
  FilePlus2,
  FileText,
  GitBranch,
  HelpCircle,
  History,
  Home,
  Image as ImageIcon,
  Info,
  LayoutDashboard,
  Mail,
  RefreshCw,
  RotateCcw,
  Send,
  Settings,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { useInstitute } from '../../context/InstituteContext';
import { AdminSectionTab, CmsPageId } from '../../types/cms';
import { ConfirmDialog } from '../common/UiPrimitives';
import { AdminOverviewView } from './AdminOverviewView';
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

type CmsWorkspaceSection =
  | 'overview'
  | 'pages'
  | 'media'
  | 'navigation'
  | 'settings'
  | 'drafts'
  | 'history';

type PageEditorKey =
  | 'page-home'
  | 'page-about'
  | 'page-courses'
  | 'page-admission'
  | 'page-contact'
  | 'page-faq'
  | 'page-other';

const CMS_SECTIONS: Array<{ id: CmsWorkspaceSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Website Overview', icon: LayoutDashboard },
  { id: 'pages', label: 'Page Management', icon: FileText },
  { id: 'media', label: 'Media Library', icon: ImageIcon },
  { id: 'navigation', label: 'Navigation Management', icon: Compass },
  { id: 'settings', label: 'Global Website Settings', icon: Settings },
  { id: 'drafts', label: 'Drafts and Published Content', icon: GitBranch },
  { id: 'history', label: 'Revision History', icon: History },
];

const PAGE_EDITORS: Array<{
  key: PageEditorKey;
  pageId: CmsPageId;
  label: string;
  icon: typeof Home;
  previewSlug: 'home' | 'about' | 'courses' | 'admission' | 'contact' | 'faq';
}> = [
  { key: 'page-home', pageId: 'home', label: 'Home Page', icon: Home, previewSlug: 'home' },
  { key: 'page-about', pageId: 'about', label: 'About Page', icon: Info, previewSlug: 'about' },
  { key: 'page-courses', pageId: 'courses', label: 'Courses & Programmes', icon: BookOpen, previewSlug: 'courses' },
  { key: 'page-admission', pageId: 'admission', label: 'Admissions Page', icon: ClipboardList, previewSlug: 'admission' },
  { key: 'page-contact', pageId: 'contact', label: 'Contact Page', icon: Mail, previewSlug: 'contact' },
  { key: 'page-faq', pageId: 'faq', label: 'FAQ Page', icon: HelpCircle, previewSlug: 'faq' },
  { key: 'page-other', pageId: 'custom:all', label: 'Other Pages', icon: FilePlus2, previewSlug: 'home' },
];

function mapAdminTabToWorkspace(tab: AdminSectionTab): {
  section: CmsWorkspaceSection;
  pageKey: PageEditorKey;
} {
  if (tab.startsWith('page-')) {
    return { section: 'pages', pageKey: tab as PageEditorKey };
  }
  if (tab === 'media') return { section: 'media', pageKey: 'page-home' };
  if (tab === 'navigation') return { section: 'navigation', pageKey: 'page-home' };
  if (tab === 'settings') return { section: 'settings', pageKey: 'page-home' };
  if (tab === 'history') return { section: 'history', pageKey: 'page-home' };
  return { section: 'overview', pageKey: 'page-home' };
}

export function CmsWorkspaceEmbed() {
  const {
    pageMeta,
    draftContent,
    publishedContent,
    previewReturnTab,
    storageWarning,
    cmsLoading,
    cmsSaving,
    refreshCmsState,
    publishPage,
    publishAllChanges,
    discardDraftChanges,
    enterDraftPreview,
    setActiveCustomSlug,
  } = useCms();
  const { navigateToPublicPage, showToast } = useInstitute();

  const initial = useMemo(() => mapAdminTabToWorkspace(previewReturnTab || 'overview'), [previewReturnTab]);
  const [section, setSection] = useState<CmsWorkspaceSection>(initial.section);
  const [selectedPage, setSelectedPage] = useState<PageEditorKey>(initial.pageKey);
  const [confirmPublishAll, setConfirmPublishAll] = useState(false);

  // Sync if admin returns from Draft Preview targeting a specific editor.
  useEffect(() => {
    const mapped = mapAdminTabToWorkspace(previewReturnTab || 'overview');
    if (previewReturnTab && previewReturnTab !== 'overview' && previewReturnTab !== 'profile') {
      setSection(mapped.section);
      if (mapped.section === 'pages') setSelectedPage(mapped.pageKey);
    }
  }, [previewReturnTab]);

  const dirtyCount = useMemo(
    () => Object.values(pageMeta).filter((meta) => meta?.hasUnpublishedChanges).length,
    [pageMeta]
  );

  const handleSelectFromOverview = (tab: AdminSectionTab) => {
    const mapped = mapAdminTabToWorkspace(tab);
    setSection(mapped.section);
    if (mapped.section === 'pages') {
      setSelectedPage(mapped.pageKey);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderPageEditor = () => {
    switch (selectedPage) {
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
      default:
        return <HomeEditor />;
    }
  };

  const draftRows: Array<{
    pageId: CmsPageId;
    label: string;
    targetSection: CmsWorkspaceSection;
    targetPage?: PageEditorKey;
    previewSlug: 'home' | 'about' | 'courses' | 'admission' | 'contact' | 'faq';
  }> = [
    ...PAGE_EDITORS.map((item) => ({
      pageId: item.pageId,
      label: item.label,
      targetSection: 'pages' as const,
      targetPage: item.key,
      previewSlug: item.previewSlug,
    })),
    {
      pageId: 'navigation',
      label: 'Navigation Management',
      targetSection: 'navigation',
      previewSlug: 'home',
    },
    {
      pageId: 'global',
      label: 'Global Website Settings',
      targetSection: 'settings',
      previewSlug: 'home',
    },
  ];

  const publishedCustomCount = publishedContent.customPages.filter((p) => p.status === 'published').length;
  const draftCustomCount = draftContent.customPages.filter((p) => p.status === 'draft').length;

  return (
    <div className="space-y-5">
      {/* Sub-navigation preserving the Stage 2 sidebar and top bar unchanged */}
      <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 text-[11px] text-slate-600 tabular-nums">
            <span className="font-semibold text-royal-900">Website Content Management</span>
            <span className="text-slate-300">·</span>
            <span className={dirtyCount > 0 ? 'text-amber-800 font-medium' : 'text-emerald-700 font-medium'}>
              {dirtyCount > 0
                ? `${dirtyCount} section${dirtyCount === 1 ? '' : 's'} with unpublished draft changes`
                : 'All sections live'}
            </span>
            {cmsSaving && <span className="text-royal-700 font-mono">Saving...</span>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={cmsLoading}
              onClick={() => void refreshCmsState()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium border border-slate-200 text-slate-700 rounded hover:bg-slate-50 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3 h-3 ${cmsLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <nav
          aria-label="Website CMS sections"
          className="flex items-center gap-1 overflow-x-auto pb-0.5 border-t border-slate-100 pt-2"
        >
          {CMS_SECTIONS.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            const showDot =
              (id === 'drafts' && dirtyCount > 0) ||
              (id === 'settings' && Boolean(pageMeta['global']?.hasUnpublishedChanges)) ||
              (id === 'navigation' && Boolean(pageMeta['navigation']?.hasUnpublishedChanges));
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  active
                    ? 'bg-royal-900 text-white border-royal-900'
                    : 'bg-transparent text-slate-600 border-transparent hover:bg-slate-100 hover:text-[#0F1E36]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
                {showDot && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      active ? 'bg-gold-400' : 'bg-amber-600'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {storageWarning && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{storageWarning}</p>
        </div>
      )}

      {cmsLoading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-xs text-slate-500">
          Loading website content from server storage...
        </div>
      ) : section === 'overview' ? (
        <AdminOverviewView onSelectTab={handleSelectFromOverview} />
      ) : section === 'pages' ? (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-2.5 flex flex-wrap items-center gap-1.5">
            {PAGE_EDITORS.map(({ key, pageId, label, icon: Icon }) => {
              const active = selectedPage === key;
              const dirty = pageMeta[pageId]?.hasUnpublishedChanges ?? false;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedPage(key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-gold-500/15 border-gold-500/50 text-royal-950 font-semibold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                  {dirty && <span className="w-1.5 h-1.5 rounded-full bg-amber-600 shrink-0" />}
                </button>
              );
            })}
          </div>
          {renderPageEditor()}
        </div>
      ) : section === 'media' ? (
        <MediaLibraryView />
      ) : section === 'navigation' ? (
        <NavigationManagerView />
      ) : section === 'settings' ? (
        <GlobalSettingsView />
      ) : section === 'drafts' ? (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-royal-800">Publishing Queue</p>
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F1E36]">
                Drafts and Published Content
              </h1>
              <p className="text-xs text-slate-600">
                Review unpublished edits across all pages before pushing them live. Public visitors only ever see published content.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  enterDraftPreview('overview', null);
                  setActiveCustomSlug(null);
                  navigateToPublicPage('home');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-300 text-slate-700 bg-slate-50 rounded-md hover:bg-slate-100 cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" />
                Preview Draft Site
              </button>
              <button
                type="button"
                disabled={dirtyCount === 0}
                onClick={() => setConfirmPublishAll(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-gold-500 text-royal-950 rounded-md hover:bg-gold-400 disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                Publish All Pending ({dirtyCount})
              </button>
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
              <span className="font-semibold text-[#0F1E36]">Section Publication Status</span>
              <span>
                Custom pages: {publishedCustomCount} published · {draftCustomCount} draft
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-5 font-semibold">Page / Section</th>
                    <th className="py-3 px-5 font-semibold">Status</th>
                    <th className="py-3 px-5 font-semibold">Last Saved</th>
                    <th className="py-3 px-5 font-semibold">Last Published</th>
                    <th className="py-3 px-5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {draftRows.map((row) => {
                    const meta = pageMeta[row.pageId];
                    const dirty = meta?.hasUnpublishedChanges ?? false;
                    return (
                      <tr key={row.pageId} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5 font-medium text-[#0F1E36]">{row.label}</td>
                        <td className="py-3.5 px-5 whitespace-nowrap">
                          <span
                            className={
                              dirty
                                ? 'text-amber-800 font-semibold'
                                : 'text-emerald-700 font-semibold'
                            }
                          >
                            {dirty ? 'Unpublished draft' : 'Published live'}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 font-mono text-slate-500 whitespace-nowrap">
                          {meta?.lastSavedAt || '—'}
                        </td>
                        <td className="py-3.5 px-5 font-mono text-slate-500 whitespace-nowrap">
                          {meta?.lastPublishedAt || '—'}
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setSection(row.targetSection);
                                if (row.targetPage) setSelectedPage(row.targetPage);
                              }}
                              className="px-2.5 py-1 text-[11px] font-medium border border-slate-200 text-slate-700 rounded hover:bg-slate-50 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                enterDraftPreview(row.targetPage || 'overview', null);
                                setActiveCustomSlug(null);
                                navigateToPublicPage(row.previewSlug);
                              }}
                              className="px-2.5 py-1 text-[11px] font-medium border border-slate-200 text-slate-700 rounded hover:bg-slate-50 cursor-pointer"
                            >
                              Preview
                            </button>
                            {dirty && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    discardDraftChanges(row.pageId);
                                    showToast(`Discarded unpublished edits for ${row.label}.`);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-slate-200 text-slate-600 rounded hover:bg-slate-50 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Discard
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    publishPage(row.pageId, row.label);
                                    showToast(`${row.label} published live.`);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-royal-800 text-white rounded hover:bg-royal-900 cursor-pointer"
                                >
                                  <Send className="w-3 h-3" />
                                  Publish
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <ConfirmDialog
            open={confirmPublishAll}
            title={`Publish all ${dirtyCount} pending change${dirtyCount === 1 ? '' : 's'}?`}
            description="Every pending draft edit across pages, navigation, global settings, and custom pages will immediately update the live public website."
            confirmLabel="Publish All Now"
            onCancel={() => setConfirmPublishAll(false)}
            onConfirm={() => {
              publishAllChanges();
              setConfirmPublishAll(false);
              showToast('All pending website changes published live.');
            }}
          />
        </div>
      ) : (
        <ContentHistoryView />
      )}
    </div>
  );
}

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ClipboardList,
  Compass,
  Eye,
  FilePlus2,
  HelpCircle,
  Home,
  Info,
  Mail,
  Send,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { useInstitute } from '../../context/InstituteContext';
import { AdminSectionTab } from '../../types/cms';
import { ConfirmDialog, StatCard } from '../common/UiPrimitives';

interface AdminOverviewViewProps {
  onSelectTab: (tab: AdminSectionTab) => void;
}

export function AdminOverviewView({ onSelectTab }: AdminOverviewViewProps) {
  const {
    draftContent,
    publishedContent,
    pageMeta,
    revisions,
    lastWebsiteUpdate,
    mediaLibrary,
    storageWarning,
    publishAllChanges,
    enterDraftPreview,
    setActiveCustomSlug,
  } = useCms();
  const { navigateToPublicPage, showToast } = useInstitute();
  const [confirmPublishAll, setConfirmPublishAll] = useState(false);

  const coreIds = ['home', 'about', 'courses', 'admission', 'contact', 'faq'];
  const totalPages = coreIds.length + draftContent.customPages.length;
  const publishedCustomCount = publishedContent.customPages.filter((p) => p.status === 'published').length;
  const draftCustomCount = draftContent.customPages.filter((p) => p.status === 'draft').length;
  const dirtyCoreCount = coreIds.filter((id) => pageMeta[id]?.hasUnpublishedChanges).length;
  const dirtyUtilityCount = ['global', 'navigation'].filter(
    (id) => pageMeta[id]?.hasUnpublishedChanges
  ).length;
  const totalPendingChanges =
    dirtyCoreCount + dirtyUtilityCount + (pageMeta['custom:all']?.hasUnpublishedChanges ? 1 : 0);

  const publishedPagesCount =
    coreIds.filter((id) => !pageMeta[id]?.hasUnpublishedChanges).length + publishedCustomCount;
  const draftPagesCount = dirtyCoreCount + draftCustomCount;

  const quickEditors: Array<{
    tab: AdminSectionTab;
    pageId: string;
    label: string;
    desc: string;
    icon: typeof Home;
  }> = [
    { tab: 'page-home', pageId: 'home', label: 'Home Page', desc: 'Hero, highlights, sections & CTAs', icon: Home },
    { tab: 'page-about', pageId: 'about', label: 'About Page', desc: 'Mission, vision, founder & values', icon: Info },
    { tab: 'page-courses', pageId: 'courses', label: 'Courses & Programmes', desc: `${draftContent.courses.items.length} listed programmes`, icon: BookOpen },
    { tab: 'page-admission', pageId: 'admission', label: 'Admission Page', desc: 'Process, notices & requirements', icon: ClipboardList },
    { tab: 'page-contact', pageId: 'contact', label: 'Contact Page', desc: 'Official contact info & enquiry form', icon: Mail },
    { tab: 'page-faq', pageId: 'faq', label: 'FAQ Page', desc: `${draftContent.faq.items.length} published questions`, icon: HelpCircle },
    { tab: 'page-other', pageId: 'custom:all', label: 'Other Pages', desc: `${draftContent.customPages.length} custom pages`, icon: FilePlus2 },
    { tab: 'navigation', pageId: 'navigation', label: 'Navigation Menu', desc: `${draftContent.navigation.filter((n) => n.visible).length} visible header links`, icon: Compass },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-royal-800">Website Content Management System</p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F1E36]">
            CMS Overview
          </h1>
          <p className="text-xs text-slate-600">
            Edit public website pages, preview drafts live, manage assets, and publish updates instantly without touching code.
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
          {totalPendingChanges > 0 && (
            <button
              type="button"
              onClick={() => setConfirmPublishAll(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-gold-500 text-royal-950 rounded-md hover:bg-gold-400 cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Publish All Pending ({totalPendingChanges})
            </button>
          )}
        </div>
      </div>

      {storageWarning && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{storageWarning}</p>
        </div>
      )}

      {/* Real CMS Counts Only (zero fabricated institutional statistics) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Website Pages"
          value={totalPages}
          subtext={`${coreIds.length} core pages + ${draftContent.customPages.length} custom`}
          accent="royal"
        />
        <StatCard
          label="Published Pages"
          value={publishedPagesCount}
          subtext="Currently live to visitors"
          accent="neutral"
        />
        <StatCard
          label="Draft / Pending Pages"
          value={draftPagesCount}
          subtext={
            dirtyUtilityCount > 0
              ? `Plus ${dirtyUtilityCount} pending setting/menu update${dirtyUtilityCount > 1 ? 's' : ''}`
              : 'No unpublished core page edits'
          }
          accent={totalPendingChanges > 0 ? 'gold' : 'neutral'}
        />
        <StatCard
          label="Media Assets"
          value={mediaLibrary.length}
          subtext={`Last updated ${lastWebsiteUpdate}`}
          accent="neutral"
        />
      </div>

      {/* Quick Access to Editors */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0F1E36]">Quick Access to Page Editors</h2>
          <button
            type="button"
            onClick={() => onSelectTab('settings')}
            className="text-xs font-semibold text-royal-800 hover:underline cursor-pointer"
          >
            Open Global Settings
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {quickEditors.map(({ tab, pageId, label, desc, icon: Icon }) => {
            const dirty = pageMeta[pageId]?.hasUnpublishedChanges ?? false;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => onSelectTab(tab)}
                className="text-left bg-white border border-slate-200 rounded-lg p-4 hover:border-royal-700/50 hover:bg-royal-50/20 transition-colors cursor-pointer flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded bg-royal-50 text-royal-800 flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span
                    className={`text-[11px] font-semibold ${
                      dirty ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {dirty ? 'Draft' : 'Live'}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0F1E36]">{label}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{desc}</p>
                </div>
                <span className="mt-auto inline-flex items-center gap-1 text-[11px] font-semibold text-royal-800">
                  Edit content
                  <ArrowRight className="w-3 h-3" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Content Activity */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0F1E36]">Recent Content Activity</h2>
          <button
            type="button"
            onClick={() => onSelectTab('history')}
            className="text-xs font-semibold text-royal-800 hover:underline cursor-pointer"
          >
            View full history
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-5 font-semibold">Timestamp</th>
                <th className="py-3 px-5 font-semibold">Section</th>
                <th className="py-3 px-5 font-semibold">Action</th>
                <th className="py-3 px-5 font-semibold">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {revisions.slice(0, 6).map((rev) => (
                <tr key={rev.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-5 font-mono text-slate-500 whitespace-nowrap">
                    {rev.timestamp}
                  </td>
                  <td className="py-3 px-5 font-medium text-[#0F1E36] whitespace-nowrap">
                    {rev.pageLabel}
                  </td>
                  <td className="py-3 px-5 whitespace-nowrap">
                    <span
                      className={
                        rev.action === 'Published'
                          ? 'text-emerald-800 font-semibold'
                          : rev.action === 'Restored'
                          ? 'text-royal-800 font-semibold'
                          : 'text-amber-800 font-semibold'
                      }
                    >
                      {rev.action}
                    </span>
                  </td>
                  <td className="py-3 px-5 text-slate-600">{rev.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={confirmPublishAll}
        title={`Publish all ${totalPendingChanges} pending change${totalPendingChanges > 1 ? 's' : ''}?`}
        description="Every saved draft edit across your pages, global settings, navigation menu, and custom pages will immediately go live on the public website."
        confirmLabel="Publish All Now"
        onCancel={() => setConfirmPublishAll(false)}
        onConfirm={() => {
          publishAllChanges();
          setConfirmPublishAll(false);
          showToast('All pending CMS updates published live.');
        }}
      />
    </div>
  );
}

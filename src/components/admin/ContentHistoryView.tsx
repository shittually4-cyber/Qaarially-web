import { useState } from 'react';
import { History, RotateCcw, ShieldAlert } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { useInstitute } from '../../context/InstituteContext';
import { ContentRevision } from '../../types/cms';
import { ConfirmDialog, EmptyState } from '../common/UiPrimitives';

export function ContentHistoryView() {
  const { revisions, pageMeta, restoreRevision, resetCmsToDefaults } = useCms();
  const { showToast } = useInstitute();
  const [restoreTarget, setRestoreTarget] = useState<ContentRevision | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const actionColor = (action: ContentRevision['action']) => {
    if (action === 'Published') return 'text-emerald-800';
    if (action === 'Restored') return 'text-royal-800';
    return 'text-amber-800';
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-royal-800">Version Control & Snapshots</p>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F1E36]">
            Content History
          </h1>
          <p className="text-xs text-slate-600">
            Review draft saves, published revisions, and restore any earlier website snapshot safely.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-rose-200 text-rose-700 bg-rose-50 rounded-md hover:bg-rose-100 cursor-pointer self-start lg:self-auto whitespace-nowrap"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          Reset to Baseline Defaults
        </button>
      </div>

      {/* Page Status Summary */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-[#0F1E36]">Current Publication Status</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-5 font-semibold">Section</th>
                <th className="py-3 px-5 font-semibold">Status</th>
                <th className="py-3 px-5 font-semibold">Last Saved</th>
                <th className="py-3 px-5 font-semibold">Last Published</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                ['home', 'Home Page'],
                ['about', 'About Page'],
                ['courses', 'Courses Page'],
                ['admission', 'Admission Page'],
                ['contact', 'Contact Page'],
                ['faq', 'FAQ Page'],
                ['global', 'Global Settings'],
                ['navigation', 'Navigation Menu'],
              ].map(([key, label]) => {
                const meta = pageMeta[key];
                const dirty = meta?.hasUnpublishedChanges ?? false;
                return (
                  <tr key={key} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-medium text-[#0F1E36]">{label}</td>
                    <td className="py-3 px-5">
                      <span className={dirty ? 'text-amber-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                        {dirty ? 'Draft changes pending' : 'Published'}
                      </span>
                    </td>
                    <td className="py-3 px-5 font-mono text-slate-500">{meta?.lastSavedAt || '—'}</td>
                    <td className="py-3 px-5 font-mono text-slate-500">{meta?.lastPublishedAt || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Revisions Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-royal-800" />
            <h2 className="text-sm font-semibold text-[#0F1E36]">Revision Snapshots</h2>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            Showing {revisions.length} {revisions.length === 1 ? 'entry' : 'entries'} (up to 40 retained)
          </span>
        </div>

        {revisions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No revision history yet"
              description="Save a draft or publish any page to start building a restorable snapshot timeline."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-5 font-semibold">Date & Time</th>
                  <th className="py-3 px-5 font-semibold">Page / Section</th>
                  <th className="py-3 px-5 font-semibold">Action</th>
                  <th className="py-3 px-5 font-semibold">Summary</th>
                  <th className="py-3 px-5 font-semibold">Author</th>
                  <th className="py-3 px-5 font-semibold text-right">Restore</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {revisions.map((rev) => (
                  <tr key={rev.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-mono text-slate-500 whitespace-nowrap">
                      {rev.timestamp}
                    </td>
                    <td className="py-3 px-5 font-medium text-[#0F1E36] whitespace-nowrap">
                      {rev.pageLabel}
                    </td>
                    <td className="py-3 px-5 whitespace-nowrap">
                      <span className={`font-semibold ${actionColor(rev.action)}`}>{rev.action}</span>
                    </td>
                    <td className="py-3 px-5 text-slate-600 min-w-[220px]">{rev.summary}</td>
                    <td className="py-3 px-5 text-slate-600 whitespace-nowrap">{rev.author}</td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setRestoreTarget(rev)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold border border-royal-800 text-royal-800 rounded hover:bg-royal-50 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Restore
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        title={`Restore snapshot from ${restoreTarget?.timestamp ?? ''}?`}
        description="Restoring this revision will update both the draft workspace and the live published website to match the selected snapshot. A new entry will be recorded in Content History."
        confirmLabel="Restore Snapshot"
        onCancel={() => setRestoreTarget(null)}
        onConfirm={() => {
          if (restoreTarget) {
            restoreRevision(restoreTarget.id);
            showToast(`Restored website snapshot from ${restoreTarget.timestamp}.`);
          }
          setRestoreTarget(null);
        }}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Reset entire website to baseline defaults?"
        description="This replaces all edited page text, courses, FAQs, navigation links, custom pages, and global settings with the original baseline website content. Your Media Library files remain untouched."
        confirmLabel="Reset Website"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetCmsToDefaults();
          setConfirmReset(false);
          showToast('Website content reset to original baseline defaults.');
        }}
      />
    </div>
  );
}

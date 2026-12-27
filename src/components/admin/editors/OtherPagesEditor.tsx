import { useState } from 'react';
import { FilePlus2, Link2, Plus, Trash2 } from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import { CustomPageContent } from '../../../types/cms';
import { ConfirmDialog } from '../../common/UiPrimitives';
import { CmsImageField, CmsInput, CmsTextarea, EditorActionBar } from '../EditorControls';

export function OtherPagesEditor() {
  const { draftContent, updateDraftSection } = useCms();
  const { showToast } = useInstitute();
  const pages = draftContent.customPages;

  const [selectedId, setSelectedId] = useState<string | null>(pages[0]?.id ?? null);
  const [deleteTarget, setDeleteTarget] = useState<CustomPageContent | null>(null);

  const active = pages.find((p) => p.id === selectedId) ?? null;

  const savePages = (next: CustomPageContent[]) => {
    updateDraftSection('customPages', next, 'custom:all');
  };

  const handleAddPage = () => {
    const slug = `page-${Date.now().toString().slice(-4)}`;
    const created: CustomPageContent = {
      id: `cp-${Date.now()}`,
      slug,
      title: 'New Custom Page',
      eyebrow: 'Institute Page',
      introduction: 'Add a short introduction for this page.',
      status: 'draft',
      sections: [
        {
          id: `sec-${Date.now()}`,
          heading: 'Section Heading',
          body: 'Write your page content here.',
          imageUrl: '',
        },
      ],
      updatedAt: new Date().toLocaleDateString('en-GB'),
    };
    savePages([...pages, created]);
    setSelectedId(created.id);
    showToast('New custom page created as draft.');
  };

  const updateActive = (patch: Partial<CustomPageContent>) => {
    if (!active) return;
    savePages(
      pages.map((p) =>
        p.id === active.id
          ? { ...p, ...patch, updatedAt: new Date().toLocaleDateString('en-GB') }
          : p
      )
    );
  };

  const addToNavigation = (page: CustomPageContent) => {
    const exists = draftContent.navigation.some(
      (n) => n.targetType === 'custom' && n.targetValue === page.slug
    );
    if (exists) {
      showToast(`"${page.title}" is already in the navigation menu.`);
      return;
    }
    updateDraftSection(
      'navigation',
      [
        ...draftContent.navigation,
        {
          id: `nav-cp-${Date.now()}`,
          label: page.title.slice(0, 18),
          targetType: 'custom',
          targetValue: page.slug,
          visible: true,
        },
      ],
      'navigation'
    );
    showToast(`Added "${page.title}" to Navigation Management draft.`);
  };

  return (
    <div className="space-y-6">
      <EditorActionBar
        pageId="custom:all"
        pageLabel="Other Pages"
        title="Other Website Pages"
        subtitle="Create additional public pages beyond the core six pages, manage their sections, and link them into site navigation."
        previewCustomSlug={active?.slug ?? null}
        returnTab="page-other"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden self-start">
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-[#0F1E36]">Custom Pages ({pages.length})</h2>
            <button
              type="button"
              onClick={handleAddPage}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-royal-800 text-white rounded hover:bg-royal-900 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              New Page
            </button>
          </div>
          {pages.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 space-y-2">
              <p>No custom pages created yet.</p>
              <p>Use this area whenever you want to add new pages such as Events, Calendar, Scholarship Policy, or Gallery.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className={`w-full p-3.5 text-left transition-colors cursor-pointer ${
                    selectedId === p.id ? 'bg-royal-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-semibold text-[#0F1E36] truncate">{p.title}</p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    /{p.slug} · {p.status}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          {!active ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm text-slate-600">Select a custom page or create a new one.</p>
              <button
                type="button"
                onClick={handleAddPage}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create First Custom Page
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <p className="text-xs font-mono text-royal-800">/{active.slug}</p>
                  <h3 className="font-serif text-2xl font-semibold text-[#0F1E36]">{active.title}</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => addToNavigation(active)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    Add to Nav
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(active)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 bg-rose-50 rounded-md hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Page
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CmsInput label="Page Title" value={active.title} onChange={(v) => updateActive({ title: v })} />
                <CmsInput label="URL Slug" value={active.slug} onChange={(v) => updateActive({ slug: v.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} />
                <CmsInput label="Eyebrow Label" value={active.eyebrow} onChange={(v) => updateActive({ eyebrow: v })} />
                <label className="block text-xs">
                  <span className="font-medium text-slate-700">Page Visibility Status</span>
                  <select
                    value={active.status}
                    onChange={(e) => updateActive({ status: e.target.value as 'published' | 'draft' })}
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  >
                    <option value="draft">Draft (Hidden from public)</option>
                    <option value="published">Published (Visible when published)</option>
                  </select>
                </label>
                <div className="md:col-span-2">
                  <CmsTextarea label="Introduction" value={active.introduction} onChange={(v) => updateActive({ introduction: v })} rows={2} />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#0F1E36]">Content Sections ({active.sections.length})</h4>
                  <button
                    type="button"
                    onClick={() =>
                      updateActive({
                        sections: [
                          ...active.sections,
                          { id: `sec-${Date.now()}`, heading: 'New Section', body: 'Write content here.', imageUrl: '' },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Section
                  </button>
                </div>

                {active.sections.map((sec, idx) => (
                  <div key={sec.id} className="p-4 border border-slate-200 rounded-md space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <CmsInput label="Section Heading" value={sec.heading} onChange={(v) => {
                          const copy = [...active.sections];
                          copy[idx] = { ...copy[idx], heading: v };
                          updateActive({ sections: copy });
                        }} />
                      </div>
                      <button
                        type="button"
                        onClick={() => updateActive({ sections: active.sections.filter((_, i) => i !== idx) })}
                        className="mt-6 p-2 text-rose-700 border border-rose-200 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <CmsTextarea label="Section Content" value={sec.body} onChange={(v) => {
                      const copy = [...active.sections];
                      copy[idx] = { ...copy[idx], body: v };
                      updateActive({ sections: copy });
                    }} rows={3} />
                    <CmsImageField label="Section Image (Optional)" value={sec.imageUrl || ''} onChange={(v) => {
                      const copy = [...active.sections];
                      copy[idx] = { ...copy[idx], imageUrl: v };
                      updateActive({ sections: copy });
                    }} category="Image" />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Custom Page?"
        description={
          deleteTarget
            ? `Permanently remove "${deleteTarget.title}" from draft custom pages?`
            : ''
        }
        confirmLabel="Delete Page"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            const next = pages.filter((p) => p.id !== deleteTarget.id);
            savePages(next);
            setSelectedId(next[0]?.id ?? null);
            showToast(`Deleted "${deleteTarget.title}".`);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

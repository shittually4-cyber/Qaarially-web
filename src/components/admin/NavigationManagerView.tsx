import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { useInstitute } from '../../context/InstituteContext';
import { NavMenuItem } from '../../types/cms';
import { ConfirmDialog } from '../common/UiPrimitives';
import { EditorActionBar, SavedHintBanner } from './EditorControls';

const CORE_PAGES = ['home', 'about', 'courses', 'admission', 'contact', 'faq'];
const PORTAL_TARGETS = ['student', 'parent', 'tutor'];

export function NavigationManagerView() {
  const { draftContent, updateDraftSection } = useCms();
  const { showToast } = useInstitute();
  const items = draftContent.navigation;
  const customPages = draftContent.customPages;

  const [newLabel, setNewLabel] = useState('');
  const [newTargetType, setNewTargetType] = useState<NavMenuItem['targetType']>('page');
  const [newTargetValue, setNewTargetValue] = useState('about');
  const [deleteTarget, setDeleteTarget] = useState<NavMenuItem | null>(null);

  const commit = (next: NavMenuItem[]) => {
    updateDraftSection('navigation', next, 'navigation');
  };

  const updateItem = (id: string, patch: Partial<NavMenuItem>) => {
    commit(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    commit(copy);
  };

  const addItem = () => {
    const label = newLabel.trim();
    const targetValue = newTargetValue.trim();
    if (!label || !targetValue) {
      showToast('Please provide both a menu label and link destination.');
      return;
    }
    const created: NavMenuItem = {
      id: `nav-${Date.now()}`,
      label,
      targetType: newTargetType,
      targetValue,
      visible: true,
      essential: false,
    };
    commit([...items, created]);
    setNewLabel('');
    showToast(`Added "${label}" to the navigation menu draft.`);
  };

  const handleTargetTypeChange = (type: NavMenuItem['targetType']) => {
    setNewTargetType(type);
    if (type === 'page') setNewTargetValue('home');
    else if (type === 'portal') setNewTargetValue('student');
    else if (type === 'custom') setNewTargetValue(customPages[0]?.slug || '');
    else setNewTargetValue('https://');
  };

  return (
    <div className="space-y-6">
      <EditorActionBar
        pageId="navigation"
        pageLabel="Navigation Menu"
        title="Navigation Management"
        subtitle="Rename menu labels, reorder items, toggle visibility, link to custom pages or external URLs, and manage header navigation."
        saveSummary="Updated public website navigation menu structure."
        previewPublicPage="home"
        returnTab="navigation"
      />

      <SavedHintBanner text="Essential routes such as Admission and Portal links are protected by a confirmation warning before removal so visitors never lose critical pathways." />

      {/* Existing Menu Items */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0F1E36]">Public Header Links</h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {items.filter((i) => i.visible).length} visible / {items.length} total
          </span>
        </div>

        <div className="divide-y divide-slate-200">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className={`p-4 flex flex-col xl:flex-row xl:items-center gap-3 ${
                item.visible ? 'bg-white' : 'bg-slate-50/80'
              }`}
            >
              <div className="flex items-center gap-2 shrink-0">
                <span className="w-6 text-center text-xs font-mono text-slate-400 tabular-nums">
                  {idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => moveItem(idx, -1)}
                  disabled={idx === 0}
                  className="p-1.5 border border-slate-200 rounded bg-white hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                  aria-label="Move menu item up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(idx, 1)}
                  disabled={idx === items.length - 1}
                  className="p-1.5 border border-slate-200 rounded bg-white hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                  aria-label="Move menu item down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 flex-1 min-w-0">
                <input
                  type="text"
                  value={item.label}
                  onChange={(e) => updateItem(item.id, { label: e.target.value })}
                  aria-label="Menu label"
                  className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                />
                <select
                  value={item.targetType}
                  onChange={(e) => {
                    const nextType = e.target.value as NavMenuItem['targetType'];
                    const fallbackVal =
                      nextType === 'page'
                        ? 'home'
                        : nextType === 'portal'
                        ? 'student'
                        : nextType === 'custom'
                        ? customPages[0]?.slug || ''
                        : 'https://';
                    updateItem(item.id, { targetType: nextType, targetValue: fallbackVal });
                  }}
                  aria-label="Link type"
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                >
                  <option value="page">Core Website Page</option>
                  <option value="custom">Custom Page</option>
                  <option value="portal">Institute Portal</option>
                  <option value="external">External URL</option>
                </select>
                {item.targetType === 'page' ? (
                  <select
                    value={item.targetValue}
                    onChange={(e) => updateItem(item.id, { targetValue: e.target.value })}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                  >
                    {CORE_PAGES.map((p) => (
                      <option key={p} value={p}>
                        {p.charAt(0).toUpperCase() + p.slice(1)} Page
                      </option>
                    ))}
                  </select>
                ) : item.targetType === 'portal' ? (
                  <select
                    value={item.targetValue}
                    onChange={(e) => updateItem(item.id, { targetValue: e.target.value })}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                  >
                    {PORTAL_TARGETS.map((p) => (
                      <option key={p} value={p}>
                        {p.charAt(0).toUpperCase() + p.slice(1)} Portal
                      </option>
                    ))}
                  </select>
                ) : item.targetType === 'custom' ? (
                  <select
                    value={item.targetValue}
                    onChange={(e) => updateItem(item.id, { targetValue: e.target.value })}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                  >
                    {customPages.length === 0 ? (
                      <option value="">No custom pages created</option>
                    ) : (
                      customPages.map((cp) => (
                        <option key={cp.id} value={cp.slug}>
                          {cp.title} (/{cp.slug})
                        </option>
                      ))
                    )}
                  </select>
                ) : (
                  <input
                    type="url"
                    value={item.targetValue}
                    onChange={(e) => updateItem(item.id, { targetValue: e.target.value })}
                    placeholder="https://..."
                    className="px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                  />
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.essential && (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-gold-700"
                    title="Essential navigation route"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Essential
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => updateItem(item.id, { visible: !item.visible })}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded border cursor-pointer ${
                    item.visible
                      ? 'border-emerald-200 text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
                      : 'border-slate-300 text-slate-600 bg-white hover:bg-slate-50'
                  }`}
                >
                  {item.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  {item.visible ? 'Visible' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  className="p-1.5 border border-rose-200 text-rose-700 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
                  aria-label={`Remove ${item.label}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Add Menu Item */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#0F1E36]">Add Navigation Link</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <label className="block text-xs">
            <span className="font-medium text-slate-700">Display Label</span>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="e.g. Calendar"
              className="mt-1.5 w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-slate-700">Target Type</span>
            <select
              value={newTargetType}
              onChange={(e) => handleTargetTypeChange(e.target.value as NavMenuItem['targetType'])}
              className="mt-1.5 w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
            >
              <option value="page">Core Website Page</option>
              <option value="custom">Custom Page</option>
              <option value="portal">Institute Portal</option>
              <option value="external">External URL</option>
            </select>
          </label>
          <label className="block text-xs">
            <span className="font-medium text-slate-700">Destination</span>
            {newTargetType === 'page' ? (
              <select
                value={newTargetValue}
                onChange={(e) => setNewTargetValue(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
              >
                {CORE_PAGES.map((p) => (
                  <option key={p} value={p}>
                    {p.charAt(0).toUpperCase() + p.slice(1)} Page
                  </option>
                ))}
              </select>
            ) : newTargetType === 'portal' ? (
              <select
                value={newTargetValue}
                onChange={(e) => setNewTargetValue(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
              >
                {PORTAL_TARGETS.map((p) => (
                  <option key={p} value={p}>
                    {p.charAt(0).toUpperCase() + p.slice(1)} Portal
                  </option>
                ))}
              </select>
            ) : newTargetType === 'custom' ? (
              <select
                value={newTargetValue}
                onChange={(e) => setNewTargetValue(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
              >
                {customPages.length === 0 ? (
                  <option value="">Create a page under Other Pages first</option>
                ) : (
                  customPages.map((cp) => (
                    <option key={cp.id} value={cp.slug}>
                      {cp.title}
                    </option>
                  ))
                )}
              </select>
            ) : (
              <input
                type="url"
                value={newTargetValue}
                onChange={(e) => setNewTargetValue(e.target.value)}
                placeholder="https://..."
                className="mt-1.5 w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            )}
          </label>
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Link
          </button>
        </div>
        {newTargetType === 'custom' && customPages.length === 0 && (
          <p className="flex items-center gap-1.5 text-[11px] text-amber-800">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            No custom pages exist yet. Create one under Website Management → Other Pages first.
          </p>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.essential
            ? `Remove essential route "${deleteTarget.label}"?`
            : `Remove "${deleteTarget?.label ?? 'link'}"?`
        }
        description={
          deleteTarget?.essential
            ? 'This is marked as an essential institute navigation route (such as Admission or a Portal login). Removing it may make it harder for visitors to enrol or access their portal. You can add it back at any time or restore from Content History.'
            : 'This link will be removed from your draft navigation menu once confirmed. Publish changes to update the live header.'
        }
        confirmLabel={deleteTarget?.essential ? 'Remove Essential Link' : 'Remove Link'}
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            commit(items.filter((i) => i.id !== deleteTarget.id));
            showToast(`Removed "${deleteTarget.label}" from draft navigation.`);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

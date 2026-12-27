import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import { CmsPageId, MediaAsset } from '../../types/cms';
import { useCms } from '../../context/CmsContext';
import { useInstitute } from '../../context/InstituteContext';
import { ConfirmDialog } from '../common/UiPrimitives';
import { MediaPickerModal } from './MediaPickerModal';

interface EditorActionBarProps {
  pageId: CmsPageId;
  pageLabel: string;
  title: string;
  subtitle: string;
  saveSummary?: string;
  previewCustomSlug?: string | null;
  previewPublicPage?: 'home' | 'about' | 'courses' | 'admission' | 'contact' | 'faq';
  returnTab:
    | 'page-home'
    | 'page-about'
    | 'page-courses'
    | 'page-admission'
    | 'page-contact'
    | 'page-faq'
    | 'page-other'
    | 'settings'
    | 'navigation';
}

export function EditorActionBar({
  pageId,
  pageLabel,
  title,
  subtitle,
  saveSummary,
  previewCustomSlug = null,
  previewPublicPage = 'home',
  returnTab,
}: EditorActionBarProps) {
  const {
    pageMeta,
    saveDraft,
    publishPage,
    discardDraftChanges,
    enterDraftPreview,
    setActiveCustomSlug,
  } = useCms();
  const { navigateToPublicPage, showToast } = useInstitute();
  const [confirmPublish, setConfirmPublish] = useState(false);

  const meta = pageMeta[pageId];
  const dirty = meta?.hasUnpublishedChanges ?? false;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={dirty ? 'text-amber-700 font-semibold' : 'text-emerald-700 font-semibold'}>
            {dirty ? 'Unpublished Draft Changes' : 'Published'}
          </span>
          {meta?.lastSavedAt && (
            <>
              <span className="text-slate-300">·</span>
              <span className="text-slate-500 font-mono">Saved {meta.lastSavedAt}</span>
            </>
          )}
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F1E36]">{title}</h1>
        <p className="text-xs text-slate-600">{subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {dirty && (
          <button
            type="button"
            onClick={() => {
              discardDraftChanges(pageId);
              showToast(`Discarded unsaved edits for ${pageLabel}.`);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 text-slate-600 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Discard
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            saveDraft(pageId, pageLabel, saveSummary || `Saved draft updates for ${pageLabel}.`);
            showToast(`Draft saved for ${pageLabel}.`);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer whitespace-nowrap"
        >
          <Save className="w-3.5 h-3.5" />
          Save Draft
        </button>
        <button
          type="button"
          onClick={() => {
            enterDraftPreview(returnTab, previewCustomSlug);
            if (!previewCustomSlug) {
              setActiveCustomSlug(null);
              navigateToPublicPage(previewPublicPage);
            } else {
              navigateToPublicPage('home');
              setActiveCustomSlug(previewCustomSlug);
            }
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-300 text-slate-700 bg-slate-50 rounded-md hover:bg-slate-100 cursor-pointer whitespace-nowrap"
        >
          <Eye className="w-3.5 h-3.5" />
          Preview
        </button>
        <button
          type="button"
          onClick={() => setConfirmPublish(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-gold-500 text-royal-950 rounded-md hover:bg-gold-400 cursor-pointer whitespace-nowrap"
        >
          <Send className="w-3.5 h-3.5" />
          Publish Changes
        </button>
      </div>

      <ConfirmDialog
        open={confirmPublish}
        title={`Publish ${pageLabel}?`}
        description="Publishing will immediately update the live public website for all visitors. You can always restore an earlier version from Content History."
        confirmLabel="Publish Now"
        onCancel={() => setConfirmPublish(false)}
        onConfirm={() => {
          publishPage(pageId, pageLabel);
          setConfirmPublish(false);
          showToast(`${pageLabel} published live to the website.`);
        }}
      />
    </div>
  );
}

export function CmsInput({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  hint?: string;
}) {
  return (
    <label className="block text-xs">
      <span className="font-medium text-slate-700">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
      />
      {hint && <span className="mt-1 block text-[11px] text-slate-500">{hint}</span>}
    </label>
  );
}

export function CmsTextarea({
  label,
  value,
  onChange,
  rows = 3,
  placeholder,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  hint?: string;
}) {
  return (
    <label className="block text-xs">
      <span className="font-medium text-slate-700">{label}</span>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
      />
      {hint && <span className="mt-1 block text-[11px] text-slate-500">{hint}</span>}
    </label>
  );
}

export function CmsImageField({
  label,
  value,
  onChange,
  category = 'Image',
  hint,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  category?: MediaAsset['category'];
  hint?: string;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div className="space-y-2 text-xs">
      <span className="font-medium text-slate-700 block">{label}</span>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-md border border-slate-200 bg-slate-50/70">
        <div className="w-24 h-16 rounded border border-slate-200 bg-white overflow-hidden flex items-center justify-center shrink-0">
          {value ? (
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <ImageIcon className="w-5 h-5 text-slate-300" />
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="px-3 py-1.5 text-xs font-semibold bg-white border border-royal-800 text-royal-800 rounded hover:bg-royal-50 cursor-pointer"
            >
              {value ? 'Replace Image' : 'Select / Upload Image'}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="px-3 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
          {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
        </div>
      </div>

      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={onChange}
        defaultCategory={category}
      />
    </div>
  );
}

export function CmsStringListEditor({
  label,
  items,
  onChange,
  placeholder = 'Add item...',
}: {
  label: string;
  items: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState('');

  const add = () => {
    const val = draft.trim();
    if (!val) return;
    onChange([...items, val]);
    setDraft('');
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onChange(copy);
  };

  return (
    <div className="space-y-2.5 text-xs">
      <span className="font-medium text-slate-700 block">{label}</span>
      <div className="space-y-2">
        {items.map((item, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <input
              type="text"
              value={item}
              onChange={(e) => {
                const copy = [...items];
                copy[idx] = e.target.value;
                onChange(copy);
              }}
              className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
            />
            <button
              type="button"
              onClick={() => move(idx, -1)}
              disabled={idx === 0}
              className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
              aria-label="Move up"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => move(idx, 1)}
              disabled={idx === items.length - 1}
              className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
              aria-label="Move down"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              className="p-1.5 border border-rose-200 text-rose-700 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
              aria-label="Remove item"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
        />
        <button
          type="button"
          onClick={add}
          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          Add
        </button>
      </div>
    </div>
  );
}

export function SavedHintBanner({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2 p-3 rounded-md bg-royal-50 border border-royal-100 text-xs text-royal-900">
      <CheckCircle2 className="w-4 h-4 text-royal-800 shrink-0 mt-0.5" />
      <p className="leading-relaxed">{text}</p>
    </div>
  );
}

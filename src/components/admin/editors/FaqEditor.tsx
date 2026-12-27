import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import { FaqItem } from '../../../types';
import { ConfirmDialog } from '../../common/UiPrimitives';
import { CmsInput, CmsTextarea, EditorActionBar } from '../EditorControls';

const FAQ_CATEGORIES: FaqItem['category'][] = [
  'Admissions',
  'Subscriptions',
  'Classes & Formats',
  'Courses',
  'Timetables',
  "Qur'an Memorization",
];

export function FaqEditor() {
  const { draftContent, updateDraftSection } = useCms();
  const { showToast } = useInstitute();
  const faqData = draftContent.faq;
  const [deleteTarget, setDeleteTarget] = useState<FaqItem | null>(null);

  const updateMeta = (key: 'eyebrow' | 'title' | 'introduction' | 'ctaTitle' | 'ctaDescription', val: string) => {
    updateDraftSection('faq', { ...faqData, [key]: val }, 'faq');
  };

  const updateItems = (next: FaqItem[]) => {
    updateDraftSection('faq', { ...faqData, items: next }, 'faq');
  };

  const move = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= faqData.items.length) return;
    const copy = [...faqData.items];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    updateItems(copy);
  };

  const addFaq = () => {
    const created: FaqItem = {
      id: `faq-${Date.now()}`,
      category: 'Admissions',
      question: 'New frequently asked question?',
      answer: 'Write a clear, helpful answer here.',
    };
    updateItems([created, ...faqData.items]);
    showToast('New FAQ item added to draft.');
  };

  return (
    <div className="space-y-6">
      <EditorActionBar
        pageId="faq"
        pageLabel="FAQ Page"
        title="FAQ Page Management"
        subtitle="Add, edit, delete, reorder, and categorize frequently asked questions."
        previewPublicPage="faq"
        returnTab="page-faq"
      />

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Page Header &amp; Bottom Prompt</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput label="Eyebrow" value={faqData.eyebrow} onChange={(v) => updateMeta('eyebrow', v)} />
          <CmsInput label="Page Title" value={faqData.title} onChange={(v) => updateMeta('title', v)} />
          <div className="md:col-span-2">
            <CmsTextarea label="Introduction" value={faqData.introduction} onChange={(v) => updateMeta('introduction', v)} rows={2} />
          </div>
          <CmsInput label="Bottom Box Heading" value={faqData.ctaTitle} onChange={(v) => updateMeta('ctaTitle', v)} />
          <CmsInput label="Bottom Box Text" value={faqData.ctaDescription} onChange={(v) => updateMeta('ctaDescription', v)} />
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">
            Questions &amp; Answers ({faqData.items.length})
          </h2>
          <button
            type="button"
            onClick={addFaq}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Question
          </button>
        </div>

        <div className="space-y-4">
          {faqData.items.map((item, idx) => (
            <div key={item.id} className="p-4 border border-slate-200 rounded-lg space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono text-slate-400">#{idx + 1}</span>
                  <select
                    value={item.category}
                    onChange={(e) => {
                      const copy = [...faqData.items];
                      copy[idx] = { ...copy[idx], category: e.target.value as FaqItem['category'] };
                      updateItems(copy);
                    }}
                    className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded"
                  >
                    {FAQ_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => move(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                    aria-label="Move question up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(idx, 1)}
                    disabled={idx === faqData.items.length - 1}
                    className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                    aria-label="Move question down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="p-1.5 border border-rose-200 text-rose-700 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
                    aria-label="Delete question"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <CmsInput label="Question" value={item.question} onChange={(v) => {
                const copy = [...faqData.items];
                copy[idx] = { ...copy[idx], question: v };
                updateItems(copy);
              }} />
              <CmsTextarea label="Answer" value={item.answer} onChange={(v) => {
                const copy = [...faqData.items];
                copy[idx] = { ...copy[idx], answer: v };
                updateItems(copy);
              }} rows={3} />
            </div>
          ))}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete FAQ Question?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.question}" from the draft FAQ page?`
            : ''
        }
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            updateItems(faqData.items.filter((f) => f.id !== deleteTarget.id));
            showToast('FAQ item removed from draft.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

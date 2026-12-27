import { Plus, Trash2 } from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { AdmissionPageContent } from '../../../types/cms';
import {
  CmsInput,
  CmsStringListEditor,
  CmsTextarea,
  EditorActionBar,
  SavedHintBanner,
} from '../EditorControls';

export function AdmissionEditor() {
  const { draftContent, updateDraftSection } = useCms();
  const admission = draftContent.admission;

  const set = <K extends keyof AdmissionPageContent>(key: K, val: AdmissionPageContent[K]) => {
    updateDraftSection('admission', { ...admission, [key]: val }, 'admission');
  };

  return (
    <div className="space-y-6">
      <EditorActionBar
        pageId="admission"
        pageLabel="Admission Page"
        title="Admission Page Management"
        subtitle="Update admission introduction, requirements, registration instructions, procedure steps, notices, and quick FAQs."
        previewPublicPage="admission"
        returnTab="page-admission"
      />

      <SavedHintBanner text="Editing copy here safely preserves the existing 5-step independent Student Application Form, optional sponsorship field, and direct email submission flow." />

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Header &amp; Call-to-Action</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput label="Eyebrow Label" value={admission.eyebrow} onChange={(v) => set('eyebrow', v)} />
          <CmsInput label="Page Title" value={admission.title} onChange={(v) => set('title', v)} />
          <div className="md:col-span-2">
            <CmsTextarea label="Introduction" value={admission.introduction} onChange={(v) => set('introduction', v)} rows={2} />
          </div>
          <CmsInput label="Submit Button Label" value={admission.ctaLabel} onChange={(v) => set('ctaLabel', v)} />
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Requirements, Instructions &amp; Notices</h2>
        <CmsInput label="Requirements Heading" value={admission.requirementsTitle} onChange={(v) => set('requirementsTitle', v)} />
        <CmsStringListEditor label="Admission Requirements" items={admission.requirements} onChange={(v) => set('requirements', v)} placeholder="Add requirement..." />
        <CmsTextarea label="Registration Instructions" value={admission.registrationInstructions} onChange={(v) => set('registrationInstructions', v)} rows={3} />
        <CmsStringListEditor label="Important Notices" items={admission.importantNotices} onChange={(v) => set('importantNotices', v)} placeholder="Add important notice..." />
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Application Procedure Steps</h2>
          <button
            type="button"
            onClick={() =>
              set('procedureSteps', [
                ...admission.procedureSteps,
                {
                  id: `adm-s-${Date.now()}`,
                  stepLabel: `Step ${admission.procedureSteps.length + 1}`,
                  title: 'New Step',
                  description: 'Describe this step.',
                },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Step
          </button>
        </div>
        <div className="space-y-3">
          {admission.procedureSteps.map((s, idx) => (
            <div key={s.id} className="p-4 border border-slate-200 rounded-md grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
              <div className="md:col-span-2">
                <CmsInput label="Label" value={s.stepLabel} onChange={(v) => {
                  const copy = [...admission.procedureSteps];
                  copy[idx] = { ...copy[idx], stepLabel: v };
                  set('procedureSteps', copy);
                }} />
              </div>
              <div className="md:col-span-3">
                <CmsInput label="Title" value={s.title} onChange={(v) => {
                  const copy = [...admission.procedureSteps];
                  copy[idx] = { ...copy[idx], title: v };
                  set('procedureSteps', copy);
                }} />
              </div>
              <div className="md:col-span-6">
                <CmsInput label="Description" value={s.description} onChange={(v) => {
                  const copy = [...admission.procedureSteps];
                  copy[idx] = { ...copy[idx], description: v };
                  set('procedureSteps', copy);
                }} />
              </div>
              <div className="md:col-span-1 pt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => set('procedureSteps', admission.procedureSteps.filter((_, i) => i !== idx))}
                  className="p-2 text-rose-700 border border-rose-200 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Quick Admission FAQs</h2>
          <button
            type="button"
            onClick={() =>
              set('faqs', [
                ...admission.faqs,
                { id: `adm-f-${Date.now()}`, question: 'New admission question?', answer: 'Provide a clear answer.' },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add FAQ
          </button>
        </div>
        <CmsInput label="Section Title" value={admission.faqsTitle} onChange={(v) => set('faqsTitle', v)} />
        <div className="space-y-3">
          {admission.faqs.map((faq, idx) => (
            <div key={faq.id} className="p-4 border border-slate-200 rounded-md space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex-1">
                  <CmsInput label="Question" value={faq.question} onChange={(v) => {
                    const copy = [...admission.faqs];
                    copy[idx] = { ...copy[idx], question: v };
                    set('faqs', copy);
                  }} />
                </div>
                <button
                  type="button"
                  onClick={() => set('faqs', admission.faqs.filter((_, i) => i !== idx))}
                  className="mt-6 p-2 text-rose-700 border border-rose-200 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <CmsTextarea label="Answer" value={faq.answer} onChange={(v) => {
                const copy = [...admission.faqs];
                copy[idx] = { ...copy[idx], answer: v };
                set('faqs', copy);
              }} rows={2} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

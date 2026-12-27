import { Plus, Trash2 } from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { AboutPageContent } from '../../../types/cms';
import {
  CmsImageField,
  CmsInput,
  CmsStringListEditor,
  CmsTextarea,
  EditorActionBar,
} from '../EditorControls';

export function AboutEditor() {
  const { draftContent, updateDraftSection } = useCms();
  const about = draftContent.about;

  const set = <K extends keyof AboutPageContent>(key: K, val: AboutPageContent[K]) => {
    updateDraftSection('about', { ...about, [key]: val }, 'about');
  };

  return (
    <div className="space-y-6">
      <EditorActionBar
        pageId="about"
        pageLabel="About Page"
        title="About Page Management"
        subtitle="Manage background, history, mission, vision, core values, founder photo & quote, leadership, and objectives."
        previewPublicPage="about"
        returnTab="page-about"
      />

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Page Header &amp; Banner</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput label="Eyebrow Label" value={about.eyebrow} onChange={(v) => set('eyebrow', v)} />
          <CmsInput label="Page Title" value={about.title} onChange={(v) => set('title', v)} />
          <div className="md:col-span-2">
            <CmsTextarea label="Introduction" value={about.introduction} onChange={(v) => set('introduction', v)} rows={2} />
          </div>
          <div className="md:col-span-2">
            <CmsImageField label="Header Banner Image (Optional)" value={about.bannerImageUrl} onChange={(v) => set('bannerImageUrl', v)} category="Banner" />
          </div>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Background &amp; History</h2>
        <CmsInput label="Background Section Title" value={about.backgroundTitle} onChange={(v) => set('backgroundTitle', v)} />
        <CmsStringListEditor label="Background Paragraphs" items={about.backgroundParagraphs} onChange={(v) => set('backgroundParagraphs', v)} placeholder="Add paragraph..." />
        <div className="pt-4 border-t border-slate-200 space-y-4">
          <CmsInput label="History Section Title" value={about.historyTitle} onChange={(v) => set('historyTitle', v)} />
          <CmsStringListEditor label="History Paragraphs" items={about.historyParagraphs} onChange={(v) => set('historyParagraphs', v)} placeholder="Add history paragraph..." />
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Mission</h2>
          <CmsInput label="Eyebrow" value={about.missionEyebrow} onChange={(v) => set('missionEyebrow', v)} />
          <CmsInput label="Mission Title" value={about.missionTitle} onChange={(v) => set('missionTitle', v)} />
          <CmsTextarea label="Mission Statement" value={about.missionBody} onChange={(v) => set('missionBody', v)} rows={4} />
        </div>
        <div className="space-y-3">
          <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Vision</h2>
          <CmsInput label="Eyebrow" value={about.visionEyebrow} onChange={(v) => set('visionEyebrow', v)} />
          <CmsInput label="Vision Title" value={about.visionTitle} onChange={(v) => set('visionTitle', v)} />
          <CmsTextarea label="Vision Statement" value={about.visionBody} onChange={(v) => set('visionBody', v)} rows={4} />
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Core Values</h2>
          <button
            type="button"
            onClick={() =>
              set('coreValues', [
                ...about.coreValues,
                { id: `val-${Date.now()}`, title: 'New Value', description: 'Short explanation.' },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Value
          </button>
        </div>
        <CmsInput label="Core Values Heading" value={about.coreValuesTitle} onChange={(v) => set('coreValuesTitle', v)} />
        <div className="space-y-3">
          {about.coreValues.map((val, idx) => (
            <div key={val.id} className="p-4 border border-slate-200 rounded-md grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
              <div className="md:col-span-4">
                <CmsInput label="Value Title" value={val.title} onChange={(v) => {
                  const copy = [...about.coreValues];
                  copy[idx] = { ...copy[idx], title: v };
                  set('coreValues', copy);
                }} />
              </div>
              <div className="md:col-span-7">
                <CmsInput label="Description" value={val.description} onChange={(v) => {
                  const copy = [...about.coreValues];
                  copy[idx] = { ...copy[idx], description: v };
                  set('coreValues', copy);
                }} />
              </div>
              <div className="md:col-span-1 pt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => set('coreValues', about.coreValues.filter((_, i) => i !== idx))}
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
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Founder Profile &amp; Leadership</h2>
        <p className="text-xs text-slate-500">Founder name and title are managed under Global Website Settings so they stay consistent across the website.</p>
        <CmsImageField label="Founder Photograph (Optional)" value={about.founderPhotoUrl} onChange={(v) => set('founderPhotoUrl', v)} category="Image" />
        <CmsTextarea label="Founder Quote" value={about.founderQuote} onChange={(v) => set('founderQuote', v)} rows={3} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
          <CmsInput label="Leadership Section Heading" value={about.leadershipSectionTitle} onChange={(v) => set('leadershipSectionTitle', v)} />
          <CmsInput label="Leadership Button Text" value={about.leadershipCtaLabel} onChange={(v) => set('leadershipCtaLabel', v)} />
          <div className="md:col-span-2">
            <CmsTextarea label="Leadership & Faculty Description" value={about.leadershipDescription} onChange={(v) => set('leadershipDescription', v)} rows={3} />
          </div>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Teaching Philosophy &amp; Objectives</h2>
        <CmsInput label="Philosophy Heading" value={about.philosophyTitle} onChange={(v) => set('philosophyTitle', v)} />
        <CmsTextarea label="Philosophy Body" value={about.philosophyBody} onChange={(v) => set('philosophyBody', v)} rows={3} />
        <CmsStringListEditor label="Institutional Objectives" items={about.objectives} onChange={(v) => set('objectives', v)} placeholder="Add objective..." />
        <CmsInput label="Bottom Call-to-Action Label" value={about.bottomCtaLabel} onChange={(v) => set('bottomCtaLabel', v)} />
      </section>
    </div>
  );
}

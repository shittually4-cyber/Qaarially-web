import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { HomePageContent } from '../../../types/cms';
import {
  CmsImageField,
  CmsInput,
  CmsStringListEditor,
  CmsTextarea,
  EditorActionBar,
} from '../EditorControls';

export function HomeEditor() {
  const { draftContent, updateDraftSection } = useCms();
  const home = draftContent.home;
  const courses = draftContent.courses.items;

  const set = <K extends keyof HomePageContent>(key: K, val: HomePageContent[K]) => {
    updateDraftSection('home', { ...home, [key]: val }, 'home');
  };

  const moveSection = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= home.sections.length) return;
    const copy = [...home.sections];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    set('sections', copy);
  };

  const toggleSection = (idx: number) => {
    const copy = [...home.sections];
    copy[idx] = { ...copy[idx], visible: !copy[idx].visible };
    set('sections', copy);
  };

  const toggleFeaturedCourse = (courseId: string) => {
    const exists = home.featuredCourseIds.includes(courseId);
    set(
      'featuredCourseIds',
      exists
        ? home.featuredCourseIds.filter((id) => id !== courseId)
        : [...home.featuredCourseIds, courseId]
    );
  };

  return (
    <div className="space-y-6">
      <EditorActionBar
        pageId="home"
        pageLabel="Home Page"
        title="Home Page Management"
        subtitle="Edit headlines, hero images, call-to-action links, featured courses, sections order, and visibility."
        previewPublicPage="home"
        returnTab="page-home"
      />

      {/* Section Order & Visibility */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Section Order &amp; Visibility</h2>
          <p className="text-xs text-slate-500">Show, hide, or rearrange homepage sections in the order visitors see them.</p>
        </div>
        <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
          {home.sections.map((sec, idx) => (
            <div key={sec.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <span className="font-mono text-slate-400 w-5">{idx + 1}.</span>
                <span className={`font-medium ${sec.visible ? 'text-[#0F1E36]' : 'text-slate-400 line-through'}`}>
                  {sec.label}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleSection(idx)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-200 rounded text-[11px] font-medium hover:bg-slate-50 cursor-pointer"
                >
                  {sec.visible ? <Eye className="w-3.5 h-3.5 text-emerald-700" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                  {sec.visible ? 'Visible' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => moveSection(idx, -1)}
                  disabled={idx === 0}
                  className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                  aria-label="Move section up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveSection(idx, 1)}
                  disabled={idx === home.sections.length - 1}
                  className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                  aria-label="Move section down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Hero Section */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Hero Banner &amp; Calls to Action</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput label="Top Eyebrow Text" value={home.heroEyebrow} onChange={(v) => set('heroEyebrow', v)} />
          <CmsInput label="Main Headline" value={home.headline} onChange={(v) => set('headline', v)} />
          <div className="md:col-span-2">
            <CmsTextarea label="Introductory Description" value={home.introDescription} onChange={(v) => set('introDescription', v)} rows={3} />
          </div>
          <CmsImageField label="Hero Side Image (Optional)" value={home.heroImageUrl} onChange={(v) => set('heroImageUrl', v)} category="Image" />
          <CmsImageField label="Hero Background Image (Optional)" value={home.heroBackgroundUrl} onChange={(v) => set('heroBackgroundUrl', v)} category="Banner" />
          <CmsInput label="Primary Button Text" value={home.primaryCtaLabel} onChange={(v) => set('primaryCtaLabel', v)} />
          <CmsInput label="Primary Button Target (e.g., admission, courses, https://...)" value={home.primaryCtaTarget} onChange={(v) => set('primaryCtaTarget', v)} />
          <CmsInput label="Secondary Button Text" value={home.secondaryCtaLabel} onChange={(v) => set('secondaryCtaLabel', v)} />
          <CmsInput label="Secondary Button Target" value={home.secondaryCtaTarget} onChange={(v) => set('secondaryCtaTarget', v)} />
        </div>
      </section>

      {/* Achievement Highlights Strip */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Achievement Highlights Strip</h2>
          <button
            type="button"
            onClick={() =>
              set('highlights', [
                ...home.highlights,
                { id: `hl-${Date.now()}`, kicker: 'Highlight', value: 'New Metric', description: 'Short factual description.' },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Highlight
          </button>
        </div>
        <div className="space-y-4">
          {home.highlights.map((hl, idx) => (
            <div key={hl.id} className="p-4 border border-slate-200 rounded-md grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
              <div className="md:col-span-3">
                <CmsInput label="Label" value={hl.kicker} onChange={(v) => {
                  const copy = [...home.highlights];
                  copy[idx] = { ...copy[idx], kicker: v };
                  set('highlights', copy);
                }} />
              </div>
              <div className="md:col-span-3">
                <CmsInput label="Headline Value" value={hl.value} onChange={(v) => {
                  const copy = [...home.highlights];
                  copy[idx] = { ...copy[idx], value: v };
                  set('highlights', copy);
                }} />
              </div>
              <div className="md:col-span-5">
                <CmsInput label="Description" value={hl.description} onChange={(v) => {
                  const copy = [...home.highlights];
                  copy[idx] = { ...copy[idx], description: v };
                  set('highlights', copy);
                }} />
              </div>
              <div className="md:col-span-1 pt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => set('highlights', home.highlights.filter((_, i) => i !== idx))}
                  className="p-2 text-rose-700 border border-rose-200 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
                  aria-label="Remove highlight"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* About Excerpt */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">About Overview Section</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput label="Eyebrow Label" value={home.aboutEyebrow} onChange={(v) => set('aboutEyebrow', v)} />
          <CmsInput label="Section Heading" value={home.aboutHeading} onChange={(v) => set('aboutHeading', v)} />
        </div>
        <CmsStringListEditor label="Overview Paragraphs" items={home.aboutBody} onChange={(v) => set('aboutBody', v)} placeholder="Add paragraph..." />
        <CmsInput label="Link Text" value={home.aboutCtaLabel} onChange={(v) => set('aboutCtaLabel', v)} />
      </section>

      {/* Featured Courses */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Featured Courses Section</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <CmsInput label="Eyebrow Label" value={home.coursesEyebrow} onChange={(v) => set('coursesEyebrow', v)} />
          <CmsInput label="Heading" value={home.coursesHeading} onChange={(v) => set('coursesHeading', v)} />
          <CmsInput label="View All Link Label" value={home.coursesViewAllLabel} onChange={(v) => set('coursesViewAllLabel', v)} />
        </div>
        <div className="text-xs space-y-2">
          <span className="font-medium text-slate-700 block">Select Courses Shown on Homepage</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {courses.map((c) => {
              const checked = home.featuredCourseIds.includes(c.id);
              return (
                <label
                  key={c.id}
                  className={`flex items-center gap-2 p-2.5 border rounded-md cursor-pointer ${
                    checked ? 'bg-royal-50 border-royal-800 text-royal-900' : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <input type="checkbox" checked={checked} onChange={() => toggleFeaturedCourse(c.id)} />
                  <span className="truncate font-medium">{c.title}</span>
                </label>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why Choose Us & Learning Process */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Why Choose Us</h2>
          <button
            type="button"
            onClick={() =>
              set('reasons', [
                ...home.reasons,
                { id: `rsn-${Date.now()}`, title: 'New Advantage', detail: 'Describe this strength.' },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Item
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput label="Heading" value={home.reasonsHeading} onChange={(v) => set('reasonsHeading', v)} />
          <CmsInput label="Intro Text" value={home.reasonsIntro} onChange={(v) => set('reasonsIntro', v)} />
        </div>
        <div className="space-y-3">
          {home.reasons.map((item, idx) => (
            <div key={item.id} className="p-4 border border-slate-200 rounded-md grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
              <div className="md:col-span-4">
                <CmsInput label="Title" value={item.title} onChange={(v) => {
                  const copy = [...home.reasons];
                  copy[idx] = { ...copy[idx], title: v };
                  set('reasons', copy);
                }} />
              </div>
              <div className="md:col-span-7">
                <CmsInput label="Description" value={item.detail} onChange={(v) => {
                  const copy = [...home.reasons];
                  copy[idx] = { ...copy[idx], detail: v };
                  set('reasons', copy);
                }} />
              </div>
              <div className="md:col-span-1 pt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => set('reasons', home.reasons.filter((_, i) => i !== idx))}
                  className="p-2 text-rose-700 border border-rose-200 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Learning Process */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Learning Process Steps</h2>
          <button
            type="button"
            onClick={() =>
              set('processSteps', [
                ...home.processSteps,
                {
                  id: `prc-${Date.now()}`,
                  num: String(home.processSteps.length + 1).padStart(2, '0'),
                  title: 'New Step',
                  description: 'Describe what happens during this step.',
                },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Step
          </button>
        </div>
        <CmsInput label="Section Heading" value={home.processHeading} onChange={(v) => set('processHeading', v)} />
        <div className="space-y-3">
          {home.processSteps.map((st, idx) => (
            <div key={st.id} className="p-4 border border-slate-200 rounded-md grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
              <div className="md:col-span-2">
                <CmsInput label="Number" value={st.num} onChange={(v) => {
                  const copy = [...home.processSteps];
                  copy[idx] = { ...copy[idx], num: v };
                  set('processSteps', copy);
                }} />
              </div>
              <div className="md:col-span-3">
                <CmsInput label="Title" value={st.title} onChange={(v) => {
                  const copy = [...home.processSteps];
                  copy[idx] = { ...copy[idx], title: v };
                  set('processSteps', copy);
                }} />
              </div>
              <div className="md:col-span-6">
                <CmsInput label="Description" value={st.description} onChange={(v) => {
                  const copy = [...home.processSteps];
                  copy[idx] = { ...copy[idx], description: v };
                  set('processSteps', copy);
                }} />
              </div>
              <div className="md:col-span-1 pt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => set('processSteps', home.processSteps.filter((_, i) => i !== idx))}
                  className="p-2 text-rose-700 border border-rose-200 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Commitments / Testimonials */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Commitments / Testimonials</h2>
          <button
            type="button"
            onClick={() =>
              set('testimonials', [
                ...home.testimonials,
                { id: `tst-${Date.now()}`, title: 'Title', detail: 'Verified statement or commitment.', attribution: 'Attribution' },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Card
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput label="Section Heading" value={home.testimonialsHeading} onChange={(v) => set('testimonialsHeading', v)} />
          <CmsInput label="Sub-note" value={home.testimonialsNote} onChange={(v) => set('testimonialsNote', v)} />
        </div>
        <div className="space-y-3">
          {home.testimonials.map((t, idx) => (
            <div key={t.id} className="p-4 border border-slate-200 rounded-md space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1">
                  <CmsInput label="Heading / Name" value={t.title} onChange={(v) => {
                    const copy = [...home.testimonials];
                    copy[idx] = { ...copy[idx], title: v };
                    set('testimonials', copy);
                  }} />
                  <CmsInput label="Attribution / Tagline" value={t.attribution} onChange={(v) => {
                    const copy = [...home.testimonials];
                    copy[idx] = { ...copy[idx], attribution: v };
                    set('testimonials', copy);
                  }} />
                </div>
                <button
                  type="button"
                  onClick={() => set('testimonials', home.testimonials.filter((_, i) => i !== idx))}
                  className="mt-6 p-2 text-rose-700 border border-rose-200 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <CmsTextarea label="Statement" value={t.detail} onChange={(v) => {
                const copy = [...home.testimonials];
                copy[idx] = { ...copy[idx], detail: v };
                set('testimonials', copy);
              }} rows={2} />
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Bottom Enrolment Call-to-Action</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput label="Eyebrow" value={home.ctaEyebrow} onChange={(v) => set('ctaEyebrow', v)} />
          <CmsInput label="Heading" value={home.ctaHeading} onChange={(v) => set('ctaHeading', v)} />
          <div className="md:col-span-2">
            <CmsTextarea label="Description" value={home.ctaDescription} onChange={(v) => set('ctaDescription', v)} rows={2} />
          </div>
          <CmsInput label="Primary Button Text" value={home.ctaPrimaryLabel} onChange={(v) => set('ctaPrimaryLabel', v)} />
          <CmsInput label="WhatsApp Button Text" value={home.ctaSecondaryLabel} onChange={(v) => set('ctaSecondaryLabel', v)} />
        </div>
      </section>
    </div>
  );
}

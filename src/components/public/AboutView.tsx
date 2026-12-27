import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useInstitute } from '../../context/InstituteContext';
import { useCms } from '../../context/CmsContext';

export function AboutView() {
  const { navigateToPublicPage, navigateToSection } = useInstitute();
  const { activeContent } = useCms();

  const about = activeContent.about;
  const global = activeContent.global;

  return (
    <div>
      {/* Header banner */}
      <section className="relative bg-royal-900 text-white islamic-lattice overflow-hidden">
        {about.bannerImageUrl && (
          <>
            <img
              src={about.bannerImageUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-20"
            />
            <div className="absolute inset-0 bg-royal-950/60" />
          </>
        )}
        <div className="relative max-w-7xl mx-auto px-6 py-16 lg:py-20">
          <p className="text-xs font-medium text-gold-400">{about.eyebrow}</p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-semibold leading-tight max-w-3xl">
            {about.title}
          </h1>
          <p className="mt-4 text-base text-slate-200 max-w-2xl leading-relaxed">
            {about.introduction}
          </p>
        </div>
      </section>

      {/* Institutional Background & History */}
      <section className="max-w-7xl mx-auto px-6 py-16 lg:py-20 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-4">
            <h2 className="font-serif text-3xl font-semibold text-[#0F1E36]">
              {about.backgroundTitle}
            </h2>
          </div>
          <div className="lg:col-span-8 space-y-4 text-sm sm:text-base text-slate-600 leading-relaxed max-w-prose">
            {about.backgroundParagraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </div>

        {about.historyParagraphs.length > 0 && (
          <div className="pt-10 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-4">
              <h2 className="font-serif text-3xl font-semibold text-[#0F1E36]">
                {about.historyTitle}
              </h2>
            </div>
            <div className="lg:col-span-8 space-y-4 text-sm sm:text-base text-slate-600 leading-relaxed max-w-prose">
              {about.historyParagraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Mission & Vision */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-2 gap-12 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          <div className="md:pr-8 space-y-3">
            <p className="text-xs font-medium text-gold-700">{about.missionEyebrow}</p>
            <h2 className="font-serif text-3xl font-semibold text-[#0F1E36]">
              {about.missionTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {about.missionBody}
            </p>
          </div>
          <div className="pt-8 md:pt-0 md:pl-8 space-y-3">
            <p className="text-xs font-medium text-gold-700">{about.visionEyebrow}</p>
            <h2 className="font-serif text-3xl font-semibold text-[#0F1E36]">
              {about.visionTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {about.visionBody}
            </p>
          </div>
        </div>
      </section>

      {/* Core Values */}
      {about.coreValues.length > 0 && (
        <section className="max-w-7xl mx-auto px-6 pt-16">
          <h2 className="font-serif text-3xl font-semibold text-[#0F1E36] mb-8">
            {about.coreValuesTitle}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {about.coreValues.map((val) => (
              <div key={val.id} className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
                <h3 className="font-serif text-xl font-semibold text-royal-900">{val.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{val.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Founder & Leadership */}
      <section className="max-w-7xl mx-auto px-6 py-16 lg:py-20 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 bg-royal-50/70 border border-royal-100 rounded-xl p-8 space-y-4">
            {about.founderPhotoUrl && (
              <img
                src={about.founderPhotoUrl}
                alt={global.founder}
                referrerPolicy="no-referrer"
                className="w-24 h-24 rounded-full object-cover border-2 border-gold-400"
              />
            )}
            <div>
              <p className="text-xs font-medium text-gold-700">{global.founderTitle}</p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-royal-900">
                {global.founder}
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Founder &amp; Director · Established {global.established}
              </p>
            </div>
            {about.founderQuote && (
              <p className="text-slate-700 leading-relaxed italic font-serif text-lg">
                &ldquo;{about.founderQuote}&rdquo;
              </p>
            )}
          </div>
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-medium text-gold-700">{about.leadershipSectionEyebrow}</p>
            <h3 className="font-serif text-2xl font-semibold text-[#0F1E36]">
              {about.leadershipSectionTitle}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {about.leadershipDescription}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigateToSection('tutor')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 transition-colors cursor-pointer"
              >
                {about.leadershipCtaLabel}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Teaching Philosophy & Objectives */}
        <div className="pt-12 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-medium text-gold-700">{about.philosophyEyebrow}</p>
            <h2 className="font-serif text-3xl font-semibold text-[#0F1E36]">
              {about.philosophyTitle}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">{about.philosophyBody}</p>
          </div>
          <div className="lg:col-span-7 space-y-3">
            <p className="text-xs font-medium text-gold-700">{about.objectivesEyebrow}</p>
            <ul className="space-y-3">
              {about.objectives.map((obj, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-gold-600 shrink-0 mt-1" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
            <div className="pt-6">
              <button
                type="button"
                onClick={() => navigateToPublicPage('admission')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 transition-colors cursor-pointer"
              >
                {about.bottomCtaLabel}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

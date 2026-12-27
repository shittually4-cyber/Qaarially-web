import { ArrowRight, BookOpen, CheckCircle2, Mail, MessageCircle, Phone } from 'lucide-react';
import { useInstitute } from '../../context/InstituteContext';
import { useCms } from '../../context/CmsContext';
import { PortalRole, PublicPage } from '../../types';
import { HomeSectionId } from '../../types/cms';

interface HomeViewProps {
  onOpenPortalSelector: () => void;
  onEnterPortal: (role: PortalRole) => void;
}

export function HomeView({ onOpenPortalSelector, onEnterPortal }: HomeViewProps) {
  const { navigateToPublicPage } = useInstitute();
  const { activeContent, setActiveCustomSlug } = useCms();

  const home = activeContent.home;
  const global = activeContent.global;
  const sortedCourses = [...activeContent.courses.items].sort(
    (a, b) => a.displayOrder - b.displayOrder
  );
  const featuredCourses =
    home.featuredCourseIds.length > 0
      ? sortedCourses.filter((c) => home.featuredCourseIds.includes(c.id))
      : sortedCourses;

  const navigateTarget = (target: string) => {
    const clean = (target || 'admission').trim();
    if (['home', 'about', 'courses', 'admission', 'contact', 'faq'].includes(clean)) {
      setActiveCustomSlug(null);
      navigateToPublicPage(clean as PublicPage);
    } else if (clean.startsWith('http://') || clean.startsWith('https://')) {
      window.open(clean, '_blank', 'noopener,noreferrer');
    } else {
      setActiveCustomSlug(clean);
    }
  };

  const renderSection = (id: HomeSectionId) => {
    switch (id) {
      case 'hero':
        return (
          <section
            key="hero"
            className="relative bg-royal-900 text-white islamic-lattice overflow-hidden"
          >
            {home.heroBackgroundUrl && (
              <>
                <img
                  src={home.heroBackgroundUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-25"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-royal-950/90 via-royal-900/80 to-royal-900/70" />
              </>
            )}
            <div className="relative max-w-7xl mx-auto px-6 py-20 lg:py-28">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                <div className="lg:col-span-7 space-y-6">
                  {home.heroEyebrow && (
                    <p className="text-xs font-medium tracking-wider text-gold-400">
                      {home.heroEyebrow}
                    </p>
                  )}
                  <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.08] tracking-tight text-white">
                    {home.headline}
                  </h1>
                  <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl">
                    {home.introDescription}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <button
                      type="button"
                      onClick={() => navigateTarget(home.primaryCtaTarget)}
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-gold-500 text-royal-950 rounded-md hover:bg-gold-400 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {home.primaryCtaLabel}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    {home.secondaryCtaLabel && (
                      <button
                        type="button"
                        onClick={() => navigateTarget(home.secondaryCtaTarget)}
                        className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white border border-white/30 rounded-md hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {home.secondaryCtaLabel}
                      </button>
                    )}
                  </div>
                  <p className="pt-2 text-xs text-slate-300">
                    Already enrolled?{' '}
                    <button
                      type="button"
                      onClick={onOpenPortalSelector}
                      className="text-gold-400 hover:underline font-medium cursor-pointer"
                    >
                      Open Student, Parent, or Tutor Portal
                    </button>
                  </p>
                </div>

                {/* Hero optional photo OR institutional portal card */}
                <div className="lg:col-span-5 space-y-5">
                  {home.heroImageUrl && (
                    <div className="overflow-hidden rounded-xl border border-gold-200/30 shadow-xl">
                      <img
                        src={home.heroImageUrl}
                        alt={home.headline}
                        referrerPolicy="no-referrer"
                        className="w-full h-56 object-cover"
                      />
                    </div>
                  )}
                  <div className="bg-white/97 text-[#0F1E36] rounded-xl p-7 shadow-xl border border-gold-200/50 space-y-5">
                    <div className="pb-4 border-b border-slate-200">
                      <p className="text-xs font-medium text-gold-700">{home.portalCardEyebrow}</p>
                      <h2 className="mt-1 font-serif text-2xl font-semibold text-royal-900">
                        {home.portalCardTitle}
                      </h2>
                      <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                        {home.portalCardSubtitle}
                      </p>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {(
                        [
                          {
                            role: 'student' as PortalRole,
                            title: 'Student Portal',
                            desc: "Sign in to view timetable, Hifz tracker, Muraja'ah log & reports.",
                          },
                          {
                            role: 'parent' as PortalRole,
                            title: 'Parent / Guardian Portal',
                            desc: 'Sign in to monitor linked students, attendance & tutor comments.',
                          },
                          {
                            role: 'tutor' as PortalRole,
                            title: 'Apply to Become a Tutor',
                            desc: 'Submit your teaching application and credentials directly via email.',
                          },
                        ]
                      ).map((item) => (
                        <button
                          key={item.role}
                          type="button"
                          onClick={() => onEnterPortal(item.role)}
                          className="w-full py-3.5 flex items-center justify-between gap-4 text-left group cursor-pointer"
                        >
                          <div>
                            <p className="text-sm font-semibold text-royal-900 group-hover:text-royal-700">
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-600 mt-0.5">{item.desc}</p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-gold-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        );

      case 'highlights':
        if (home.highlights.length === 0) return null;
        return (
          <section key="highlights" className="bg-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {home.highlights.map((hl, idx) => (
                <div
                  key={hl.id}
                  className={idx === 0 ? 'md:pr-6' : idx === home.highlights.length - 1 ? 'pt-6 md:pt-0 md:pl-6' : 'pt-6 md:pt-0 md:px-6'}
                >
                  <p className="text-xs font-medium text-gold-700">{hl.kicker}</p>
                  <p className="mt-1.5 font-serif text-3xl font-semibold text-royal-900 tabular-nums">
                    {hl.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{hl.description}</p>
                </div>
              ))}
            </div>
          </section>
        );

      case 'about':
        return (
          <section key="about" className="max-w-7xl mx-auto px-6 py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium text-gold-700">{home.aboutEyebrow}</p>
                <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#0F1E36] leading-tight">
                  {home.aboutHeading}
                </h2>
              </div>
              <div className="lg:col-span-7 space-y-4 text-sm sm:text-base text-slate-600 leading-relaxed">
                {home.aboutBody.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => navigateToPublicPage('about')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal-800 hover:text-royal-950 hover:underline cursor-pointer"
                  >
                    {home.aboutCtaLabel}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        );

      case 'courses':
        return (
          <section key="courses" className="bg-white border-y border-slate-200">
            <div className="max-w-7xl mx-auto px-6 py-20">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-10 border-b border-slate-200">
                <div>
                  <p className="text-xs font-medium text-gold-700">{home.coursesEyebrow}</p>
                  <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#0F1E36]">
                    {home.coursesHeading}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToPublicPage('courses')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal-800 hover:underline cursor-pointer whitespace-nowrap"
                >
                  {home.coursesViewAllLabel} ({sortedCourses.length})
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-8">
                {featuredCourses.map((course, idx) => (
                  <div key={course.id} className="pb-6 border-b border-slate-200 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-mono text-royal-800 font-medium">
                          {String(idx + 1).padStart(2, '0')}. {course.code}
                        </span>
                        <span>{course.category}</span>
                      </div>
                      <h3 className="mt-2.5 font-serif text-2xl font-semibold text-[#0F1E36]">
                        {course.title}
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 leading-relaxed">{course.summary}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-3 text-xs">
                      <span className="text-slate-500">{course.duration}</span>
                      <button
                        type="button"
                        onClick={() => navigateToPublicPage('admission', course.id)}
                        className="font-semibold text-royal-800 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        {course.enrolCtaLabel || 'Enrol Now'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'reasons':
        return (
          <section key="reasons" className="max-w-7xl mx-auto px-6 py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
              <div className="lg:col-span-4">
                <p className="text-xs font-medium text-gold-700">{home.reasonsEyebrow}</p>
                <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#0F1E36] leading-tight">
                  {home.reasonsHeading}
                </h2>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">{home.reasonsIntro}</p>
              </div>
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-8">
                {home.reasons.map((r) => (
                  <div key={r.id} className="space-y-2">
                    <div className="flex items-center gap-2 text-royal-800">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-gold-600" />
                      <h3 className="text-sm font-semibold text-[#0F1E36]">{r.title}</h3>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed pl-6">{r.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'process':
        return (
          <section key="process" className="max-w-7xl mx-auto px-6 pb-20">
            <div className="pt-14 border-t border-slate-200">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-gold-700">{home.processEyebrow}</p>
                <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#0F1E36]">
                  {home.processHeading}
                </h2>
              </div>
              <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                {home.processSteps.map((step) => (
                  <div key={step.id} className="pt-4 border-t border-royal-800/30">
                    <span className="font-mono text-xs font-medium text-gold-700">{step.num}.</span>
                    <h3 className="mt-2 text-base font-semibold text-[#0F1E36]">{step.title}</h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{step.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'testimonials':
        return (
          <section key="testimonials" className="bg-royal-50/60 border-y border-slate-200">
            <div className="max-w-7xl mx-auto px-6 py-20">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-gold-700">{home.testimonialsEyebrow}</p>
                <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#0F1E36]">
                  {home.testimonialsHeading}
                </h2>
                {home.testimonialsNote && (
                  <p className="mt-2 text-xs text-slate-500">{home.testimonialsNote}</p>
                )}
              </div>
              <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
                {home.testimonials.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between"
                  >
                    <div>
                      <h3 className="font-serif text-2xl font-semibold text-[#0F1E36]">
                        {item.title}
                      </h3>
                      <p className="mt-3 text-sm text-slate-600 leading-relaxed">{item.detail}</p>
                    </div>
                    <p className="mt-6 pt-4 border-t border-slate-100 text-xs text-royal-800 font-medium">
                      {item.attribution}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'cta':
        return (
          <section key="cta" className="bg-royal-900 text-white islamic-lattice">
            <div className="max-w-7xl mx-auto px-6 py-16 flex flex-col lg:flex-row lg:items-center justify-between gap-10">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs text-gold-400 font-medium">
                  <BookOpen className="w-4 h-4" />
                  {home.ctaEyebrow}
                </div>
                <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold leading-tight">
                  {home.ctaHeading}
                </h2>
                <p className="mt-3 text-sm text-slate-200 leading-relaxed">
                  {home.ctaDescription}
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => navigateToPublicPage('admission')}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-gold-500 text-royal-950 rounded-md hover:bg-gold-400 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {home.ctaPrimaryLabel}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  {global.whatsappPrimary && (
                    <a
                      href={`https://wa.me/${global.whatsappPrimary}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white border border-white/30 rounded-md hover:bg-white/10 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4" />
                      {home.ctaSecondaryLabel}
                    </a>
                  )}
                </div>
              </div>

              <div className="space-y-3 text-sm text-slate-200 shrink-0 lg:border-l lg:border-white/15 lg:pl-10">
                <p className="text-xs font-medium text-gold-400">Official Contact Details</p>
                <a href={`mailto:${global.email}`} className="flex items-center gap-2.5 hover:text-white">
                  <Mail className="w-4 h-4 text-gold-400 shrink-0" />
                  <span>{global.email}</span>
                </a>
                {global.phones.map((phone) => (
                  <a key={phone} href={`tel:${phone}`} className="flex items-center gap-2.5 hover:text-white font-mono text-xs">
                    <Phone className="w-4 h-4 text-gold-400 shrink-0" />
                    <span>{phone}</span>
                  </a>
                ))}
                <p className="text-xs text-slate-300 pt-1">{global.officeHours}</p>
              </div>
            </div>
          </section>
        );
    }
  };

  return <div>{home.sections.filter((s) => s.visible).map((s) => renderSection(s.id))}</div>;
}

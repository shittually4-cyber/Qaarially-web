import { CustomPageContent } from '../../types/cms';

export function CustomPageView({ page }: { page: CustomPageContent }) {
  return (
    <div>
      <section className="bg-royal-900 text-white islamic-lattice">
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-20">
          {page.eyebrow && <p className="text-xs font-medium text-gold-400">{page.eyebrow}</p>}
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-semibold leading-tight max-w-3xl">
            {page.title}
          </h1>
          {page.introduction && (
            <p className="mt-4 text-base text-slate-200 max-w-2xl leading-relaxed">
              {page.introduction}
            </p>
          )}
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-6 py-16 space-y-12">
        {page.sections.length === 0 ? (
          <div className="bg-white border border-slate-200 border-dashed rounded-lg p-12 text-center text-sm text-slate-500">
            No content sections have been added to this page yet.
          </div>
        ) : (
          page.sections.map((sec) => (
            <article key={sec.id} className="space-y-4 pb-10 border-b border-slate-200 last:border-b-0">
              <h2 className="font-serif text-3xl font-semibold text-[#0F1E36]">{sec.heading}</h2>
              {sec.imageUrl && (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <img
                    src={sec.imageUrl}
                    alt={sec.heading}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[420px] object-cover"
                  />
                </div>
              )}
              <div className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line max-w-prose">
                {sec.body}
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}

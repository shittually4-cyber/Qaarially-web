import { useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { FaqItem } from '../../types';
import { useInstitute } from '../../context/InstituteContext';
import { useCms } from '../../context/CmsContext';

const FAQ_CATEGORIES: Array<'All' | FaqItem['category']> = [
  'All',
  'Admissions',
  'Subscriptions',
  'Classes & Formats',
  'Courses',
  'Timetables',
  "Qur'an Memorization",
];

export function FaqView() {
  const { navigateToPublicPage } = useInstitute();
  const { activeContent } = useCms();
  const faqData = activeContent.faq;

  const [category, setCategory] = useState<'All' | FaqItem['category']>('All');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(faqData.items[0]?.id ?? null);

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faqData.items
      .filter((f) => (category === 'All' ? true : f.category === category))
      .filter((f) =>
        q ? f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q) : true
      );
  }, [faqData.items, category, search]);

  return (
    <div>
      <section className="bg-royal-900 text-white islamic-lattice">
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-20">
          <p className="text-xs font-medium text-gold-400">{faqData.eyebrow}</p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-semibold">
            {faqData.title}
          </h1>
          <p className="mt-3 text-base text-slate-200 max-w-2xl leading-relaxed">
            {faqData.introduction}
          </p>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-6 py-14 space-y-8">
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions..."
              aria-label="Search FAQs"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FAQ_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  category === cat
                    ? 'bg-royal-800 text-white font-medium'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-royal-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {items.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No questions match your search. Try another term or contact us directly.
            </div>
          ) : (
            items.map((item) => {
              const isOpen = openId === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    aria-expanded={isOpen}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors cursor-pointer"
                  >
                    <div>
                      <p className="text-xs font-medium text-gold-700">{item.category}</p>
                      <h2 className="mt-1 text-sm sm:text-base font-semibold text-[#0F1E36]">
                        {item.question}
                      </h2>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed max-w-prose whitespace-pre-line">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="bg-royal-50 border border-royal-100 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-royal-900">{faqData.ctaTitle}</h3>
            <p className="text-xs text-slate-600 mt-0.5">{faqData.ctaDescription}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigateToPublicPage('contact')}
              className="px-4 py-2 text-xs font-medium border border-royal-800 text-royal-800 rounded-md hover:bg-white cursor-pointer whitespace-nowrap"
            >
              Contact Us
            </button>
            <button
              type="button"
              onClick={() => navigateToPublicPage('admission')}
              className="px-4 py-2 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 cursor-pointer whitespace-nowrap"
            >
              Apply Now
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Clock, Search, X } from 'lucide-react';
import { CmsCourse } from '../../types/cms';
import { useInstitute } from '../../context/InstituteContext';
import { useCms } from '../../context/CmsContext';

const CATEGORIES = ['All', "Qur'an", 'Foundational Sciences', 'Language', 'Islamic Studies'] as const;

export function CoursesView() {
  const { navigateToPublicPage } = useInstitute();
  const { activeContent } = useCms();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [selectedCourse, setSelectedCourse] = useState<CmsCourse | null>(null);

  const coursesData = activeContent.courses;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...coursesData.items]
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .filter((c) => (category === 'All' ? true : c.category === category))
      .filter((c) =>
        q
          ? c.title.toLowerCase().includes(q) ||
            c.summary.toLowerCase().includes(q) ||
            c.code.toLowerCase().includes(q)
          : true
      );
  }, [coursesData.items, search, category]);

  return (
    <div>
      <section className="bg-royal-900 text-white islamic-lattice">
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-20">
          <p className="text-xs font-medium text-gold-400">{coursesData.eyebrow}</p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-semibold">
            {coursesData.title}
          </h1>
          <p className="mt-3 text-base text-slate-200 max-w-2xl leading-relaxed">
            {coursesData.introduction}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-12 space-y-8">
        {/* Search & Filter bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-2 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  category === cat
                    ? 'bg-royal-800 text-white font-medium'
                    : 'text-slate-600 bg-white border border-slate-200 hover:border-royal-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses..."
              aria-label="Search courses"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
            />
          </div>
        </div>

        {/* Catalogue grid */}
        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
            <p className="text-sm font-semibold text-[#0F1E36]">No courses match your search</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('All');
              }}
              className="mt-3 text-xs font-medium text-royal-800 hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((course) => (
              <article
                key={course.id}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col justify-between hover:border-royal-700/60 transition-colors"
              >
                <div>
                  {course.imageUrl && (
                    <img
                      src={course.imageUrl}
                      alt={course.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-44 object-cover border-b border-slate-200"
                    />
                  )}
                  <div className="p-6 pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-royal-800">{course.code}</span>
                      <span>
                        {course.category} ·{' '}
                        <span
                          className={
                            course.availability === 'Open'
                              ? 'text-emerald-700 font-medium'
                              : course.availability === 'Waitlist'
                              ? 'text-amber-700 font-medium'
                              : 'text-rose-700 font-medium'
                          }
                        >
                          {course.availability}
                        </span>
                      </span>
                    </div>
                    <h2 className="mt-2.5 font-serif text-2xl font-semibold text-[#0F1E36]">
                      {course.title}
                    </h2>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{course.summary}</p>
                    <div className="mt-4 pt-4 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                      <p>
                        <span className="text-slate-500">Age Group:</span> {course.targetAgeGroup}
                      </p>
                      <p>
                        <span className="text-slate-500">Level:</span> {course.level}
                      </p>
                      <p>
                        <span className="text-slate-500">Formats:</span> {course.formats.join(', ')} · {course.modes.join(', ')}
                      </p>
                      <p className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {course.duration} · {course.weeklyHours}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="p-6 pt-5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigateToPublicPage('admission', course.id)}
                    className="flex-1 px-4 py-2 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {course.enrolCtaLabel || 'Enrol Now'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedCourse(course)}
                    className="px-4 py-2 text-xs font-medium text-royal-800 border border-slate-300 rounded-md hover:bg-royal-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Syllabus
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Course Detail Modal */}
      {selectedCourse && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/55 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full shadow-2xl overflow-hidden my-auto">
            <div className="px-6 py-5 bg-royal-900 text-white flex items-start justify-between gap-4 islamic-lattice">
              <div>
                <p className="text-xs font-mono text-gold-400">
                  {selectedCourse.code} · {selectedCourse.category} · {selectedCourse.availability}
                </p>
                <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold">
                  {selectedCourse.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                className="text-slate-200 hover:text-white p-1 cursor-pointer"
                aria-label="Close syllabus"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 text-sm">
              {selectedCourse.imageUrl && (
                <img
                  src={selectedCourse.imageUrl}
                  alt={selectedCourse.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-48 object-cover rounded-lg border border-slate-200"
                />
              )}
              <p className="text-slate-700 leading-relaxed">{selectedCourse.description}</p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-slate-200 text-xs">
                <div>
                  <p className="text-slate-500">Duration</p>
                  <p className="font-semibold text-[#0F1E36] mt-0.5">{selectedCourse.duration}</p>
                </div>
                <div>
                  <p className="text-slate-500">Target Age Group</p>
                  <p className="font-semibold text-[#0F1E36] mt-0.5">{selectedCourse.targetAgeGroup}</p>
                </div>
                <div>
                  <p className="text-slate-500">Tutor Assignment</p>
                  <p className="font-semibold text-[#0F1E36] mt-0.5">{selectedCourse.tutorAssignmentNote}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-xs font-semibold text-[#0F1E36] mb-2">Learning Objectives</h3>
                  <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed list-disc pl-4">
                    {selectedCourse.objectives.map((obj, idx) => (
                      <li key={idx}>{obj}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-[#0F1E36] mb-2">Core Syllabus</h3>
                  <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed list-disc pl-4">
                    {selectedCourse.syllabus.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="text-xs bg-slate-50 border border-slate-200 rounded-md p-3.5 text-slate-700">
                <strong className="text-[#0F1E36]">Prerequisites:</strong> {selectedCourse.prerequisites}
              </div>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedCourse(null)}
                  className="px-4 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = selectedCourse.id;
                    setSelectedCourse(null);
                    navigateToPublicPage('admission', id);
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Apply for This Course
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Calendar, Clock, List, MapPin, Users, Video, X } from 'lucide-react';
import { ClassFormat, ClassMode, ClassSession } from '../../types';
import { DAYS_OF_WEEK } from '../../data/mockData';
import { useInstitute } from '../../context/InstituteContext';
import { EmptyState } from '../common/UiPrimitives';

interface TimetableViewProps {
  sessions: ClassSession[];
  title?: string;
  subtitle?: string;
}

const timeToMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/**
 * Reusable weekly timetable component ready for future backend class assignments.
 * Displays clean empty states when no classes are scheduled yet.
 */
export function TimetableView({
  sessions,
  title = 'Weekly Timetable',
  subtitle = 'Filter by format or mode, inspect session details, or switch between calendar and list views.',
}: TimetableViewProps) {
  const { students } = useInstitute();
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [formatFilter, setFormatFilter] = useState<'All' | ClassFormat>('All');
  const [modeFilter, setModeFilter] = useState<'All' | ClassMode>('All');
  const [selectedSession, setSelectedSession] = useState<ClassSession | null>(null);

  const filteredSessions = useMemo(() => {
    return sessions
      .filter((s) => (formatFilter === 'All' ? true : s.format === formatFilter))
      .filter((s) => (modeFilter === 'All' ? true : s.mode === modeFilter))
      .sort((a, b) => {
        const dayDiff = DAYS_OF_WEEK.indexOf(a.day) - DAYS_OF_WEEK.indexOf(b.day);
        if (dayDiff !== 0) return dayDiff;
        return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
      });
  }, [sessions, formatFilter, modeFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">{title}</h2>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            {(['All', 'Online', 'Physical'] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFormatFilter(item)}
                className={`px-3 py-1.5 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  formatFilter === item
                    ? 'bg-white text-[#0F1E36] font-medium shadow-sm'
                    : 'text-slate-600 hover:text-[#0F1E36]'
                }`}
              >
                {item === 'All' ? 'All Formats' : item}
              </button>
            ))}
          </div>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as 'All' | ClassMode)}
            aria-label="Filter by class mode"
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-royal-700/20"
          >
            <option value="All">All Modes</option>
            <option value="Individual">Individual</option>
            <option value="Group">Group</option>
          </select>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md cursor-pointer whitespace-nowrap ${
                viewMode === 'calendar' ? 'bg-white text-[#0F1E36] font-medium shadow-sm' : 'text-slate-600'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              Calendar
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md cursor-pointer whitespace-nowrap ${
                viewMode === 'list' ? 'bg-white text-[#0F1E36] font-medium shadow-sm' : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Schedule
            </button>
          </div>
        </div>
      </div>

      {filteredSessions.length === 0 ? (
        <EmptyState
          title="No classes have been scheduled yet"
          description="Your scheduled online or physical class sessions will appear here once assigned."
        />
      ) : viewMode === 'calendar' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {DAYS_OF_WEEK.filter((d) => filteredSessions.some((s) => s.day === d) || d !== 'Sunday').map((d) => {
            const dayItems = filteredSessions.filter((s) => s.day === d);
            return (
              <div key={d} className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
                <div className="px-4 py-3 bg-royal-50/70 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-royal-900">{d}</h3>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500">
                    {dayItems.length} {dayItems.length === 1 ? 'class' : 'classes'}
                  </span>
                </div>
                <div className="p-3 space-y-2.5 flex-1">
                  {dayItems.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">No scheduled classes</p>
                  ) : (
                    dayItems.map((cls) => (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => setSelectedSession(cls)}
                        className="w-full text-left p-3 rounded-md border border-slate-200 hover:border-royal-700 hover:bg-royal-50/30 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="font-mono tabular-nums font-medium text-royal-800">
                            {cls.startTime}–{cls.endTime}
                          </span>
                          <span>
                            {cls.format} · {cls.mode}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs font-semibold text-[#0F1E36] leading-snug">
                          {cls.courseTitle}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-600 truncate">{cls.tutorName}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Day &amp; Time</th>
                  <th className="py-3 px-4 whitespace-nowrap">Course</th>
                  <th className="py-3 px-4 whitespace-nowrap">Tutor</th>
                  <th className="py-3 px-4 whitespace-nowrap">Format &amp; Mode</th>
                  <th className="py-3 px-4 whitespace-nowrap">Location / Room</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredSessions.map((cls) => (
                  <tr key={cls.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-semibold text-[#0F1E36]">{cls.day}</p>
                      <p className="font-mono tabular-nums text-slate-500 mt-0.5">
                        {cls.startTime}–{cls.endTime} WAT
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#0F1E36]">{cls.courseTitle}</p>
                      <p className="text-slate-500 mt-0.5 truncate max-w-xs">{cls.focusTopic}</p>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">{cls.tutorName}</td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {cls.format} · {cls.mode}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">{cls.roomOrLink}</td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedSession(cls)}
                        className="text-xs font-medium text-royal-800 hover:underline cursor-pointer"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedSession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-lg border border-slate-200 max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="px-6 py-5 bg-royal-900 text-white flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-gold-400">
                  {selectedSession.format} · {selectedSession.mode} Class
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold leading-tight">
                  {selectedSession.courseTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSession(null)}
                className="text-slate-300 hover:text-white p-1 cursor-pointer"
                aria-label="Close session details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-100">
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-royal-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-slate-500">Schedule</p>
                    <p className="font-semibold text-[#0F1E36] mt-0.5">
                      {selectedSession.day}, {selectedSession.startTime}–{selectedSession.endTime} WAT
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  {selectedSession.format === 'Online' ? (
                    <Video className="w-4 h-4 text-royal-700 shrink-0 mt-0.5" />
                  ) : (
                    <MapPin className="w-4 h-4 text-royal-700 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="text-slate-500">Venue / Access</p>
                    <p className="font-semibold text-[#0F1E36] mt-0.5">{selectedSession.roomOrLink}</p>
                  </div>
                </div>
              </div>

              <div>
                <p className="text-slate-500">Assigned Tutor</p>
                <p className="text-sm font-medium text-[#0F1E36] mt-0.5">{selectedSession.tutorName}</p>
              </div>
              <div>
                <p className="text-slate-500">Planned Lesson Focus</p>
                <p className="text-sm text-slate-700 mt-0.5 leading-relaxed">{selectedSession.focusTopic}</p>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-slate-500 mb-2">
                  <Users className="w-3.5 h-3.5" />
                  <span>Enrolled Students ({selectedSession.studentIds.length})</span>
                </div>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                  {selectedSession.studentIds.map((id) => {
                    const st = students.find((s) => s.id === id);
                    return (
                      <div key={id} className="px-3 py-2 flex items-center justify-between gap-2">
                        <span className="font-medium text-[#0F1E36]">{st?.fullName ?? id}</span>
                        <span className="font-mono text-slate-500">{st?.studentCode ?? ''}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedSession(null)}
                  className="px-4 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

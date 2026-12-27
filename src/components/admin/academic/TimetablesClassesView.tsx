import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ExternalLink,
  Loader2,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import {
  DAYS_OF_WEEK,
  type AcademicOverviewData,
  type ClassFormat,
  type ClassType,
  type DayOfWeek,
  type DirectoryStudent,
  type DirectoryTutor,
  type TimetableConflict,
  type TimetableStatus,
} from '../../../types/academic';
import {
  createClassRecord,
  createTimetableEntry,
  deleteTimetableEntry,
  fetchAcademicDirectory,
  fetchAcademicOverview,
  updateTimetableEntry,
} from '../../../utils/academicApi';
import { EmptyState } from '../../common/UiPrimitives';

export function TimetablesClassesView() {
  const { adminAuthToken } = useCms();
  const { showToast } = useInstitute();

  const [tab, setTab] = useState<'timetable' | 'classes'>('timetable');
  const [calendarView, setCalendarView] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>('Monday');
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const [data, setData] = useState<AcademicOverviewData | null>(null);
  const [students, setStudents] = useState<DirectoryStudent[]>([]);
  const [tutors, setTutors] = useState<DirectoryTutor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Class Creation Form
  const [classForm, setClassForm] = useState({
    name: '',
    courseId: '',
    tutorId: '',
    type: 'Individual' as ClassType,
    format: 'Online' as ClassFormat,
    meetingLink: '',
    location: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    scheduleSummary: '',
    studentIds: [] as string[],
    notes: '',
  });
  const [savingClass, setSavingClass] = useState(false);
  const [classError, setClassError] = useState<string | null>(null);

  // Timetable Entry Creation Form + Conflict Warning State
  const [ttForm, setTtForm] = useState({
    classId: '',
    dayOfWeek: 'Monday' as DayOfWeek,
    specificDate: '',
    startTime: '16:00',
    endTime: '17:00',
    notes: '',
  });
  const [savingTt, setSavingTt] = useState(false);
  const [ttError, setTtError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<TimetableConflict[]>([]);
  const [overrideReason, setOverrideReason] = useState('');

  const loadAll = useCallback(async () => {
    if (!adminAuthToken) return;
    setLoading(true);
    setError(null);
    const [ov, dir] = await Promise.all([
      fetchAcademicOverview(adminAuthToken),
      fetchAcademicDirectory(adminAuthToken),
    ]);
    if (!ov.ok || !ov.data) {
      setError(ov.error || 'Unable to load timetables and classes.');
    } else {
      setData(ov.data);
    }
    if (dir.ok) {
      setStudents(dir.students);
      setTutors(dir.tutors);
    }
    setLoading(false);
  }, [adminAuthToken]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const courses = data?.courses || [];
  const classes = data?.classes || [];
  const entries = data?.timetableEntries || [];

  const handleToggleClassStudent = (studentId: string) => {
    setClassForm((prev) => {
      if (prev.type === 'Individual') {
        return { ...prev, studentIds: prev.studentIds.includes(studentId) ? [] : [studentId] };
      }
      return {
        ...prev,
        studentIds: prev.studentIds.includes(studentId)
          ? prev.studentIds.filter((id) => id !== studentId)
          : [...prev.studentIds, studentId],
      };
    });
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken) return;
    setClassError(null);
    if (!classForm.name.trim() || !classForm.courseId) {
      setClassError('Class name and course are required.');
      return;
    }
    setSavingClass(true);
    const res = await createClassRecord(adminAuthToken, {
      name: classForm.name.trim(),
      courseId: classForm.courseId,
      tutorId: classForm.tutorId || null,
      studentIds: classForm.studentIds,
      format: classForm.format,
      type: classForm.type,
      meetingLink: classForm.format === 'Online' ? classForm.meetingLink.trim() : '',
      location: classForm.format === 'Physical' ? classForm.location.trim() : '',
      startDate: classForm.startDate,
      endDate: classForm.endDate || undefined,
      scheduleSummary: classForm.scheduleSummary.trim(),
      notes: classForm.notes.trim(),
    });
    setSavingClass(false);
    if (!res.ok) {
      setClassError(res.data?.error || 'Could not create class.');
      return;
    }
    setClassForm({
      name: '',
      courseId: '',
      tutorId: '',
      type: 'Individual',
      format: 'Online',
      meetingLink: '',
      location: '',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: '',
      scheduleSummary: '',
      studentIds: [],
      notes: '',
    });
    await loadAll();
    showToast('Class created successfully.');
  };

  const submitTimetable = async (withOverride: boolean) => {
    if (!adminAuthToken) return;
    setTtError(null);
    if (!ttForm.classId) {
      setTtError('Please select a class first.');
      return;
    }
    if (withOverride && !overrideReason.trim()) {
      setTtError('Enter a reason before overriding scheduling conflicts.');
      return;
    }
    setSavingTt(true);
    const res = await createTimetableEntry(adminAuthToken, {
      classId: ttForm.classId,
      dayOfWeek: ttForm.dayOfWeek,
      specificDate: ttForm.specificDate || null,
      startTime: ttForm.startTime,
      endTime: ttForm.endTime,
      notes: ttForm.notes.trim(),
      overrideConflicts: withOverride,
      overrideReason: withOverride ? overrideReason.trim() : undefined,
    });
    setSavingTt(false);

    if (res.status === 409 && res.conflicts?.length) {
      setConflicts(res.conflicts);
      setTtError(res.error || 'Scheduling conflict detected.');
      return;
    }
    if (!res.ok) {
      setTtError(res.error || 'Could not schedule timetable entry.');
      return;
    }
    setConflicts([]);
    setOverrideReason('');
    setTtForm((prev) => ({ ...prev, notes: '' }));
    await loadAll();
    showToast(withOverride ? 'Scheduled with logged conflict override.' : 'Timetable entry scheduled.');
  };

  const handleStatusChange = async (entryId: string, status: TimetableStatus) => {
    if (!adminAuthToken) return;
    const res = await updateTimetableEntry(adminAuthToken, entryId, { status });
    if (!res.ok) {
      showToast(res.error || 'Could not update timetable status.');
      return;
    }
    await loadAll();
    showToast(`Timetable entry marked ${status}.`);
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (!adminAuthToken) return;
    const res = await deleteTimetableEntry(adminAuthToken, entryId);
    if (!res.ok) {
      showToast(res.data?.error || 'Could not remove entry.');
      return;
    }
    await loadAll();
    showToast('Timetable entry removed.');
  };

  // Monthly calendar grid computed dynamically from recurring dayOfWeek + optional specificDate.
  const monthDays = useMemo(() => {
    const first = new Date(monthCursor.year, monthCursor.month, 1);
    const daysInMonth = new Date(monthCursor.year, monthCursor.month + 1, 0).getDate();
    const startOffset = (first.getDay() + 6) % 7; // Monday=0
    const cells: Array<{ dayNum: number | null; iso: string; dayName: DayOfWeek | null }> = [];
    for (let i = 0; i < startOffset; i++) cells.push({ dayNum: null, iso: '', dayName: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(monthCursor.year, monthCursor.month, d);
      const dayName = DAYS_OF_WEEK[(date.getDay() + 6) % 7];
      const iso = `${monthCursor.year}-${String(monthCursor.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dayNum: d, iso, dayName });
    }
    return cells;
  }, [monthCursor]);

  const monthLabel = new Date(monthCursor.year, monthCursor.month, 1).toLocaleString('en-GB', {
    month: 'long',
    year: 'numeric',
  });

  const renderEntryCard = (entry: (typeof entries)[number]) => {
    const cls = classes.find((c) => c.id === entry.classId);
    const crs = courses.find((c) => c.id === entry.courseId);
    const tut = entry.tutorId ? tutors.find((t) => t.id === entry.tutorId) : null;
    return (
      <div
        key={entry.id}
        className={`p-3 rounded-md border text-[11px] space-y-1.5 ${
          entry.status === 'Cancelled'
            ? 'bg-slate-50 border-slate-200 text-slate-500 line-through'
            : entry.conflictOverride?.overridden
            ? 'bg-amber-50/60 border-amber-300 text-[#0F1E36]'
            : 'bg-white border-slate-200 text-[#0F1E36]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <p className="font-mono font-semibold text-royal-800">
            {entry.startTime}–{entry.endTime}
          </p>
          <span className="text-[10px] font-medium text-slate-500">{entry.status}</span>
        </div>
        <p className="font-semibold leading-snug">{cls?.name || entry.classId}</p>
        <p className="text-slate-600">{crs?.title || entry.courseId}</p>
        <p className="text-slate-600">
          Tutor: <span className="font-medium">{tut?.fullName || 'Unassigned'}</span>
        </p>
        <p className="text-slate-500">
          {cls?.type || 'Individual'} · {entry.format} · {entry.studentIds.length} student{entry.studentIds.length === 1 ? '' : 's'}
        </p>
        {entry.conflictOverride?.overridden && (
          <p className="text-amber-800 font-medium">
            Conflict override: {entry.conflictOverride.reason}
          </p>
        )}
        <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
          <select
            value={entry.status}
            onChange={(e) => handleStatusChange(entry.id, e.target.value as TimetableStatus)}
            className="px-1.5 py-1 bg-white border border-slate-300 rounded text-[10px]"
          >
            <option value="Scheduled">Scheduled</option>
            <option value="Rescheduled">Rescheduled</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
          <button
            type="button"
            onClick={() => handleDeleteEntry(entry.id)}
            className="text-slate-400 hover:text-rose-600 cursor-pointer"
            aria-label="Delete timetable entry"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-royal-800">Stage 7 · Scheduling &amp; Classes</p>
        <h1 className="font-serif text-3xl font-semibold text-[#0F1E36]">
          Timetables and Classes
        </h1>
        <p className="text-xs text-slate-600">
          Organize Individual and Group classes (Online or Physical) and manage Daily, Weekly, and Monthly timetables with automated tutor and student conflict detection.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('timetable')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'timetable' ? 'bg-royal-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Timetable Schedule ({entries.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('classes')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'classes' ? 'bg-royal-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Classes &amp; Rosters ({classes.length})
          </button>
        </div>

        {tab === 'timetable' && (
          <div className="flex items-center gap-1 text-xs">
            {(['daily', 'weekly', 'monthly'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setCalendarView(mode)}
                className={`px-3 py-1.5 rounded-md border capitalize cursor-pointer ${
                  calendarView === mode
                    ? 'bg-royal-50 border-royal-800 text-royal-900 font-semibold'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
          Loading classes and timetables...
        </div>
      ) : error ? (
        <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">{error}</div>
      ) : tab === 'classes' ? (
        <div className="space-y-6 text-xs">
          <form onSubmit={handleCreateClass} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#0F1E36] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-royal-800" />
              Create New Class
            </h2>
            {classError && (
              <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800">{classError}</div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="block">
                <span className="font-medium text-slate-700">Class Name *</span>
                <input
                  type="text"
                  required
                  value={classForm.name}
                  onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                  placeholder="e.g., Hifz Circle A / Individual Tajweed"
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Course *</span>
                <select
                  value={classForm.courseId}
                  onChange={(e) => setClassForm({ ...classForm, courseId: e.target.value })}
                  className="mt-1 w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  <option value="">Select course...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.code})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Assigned Tutor</span>
                <select
                  value={classForm.tutorId}
                  onChange={(e) => setClassForm({ ...classForm, tutorId: e.target.value })}
                  className="mt-1 w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  <option value="">Unassigned</option>
                  {tutors.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.accountId})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Class Type</span>
                <select
                  value={classForm.type}
                  onChange={(e) => {
                    const nextType = e.target.value as ClassType;
                    setClassForm((prev) => ({
                      ...prev,
                      type: nextType,
                      studentIds: nextType === 'Individual' ? prev.studentIds.slice(0, 1) : prev.studentIds,
                    }));
                  }}
                  className="mt-1 w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  <option value="Individual">Individual (1-on-1)</option>
                  <option value="Group">Group Class</option>
                </select>
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Format</span>
                <select
                  value={classForm.format}
                  onChange={(e) => setClassForm({ ...classForm, format: e.target.value as ClassFormat })}
                  className="mt-1 w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  <option value="Online">Online</option>
                  <option value="Physical">Physical</option>
                </select>
              </label>
              {classForm.format === 'Online' ? (
                <label className="block">
                  <span className="font-medium text-slate-700">Meeting Link (https://)</span>
                  <input
                    type="url"
                    value={classForm.meetingLink}
                    onChange={(e) => setClassForm({ ...classForm, meetingLink: e.target.value })}
                    placeholder="https://meet.example.com/..."
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </label>
              ) : (
                <label className="block">
                  <span className="font-medium text-slate-700">Physical Location / Room</span>
                  <input
                    type="text"
                    value={classForm.location}
                    onChange={(e) => setClassForm({ ...classForm, location: e.target.value })}
                    placeholder="e.g., Main Hall, Room 2"
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </label>
              )}
              <label className="block">
                <span className="font-medium text-slate-700">Start Date</span>
                <input
                  type="date"
                  value={classForm.startDate}
                  onChange={(e) => setClassForm({ ...classForm, startDate: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">End Date (Optional)</span>
                <input
                  type="date"
                  value={classForm.endDate}
                  onChange={(e) => setClassForm({ ...classForm, endDate: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Schedule Summary</span>
                <input
                  type="text"
                  value={classForm.scheduleSummary}
                  onChange={(e) => setClassForm({ ...classForm, scheduleSummary: e.target.value })}
                  placeholder="e.g., Mon / Wed 16:00–17:00"
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="font-medium text-slate-700 block">
                Enrolled Students ({classForm.type === 'Individual' ? 'select up to 1' : 'select multiple'})
              </span>
              {students.length === 0 ? (
                <p className="text-slate-500">No students available yet. Create student accounts first.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-40 overflow-y-auto border border-slate-200 rounded-md p-2.5">
                  {students.map((s) => {
                    const checked = classForm.studentIds.includes(s.id);
                    return (
                      <label key={s.id} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type={classForm.type === 'Individual' ? 'radio' : 'checkbox'}
                          name="classStudentPicker"
                          checked={checked}
                          onChange={() => handleToggleClassStudent(s.id)}
                        />
                        <span className="truncate">
                          {s.fullName} <span className="text-slate-400 font-mono">({s.accountId})</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingClass}
                className="px-5 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-60"
              >
                {savingClass ? 'Creating...' : 'Create Class'}
              </button>
            </div>
          </form>

          {classes.length === 0 ? (
            <EmptyState
              title="No classes created yet"
              description="Create an Individual or Group class above before adding weekly timetable slots."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {classes.map((cls) => {
                const crs = courses.find((c) => c.id === cls.courseId);
                const tut = cls.tutorId ? tutors.find((t) => t.id === cls.tutorId) : null;
                return (
                  <article key={cls.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[11px] text-royal-800">{cls.referenceCode}</p>
                        <h3 className="text-sm font-semibold text-[#0F1E36]">{cls.name}</h3>
                      </div>
                      <span className="text-[11px] font-semibold text-emerald-800">{cls.status}</span>
                    </div>
                    <p className="text-slate-600">{crs?.title || cls.courseId}</p>
                    <p className="text-slate-600">
                      Tutor: <span className="font-medium text-[#0F1E36]">{tut?.fullName || 'Unassigned'}</span> · {cls.type} · {cls.format}
                    </p>
                    {cls.format === 'Online' && cls.meetingLink && (
                      <a
                        href={cls.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-royal-800 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Online Class Link
                      </a>
                    )}
                    {cls.format === 'Physical' && cls.location && (
                      <p className="inline-flex items-center gap-1 text-slate-600">
                        <MapPin className="w-3 h-3 text-royal-800" />
                        {cls.location}
                      </p>
                    )}
                    <p className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                      {cls.studentIds.length} student{cls.studentIds.length === 1 ? '' : 's'} enrolled
                      {cls.scheduleSummary ? ` · ${cls.scheduleSummary}` : ''}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6 text-xs">
          {/* Add Timetable Entry Form */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#0F1E36] flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-royal-800" />
              Schedule Timetable Slot
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <label className="block lg:col-span-2">
                <span className="font-medium text-slate-700">Class *</span>
                <select
                  value={ttForm.classId}
                  onChange={(e) => {
                    setTtForm({ ...ttForm, classId: e.target.value });
                    setConflicts([]);
                    setTtError(null);
                  }}
                  className="mt-1 w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  <option value="">Select class...</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.referenceCode}) — {c.type}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Day of Week *</span>
                <select
                  value={ttForm.dayOfWeek}
                  onChange={(e) => setTtForm({ ...ttForm, dayOfWeek: e.target.value as DayOfWeek })}
                  className="mt-1 w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Start Time *</span>
                <input
                  type="time"
                  value={ttForm.startTime}
                  onChange={(e) => setTtForm({ ...ttForm, startTime: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">End Time *</span>
                <input
                  type="time"
                  value={ttForm.endTime}
                  onChange={(e) => setTtForm({ ...ttForm, endTime: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
            </div>

            {ttError && (
              <div className="p-3.5 rounded-md bg-amber-50 border border-amber-300 text-amber-900 space-y-2.5">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  {ttError}
                </p>
                {conflicts.length > 0 && (
                  <>
                    <ul className="list-disc pl-5 space-y-1 text-[11px]">
                      {conflicts.map((c, idx) => (
                        <li key={idx}>{c.message}</li>
                      ))}
                    </ul>
                    <div className="pt-2 border-t border-amber-200 flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={overrideReason}
                        onChange={(e) => setOverrideReason(e.target.value)}
                        placeholder="Authorised admin override reason (logged permanently)..."
                        className="flex-1 px-3 py-2 bg-white border border-amber-300 rounded-md"
                      />
                      <button
                        type="button"
                        onClick={() => submitTimetable(true)}
                        disabled={savingTt}
                        className="px-4 py-2 bg-amber-700 text-white font-semibold rounded-md hover:bg-amber-800 cursor-pointer shrink-0"
                      >
                        Override &amp; Schedule
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => submitTimetable(false)}
                disabled={savingTt || classes.length === 0}
                className="px-5 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
              >
                {savingTt ? 'Checking Conflicts...' : 'Add Timetable Slot'}
              </button>
            </div>
          </div>

          {/* Calendar Views: Daily / Weekly / Monthly */}
          {entries.length === 0 ? (
            <EmptyState
              title="No timetable entries scheduled"
              description="Create a class under Classes & Rosters, then assign weekly days and time slots above."
            />
          ) : calendarView === 'daily' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {DAYS_OF_WEEK.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDay(d)}
                    className={`px-3 py-1.5 rounded-md border cursor-pointer ${
                      selectedDay === d
                        ? 'bg-royal-900 border-royal-900 text-white font-semibold'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {entries
                  .filter((e) => e.dayOfWeek === selectedDay)
                  .sort((a, b) => a.startTime.localeCompare(b.startTime))
                  .map(renderEntryCard)}
              </div>
            </div>
          ) : calendarView === 'weekly' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
              {DAYS_OF_WEEK.map((day) => {
                const dayEntries = entries
                  .filter((e) => e.dayOfWeek === day)
                  .sort((a, b) => a.startTime.localeCompare(b.startTime));
                return (
                  <div key={day} className="bg-slate-50/70 border border-slate-200 rounded-lg p-2.5 space-y-2 min-h-[160px]">
                    <h3 className="text-[11px] font-semibold text-royal-900 border-b border-slate-200 pb-1.5 flex items-center justify-between">
                      <span>{day.slice(0, 3)}</span>
                      <span className="font-mono text-slate-500">{dayEntries.length}</span>
                    </h3>
                    {dayEntries.length === 0 ? (
                      <p className="text-[10px] text-slate-400 pt-2">No classes</p>
                    ) : (
                      dayEntries.map(renderEntryCard)
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() =>
                    setMonthCursor((prev) =>
                      prev.month === 0
                        ? { year: prev.year - 1, month: 11 }
                        : { year: prev.year, month: prev.month - 1 }
                    )
                  }
                  className="px-3 py-1 border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                >
                  Previous
                </button>
                <h3 className="font-serif text-lg font-semibold text-[#0F1E36]">{monthLabel}</h3>
                <button
                  type="button"
                  onClick={() =>
                    setMonthCursor((prev) =>
                      prev.month === 11
                        ? { year: prev.year + 1, month: 0 }
                        : { year: prev.year, month: prev.month + 1 }
                    )
                  }
                  className="px-3 py-1 border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                >
                  Next
                </button>
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-[10px] font-semibold text-slate-500 text-center">
                {DAYS_OF_WEEK.map((d) => (
                  <div key={d} className="py-1">{d.slice(0, 3)}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthDays.map((cell, idx) => {
                  const dayItems = cell.dayName
                    ? entries.filter(
                        (e) =>
                          e.status !== 'Cancelled' &&
                          e.dayOfWeek === cell.dayName &&
                          (!e.specificDate || e.specificDate === cell.iso)
                      )
                    : [];
                  return (
                    <div
                      key={idx}
                      className={`min-h-[78px] p-1.5 rounded border text-[10px] ${
                        cell.dayNum ? 'bg-white border-slate-200' : 'bg-slate-50 border-transparent'
                      }`}
                    >
                      {cell.dayNum && (
                        <>
                          <p className="font-mono font-semibold text-slate-600">{cell.dayNum}</p>
                          <div className="mt-1 space-y-0.5">
                            {dayItems.slice(0, 3).map((item) => {
                              const cls = classes.find((c) => c.id === item.classId);
                              return (
                                <p key={item.id} className="truncate bg-royal-50 text-royal-900 px-1 py-0.5 rounded">
                                  {item.startTime} {cls?.name || 'Class'}
                                </p>
                              );
                            })}
                            {dayItems.length > 3 && (
                              <p className="text-slate-400">+{dayItems.length - 3} more</p>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

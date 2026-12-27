import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, ClipboardCheck, Loader2, Plus, UserCog } from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import type {
  AcademicOverviewData,
  AttendanceStatus,
  DirectoryStudent,
  DirectoryTutor,
} from '../../../types/academic';
import {
  assignTutorToStudent,
  createAcademicSession,
  createSemester,
  fetchAcademicDirectory,
  fetchAcademicOverview,
  recordAdminAttendance,
} from '../../../utils/academicApi';
import { EmptyState } from '../../common/UiPrimitives';

export function AcademicManagementView() {
  const { adminAuthToken } = useCms();
  const { showToast } = useInstitute();

  const [tab, setTab] = useState<'sessions' | 'assignments' | 'attendance'>('sessions');
  const [data, setData] = useState<AcademicOverviewData | null>(null);
  const [students, setStudents] = useState<DirectoryStudent[]>([]);
  const [tutors, setTutors] = useState<DirectoryTutor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Session form
  const [sessionForm, setSessionForm] = useState({
    name: '',
    startDate: '',
    endDate: '',
    status: 'Planned' as 'Planned' | 'Active' | 'Completed',
    notes: '',
  });
  const [savingSession, setSavingSession] = useState(false);

  // Four-month semester form
  const [semesterForm, setSemesterForm] = useState({
    sessionId: '',
    name: '',
    startDate: '',
    endDate: '',
    enrolmentStartDate: '',
    enrolmentEndDate: '',
    courseIds: [] as string[],
    status: 'Planned' as 'Planned' | 'Active' | 'Completed',
  });
  const [savingSemester, setSavingSemester] = useState(false);

  // Tutor assignment form
  const [assignForm, setAssignForm] = useState({
    studentId: '',
    tutorId: '',
    reason: '',
  });
  const [savingAssign, setSavingAssign] = useState(false);

  // Attendance form
  const [attForm, setAttForm] = useState({
    classId: '',
    studentId: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'Present' as AttendanceStatus,
    absenceReason: '',
    tutorRemarks: '',
  });
  const [savingAtt, setSavingAtt] = useState(false);

  const loadAll = useCallback(async () => {
    if (!adminAuthToken) return;
    setLoading(true);
    setError(null);
    const [ov, dir] = await Promise.all([
      fetchAcademicOverview(adminAuthToken),
      fetchAcademicDirectory(adminAuthToken),
    ]);
    if (!ov.ok || !ov.data) {
      setError(ov.error || 'Unable to load academic management data.');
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
  const sessions = data?.sessions || [];
  const semesters = data?.semesters || [];
  const classes = data?.classes || [];
  const attendanceRecords = data?.attendanceRecords || [];
  const history = data?.tutorAssignmentHistory || [];

  const selectedClass = classes.find((c) => c.id === attForm.classId) ?? null;

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken) return;
    setSavingSession(true);
    const res = await createAcademicSession(adminAuthToken, sessionForm);
    setSavingSession(false);
    if (!res.ok) {
      showToast(res.data?.error || 'Could not create session.');
      return;
    }
    setSessionForm({ name: '', startDate: '', endDate: '', status: 'Planned', notes: '' });
    await loadAll();
    showToast('Academic session created.');
  };

  const handleCreateSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken) return;
    if (!semesterForm.sessionId) {
      showToast('Select a parent academic session first.');
      return;
    }
    setSavingSemester(true);
    const res = await createSemester(adminAuthToken, semesterForm);
    setSavingSemester(false);
    if (!res.ok) {
      showToast(res.data?.error || 'Could not create semester.');
      return;
    }
    setSemesterForm({
      sessionId: '',
      name: '',
      startDate: '',
      endDate: '',
      enrolmentStartDate: '',
      enrolmentEndDate: '',
      courseIds: [],
      status: 'Planned',
    });
    await loadAll();
    showToast('Four-month semester created.');
  };

  const handleAssignTutor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken) return;
    if (!assignForm.studentId) {
      showToast('Select a student to assign a tutor.');
      return;
    }
    setSavingAssign(true);
    const res = await assignTutorToStudent(adminAuthToken, {
      studentId: assignForm.studentId,
      tutorId: assignForm.tutorId || null,
      reason: assignForm.reason.trim() || 'Updated via Academic Management.',
    });
    setSavingAssign(false);
    if (!res.ok) {
      showToast(res.data?.error || 'Could not update tutor assignment.');
      return;
    }
    setAssignForm({ studentId: '', tutorId: '', reason: '' });
    await loadAll();
    showToast('Tutor assignment updated and logged.');
  };

  const handleRecordAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken) return;
    if (!attForm.classId || !attForm.studentId) {
      showToast('Select a class and enrolled student.');
      return;
    }
    setSavingAtt(true);
    const res = await recordAdminAttendance(adminAuthToken, attForm);
    setSavingAtt(false);
    if (!res.ok) {
      showToast(res.data?.error || 'Could not save attendance record.');
      return;
    }
    setAttForm((prev) => ({ ...prev, absenceReason: '', tutorRemarks: '' }));
    await loadAll();
    showToast('Attendance record saved.');
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-royal-800">Stage 7 · Academic Foundation</p>
        <h1 className="font-serif text-3xl font-semibold text-[#0F1E36]">
          Academic Management
        </h1>
        <p className="text-xs text-slate-600">
          Configure academic sessions, four-month semesters, tutor assignments with audit history, and the class attendance foundation. Full Hifz and Muraja&apos;ah tracking is intentionally deferred to a future stage.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('sessions')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'sessions' ? 'bg-royal-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Sessions &amp; Semesters ({sessions.length}/{semesters.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('assignments')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'assignments' ? 'bg-royal-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Tutor Assignments ({history.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('attendance')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'attendance' ? 'bg-royal-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Attendance Foundation ({attendanceRecords.length})
        </button>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
          Loading academic records...
        </div>
      ) : error ? (
        <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">{error}</div>
      ) : tab === 'sessions' ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 text-xs">
          {/* Academic Sessions */}
          <div className="space-y-4">
            <form onSubmit={handleCreateSession} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#0F1E36] flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-royal-800" />
                Create Academic Session
              </h2>
              <input
                type="text"
                required
                value={sessionForm.name}
                onChange={(e) => setSessionForm({ ...sessionForm, name: e.target.value })}
                placeholder="Session title (configurable, no hardcoded year)"
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-600">Start Date *</span>
                  <input
                    type="date"
                    required
                    value={sessionForm.startDate}
                    onChange={(e) => setSessionForm({ ...sessionForm, startDate: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600">End Date *</span>
                  <input
                    type="date"
                    required
                    value={sessionForm.endDate}
                    onChange={(e) => setSessionForm({ ...sessionForm, endDate: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </label>
              </div>
              <select
                value={sessionForm.status}
                onChange={(e) =>
                  setSessionForm({ ...sessionForm, status: e.target.value as 'Planned' | 'Active' | 'Completed' })
                }
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
              >
                <option value="Planned">Planned</option>
                <option value="Active">Active</option>
                <option value="Completed">Completed</option>
              </select>
              <button
                type="submit"
                disabled={savingSession}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-royal-900 text-white font-semibold rounded-md cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-gold-400" />
                {savingSession ? 'Saving...' : 'Save Session'}
              </button>
            </form>

            {sessions.length === 0 ? (
              <EmptyState title="No academic sessions configured" description="Create your first configurable academic session above." />
            ) : (
              <div className="space-y-2.5">
                {sessions.map((s) => (
                  <div key={s.id} className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-[#0F1E36]">{s.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">{s.startDate} → {s.endDate}</p>
                    </div>
                    <span className="font-semibold text-royal-800">{s.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Four-Month Semesters */}
          <div className="space-y-4">
            <form onSubmit={handleCreateSemester} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#0F1E36] flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-gold-700" />
                Create Four-Month Semester
              </h2>
              <select
                value={semesterForm.sessionId}
                onChange={(e) => setSemesterForm({ ...semesterForm, sessionId: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
              >
                <option value="">Select parent session *</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={semesterForm.name}
                onChange={(e) => setSemesterForm({ ...semesterForm, name: e.target.value })}
                placeholder="Semester name (e.g., Semester 1 — 4 Months)"
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-600">Semester Start *</span>
                  <input type="date" required value={semesterForm.startDate} onChange={(e) => setSemesterForm({ ...semesterForm, startDate: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md" />
                </label>
                <label className="block">
                  <span className="text-slate-600">Semester End *</span>
                  <input type="date" required value={semesterForm.endDate} onChange={(e) => setSemesterForm({ ...semesterForm, endDate: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md" />
                </label>
                <label className="block">
                  <span className="text-slate-600">Enrolment Opens</span>
                  <input type="date" value={semesterForm.enrolmentStartDate} onChange={(e) => setSemesterForm({ ...semesterForm, enrolmentStartDate: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md" />
                </label>
                <label className="block">
                  <span className="text-slate-600">Enrolment Closes</span>
                  <input type="date" value={semesterForm.enrolmentEndDate} onChange={(e) => setSemesterForm({ ...semesterForm, enrolmentEndDate: e.target.value })} className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-28 overflow-y-auto border border-slate-200 rounded p-2">
                {courses.map((c) => {
                  const checked = semesterForm.courseIds.includes(c.id);
                  return (
                    <label key={c.id} className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSemesterForm((prev) => ({
                            ...prev,
                            courseIds: checked
                              ? prev.courseIds.filter((id) => id !== c.id)
                              : [...prev.courseIds, c.id],
                          }))
                        }
                      />
                      <span className="truncate">{c.code} · {c.title}</span>
                    </label>
                  );
                })}
              </div>
              <button
                type="submit"
                disabled={savingSemester || sessions.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-royal-900 text-white font-semibold rounded-md cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5 text-gold-400" />
                {savingSemester ? 'Saving...' : 'Save Semester'}
              </button>
            </form>

            {semesters.length === 0 ? (
              <EmptyState title="No semesters created" description="Add a parent academic session first, then configure four-month semesters." />
            ) : (
              <div className="space-y-2.5">
                {semesters.map((sem) => {
                  const parent = sessions.find((s) => s.id === sem.sessionId);
                  return (
                    <div key={sem.id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-[#0F1E36]">{sem.name}</p>
                        <span className="font-semibold text-royal-800">{sem.status}</span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {parent?.name || sem.sessionId} · <span className="font-mono">{sem.startDate} → {sem.endDate}</span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {sem.courseIds.length} assigned course{sem.courseIds.length === 1 ? '' : 's'}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : tab === 'assignments' ? (
        <div className="space-y-6 text-xs">
          <form onSubmit={handleAssignTutor} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#0F1E36] flex items-center gap-1.5">
              <UserCog className="w-4 h-4 text-royal-800" />
              Assign / Reassign Tutor to Student
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={assignForm.studentId}
                onChange={(e) => setAssignForm({ ...assignForm, studentId: e.target.value })}
                className="px-3 py-2 bg-white border border-slate-300 rounded-md"
              >
                <option value="">Select student *</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.accountId})
                  </option>
                ))}
              </select>
              <select
                value={assignForm.tutorId}
                onChange={(e) => setAssignForm({ ...assignForm, tutorId: e.target.value })}
                className="px-3 py-2 bg-white border border-slate-300 rounded-md"
              >
                <option value="">Unassign Tutor</option>
                {tutors.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.accountId})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={assignForm.reason}
                onChange={(e) => setAssignForm({ ...assignForm, reason: e.target.value })}
                placeholder="Reason for assignment / change"
                className="px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <button
              type="submit"
              disabled={savingAssign}
              className="px-4 py-2 bg-royal-900 text-white font-semibold rounded-md cursor-pointer"
            >
              {savingAssign ? 'Updating...' : 'Update Assignment'}
            </button>
          </form>

          {history.length === 0 ? (
            <EmptyState title="No tutor assignment history yet" description="Assign tutors to students, classes, or courses to build a chronological assignment trail." />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Timestamp</th>
                      <th className="py-3 px-4 font-semibold">Action</th>
                      <th className="py-3 px-4 font-semibold">Target</th>
                      <th className="py-3 px-4 font-semibold">Tutor</th>
                      <th className="py-3 px-4 font-semibold">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {history.map((h) => {
                      const tut = tutors.find((t) => t.id === h.tutorId);
                      return (
                        <tr key={h.id}>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                            {new Date(h.assignedAt).toLocaleString('en-GB')}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-[#0F1E36]">{h.action}</td>
                          <td className="py-2.5 px-4 text-slate-700">{h.targetType}: {h.targetLabel}</td>
                          <td className="py-2.5 px-4 text-slate-700">{tut?.fullName || h.tutorId || '—'}</td>
                          <td className="py-2.5 px-4 text-slate-600">{h.reason}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6 text-xs">
          <form onSubmit={handleRecordAttendance} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#0F1E36] flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4 text-royal-800" />
              Record Class Attendance
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <select
                value={attForm.classId}
                onChange={(e) => setAttForm({ ...attForm, classId: e.target.value, studentId: '' })}
                className="px-3 py-2 bg-white border border-slate-300 rounded-md"
              >
                <option value="">Select class *</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.referenceCode})
                  </option>
                ))}
              </select>
              <select
                value={attForm.studentId}
                onChange={(e) => setAttForm({ ...attForm, studentId: e.target.value })}
                className="px-3 py-2 bg-white border border-slate-300 rounded-md"
              >
                <option value="">Select student *</option>
                {(selectedClass ? students.filter((s) => selectedClass.studentIds.includes(s.id)) : []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.accountId})
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={attForm.date}
                onChange={(e) => setAttForm({ ...attForm, date: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-md"
              />
              <select
                value={attForm.status}
                onChange={(e) => setAttForm({ ...attForm, status: e.target.value as AttendanceStatus })}
                className="px-3 py-2 bg-white border border-slate-300 rounded-md"
              >
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Late">Late</option>
                <option value="Excused">Excused</option>
              </select>
              <input
                type="text"
                value={attForm.absenceReason}
                onChange={(e) => setAttForm({ ...attForm, absenceReason: e.target.value })}
                placeholder="Absence reason (optional)"
                className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={attForm.tutorRemarks}
                onChange={(e) => setAttForm({ ...attForm, tutorRemarks: e.target.value })}
                placeholder="Remarks (optional)"
                className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <button
              type="submit"
              disabled={savingAtt}
              className="px-4 py-2 bg-royal-900 text-white font-semibold rounded-md cursor-pointer"
            >
              {savingAtt ? 'Saving...' : 'Save Attendance'}
            </button>
          </form>

          {attendanceRecords.length === 0 ? (
            <EmptyState title="No attendance records yet" description="Record attendance for classes above or allow assigned tutors to mark attendance inside the Tutor Portal." />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Date</th>
                      <th className="py-3 px-4 font-semibold">Class</th>
                      <th className="py-3 px-4 font-semibold">Student</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Remarks</th>
                      <th className="py-3 px-4 font-semibold">Recorded By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attendanceRecords.map((rec) => {
                      const cls = classes.find((c) => c.id === rec.classId);
                      const stu = students.find((s) => s.id === rec.studentId);
                      return (
                        <tr key={rec.id}>
                          <td className="py-2.5 px-4 font-mono text-[11px]">{rec.date}</td>
                          <td className="py-2.5 px-4 text-slate-700">{cls?.name || rec.classId}</td>
                          <td className="py-2.5 px-4 font-medium text-[#0F1E36]">{stu?.fullName || rec.studentId}</td>
                          <td className="py-2.5 px-4 font-semibold">{rec.status}</td>
                          <td className="py-2.5 px-4 text-slate-600">{rec.tutorRemarks || rec.absenceReason || '—'}</td>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500">{rec.recordedBy}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

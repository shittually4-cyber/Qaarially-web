import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Edit3, Loader2, Plus, UserCheck, X } from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import type {
  AcademicOverviewData,
  CourseCategory,
  CourseRecord,
  DirectoryStudent,
  DirectoryTutor,
  EnrolmentStatus,
} from '../../../types/academic';
import {
  createCourse,
  createEnrolment,
  fetchAcademicDirectory,
  fetchAcademicOverview,
  updateCourse,
  updateEnrolment,
} from '../../../utils/academicApi';
import { EmptyState } from '../../common/UiPrimitives';

const CATEGORIES: CourseCategory[] = [
  "Qur'anic Studies",
  'Islamic Studies',
  'Language Studies',
];

const ENROLMENT_STATUSES: EnrolmentStatus[] = ['Active', 'Pending', 'Completed', 'Withdrawn'];

export function CourseManagementView() {
  const { adminAuthToken } = useCms();
  const { showToast } = useInstitute();

  const [tab, setTab] = useState<'courses' | 'enrolments'>('courses');
  const [data, setData] = useState<AcademicOverviewData | null>(null);
  const [students, setStudents] = useState<DirectoryStudent[]>([]);
  const [tutors, setTutors] = useState<DirectoryTutor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Course modal
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseRecord | null>(null);
  const [courseForm, setCourseForm] = useState({
    code: '',
    title: '',
    category: "Qur'anic Studies" as CourseCategory,
    description: '',
    requirements: '',
    availability: 'Open' as 'Open' | 'Limited' | 'Closed',
    active: true,
    assignedTutorIds: [] as string[],
  });
  const [savingCourse, setSavingCourse] = useState(false);
  const [courseError, setCourseError] = useState<string | null>(null);

  // Enrolment form
  const [enrolForm, setEnrolForm] = useState({
    studentId: '',
    courseId: '',
    tutorId: '',
    sessionId: '',
    semesterId: '',
    enrolmentDate: new Date().toISOString().slice(0, 10),
    expectedCommencementDate: new Date().toISOString().slice(0, 10),
    status: 'Active' as EnrolmentStatus,
    notes: '',
  });
  const [enrolError, setEnrolError] = useState<string | null>(null);
  const [savingEnrol, setSavingEnrol] = useState(false);

  const loadAll = useCallback(async () => {
    if (!adminAuthToken) return;
    setLoading(true);
    setError(null);
    const [ov, dir] = await Promise.all([
      fetchAcademicOverview(adminAuthToken),
      fetchAcademicDirectory(adminAuthToken),
    ]);
    if (!ov.ok || !ov.data) {
      setError(ov.error || 'Unable to load courses and enrolments.');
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

  const openCreateCourse = () => {
    setEditingCourse(null);
    setCourseForm({
      code: '',
      title: '',
      category: "Qur'anic Studies",
      description: '',
      requirements: '',
      availability: 'Open',
      active: true,
      assignedTutorIds: [],
    });
    setCourseError(null);
    setCourseModalOpen(true);
  };

  const openEditCourse = (c: CourseRecord) => {
    setEditingCourse(c);
    setCourseForm({
      code: c.code,
      title: c.title,
      category: c.category,
      description: c.description,
      requirements: c.requirements,
      availability: c.availability,
      active: c.active,
      assignedTutorIds: [...c.assignedTutorIds],
    });
    setCourseError(null);
    setCourseModalOpen(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken) return;
    setCourseError(null);
    setSavingCourse(true);
    const res = editingCourse
      ? await updateCourse(adminAuthToken, editingCourse.id, courseForm)
      : await createCourse(adminAuthToken, courseForm);
    setSavingCourse(false);
    if (!res.ok) {
      setCourseError(res.data?.error || 'Could not save course.');
      return;
    }
    setCourseModalOpen(false);
    await loadAll();
    showToast(editingCourse ? `Updated ${courseForm.title}.` : `Created ${courseForm.title}.`);
  };

  const handleToggleActive = async (c: CourseRecord) => {
    if (!adminAuthToken) return;
    const res = await updateCourse(adminAuthToken, c.id, { active: !c.active });
    if (!res.ok) {
      showToast(res.data?.error || 'Could not update course status.');
      return;
    }
    await loadAll();
    showToast(`${c.title} is now ${!c.active ? 'active' : 'inactive'}.`);
  };

  const handleCreateEnrolment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken) return;
    setEnrolError(null);
    if (!enrolForm.studentId || !enrolForm.courseId) {
      setEnrolError('Please select both a student and a course.');
      return;
    }
    setSavingEnrol(true);
    const res = await createEnrolment(adminAuthToken, {
      studentId: enrolForm.studentId,
      courseId: enrolForm.courseId,
      tutorId: enrolForm.tutorId || null,
      sessionId: enrolForm.sessionId || null,
      semesterId: enrolForm.semesterId || null,
      enrolmentDate: enrolForm.enrolmentDate,
      expectedCommencementDate: enrolForm.expectedCommencementDate,
      status: enrolForm.status,
      notes: enrolForm.notes,
    });
    setSavingEnrol(false);
    if (!res.ok) {
      setEnrolError(res.data?.error || 'Could not enrol student.');
      return;
    }
    setEnrolForm((prev) => ({ ...prev, studentId: '', notes: '' }));
    await loadAll();
    showToast('Academic enrolment recorded.');
  };

  const handleEnrolmentStatus = async (enrolmentId: string, status: EnrolmentStatus) => {
    if (!adminAuthToken) return;
    const res = await updateEnrolment(adminAuthToken, enrolmentId, { status });
    if (!res.ok) {
      showToast(res.data?.error || 'Could not update enrolment status.');
      return;
    }
    await loadAll();
    showToast(`Enrolment status updated to ${status}.`);
  };

  const courses = data?.courses || [];
  const enrolments = data?.enrolments || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-royal-800">Stage 7 · Academic Catalogue</p>
          <h1 className="font-serif text-3xl font-semibold text-[#0F1E36]">
            Courses and Programmes
          </h1>
          <p className="text-xs text-slate-600">
            Configure the 9 official institute programmes across Qur&apos;anic, Islamic, and Language Studies, assign tutors, and manage separate student course enrolments.
          </p>
        </div>
        {tab === 'courses' && (
          <button
            type="button"
            onClick={openCreateCourse}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4 text-gold-400" />
            Add Course
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('courses')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'courses' ? 'bg-royal-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Courses Catalogue ({courses.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('enrolments')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
            tab === 'enrolments' ? 'bg-royal-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Academic Enrolments ({enrolments.length})
        </button>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
          Loading courses and enrolments...
        </div>
      ) : error ? (
        <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">{error}</div>
      ) : tab === 'courses' ? (
        <div className="space-y-6">
          {CATEGORIES.map((category) => {
            const catCourses = courses.filter((c) => c.category === category);
            return (
              <section key={category} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">{category}</h2>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {catCourses.length} course{catCourses.length === 1 ? '' : 's'}
                  </span>
                </div>
                {catCourses.length === 0 ? (
                  <p className="text-xs text-slate-500">No courses in this category yet.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {catCourses.map((course) => {
                      const enrolledCount = enrolments.filter(
                        (e) => e.courseId === course.id && e.status === 'Active'
                      ).length;
                      return (
                        <article
                          key={course.id}
                          className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col gap-3 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-mono text-[11px] font-medium text-gold-700">
                                {course.code}
                              </p>
                              <h3 className="text-sm font-semibold text-[#0F1E36] mt-0.5">
                                {course.title}
                              </h3>
                            </div>
                            <span
                              className={`font-semibold text-[11px] ${
                                course.active ? 'text-emerald-800' : 'text-slate-500'
                              }`}
                            >
                              {course.active ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                          <p className="text-slate-600 leading-relaxed flex-1">
                            {course.description || 'No description provided.'}
                          </p>
                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                            <span>Availability: {course.availability}</span>
                            <span>
                              {course.assignedTutorIds.length} tutor{course.assignedTutorIds.length === 1 ? '' : 's'} · {enrolledCount} enrolled
                            </span>
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => openEditCourse(course)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-royal-800 text-royal-800 font-semibold rounded hover:bg-royal-50 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              Configure
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(course)}
                              className="px-2.5 py-1.5 border border-slate-300 text-slate-700 font-medium rounded hover:bg-slate-50 cursor-pointer"
                            >
                              {course.active ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="space-y-6 text-xs">
          {/* Enrol Student Form */}
          <form
            onSubmit={handleCreateEnrolment}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
          >
            <div>
              <h2 className="text-sm font-semibold text-[#0F1E36] flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-royal-800" />
                Enrol Student in Course
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Academic course enrolment is maintained separately from student portal account activation. Withdrawing an enrolment never deletes the student account.
              </p>
            </div>
            {enrolError && (
              <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800">{enrolError}</div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="block">
                <span className="font-medium text-slate-700">Student *</span>
                <select
                  value={enrolForm.studentId}
                  onChange={(e) => setEnrolForm({ ...enrolForm, studentId: e.target.value })}
                  className="mt-1 w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  <option value="">Select student...</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.accountId})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Course *</span>
                <select
                  value={enrolForm.courseId}
                  onChange={(e) => setEnrolForm({ ...enrolForm, courseId: e.target.value })}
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
                <span className="font-medium text-slate-700">Assigned Tutor (Optional)</span>
                <select
                  value={enrolForm.tutorId}
                  onChange={(e) => setEnrolForm({ ...enrolForm, tutorId: e.target.value })}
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
                <span className="font-medium text-slate-700">Enrolment Status</span>
                <select
                  value={enrolForm.status}
                  onChange={(e) => setEnrolForm({ ...enrolForm, status: e.target.value as EnrolmentStatus })}
                  className="mt-1 w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  {ENROLMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Enrolment Date</span>
                <input
                  type="date"
                  value={enrolForm.enrolmentDate}
                  onChange={(e) => setEnrolForm({ ...enrolForm, enrolmentDate: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Expected Commencement</span>
                <input
                  type="date"
                  value={enrolForm.expectedCommencementDate}
                  onChange={(e) =>
                    setEnrolForm({ ...enrolForm, expectedCommencementDate: e.target.value })
                  }
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </label>
              <label className="block lg:col-span-2">
                <span className="font-medium text-slate-700">Notes (Optional)</span>
                <input
                  type="text"
                  value={enrolForm.notes}
                  onChange={(e) => setEnrolForm({ ...enrolForm, notes: e.target.value })}
                  placeholder="Placement notes or study pace"
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </label>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingEnrol}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-60"
              >
                <BookOpen className="w-3.5 h-3.5 text-gold-400" />
                {savingEnrol ? 'Saving...' : 'Record Enrolment'}
              </button>
            </div>
          </form>

          {enrolments.length === 0 ? (
            <EmptyState
              title="No academic enrolments yet"
              description="Use the form above to enrol students from Student Management into one or more official courses."
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Student</th>
                      <th className="py-3 px-4 font-semibold">Course</th>
                      <th className="py-3 px-4 font-semibold">Tutor</th>
                      <th className="py-3 px-4 font-semibold">Enrolment</th>
                      <th className="py-3 px-4 font-semibold">Commencement</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {enrolments.map((enr) => {
                      const stu = students.find((s) => s.id === enr.studentId);
                      const crs = courses.find((c) => c.id === enr.courseId);
                      const tut = enr.tutorId ? tutors.find((t) => t.id === enr.tutorId) : null;
                      return (
                        <tr key={enr.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#0F1E36]">{stu?.fullName || enr.studentId}</p>
                            <p className="text-[11px] font-mono text-slate-500">{stu?.accountId || ''}</p>
                          </td>
                          <td className="py-3 px-4 text-slate-700">{crs?.title || enr.courseId}</td>
                          <td className="py-3 px-4 text-slate-700">{tut?.fullName || 'Unassigned'}</td>
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-600">{enr.enrolmentDate}</td>
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-600">{enr.expectedCommencementDate}</td>
                          <td className="py-3 px-4">
                            <select
                              value={enr.status}
                              onChange={(e) =>
                                handleEnrolmentStatus(enr.id, e.target.value as EnrolmentStatus)
                              }
                              className="px-2 py-1 text-[11px] bg-white border border-slate-300 rounded"
                            >
                              {ENROLMENT_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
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

      {/* Course Create / Edit Modal */}
      {courseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/60 p-4 overflow-y-auto" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">
                {editingCourse ? `Configure ${editingCourse.code}` : 'Add New Course'}
              </h2>
              <button type="button" onClick={() => setCourseModalOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCourse} className="p-6 space-y-4 text-xs overflow-y-auto">
              {courseError && (
                <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800">{courseError}</div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="font-medium text-slate-700">Course Code *</span>
                  <input
                    type="text"
                    required
                    value={courseForm.code}
                    onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                    placeholder="e.g., QUR-401"
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">Category *</span>
                  <select
                    value={courseForm.category}
                    onChange={(e) => setCourseForm({ ...courseForm, category: e.target.value as CourseCategory })}
                    className="mt-1 w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-medium text-slate-700">Course Title *</span>
                  <input
                    type="text"
                    required
                    value={courseForm.title}
                    onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-medium text-slate-700">Description</span>
                  <textarea
                    rows={3}
                    value={courseForm.description}
                    onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-medium text-slate-700">Entry Requirements</span>
                  <input
                    type="text"
                    value={courseForm.requirements}
                    onChange={(e) => setCourseForm({ ...courseForm, requirements: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">Availability</span>
                  <select
                    value={courseForm.availability}
                    onChange={(e) =>
                      setCourseForm({
                        ...courseForm,
                        availability: e.target.value as 'Open' | 'Limited' | 'Closed',
                      })
                    }
                    className="mt-1 w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                  >
                    <option value="Open">Open</option>
                    <option value="Limited">Limited</option>
                    <option value="Closed">Closed</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 pt-5">
                  <input
                    type="checkbox"
                    checked={courseForm.active}
                    onChange={(e) => setCourseForm({ ...courseForm, active: e.target.checked })}
                  />
                  <span className="font-medium text-slate-700">Course Active</span>
                </label>
                <div className="sm:col-span-2 space-y-1.5">
                  <span className="font-medium text-slate-700 block">Assigned Tutors</span>
                  {tutors.length === 0 ? (
                    <p className="text-slate-500">No tutors created yet under Tutor Management.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {tutors.map((t) => {
                        const checked = courseForm.assignedTutorIds.includes(t.id);
                        return (
                          <label key={t.id} className="flex items-center gap-2 px-3 py-2 border border-slate-200 rounded cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setCourseForm((prev) => ({
                                  ...prev,
                                  assignedTutorIds: checked
                                    ? prev.assignedTutorIds.filter((id) => id !== t.id)
                                    : [...prev.assignedTutorIds, t.id],
                                }))
                              }
                            />
                            <span className="truncate">{t.fullName}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
              <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setCourseModalOpen(false)} className="px-4 py-2 border border-slate-300 text-slate-700 rounded-md cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={savingCourse} className="px-5 py-2 bg-royal-900 text-white font-semibold rounded-md cursor-pointer disabled:opacity-60">
                  {savingCourse ? 'Saving...' : 'Save Course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

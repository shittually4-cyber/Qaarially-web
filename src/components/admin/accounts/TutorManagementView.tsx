import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Eye,
  Info,
  Loader2,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import {
  MANAGED_ACCOUNT_STATUSES,
  ManagedAccountStatus,
  ManagedStudentRecord,
  ManagedTutorRecord,
} from '../../../types/accounts';
import {
  archiveAccount,
  createTutor,
  fetchStudents,
  fetchTutors,
  permanentDeleteAccount,
  restoreAccount,
  updateAccountStatus,
  updateTutor,
} from '../../../utils/accountsApi';
import { EmptyState } from '../../common/UiPrimitives';
import { AccountStatusText, formatDateOnly } from './AccountUi';
import { TutorProfileView } from './TutorProfileView';
import { InvitationManagementPanel } from './InvitationManagementPanel';

interface TutorFormState {
  fullName: string;
  email: string;
  phone: string;
  whatsapp: string;
  address: string;
  qualifications: string;
  specialisationsText: string;
  teachableCourseIds: string[];
  assignedStudentIds: string[];
  employmentDate: string;
  availability: string;
  administrativeNotes: string;
  initialStatus: 'Unverified' | 'Invited';
}

const emptyTutorForm = (): TutorFormState => ({
  fullName: '',
  email: '',
  phone: '',
  whatsapp: '',
  address: '',
  qualifications: '',
  specialisationsText: '',
  teachableCourseIds: [],
  assignedStudentIds: [],
  employmentDate: new Date().toISOString().slice(0, 10),
  availability: '',
  administrativeNotes: '',
  initialStatus: 'Unverified',
});

const toFormState = (t: ManagedTutorRecord): TutorFormState => ({
  fullName: t.fullName,
  email: t.email,
  phone: t.phone,
  whatsapp: t.whatsapp,
  address: t.address,
  qualifications: t.qualifications,
  specialisationsText: t.specialisations.join(', '),
  teachableCourseIds: t.teachableCourseIds,
  assignedStudentIds: t.assignedStudentIds,
  employmentDate: t.employmentDate,
  availability: t.availability,
  administrativeNotes: t.administrativeNotes,
  initialStatus: t.accountStatus === 'Invited' ? 'Invited' : 'Unverified',
});

export function TutorManagementView() {
  const { adminAuthToken, publishedContent } = useCms();
  const { showToast } = useInstitute();
  const courses = publishedContent.courses.items;

  const [tutors, setTutors] = useState<ManagedTutorRecord[]>([]);
  const [students, setStudents] = useState<ManagedStudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'active' | 'archived' | 'invitations'>('active');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ManagedAccountStatus>('All');
  const [courseFilter, setCourseFilter] = useState('All');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTutor, setEditingTutor] = useState<ManagedTutorRecord | null>(null);
  const [form, setForm] = useState<TutorFormState>(emptyTutorForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [tutRes, stuRes] = await Promise.all([
      fetchTutors(adminAuthToken),
      fetchStudents(adminAuthToken),
    ]);
    if (!tutRes.ok) {
      setLoadError(tutRes.error || 'Could not load tutor accounts.');
    } else {
      setTutors(tutRes.items);
    }
    if (stuRes.ok) setStudents(stuRes.items);
    setLoading(false);
  }, [adminAuthToken]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeCount = tutors.filter((t) => t.accountStatus !== 'Archived').length;
  const archivedCount = tutors.filter((t) => t.accountStatus === 'Archived').length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tutors.filter((t) => {
      const isArchived = t.accountStatus === 'Archived';
      if (viewMode === 'active' && isArchived) return false;
      if (viewMode === 'archived' && !isArchived) return false;
      if (viewMode === 'active' && statusFilter !== 'All' && t.accountStatus !== statusFilter) {
        return false;
      }
      if (courseFilter !== 'All' && !t.teachableCourseIds.includes(courseFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        t.fullName.toLowerCase().includes(q) ||
        t.accountId.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.phone.toLowerCase().includes(q)
      );
    });
  }, [tutors, viewMode, search, statusFilter, courseFilter]);

  const selectedTutor = tutors.find((t) => t.id === selectedId) ?? null;
  const nonArchivedStudents = students.filter((s) => s.accountStatus !== 'Archived');

  const openCreateModal = () => {
    setEditingTutor(null);
    setForm(emptyTutorForm());
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (tutor: ManagedTutorRecord) => {
    setEditingTutor(tutor);
    setForm(toFormState(tutor));
    setFormError(null);
    setModalOpen(true);
  };

  const toggleCourse = (courseId: string) => {
    setForm((prev) => ({
      ...prev,
      teachableCourseIds: prev.teachableCourseIds.includes(courseId)
        ? prev.teachableCourseIds.filter((id) => id !== courseId)
        : [...prev.teachableCourseIds, courseId],
    }));
  };

  const toggleStudent = (studentId: string) => {
    setForm((prev) => ({
      ...prev,
      assignedStudentIds: prev.assignedStudentIds.includes(studentId)
        ? prev.assignedStudentIds.filter((id) => id !== studentId)
        : [...prev.assignedStudentIds, studentId],
    }));
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      setFormError('Tutor full name is required.');
      return;
    }
    if (!form.email.trim()) {
      setFormError('A valid email address is required.');
      return;
    }
    setFormError(null);
    setSaving(true);

    const specialisations = form.specialisationsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      whatsapp: form.whatsapp.trim(),
      address: form.address.trim(),
      qualifications: form.qualifications.trim(),
      specialisations,
      teachableCourseIds: form.teachableCourseIds,
      assignedStudentIds: form.assignedStudentIds,
      employmentDate: form.employmentDate,
      availability: form.availability.trim(),
      administrativeNotes: form.administrativeNotes.trim(),
      initialStatus: form.initialStatus,
    };

    const res = editingTutor
      ? await updateTutor(adminAuthToken, editingTutor.id, payload)
      : await createTutor(adminAuthToken, payload);

    setSaving(false);
    if (!res.ok) {
      setFormError(res.error || 'Could not save tutor account.');
      return;
    }
    setModalOpen(false);
    await loadAll();
    if (!editingTutor) {
      showToast(`Tutor account created (${res.item.accountId}) as ${res.item.accountStatus}.`);
    } else {
      showToast(`Updated profile for ${res.item.fullName}.`);
    }
  };

  return (
    <div className="space-y-6">
      {selectedTutor ? (
        <TutorProfileView
          tutor={selectedTutor}
          students={students}
          onBack={() => setSelectedId(null)}
          onEdit={() => openEditModal(selectedTutor)}
          onUpdateStatus={async (nextStatus, reason) => {
            const res = await updateAccountStatus<ManagedTutorRecord>(
              adminAuthToken,
              'tutors',
              selectedTutor.id,
              nextStatus,
              reason
            );
            if (!res.ok) {
              showToast(res.error || 'Could not update status.');
              return;
            }
            await loadAll();
            showToast(`Account status changed to ${nextStatus}.`);
          }}
          onArchive={async () => {
            const res = await archiveAccount<ManagedTutorRecord>(
              adminAuthToken,
              'tutors',
              selectedTutor.id
            );
            if (!res.ok) {
              showToast(res.error || 'Could not archive tutor.');
              return;
            }
            await loadAll();
            showToast(`Archived ${selectedTutor.fullName}.`);
          }}
          onRestore={async () => {
            const res = await restoreAccount<ManagedTutorRecord>(
              adminAuthToken,
              'tutors',
              selectedTutor.id
            );
            if (!res.ok) {
              showToast(res.error || 'Could not restore tutor.');
              return;
            }
            await loadAll();
            showToast(`Restored ${selectedTutor.fullName}.`);
          }}
          onPermanentDelete={async () => {
            const res = await permanentDeleteAccount(
              adminAuthToken,
              'tutors',
              selectedTutor.id
            );
            if (!res.ok) {
              showToast(res.error || 'Could not delete tutor.');
              return;
            }
            setSelectedId(null);
            await loadAll();
            showToast('Archived tutor account permanently deleted.');
          }}
          onUpdateAssignedStudents={async (studentIds) => {
            const res = await updateTutor(adminAuthToken, selectedTutor.id, {
              assignedStudentIds: studentIds,
            });
            if (!res.ok) {
              showToast(res.error || 'Could not update student roster.');
              return;
            }
            await loadAll();
            showToast('Assigned student roster updated.');
          }}
        />
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-royal-800">Account Management · Tutors</p>
              <h1 className="font-serif text-3xl font-semibold text-[#0F1E36]">
                Tutor Management
              </h1>
              <p className="text-xs text-slate-600">
                Create and manage teaching faculty accounts, approved course assignments, availability windows, and assigned student rosters.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 text-gold-400" />
              Create Tutor Account
            </button>
          </div>

          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-royal-50/70 border border-royal-100 text-xs text-royal-900">
            <Info className="w-4 h-4 text-royal-800 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Assigning a student to a tutor keeps both profiles synchronised automatically. New tutor accounts start as <strong>Unverified</strong> or <strong>Invited</strong> until Stage 4 email verification.
            </p>
          </div>

          {/* Tabs + Filters */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setViewMode('active')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    viewMode === 'active'
                      ? 'bg-royal-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Active Listings ({activeCount})
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('archived')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    viewMode === 'archived'
                      ? 'bg-royal-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Archive className="w-3.5 h-3.5" />
                  Archived Accounts ({archivedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('invitations')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    viewMode === 'invitations'
                      ? 'bg-royal-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Invitations &amp; Verification
                </button>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                Showing {filtered.length} record{filtered.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, tutor ID, email, phone..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                />
              </div>

              {viewMode === 'active' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'All' | ManagedAccountStatus)}
                  className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
                >
                  <option value="All">All Account Statuses</option>
                  {MANAGED_ACCOUNT_STATUSES.filter((s) => s !== 'Archived').map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
              >
                <option value="All">All Assigned Courses</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {viewMode === 'invitations' ? (
            <InvitationManagementPanel categoryFilter="tutors" />
          ) : loading ? (
            <div className="bg-white border border-slate-200 rounded-lg p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
              Loading tutor accounts...
            </div>
          ) : loadError ? (
            <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {loadError}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              title={
                viewMode === 'archived'
                  ? 'No archived tutor accounts'
                  : tutors.length === 0
                  ? 'No tutor accounts created yet'
                  : 'No tutors matched your filters'
              }
              description={
                viewMode === 'archived'
                  ? 'Archived tutor accounts appear here with restore and retention options.'
                  : tutors.length === 0
                  ? 'Add approved teaching faculty profiles using the button above. No imaginary tutor records are preloaded.'
                  : 'Try adjusting your search query, status, or course filter.'
              }
              actionLabel={
                viewMode === 'active' && tutors.length === 0 ? 'Create Tutor Account' : undefined
              }
              onAction={
                viewMode === 'active' && tutors.length === 0 ? openCreateModal : undefined
              }
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Tutor</th>
                      <th className="py-3 px-4 font-semibold">Contact</th>
                      <th className="py-3 px-4 font-semibold">Courses</th>
                      <th className="py-3 px-4 font-semibold">Students</th>
                      <th className="py-3 px-4 font-semibold">Joined</th>
                      <th className="py-3 px-4 font-semibold">Account Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-semibold text-[#0F1E36]">{t.fullName}</p>
                          <p className="text-[11px] font-mono text-royal-800">{t.accountId}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-slate-700">{t.email}</p>
                          <p className="text-[11px] font-mono text-slate-500">
                            {t.phone || 'No phone'}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                          {t.teachableCourseIds.length} assigned
                        </td>
                        <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                          {t.assignedStudentIds.length} assigned
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {formatDateOnly(t.employmentDate)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <AccountStatusText status={t.accountStatus} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedId(t.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold border border-royal-800 text-royal-800 rounded hover:bg-royal-50 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            View Profile
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create / Edit Tutor Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/60 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">
                  {editingTutor ? `Edit Tutor — ${editingTutor.accountId}` : 'Create Tutor Account'}
                </h2>
                <p className="text-xs text-slate-500">
                  Full name and valid email address are required. Course and student assignments can also be updated later.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-6 space-y-6 overflow-y-auto flex-1 text-xs">
              {formError && (
                <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 font-medium">
                  {formError}
                </div>
              )}

              <div className="space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-royal-800 border-b border-slate-100 pb-2">
                  Identity &amp; Contact
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block sm:col-span-2">
                    <span className="font-medium text-slate-700">Full Name *</span>
                    <input
                      type="text"
                      required
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder="Tutor's full name"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Email Address *</span>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="tutor@example.com"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Employment Date</span>
                    <input
                      type="date"
                      value={form.employmentDate}
                      onChange={(e) => setForm({ ...form, employmentDate: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Phone Number</span>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+234..."
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">WhatsApp Number</span>
                    <input
                      type="tel"
                      value={form.whatsapp}
                      onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="font-medium text-slate-700">Address</span>
                    <input
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-royal-800 border-b border-slate-100 pb-2">
                  Teaching Profile &amp; Assignments
                </h3>
                <div className="grid grid-cols-1 gap-4">
                  <label className="block">
                    <span className="font-medium text-slate-700">Qualifications &amp; Ijazah</span>
                    <textarea
                      rows={2}
                      value={form.qualifications}
                      onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
                      placeholder="Certifications, memorisation credentials, degrees..."
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">
                      Specialisations (comma-separated)
                    </span>
                    <input
                      type="text"
                      value={form.specialisationsText}
                      onChange={(e) => setForm({ ...form, specialisationsText: e.target.value })}
                      placeholder="e.g. Hifz, Tajweed, Arabic Grammar"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <div>
                    <span className="font-medium text-slate-700 block mb-1.5">Teachable Courses</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {courses.map((c) => {
                        const checked = form.teachableCourseIds.includes(c.id);
                        return (
                          <label
                            key={c.id}
                            className={`flex items-center gap-2 px-2.5 py-2 border rounded cursor-pointer ${
                              checked
                                ? 'bg-royal-50 border-royal-800 text-royal-900'
                                : 'border-slate-200 text-slate-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCourse(c.id)}
                            />
                            <span className="truncate">{c.shortTitle || c.title}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                  <label className="block">
                    <span className="font-medium text-slate-700">
                      Teaching Schedule &amp; Availability
                    </span>
                    <textarea
                      rows={2}
                      value={form.availability}
                      onChange={(e) => setForm({ ...form, availability: e.target.value })}
                      placeholder="e.g. Mon–Fri 4:00pm–8:00pm WAT, Sat 9:00am–1:00pm WAT"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  {nonArchivedStudents.length > 0 && (
                    <div>
                      <span className="font-medium text-slate-700 block mb-1.5">
                        Assigned Students (Optional)
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 border border-slate-200 rounded-md bg-slate-50/50">
                        {nonArchivedStudents.map((s) => {
                          const checked = form.assignedStudentIds.includes(s.id);
                          return (
                            <label
                              key={s.id}
                              className={`flex items-center gap-2 px-2.5 py-1.5 border rounded cursor-pointer text-[11px] ${
                                checked
                                  ? 'bg-royal-50 border-royal-800 text-royal-900'
                                  : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleStudent(s.id)}
                              />
                              <span className="truncate">
                                {s.fullName} ({s.accountId})
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <label className="block">
                    <span className="font-medium text-slate-700">Administrative Notes</span>
                    <textarea
                      rows={2}
                      value={form.administrativeNotes}
                      onChange={(e) => setForm({ ...form, administrativeNotes: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                </div>
              </div>

              {!editingTutor && (
                <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 space-y-1.5">
                  <label className="block">
                    <span className="font-medium text-slate-700">Initial Account Status</span>
                    <select
                      value={form.initialStatus}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          initialStatus: e.target.value as 'Unverified' | 'Invited',
                        })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                    >
                      <option value="Unverified">Unverified (Default)</option>
                      <option value="Invited">Invited (Prepared for Stage 4 email delivery)</option>
                    </select>
                  </label>
                  <p className="text-[11px] text-slate-500">
                    No email invitation or OTP is sent in Stage 3. Accounts remain inactive for portal login until activated.
                  </p>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingTutor ? 'Save Changes' : 'Create Tutor Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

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
  ManagedParentRecord,
  ManagedStudentRecord,
  ManagedTutorRecord,
  STUDENT_ACADEMIC_STATUSES,
  StudentAcademicStatus,
  StudentParentLinkRecord,
} from '../../../types/accounts';
import {
  archiveAccount,
  createAccountLink,
  createStudent,
  fetchAccountLinks,
  fetchParents,
  fetchStudents,
  fetchTutors,
  permanentDeleteAccount,
  removeAccountLink,
  restoreAccount,
  updateAccountLink,
  updateAccountStatus,
  updateStudent,
} from '../../../utils/accountsApi';
import { EmptyState } from '../../common/UiPrimitives';
import {
  AcademicStatusText,
  AccountStatusText,
  PhotoUploadField,
  formatDateOnly,
} from './AccountUi';
import { StudentProfileView } from './StudentProfileView';
import { InvitationManagementPanel } from './InvitationManagementPanel';
import type { StudentPrefillFromApplication } from '../../../types/admissions';
import { linkStudentToApplication } from '../../../utils/admissionsApi';

interface StudentFormState {
  fullName: string;
  dateOfBirth: string;
  gender: '' | 'Male' | 'Female' | 'Prefer not to say';
  nationality: string;
  country: string;
  stateCity: string;
  residentialAddress: string;
  email: string;
  phone: string;
  whatsapp: string;
  photoUrl: string;
  academicStatus: StudentAcademicStatus;
  enrolmentDate: string;
  selectedCourseIds: string[];
  learningFormat: '' | 'Online' | 'Physical' | 'Hybrid';
  classArrangement: '' | 'Individual' | 'Group' | 'Both';
  assignedTutorId: string;
  preferredSchedule: string;
  previousQuranExperience: string;
  memorizationLevel: string;
  islamicEducationBackground: string;
  learningGoals: string;
  academicNotes: string;
  sponsorshipType: ManagedStudentRecord['sponsorship']['type'];
  sponsorName: string;
  sponsorContact: string;
  sponsorshipNotes: string;
  initialStatus: 'Unverified' | 'Invited';
}

const emptyStudentForm = (): StudentFormState => ({
  fullName: '',
  dateOfBirth: '',
  gender: '',
  nationality: '',
  country: '',
  stateCity: '',
  residentialAddress: '',
  email: '',
  phone: '',
  whatsapp: '',
  photoUrl: '',
  academicStatus: 'Pending Placement',
  enrolmentDate: new Date().toISOString().slice(0, 10),
  selectedCourseIds: [],
  learningFormat: '',
  classArrangement: '',
  assignedTutorId: '',
  preferredSchedule: '',
  previousQuranExperience: '',
  memorizationLevel: '',
  islamicEducationBackground: '',
  learningGoals: '',
  academicNotes: '',
  sponsorshipType: 'Not Specified',
  sponsorName: '',
  sponsorContact: '',
  sponsorshipNotes: '',
  initialStatus: 'Unverified',
});

const toFormState = (s: ManagedStudentRecord): StudentFormState => ({
  fullName: s.fullName,
  dateOfBirth: s.dateOfBirth,
  gender: s.gender,
  nationality: s.nationality,
  country: s.country,
  stateCity: s.stateCity,
  residentialAddress: s.residentialAddress,
  email: s.email,
  phone: s.phone,
  whatsapp: s.whatsapp,
  photoUrl: s.photoUrl,
  academicStatus: s.academicStatus,
  enrolmentDate: s.enrolmentDate,
  selectedCourseIds: s.selectedCourseIds,
  learningFormat: s.learningFormat,
  classArrangement: s.classArrangement,
  assignedTutorId: s.assignedTutorId || '',
  preferredSchedule: s.preferredSchedule,
  previousQuranExperience: s.previousQuranExperience,
  memorizationLevel: s.memorizationLevel,
  islamicEducationBackground: s.islamicEducationBackground,
  learningGoals: s.learningGoals,
  academicNotes: s.academicNotes,
  sponsorshipType: s.sponsorship?.type || 'Not Specified',
  sponsorName: s.sponsorship?.sponsorName || '',
  sponsorContact: s.sponsorship?.sponsorContact || '',
  sponsorshipNotes: s.sponsorship?.notes || '',
  initialStatus: s.accountStatus === 'Invited' ? 'Invited' : 'Unverified',
});

interface StudentManagementViewProps {
  prefillFromApplication?: StudentPrefillFromApplication | null;
  onClearPrefill?: () => void;
}

export function StudentManagementView({
  prefillFromApplication,
  onClearPrefill,
}: StudentManagementViewProps = {}) {
  const { adminAuthToken, publishedContent } = useCms();
  const { showToast } = useInstitute();
  const courses = publishedContent.courses.items;

  const [students, setStudents] = useState<ManagedStudentRecord[]>([]);
  const [parents, setParents] = useState<ManagedParentRecord[]>([]);
  const [tutors, setTutors] = useState<ManagedTutorRecord[]>([]);
  const [links, setLinks] = useState<StudentParentLinkRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'active' | 'archived' | 'invitations'>('active');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ManagedAccountStatus>('All');
  const [courseFilter, setCourseFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<ManagedStudentRecord | null>(null);
  const [linkedAppContext, setLinkedAppContext] = useState<{
    applicationId: string;
    referenceCode: string;
  } | null>(null);
  const [form, setForm] = useState<StudentFormState>(emptyStudentForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [stuRes, parRes, tutRes, lnkRes] = await Promise.all([
      fetchStudents(adminAuthToken),
      fetchParents(adminAuthToken),
      fetchTutors(adminAuthToken),
      fetchAccountLinks(adminAuthToken),
    ]);
    if (!stuRes.ok) {
      setLoadError(stuRes.error || 'Could not load student accounts.');
    } else {
      setStudents(stuRes.items);
    }
    if (parRes.ok) setParents(parRes.items);
    if (tutRes.ok) setTutors(tutRes.items);
    if (lnkRes.ok) setLinks(lnkRes.items);
    setLoading(false);
  }, [adminAuthToken]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!prefillFromApplication) return;
    const base = emptyStudentForm();
    const mappedGender: StudentFormState['gender'] =
      prefillFromApplication.gender === 'Male' ||
      prefillFromApplication.gender === 'Female' ||
      prefillFromApplication.gender === 'Prefer not to say'
        ? prefillFromApplication.gender
        : '';
    const mappedFormat: StudentFormState['learningFormat'] =
      prefillFromApplication.preferredFormat === 'Online' ||
      prefillFromApplication.preferredFormat === 'Physical' ||
      prefillFromApplication.preferredFormat === 'Hybrid'
        ? prefillFromApplication.preferredFormat
        : '';
    const mappedMode: StudentFormState['classArrangement'] =
      prefillFromApplication.preferredMode === 'Individual' ||
      prefillFromApplication.preferredMode === 'Group'
        ? prefillFromApplication.preferredMode
        : '';
    setEditingStudent(null);
    setSelectedId(null);
    setForm({
      ...base,
      fullName: prefillFromApplication.fullName || '',
      dateOfBirth: prefillFromApplication.dateOfBirth || '',
      gender: mappedGender,
      nationality: prefillFromApplication.nationality || '',
      country: prefillFromApplication.country || '',
      stateCity: prefillFromApplication.stateAndCity || '',
      residentialAddress: prefillFromApplication.residentialAddress || '',
      email: prefillFromApplication.email || '',
      phone: prefillFromApplication.phone || '',
      whatsapp: prefillFromApplication.whatsapp || '',
      selectedCourseIds: prefillFromApplication.selectedCourseIds || [],
      learningFormat: mappedFormat,
      classArrangement: mappedMode,
      previousQuranExperience: prefillFromApplication.previousQuranExperience || '',
      memorizationLevel: prefillFromApplication.currentMemorizationLevel || '',
      learningGoals: prefillFromApplication.learningGoals || '',
      academicNotes: `Transferred for review from approved application ${prefillFromApplication.referenceCode}.`,
      sponsorName: prefillFromApplication.sponsorship?.sponsorName || '',
      sponsorContact: [
        prefillFromApplication.sponsorship?.sponsorEmail,
        prefillFromApplication.sponsorship?.sponsorPhone,
      ]
        .filter(Boolean)
        .join(' / '),
    });
    setLinkedAppContext({
      applicationId: prefillFromApplication.applicationId,
      referenceCode: prefillFromApplication.referenceCode,
    });
    setFormError(null);
    setModalOpen(true);
    onClearPrefill?.();
  }, [prefillFromApplication, onClearPrefill]);

  const activeCount = students.filter((s) => s.accountStatus !== 'Archived').length;
  const archivedCount = students.filter((s) => s.accountStatus === 'Archived').length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const isArchived = s.accountStatus === 'Archived';
      if (viewMode === 'active' && isArchived) return false;
      if (viewMode === 'archived' && !isArchived) return false;
      if (viewMode === 'active' && statusFilter !== 'All' && s.accountStatus !== statusFilter) {
        return false;
      }
      if (courseFilter !== 'All' && !s.selectedCourseIds.includes(courseFilter)) {
        return false;
      }
      if (dateFilter && s.enrolmentDate !== dateFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.accountId.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q)
      );
    });
  }, [students, viewMode, search, statusFilter, courseFilter, dateFilter]);

  const selectedStudent = students.find((s) => s.id === selectedId) ?? null;

  const openCreateModal = () => {
    setEditingStudent(null);
    setForm(emptyStudentForm());
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (student: ManagedStudentRecord) => {
    setEditingStudent(student);
    setForm(toFormState(student));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      setFormError('Student full name is required.');
      return;
    }
    setFormError(null);
    setSaving(true);
    const payload = {
      fullName: form.fullName.trim(),
      dateOfBirth: form.dateOfBirth,
      gender: form.gender,
      nationality: form.nationality.trim(),
      country: form.country.trim(),
      stateCity: form.stateCity.trim(),
      residentialAddress: form.residentialAddress.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      whatsapp: form.whatsapp.trim(),
      photoUrl: form.photoUrl,
      academicStatus: form.academicStatus,
      enrolmentDate: form.enrolmentDate,
      selectedCourseIds: form.selectedCourseIds,
      learningFormat: form.learningFormat,
      classArrangement: form.classArrangement,
      assignedTutorId: form.assignedTutorId || null,
      preferredSchedule: form.preferredSchedule.trim(),
      previousQuranExperience: form.previousQuranExperience.trim(),
      memorizationLevel: form.memorizationLevel.trim(),
      islamicEducationBackground: form.islamicEducationBackground.trim(),
      learningGoals: form.learningGoals.trim(),
      academicNotes: form.academicNotes.trim(),
      sponsorship: {
        type: form.sponsorshipType,
        sponsorName: form.sponsorName.trim(),
        sponsorContact: form.sponsorContact.trim(),
        notes: form.sponsorshipNotes.trim(),
      },
      initialStatus: form.initialStatus,
    };

    const res = editingStudent
      ? await updateStudent(adminAuthToken, editingStudent.id, payload)
      : await createStudent(adminAuthToken, payload);

    setSaving(false);
    if (!res.ok) {
      setFormError(res.error || 'Could not save student account.');
      return;
    }
    if (!editingStudent && linkedAppContext && adminAuthToken) {
      await linkStudentToApplication(
        adminAuthToken,
        linkedAppContext.applicationId,
        res.item.accountId
      );
      setLinkedAppContext(null);
    }
    setModalOpen(false);
    await loadAll();
    if (!editingStudent) {
      showToast(`Student account created (${res.item.accountId}) as ${res.item.accountStatus}.`);
    } else {
      showToast(`Updated profile for ${res.item.fullName}.`);
    }
  };

  const toggleCourse = (courseId: string) => {
    setForm((prev) => ({
      ...prev,
      selectedCourseIds: prev.selectedCourseIds.includes(courseId)
        ? prev.selectedCourseIds.filter((id) => id !== courseId)
        : [...prev.selectedCourseIds, courseId],
    }));
  };

  return (
    <div className="space-y-6">
      {selectedStudent ? (
        <StudentProfileView
          student={selectedStudent}
          parents={parents}
          tutors={tutors}
          links={links}
          onBack={() => setSelectedId(null)}
          onEdit={() => openEditModal(selectedStudent)}
          onUpdateStatus={async (nextStatus, reason) => {
            const res = await updateAccountStatus<ManagedStudentRecord>(
              adminAuthToken,
              'students',
              selectedStudent.id,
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
            const res = await archiveAccount<ManagedStudentRecord>(
              adminAuthToken,
              'students',
              selectedStudent.id
            );
            if (!res.ok) {
              showToast(res.error || 'Could not archive student.');
              return;
            }
            await loadAll();
            showToast(`Archived ${selectedStudent.fullName}.`);
          }}
          onRestore={async () => {
            const res = await restoreAccount<ManagedStudentRecord>(
              adminAuthToken,
              'students',
              selectedStudent.id
            );
            if (!res.ok) {
              showToast(res.error || 'Could not restore student.');
              return;
            }
            await loadAll();
            showToast(`Restored ${selectedStudent.fullName}.`);
          }}
          onPermanentDelete={async () => {
            const res = await permanentDeleteAccount(
              adminAuthToken,
              'students',
              selectedStudent.id
            );
            if (!res.ok) {
              showToast(res.error || 'Could not delete student.');
              return;
            }
            setSelectedId(null);
            await loadAll();
            showToast('Archived student account permanently deleted.');
          }}
          onCreateLink={async (payload) => {
            const res = await createAccountLink(adminAuthToken, {
              studentId: selectedStudent.id,
              ...payload,
            });
            if (!res.ok) {
              showToast(res.error || 'Could not create link.');
              return;
            }
            await loadAll();
            showToast('Parent/guardian relationship recorded.');
          }}
          onUpdateLinkStatus={async (linkId, status) => {
            const res = await updateAccountLink(adminAuthToken, linkId, { status });
            if (!res.ok) {
              showToast(res.error || 'Could not update relationship.');
              return;
            }
            await loadAll();
            showToast(`Relationship updated to ${status}.`);
          }}
          onRemoveLink={async (linkId) => {
            const res = await removeAccountLink(adminAuthToken, linkId);
            if (!res.ok) {
              showToast(res.error || 'Could not remove link.');
              return;
            }
            await loadAll();
            showToast('Authorised link removed.');
          }}
        />
      ) : (
        <>
          {/* Heading */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-royal-800">Account Management · Students</p>
              <h1 className="font-serif text-3xl font-semibold text-[#0F1E36]">
                Student Management
              </h1>
              <p className="text-xs text-slate-600">
                Create and manage independent student accounts. Parent or guardian accounts are strictly optional and never auto-created.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 text-gold-400" />
              Create Student Account
            </button>
          </div>

          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-royal-50/70 border border-royal-100 text-xs text-royal-900">
            <Info className="w-4 h-4 text-royal-800 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              New accounts start as <strong>Unverified</strong> or <strong>Invited</strong> (never auto-activated). Email OTP verification and invitation delivery will be enabled in Stage 4.
            </p>
          </div>

          {/* Active / Archived Tabs + Filters */}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, ID, email, phone..."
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
                <option value="All">All Courses</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by enrolment date"
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
              />
            </div>
          </div>

          {/* Records Table or Stage 4 Invitation Management */}
          {viewMode === 'invitations' ? (
            <InvitationManagementPanel categoryFilter="students" />
          ) : loading ? (
            <div className="bg-white border border-slate-200 rounded-lg p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
              Loading student accounts...
            </div>
          ) : loadError ? (
            <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {loadError}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              title={
                viewMode === 'archived'
                  ? 'No archived student accounts'
                  : students.length === 0
                  ? 'No student accounts created yet'
                  : 'No students matched your filters'
              }
              description={
                viewMode === 'archived'
                  ? 'Accounts archived from active listings will appear here with restore options.'
                  : students.length === 0
                  ? 'Create your first independent student account using the button above. No imaginary student records are preloaded.'
                  : 'Try adjusting your search query, status, course, or enrolment date filter.'
              }
              actionLabel={
                viewMode === 'active' && students.length === 0
                  ? 'Create Student Account'
                  : undefined
              }
              onAction={
                viewMode === 'active' && students.length === 0 ? openCreateModal : undefined
              }
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Student</th>
                      <th className="py-3 px-4 font-semibold">Contact</th>
                      <th className="py-3 px-4 font-semibold">Courses</th>
                      <th className="py-3 px-4 font-semibold">Enrolment</th>
                      <th className="py-3 px-4 font-semibold">Academic</th>
                      <th className="py-3 px-4 font-semibold">Account Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-semibold text-[#0F1E36]">{s.fullName}</p>
                          <p className="text-[11px] font-mono text-royal-800">{s.accountId}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-slate-700">{s.email || 'No email'}</p>
                          <p className="text-[11px] font-mono text-slate-500">
                            {s.phone || 'No phone'}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                          {s.selectedCourseIds.length} selected
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {formatDateOnly(s.enrolmentDate)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <AcademicStatusText status={s.academicStatus} />
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <AccountStatusText status={s.accountStatus} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedId(s.id)}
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

      {/* Create / Edit Student Modal */}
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
                  {editingStudent ? `Edit Student — ${editingStudent.accountId}` : 'Create Student Account'}
                </h2>
                <p className="text-xs text-slate-500">
                  Only Full Name is required to begin. Parent/guardian details are optional and managed separately.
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

            <form
              onSubmit={handleSaveForm}
              className="p-6 space-y-6 overflow-y-auto flex-1 text-xs"
            >
              {formError && (
                <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 font-medium">
                  {formError}
                </div>
              )}

              {linkedAppContext && !editingStudent && (
                <div className="p-3 rounded bg-royal-50 border border-royal-200 text-royal-900">
                  Pre-filled from approved admission application{' '}
                  <span className="font-mono font-semibold">{linkedAppContext.referenceCode}</span>.
                  Review every detail below before saving; the created Student ID will be linked automatically back to this application.
                </div>
              )}

              {/* Personal Info */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-royal-800 border-b border-slate-100 pb-2">
                  Personal Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block sm:col-span-2">
                    <span className="font-medium text-slate-700">Full Name *</span>
                    <input
                      type="text"
                      required
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder="Student's full legal name"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Date of Birth</span>
                    <input
                      type="date"
                      value={form.dateOfBirth}
                      onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Gender</span>
                    <select
                      value={form.gender}
                      onChange={(e) =>
                        setForm({ ...form, gender: e.target.value as StudentFormState['gender'] })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                    >
                      <option value="">Select gender...</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Email Address</span>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="student@example.com"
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
                  <label className="block">
                    <span className="font-medium text-slate-700">Nationality</span>
                    <input
                      type="text"
                      value={form.nationality}
                      onChange={(e) => setForm({ ...form, nationality: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Country</span>
                    <input
                      type="text"
                      value={form.country}
                      onChange={(e) => setForm({ ...form, country: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">State &amp; City</span>
                    <input
                      type="text"
                      value={form.stateCity}
                      onChange={(e) => setForm({ ...form, stateCity: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="font-medium text-slate-700">Residential Address</span>
                    <input
                      type="text"
                      value={form.residentialAddress}
                      onChange={(e) => setForm({ ...form, residentialAddress: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <div className="sm:col-span-2">
                    <PhotoUploadField
                      value={form.photoUrl}
                      onChange={(photoUrl) => setForm({ ...form, photoUrl })}
                    />
                  </div>
                </div>
              </div>

              {/* Academic & Enrolment */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-royal-800 border-b border-slate-100 pb-2">
                  Academic &amp; Enrolment Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block">
                    <span className="font-medium text-slate-700">Enrolment Date</span>
                    <input
                      type="date"
                      value={form.enrolmentDate}
                      onChange={(e) => setForm({ ...form, enrolmentDate: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Academic Status</span>
                    <select
                      value={form.academicStatus}
                      onChange={(e) =>
                        setForm({ ...form, academicStatus: e.target.value as StudentAcademicStatus })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                    >
                      {STUDENT_ACADEMIC_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Learning Format</span>
                    <select
                      value={form.learningFormat}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          learningFormat: e.target.value as StudentFormState['learningFormat'],
                        })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                    >
                      <option value="">Select format...</option>
                      <option value="Online">Online</option>
                      <option value="Physical">Physical</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Class Arrangement</span>
                    <select
                      value={form.classArrangement}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          classArrangement: e.target.value as StudentFormState['classArrangement'],
                        })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                    >
                      <option value="">Select arrangement...</option>
                      <option value="Individual">Individual</option>
                      <option value="Group">Group</option>
                      <option value="Both">Both</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Assigned Tutor (Optional)</span>
                    <select
                      value={form.assignedTutorId}
                      onChange={(e) => setForm({ ...form, assignedTutorId: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                    >
                      <option value="">Unassigned</option>
                      {tutors
                        .filter((t) => t.accountStatus !== 'Archived')
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.fullName} ({t.accountId})
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Preferred Days &amp; Times</span>
                    <input
                      type="text"
                      value={form.preferredSchedule}
                      onChange={(e) => setForm({ ...form, preferredSchedule: e.target.value })}
                      placeholder="e.g. Mon/Wed/Fri evenings"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <div className="sm:col-span-2">
                    <span className="font-medium text-slate-700 block mb-1.5">Selected Courses</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {courses.map((c) => {
                        const checked = form.selectedCourseIds.includes(c.id);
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
                    <span className="font-medium text-slate-700">Memorisation Level</span>
                    <input
                      type="text"
                      value={form.memorizationLevel}
                      onChange={(e) => setForm({ ...form, memorizationLevel: e.target.value })}
                      placeholder="e.g. Juz 'Amma, 3 Ajza', Beginner"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Previous Qur'anic Experience</span>
                    <input
                      type="text"
                      value={form.previousQuranExperience}
                      onChange={(e) =>
                        setForm({ ...form, previousQuranExperience: e.target.value })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="font-medium text-slate-700">Islamic Education Background</span>
                    <input
                      type="text"
                      value={form.islamicEducationBackground}
                      onChange={(e) =>
                        setForm({ ...form, islamicEducationBackground: e.target.value })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="font-medium text-slate-700">Learning Goals</span>
                    <textarea
                      rows={2}
                      value={form.learningGoals}
                      onChange={(e) => setForm({ ...form, learningGoals: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="font-medium text-slate-700">Additional Academic Notes</span>
                    <textarea
                      rows={2}
                      value={form.academicNotes}
                      onChange={(e) => setForm({ ...form, academicNotes: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                </div>
              </div>

              {/* Optional Sponsorship (Strictly Separate from Parent Account) */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-royal-800 border-b border-slate-100 pb-2">
                  Sponsorship Arrangement (Optional &amp; Separate from Guardianship)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block">
                    <span className="font-medium text-slate-700">Funding Type</span>
                    <select
                      value={form.sponsorshipType}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          sponsorshipType: e.target.value as StudentFormState['sponsorshipType'],
                        })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                    >
                      <option value="Not Specified">Not Specified</option>
                      <option value="Self-Funded">Self-Funded</option>
                      <option value="Parent/Guardian">Parent/Guardian</option>
                      <option value="Relative">Relative</option>
                      <option value="Organisation">Organisation</option>
                      <option value="Other">Other</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Sponsor Name (Optional)</span>
                    <input
                      type="text"
                      value={form.sponsorName}
                      onChange={(e) => setForm({ ...form, sponsorName: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="font-medium text-slate-700">Sponsor Contact / Notes</span>
                    <input
                      type="text"
                      value={form.sponsorContact}
                      onChange={(e) => setForm({ ...form, sponsorContact: e.target.value })}
                      placeholder="Contact details (does not grant parent portal access)"
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                </div>
              </div>

              {!editingStudent && (
                <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-2">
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
                    No email invitation or OTP is sent in Stage 3. Accounts remain inactive for portal login until verified/activated.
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
                  {saving
                    ? 'Saving...'
                    : editingStudent
                    ? 'Save Changes'
                    : 'Create Student Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

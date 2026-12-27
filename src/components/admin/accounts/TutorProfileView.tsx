import { useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Edit3,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import {
  ManagedAccountStatus,
  ManagedStudentRecord,
  ManagedTutorRecord,
  canAccountAccessPortal,
} from '../../../types/accounts';
import { useCms } from '../../../context/CmsContext';
import { ConfirmDialog } from '../../common/UiPrimitives';
import {
  AcademicStatusText,
  AccountStatusText,
  PermanentDeleteModal,
  ProfileField,
  ProfileSectionCard,
  StatusActionModal,
  formatDateOnly,
  formatDateTime,
} from './AccountUi';

interface TutorProfileViewProps {
  tutor: ManagedTutorRecord;
  students: ManagedStudentRecord[];
  onBack: () => void;
  onEdit: () => void;
  onUpdateStatus: (
    nextStatus: Exclude<ManagedAccountStatus, 'Archived'>,
    reason?: string
  ) => Promise<void>;
  onArchive: () => Promise<void>;
  onRestore: () => Promise<void>;
  onPermanentDelete: () => Promise<void>;
  onUpdateAssignedStudents: (studentIds: string[]) => Promise<void>;
}

export function TutorProfileView({
  tutor,
  students,
  onBack,
  onEdit,
  onUpdateStatus,
  onArchive,
  onRestore,
  onPermanentDelete,
  onUpdateAssignedStudents,
}: TutorProfileViewProps) {
  const { publishedContent } = useCms();
  const courses = publishedContent.courses.items;

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [studentToAdd, setStudentToAdd] = useState('');
  const [updatingRoster, setUpdatingRoster] = useState(false);

  const isArchived = tutor.accountStatus === 'Archived';
  const portalAccess = canAccountAccessPortal(tutor.accountStatus);

  const teachableCourseNames = tutor.teachableCourseIds.map((cid) => {
    const found = courses.find((c) => c.id === cid);
    return found ? `${found.title} (${found.code})` : cid;
  });

  const assignedStudents = tutor.assignedStudentIds
    .map((sid) => students.find((s) => s.id === sid))
    .filter((s): s is ManagedStudentRecord => Boolean(s));

  const unassignedStudents = students.filter(
    (s) => s.accountStatus !== 'Archived' && !tutor.assignedStudentIds.includes(s.id)
  );

  const handleAddStudent = async () => {
    if (!studentToAdd) return;
    setUpdatingRoster(true);
    try {
      await onUpdateAssignedStudents([...tutor.assignedStudentIds, studentToAdd]);
      setStudentToAdd('');
    } finally {
      setUpdatingRoster(false);
    }
  };

  const handleRemoveStudent = async (studentId: string) => {
    setUpdatingRoster(true);
    try {
      await onUpdateAssignedStudents(tutor.assignedStudentIds.filter((id) => id !== studentId));
    } finally {
      setUpdatingRoster(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-royal-800 hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Tutor Management
        </button>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-full bg-royal-900 text-gold-400 border border-gold-400/30 flex items-center justify-center shrink-0 text-xl font-serif font-semibold">
              {tutor.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="font-mono text-royal-800 font-semibold">{tutor.accountId}</span>
                <span className="text-slate-300">·</span>
                <AccountStatusText status={tutor.accountStatus} />
                <span className="text-slate-300">·</span>
                <span className="text-slate-600 tabular-nums">
                  {assignedStudents.length} assigned student{assignedStudents.length === 1 ? '' : 's'}
                </span>
              </div>
              <h1 className="font-serif text-3xl font-semibold text-[#0F1E36] truncate">
                {tutor.fullName}
              </h1>
              <p className="text-xs text-slate-500">
                Portal Access:{' '}
                <strong className={portalAccess ? 'text-emerald-800' : 'text-slate-700'}>
                  {portalAccess ? 'Permitted' : 'Blocked until Active'}
                </strong>{' '}
                · Email verification pending (Stage 4)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit Profile
            </button>
            {!isArchived ? (
              <>
                <button
                  type="button"
                  onClick={() => setStatusModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Change Status
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmArchive(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-amber-300 text-amber-800 bg-amber-50 rounded-md hover:bg-amber-100 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" />
                  Archive
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmRestore(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restore Account
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-rose-200 text-rose-700 bg-rose-50 rounded-md hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Permanently
                </button>
              </>
            )}
          </div>
        </div>

        {tutor.suspensionInfo && tutor.accountStatus === 'Suspended' && (
          <div className="p-4 rounded-md bg-rose-50 border border-rose-200 flex items-start gap-3 text-xs text-rose-900">
            <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">Account Suspended — Portal Access Blocked</p>
              <p>Reason: {tutor.suspensionInfo.reason}</p>
              <p className="font-mono text-[11px] text-rose-800/80">
                Suspended by {tutor.suspensionInfo.suspendedBy} on{' '}
                {formatDateTime(tutor.suspensionInfo.suspendedAt)}
              </p>
            </div>
          </div>
        )}

        {tutor.archivedInfo && isArchived && (
          <div className="p-4 rounded-md bg-slate-100 border border-slate-300 text-xs text-slate-700 space-y-1">
            <p className="font-semibold text-[#0F1E36]">Archived Account (Soft Deleted)</p>
            <p>
              Archived on {formatDateTime(tutor.archivedInfo.archivedAt)} by{' '}
              {tutor.archivedInfo.archivedBy}. Previous status:{' '}
              <strong>{tutor.archivedInfo.previousStatus}</strong>.
            </p>
          </div>
        )}
      </div>

      {/* Personal & Account Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ProfileSectionCard title="Contact & Qualifications">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ProfileField label="Full Name" value={tutor.fullName} />
            <ProfileField label="Employment Date" value={formatDateOnly(tutor.employmentDate)} mono />
            <ProfileField label="Email Address" value={tutor.email} />
            <ProfileField label="Phone Number" value={tutor.phone} mono />
            <ProfileField label="WhatsApp Number" value={tutor.whatsapp} mono />
            <div className="sm:col-span-2">
              <ProfileField label="Address" value={tutor.address} />
            </div>
            <div className="sm:col-span-2">
              <ProfileField label="Qualifications & Ijazah" value={tutor.qualifications} />
            </div>
          </div>
        </ProfileSectionCard>

        <ProfileSectionCard
          title="Account Information"
          subtitle="Tutor access is controlled independently from student and parent accounts."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ProfileField label="Unique Tutor ID" value={tutor.accountId} mono />
            <ProfileField label="Role" value="Tutor / Instructor" />
            <div className="space-y-0.5">
              <p className="text-[11px] text-slate-500">Account Status</p>
              <AccountStatusText status={tutor.accountStatus} />
            </div>
            <ProfileField label="Portal Access" value={portalAccess ? 'Permitted' : 'Blocked'} />
            <ProfileField label="Created On" value={formatDateTime(tutor.createdAt)} mono />
            <ProfileField label="Last Updated" value={formatDateTime(tutor.updatedAt)} mono />
            <ProfileField label="Created By" value={tutor.createdBy} />
            <ProfileField label="Email Verification" value="Pending Stage 4 OTP" />
          </div>
        </ProfileSectionCard>
      </div>

      {/* Specialisations, Courses & Availability */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ProfileSectionCard
          title="Specialisations & Assigned Courses"
          subtitle="Subjects and official programmes this tutor is approved to teach."
        >
          <div className="space-y-4">
            <div>
              <p className="text-[11px] text-slate-500 mb-1">Specialisations</p>
              {tutor.specialisations.length === 0 ? (
                <p className="text-xs text-slate-600">No specialisations recorded.</p>
              ) : (
                <p className="text-xs font-medium text-[#0F1E36]">
                  {tutor.specialisations.join(' · ')}
                </p>
              )}
            </div>
            <div className="pt-3 border-t border-slate-100">
              <p className="text-[11px] text-slate-500 mb-1">Teachable Courses</p>
              {teachableCourseNames.length === 0 ? (
                <p className="text-xs text-slate-600">No courses assigned yet.</p>
              ) : (
                <ul className="space-y-1 text-xs font-medium text-royal-900 list-disc list-inside">
                  {teachableCourseNames.map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </ProfileSectionCard>

        <ProfileSectionCard
          title="Teaching Schedule & Availability"
          subtitle="Preferred teaching hours recorded for future Timetable scheduling."
        >
          <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
            {tutor.availability?.trim()
              ? tutor.availability
              : 'No availability window recorded yet.'}
          </p>
        </ProfileSectionCard>
      </div>

      {/* Assigned Students Roster (Bidirectionally synced) */}
      <ProfileSectionCard
        title="Assigned Students"
        subtitle="Updating this roster automatically updates each student's Assigned Tutor field."
      >
        <div className="space-y-4">
          {!isArchived && (
            <div className="flex flex-col sm:flex-row gap-2.5 p-3.5 rounded-md bg-slate-50 border border-slate-200">
              <select
                value={studentToAdd}
                onChange={(e) => setStudentToAdd(e.target.value)}
                className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded"
              >
                <option value="">Select a student to assign to {tutor.fullName}...</option>
                {unassignedStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.accountId})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!studentToAdd || updatingRoster}
                onClick={handleAddStudent}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-royal-900 text-white rounded hover:bg-royal-800 disabled:opacity-40 cursor-pointer shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Assign Student
              </button>
            </div>
          )}

          {assignedStudents.length === 0 ? (
            <p className="text-xs text-slate-500">
              No students are currently assigned to this tutor.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
              {assignedStudents.map((s) => (
                <div
                  key={s.id}
                  className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#0F1E36]">
                      {s.fullName}{' '}
                      <span className="font-mono font-normal text-royal-800">({s.accountId})</span>
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                      <AcademicStatusText status={s.academicStatus} />
                      <span>·</span>
                      <span>{s.learningFormat || 'Format unspecified'}</span>
                    </div>
                  </div>
                  {!isArchived && (
                    <button
                      type="button"
                      disabled={updatingRoster}
                      onClick={() => handleRemoveStudent(s.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-rose-200 text-rose-700 bg-rose-50 rounded hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                    >
                      <UserMinus className="w-3 h-3" />
                      Unassign
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </ProfileSectionCard>

      {/* Administrative Notes */}
      <ProfileSectionCard title="Administrative Notes">
        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
          {tutor.administrativeNotes?.trim()
            ? tutor.administrativeNotes
            : 'No additional notes recorded.'}
        </p>
      </ProfileSectionCard>

      <StatusActionModal
        open={statusModalOpen}
        accountName={`${tutor.fullName} (${tutor.accountId})`}
        currentStatus={tutor.accountStatus}
        onClose={() => setStatusModalOpen(false)}
        onConfirm={onUpdateStatus}
      />

      <ConfirmDialog
        open={confirmArchive}
        title={`Archive ${tutor.fullName}?`}
        description="This removes the tutor from active listings while preserving course and assignment history. You can restore the account anytime."
        confirmLabel="Archive Account"
        onCancel={() => setConfirmArchive(false)}
        onConfirm={async () => {
          setConfirmArchive(false);
          await onArchive();
        }}
      />

      <ConfirmDialog
        open={confirmRestore}
        title={`Restore ${tutor.fullName}?`}
        description="This restores the tutor account back to active listings using its previous status."
        confirmLabel="Restore Account"
        onCancel={() => setConfirmRestore(false)}
        onConfirm={async () => {
          setConfirmRestore(false);
          await onRestore();
        }}
      />

      <PermanentDeleteModal
        open={deleteModalOpen}
        accountName={tutor.fullName}
        accountId={tutor.accountId}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={onPermanentDelete}
      />
    </div>
  );
}

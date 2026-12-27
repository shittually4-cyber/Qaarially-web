import { useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Edit3,
  Link2,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Unlink,
  UserCheck,
} from 'lucide-react';
import {
  LinkPermissions,
  ManagedAccountStatus,
  ManagedParentRecord,
  ManagedStudentRecord,
  ManagedTutorRecord,
  StudentParentLinkRecord,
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

interface StudentProfileViewProps {
  student: ManagedStudentRecord;
  parents: ManagedParentRecord[];
  tutors: ManagedTutorRecord[];
  links: StudentParentLinkRecord[];
  onBack: () => void;
  onEdit: () => void;
  onUpdateStatus: (
    nextStatus: Exclude<ManagedAccountStatus, 'Archived'>,
    reason?: string
  ) => Promise<void>;
  onArchive: () => Promise<void>;
  onRestore: () => Promise<void>;
  onPermanentDelete: () => Promise<void>;
  onCreateLink: (payload: {
    parentId: string;
    relationship: string;
    status: 'Pending Approval' | 'Authorised';
    permissions: LinkPermissions;
  }) => Promise<void>;
  onUpdateLinkStatus: (
    linkId: string,
    status: 'Pending Approval' | 'Authorised' | 'Revoked'
  ) => Promise<void>;
  onRemoveLink: (linkId: string) => Promise<void>;
}

export function StudentProfileView({
  student,
  parents,
  tutors,
  links,
  onBack,
  onEdit,
  onUpdateStatus,
  onArchive,
  onRestore,
  onPermanentDelete,
  onCreateLink,
  onUpdateLinkStatus,
  onRemoveLink,
}: StudentProfileViewProps) {
  const { publishedContent } = useCms();
  const courses = publishedContent.courses.items;

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Optional parent link form
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [selectedParentId, setSelectedParentId] = useState('');
  const [relationship, setRelationship] = useState('Parent / Guardian');
  const [linkStatus, setLinkStatus] = useState<'Authorised' | 'Pending Approval'>('Authorised');
  const [permissions, setPermissions] = useState<LinkPermissions>({
    viewProgress: true,
    viewAttendance: true,
    viewTimetable: true,
    viewReports: true,
    viewTuition: false,
  });

  const studentLinks = links.filter((l) => l.studentId === student.id);
  const assignedTutor = tutors.find((t) => t.id === student.assignedTutorId) ?? null;
  const availableParents = parents.filter((p) => p.accountStatus !== 'Archived');

  const enrolledCourseNames = student.selectedCourseIds.map((cid) => {
    const found = courses.find((c) => c.id === cid);
    return found ? `${found.title} (${found.code})` : cid;
  });

  const isArchived = student.accountStatus === 'Archived';
  const portalAccess = canAccountAccessPortal(student.accountStatus);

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
          Back to Student Management
        </button>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-full bg-royal-900 text-gold-400 border border-gold-400/30 overflow-hidden flex items-center justify-center shrink-0 text-xl font-serif font-semibold">
              {student.photoUrl ? (
                <img
                  src={student.photoUrl}
                  alt={student.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                student.fullName.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="font-mono text-royal-800 font-semibold">{student.accountId}</span>
                <span className="text-slate-300">·</span>
                <AccountStatusText status={student.accountStatus} />
                <span className="text-slate-300">·</span>
                <AcademicStatusText status={student.academicStatus} />
              </div>
              <h1 className="font-serif text-3xl font-semibold text-[#0F1E36] truncate">
                {student.fullName}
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

        {/* Suspension Notice if applicable */}
        {student.suspensionInfo && student.accountStatus === 'Suspended' && (
          <div className="p-4 rounded-md bg-rose-50 border border-rose-200 flex items-start gap-3 text-xs text-rose-900">
            <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">Account Suspended — Portal Access Blocked</p>
              <p>Reason: {student.suspensionInfo.reason}</p>
              <p className="font-mono text-[11px] text-rose-800/80">
                Suspended by {student.suspensionInfo.suspendedBy} on{' '}
                {formatDateTime(student.suspensionInfo.suspendedAt)}
              </p>
            </div>
          </div>
        )}

        {student.archivedInfo && isArchived && (
          <div className="p-4 rounded-md bg-slate-100 border border-slate-300 text-xs text-slate-700 space-y-1">
            <p className="font-semibold text-[#0F1E36]">Archived Account (Soft Deleted)</p>
            <p>
              Archived on {formatDateTime(student.archivedInfo.archivedAt)} by{' '}
              {student.archivedInfo.archivedBy}. Previous status:{' '}
              <strong>{student.archivedInfo.previousStatus}</strong>. All academic records remain preserved.
            </p>
          </div>
        )}
      </div>

      {/* Sections Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ProfileSectionCard title="Personal Information">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ProfileField label="Full Name" value={student.fullName} />
            <ProfileField label="Date of Birth" value={formatDateOnly(student.dateOfBirth)} />
            <ProfileField label="Gender" value={student.gender} />
            <ProfileField label="Nationality" value={student.nationality} />
            <ProfileField label="Country" value={student.country} />
            <ProfileField label="State / City" value={student.stateCity} />
            <ProfileField label="Email Address" value={student.email} />
            <ProfileField label="Phone Number" value={student.phone} mono />
            <ProfileField label="WhatsApp Number" value={student.whatsapp} mono />
            <div className="sm:col-span-2">
              <ProfileField label="Residential Address" value={student.residentialAddress} />
            </div>
          </div>
        </ProfileSectionCard>

        <ProfileSectionCard
          title="Account Information"
          subtitle="Platform access status is independent of academic enrolment."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ProfileField label="Unique Student ID" value={student.accountId} mono />
            <ProfileField label="Role" value="Student (Independent Account)" />
            <div className="space-y-0.5">
              <p className="text-[11px] text-slate-500">Account Status</p>
              <AccountStatusText status={student.accountStatus} />
            </div>
            <div className="space-y-0.5">
              <p className="text-[11px] text-slate-500">Academic Status</p>
              <AcademicStatusText status={student.academicStatus} />
            </div>
            <ProfileField label="Created On" value={formatDateTime(student.createdAt)} mono />
            <ProfileField label="Last Updated" value={formatDateTime(student.updatedAt)} mono />
            <ProfileField label="Created By" value={student.createdBy} />
            <ProfileField label="Email Verification" value="Pending Stage 4 OTP" />
          </div>
        </ProfileSectionCard>
      </div>

      {/* Academic & Enrolment */}
      <ProfileSectionCard title="Academic & Enrolment Information">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <ProfileField label="Enrolment Date" value={formatDateOnly(student.enrolmentDate)} />
          <ProfileField label="Learning Format" value={student.learningFormat} />
          <ProfileField label="Class Arrangement" value={student.classArrangement} />
          <ProfileField
            label="Assigned Tutor"
            value={
              assignedTutor
                ? `${assignedTutor.fullName} (${assignedTutor.accountId})`
                : 'Unassigned'
            }
          />
          <ProfileField label="Preferred Days & Times" value={student.preferredSchedule} />
          <ProfileField label="Memorisation Level" value={student.memorizationLevel} />
          <div className="sm:col-span-2 lg:col-span-3">
            <p className="text-[11px] text-slate-500 mb-1">Selected Courses</p>
            {enrolledCourseNames.length === 0 ? (
              <p className="text-xs text-slate-600">No courses selected yet.</p>
            ) : (
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-royal-900 list-disc list-inside">
                {enrolledCourseNames.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            )}
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <ProfileField
              label="Previous Qur'anic Learning Experience"
              value={student.previousQuranExperience}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <ProfileField
              label="Islamic Education Background"
              value={student.islamicEducationBackground}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <ProfileField label="Learning Goals" value={student.learningGoals} />
          </div>
        </div>
      </ProfileSectionCard>

      {/* Sponsorship & Guardianship (Strictly Separate!) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ProfileSectionCard
          title="Sponsorship & Tuition Arrangement"
          subtitle="Kept strictly separate from Parent/Guardian portal access."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ProfileField label="Funding Type" value={student.sponsorship?.type} />
            <ProfileField label="Sponsor Name" value={student.sponsorship?.sponsorName} />
            <ProfileField label="Sponsor Contact" value={student.sponsorship?.sponsorContact} />
            <div className="sm:col-span-2">
              <ProfileField label="Sponsorship Notes" value={student.sponsorship?.notes} />
            </div>
          </div>
        </ProfileSectionCard>

        <ProfileSectionCard
          title="Authorised Parent/Guardian Links (Optional)"
          subtitle="Independent students do not require a linked parent account."
          action={
            !isArchived && (
              <button
                type="button"
                onClick={() => setShowLinkForm((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold border border-royal-800 text-royal-800 rounded hover:bg-royal-50 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                {showLinkForm ? 'Cancel' : 'Link Parent Account'}
              </button>
            )
          }
        >
          <div className="space-y-4">
            {showLinkForm && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!selectedParentId) return;
                  await onCreateLink({
                    parentId: selectedParentId,
                    relationship: relationship.trim() || 'Parent / Guardian',
                    status: linkStatus,
                    permissions,
                  });
                  setSelectedParentId('');
                  setShowLinkForm(false);
                }}
                className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-3 text-xs"
              >
                <label className="block">
                  <span className="font-medium text-slate-700">Select Parent/Guardian Account</span>
                  <select
                    required
                    value={selectedParentId}
                    onChange={(e) => setSelectedParentId(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded"
                  >
                    <option value="">Choose an existing parent account...</option>
                    {availableParents.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName} ({p.accountId}) — {p.email}
                      </option>
                    ))}
                  </select>
                </label>
                {availableParents.length === 0 && (
                  <p className="text-[11px] text-amber-800">
                    No parent/guardian accounts exist yet. Create one under Parent/Guardian Management first.
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-medium text-slate-700">Relationship</span>
                    <input
                      type="text"
                      value={relationship}
                      onChange={(e) => setRelationship(e.target.value)}
                      className="mt-1 w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded"
                    />
                  </label>
                  <label className="block">
                    <span className="font-medium text-slate-700">Authorisation Status</span>
                    <select
                      value={linkStatus}
                      onChange={(e) =>
                        setLinkStatus(e.target.value as 'Authorised' | 'Pending Approval')
                      }
                      className="mt-1 w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded"
                    >
                      <option value="Authorised">Authorised (Admin Approved)</option>
                      <option value="Pending Approval">Pending Approval</option>
                    </select>
                  </label>
                </div>
                <div className="flex flex-wrap gap-3 pt-1">
                  {(
                    [
                      ['viewProgress', 'Progress'],
                      ['viewAttendance', 'Attendance'],
                      ['viewTimetable', 'Timetable'],
                      ['viewReports', 'Reports'],
                      ['viewTuition', 'Tuition'],
                    ] as Array<[keyof LinkPermissions, string]>
                  ).map(([key, label]) => (
                    <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={permissions[key]}
                        onChange={(e) =>
                          setPermissions((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!selectedParentId}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-royal-900 text-white rounded hover:bg-royal-800 disabled:opacity-40 cursor-pointer"
                  >
                    Save Authorised Link
                  </button>
                </div>
              </form>
            )}

            {studentLinks.length === 0 ? (
              <p className="text-xs text-slate-500">
                No parent/guardian account is linked. This student manages their Student Portal independently.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {studentLinks.map((lnk) => {
                  const parent = parents.find((p) => p.id === lnk.parentId);
                  return (
                    <div key={lnk.id} className="p-3.5 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#0F1E36]">
                            {parent ? `${parent.fullName} (${parent.accountId})` : lnk.parentId}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {lnk.relationship} ·{' '}
                            <span
                              className={
                                lnk.status === 'Authorised'
                                  ? 'text-emerald-700 font-semibold'
                                  : lnk.status === 'Pending Approval'
                                  ? 'text-amber-700 font-semibold'
                                  : 'text-rose-700 font-semibold'
                              }
                            >
                              {lnk.status}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {lnk.status !== 'Authorised' && (
                            <button
                              type="button"
                              onClick={() => onUpdateLinkStatus(lnk.id, 'Authorised')}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium border border-emerald-200 text-emerald-800 bg-emerald-50 rounded hover:bg-emerald-100 cursor-pointer"
                            >
                              <UserCheck className="w-3 h-3" />
                              Authorise
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveLink(lnk.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium border border-rose-200 text-rose-700 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
                          >
                            <Unlink className="w-3 h-3" />
                            Remove
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Permissions:{' '}
                        {[
                          lnk.permissions.viewProgress && 'Progress',
                          lnk.permissions.viewAttendance && 'Attendance',
                          lnk.permissions.viewTimetable && 'Timetable',
                          lnk.permissions.viewReports && 'Reports',
                          lnk.permissions.viewTuition && 'Tuition',
                        ]
                          .filter(Boolean)
                          .join(', ') || 'None'}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </ProfileSectionCard>
      </div>

      {/* Administrative Notes */}
      <ProfileSectionCard title="Additional Academic & Administrative Notes">
        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
          {student.academicNotes?.trim() ? student.academicNotes : 'No additional notes recorded.'}
        </p>
      </ProfileSectionCard>

      <StatusActionModal
        open={statusModalOpen}
        accountName={`${student.fullName} (${student.accountId})`}
        currentStatus={student.accountStatus}
        onClose={() => setStatusModalOpen(false)}
        onConfirm={onUpdateStatus}
      />

      <ConfirmDialog
        open={confirmArchive}
        title={`Archive ${student.fullName}?`}
        description="This removes the student from active listings while preserving all academic, sponsorship, and link records. You can restore the account from Archived Accounts anytime."
        confirmLabel="Archive Account"
        onCancel={() => setConfirmArchive(false)}
        onConfirm={async () => {
          setConfirmArchive(false);
          await onArchive();
        }}
      />

      <ConfirmDialog
        open={confirmRestore}
        title={`Restore ${student.fullName}?`}
        description="This restores the student account back into active management listings using its previous status."
        confirmLabel="Restore Account"
        onCancel={() => setConfirmRestore(false)}
        onConfirm={async () => {
          setConfirmRestore(false);
          await onRestore();
        }}
      />

      <PermanentDeleteModal
        open={deleteModalOpen}
        accountName={student.fullName}
        accountId={student.accountId}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={onPermanentDelete}
      />
    </div>
  );
}

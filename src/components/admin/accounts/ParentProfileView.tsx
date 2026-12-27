import { useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Ban,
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
  StudentParentLinkRecord,
  canAccountAccessPortal,
} from '../../../types/accounts';
import { ConfirmDialog } from '../../common/UiPrimitives';
import {
  AcademicStatusText,
  AccountStatusText,
  PermanentDeleteModal,
  ProfileField,
  ProfileSectionCard,
  StatusActionModal,
  formatDateTime,
} from './AccountUi';

interface ParentProfileViewProps {
  parent: ManagedParentRecord;
  students: ManagedStudentRecord[];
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
    studentId: string;
    relationship: string;
    status: 'Pending Approval' | 'Authorised';
    permissions: LinkPermissions;
  }) => Promise<void>;
  onUpdateLink: (
    linkId: string,
    payload: {
      status?: 'Pending Approval' | 'Authorised' | 'Revoked';
      permissions?: LinkPermissions;
    }
  ) => Promise<void>;
  onRemoveLink: (linkId: string) => Promise<void>;
}

const PERMISSION_LABELS: Array<[keyof LinkPermissions, string]> = [
  ['viewProgress', 'Progress'],
  ['viewAttendance', 'Attendance'],
  ['viewTimetable', 'Timetable'],
  ['viewReports', 'Reports'],
  ['viewTuition', 'Tuition'],
];

export function ParentProfileView({
  parent,
  students,
  links,
  onBack,
  onEdit,
  onUpdateStatus,
  onArchive,
  onRestore,
  onPermanentDelete,
  onCreateLink,
  onUpdateLink,
  onRemoveLink,
}: ParentProfileViewProps) {
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Add Student Link form state
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [relationship, setRelationship] = useState(parent.defaultRelationship || 'Parent / Guardian');
  const [linkStatus, setLinkStatus] = useState<'Authorised' | 'Pending Approval'>('Authorised');
  const [permissions, setPermissions] = useState<LinkPermissions>({
    viewProgress: true,
    viewAttendance: true,
    viewTimetable: true,
    viewReports: true,
    viewTuition: false,
  });

  const parentLinks = links.filter((l) => l.parentId === parent.id);
  const availableStudents = students.filter((s) => s.accountStatus !== 'Archived');
  const isArchived = parent.accountStatus === 'Archived';
  const portalAccess = canAccountAccessPortal(parent.accountStatus);
  const authorisedCount = parentLinks.filter((l) => l.status === 'Authorised').length;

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
          Back to Parent/Guardian Management
        </button>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-full bg-royal-900 text-gold-400 border border-gold-400/30 flex items-center justify-center shrink-0 text-xl font-serif font-semibold">
              {parent.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="font-mono text-royal-800 font-semibold">{parent.accountId}</span>
                <span className="text-slate-300">·</span>
                <AccountStatusText status={parent.accountStatus} />
                <span className="text-slate-300">·</span>
                <span className="text-slate-600 tabular-nums">
                  {authorisedCount} authorised student{authorisedCount === 1 ? '' : 's'}
                </span>
              </div>
              <h1 className="font-serif text-3xl font-semibold text-[#0F1E36] truncate">
                {parent.fullName}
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

        {parent.suspensionInfo && parent.accountStatus === 'Suspended' && (
          <div className="p-4 rounded-md bg-rose-50 border border-rose-200 flex items-start gap-3 text-xs text-rose-900">
            <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">Account Suspended — Portal Access Blocked</p>
              <p>Reason: {parent.suspensionInfo.reason}</p>
              <p className="font-mono text-[11px] text-rose-800/80">
                Suspended by {parent.suspensionInfo.suspendedBy} on{' '}
                {formatDateTime(parent.suspensionInfo.suspendedAt)}
              </p>
            </div>
          </div>
        )}

        {parent.archivedInfo && isArchived && (
          <div className="p-4 rounded-md bg-slate-100 border border-slate-300 text-xs text-slate-700 space-y-1">
            <p className="font-semibold text-[#0F1E36]">Archived Account (Soft Deleted)</p>
            <p>
              Archived on {formatDateTime(parent.archivedInfo.archivedAt)} by{' '}
              {parent.archivedInfo.archivedBy}. Previous status:{' '}
              <strong>{parent.archivedInfo.previousStatus}</strong>. Historical relationship records remain preserved.
            </p>
          </div>
        )}
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ProfileSectionCard title="Contact & Personal Information">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ProfileField label="Full Name" value={parent.fullName} />
            <ProfileField label="Default Relationship" value={parent.defaultRelationship} />
            <ProfileField label="Email Address" value={parent.email} />
            <ProfileField label="Phone Number" value={parent.phone} mono />
            <ProfileField label="WhatsApp Number" value={parent.whatsapp} mono />
            <div className="sm:col-span-2">
              <ProfileField label="Residential Address" value={parent.residentialAddress} />
            </div>
          </div>
        </ProfileSectionCard>

        <ProfileSectionCard
          title="Account Information"
          subtitle="Guardianship accounts are managed separately from Student accounts."
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ProfileField label="Unique Parent ID" value={parent.accountId} mono />
            <ProfileField label="Role" value="Parent / Guardian" />
            <div className="space-y-0.5">
              <p className="text-[11px] text-slate-500">Account Status</p>
              <AccountStatusText status={parent.accountStatus} />
            </div>
            <ProfileField label="Portal Access" value={portalAccess ? 'Permitted' : 'Blocked'} />
            <ProfileField label="Created On" value={formatDateTime(parent.createdAt)} mono />
            <ProfileField label="Last Updated" value={formatDateTime(parent.updatedAt)} mono />
            <ProfileField label="Created By" value={parent.createdBy} />
            <ProfileField label="Email Verification" value="Pending Stage 4 OTP" />
          </div>
        </ProfileSectionCard>
      </div>

      {/* Authorised Student Links */}
      <ProfileSectionCard
        title="Authorised Student Links"
        subtitle="Students are never auto-linked by matching names or email addresses. Each link and visibility permission requires explicit administrative approval."
        action={
          !isArchived && (
            <button
              type="button"
              onClick={() => setShowLinkForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-royal-800 text-royal-800 rounded hover:bg-royal-50 cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              {showLinkForm ? 'Cancel' : 'Link Student Account'}
            </button>
          )
        }
      >
        <div className="space-y-4">
          {showLinkForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!selectedStudentId) return;
                await onCreateLink({
                  studentId: selectedStudentId,
                  relationship: relationship.trim() || parent.defaultRelationship || 'Parent / Guardian',
                  status: linkStatus,
                  permissions,
                });
                setSelectedStudentId('');
                setShowLinkForm(false);
              }}
              className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-3 text-xs"
            >
              <label className="block">
                <span className="font-medium text-slate-700">Select Existing Student Account *</span>
                <select
                  required
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded"
                >
                  <option value="">Choose a student record...</option>
                  {availableStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.accountId}){s.email ? ` — ${s.email}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              {availableStudents.length === 0 && (
                <p className="text-[11px] text-amber-800">
                  No student accounts exist yet. Create a student record under Student Management first.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-medium text-slate-700">Relationship</span>
                  <input
                    type="text"
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    placeholder="e.g. Father, Mother, Legal Guardian"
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

              <div className="space-y-1.5">
                <p className="font-medium text-slate-700">Visibility Permissions</p>
                <div className="flex flex-wrap gap-4">
                  {PERMISSION_LABELS.map(([key, label]) => (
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
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!selectedStudentId}
                  className="px-4 py-1.5 text-xs font-semibold bg-royal-900 text-white rounded hover:bg-royal-800 disabled:opacity-40 cursor-pointer"
                >
                  Save Student Link
                </button>
              </div>
            </form>
          )}

          {parentLinks.length === 0 ? (
            <p className="text-xs text-slate-500">
              No students are currently linked to this parent/guardian account. Sponsorship records on a student profile do not automatically grant access here.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
              {parentLinks.map((lnk) => {
                const student = students.find((s) => s.id === lnk.studentId);
                return (
                  <div key={lnk.id} className="p-4 space-y-3 text-xs">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-[#0F1E36]">
                            {student ? `${student.fullName} (${student.accountId})` : lnk.studentId}
                          </p>
                          {student && (
                            <>
                              <span className="text-slate-300">·</span>
                              <AcademicStatusText status={student.academicStatus} />
                            </>
                          )}
                        </div>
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
                          {lnk.authorisedBy && ` · ${lnk.authorisedBy}`}
                        </p>
                      </div>

                      {!isArchived && (
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {lnk.status !== 'Authorised' && (
                            <button
                              type="button"
                              onClick={() => onUpdateLink(lnk.id, { status: 'Authorised' })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-emerald-200 text-emerald-800 bg-emerald-50 rounded hover:bg-emerald-100 cursor-pointer"
                            >
                              <UserCheck className="w-3 h-3" />
                              Authorise
                            </button>
                          )}
                          {lnk.status === 'Authorised' && (
                            <button
                              type="button"
                              onClick={() => onUpdateLink(lnk.id, { status: 'Revoked' })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-amber-200 text-amber-800 bg-amber-50 rounded hover:bg-amber-100 cursor-pointer"
                            >
                              <Ban className="w-3 h-3" />
                              Revoke
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveLink(lnk.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-rose-200 text-rose-700 bg-rose-50 rounded hover:bg-rose-100 cursor-pointer"
                          >
                            <Unlink className="w-3 h-3" />
                            Remove
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Granular permission toggles */}
                    <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100">
                      <span className="text-[11px] text-slate-500">Permissions:</span>
                      {PERMISSION_LABELS.map(([key, label]) => (
                        <label
                          key={key}
                          className={`inline-flex items-center gap-1.5 text-[11px] ${
                            isArchived ? 'text-slate-400' : 'text-slate-700 cursor-pointer'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={isArchived}
                            checked={lnk.permissions[key]}
                            onChange={(e) =>
                              onUpdateLink(lnk.id, {
                                permissions: {
                                  ...lnk.permissions,
                                  [key]: e.target.checked,
                                },
                              })
                            }
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </ProfileSectionCard>

      {/* Administrative Notes */}
      <ProfileSectionCard title="Administrative Notes">
        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
          {parent.administrativeNotes?.trim()
            ? parent.administrativeNotes
            : 'No additional notes recorded.'}
        </p>
      </ProfileSectionCard>

      <StatusActionModal
        open={statusModalOpen}
        accountName={`${parent.fullName} (${parent.accountId})`}
        currentStatus={parent.accountStatus}
        onClose={() => setStatusModalOpen(false)}
        onConfirm={onUpdateStatus}
      />

      <ConfirmDialog
        open={confirmArchive}
        title={`Archive ${parent.fullName}?`}
        description="This removes the parent/guardian from active listings while preserving linked student relationship history. You can restore the account anytime."
        confirmLabel="Archive Account"
        onCancel={() => setConfirmArchive(false)}
        onConfirm={async () => {
          setConfirmArchive(false);
          await onArchive();
        }}
      />

      <ConfirmDialog
        open={confirmRestore}
        title={`Restore ${parent.fullName}?`}
        description="This restores the parent/guardian account back to active listings using its previous status."
        confirmLabel="Restore Account"
        onCancel={() => setConfirmRestore(false)}
        onConfirm={async () => {
          setConfirmRestore(false);
          await onRestore();
        }}
      />

      <PermanentDeleteModal
        open={deleteModalOpen}
        accountName={parent.fullName}
        accountId={parent.accountId}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={onPermanentDelete}
      />
    </div>
  );
}

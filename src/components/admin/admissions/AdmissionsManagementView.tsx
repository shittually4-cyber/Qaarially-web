import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  FileDown,
  FileText,
  Info,
  Loader2,
  MessageSquarePlus,
  Search,
  UserPlus,
} from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import type {
  AdmissionApplicationRecord,
  AdmissionStatus,
  AdmissionsSummary,
  StudentPrefillFromApplication,
} from '../../../types/admissions';
import {
  addAdmissionInternalNote,
  downloadAdmissionDoc,
  downloadAdmissionsCsv,
  fetchAdmissionsList,
  updateAdmissionStatus,
} from '../../../utils/admissionsApi';
import { EmptyState } from '../../common/UiPrimitives';

const STATUS_OPTIONS: AdmissionStatus[] = [
  'Pending',
  'Under Review',
  'Awaiting Information',
  'Approved',
  'Rejected',
];

function statusTextClass(status: AdmissionStatus): string {
  switch (status) {
    case 'Approved':
      return 'text-emerald-800 font-semibold';
    case 'Rejected':
      return 'text-rose-700 font-semibold';
    case 'Awaiting Information':
      return 'text-amber-800 font-semibold';
    case 'Under Review':
      return 'text-royal-800 font-semibold';
    default:
      return 'text-slate-700 font-semibold';
  }
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface AdmissionsManagementViewProps {
  onInitiateStudentCreation: (prefill: StudentPrefillFromApplication) => void;
}

export function AdmissionsManagementView({
  onInitiateStudentCreation,
}: AdmissionsManagementViewProps) {
  const { adminAuthToken, publishedContent } = useCms();
  const { showToast } = useInstitute();
  const courses = publishedContent.courses.items;

  const [applications, setApplications] = useState<AdmissionApplicationRecord[]>([]);
  const [summary, setSummary] = useState<AdmissionsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | AdmissionStatus>('All');
  const [courseFilter, setCourseFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const [decisionStatus, setDecisionStatus] = useState<AdmissionStatus>('Under Review');
  const [decisionReason, setDecisionReason] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [applicantMessage, setApplicantMessage] = useState('');
  const [notifyApplicant, setNotifyApplicant] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadApplications = useCallback(async () => {
    if (!adminAuthToken) return;
    setLoading(true);
    setError(null);
    const res = await fetchAdmissionsList(adminAuthToken, {
      search: search.trim() || undefined,
      status: statusFilter,
      course: courseFilter,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
    });
    if (!res.ok) {
      setError(res.error || 'Unable to load admission applications.');
    } else {
      setApplications(res.applications || []);
      setSummary(res.summary || null);
    }
    setLoading(false);
  }, [adminAuthToken, search, statusFilter, courseFilter, dateFrom, dateTo]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const selected = applications.find((a) => a.id === selectedId) ?? null;

  useEffect(() => {
    if (selected) {
      setDecisionStatus(selected.status);
      setDecisionReason('');
      setRejectionReason('');
      setApplicantMessage('');
      setActionNotice(null);
      setActionError(null);
    }
  }, [selected?.id]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !noteText.trim() || !adminAuthToken) return;
    setSavingNote(true);
    const res = await addAdmissionInternalNote(adminAuthToken, selected.id, noteText.trim());
    setSavingNote(false);
    if (!res.ok || !res.application) {
      setActionError(res.error || 'Could not save internal note.');
      return;
    }
    setNoteText('');
    setApplications((prev) => prev.map((a) => (a.id === res.application!.id ? res.application! : a)));
    showToast('Internal administrative note saved.');
  };

  const handleStatusUpdate = async () => {
    if (!selected || !adminAuthToken) return;
    setActionError(null);
    setActionNotice(null);
    if (decisionStatus === 'Rejected' && !rejectionReason.trim() && !decisionReason.trim()) {
      setActionError('Please enter an internal rejection reason before saving a rejection.');
      return;
    }
    setUpdatingStatus(true);
    const res = await updateAdmissionStatus(adminAuthToken, selected.id, {
      status: decisionStatus,
      reason: decisionReason.trim() || undefined,
      rejectionReason: decisionStatus === 'Rejected' ? rejectionReason.trim() || decisionReason.trim() : undefined,
      applicantMessage: applicantMessage.trim() || undefined,
      notifyApplicant,
    });
    setUpdatingStatus(false);
    if (!res.ok || !res.application) {
      setActionError(res.error || 'Could not update application status.');
      return;
    }
    setApplications((prev) => prev.map((a) => (a.id === res.application!.id ? res.application! : a)));
    if (res.summary) setSummary(res.summary);
    setDecisionReason('');
    setRejectionReason('');
    setApplicantMessage('');
    if (notifyApplicant && res.emailDelivery) {
      if (res.emailDelivery.delivered) {
        setActionNotice(`Status updated to ${res.application.status}. Notification email sent.`);
      } else if (res.emailDelivery.deliveryMode === 'not_configured') {
        setActionNotice(
          `Status updated to ${res.application.status}. Automated email delivery is not configured yet (RESEND_API_KEY unset), so no email was sent.`
        );
      } else {
        setActionNotice(
          `Status updated to ${res.application.status}, but email delivery failed: ${res.emailDelivery.error || 'Unknown error'}.`
        );
      }
    } else {
      setActionNotice(`Application status updated to ${res.application.status}.`);
    }
    showToast(`Application ${selected.referenceCode} updated to ${res.application.status}.`);
  };

  const handleExportCsv = async () => {
    if (!adminAuthToken) return;
    const res = await downloadAdmissionsCsv(adminAuthToken, {
      status: statusFilter,
      course: courseFilter,
    });
    if (!res.ok) {
      showToast(res.error || 'CSV export failed.');
      return;
    }
    showToast('Admissions CSV exported.');
  };

  const handleInitiateStudent = (app: AdmissionApplicationRecord) => {
    onInitiateStudentCreation({
      applicationId: app.id,
      referenceCode: app.referenceCode,
      fullName: app.fullName,
      dateOfBirth: app.dateOfBirth,
      gender: app.gender,
      nationality: app.nationality,
      country: app.country,
      stateAndCity: app.stateAndCity,
      residentialAddress: app.residentialAddress,
      email: app.email,
      phone: app.phone,
      whatsapp: app.whatsapp,
      selectedCourseIds: app.selectedCourseIds,
      preferredFormat: app.classFormat,
      preferredMode: app.classMode,
      previousQuranExperience: app.previousQuranExperience,
      currentMemorizationLevel: app.currentMemorizationLevel,
      learningGoals: app.learningGoals,
      sponsorship: app.sponsorship,
    });
  };

  if (selected) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-royal-800 hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Admissions Queue
            </button>
            <h1 className="font-serif text-3xl font-semibold text-[#0F1E36]">{selected.fullName}</h1>
            <p className="text-xs text-slate-600 font-mono">
              {selected.referenceCode} · Submitted {formatDateTime(selected.submittedAt)} ·{' '}
              <span className={statusTextClass(selected.status)}>{selected.status}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {selected.linkedStudentAccountId ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 border border-emerald-200 bg-emerald-50/60 rounded-md font-mono">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Linked: {selected.linkedStudentAccountId}
              </span>
            ) : selected.status === 'Approved' ? (
              <button
                type="button"
                onClick={() => handleInitiateStudent(selected)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-gold-400" />
                Initiate Student Account Creation
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left: Applicant Details */}
          <div className="xl:col-span-7 space-y-5 text-xs">
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#0F1E36] border-b border-slate-100 pb-2">
                Personal &amp; Contact Details
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><dt className="text-slate-500">Full Name</dt><dd className="font-medium text-[#0F1E36]">{selected.fullName}</dd></div>
                <div><dt className="text-slate-500">Date of Birth / Gender</dt><dd className="font-medium text-[#0F1E36]">{selected.dateOfBirth || '—'} · {selected.gender || '—'}</dd></div>
                <div><dt className="text-slate-500">Email</dt><dd className="font-mono text-royal-800">{selected.email}</dd></div>
                <div><dt className="text-slate-500">Phone / WhatsApp</dt><dd className="font-mono text-slate-700">{selected.phone} / {selected.whatsapp || '—'}</dd></div>
                <div><dt className="text-slate-500">Nationality / Country</dt><dd className="text-slate-800">{selected.nationality || '—'} · {selected.country || '—'}</dd></div>
                <div><dt className="text-slate-500">State / City</dt><dd className="text-slate-800">{selected.stateAndCity || '—'}</dd></div>
                <div className="sm:col-span-2"><dt className="text-slate-500">Residential Address</dt><dd className="text-slate-800">{selected.residentialAddress || '—'}</dd></div>
              </dl>
            </section>

            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#0F1E36] border-b border-slate-100 pb-2">
                Educational Background &amp; Learning Preferences
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2"><dt className="text-slate-500">Selected Course(s)</dt><dd className="font-medium text-[#0F1E36]">{selected.selectedCourseTitles.join(', ') || '—'}</dd></div>
                <div><dt className="text-slate-500">Format &amp; Mode</dt><dd className="text-slate-800">{selected.classFormat} · {selected.classMode}</dd></div>
                <div><dt className="text-slate-500">Preferred Schedule</dt><dd className="text-slate-800">{selected.preferredDays.join(', ') || '—'} ({selected.preferredTimes || '—'})</dd></div>
                <div><dt className="text-slate-500">Reading Ability</dt><dd className="text-slate-800">{selected.currentReadingAbility || 'Not specified'}</dd></div>
                <div><dt className="text-slate-500">Memorization Level</dt><dd className="text-slate-800">{selected.currentMemorizationLevel || 'Not specified'}</dd></div>
                <div className="sm:col-span-2"><dt className="text-slate-500">Previous Qur&apos;an Experience</dt><dd className="text-slate-800 whitespace-pre-line">{selected.previousQuranExperience || '—'}</dd></div>
                <div className="sm:col-span-2"><dt className="text-slate-500">Previous Islamic Education</dt><dd className="text-slate-800 whitespace-pre-line">{selected.previousIslamicEducation || 'Not provided'}</dd></div>
                <div className="sm:col-span-2"><dt className="text-slate-500">Other Educational Experience</dt><dd className="text-slate-800">{selected.otherEducationalExperience || 'Not provided'}</dd></div>
                <div className="sm:col-span-2"><dt className="text-slate-500">Learning Goals</dt><dd className="text-slate-800 whitespace-pre-line">{selected.learningGoals || '—'}</dd></div>
                {selected.additionalInfo && (
                  <div className="sm:col-span-2"><dt className="text-slate-500">Additional Information</dt><dd className="text-slate-800 whitespace-pre-line">{selected.additionalInfo}</dd></div>
                )}
              </dl>
            </section>

            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#0F1E36] border-b border-slate-100 pb-2">
                Optional Tuition / Sponsorship &amp; Supporting Documents
              </h2>
              <p className="text-slate-600">
                {selected.sponsorship?.hasSponsor
                  ? `${selected.sponsorship.sponsorType || 'Sponsor'} — ${selected.sponsorship.sponsorName || 'Name omitted'} (${selected.sponsorship.sponsorRelationship || 'Relationship omitted'}) · ${selected.sponsorship.sponsorEmail || 'No email'} / ${selected.sponsorship.sponsorPhone || 'No phone'}`
                  : selected.sponsorship?.sponsorType
                  ? selected.sponsorship.sponsorType
                  : 'No sponsor specified (student may manage tuition independently).'}
              </p>
              {selected.supportingDocs.length === 0 ? (
                <p className="text-slate-500">No supporting documents attached.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                  {selected.supportingDocs.map((doc) => (
                    <li key={doc.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-royal-800 shrink-0" />
                        <span className="truncate font-medium text-[#0F1E36]">{doc.originalName}</span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          {(doc.sizeBytes / 1024).toFixed(0)} KB
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (adminAuthToken) {
                            downloadAdmissionDoc(adminAuthToken, selected.id, doc.storedFileName, doc.originalName);
                          }
                        }}
                        className="inline-flex items-center gap-1 text-royal-800 hover:underline font-medium cursor-pointer shrink-0"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        Download
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Right: Decision, Status History & Internal Admin Notes */}
          <div className="xl:col-span-5 space-y-5 text-xs">
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-[#0F1E36]">Review &amp; Decision Controls</h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Approving an application does not automatically create or activate a student account.
                </p>
              </div>

              {actionNotice && (
                <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                  {actionNotice}
                </div>
              )}
              {actionError && (
                <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800">
                  {actionError}
                </div>
              )}

              <label className="block">
                <span className="font-medium text-slate-700">Application Status</span>
                <select
                  value={decisionStatus}
                  onChange={(e) => setDecisionStatus(e.target.value as AdmissionStatus)}
                  className="mt-1 w-full px-3 py-2 bg-white border border-slate-300 rounded-md"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              {decisionStatus === 'Rejected' && (
                <label className="block">
                  <span className="font-medium text-slate-700">Internal Rejection Reason *</span>
                  <textarea
                    rows={2}
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Recorded strictly for internal administrative audit."
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </label>
              )}

              <label className="block">
                <span className="font-medium text-slate-700">Internal Review Summary (Admin Only)</span>
                <textarea
                  rows={2}
                  value={decisionReason}
                  onChange={(e) => setDecisionReason(e.target.value)}
                  placeholder="Optional internal note attached to this status change."
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </label>

              <label className="block">
                <span className="font-medium text-slate-700">
                  Message to Applicant (Optional — used if requesting info or emailing)
                </span>
                <textarea
                  rows={2}
                  value={applicantMessage}
                  onChange={(e) => setApplicantMessage(e.target.value)}
                  placeholder="e.g., Please confirm your preferred afternoon time window or attach proof of prior level."
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </label>

              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={notifyApplicant}
                  onChange={(e) => setNotifyApplicant(e.target.checked)}
                />
                <span>Attempt to send email update to applicant (requires RESEND_API_KEY)</span>
              </label>

              <button
                type="button"
                onClick={handleStatusUpdate}
                disabled={updatingStatus}
                className="w-full py-2.5 px-4 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-60"
              >
                {updatingStatus ? 'Saving Status...' : 'Save Application Status'}
              </button>

              {selected.decision && (
                <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-600 space-y-0.5">
                  <p>
                    <strong>Recorded Decision:</strong> {selected.decision.outcome} by{' '}
                    <span className="font-mono">{selected.decision.decidedBy}</span>
                  </p>
                  <p className="font-mono text-slate-500">{formatDateTime(selected.decision.decidedAt)}</p>
                  {selected.decision.rejectionReason && (
                    <p className="text-rose-700">
                      <strong>Internal Reason:</strong> {selected.decision.rejectionReason}
                    </p>
                  )}
                </div>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#0F1E36]">Internal Administrative Notes</h2>
              <p className="text-[11px] text-slate-500">Never visible to applicants or public users.</p>
              <form onSubmit={handleAddNote} className="space-y-2">
                <textarea
                  rows={2}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Add an internal evaluation note..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
                <button
                  type="submit"
                  disabled={savingNote || !noteText.trim()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-royal-800 text-royal-800 font-semibold rounded-md hover:bg-royal-50 cursor-pointer disabled:opacity-50"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  {savingNote ? 'Saving...' : 'Add Internal Note'}
                </button>
              </form>
              <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {selected.internalNotes.length === 0 ? (
                  <p className="py-3 text-slate-500">No internal notes recorded yet.</p>
                ) : (
                  selected.internalNotes.map((n) => (
                    <div key={n.id} className="py-2.5 space-y-1">
                      <p className="text-slate-800 whitespace-pre-line">{n.note}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {n.author} · {formatDateTime(n.createdAt)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#0F1E36]">Status History</h2>
              <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {selected.statusHistory.map((h) => (
                  <div key={h.id} className="py-2.5 space-y-0.5">
                    <p className="font-medium text-[#0F1E36]">
                      {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : `Created as ${h.toStatus}`}
                    </p>
                    {h.reason && <p className="text-slate-600">{h.reason}</p>}
                    <p className="text-[11px] text-slate-500 font-mono">
                      {h.changedBy} · {formatDateTime(h.changedAt)}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-royal-800">Stage 6 · Admissions Intake</p>
          <h1 className="font-serif text-3xl font-semibold text-[#0F1E36]">
            Admission Applications
          </h1>
          <p className="text-xs text-slate-600">
            Review incoming applications, request additional information, record decisions, and transfer approved applicants explicitly to Student Management.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-slate-300 bg-white text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Real Admissions KPI Overview */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {[
          { label: 'Total', value: summary?.total ?? 0, accent: 'text-[#0F1E36]' },
          { label: 'Pending', value: summary?.pending ?? 0, accent: 'text-slate-700' },
          { label: 'Under Review', value: summary?.underReview ?? 0, accent: 'text-royal-800' },
          { label: 'Awaiting Info', value: summary?.awaitingInformation ?? 0, accent: 'text-amber-800' },
          { label: 'Approved', value: summary?.approved ?? 0, accent: 'text-emerald-800' },
          { label: 'Rejected', value: summary?.rejected ?? 0, accent: 'text-rose-700' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-[11px] font-medium text-slate-500">{kpi.label}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${kpi.accent}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-royal-50/70 border border-royal-100 text-xs text-royal-900">
        <Info className="w-4 h-4 text-royal-800 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Applications are stored strictly separate from student accounts. Approving an application never auto-creates or auto-activates a student login; use <strong>Initiate Student Account Creation</strong> inside an approved application to review and create the account explicitly.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference code, name, email, phone..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-md"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | AdmissionStatus)}
          className="px-3 py-2 bg-white border border-slate-300 rounded-md"
        >
          <option value="All">All Statuses</option>
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-300 rounded-md"
        >
          <option value="All">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <div className="flex gap-1.5">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Submitted from date"
            className="w-1/2 px-2 py-2 border border-slate-300 rounded-md text-[11px]"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Submitted to date"
            className="w-1/2 px-2 py-2 border border-slate-300 rounded-md text-[11px]"
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
          Loading admission applications...
        </div>
      ) : error ? (
        <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">{error}</div>
      ) : applications.length === 0 ? (
        <EmptyState
          title="No admission applications found"
          description="Applications submitted through the public Admission form will appear here directly with unique reference numbers. No fabricated applications are preloaded."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Reference</th>
                  <th className="py-3 px-4 font-semibold">Applicant</th>
                  <th className="py-3 px-4 font-semibold">Courses</th>
                  <th className="py-3 px-4 font-semibold">Submitted</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Account</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-[11px] font-medium text-royal-800 whitespace-nowrap">
                      {app.referenceCode}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0F1E36]">{app.fullName}</p>
                      <p className="text-[11px] text-slate-500">{app.email}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-[220px] truncate">
                      {app.selectedCourseTitles.join(', ') || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {formatDateTime(app.submittedAt)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={statusTextClass(app.status)}>{app.status}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {app.linkedStudentAccountId || 'Not created'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedId(app.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold border border-royal-800 text-royal-800 rounded hover:bg-royal-50 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

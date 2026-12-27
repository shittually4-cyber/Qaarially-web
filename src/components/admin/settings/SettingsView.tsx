import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Bell,
  Building2,
  Database,
  Download,
  Globe,
  GraduationCap,
  Info,
  Loader2,
  Lock,
  Save,
  Server,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import type { InstitutionalSettingsData, SupabaseStatusInfo, SystemConfigStatus } from '../../../types/stage10And11';
import {
  createBackupSnapshot,
  downloadBackupFile,
  downloadSupabaseSchemaSql,
  fetchInstitutionalSettings,
  testSupabaseBackendConnection,
  updateInstitutionalSettingsSection,
} from '../../../utils/stage10And11Api';
import { BrandMark } from '../../common/BrandMark';

type SettingsSectionId =
  | 'profile'
  | 'academic'
  | 'roles'
  | 'accounts'
  | 'notifications'
  | 'finance'
  | 'website'
  | 'security'
  | 'system';

const SECTIONS: Array<{ id: SettingsSectionId; label: string; icon: typeof Building2 }> = [
  { id: 'profile', label: 'Institute Profile', icon: Building2 },
  { id: 'academic', label: 'Academic Settings', icon: GraduationCap },
  { id: 'roles', label: 'User & Role Management', icon: Users },
  { id: 'accounts', label: 'Account & Access', icon: Lock },
  { id: 'notifications', label: 'Notification Settings', icon: Bell },
  { id: 'finance', label: 'Financial Settings', icon: Wallet },
  { id: 'website', label: 'Website Settings', icon: Globe },
  { id: 'security', label: 'Security Settings', icon: ShieldCheck },
  { id: 'system', label: 'System & Backups', icon: Server },
];

export function SettingsView() {
  const { adminAuthToken, publishedContent } = useCms();
  const { showToast } = useInstitute();

  const [active, setActive] = useState<SettingsSectionId>('profile');
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<InstitutionalSettingsData | null>(null);
  const [sysConfig, setSysConfig] = useState<SystemConfigStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [testingSupabase, setTestingSupabase] = useState(false);
  const [supabaseLive, setSupabaseLive] = useState<SupabaseStatusInfo | null>(null);

  const [phonesText, setPhonesText] = useState('');

  const loadAll = useCallback(async () => {
    if (!adminAuthToken) return;
    setLoading(true);
    const res = await fetchInstitutionalSettings(adminAuthToken);
    if (res.ok && res.settings && res.systemConfig) {
      setSettings(res.settings);
      setSysConfig(res.systemConfig);
      setSupabaseLive(res.systemConfig.supabaseService || null);
      setPhonesText((res.settings.profile.phones || []).join(', '));
    } else {
      showToast(res.error || 'Could not load institutional settings.');
    }
    setLoading(false);
  }, [adminAuthToken, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSection = async (
    section: 'profile' | 'academic' | 'notifications' | 'finance' | 'website',
    payload: Record<string, unknown>
  ) => {
    if (!adminAuthToken) return;
    setSaving(true);
    const res = await updateInstitutionalSettingsSection(adminAuthToken, section, payload);
    setSaving(false);
    if (!res.ok) {
      showToast(res.data?.error || 'Could not save settings.');
      return;
    }
    setSettings(res.data.settings);
    showToast(`Saved ${section} settings and recorded audit log.`);
  };

  const handleCreateBackup = async () => {
    if (!adminAuthToken) return;
    setBackingUp(true);
    const res = await createBackupSnapshot(adminAuthToken);
    setBackingUp(false);
    if (!res.ok || !res.backup) {
      showToast(res.error || 'Backup creation failed.');
      return;
    }
    showToast(`Backup created: ${res.backup.fileName}`);
    await loadAll();
  };

  const handleTestSupabase = async () => {
    if (!adminAuthToken) return;
    setTestingSupabase(true);
    const res = await testSupabaseBackendConnection(adminAuthToken);
    setTestingSupabase(false);
    if (!res.ok || !res.supabaseService) {
      showToast(res.error || 'Could not test Supabase connection.');
      return;
    }
    setSupabaseLive(res.supabaseService);
    showToast(res.supabaseService.message);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5 space-y-1">
        <p className="text-xs font-medium text-gold-700">Stage 11 · Central Platform Configuration</p>
        <h1 className="font-serif text-3xl font-semibold text-[#0F1E36] tracking-tight">
          Institutional Settings &amp; Security
        </h1>
        <p className="text-xs text-slate-600">
          Configure official institute identity, academic defaults, role boundaries, notifications, finance preferences, security policies, system health, and verified data backups. Changes never alter historical records or expose secret credentials.
        </p>
      </div>

      {loading || !settings || !sysConfig ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
          Loading institutional configuration...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Section Navigation */}
          <nav
            aria-label="Institutional settings sections"
            className="lg:col-span-3 bg-white border border-slate-200 rounded-lg p-2 space-y-0.5 self-start"
          >
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              const isActive = active === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActive(s.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-royal-900 text-white'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{s.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Section Panel */}
          <div className="lg:col-span-9 bg-white border border-slate-200 rounded-lg p-6 space-y-5 text-xs">
            {/* 1. INSTITUTE PROFILE */}
            {active === 'profile' && (
              <div className="space-y-4">
                <div className="flex items-start gap-4 border-b border-slate-200 pb-4">
                  <BrandMark logoSrc={publishedContent.global.logoUrl || undefined} size={48} />
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">
                      Institute Profile
                    </h2>
                    <p className="text-slate-500 text-[11px]">
                      Official English &amp; Arabic institutional identity. Existing official logo is preserved.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Official English Name</label>
                    <input
                      type="text"
                      value={settings.profile.englishName}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          profile: { ...settings.profile, englishName: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Official Arabic Name</label>
                    <input
                      type="text"
                      dir="rtl"
                      value={settings.profile.arabicName}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          profile: { ...settings.profile, arabicName: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Motto</label>
                    <input
                      type="text"
                      value={settings.profile.motto}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          profile: { ...settings.profile, motto: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Official Email Address</label>
                    <input
                      type="email"
                      value={settings.profile.email}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          profile: { ...settings.profile, email: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Contact Phone Numbers (comma-separated)</label>
                    <input
                      type="text"
                      value={phonesText}
                      onChange={(e) => setPhonesText(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Website URL (optional)</label>
                    <input
                      type="text"
                      value={settings.profile.websiteUrl}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          profile: { ...settings.profile, websiteUrl: e.target.value },
                        })
                      }
                      placeholder="https://..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-md"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Physical Address (optional)</label>
                  <input
                    type="text"
                    value={settings.profile.address}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        profile: { ...settings.profile, address: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Institutional Description</label>
                  <textarea
                    rows={3}
                    value={settings.profile.description}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        profile: { ...settings.profile, description: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>

                <div className="flex flex-wrap gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.profile.onlineLearningAvailable}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          profile: { ...settings.profile, onlineLearningAvailable: e.target.checked },
                        })
                      }
                    />
                    <span>Online Learning Available</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.profile.physicalLearningAvailable}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          profile: { ...settings.profile, physicalLearningAvailable: e.target.checked },
                        })
                      }
                    />
                    <span>Physical Learning Available</span>
                  </label>
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    handleSaveSection('profile', {
                      ...settings.profile,
                      phones: phonesText.split(',').map((p) => p.trim()).filter(Boolean),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : 'Save Institute Profile'}
                </button>
              </div>
            )}

            {/* 2. ACADEMIC SETTINGS */}
            {active === 'academic' && (
              <div className="space-y-4">
                <h2 className="font-serif text-2xl font-semibold text-[#0F1E36] border-b border-slate-200 pb-3">
                  Academic Settings
                </h2>
                <p className="text-slate-600 leading-relaxed">
                  Configure institute-wide semester structure and programme defaults without changing code or overwriting historical sessions. Live sessions and four-month semester dates are managed directly inside Academic Management.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Standard Semester Duration (Months)</label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={settings.academic.semesterDurationMonths}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          academic: {
                            ...settings.academic,
                            semesterDurationMonths: Number(e.target.value) || 4,
                          },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Attendance Statuses</label>
                    <p className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-600">
                      {settings.academic.attendanceStatuses.join(', ')}
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.academic.hifzSeparateFromMurajaah}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          academic: { ...settings.academic, hifzSeparateFromMurajaah: e.target.checked },
                        })
                      }
                    />
                    <span>Enforce strict separation between new memorisation (Hifz) and revision (Muraja’ah)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.academic.assessmentsEnabled}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          academic: { ...settings.academic, assessmentsEnabled: e.target.checked },
                        })
                      }
                    />
                    <span>Enable academic assessment tracking when module is connected</span>
                  </label>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveSection('academic', settings.academic)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Academic Settings
                </button>
              </div>
            )}

            {/* 3. USER & ROLE MANAGEMENT */}
            {active === 'roles' && (
              <div className="space-y-4">
                <h2 className="font-serif text-2xl font-semibold text-[#0F1E36] border-b border-slate-200 pb-3">
                  User and Role Management Boundaries
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      role: 'Administrator',
                      desc: 'Full access to administrative dashboard modules, institutional settings, reports, audit logs, account lifecycle controls, admissions, academics, and finance.',
                    },
                    {
                      role: 'Student',
                      desc: 'Access strictly to own courses, class timetable, attendance, announcements, fee records, and confirmed payment receipts. Adult students register independently without parent details.',
                    },
                    {
                      role: 'Parent / Guardian',
                      desc: 'Multi-child access strictly limited to students linked via approved authorisation. Financial visibility requires explicit tuition permission. Sponsors do not automatically receive guardian access.',
                    },
                    {
                      role: 'Tutor',
                      desc: 'Access limited strictly to assigned classes, assigned students, teaching timetable, and attendance recording. Strictly blocked from private financial records and administrative audit logs.',
                    },
                  ].map((r) => (
                    <div key={r.role} className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                      <h3 className="font-semibold text-royal-900 text-sm">{r.role}</h3>
                      <p className="text-slate-600 leading-relaxed">{r.desc}</p>
                    </div>
                  ))}
                </div>
                <div className="p-3.5 rounded-lg bg-royal-50/70 border border-royal-100 text-royal-900">
                  Accounts are never automatically linked based solely on matching names or email addresses, and sponsors never receive automatic parent/guardian portal access.
                </div>
              </div>
            )}

            {/* 4. ACCOUNT & ACCESS SETTINGS */}
            {active === 'accounts' && (
              <div className="space-y-4">
                <h2 className="font-serif text-2xl font-semibold text-[#0F1E36] border-b border-slate-200 pb-3">
                  Account Lifecycle &amp; Access Policies
                </h2>
                <p className="text-slate-600 leading-relaxed">
                  Platform account status, academic enrolment status, and financial payment status remain strictly separate across the platform.
                </p>
                <div className="flex flex-wrap gap-2">
                  {['Invited', 'Unverified', 'Active', 'Suspended', 'Deactivated', 'Archived'].map((s) => (
                    <span key={s} className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md font-semibold text-[#0F1E36]">
                      {s}
                    </span>
                  ))}
                </div>
                <ul className="space-y-2 text-slate-600 list-disc list-inside leading-relaxed">
                  <li>Only accounts with <strong>Active</strong> status may sign in to protected portals.</li>
                  <li>Email verification never automatically reactivates Suspended, Deactivated, or Archived accounts.</li>
                  <li>Unpaid or overdue tuition fees never automatically suspend, deactivate, or delete a student account.</li>
                  <li>Administrators cannot view existing user passwords; password resets always issue secure single-use 6-digit codes.</li>
                </ul>
              </div>
            )}

            {/* 5. NOTIFICATION SETTINGS */}
            {active === 'notifications' && (
              <div className="space-y-4">
                <h2 className="font-serif text-2xl font-semibold text-[#0F1E36] border-b border-slate-200 pb-3">
                  Notification Settings
                </h2>
                <div
                  className={`p-3.5 rounded-lg border ${
                    sysConfig.emailService.configured
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                      : 'bg-gold-50/80 border-gold-200 text-[#0F1E36]'
                  }`}
                >
                  <strong>Email Provider Status:</strong>{' '}
                  {sysConfig.emailService.configured
                    ? `Resend configured (${sysConfig.emailService.fromAddress}).`
                    : sysConfig.emailService.setupHint || 'Not configured.'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Sender Display Name</label>
                    <input
                      type="text"
                      value={settings.notifications.senderDisplayName}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          notifications: { ...settings.notifications, senderDisplayName: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Payment Reminder Lead Time (Days)</label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={settings.notifications.paymentReminderDaysBeforeDue}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          notifications: {
                            ...settings.notifications,
                            paymentReminderDaysBeforeDue: Number(e.target.value) || 7,
                          },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  {[
                    { key: 'automatedEmailsEnabled', label: 'Enable automated transactional emails when Resend is configured' },
                    { key: 'admissionAlertsEnabled', label: 'Admission status update alerts' },
                    { key: 'scheduleChangeAlertsEnabled', label: 'Timetable & schedule change alerts' },
                    { key: 'paymentRemindersEnabled', label: 'Tuition payment reminder preferences' },
                  ].map((item) => (
                    <label key={item.key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean((settings.notifications as Record<string, any>)[item.key])}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            notifications: { ...settings.notifications, [item.key]: e.target.checked },
                          })
                        }
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveSection('notifications', settings.notifications)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Notification Settings
                </button>
              </div>
            )}

            {/* 6. FINANCIAL SETTINGS */}
            {active === 'finance' && (
              <div className="space-y-4">
                <h2 className="font-serif text-2xl font-semibold text-[#0F1E36] border-b border-slate-200 pb-3">
                  Financial Settings
                </h2>
                <div className="p-3.5 rounded-lg bg-gold-50/80 border border-gold-200 text-[#0F1E36]">
                  <strong>Online Payment Providers:</strong> {sysConfig.paymentService.message}
                </div>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.finance.monthlySubscriptionEnabled}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          finance: { ...settings.finance, monthlySubscriptionEnabled: e.target.checked },
                        })
                      }
                    />
                    <span>Allow Monthly tuition subscriptions</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.finance.semesterSubscriptionEnabled}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          finance: { ...settings.finance, semesterSubscriptionEnabled: e.target.checked },
                        })
                      }
                    />
                    <span>Allow Four-Month Semester tuition subscriptions</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.finance.allowApprovedAdjustments}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          finance: { ...settings.finance, allowApprovedAdjustments: e.target.checked },
                        })
                      }
                    />
                    <span>Allow approved discounts &amp; adjustments (reason always mandatory &amp; audited)</span>
                  </label>
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Payment Reminder Notice</label>
                  <textarea
                    rows={3}
                    value={settings.finance.paymentReminderNotice}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        finance: { ...settings.finance, paymentReminderNotice: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Currency, accepted payment methods, and receipt footer notes are edited directly inside Financial Management → Settings without altering historical transactions.
                </p>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveSection('finance', settings.finance)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Financial Settings
                </button>
              </div>
            )}

            {/* 7. WEBSITE SETTINGS */}
            {active === 'website' && (
              <div className="space-y-4">
                <h2 className="font-serif text-2xl font-semibold text-[#0F1E36] border-b border-slate-200 pb-3">
                  Website Settings
                </h2>
                <p className="text-slate-600">
                  Individual page layouts, navigation menus, media assets, and public copy remain safely managed inside the existing <strong>Website Content Management (CMS)</strong> module so global settings never overwrite page content unexpectedly.
                </p>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.website.globalNoticeEnabled}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          website: { ...settings.website, globalNoticeEnabled: e.target.checked },
                        })
                      }
                    />
                    <span>Enable site-wide notice reference flag</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.website.syncProfileToFooter}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          website: { ...settings.website, syncProfileToFooter: e.target.checked },
                        })
                      }
                    />
                    <span>Keep footer contact identity aligned with official Institute Profile</span>
                  </label>
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Footer Copyright Line</label>
                  <input
                    type="text"
                    value={settings.website.footerCopyright}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        website: { ...settings.website, footerCopyright: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveSection('website', settings.website)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Website Settings
                </button>
              </div>
            )}

            {/* 8. SECURITY SETTINGS */}
            {active === 'security' && (
              <div className="space-y-4">
                <h2 className="font-serif text-2xl font-semibold text-[#0F1E36] border-b border-slate-200 pb-3">
                  Security Settings &amp; Verified Protections
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {[
                    { label: 'Authentication Mode', value: sysConfig.authService.mode },
                    { label: 'Admin Session Expiry', value: `${sysConfig.authService.sessionExpiryHours} hours (Bearer token in memory)` },
                    { label: 'Login Rate Limiting', value: sysConfig.authService.rateLimitPolicy },
                    { label: 'Password Storage', value: 'Server-side scrypt hashing (never plaintext)' },
                    { label: 'RBAC & Ownership Checks', value: 'Enforced on every backend /api/* route' },
                    { label: 'Audit Log Protection', value: 'Immutable read-only with secret scrubbing' },
                    { label: 'Upload Confinement', value: 'MIME/magic-byte check + confined UUID paths' },
                    { label: 'Payment Card Safety', value: 'Card numbers, CVVs & passwords rejected' },
                  ].map((item) => (
                    <div key={item.label} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                        {item.label}
                      </p>
                      <p className="text-[#0F1E36] font-medium mt-0.5">{item.value}</p>
                    </div>
                  ))}
                </div>
                <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-royal-50/70 border border-royal-100 text-royal-900">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <p>{settings.security.mfaNote}</p>
                </div>
              </div>
            )}

            {/* 9. SYSTEM CONFIGURATION & REAL BACKUPS */}
            {active === 'system' && (
              <div className="space-y-5">
                <h2 className="font-serif text-2xl font-semibold text-[#0F1E36] border-b border-slate-200 pb-3">
                  System Configuration &amp; Backup / Recovery
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Environment</p>
                    <p className="font-mono text-[#0F1E36]">{sysConfig.environment} · Node {sysConfig.nodeVersion}</p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Database / Persistence</p>
                    <p className="text-[#0F1E36]">{sysConfig.databaseMode}</p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Email Delivery</p>
                    <p className={sysConfig.emailService.configured ? 'text-emerald-800 font-semibold' : 'text-gold-700 font-semibold'}>
                      {sysConfig.emailService.configured ? 'Configured (Resend)' : 'Not Configured'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                    <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Online Payment Gateway</p>
                    <p className={sysConfig.paymentService.configured ? 'text-emerald-800 font-semibold' : 'text-gold-700 font-semibold'}>
                      {sysConfig.paymentService.configured ? sysConfig.paymentService.providers.join(', ') : 'Not Configured'}
                    </p>
                  </div>
                </div>

                {/* Supabase Backend Connection */}
                {supabaseLive && (
                  <div className="border border-slate-200 rounded-lg p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 max-w-xl">
                        <h3 className="font-semibold text-[#0F1E36] flex items-center gap-2">
                          <Database className="w-4 h-4 text-royal-800" />
                          Supabase Backend Connection
                        </h3>
                        <p className="text-[11px] text-slate-600">{supabaseLive.message}</p>
                        {supabaseLive.projectHost && (
                          <p className="text-[10px] font-mono text-slate-500">
                            Host: {supabaseLive.projectHost} · Key tier: {supabaseLive.keyTier}
                            {supabaseLive.latencyMs !== undefined ? ` · ${supabaseLive.latencyMs} ms` : ''}
                          </p>
                        )}
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold border ${
                          supabaseLive.state === 'connected'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : supabaseLive.state === 'tables_missing'
                            ? 'bg-gold-50 text-gold-800 border-gold-200'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {supabaseLive.state === 'connected'
                          ? 'Connected'
                          : supabaseLive.state === 'tables_missing'
                          ? 'Tables Missing'
                          : supabaseLive.state === 'auth_error'
                          ? 'Auth Error'
                          : supabaseLive.state === 'invalid_url'
                          ? 'Invalid URL'
                          : supabaseLive.state === 'unreachable'
                          ? 'Unreachable'
                          : 'Not Configured'}
                      </span>
                    </div>

                    {supabaseLive.setupHint && (
                      <div className="p-3 rounded-md bg-royal-50/70 border border-royal-100 text-[11px] text-royal-900">
                        {supabaseLive.setupHint}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={testingSupabase}
                        onClick={handleTestSupabase}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                      >
                        {testingSupabase ? 'Testing...' : 'Test Supabase Connection'}
                      </button>
                      <button
                        type="button"
                        onClick={() => adminAuthToken && downloadSupabaseSchemaSql(adminAuthToken)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded-md font-medium text-[#0F1E36] hover:bg-slate-50 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download SQL Schema
                      </button>
                    </div>
                  </div>
                )}

                {/* Data stores table */}
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 font-semibold text-[#0F1E36] flex items-center gap-2">
                    <Database className="w-4 h-4 text-royal-800" />
                    Persisted Data Stores
                  </div>
                  <table className="w-full text-left">
                    <tbody className="divide-y divide-slate-100">
                      {sysConfig.stores.map((st) => (
                        <tr key={st.name}>
                          <td className="py-2 px-4 font-mono text-[11px] text-[#0F1E36]">{st.name}</td>
                          <td className="py-2 px-4">{st.exists ? 'Present' : 'Not yet created'}</td>
                          <td className="py-2 px-4 text-right font-mono text-slate-500">
                            {st.exists ? `${(st.sizeBytes / 1024).toFixed(1)} KB` : '0 KB'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Real Checksummed Backup Section */}
                <div className="border border-slate-200 rounded-lg p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-[#0F1E36] flex items-center gap-2">
                        <Archive className="w-4 h-4 text-royal-800" />
                        Real Data Backup Snapshots
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Creates a SHA-256 checksummed JSON archive inside <span className="font-mono">data/backups/</span> covering non-secret platform stores (excludes password hashes, OTPs, sessions, and API keys).
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={backingUp}
                      onClick={handleCreateBackup}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-royal-900 text-white font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      {backingUp ? 'Creating Snapshot...' : 'Create Backup Snapshot'}
                    </button>
                  </div>

                  {settings.backups.length === 0 ? (
                    <p className="text-slate-500 py-2">No backups have been created yet.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 border-t border-slate-200 pt-2">
                      {settings.backups.map((b) => (
                        <li key={b.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-mono text-[11px] font-semibold text-royal-800">{b.fileName}</p>
                            <p className="text-[10px] text-slate-500">
                              {new Date(b.createdAt).toLocaleString('en-GB')} · {(b.sizeBytes / 1024).toFixed(1)} KB · SHA-256: <span className="font-mono">{b.sha256.slice(0, 12)}…</span>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => adminAuthToken && downloadBackupFile(adminAuthToken, b.fileName)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-300 rounded text-[11px] font-medium hover:bg-slate-50 cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            Download
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                    <strong>Safe Recovery Procedure:</strong> Destructive in-browser overwrite restores are intentionally disabled to protect production data. To restore, verify the archive&apos;s SHA-256 checksum, stop the server, back up the current <span className="font-mono">data/</span> folder, and copy verified store files back before restarting.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

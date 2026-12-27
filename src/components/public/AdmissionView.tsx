import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Edit3, FileText, Loader2, Mail, Trash2, Upload } from 'lucide-react';
import { DAYS_OF_WEEK } from '../../data/mockData';
import {
  AdmissionApplication,
  ClassFormat,
  ClassMode,
  DayOfWeek,
  SponsorshipInfo,
  SponsorshipType,
} from '../../types';
import { AdmissionSupportingDocUpload } from '../../types/admissions';
import { useInstitute } from '../../context/InstituteContext';
import { useCms } from '../../context/CmsContext';
import { EmailFallbackPanel } from '../common/EmailFallbackPanel';
import { PreparedEmail, openMailtoLink, prepareAdmissionEmail } from '../../utils/emailDraft';
import { submitPublicAdmission } from '../../utils/admissionsApi';

const STEPS = [
  { num: 1, title: 'Personal' },
  { num: 2, title: 'Contact' },
  { num: 3, title: 'Academic' },
  { num: 4, title: 'Preferences' },
  { num: 5, title: 'Review' },
] as const;

const SPONSORSHIP_OPTIONS: { value: SponsorshipType; label: string; hint: string }[] = [
  { value: 'Not Specified', label: 'Decide later / Not specified', hint: 'Leave tuition sponsorship blank for now.' },
  { value: 'Self-Funded', label: 'Self-Funded', hint: 'Student handles their own tuition.' },
  { value: 'Parent / Guardian', label: 'Parent / Guardian', hint: 'Sponsored financially by a parent or guardian.' },
  { value: 'Relative / Individual Sponsor', label: 'Relative / Individual Sponsor', hint: 'Sponsored by another family member or individual.' },
  { value: 'Organisation / Scholarship', label: 'Organisation / Scholarship', hint: 'Sponsored by an institution, NGO, or scholarship.' },
];

type FormDraft = Omit<AdmissionApplication, 'id' | 'referenceCode' | 'submittedAt'>;

const EMPTY_FORM: FormDraft = {
  fullName: '',
  dateOfBirth: '',
  gender: '',
  nationality: '',
  country: 'Nigeria',
  stateAndCity: '',
  residentialAddress: '',
  email: '',
  phone: '',
  whatsapp: '',
  previousQuranExperience: '',
  currentMemorizationLevel: 'None / Complete Beginner',
  previousIslamicEducation: '',
  learningObjectives: '',
  selectedCourseIds: ['crs-hifz'],
  classFormat: 'Online',
  classMode: 'Individual',
  preferredDays: ['Monday', 'Wednesday', 'Friday'],
  preferredTimes: 'Afternoon (16:00 – 18:00 WAT)',
  sponsorship: {
    type: 'Not Specified',
    sponsorName: '',
    sponsorRelationship: '',
    sponsorEmail: '',
    sponsorPhone: '',
    notes: '',
  },
};

export function AdmissionView() {
  const { preselectedCourseId, clearPreselectedCourse } = useInstitute();
  const { activeContent } = useCms();
  const admission = activeContent.admission;
  const global = activeContent.global;
  const liveCourses = [...activeContent.courses.items].sort(
    (a, b) => a.displayOrder - b.displayOrder
  );

  const [step, setStep] = useState<number>(1);
  const [form, setForm] = useState<FormDraft>(EMPTY_FORM);
  const [currentReadingAbility, setCurrentReadingAbility] = useState('');
  const [otherEducationalExperience, setOtherEducationalExperience] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [supportingDocs, setSupportingDocs] = useState<AdmissionSupportingDocUpload[]>([]);
  const [docError, setDocError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedConfirmation, setSubmittedConfirmation] = useState<{
    referenceCode: string;
    submittedAt: string;
    status: string;
    emailDeliveryMode: string;
    emailDraft: PreparedEmail;
  } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [preparedEmail, setPreparedEmail] = useState<PreparedEmail | null>(null);

  useEffect(() => {
    if (preselectedCourseId) {
      setForm((prev) => ({
        ...prev,
        selectedCourseIds: prev.selectedCourseIds.includes(preselectedCourseId)
          ? prev.selectedCourseIds
          : [...prev.selectedCourseIds, preselectedCourseId],
      }));
      clearPreselectedCourse();
    }
  }, [preselectedCourseId, clearPreselectedCourse]);

  const update = <K extends keyof FormDraft>(key: K, value: FormDraft[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const toggleCourse = (courseId: string) => {
    setForm((prev) => {
      const exists = prev.selectedCourseIds.includes(courseId);
      const next = exists
        ? prev.selectedCourseIds.filter((id) => id !== courseId)
        : [...prev.selectedCourseIds, courseId];
      return { ...prev, selectedCourseIds: next };
    });
    setErrors((prev) => {
      const next = { ...prev };
      delete next.selectedCourseIds;
      return next;
    });
  };

  const toggleDay = (day: DayOfWeek) => {
    setForm((prev) => {
      const exists = prev.preferredDays.includes(day);
      const next = exists ? prev.preferredDays.filter((d) => d !== day) : [...prev.preferredDays, day];
      return { ...prev, preferredDays: next };
    });
    setErrors((prev) => {
      const next = { ...prev };
      delete next.preferredDays;
      return next;
    });
  };

  const updateSponsorship = <K extends keyof SponsorshipInfo>(
    key: K,
    value: SponsorshipInfo[K]
  ) => {
    setForm((prev) => ({
      ...prev,
      sponsorship: {
        ...(prev.sponsorship ?? { type: 'Not Specified' }),
        [key]: value,
      },
    }));
    setErrors((prev) => {
      if (!prev[`sponsorship_${String(key)}`]) return prev;
      const next = { ...prev };
      delete next[`sponsorship_${String(key)}`];
      return next;
    });
  };

  const validateStep = (targetStep: number): boolean => {
    const e: Record<string, string> = {};
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (targetStep === 1) {
      if (!form.fullName.trim()) e.fullName = 'Full name is required.';
      if (!form.dateOfBirth) e.dateOfBirth = 'Date of birth is required.';
      if (!form.gender) e.gender = 'Please select gender.';
      if (!form.nationality.trim()) e.nationality = 'Nationality is required.';
      if (!form.country.trim()) e.country = 'Country is required.';
      if (!form.stateAndCity.trim()) e.stateAndCity = 'State and city are required.';
      if (!form.residentialAddress.trim()) e.residentialAddress = 'Residential address is required.';
    } else if (targetStep === 2) {
      if (!emailRe.test(form.email.trim())) e.email = 'Enter a valid email address.';
      if (!form.phone.trim()) e.phone = 'Phone number is required.';
      if (!form.whatsapp.trim()) e.whatsapp = 'WhatsApp number is required.';
    } else if (targetStep === 3) {
      if (!form.previousQuranExperience.trim()) e.previousQuranExperience = 'Briefly describe prior Qur\'an experience.';
      if (!form.learningObjectives.trim()) e.learningObjectives = 'State your learning objectives.';
    } else if (targetStep === 4) {
      if (form.selectedCourseIds.length === 0) e.selectedCourseIds = 'Select at least one course.';
      if (!form.classFormat) e.classFormat = 'Select Online or Physical format.';
      if (!form.classMode) e.classMode = 'Select Individual or Group mode.';
      if (form.preferredDays.length === 0) e.preferredDays = 'Select at least one preferred day.';
      if (!form.preferredTimes.trim()) e.preferredTimes = 'Indicate preferred class times.';
      if (
        form.sponsorship?.sponsorEmail?.trim() &&
        !emailRe.test(form.sponsorship.sponsorEmail.trim())
      ) {
        e.sponsorship_sponsorEmail = 'Enter a valid sponsor email address.';
      }
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep((s) => Math.min(STEPS.length, s + 1));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleDocUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    setDocError(null);
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (supportingDocs.length + files.length > 3) {
      setDocError('You may attach up to 3 supporting documents.');
      return;
    }
    files.forEach((file) => {
      if (!allowed.includes(file.type)) {
        setDocError('Allowed formats: PDF, PNG, JPEG, or WebP.');
        return;
      }
      if (file.size > 3 * 1024 * 1024) {
        setDocError(`"${file.name}" exceeds the 3 MB file size limit.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setSupportingDocs((prev) =>
            prev.length >= 3
              ? prev
              : [
                  ...prev,
                  {
                    originalName: file.name,
                    mimeType: file.type,
                    dataUrl: reader.result as string,
                  },
                ]
          );
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    setSubmitting(true);
    const selectedCourseTitles = form.selectedCourseIds.map(
      (id) => liveCourses.find((c) => c.id === id)?.title ?? id
    );
    const hasSponsor = Boolean(
      form.sponsorship?.type &&
        form.sponsorship.type !== 'Not Specified' &&
        form.sponsorship.type !== 'Self-Funded'
    );

    const emailDraft = prepareAdmissionEmail(form, liveCourses, {
      recipientEmail: global.email,
      instituteName: global.name,
      fullName: global.fullName,
    });

    const result = await submitPublicAdmission({
      fullName: form.fullName.trim(),
      dateOfBirth: form.dateOfBirth,
      gender: form.gender,
      nationality: form.nationality.trim(),
      country: form.country.trim(),
      stateAndCity: form.stateAndCity.trim(),
      residentialAddress: form.residentialAddress.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      whatsapp: form.whatsapp.trim(),
      previousQuranExperience: form.previousQuranExperience.trim(),
      currentReadingAbility: currentReadingAbility.trim(),
      currentMemorizationLevel: form.currentMemorizationLevel,
      previousIslamicEducation: form.previousIslamicEducation.trim(),
      otherEducationalExperience: otherEducationalExperience.trim(),
      selectedCourseIds: form.selectedCourseIds,
      selectedCourseTitles,
      learningGoals: form.learningObjectives.trim(),
      classFormat: form.classFormat,
      classMode: form.classMode,
      preferredDays: form.preferredDays,
      preferredTimes: form.preferredTimes.trim(),
      additionalInfo: additionalInfo.trim(),
      sponsorship: hasSponsor
        ? {
            hasSponsor: true,
            sponsorType: form.sponsorship?.type,
            sponsorName: form.sponsorship?.sponsorName?.trim(),
            sponsorRelationship: form.sponsorship?.sponsorRelationship?.trim(),
            sponsorEmail: form.sponsorship?.sponsorEmail?.trim(),
            sponsorPhone: form.sponsorship?.sponsorPhone?.trim(),
            billingPreference: form.sponsorship?.notes?.trim(),
          }
        : {
            hasSponsor: false,
            sponsorType: form.sponsorship?.type,
            billingPreference: form.sponsorship?.notes?.trim(),
          },
      supportingDocs,
    });

    setSubmitting(false);
    if (!result.ok) {
      setSubmitError(result.data?.error || 'Could not submit your application. Please review your details and try again.');
      return;
    }

    setSubmittedConfirmation({
      referenceCode: result.data.referenceCode,
      submittedAt: result.data.submittedAt,
      status: result.data.status || 'Pending',
      emailDeliveryMode: result.data.emailDelivery?.deliveryMode || 'not_configured',
      emailDraft,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNew = () => {
    setForm(EMPTY_FORM);
    setCurrentReadingAbility('');
    setOtherEducationalExperience('');
    setAdditionalInfo('');
    setSupportingDocs([]);
    setDocError(null);
    setSubmitError(null);
    setSubmittedConfirmation(null);
    setErrors({});
    setStep(1);
    setPreparedEmail(null);
  };

  const inputClass = (field: string) =>
    `mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20 ${
      errors[field] ? 'border-rose-500' : 'border-slate-300'
    }`;

  return (
    <div>
      {/* Header */}
      <section className="bg-royal-900 text-white islamic-lattice">
        <div className="max-w-7xl mx-auto px-6 py-14 lg:py-16">
          <p className="text-xs font-medium text-gold-400">{admission.eyebrow}</p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-semibold">{admission.title}</h1>
          <p className="mt-3 text-base text-slate-200 max-w-2xl leading-relaxed">
            {admission.introduction}{' '}
            <span className="font-mono text-gold-400">{global.email}</span>
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-6 py-12 space-y-10">
        {/* Registration process summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pb-8 border-b border-slate-200 text-xs">
          {admission.procedureSteps.map((s) => (
            <div key={s.id}>
              <p className="font-mono text-gold-700 font-medium">{s.stepLabel}</p>
              <p className="mt-1 font-semibold text-[#0F1E36]">{s.title}</p>
              <p className="mt-0.5 text-slate-600 leading-relaxed">{s.description}</p>
            </div>
          ))}
        </div>

        {/* Requirements & important notices managed from CMS */}
        {(admission.requirements.length > 0 || admission.importantNotices.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            {admission.requirements.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2.5">
                <h2 className="font-semibold text-[#0F1E36]">{admission.requirementsTitle}</h2>
                <ul className="list-disc pl-4 space-y-1.5 text-slate-600 leading-relaxed">
                  {admission.requirements.map((req, idx) => (
                    <li key={idx}>{req}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="bg-royal-50/70 border border-royal-100 rounded-lg p-5 space-y-2.5">
              <h2 className="font-semibold text-royal-900">Registration Instructions &amp; Notices</h2>
              {admission.registrationInstructions && (
                <p className="text-slate-700 leading-relaxed">{admission.registrationInstructions}</p>
              )}
              {admission.importantNotices.length > 0 && (
                <ul className="list-disc pl-4 space-y-1 text-slate-600 leading-relaxed">
                  {admission.importantNotices.map((notice, idx) => (
                    <li key={idx}>{notice}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Saved application confirmation or optional email fallback */}
        {preparedEmail ? (
          <EmailFallbackPanel
            prepared={preparedEmail}
            title="Optional Email Copy Prepared"
            description={`Your application copy has been formatted for your default email application addressed to ${global.email}.`}
            onStartAnother={handleStartNew}
            startAnotherLabel="Start Another Application"
          />
        ) : submittedConfirmation ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F1E36]">
                  Admission Application Submitted
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  JazakAllahu Khair. Your application has been saved for review by the QAARI Ally Institute admissions office.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <div>
                <p className="text-slate-500">Application Reference</p>
                <p className="mt-1 font-mono text-base font-bold text-royal-900">
                  {submittedConfirmation.referenceCode}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Current Status</p>
                <p className="mt-1 font-semibold text-amber-800">{submittedConfirmation.status}</p>
              </div>
              <div>
                <p className="text-slate-500">Submitted</p>
                <p className="mt-1 font-mono text-slate-700">
                  {new Date(submittedConfirmation.submittedAt).toLocaleString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-md bg-royal-50/70 border border-royal-100 text-xs text-royal-900 leading-relaxed space-y-1.5">
              <p>
                <strong>Important:</strong> Submitting an application does not automatically create or activate a student portal account. After review, the admissions office will contact you regarding next steps.
              </p>
              {submittedConfirmation.emailDeliveryMode === 'sent' ? (
                <p className="text-emerald-800">
                  A confirmation email containing your reference number has been sent to your registered email address.
                </p>
              ) : (
                <p className="text-slate-700">
                  Automated confirmation emails are not configured yet on this server, so please save your reference number (<span className="font-mono font-semibold">{submittedConfirmation.referenceCode}</span>).
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setPreparedEmail(submittedConfirmation.emailDraft);
                  openMailtoLink(submittedConfirmation.emailDraft.mailtoUrl);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                Optional: Send Copy via Email
              </button>
              <button
                type="button"
                onClick={handleStartNew}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 cursor-pointer"
              >
                Submit Another Application
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Step Indicator */}
            <div className="px-6 py-5 bg-slate-50 border-b border-slate-200 overflow-x-auto">
              <ol className="flex items-center justify-between gap-4 min-w-[540px]">
                {STEPS.map((item) => {
                  const isCurrent = step === item.num;
                  const isComplete = step > item.num;
                  return (
                    <li key={item.num} className="flex-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (item.num < step) setStep(item.num);
                        }}
                        disabled={item.num > step}
                        className={`flex items-center gap-2 text-xs whitespace-nowrap ${
                          item.num < step ? 'cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-xs font-semibold border transition-colors ${
                            isCurrent
                              ? 'bg-royal-800 border-royal-800 text-white'
                              : isComplete
                              ? 'bg-emerald-700 border-emerald-700 text-white'
                              : 'bg-white border-slate-300 text-slate-500'
                          }`}
                        >
                          {isComplete ? '✓' : item.num}
                        </span>
                        <span className={isCurrent ? 'font-semibold text-royal-900' : 'text-slate-500'}>
                          {item.title}
                        </span>
                      </button>
                      {item.num < STEPS.length && <div className="flex-1 h-px bg-slate-200" />}
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              {/* STEP 1: Personal Information */}
              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">1. Personal Information</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Applicant details used for student records and class placement.</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block text-xs sm:col-span-2">
                      <span className="font-medium text-slate-700">Full Name *</span>
                      <input type="text" value={form.fullName} onChange={(e) => update('fullName', e.target.value)} placeholder="e.g., Ibrahim Musa Adeyemi" className={inputClass('fullName')} />
                      {errors.fullName && <span className="mt-1 block text-rose-600">{errors.fullName}</span>}
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Date of Birth *</span>
                      <input type="date" value={form.dateOfBirth} onChange={(e) => update('dateOfBirth', e.target.value)} className={inputClass('dateOfBirth')} />
                      {errors.dateOfBirth && <span className="mt-1 block text-rose-600">{errors.dateOfBirth}</span>}
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Gender *</span>
                      <select value={form.gender} onChange={(e) => update('gender', e.target.value as FormDraft['gender'])} className={inputClass('gender')}>
                        <option value="">Select gender</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                      </select>
                      {errors.gender && <span className="mt-1 block text-rose-600">{errors.gender}</span>}
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Nationality *</span>
                      <input type="text" value={form.nationality} onChange={(e) => update('nationality', e.target.value)} placeholder="e.g., Nigerian" className={inputClass('nationality')} />
                      {errors.nationality && <span className="mt-1 block text-rose-600">{errors.nationality}</span>}
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Country *</span>
                      <input type="text" value={form.country} onChange={(e) => update('country', e.target.value)} className={inputClass('country')} />
                      {errors.country && <span className="mt-1 block text-rose-600">{errors.country}</span>}
                    </label>
                    <label className="block text-xs sm:col-span-2">
                      <span className="font-medium text-slate-700">State and City *</span>
                      <input type="text" value={form.stateAndCity} onChange={(e) => update('stateAndCity', e.target.value)} placeholder="e.g., Lagos State, Ikeja" className={inputClass('stateAndCity')} />
                      {errors.stateAndCity && <span className="mt-1 block text-rose-600">{errors.stateAndCity}</span>}
                    </label>
                    <label className="block text-xs sm:col-span-2">
                      <span className="font-medium text-slate-700">Residential Address *</span>
                      <input type="text" value={form.residentialAddress} onChange={(e) => update('residentialAddress', e.target.value)} placeholder="Street address and neighbourhood" className={inputClass('residentialAddress')} />
                      {errors.residentialAddress && <span className="mt-1 block text-rose-600">{errors.residentialAddress}</span>}
                    </label>
                  </div>
                </div>
              )}

              {/* STEP 2: Contact Information */}
              {step === 2 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">2. Contact Information</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Used to share placement calls, timetables, and class access links.</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block text-xs sm:col-span-2">
                      <span className="font-medium text-slate-700">Email Address *</span>
                      <input type="email" value={form.email} onChange={(e) => update('email', e.target.value)} placeholder="student@example.com" className={inputClass('email')} />
                      {errors.email && <span className="mt-1 block text-rose-600">{errors.email}</span>}
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Phone Number *</span>
                      <input type="tel" value={form.phone} onChange={(e) => update('phone', e.target.value)} placeholder="+234..." className={inputClass('phone')} />
                      {errors.phone && <span className="mt-1 block text-rose-600">{errors.phone}</span>}
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">WhatsApp Number *</span>
                      <input type="tel" value={form.whatsapp} onChange={(e) => update('whatsapp', e.target.value)} placeholder="+234..." className={inputClass('whatsapp')} />
                      {errors.whatsapp && <span className="mt-1 block text-rose-600">{errors.whatsapp}</span>}
                    </label>
                  </div>
                </div>
              )}

              {/* STEP 3: Academic Information */}
              {step === 3 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">3. Academic Information</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Helps us assign an appropriate starting track and pace.</p>
                  </div>
                  <div className="space-y-4">
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Previous Qur&apos;an Learning Experience *</span>
                      <textarea rows={3} value={form.previousQuranExperience} onChange={(e) => update('previousQuranExperience', e.target.value)} placeholder="e.g., Completed Qaidah book; currently reading with light Tajweed assistance." className={inputClass('previousQuranExperience')} />
                      {errors.previousQuranExperience && <span className="mt-1 block text-rose-600">{errors.previousQuranExperience}</span>}
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Current Memorization Level</span>
                      <select value={form.currentMemorizationLevel} onChange={(e) => update('currentMemorizationLevel', e.target.value)} className={inputClass('currentMemorizationLevel')}>
                        <option>None / Complete Beginner</option>
                        <option>Selected Short Surahs (An-Nas to Ad-Duhaa)</option>
                        <option>1 Juz (Juz &apos;Amma)</option>
                        <option>2 – 5 Ajza&apos;</option>
                        <option>6 – 15 Ajza&apos;</option>
                        <option>16 – 29 Ajza&apos;</option>
                        <option>Complete Hafiz (Seeking Muraja&apos;ah)</option>
                      </select>
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Current Qur&apos;an Reading Ability (Optional)</span>
                      <select
                        value={currentReadingAbility}
                        onChange={(e) => setCurrentReadingAbility(e.target.value)}
                        className={inputClass('currentReadingAbility')}
                      >
                        <option value="">Select reading level...</option>
                        <option value="Complete Beginner (Cannot read Arabic yet)">Complete Beginner (Cannot read Arabic yet)</option>
                        <option value="Recognizes Arabic letters / Basic Qaidah">Recognizes Arabic letters / Basic Qaidah</option>
                        <option value="Reads slowly without full Tajweed">Reads slowly without full Tajweed</option>
                        <option value="Reads fluently with basic Tajweed">Reads fluently with basic Tajweed</option>
                        <option value="Reads fluently with strong Tajweed">Reads fluently with strong Tajweed</option>
                      </select>
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Previous Islamic Education (Optional)</span>
                      <textarea rows={2} value={form.previousIslamicEducation} onChange={(e) => update('previousIslamicEducation', e.target.value)} placeholder="e.g., Weekend madrasah, Arabic basics, or none yet." className={inputClass('previousIslamicEducation')} />
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Other Educational Experience (Optional)</span>
                      <input type="text" value={otherEducationalExperience} onChange={(e) => setOtherEducationalExperience(e.target.value)} placeholder="Any relevant schooling, certificates, or prior online learning." className={inputClass('otherEducationalExperience')} />
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Learning Objectives *</span>
                      <textarea rows={3} value={form.learningObjectives} onChange={(e) => update('learningObjectives', e.target.value)} placeholder="What goals do you hope to reach over the next 6–12 months?" className={inputClass('learningObjectives')} />
                      {errors.learningObjectives && <span className="mt-1 block text-rose-600">{errors.learningObjectives}</span>}
                    </label>
                  </div>
                </div>
              )}

              {/* STEP 4: Enrolment Preferences & Optional Sponsorship */}
              {step === 4 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">4. Enrolment Preferences</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Select one or more courses and your ideal class structure.</p>
                  </div>

                  <div className="text-xs">
                    <span className="font-medium text-slate-700">Selected Courses *</span>
                    <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {liveCourses.map((course) => {
                        const checked = form.selectedCourseIds.includes(course.id);
                        return (
                          <button
                            key={course.id}
                            type="button"
                            onClick={() => toggleCourse(course.id)}
                            className={`p-3 text-left rounded-md border transition-colors cursor-pointer ${
                              checked
                                ? 'bg-royal-50 border-royal-800 text-royal-900'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-royal-700/50'
                            }`}
                          >
                            <p className="font-semibold text-xs">{course.title}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{course.code} · {course.category}</p>
                          </button>
                        );
                      })}
                    </div>
                    {errors.selectedCourseIds && <p className="mt-1.5 text-rose-600">{errors.selectedCourseIds}</p>}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
                    <div>
                      <span className="font-medium text-slate-700">Class Format *</span>
                      <div className="mt-2 grid grid-cols-2 gap-2.5">
                        {(['Online', 'Physical'] as ClassFormat[]).map((fmt) => (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => update('classFormat', fmt)}
                            className={`py-2.5 px-4 rounded-md border text-xs font-medium cursor-pointer ${
                              form.classFormat === fmt
                                ? 'bg-royal-800 border-royal-800 text-white'
                                : 'bg-white border-slate-300 text-slate-700'
                            }`}
                          >
                            {fmt} Classes
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="font-medium text-slate-700">Class Mode *</span>
                      <div className="mt-2 grid grid-cols-2 gap-2.5">
                        {(['Individual', 'Group'] as ClassMode[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => update('classMode', m)}
                            className={`py-2.5 px-4 rounded-md border text-xs font-medium cursor-pointer ${
                              form.classMode === m
                                ? 'bg-royal-800 border-royal-800 text-white'
                                : 'bg-white border-slate-300 text-slate-700'
                            }`}
                          >
                            {m} Classes
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs">
                    <span className="font-medium text-slate-700">Preferred Days *</span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {DAYS_OF_WEEK.map((d) => {
                        const active = form.preferredDays.includes(d);
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => toggleDay(d)}
                            className={`px-3 py-1.5 rounded-md border text-xs cursor-pointer ${
                              active
                                ? 'bg-royal-800 border-royal-800 text-white font-medium'
                                : 'bg-white border-slate-300 text-slate-700'
                            }`}
                          >
                            {d}
                          </button>
                        );
                      })}
                    </div>
                    {errors.preferredDays && <p className="mt-1.5 text-rose-600">{errors.preferredDays}</p>}
                  </div>

                  <label className="block text-xs">
                    <span className="font-medium text-slate-700">Preferred Time Window *</span>
                    <input
                      type="text"
                      value={form.preferredTimes}
                      onChange={(e) => update('preferredTimes', e.target.value)}
                      placeholder="e.g., 16:00 – 18:00 WAT or Weekend Mornings"
                      className={inputClass('preferredTimes')}
                    />
                    {errors.preferredTimes && <span className="mt-1 block text-rose-600">{errors.preferredTimes}</span>}
                  </label>

                  {/* Optional Tuition & Sponsorship Arrangement — separate from Parent/Guardian account linking */}
                  <div className="pt-6 border-t border-slate-200 space-y-4">
                    <div>
                      <h3 className="font-serif text-xl font-semibold text-[#0F1E36]">
                        Tuition &amp; Sponsorship Arrangement <span className="text-xs font-sans font-normal text-slate-500">(Optional)</span>
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        You may indicate who plans to fund your tuition below, or leave this undecided. Financial sponsorship is kept completely separate from optional Parent / Guardian account linking inside the Student Portal.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                      {SPONSORSHIP_OPTIONS.map((opt) => {
                        const selected = (form.sponsorship?.type ?? 'Not Specified') === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => updateSponsorship('type', opt.value)}
                            className={`p-3 text-left rounded-md border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-royal-50 border-royal-800 text-royal-900'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-royal-700/50'
                            }`}
                          >
                            <p className="font-semibold text-xs">{opt.label}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{opt.hint}</p>
                          </button>
                        );
                      })}
                    </div>

                    {form.sponsorship?.type &&
                      form.sponsorship.type !== 'Self-Funded' &&
                      form.sponsorship.type !== 'Not Specified' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                          <label className="block text-xs">
                            <span className="font-medium text-slate-700">Sponsor / Organisation Name (Optional)</span>
                            <input
                              type="text"
                              value={form.sponsorship.sponsorName ?? ''}
                              onChange={(e) => updateSponsorship('sponsorName', e.target.value)}
                              placeholder="Full name or organisation"
                              className={inputClass('sponsorship_sponsorName')}
                            />
                          </label>
                          <label className="block text-xs">
                            <span className="font-medium text-slate-700">Relationship / Sponsor Role (Optional)</span>
                            <input
                              type="text"
                              value={form.sponsorship.sponsorRelationship ?? ''}
                              onChange={(e) => updateSponsorship('sponsorRelationship', e.target.value)}
                              placeholder="e.g., Uncle, Scholarship Foundation"
                              className={inputClass('sponsorship_sponsorRelationship')}
                            />
                          </label>
                          <label className="block text-xs">
                            <span className="font-medium text-slate-700">Sponsor Email (Optional)</span>
                            <input
                              type="email"
                              value={form.sponsorship.sponsorEmail ?? ''}
                              onChange={(e) => updateSponsorship('sponsorEmail', e.target.value)}
                              placeholder="sponsor@example.com"
                              className={inputClass('sponsorship_sponsorEmail')}
                            />
                            {errors.sponsorship_sponsorEmail && (
                              <span className="mt-1 block text-rose-600">{errors.sponsorship_sponsorEmail}</span>
                            )}
                          </label>
                          <label className="block text-xs">
                            <span className="font-medium text-slate-700">Sponsor Phone (Optional)</span>
                            <input
                              type="tel"
                              value={form.sponsorship.sponsorPhone ?? ''}
                              onChange={(e) => updateSponsorship('sponsorPhone', e.target.value)}
                              placeholder="+234..."
                              className={inputClass('sponsorship_sponsorPhone')}
                            />
                          </label>
                        </div>
                      )}

                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Sponsorship Notes (Optional)</span>
                      <input
                        type="text"
                        value={form.sponsorship?.notes ?? ''}
                        onChange={(e) => updateSponsorship('notes', e.target.value)}
                        placeholder="Any helpful tuition or billing note"
                        className={inputClass('sponsorship_notes')}
                      />
                    </label>
                  </div>

                  {/* Additional Info & Optional Supporting Documents */}
                  <div className="pt-6 border-t border-slate-200 space-y-4 text-xs">
                    <label className="block">
                      <span className="font-medium text-slate-700">Additional Information (Optional)</span>
                      <textarea
                        rows={2}
                        value={additionalInfo}
                        onChange={(e) => setAdditionalInfo(e.target.value)}
                        placeholder="Anything else the admissions office should consider (accessibility needs, timezone notes, etc.)."
                        className={inputClass('additionalInfo')}
                      />
                    </label>

                    <div className="space-y-2">
                      <span className="font-medium text-slate-700 block">
                        Supporting Documents <span className="font-normal text-slate-500">(Optional · PDF, PNG, JPEG, WebP · max 3 MB each, up to 3 files)</span>
                      </span>
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 border border-dashed border-slate-300 rounded-md text-slate-700 hover:border-royal-700 hover:bg-royal-50/40 cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-royal-800" />
                        <span>Attach Supporting Document</span>
                        <input
                          type="file"
                          accept="application/pdf,image/png,image/jpeg,image/webp"
                          multiple
                          onChange={handleDocUpload}
                          className="hidden"
                        />
                      </label>
                      {docError && <p className="text-rose-600">{docError}</p>}
                      {supportingDocs.length > 0 && (
                        <ul className="divide-y divide-slate-200 border border-slate-200 rounded-md bg-slate-50">
                          {supportingDocs.map((doc, idx) => (
                            <li key={`${doc.originalName}-${idx}`} className="px-3 py-2 flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-2 text-slate-700 truncate">
                                <FileText className="w-3.5 h-3.5 text-royal-800 shrink-0" />
                                <span className="truncate">{doc.originalName}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => setSupportingDocs((prev) => prev.filter((_, i) => i !== idx))}
                                className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                aria-label={`Remove ${doc.originalName}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 5: Review Before Submission */}
              {step === 5 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">5. Review &amp; Submit</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Verify every section before preparing your email to{' '}
                      <span className="font-mono font-medium text-royal-800">{global.email}</span>.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-md bg-royal-50 border border-royal-100 text-xs text-royal-900 leading-relaxed">
                    You do not need a Parent / Guardian account to submit your application. If a parent or guardian will monitor your progress later, you can send an optional linking request directly from your Student Portal.
                  </div>

                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg text-xs">
                    {[
                      {
                        stepNum: 1,
                        title: 'Personal Information',
                        rows: [
                          ['Full Name', form.fullName],
                          ['Date of Birth / Gender', `${form.dateOfBirth} · ${form.gender}`],
                          ['Nationality / Country', `${form.nationality} · ${form.country}`],
                          ['Location', `${form.stateAndCity} — ${form.residentialAddress}`],
                        ],
                      },
                      {
                        stepNum: 2,
                        title: 'Contact Information',
                        rows: [
                          ['Email', form.email],
                          ['Phone / WhatsApp', `${form.phone} / ${form.whatsapp}`],
                        ],
                      },
                      {
                        stepNum: 3,
                        title: 'Academic Background',
                        rows: [
                          ['Current Level', form.currentMemorizationLevel],
                          ['Prior Experience', form.previousQuranExperience],
                          ['Islamic Education', form.previousIslamicEducation || 'Not provided'],
                          ['Learning Objectives', form.learningObjectives],
                        ],
                      },
                      {
                        stepNum: 4,
                        title: 'Enrolment Preferences & Optional Sponsorship',
                        rows: [
                          [
                            'Selected Courses',
                            form.selectedCourseIds
                              .map((id) => liveCourses.find((c) => c.id === id)?.title ?? id)
                              .join(', '),
                          ],
                          ['Format & Mode', `${form.classFormat} · ${form.classMode}`],
                          ['Preferred Schedule', `${form.preferredDays.join(', ')} (${form.preferredTimes})`],
                          [
                            'Tuition Arrangement',
                            form.sponsorship?.type
                              ? `${form.sponsorship.type}${
                                  form.sponsorship.sponsorName
                                    ? ` — ${form.sponsorship.sponsorName}`
                                    : ''
                                }`
                              : 'Not Specified',
                          ],
                        ],
                      },
                    ].map((section) => (
                      <div key={section.title} className="p-4 sm:p-5">
                        <div className="flex items-center justify-between mb-2.5">
                          <h3 className="font-semibold text-[#0F1E36]">{section.title}</h3>
                          <button
                            type="button"
                            onClick={() => setStep(section.stepNum)}
                            className="inline-flex items-center gap-1 text-royal-800 hover:underline font-medium cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Edit
                          </button>
                        </div>
                        <dl className="space-y-1.5">
                          {section.rows.map(([k, v]) => (
                            <div key={k} className="grid grid-cols-1 sm:grid-cols-3 gap-1">
                              <dt className="text-slate-500">{k}</dt>
                              <dd className="sm:col-span-2 text-slate-800 font-medium">{v}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    ))}
                  </div>
                  {submitError && (
                    <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800">
                      {submitError}
                    </div>
                  )}
                </div>
              )}

              {/* Navigation Footer */}
              <div className="pt-6 border-t border-slate-200 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  disabled={step === 1 || submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Previous
                </button>

                <span className="text-xs text-slate-500 font-mono">
                  Step {step} of {STEPS.length}
                </span>

                {step < STEPS.length ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 transition-colors cursor-pointer"
                  >
                    Continue
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 px-6 py-2.5 text-xs font-semibold bg-gold-500 text-royal-950 rounded-md hover:bg-gold-400 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Submitting Application...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Submit Admission Application
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Quick Admission FAQs managed from CMS */}
        {admission.faqs.length > 0 && (
          <div className="pt-8 border-t border-slate-200 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">
              {admission.faqsTitle}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {admission.faqs.map((item) => (
                <div key={item.id} className="bg-white border border-slate-200 rounded-lg p-5 text-xs space-y-1.5">
                  <p className="font-semibold text-[#0F1E36]">{item.question}</p>
                  <p className="text-slate-600 leading-relaxed">{item.answer}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

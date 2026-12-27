import { useState } from 'react';
import { ArrowLeft, ArrowRight, Edit3, Info, Mail } from 'lucide-react';
import { COURSES, INSTITUTE_INFO } from '../../data/mockData';
import { TutorApplication } from '../../types';
import { useInstitute } from '../../context/InstituteContext';
import { BrandMark } from '../common/BrandMark';
import { EmailFallbackPanel } from '../common/EmailFallbackPanel';
import { PortalLoginView } from '../common/PortalLoginView';
import type { PortalAuthenticatedUser } from '../../types/academic';
import { LiveTutorPortalView } from './PortalLiveTimetableView';
import { PreparedEmail, openMailtoLink, prepareTutorApplicationEmail } from '../../utils/emailDraft';

const STEPS = [
  { num: 1, title: 'Personal' },
  { num: 2, title: 'Contact' },
  { num: 3, title: 'Education' },
  { num: 4, title: 'Experience' },
  { num: 5, title: 'Additional' },
  { num: 6, title: 'Review' },
] as const;

type TutorDraft = Omit<TutorApplication, 'id' | 'submittedAt'>;

const EMPTY_TUTOR_FORM: TutorDraft = {
  fullName: '',
  gender: '',
  dateOfBirth: '',
  nationality: '',
  country: 'Nigeria',
  stateAndCity: '',
  residentialAddress: '',
  email: '',
  phone: '',
  whatsapp: '',
  highestQualification: '',
  institutionAttended: '',
  islamicEducationBackground: '',
  quranMemorisationStatus: '',
  relevantCertificates: '',
  previousTeachingExperience: '',
  subjectsCanTeach: [],
  yearsOfExperience: '',
  preferredArrangement: 'Online Classes',
  availability: '',
  motivation: '',
  relevantSkills: '',
  additionalComments: '',
};

/**
 * Tutor Portal — Apply to Become a Tutor gateway.
 * No tutors have been recruited or approved yet; applicants must email their full application
 * to qaariallyqurancenter@gmail.com for formal screening. The Tutor Dashboard will only be
 * accessible to approved, recognised tutor accounts once backend authentication launches.
 */
export function TutorPortal() {
  const { navigateToPublicPage, navigateToSection } = useInstitute();
  const [step, setStep] = useState<number>(1);
  const [form, setForm] = useState<TutorDraft>(EMPTY_TUTOR_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [preparedEmail, setPreparedEmail] = useState<PreparedEmail | null>(null);
  const [showTutorSignIn, setShowTutorSignIn] = useState(false);
  const [liveSession, setLiveSession] = useState<{
    token: string;
    user: PortalAuthenticatedUser;
  } | null>(null);

  const update = <K extends keyof TutorDraft>(key: K, value: TutorDraft[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const toggleSubject = (courseId: string) => {
    setForm((prev) => {
      const exists = prev.subjectsCanTeach.includes(courseId);
      return {
        ...prev,
        subjectsCanTeach: exists
          ? prev.subjectsCanTeach.filter((id) => id !== courseId)
          : [...prev.subjectsCanTeach, courseId],
      };
    });
    setErrors((prev) => {
      const next = { ...prev };
      delete next.subjectsCanTeach;
      return next;
    });
  };

  const validateStep = (targetStep: number): boolean => {
    const e: Record<string, string> = {};
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (targetStep === 1) {
      if (!form.fullName.trim()) e.fullName = 'Full name is required.';
      if (!form.gender) e.gender = 'Please select gender.';
      if (!form.dateOfBirth) e.dateOfBirth = 'Date of birth is required.';
      if (!form.nationality.trim()) e.nationality = 'Nationality is required.';
      if (!form.country.trim()) e.country = 'Country is required.';
      if (!form.stateAndCity.trim()) e.stateAndCity = 'State and city are required.';
      if (!form.residentialAddress.trim()) e.residentialAddress = 'Residential address is required.';
    } else if (targetStep === 2) {
      if (!emailRe.test(form.email.trim())) e.email = 'Enter a valid email address.';
      if (!form.phone.trim()) e.phone = 'Phone number is required.';
      if (!form.whatsapp.trim()) e.whatsapp = 'WhatsApp number is required.';
    } else if (targetStep === 3) {
      if (!form.highestQualification.trim()) e.highestQualification = 'Highest educational qualification is required.';
      if (!form.institutionAttended.trim()) e.institutionAttended = 'Institution attended is required.';
      if (!form.islamicEducationBackground.trim()) e.islamicEducationBackground = 'Describe your Islamic education background.';
      if (!form.quranMemorisationStatus.trim()) e.quranMemorisationStatus = 'Specify your Qur\'an memorisation status.';
    } else if (targetStep === 4) {
      if (!form.previousTeachingExperience.trim()) e.previousTeachingExperience = 'Describe your previous teaching experience.';
      if (form.subjectsCanTeach.length === 0) e.subjectsCanTeach = 'Select at least one subject or course you can teach.';
      if (!form.yearsOfExperience.trim()) e.yearsOfExperience = 'Specify years of teaching experience.';
      if (!form.availability.trim()) e.availability = 'Indicate your weekly availability.';
    } else if (targetStep === 5) {
      if (!form.motivation.trim()) e.motivation = `Please explain why you want to teach at ${INSTITUTE_INFO.name}.`;
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep((s) => Math.min(6, s + 1));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmit = () => {
    const emailDraft = prepareTutorApplicationEmail(form, COURSES);
    setPreparedEmail(emailDraft);
    openMailtoLink(emailDraft.mailtoUrl);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNew = () => {
    setForm(EMPTY_TUTOR_FORM);
    setErrors({});
    setStep(1);
    setPreparedEmail(null);
  };

  const inputClass = (field: string) =>
    `mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20 ${
      errors[field] ? 'border-rose-500' : 'border-slate-300'
    }`;

  if (liveSession) {
    return (
      <LiveTutorPortalView
        token={liveSession.token}
        user={liveSession.user}
        onLogout={() => {
          setLiveSession(null);
          setShowTutorSignIn(false);
        }}
      />
    );
  }

  if (showTutorSignIn) {
    return (
      <PortalLoginView
        roleLabel="Tutor Portal"
        heading="Approved Tutor Sign In"
        subtitle="Access your assigned classes, enrolled students, weekly teaching timetable, and attendance recording."
        identifierLabel="Tutor ID or Email Address"
        identifierPlaceholder="Enter your Tutor ID or registered email"
        identifierHint="Tutor accounts are provisioned by the institute after formal screening and approval."
        instructions={[
          'Only approved and activated tutor accounts can sign in here.',
          'Institutional schedules are managed by administration; tutors record class attendance.',
          'Prospective tutors may apply through the Apply to Become a Tutor page.',
        ]}
        primaryLinkLabel="Apply to Become a Tutor"
        onPrimaryLink={() => setShowTutorSignIn(false)}
        onBackHome={() => navigateToPublicPage('home')}
        onSwitchRole={[
          { label: 'Student Portal', onClick: () => navigateToSection('student') },
          { label: 'Parent / Guardian Portal', onClick: () => navigateToSection('parent') },
        ]}
        accountCategory="tutors"
        onAuthenticated={setLiveSession}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F1E36]">
      {/* Header preserving existing brand bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigateToPublicPage('home')}
            className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <BrandMark size={30} />
            <span className="font-serif text-lg font-semibold text-royal-900">
              {INSTITUTE_INFO.name}
            </span>
          </button>

          <div className="flex items-center gap-4 text-xs font-medium">
            <button
              type="button"
              onClick={() => navigateToSection('student')}
              className="hidden sm:inline text-slate-600 hover:text-royal-900 cursor-pointer whitespace-nowrap"
            >
              Student Portal
            </button>
            <button
              type="button"
              onClick={() => navigateToSection('parent')}
              className="hidden sm:inline text-slate-600 hover:text-royal-900 cursor-pointer whitespace-nowrap"
            >
              Parent Portal
            </button>
            <button
              type="button"
              onClick={() => setShowTutorSignIn(true)}
              className="px-2.5 py-1.5 border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer whitespace-nowrap"
            >
              Tutor Sign In
            </button>
            <button
              type="button"
              onClick={() => navigateToPublicPage('home')}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-royal-900 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Website
            </button>
          </div>
        </div>
      </header>

      {/* Hero Banner matching AdmissionView */}
      <section className="bg-royal-900 text-white islamic-lattice">
        <div className="max-w-7xl mx-auto px-6 py-14 lg:py-16">
          <p className="text-xs font-medium text-gold-400">Tutor Recruitment Gateway</p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-semibold">
            Apply to Become a Tutor
          </h1>
          <p className="mt-3 text-base text-slate-200 max-w-2xl leading-relaxed">
            {INSTITUTE_INFO.fullName} invites qualified Qur&apos;an, Arabic, and Islamic Studies educators to apply for screening and future teaching placement.
          </p>
        </div>
      </section>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-12 space-y-8">
        {/* Honest Empty-State Notice */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-start gap-3 text-xs text-slate-700 leading-relaxed">
          <Info className="w-4 h-4 text-royal-800 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-[#0F1E36]">
              No approved tutor account exists yet. Apply to become a tutor at {INSTITUTE_INFO.name}.
            </p>
            <p className="mt-1 text-slate-600">
              All tutor recruitment, screening, and approvals are handled separately by the institute. Submitting this application opens your email app addressed to{' '}
              <span className="font-mono font-medium text-royal-800">{INSTITUTE_INFO.email}</span>. No applicant is automatically approved as a tutor.
            </p>
          </div>
        </div>

        {preparedEmail ? (
          <EmailFallbackPanel
            prepared={preparedEmail}
            title="Tutor Application Email Prepared"
            description={`Your complete tutor application details have been formatted for review in your default email application addressed to ${INSTITUTE_INFO.email}.`}
            onStartAnother={handleStartNew}
            startAnotherLabel="Start a New Tutor Application"
          />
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
                    <p className="text-xs text-slate-500 mt-0.5">Fields marked * are required.</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block text-xs sm:col-span-2">
                      <span className="font-medium text-slate-700">Full Name *</span>
                      <input type="text" value={form.fullName} onChange={(e) => update('fullName', e.target.value)} placeholder="Enter your full name" className={inputClass('fullName')} />
                      {errors.fullName && <span className="mt-1 block text-rose-600">{errors.fullName}</span>}
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Gender *</span>
                      <select value={form.gender} onChange={(e) => update('gender', e.target.value as TutorDraft['gender'])} className={inputClass('gender')}>
                        <option value="">Select gender</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                      </select>
                      {errors.gender && <span className="mt-1 block text-rose-600">{errors.gender}</span>}
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Date of Birth *</span>
                      <input type="date" value={form.dateOfBirth} onChange={(e) => update('dateOfBirth', e.target.value)} className={inputClass('dateOfBirth')} />
                      {errors.dateOfBirth && <span className="mt-1 block text-rose-600">{errors.dateOfBirth}</span>}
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
                      <input type="text" value={form.stateAndCity} onChange={(e) => update('stateAndCity', e.target.value)} placeholder="e.g., Oyo State, Ibadan" className={inputClass('stateAndCity')} />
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
                    <p className="text-xs text-slate-500 mt-0.5">Used to contact applicants regarding screening and interviews.</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block text-xs sm:col-span-2">
                      <span className="font-medium text-slate-700">Email Address *</span>
                      <input type="email" value={form.email} onChange={(e) => update('email', e.target.value)} placeholder="you@example.com" className={inputClass('email')} />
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

              {/* STEP 3: Educational Background */}
              {step === 3 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">3. Educational Background</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Provide your academic and Islamic education credentials.</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Highest Educational Qualification *</span>
                      <input type="text" value={form.highestQualification} onChange={(e) => update('highestQualification', e.target.value)} placeholder="e.g., B.A. Islamic Studies, NCE, B.Sc." className={inputClass('highestQualification')} />
                      {errors.highestQualification && <span className="mt-1 block text-rose-600">{errors.highestQualification}</span>}
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Institution Attended *</span>
                      <input type="text" value={form.institutionAttended} onChange={(e) => update('institutionAttended', e.target.value)} placeholder="University, college, or Islamic institute" className={inputClass('institutionAttended')} />
                      {errors.institutionAttended && <span className="mt-1 block text-rose-600">{errors.institutionAttended}</span>}
                    </label>
                    <label className="block text-xs sm:col-span-2">
                      <span className="font-medium text-slate-700">Islamic Education Background *</span>
                      <textarea rows={3} value={form.islamicEducationBackground} onChange={(e) => update('islamicEducationBackground', e.target.value)} placeholder="Madrasah training, Arabic studies, Tajweed, or scholarly studies" className={inputClass('islamicEducationBackground')} />
                      {errors.islamicEducationBackground && <span className="mt-1 block text-rose-600">{errors.islamicEducationBackground}</span>}
                    </label>
                    <label className="block text-xs sm:col-span-2">
                      <span className="font-medium text-slate-700">Qur&apos;an Memorisation Status *</span>
                      <select value={form.quranMemorisationStatus} onChange={(e) => update('quranMemorisationStatus', e.target.value)} className={inputClass('quranMemorisationStatus')}>
                        <option value="">Select memorisation status</option>
                        <option value="Complete Hafiz (30 Ajza')">Complete Hafiz (30 Ajza&apos;)</option>
                        <option value="Complete Hafiz with Ijazah">Complete Hafiz with Ijazah</option>
                        <option value="15 – 29 Ajza' Memorised">15 – 29 Ajza&apos; Memorised</option>
                        <option value="5 – 14 Ajza' Memorised">5 – 14 Ajza&apos; Memorised</option>
                        <option value="1 – 4 Ajza' Memorised">1 – 4 Ajza&apos; Memorised</option>
                        <option value="Selected Surahs / Fluent Reader">Selected Surahs / Fluent Reader</option>
                      </select>
                      {errors.quranMemorisationStatus && <span className="mt-1 block text-rose-600">{errors.quranMemorisationStatus}</span>}
                    </label>
                    <label className="block text-xs sm:col-span-2">
                      <span className="font-medium text-slate-700">Relevant Certificates or Qualifications</span>
                      <textarea rows={2} value={form.relevantCertificates} onChange={(e) => update('relevantCertificates', e.target.value)} placeholder="Ijazah, Tajweed certificates, teaching diplomas (optional)" className={inputClass('relevantCertificates')} />
                    </label>
                  </div>
                </div>
              )}

              {/* STEP 4: Teaching Experience */}
              {step === 4 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">4. Teaching Experience</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Select all courses you are qualified to teach and specify your availability.</p>
                  </div>
                  <label className="block text-xs">
                    <span className="font-medium text-slate-700">Previous Teaching Experience *</span>
                    <textarea rows={3} value={form.previousTeachingExperience} onChange={(e) => update('previousTeachingExperience', e.target.value)} placeholder="Schools, online academies, private tutoring, age groups taught" className={inputClass('previousTeachingExperience')} />
                    {errors.previousTeachingExperience && <span className="mt-1 block text-rose-600">{errors.previousTeachingExperience}</span>}
                  </label>

                  <div className="text-xs">
                    <span className="font-medium text-slate-700">Subjects / Courses You Can Teach *</span>
                    <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {COURSES.map((course) => {
                        const checked = form.subjectsCanTeach.includes(course.id);
                        return (
                          <button
                            key={course.id}
                            type="button"
                            onClick={() => toggleSubject(course.id)}
                            className={`p-3 text-left rounded-md border transition-colors cursor-pointer ${
                              checked
                                ? 'bg-royal-50 border-royal-800 text-royal-900'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-royal-700/50'
                            }`}
                          >
                            <p className="font-semibold text-xs">{course.title}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{course.code}</p>
                          </button>
                        );
                      })}
                    </div>
                    {errors.subjectsCanTeach && <p className="mt-1.5 text-rose-600">{errors.subjectsCanTeach}</p>}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Years of Experience *</span>
                      <input type="text" value={form.yearsOfExperience} onChange={(e) => update('yearsOfExperience', e.target.value)} placeholder="e.g., 3 years" className={inputClass('yearsOfExperience')} />
                      {errors.yearsOfExperience && <span className="mt-1 block text-rose-600">{errors.yearsOfExperience}</span>}
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Preferred Teaching Arrangement *</span>
                      <select value={form.preferredArrangement} onChange={(e) => update('preferredArrangement', e.target.value)} className={inputClass('preferredArrangement')}>
                        <option>Online Classes</option>
                        <option>Physical Classes</option>
                        <option>Both Online and Physical</option>
                        <option>Individual One-on-One Only</option>
                        <option>Group Cohorts Only</option>
                      </select>
                    </label>
                    <label className="block text-xs sm:col-span-2">
                      <span className="font-medium text-slate-700">Availability *</span>
                      <input type="text" value={form.availability} onChange={(e) => update('availability', e.target.value)} placeholder="e.g., Mon–Fri 16:00–20:00 WAT, Sat mornings" className={inputClass('availability')} />
                      {errors.availability && <span className="mt-1 block text-rose-600">{errors.availability}</span>}
                    </label>
                  </div>
                </div>
              )}

              {/* STEP 5: Additional Information */}
              {step === 5 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">5. Additional Information</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Share your motivation and any supporting skills.</p>
                  </div>
                  <div className="space-y-4">
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Why do you want to teach at {INSTITUTE_INFO.name}? *</span>
                      <textarea rows={4} value={form.motivation} onChange={(e) => update('motivation', e.target.value)} placeholder="Share your teaching vision and commitment to Qur'anic education" className={inputClass('motivation')} />
                      {errors.motivation && <span className="mt-1 block text-rose-600">{errors.motivation}</span>}
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Relevant Skills</span>
                      <textarea rows={2} value={form.relevantSkills} onChange={(e) => update('relevantSkills', e.target.value)} placeholder="e.g., Digital classroom tools, child pedagogy, fluent English/Yoruba/Arabic" className={inputClass('relevantSkills')} />
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-slate-700">Additional Comments</span>
                      <textarea rows={2} value={form.additionalComments} onChange={(e) => update('additionalComments', e.target.value)} placeholder="Anything else you would like the institute to know (optional)" className={inputClass('additionalComments')} />
                    </label>
                  </div>
                </div>
              )}

              {/* STEP 6: Review Before Submission */}
              {step === 6 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">6. Review &amp; Prepare Email</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Review all details carefully. Clicking below opens your email client addressed to{' '}
                      <span className="font-mono font-medium text-royal-800">{INSTITUTE_INFO.email}</span>.
                    </p>
                  </div>

                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg text-xs">
                    {[
                      {
                        stepNum: 1,
                        title: 'Personal Information',
                        rows: [
                          ['Full Name', form.fullName],
                          ['Gender / Date of Birth', `${form.gender} · ${form.dateOfBirth}`],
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
                        title: 'Educational Background',
                        rows: [
                          ['Qualification', `${form.highestQualification} — ${form.institutionAttended}`],
                          ['Islamic Education', form.islamicEducationBackground],
                          ['Memorisation Status', form.quranMemorisationStatus],
                          ['Certificates', form.relevantCertificates || 'Not provided'],
                        ],
                      },
                      {
                        stepNum: 4,
                        title: 'Teaching Experience',
                        rows: [
                          ['Experience', `${form.yearsOfExperience} — ${form.previousTeachingExperience}`],
                          [
                            'Subjects',
                            form.subjectsCanTeach
                              .map((id) => COURSES.find((c) => c.id === id)?.title ?? id)
                              .join(', '),
                          ],
                          ['Arrangement', form.preferredArrangement],
                          ['Availability', form.availability],
                        ],
                      },
                      {
                        stepNum: 5,
                        title: 'Additional Information',
                        rows: [
                          ['Motivation', form.motivation],
                          ['Relevant Skills', form.relevantSkills || 'Not provided'],
                          ['Comments', form.additionalComments || 'Not provided'],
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
                </div>
              )}

              {/* Navigation Footer */}
              <div className="pt-6 border-t border-slate-200 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  disabled={step === 1}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Previous
                </button>

                <span className="text-xs text-slate-500 font-mono">
                  Step {step} of {STEPS.length}
                </span>

                {step < 6 ? (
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
                    className="inline-flex items-center gap-1.5 px-6 py-2.5 text-xs font-semibold bg-gold-500 text-royal-950 rounded-md hover:bg-gold-400 transition-colors cursor-pointer"
                  >
                    <Mail className="w-4 h-4" />
                    Submit via Email
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

import { AdmissionApplication, Course, TutorApplication } from '../types';
import { INSTITUTE_INFO } from '../data/mockData';

export interface PreparedEmail {
  recipient: string;
  subject: string;
  body: string;
  mailtoUrl: string;
}

const buildMailtoUrl = (recipient: string, subject: string, body: string): string => {
  const encodedSubject = encodeURIComponent(subject);
  const encodedBody = encodeURIComponent(body);
  return `mailto:${recipient}?subject=${encodedSubject}&body=${encodedBody}`;
};

export function prepareAdmissionEmail(
  form: Omit<AdmissionApplication, 'id' | 'referenceCode' | 'submittedAt'>,
  courses: Course[],
  overrides?: { recipientEmail?: string; instituteName?: string; fullName?: string }
): PreparedEmail {
  const recipient = overrides?.recipientEmail || INSTITUTE_INFO.email;
  const instName = overrides?.instituteName || INSTITUTE_INFO.name;
  const instFullName = overrides?.fullName || INSTITUTE_INFO.fullName;

  const selectedCourseNames = form.selectedCourseIds
    .map((id) => {
      const c = courses.find((item) => item.id === id);
      return c ? `${c.title} (${c.code})` : id;
    })
    .join(', ');

  const bodyLines = [
    `Assalamu 'Alaikum,`,
    ``,
    `Please find my completed Student Admission Application for ${instFullName}.`,
    ``,
    `=== 1. PERSONAL INFORMATION ===`,
    `Full Name: ${form.fullName}`,
    `Date of Birth: ${form.dateOfBirth}`,
    `Gender: ${form.gender}`,
    `Nationality: ${form.nationality}`,
    `Country: ${form.country}`,
    `State and City: ${form.stateAndCity}`,
    `Residential Address: ${form.residentialAddress}`,
    ``,
    `=== 2. CONTACT INFORMATION ===`,
    `Email Address: ${form.email}`,
    `Phone Number: ${form.phone}`,
    `WhatsApp Number: ${form.whatsapp}`,
    ``,
    `=== 3. ACADEMIC INFORMATION ===`,
    `Previous Qur'an Learning Experience: ${form.previousQuranExperience}`,
    `Current Memorization Level: ${form.currentMemorizationLevel}`,
    `Previous Islamic Education: ${form.previousIslamicEducation || 'Not provided'}`,
    `Learning Objectives: ${form.learningObjectives}`,
    ``,
    `=== 4. ENROLMENT PREFERENCES ===`,
    `Selected Courses: ${selectedCourseNames}`,
    `Class Format: ${form.classFormat}`,
    `Class Mode: ${form.classMode}`,
    `Preferred Days: ${form.preferredDays.join(', ')}`,
    `Preferred Times: ${form.preferredTimes}`,
    ``,
    `=== 5. OPTIONAL TUITION & SPONSORSHIP ARRANGEMENT ===`,
    `Arrangement Type: ${form.sponsorship?.type || 'Not Specified'}`,
    ...(form.sponsorship &&
    form.sponsorship.type !== 'Self-Funded' &&
    form.sponsorship.type !== 'Not Specified'
      ? [
          `Sponsor Name: ${form.sponsorship.sponsorName || 'Not provided'}`,
          `Sponsor Relationship / Organisation Type: ${form.sponsorship.sponsorRelationship || 'Not provided'}`,
          `Sponsor Email: ${form.sponsorship.sponsorEmail || 'Not provided'}`,
          `Sponsor Phone: ${form.sponsorship.sponsorPhone || 'Not provided'}`,
        ]
      : []),
    ...(form.sponsorship?.notes ? [`Notes: ${form.sponsorship.notes}`] : []),
    ``,
    `Note: Parent/Guardian account linking is optional and handled separately inside the Student Portal.`,
    `Submitted from: ${instName} Website Admission Form`,
  ];

  const subject = `New Student Admission Application – ${instName}`;
  const body = bodyLines.join('\n');
  return {
    recipient,
    subject,
    body,
    mailtoUrl: buildMailtoUrl(recipient, subject, body),
  };
}

export function prepareTutorApplicationEmail(
  form: Omit<TutorApplication, 'id' | 'submittedAt'>,
  courses: Course[]
): PreparedEmail {
  const selectedSubjects = form.subjectsCanTeach
    .map((id) => {
      const c = courses.find((item) => item.id === id);
      return c ? `${c.title} (${c.code})` : id;
    })
    .join(', ');

  const bodyLines = [
    `Assalamu 'Alaikum,`,
    ``,
    `Please find my Tutor Application for ${INSTITUTE_INFO.fullName}.`,
    ``,
    `=== 1. PERSONAL INFORMATION ===`,
    `Full Name: ${form.fullName}`,
    `Gender: ${form.gender}`,
    `Date of Birth: ${form.dateOfBirth}`,
    `Nationality: ${form.nationality}`,
    `Country: ${form.country}`,
    `State and City: ${form.stateAndCity}`,
    `Residential Address: ${form.residentialAddress}`,
    ``,
    `=== 2. CONTACT INFORMATION ===`,
    `Email Address: ${form.email}`,
    `Phone Number: ${form.phone}`,
    `WhatsApp Number: ${form.whatsapp}`,
    ``,
    `=== 3. EDUCATIONAL BACKGROUND ===`,
    `Highest Educational Qualification: ${form.highestQualification}`,
    `Institution Attended: ${form.institutionAttended}`,
    `Islamic Education Background: ${form.islamicEducationBackground}`,
    `Qur'an Memorisation Status: ${form.quranMemorisationStatus}`,
    `Relevant Certificates / Qualifications: ${form.relevantCertificates || 'Not provided'}`,
    ``,
    `=== 4. TEACHING EXPERIENCE ===`,
    `Previous Teaching Experience: ${form.previousTeachingExperience}`,
    `Subjects / Courses Applicant Can Teach: ${selectedSubjects}`,
    `Years of Experience: ${form.yearsOfExperience}`,
    `Preferred Teaching Arrangement: ${form.preferredArrangement}`,
    `Availability: ${form.availability}`,
    ``,
    `=== 5. ADDITIONAL INFORMATION ===`,
    `Why I Want to Teach at ${INSTITUTE_INFO.name}: ${form.motivation}`,
    `Relevant Skills: ${form.relevantSkills || 'Not provided'}`,
    `Additional Comments: ${form.additionalComments || 'Not provided'}`,
    ``,
    `Submitted from: ${INSTITUTE_INFO.name} Tutor Application Gateway`,
  ];

  const subject = `Tutor Application – ${INSTITUTE_INFO.name}`;
  const body = bodyLines.join('\n');
  return {
    recipient: INSTITUTE_INFO.email,
    subject,
    body,
    mailtoUrl: buildMailtoUrl(INSTITUTE_INFO.email, subject, body),
  };
}

export function prepareEnquiryEmail(
  entry: {
    fullName: string;
    email: string;
    phone: string;
    subject: string;
    message: string;
  },
  overrides?: { recipientEmail?: string; instituteName?: string }
): PreparedEmail {
  const recipient = overrides?.recipientEmail || INSTITUTE_INFO.email;
  const instName = overrides?.instituteName || INSTITUTE_INFO.name;
  const subject = `Website Enquiry: ${entry.subject} – ${instName}`;
  const body = [
    `Assalamu 'Alaikum,`,
    ``,
    `Name: ${entry.fullName}`,
    `Email: ${entry.email}`,
    `Phone / WhatsApp: ${entry.phone || 'Not provided'}`,
    `Topic: ${entry.subject}`,
    ``,
    `Message:`,
    entry.message,
  ].join('\n');

  return {
    recipient,
    subject,
    body,
    mailtoUrl: buildMailtoUrl(recipient, subject, body),
  };
}

export function openMailtoLink(url: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

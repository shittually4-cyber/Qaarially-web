export interface EmailDeliveryResult {
  delivered: boolean;
  deliveryMode: 'sent' | 'not_configured' | 'failed';
  provider: 'resend' | 'none';
  messageId?: string;
  error?: string;
  setupHint?: string;
}

const INSTITUTE_NAME = "QAARI Ally Institute for Qur'an Memorization and Islamic Studies";
const INSTITUTE_EMAIL = 'qaariallyqurancenter@gmail.com';

export function getEmailServiceStatus() {
  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const smtpHost = (process.env.SMTP_HOST || '').trim();
  const fromAddress = (process.env.EMAIL_FROM || '').trim();

  if (resendApiKey) {
    return {
      configured: true,
      provider: 'resend' as const,
      fromAddress: fromAddress || `QAARI Ally Institute <onboarding@resend.dev>`,
      setupHint: fromAddress
        ? null
        : 'Resend API key detected. Set EMAIL_FROM to a verified sender domain (e.g. "QAARI Ally Institute <noreply@yourdomain.com>") for full production deliverability.',
    };
  }

  return {
    configured: false,
    provider: 'none' as const,
    fromAddress: INSTITUTE_EMAIL,
    setupHint: smtpHost
      ? 'SMTP_HOST is set, but this server uses HTTPS email delivery via Resend. Add RESEND_API_KEY (and optionally EMAIL_FROM) in server secrets to enable live email sending.'
      : 'Automated email delivery is not configured yet. Add RESEND_API_KEY (and optionally EMAIL_FROM) in Settings → Secrets to send real invitation, 6-digit OTP, activation, and password reset emails.',
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapTemplate(title: string, bodyHtml: string, footerNote: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F4F6F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F1E36;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4F6F9;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;">
            <tr>
              <td style="background-color:#0F274B;padding:24px 32px;border-bottom:3px solid #C89B2B;">
                <p style="margin:0;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#DDB54D;font-weight:600;">QAARI ALLY INSTITUTE</p>
                <h1 style="margin:6px 0 0;font-family:Georgia,serif;font-size:20px;font-weight:600;color:#FFFFFF;">${escapeHtml(title)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px;font-size:14px;line-height:1.65;color:#1E293B;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="background-color:#F8FAFC;padding:18px 32px;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B;line-height:1.5;">
                <p style="margin:0 0 4px;">${escapeHtml(footerNote)}</p>
                <p style="margin:0;">${escapeHtml(INSTITUTE_NAME)} · <a href="mailto:${INSTITUTE_EMAIL}" style="color:#163A70;text-decoration:none;">${INSTITUTE_EMAIL}</a></p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildNewAccountInvitationEmail(params: {
  fullName: string;
  roleLabel: string;
  accountId: string;
  otp: string;
  expiresInMinutes: number;
  portalUrl?: string;
}) {
  const safeName = escapeHtml(params.fullName);
  const safeRole = escapeHtml(params.roleLabel);
  const safeId = escapeHtml(params.accountId);
  const safeOtp = escapeHtml(params.otp);
  const portalHint = params.portalUrl
    ? `<p style="margin:16px 0 0;"><a href="${escapeHtml(params.portalUrl)}" style="display:inline-block;padding:10px 20px;background-color:#0F274B;color:#FFFFFF;text-decoration:none;border-radius:6px;font-weight:600;font-size:13px;">Verify &amp; Activate Account</a></p>`
    : '';

  return {
    subject: `Your ${params.roleLabel} Account Invitation — QAARI Ally Institute`,
    html: wrapTemplate(
      'Welcome to QAARI Ally Institute',
      `<p style="margin:0 0 12px;">Assalamu Alaikum ${safeName},</p>
       <p style="margin:0 0 12px;">An administrator has created your <strong>${safeRole}</strong> account (${safeId}) at ${escapeHtml(INSTITUTE_NAME)}.</p>
       <p style="margin:0 0 16px;">To verify your email address and set your initial password, enter the six-digit verification code below on the portal verification screen:</p>
       <div style="margin:20px 0;padding:16px;text-align:center;background-color:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;">
         <span style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:0.35em;color:#0F274B;">${safeOtp}</span>
       </div>
       <p style="margin:0 0 12px;font-size:13px;color:#475569;">This code expires in <strong>${params.expiresInMinutes} minutes</strong> and can only be used once. Do not share this code with anyone.</p>
       ${portalHint}`,
      'If you were not expecting an invitation from QAARI Ally Institute, you may safely ignore this message.'
    ),
    text: `Assalamu Alaikum ${params.fullName},\n\nAn administrator has created your ${params.roleLabel} account (${params.accountId}) at ${INSTITUTE_NAME}.\n\nYour 6-digit email verification code is: ${params.otp}\n\nThis code expires in ${params.expiresInMinutes} minutes and can only be used once.\n\nIf you did not expect this invitation, please ignore this email or contact ${INSTITUTE_EMAIL}.`,
  };
}

export function buildOtpVerificationEmail(params: {
  fullName: string;
  otp: string;
  expiresInMinutes: number;
  purpose: 'activation' | 'password_reset';
}) {
  const isReset = params.purpose === 'password_reset';
  const heading = isReset ? 'Password Reset Verification Code' : 'Email Verification Code';
  return {
    subject: `${heading} — QAARI Ally Institute`,
    html: wrapTemplate(
      heading,
      `<p style="margin:0 0 12px;">Assalamu Alaikum ${escapeHtml(params.fullName)},</p>
       <p style="margin:0 0 16px;">Use the six-digit verification code below to ${
         isReset ? 'confirm your password reset request' : 'verify your email address'
       }:</p>
       <div style="margin:20px 0;padding:16px;text-align:center;background-color:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;">
         <span style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:0.35em;color:#0F274B;">${escapeHtml(params.otp)}</span>
       </div>
       <p style="margin:0 0 12px;font-size:13px;color:#475569;">This code expires in <strong>${params.expiresInMinutes} minutes</strong> and becomes invalid immediately once used or replaced by a newer code.</p>`,
      'If you did not request this code, no changes have been made to your account.'
    ),
    text: `Assalamu Alaikum ${params.fullName},\n\nYour 6-digit ${isReset ? 'password reset' : 'email verification'} code is: ${params.otp}\n\nIt expires in ${params.expiresInMinutes} minutes and can only be used once.\n\nContact: ${INSTITUTE_EMAIL}`,
  };
}

export function buildAccountActivatedEmail(params: {
  fullName: string;
  roleLabel: string;
  accountId: string;
}) {
  return {
    subject: 'Your QAARI Ally Institute Account Is Active',
    html: wrapTemplate(
      'Account Activated',
      `<p style="margin:0 0 12px;">Assalamu Alaikum ${escapeHtml(params.fullName)},</p>
       <p style="margin:0 0 12px;">Your email verification and password setup are complete. Your <strong>${escapeHtml(params.roleLabel)}</strong> account (<strong>${escapeHtml(params.accountId)}</strong>) is now activated and ready for portal access.</p>
       <p style="margin:0;">You may sign in using your registered email address or Account ID together with the password you created.</p>`,
      'For security, never share your password with anyone including institute staff.'
    ),
    text: `Assalamu Alaikum ${params.fullName},\n\nYour ${params.roleLabel} account (${params.accountId}) at ${INSTITUTE_NAME} is now active. You may sign in with your registered email address or Account ID and the password you created.\n\nContact: ${INSTITUTE_EMAIL}`,
  };
}

export function buildPasswordResetEmail(params: {
  fullName: string;
  otp: string;
  expiresInMinutes: number;
  initiatedByAdmin: boolean;
}) {
  return {
    subject: 'Password Reset Request — QAARI Ally Institute',
    html: wrapTemplate(
      'Password Reset Request',
      `<p style="margin:0 0 12px;">Assalamu Alaikum ${escapeHtml(params.fullName)},</p>
       <p style="margin:0 0 12px;">${
         params.initiatedByAdmin
           ? 'An institute administrator has initiated a password reset for your account.'
           : 'We received a request to reset the password for your QAARI Ally Institute account.'
       }</p>
       <p style="margin:0 0 16px;">Enter this six-digit verification code on the portal password reset screen to choose a new password:</p>
       <div style="margin:20px 0;padding:16px;text-align:center;background-color:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;">
         <span style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:0.35em;color:#0F274B;">${escapeHtml(params.otp)}</span>
       </div>
       <p style="margin:0;font-size:13px;color:#475569;">This code expires in <strong>${params.expiresInMinutes} minutes</strong> and can only be used once.</p>`,
      'If you did not request a password reset, please notify the institute administrator immediately.'
    ),
    text: `Assalamu Alaikum ${params.fullName},\n\nYour 6-digit password reset code is: ${params.otp}\n\nThis code expires in ${params.expiresInMinutes} minutes and can only be used once.\n\nContact: ${INSTITUTE_EMAIL}`,
  };
}

export function buildPasswordChangedEmail(params: { fullName: string }) {
  return {
    subject: 'Password Changed Confirmation — QAARI Ally Institute',
    html: wrapTemplate(
      'Password Changed',
      `<p style="margin:0 0 12px;">Assalamu Alaikum ${escapeHtml(params.fullName)},</p>
       <p style="margin:0 0 12px;">This confirms that the password for your QAARI Ally Institute account was updated successfully on ${escapeHtml(
         new Date().toUTCString()
       )}.</p>
       <p style="margin:0;">For your protection, other active sessions have been signed out automatically.</p>`,
      'If you did not make this change, please contact the institute administrator immediately.'
    ),
    text: `Assalamu Alaikum ${params.fullName},\n\nYour QAARI Ally Institute password was changed on ${new Date().toUTCString()}. If you did not make this change, contact ${INSTITUTE_EMAIL} immediately.`,
  };
}

export function buildAdmissionReceivedEmail(params: {
  fullName: string;
  referenceCode: string;
  courses: string[];
  submittedAt: string;
}) {
  const courseList = params.courses.length
    ? params.courses.map((c) => escapeHtml(c)).join(', ')
    : 'To be confirmed';
  return {
    subject: `Admission Application Received (${params.referenceCode}) — QAARI Ally Institute`,
    html: wrapTemplate(
      'Application Received',
      `<p style="margin:0 0 12px;">Assalamu Alaikum ${escapeHtml(params.fullName)},</p>
       <p style="margin:0 0 12px;">JazakAllahu Khair for applying to ${escapeHtml(INSTITUTE_NAME)}. Your admission application has been saved for administrative review.</p>
       <div style="margin:18px 0;padding:14px 18px;background-color:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;">
         <p style="margin:0 0 6px;font-size:12px;color:#64748B;text-transform:uppercase;letter-spacing:0.08em;">Application Reference Number</p>
         <p style="margin:0;font-family:monospace;font-size:20px;font-weight:700;color:#0F274B;">${escapeHtml(params.referenceCode)}</p>
         <p style="margin:8px 0 0;font-size:12px;color:#475569;"><strong>Selected Course(s):</strong> ${courseList}</p>
         <p style="margin:4px 0 0;font-size:12px;color:#475569;"><strong>Submitted:</strong> ${escapeHtml(new Date(params.submittedAt).toUTCString())}</p>
       </div>
       <p style="margin:0;font-size:13px;color:#475569;">Current Status: <strong>Pending Review</strong>. Our admissions office will follow up once your application has been evaluated. Submitting an application does not automatically activate a student portal account.</p>`,
      'Please retain your application reference number for all future admissions correspondence.'
    ),
    text: `Assalamu Alaikum ${params.fullName},\n\nYour admission application at ${INSTITUTE_NAME} has been received.\nReference Number: ${params.referenceCode}\nSelected Course(s): ${params.courses.join(', ') || 'To be confirmed'}\nStatus: Pending Review\n\nPlease quote this reference number in any future correspondence with ${INSTITUTE_EMAIL}.`,
  };
}

export function buildAdmissionStatusEmail(params: {
  fullName: string;
  referenceCode: string;
  status: string;
  applicantMessage?: string;
}) {
  const safeMsg = params.applicantMessage?.trim()
    ? `<div style="margin:16px 0;padding:14px 16px;background-color:#F8FAFC;border-left:3px solid #C89B2B;font-size:13px;color:#1E293B;">${escapeHtml(params.applicantMessage.trim()).replace(/\n/g, '<br/>')}</div>`
    : '';
  const heading =
    params.status === 'Approved'
      ? 'Admission Application Approved'
      : params.status === 'Awaiting Information'
      ? 'Additional Information Requested'
      : params.status === 'Rejected'
      ? 'Admission Application Decision'
      : 'Admission Application Status Update';

  const statusBody =
    params.status === 'Approved'
      ? `<p style="margin:0 0 12px;">Alhamdulillah, your admission application (<strong>${escapeHtml(params.referenceCode)}</strong>) has been <strong>Approved</strong> by the institute admissions office.</p>
         <p style="margin:0 0 12px;font-size:13px;color:#475569;">An administrator will complete your student account setup separately and contact you when your portal invitation is ready.</p>`
      : params.status === 'Awaiting Information'
      ? `<p style="margin:0 0 12px;">Your admission application (<strong>${escapeHtml(params.referenceCode)}</strong>) is currently marked <strong>Awaiting Information</strong>. Please review the admissions note below and reply with the requested details.</p>`
      : params.status === 'Rejected'
      ? `<p style="margin:0 0 12px;">Thank you for your interest in ${escapeHtml(INSTITUTE_NAME)}. After review, your admission application (<strong>${escapeHtml(params.referenceCode)}</strong>) could not be approved at this time.</p>`
      : `<p style="margin:0 0 12px;">Your admission application (<strong>${escapeHtml(params.referenceCode)}</strong>) status has been updated to <strong>${escapeHtml(params.status)}</strong>.</p>`;

  return {
    subject: `${heading} (${params.referenceCode}) — QAARI Ally Institute`,
    html: wrapTemplate(
      heading,
      `<p style="margin:0 0 12px;">Assalamu Alaikum ${escapeHtml(params.fullName)},</p>${statusBody}${safeMsg}`,
      'If you have questions regarding your application, please contact the admissions office quoting your reference number.'
    ),
    text: `Assalamu Alaikum ${params.fullName},\n\nApplication Reference: ${params.referenceCode}\nNew Status: ${params.status}\n${params.applicantMessage?.trim() ? `\nAdmissions Note:\n${params.applicantMessage.trim()}\n` : ''}\nContact: ${INSTITUTE_EMAIL}`,
  };
}

export function buildInstitutionalAnnouncementEmail(params: {
  recipientName: string;
  title: string;
  category: string;
  message: string;
  referenceNote?: string;
}) {
  const safeBody = escapeHtml(params.message.trim()).replace(/\n/g, '<br/>');
  const refBlock = params.referenceNote?.trim()
    ? `<p style="margin:14px 0 0;font-size:12px;color:#64748B;">${escapeHtml(params.referenceNote.trim())}</p>`
    : '';
  return {
    subject: `${params.title} — QAARI Ally Institute`,
    html: wrapTemplate(
      params.title,
      `<p style="margin:0 0 8px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.1em;color:#8B6510;">${escapeHtml(params.category)}</p>
       <p style="margin:0 0 12px;">Assalamu Alaikum ${escapeHtml(params.recipientName)},</p>
       <div style="margin:12px 0 16px;padding:16px 18px;background-color:#F8FAFC;border-left:3px solid #C89B2B;font-size:14px;line-height:1.65;color:#1E293B;">${safeBody}</div>
       ${refBlock}`,
      'You are receiving this official notice from QAARI Ally Institute administration.'
    ),
    text: `Assalamu Alaikum ${params.recipientName},\n\n[${params.category}] ${params.title}\n\n${params.message.trim()}\n${params.referenceNote ? `\n${params.referenceNote}\n` : ''}\nContact: ${INSTITUTE_EMAIL}`,
  };
}

export async function sendTransactionalEmail(payload: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailDeliveryResult> {
  const status = getEmailServiceStatus();
  if (!status.configured) {
    return {
      delivered: false,
      deliveryMode: 'not_configured',
      provider: 'none',
      error: status.setupHint || 'Email delivery service is not configured.',
      setupHint: status.setupHint || undefined,
    };
  }

  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: status.fromAddress,
        to: [payload.to],
        reply_to: INSTITUTE_EMAIL,
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!response.ok) {
      return {
        delivered: false,
        deliveryMode: 'failed',
        provider: 'resend',
        error: data?.message || `Email provider returned status ${response.status}.`,
      };
    }

    return {
      delivered: true,
      deliveryMode: 'sent',
      provider: 'resend',
      messageId: data?.id,
    };
  } catch (err) {
    return {
      delivered: false,
      deliveryMode: 'failed',
      provider: 'resend',
      error: err instanceof Error ? err.message : 'Unable to reach email delivery provider.',
    };
  }
}

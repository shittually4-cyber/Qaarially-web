import { useState } from 'react';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { EmailFallbackPanel } from '../common/EmailFallbackPanel';
import { PreparedEmail, openMailtoLink, prepareEnquiryEmail } from '../../utils/emailDraft';

export function ContactView() {
  const { activeContent } = useCms();
  const contact = activeContent.contact;
  const global = activeContent.global;

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState(contact.formTopics[0] || 'Course & Admission Enquiry');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [preparedEmail, setPreparedEmail] = useState<PreparedEmail | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !message.trim()) {
      setError('Please complete your name, email address, and message.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please provide a valid email address.');
      return;
    }
    setError(null);
    const draft = prepareEnquiryEmail(
      {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        subject,
        message: message.trim(),
      },
      { recipientEmail: global.email, instituteName: global.name }
    );
    setPreparedEmail(draft);
    openMailtoLink(draft.mailtoUrl);
  };

  const socialLinks = [
    { label: 'Facebook', url: global.social.facebook },
    { label: 'Instagram', url: global.social.instagram },
    { label: 'YouTube', url: global.social.youtube },
    { label: 'TikTok', url: global.social.tiktok },
    { label: global.social.otherLabel || 'Social', url: global.social.otherUrl },
  ].filter((s) => Boolean(s.url?.trim()));

  return (
    <div>
      <section className="bg-royal-900 text-white islamic-lattice">
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-20">
          <p className="text-xs font-medium text-gold-400">{contact.eyebrow}</p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-semibold">{contact.title}</h1>
          <p className="mt-3 text-base text-slate-200 max-w-2xl leading-relaxed">
            {contact.introduction}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Official Contact Details */}
        <div className="lg:col-span-5 space-y-8">
          <div className="space-y-4">
            <h2 className="font-serif text-3xl font-semibold text-[#0F1E36]">
              {contact.officialDetailsTitle}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              We respond promptly during office hours ({global.officeHours}).
            </p>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200 text-sm">
            <div className="py-4 flex items-start gap-3">
              <Mail className="w-4 h-4 text-royal-800 shrink-0 mt-1" />
              <div>
                <p className="text-xs text-slate-500">Official Email</p>
                <a href={`mailto:${global.email}`} className="font-medium text-[#0F1E36] hover:text-royal-800 break-all">
                  {global.email}
                </a>
              </div>
            </div>
            <div className="py-4 flex items-start gap-3">
              <Phone className="w-4 h-4 text-royal-800 shrink-0 mt-1" />
              <div>
                <p className="text-xs text-slate-500">Contact Numbers</p>
                <div className="space-y-1 mt-0.5 font-mono text-sm">
                  {global.phones.map((ph) => (
                    <a key={ph} href={`tel:${ph}`} className="block font-medium text-[#0F1E36] hover:text-royal-800">
                      {ph}
                    </a>
                  ))}
                </div>
              </div>
            </div>
            {global.address && (
              <div className="py-4 flex items-start gap-3">
                <MapPin className="w-4 h-4 text-royal-800 shrink-0 mt-1" />
                <div>
                  <p className="text-xs text-slate-500">Address / Service Area</p>
                  <p className="font-medium text-[#0F1E36] mt-0.5">{global.address}</p>
                </div>
              </div>
            )}
            <div className="py-4 flex items-start gap-3">
              <MessageCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />
              <div>
                <p className="text-xs text-slate-500">Direct WhatsApp Contact</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {global.whatsappPrimary && (
                    <a
                      href={`https://wa.me/${global.whatsappPrimary}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-royal-800 text-white rounded-md hover:bg-royal-900 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp Line 1
                    </a>
                  )}
                  {global.whatsappSecondary && (
                    <a
                      href={`https://wa.me/${global.whatsappSecondary}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp Line 2
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>

          {socialLinks.length > 0 && (
            <div className="space-y-2 text-xs">
              <p className="font-semibold text-[#0F1E36]">Social Channels</p>
              <div className="flex flex-wrap gap-3">
                {socialLinks.map((s) => (
                  <a
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-royal-800 hover:underline font-medium"
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="text-xs text-slate-500 space-y-1">
            <p className="font-semibold text-[#0F1E36]">{global.fullName}</p>
            <p>Founder &amp; Director/CEO: {global.founder}</p>
            <p>Established: {global.established}</p>
          </div>
        </div>

        {/* Enquiry Form */}
        <div className="lg:col-span-7">
          {preparedEmail ? (
            <EmailFallbackPanel
              prepared={preparedEmail}
              title="Enquiry Email Prepared"
              description={`Your enquiry has been prepared for review in your default email application addressed to ${global.email}.`}
              onStartAnother={() => {
                setPreparedEmail(null);
                setFullName('');
                setEmail('');
                setPhone('');
                setMessage('');
              }}
              startAnotherLabel="Write Another Enquiry"
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-8">
              <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">
                {contact.formTitle}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {contact.formDescription} (Recipient:{' '}
                <span className="font-mono text-royal-800">{global.email}</span>)
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block text-xs">
                    <span className="font-medium text-slate-700">Full Name *</span>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className="mt-1.5 w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-slate-700">Email Address *</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1.5 w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block text-xs">
                    <span className="font-medium text-slate-700">Phone / WhatsApp Number</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+234..."
                      className="mt-1.5 w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-slate-700">Enquiry Topic</span>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="mt-1.5 w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                    >
                      {contact.formTopics.map((topic) => (
                        <option key={topic}>{topic}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block text-xs">
                  <span className="font-medium text-slate-700">Message *</span>
                  <textarea
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How may we assist you?"
                    className="mt-1.5 w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                  />
                </label>

                {error && <p className="text-xs font-medium text-rose-700">{error}</p>}

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 transition-colors cursor-pointer"
                >
                  <Mail className="w-4 h-4" />
                  {contact.submitButtonLabel}
                </button>
              </form>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

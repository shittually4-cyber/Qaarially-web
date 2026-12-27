import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import { CmsGlobalSettings, ContactPageContent } from '../../../types/cms';
import {
  CmsInput,
  CmsStringListEditor,
  CmsTextarea,
  EditorActionBar,
  SavedHintBanner,
} from '../EditorControls';

export function ContactEditor() {
  const { draftContent, updateDraftSection, publishPage } = useCms();
  const { showToast } = useInstitute();
  const contact = draftContent.contact;
  const global = draftContent.global;

  const setContact = <K extends keyof ContactPageContent>(key: K, val: ContactPageContent[K]) => {
    updateDraftSection('contact', { ...contact, [key]: val }, 'contact');
  };

  const setGlobal = <K extends keyof CmsGlobalSettings>(key: K, val: CmsGlobalSettings[K]) => {
    updateDraftSection('global', { ...global, [key]: val }, 'global');
  };

  const handleQuickSyncNotice = () => {
    publishPage('global', 'Global Contact Details', 'Synced updated contact info across the entire website.');
    showToast('Official contact details synced live across the website.');
  };

  return (
    <div className="space-y-6">
      <EditorActionBar
        pageId="contact"
        pageLabel="Contact Page"
        title="Contact Page Management"
        subtitle="Manage official email, phone numbers, WhatsApp, address, office hours, social media links, and enquiry form copy."
        previewPublicPage="contact"
        returnTab="page-contact"
      />

      <SavedHintBanner text="Official email, phone numbers, WhatsApp, address, office hours, and social links are shared across the Contact page, Homepage footer CTA, website footer, and prepared email forms. Publishing Contact Changes automatically syncs any updated contact details everywhere." />

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleQuickSyncNotice}
          className="px-3.5 py-1.5 text-xs font-semibold border border-royal-800 text-royal-800 rounded-md hover:bg-royal-50 cursor-pointer"
        >
          Sync Contact Details Live Everywhere
        </button>
      </div>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Contact Details (Site-Wide)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput label="Official Email" type="email" value={global.email} onChange={(v) => setGlobal('email', v)} />
          <CmsInput label="Office Hours" value={global.officeHours} onChange={(v) => setGlobal('officeHours', v)} />
          <CmsInput label="Primary WhatsApp Number (digits only)" value={global.whatsappPrimary} onChange={(v) => setGlobal('whatsappPrimary', v)} placeholder="2347042721835" />
          <CmsInput label="Secondary WhatsApp Number (Optional)" value={global.whatsappSecondary} onChange={(v) => setGlobal('whatsappSecondary', v)} />
          <div className="md:col-span-2">
            <CmsInput label="Contact Address / Service Area" value={global.address} onChange={(v) => setGlobal('address', v)} />
          </div>
        </div>
        <CmsStringListEditor label="Phone Numbers" items={global.phones} onChange={(v) => setGlobal('phones', v)} placeholder="+234..." />
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Social Media Links</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput label="Facebook URL" value={global.social.facebook} onChange={(v) => setGlobal('social', { ...global.social, facebook: v })} placeholder="https://facebook.com/..." />
          <CmsInput label="Instagram URL" value={global.social.instagram} onChange={(v) => setGlobal('social', { ...global.social, instagram: v })} placeholder="https://instagram.com/..." />
          <CmsInput label="YouTube URL" value={global.social.youtube} onChange={(v) => setGlobal('social', { ...global.social, youtube: v })} placeholder="https://youtube.com/..." />
          <CmsInput label="TikTok URL" value={global.social.tiktok} onChange={(v) => setGlobal('social', { ...global.social, tiktok: v })} placeholder="https://tiktok.com/..." />
          <CmsInput label="Other Social Label" value={global.social.otherLabel} onChange={(v) => setGlobal('social', { ...global.social, otherLabel: v })} placeholder="e.g., Telegram" />
          <CmsInput label="Other Social URL" value={global.social.otherUrl} onChange={(v) => setGlobal('social', { ...global.social, otherUrl: v })} placeholder="https://..." />
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Contact Page Text &amp; Enquiry Form</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput label="Eyebrow Label" value={contact.eyebrow} onChange={(v) => setContact('eyebrow', v)} />
          <CmsInput label="Page Title" value={contact.title} onChange={(v) => setContact('title', v)} />
          <div className="md:col-span-2">
            <CmsTextarea label="Introduction" value={contact.introduction} onChange={(v) => setContact('introduction', v)} rows={2} />
          </div>
          <CmsInput label="Details Heading" value={contact.officialDetailsTitle} onChange={(v) => setContact('officialDetailsTitle', v)} />
          <CmsInput label="Form Heading" value={contact.formTitle} onChange={(v) => setContact('formTitle', v)} />
          <div className="md:col-span-2">
            <CmsTextarea label="Form Description" value={contact.formDescription} onChange={(v) => setContact('formDescription', v)} rows={2} />
          </div>
          <CmsInput label="Submit Button Text" value={contact.submitButtonLabel} onChange={(v) => setContact('submitButtonLabel', v)} />
        </div>
        <CmsStringListEditor label="Enquiry Form Topic Options" items={contact.formTopics} onChange={(v) => setContact('formTopics', v)} placeholder="Add topic..." />
      </section>
    </div>
  );
}

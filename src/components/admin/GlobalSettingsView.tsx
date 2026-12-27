import { RotateCcw } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { DEFAULT_CMS_CONTENT } from '../../data/defaultCmsContent';
import { CmsGlobalSettings } from '../../types/cms';
import {
  CmsImageField,
  CmsInput,
  CmsStringListEditor,
  CmsTextarea,
  EditorActionBar,
  SavedHintBanner,
} from './EditorControls';

export function GlobalSettingsView() {
  const { draftContent, updateDraftSection } = useCms();
  const global = draftContent.global;

  const update = <K extends keyof CmsGlobalSettings>(key: K, value: CmsGlobalSettings[K]) => {
    updateDraftSection('global', { ...global, [key]: value }, 'global');
  };

  const updateColor = (key: keyof CmsGlobalSettings['brandColors'], value: string) => {
    update('brandColors', { ...global.brandColors, [key]: value });
  };

  const updateSocial = (key: keyof CmsGlobalSettings['social'], value: string) => {
    update('social', { ...global.social, [key]: value });
  };

  return (
    <div className="space-y-6">
      <EditorActionBar
        pageId="global"
        pageLabel="Global Website Settings"
        title="Global Website Settings"
        subtitle="Manage institute identity, official logo, favicon, brand colors, contact details, social links, site-wide notices, and footer content."
        saveSummary="Updated global website settings, branding, and site-wide details."
        previewPublicPage="home"
        returnTab="settings"
      />

      <SavedHintBanner text="Changes saved here apply across the header, footer, Contact page, enquiry forms, and public theme colours. Preview before publishing to verify your branding live." />

      {/* Identity & Branding */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-sm font-semibold text-[#0F1E36]">Institute Identity</h2>
          <p className="text-xs text-slate-500 mt-0.5">Official name, motto, founding details, and leadership attribution.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput
            label="Short Display Name"
            value={global.name}
            onChange={(v) => update('name', v)}
            placeholder="QAARI Ally Institute"
          />
          <CmsInput
            label="Official Full Name"
            value={global.fullName}
            onChange={(v) => update('fullName', v)}
            placeholder="QAARI Ally Institute for Qur'an Memorization and Islamic Studies"
          />
          <CmsInput
            label="Institute Motto"
            value={global.motto}
            onChange={(v) => update('motto', v)}
          />
          <CmsInput
            label="Established Date"
            value={global.established}
            onChange={(v) => update('established', v)}
            placeholder="November 2025"
          />
          <CmsInput
            label="Founder / Director Name"
            value={global.founder}
            onChange={(v) => update('founder', v)}
          />
          <CmsInput
            label="Founder Title"
            value={global.founderTitle}
            onChange={(v) => update('founderTitle', v)}
          />
        </div>
      </section>

      {/* Logo, Favicon & Colors */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F1E36]">Official Logo, Favicon & Brand Colours</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload your official crest to replace the geometric emblem across the website and portal headers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => update('brandColors', { ...DEFAULT_CMS_CONTENT.global.brandColors })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer self-start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Brand Colours
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <CmsImageField
            label="Official Institute Logo"
            value={global.logoUrl}
            onChange={(v) => update('logoUrl', v)}
            category="Logo"
            hint="PNG or SVG with transparent background works best in the header and footer."
          />
          <CmsImageField
            label="Browser Favicon"
            value={global.faviconUrl}
            onChange={(v) => update('faviconUrl', v)}
            category="Logo"
            hint="Square icon displayed in browser tabs (e.g. 64x64 PNG or SVG)."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          {(
            [
              ['royalPrimary', 'Primary Royal Blue'],
              ['royalDark', 'Deep Royal Navy'],
              ['goldAccent', 'Academic Gold Accent'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="p-3 rounded-md border border-slate-200 bg-slate-50/70 space-y-2">
              <span className="text-xs font-medium text-slate-700 block">{label}</span>
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={global.brandColors[key]}
                  onChange={(e) => updateColor(key, e.target.value)}
                  className="w-10 h-9 rounded border border-slate-300 bg-white cursor-pointer p-0.5"
                  aria-label={label}
                />
                <input
                  type="text"
                  value={global.brandColors[key]}
                  onChange={(e) => updateColor(key, e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Contact Details */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-sm font-semibold text-[#0F1E36]">Official Contact Details</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Automatically synced to the homepage, Contact page, footer, and admission/enquiry mail drafts.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput
            label="Official Email Address"
            type="email"
            value={global.email}
            onChange={(v) => update('email', v)}
          />
          <CmsInput
            label="Office / Support Hours"
            value={global.officeHours}
            onChange={(v) => update('officeHours', v)}
            placeholder="Mon – Sat, 9:00 AM – 6:00 PM WAT"
          />
          <CmsInput
            label="Primary WhatsApp Number"
            value={global.whatsappPrimary}
            onChange={(v) => update('whatsappPrimary', v)}
          />
          <CmsInput
            label="Secondary WhatsApp Number"
            value={global.whatsappSecondary}
            onChange={(v) => update('whatsappSecondary', v)}
          />
        </div>
        <CmsTextarea
          label="Address / Learning Centre Location"
          value={global.address}
          onChange={(v) => update('address', v)}
          rows={2}
        />
        <CmsStringListEditor
          label="Official Telephone Numbers"
          items={global.phones}
          onChange={(next) => update('phones', next)}
          placeholder="Add phone number (e.g. +234...)"
        />
      </section>

      {/* Social Media Links */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-sm font-semibold text-[#0F1E36]">Social Media Links</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Leave any field blank to hide that social link on the public website.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput
            label="Facebook URL"
            value={global.social.facebook}
            onChange={(v) => updateSocial('facebook', v)}
            placeholder="https://facebook.com/..."
          />
          <CmsInput
            label="Instagram URL"
            value={global.social.instagram}
            onChange={(v) => updateSocial('instagram', v)}
            placeholder="https://instagram.com/..."
          />
          <CmsInput
            label="YouTube URL"
            value={global.social.youtube}
            onChange={(v) => updateSocial('youtube', v)}
            placeholder="https://youtube.com/..."
          />
          <CmsInput
            label="TikTok URL"
            value={global.social.tiktok}
            onChange={(v) => updateSocial('tiktok', v)}
            placeholder="https://tiktok.com/@..."
          />
          <CmsInput
            label="Additional Link Label"
            value={global.social.otherLabel}
            onChange={(v) => updateSocial('otherLabel', v)}
            placeholder="e.g. Telegram or X"
          />
          <CmsInput
            label="Additional Link URL"
            value={global.social.otherUrl}
            onChange={(v) => updateSocial('otherUrl', v)}
            placeholder="https://..."
          />
        </div>
      </section>

      {/* Header, Announcements & Footer */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-sm font-semibold text-[#0F1E36]">Header Call-to-Action, Notices & Footer</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Control the main header button, optional top announcement bar, site-wide notices, and footer copyright text.
          </p>
        </div>

        <CmsInput
          label="Header Primary Button Label"
          value={global.headerCtaLabel}
          onChange={(v) => update('headerCtaLabel', v)}
          placeholder="Apply for Admission"
        />

        <div className="p-4 rounded-md border border-slate-200 bg-slate-50/70 space-y-4">
          <label className="flex items-center gap-2.5 text-xs font-semibold text-[#0F1E36] cursor-pointer">
            <input
              type="checkbox"
              checked={global.announcementBarEnabled}
              onChange={(e) => update('announcementBarEnabled', e.target.checked)}
              className="rounded border-slate-300 text-royal-800 focus:ring-royal-700/30"
            />
            Show Top Announcement Bar on Public Website
          </label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <CmsInput
                label="Announcement Text"
                value={global.announcementBarText}
                onChange={(v) => update('announcementBarText', v)}
                placeholder="e.g. Admissions are open for upcoming Qur'an cohorts."
              />
            </div>
            <CmsInput
              label="Link Label (optional)"
              value={global.announcementBarLinkLabel}
              onChange={(v) => update('announcementBarLinkLabel', v)}
              placeholder="Apply Now"
            />
          </div>
          <CmsInput
            label="Announcement Link Target"
            value={global.announcementBarLinkTarget}
            onChange={(v) => update('announcementBarLinkTarget', v)}
            placeholder="admission, courses, contact, or https://..."
            hint="Use a core page slug (home, about, courses, admission, contact, faq) or a full URL."
          />
        </div>

        <CmsTextarea
          label="Site-Wide Notice (optional)"
          value={global.siteWideNotice}
          onChange={(v) => update('siteWideNotice', v)}
          rows={2}
          placeholder="Leave blank to hide. Displays subtly across the public website when populated."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsTextarea
            label="Footer Tagline"
            value={global.footerTagline}
            onChange={(v) => update('footerTagline', v)}
            rows={2}
          />
          <CmsTextarea
            label="Footer Copyright Notice"
            value={global.footerCopyright}
            onChange={(v) => update('footerCopyright', v)}
            rows={2}
          />
        </div>
      </section>
    </div>
  );
}

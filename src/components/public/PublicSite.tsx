import { useState } from 'react';
import { Bell, Eye, Lock, Menu, X } from 'lucide-react';
import { PortalRole, PublicPage } from '../../types';
import { NavMenuItem } from '../../types/cms';
import { useInstitute } from '../../context/InstituteContext';
import { useCms } from '../../context/CmsContext';
import { BrandMark } from '../common/BrandMark';
import { PortalSelectorModal } from '../common/PortalSelectorModal';
import { NotificationDrawer } from '../common/NotificationDrawer';
import { HomeView } from './HomeView';
import { AboutView } from './AboutView';
import { CoursesView } from './CoursesView';
import { AdmissionView } from './AdmissionView';
import { ContactView } from './ContactView';
import { FaqView } from './FaqView';
import { CustomPageView } from './CustomPageView';

export function PublicSite() {
  const { publicPage, navigateToPublicPage, navigateToSection, notifications, showToast } =
    useInstitute();
  const {
    activeContent,
    previewDraftMode,
    activeCustomSlug,
    setActiveCustomSlug,
    exitDraftPreview,
    publishAllChanges,
  } = useCms();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [portalModalOpen, setPortalModalOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const global = activeContent.global;
  const visibleNavItems = activeContent.navigation.filter((item) => item.visible);
  const unreadPublic = notifications.filter((n) => n.audience.includes('public') && !n.read).length;

  const activeCustomPage = activeCustomSlug
    ? activeContent.customPages.find(
        (p) => p.slug === activeCustomSlug && (previewDraftMode || p.status === 'published')
      ) ?? null
    : null;

  const handleEnterPortal = (role: PortalRole) => {
    setActiveCustomSlug(null);
    navigateToSection(role);
  };

  const handleNavClick = (item: NavMenuItem) => {
    setMobileMenuOpen(false);
    if (item.targetType === 'page') {
      setActiveCustomSlug(null);
      navigateToPublicPage(item.targetValue as PublicPage);
    } else if (item.targetType === 'custom') {
      setActiveCustomSlug(item.targetValue);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (item.targetType === 'portal') {
      setActiveCustomSlug(null);
      navigateToSection(item.targetValue as PortalRole);
    } else if (item.targetType === 'external' && item.targetValue) {
      window.open(item.targetValue, '_blank', 'noopener,noreferrer');
    }
  };

  const goHome = () => {
    setActiveCustomSlug(null);
    navigateToPublicPage('home');
  };

  const socialLinks = [
    { label: 'Facebook', url: global.social.facebook },
    { label: 'Instagram', url: global.social.instagram },
    { label: 'YouTube', url: global.social.youtube },
    { label: 'TikTok', url: global.social.tiktok },
    { label: global.social.otherLabel || 'Social', url: global.social.otherUrl },
  ].filter((s) => Boolean(s.url?.trim()));

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F1E36]">
      {/* Draft Preview Bar — visible only when Admin clicks Preview Draft */}
      {previewDraftMode && (
        <div className="bg-gold-500 text-royal-950 px-4 py-2.5 text-xs font-medium flex flex-wrap items-center justify-between gap-3 sticky top-0 z-50 border-b border-gold-600/30 no-print">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 shrink-0" />
            <span>
              <strong>Draft Preview Mode</strong> — You are viewing unpublished edits before they go live.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                publishAllChanges();
                exitDraftPreview();
                window.history.replaceState({}, '', '/admin/website-content');
                navigateToSection('admin');
                showToast('Draft changes published live to the public website.');
              }}
              className="px-3 py-1 bg-royal-900 text-white rounded font-semibold hover:bg-royal-800 cursor-pointer whitespace-nowrap"
            >
              Publish Now
            </button>
            <button
              type="button"
              onClick={() => {
                exitDraftPreview();
                window.history.replaceState({}, '', '/admin/website-content');
                navigateToSection('admin');
              }}
              className="px-3 py-1 bg-white text-royal-900 rounded font-semibold hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              Back to Editor
            </button>
          </div>
        </div>
      )}

      {/* Optional Announcement Bar managed from Global Website Settings */}
      {global.announcementBarEnabled && global.announcementBarText.trim() && (
        <div className="bg-royal-950 text-slate-100 px-4 py-2 text-center text-xs no-print">
          <span>{global.announcementBarText}</span>
          {global.announcementBarLinkLabel.trim() && (
            <button
              type="button"
              onClick={() => {
                const target = global.announcementBarLinkTarget || 'admission';
                setActiveCustomSlug(null);
                if (['home', 'about', 'courses', 'admission', 'contact', 'faq'].includes(target)) {
                  navigateToPublicPage(target as PublicPage);
                } else {
                  setActiveCustomSlug(target);
                }
              }}
              className="ml-2 text-gold-400 font-semibold underline hover:text-gold-300 cursor-pointer"
            >
              {global.announcementBarLinkLabel}
            </button>
          )}
        </div>
      )}

      {/* Strict 3-zone Top Bar Contract with tiny discreet Admin lock icon at far top-right */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200 no-print">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={goHome}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandMark logoSrc={global.logoUrl || undefined} size={30} />
            <span className="font-serif text-lg font-semibold tracking-tight text-royal-900">
              {global.name}
            </span>
          </button>

          {/* Zone 2: Live Navigation Management Links */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            aria-label="Main navigation"
          >
            {visibleNavItems.map((link) => {
              const active =
                (link.targetType === 'page' && !activeCustomSlug && publicPage === link.targetValue) ||
                (link.targetType === 'custom' && activeCustomSlug === link.targetValue);
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleNavClick(link)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-royal-900 border-gold-500'
                      : 'border-transparent hover:text-royal-900 hover:border-royal-200'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary action + tiny discreet admin lock icon */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setPortalModalOpen(true)}
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {global.headerCtaLabel || 'Enter Portal'}
            </button>
            <button
              type="button"
              onClick={() => navigateToSection('admin')}
              className="p-1.5 text-slate-400 hover:text-royal-800 hover:bg-royal-50 focus:outline-none focus:ring-2 focus:ring-gold-500/40 transition-colors rounded cursor-pointer shrink-0"
              aria-label="Restricted access"
              title="Restricted access"
            >
              <Lock className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-6 py-4 space-y-2">
            <button
              type="button"
              onClick={() => {
                goHome();
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left py-2 text-sm font-medium text-slate-700"
            >
              Home
            </button>
            {visibleNavItems.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleNavClick(link)}
                className={`block w-full text-left py-2 text-sm font-medium ${
                  publicPage === link.targetValue && !activeCustomSlug
                    ? 'text-royal-900'
                    : 'text-slate-700'
                }`}
              >
                {link.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setPortalModalOpen(true);
              }}
              className="mt-2 w-full py-2.5 text-xs font-semibold bg-royal-800 text-white rounded-md"
            >
              {global.headerCtaLabel || 'Enter Portal'}
            </button>
          </div>
        )}
      </header>

      {/* Optional Website-Wide Notice */}
      {global.siteWideNotice.trim() && (
        <div className="bg-royal-50 border-b border-royal-100 px-6 py-2.5 text-center text-xs text-royal-900">
          {global.siteWideNotice}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {activeCustomPage ? (
          <CustomPageView page={activeCustomPage} />
        ) : (
          <>
            {publicPage === 'home' && (
              <HomeView
                onOpenPortalSelector={() => setPortalModalOpen(true)}
                onEnterPortal={handleEnterPortal}
              />
            )}
            {publicPage === 'about' && <AboutView />}
            {publicPage === 'courses' && <CoursesView />}
            {publicPage === 'admission' && <AdmissionView />}
            {publicPage === 'contact' && <ContactView />}
            {publicPage === 'faq' && <FaqView />}
          </>
        )}
      </main>

      {/* Quiet Institutional Footer synchronized to Global Website Settings */}
      <footer className="bg-royal-950 text-slate-300 border-t border-white/10 no-print">
        <div className="max-w-7xl mx-auto px-6 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 text-xs">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <BrandMark logoSrc={global.logoUrl || undefined} size={32} variant="light" />
              <span className="font-serif text-lg font-semibold text-white">
                {global.name}
              </span>
            </div>
            <p className="text-slate-400 leading-relaxed">{global.footerTagline || global.motto}</p>
            <p className="text-slate-400">
              Founder &amp; Director: {global.founder}
              <br />
              Established {global.established}
            </p>
            {socialLinks.length > 0 && (
              <div className="flex flex-wrap gap-3 pt-1">
                {socialLinks.map((s) => (
                  <a
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-400 hover:text-gold-400 underline-offset-2 hover:underline"
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-white font-semibold mb-3">Public Website</h3>
            <ul className="space-y-2">
              <li>
                <button type="button" onClick={goHome} className="hover:text-gold-400 cursor-pointer">
                  Homepage
                </button>
              </li>
              {visibleNavItems.map((l) => (
                <li key={l.id}>
                  <button type="button" onClick={() => handleNavClick(l)} className="hover:text-gold-400 cursor-pointer">
                    {l.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-3">Connected Portals</h3>
            <ul className="space-y-2">
              <li>
                <button type="button" onClick={() => handleEnterPortal('student')} className="hover:text-gold-400 cursor-pointer">
                  Student Portal
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleEnterPortal('parent')} className="hover:text-gold-400 cursor-pointer">
                  Parent / Guardian Portal
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleEnterPortal('tutor')} className="hover:text-gold-400 cursor-pointer">
                  Apply as a Tutor
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setNotifOpen(true)} className="inline-flex items-center gap-1.5 hover:text-gold-400 cursor-pointer">
                  <Bell className="w-3.5 h-3.5" />
                  Notifications {unreadPublic > 0 ? `(${unreadPublic})` : ''}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold mb-3">Official Contact</h3>
            <ul className="space-y-2 text-slate-400">
              <li>
                <a href={`mailto:${global.email}`} className="hover:text-gold-400 break-all">
                  {global.email}
                </a>
              </li>
              {global.phones.map((ph) => (
                <li key={ph} className="font-mono">
                  <a href={`tel:${ph}`} className="hover:text-gold-400">
                    {ph}
                  </a>
                </li>
              ))}
              {global.whatsappPrimary && (
                <li>
                  <a
                    href={`https://wa.me/${global.whatsappPrimary}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-gold-400"
                  >
                    WhatsApp Support
                  </a>
                </li>
              )}
              {global.address && <li className="pt-1 text-slate-400">{global.address}</li>}
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
            <p>© {new Date().getFullYear()} {global.footerCopyright || global.fullName}</p>
            <p>{global.motto}</p>
          </div>
        </div>
      </footer>

      <PortalSelectorModal
        open={portalModalOpen}
        onClose={() => setPortalModalOpen(false)}
        onSelectPortal={handleEnterPortal}
      />

      <NotificationDrawer open={notifOpen} onClose={() => setNotifOpen(false)} audience="public" />
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { useInstitute } from '../../context/InstituteContext';
import { AdminLoginView } from './AdminLoginView';
import { AdminShell } from './AdminShell';
import { ADMIN_ROUTE_BY_KEY, resolveAdminModuleFromPath } from './adminRoutes';

export function AdminPortal() {
  const {
    isAdminAuthenticated,
    refreshAdminAuthStatus,
    verifyAdminSession,
    setActiveCustomSlug,
  } = useCms();
  const { navigateToPublicPage, showToast } = useInstitute();

  const [checking, setChecking] = useState(true);
  const [redirectNotice, setRedirectNotice] = useState<string | null>(null);
  const requestedAdminPathRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const currentPath =
      typeof window !== 'undefined' ? window.location.pathname : '/admin/login';
    const isProtectedAdminSubpath =
      currentPath.startsWith('/admin/') && currentPath !== '/admin/login';

    if (isProtectedAdminSubpath) {
      requestedAdminPathRef.current = currentPath;
    }

    const check = async () => {
      setChecking(true);
      await refreshAdminAuthStatus();
      const verified = await verifyAdminSession();
      if (!active) return;

      if (verified) {
        setRedirectNotice(null);
        if (typeof window !== 'undefined') {
          const targetModule = resolveAdminModuleFromPath(
            requestedAdminPathRef.current || currentPath
          );
          const targetPath = ADMIN_ROUTE_BY_KEY[targetModule].path;
          if (window.location.pathname !== targetPath) {
            window.history.replaceState({}, '', targetPath);
          }
        }
      } else {
        if (isProtectedAdminSubpath) {
          setRedirectNotice(
            'Please sign in as an authorised administrator to access the dashboard.'
          );
        }
        if (typeof window !== 'undefined' && window.location.pathname !== '/admin/login') {
          window.history.replaceState({}, '', '/admin/login');
        }
      }
      setChecking(false);
    };

    check();
    return () => {
      active = false;
    };
    // Run on entry into the protected admin area only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleBackToWebsite = () => {
    setActiveCustomSlug(null);
    navigateToPublicPage('home');
  };

  const handleAuthenticated = () => {
    setRedirectNotice(null);
    if (typeof window !== 'undefined') {
      const targetModule = requestedAdminPathRef.current
        ? resolveAdminModuleFromPath(requestedAdminPathRef.current)
        : 'dashboard';
      requestedAdminPathRef.current = null;
      window.history.replaceState({}, '', ADMIN_ROUTE_BY_KEY[targetModule].path);
    }
    showToast('Administrator login verified.');
  };

  const handleLoggedOut = () => {
    setRedirectNotice(null);
    requestedAdminPathRef.current = null;
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/admin/login');
    }
    showToast('You have been logged out and your session was invalidated.');
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-[#0A1B38] text-white flex flex-col items-center justify-center gap-3 islamic-lattice">
        <Loader2 className="w-6 h-6 text-gold-400 animate-spin" />
        <p className="text-xs text-slate-300">Checking administrator access...</p>
      </div>
    );
  }

  if (!isAdminAuthenticated) {
    return (
      <AdminLoginView
        onBackToWebsite={handleBackToWebsite}
        onAuthenticated={handleAuthenticated}
        redirectNotice={redirectNotice}
      />
    );
  }

  return (
    <AdminShell
      onBackToWebsite={handleBackToWebsite}
      onLoggedOut={handleLoggedOut}
    />
  );
}

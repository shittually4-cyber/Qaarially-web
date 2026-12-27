import { useEffect, useState } from 'react';
import { useCms } from '../../context/CmsContext';
import { ConfirmDialog } from '../common/UiPrimitives';
import { AdminModulePlaceholder } from './AdminModulePlaceholder';
import { AdminOverviewStage2 } from './AdminOverviewStage2';
import { AdminSidebar } from './AdminSidebar';
import { AdminTopBar } from './AdminTopBar';
import {
  ADMIN_ROUTE_BY_KEY,
  AdminModuleKey,
  resolveAdminModuleFromPath,
} from './adminRoutes';
import { ParentManagementView } from './accounts/ParentManagementView';
import { StudentManagementView } from './accounts/StudentManagementView';
import { TutorManagementView } from './accounts/TutorManagementView';
import { CmsWorkspaceEmbed } from './CmsWorkspaceEmbed';
import { AdmissionsManagementView } from './admissions/AdmissionsManagementView';
import { AcademicManagementView } from './academic/AcademicManagementView';
import { CourseManagementView } from './academic/CourseManagementView';
import { TimetablesClassesView } from './academic/TimetablesClassesView';
import { FinancialManagementView } from './finance/FinancialManagementView';
import { ReportsAnalyticsView } from './reports/ReportsAnalyticsView';
import { NotificationsView } from './notifications/NotificationsView';
import { AuditLogsView } from './audit/AuditLogsView';
import { SettingsView } from './settings/SettingsView';
import type { StudentPrefillFromApplication } from '../../types/admissions';

interface AdminShellProps {
  onBackToWebsite: () => void;
  onLoggedOut: () => void;
}

export function AdminShell({ onBackToWebsite, onLoggedOut }: AdminShellProps) {
  const { logoutAdmin } = useCms();

  const [activeModule, setActiveModule] = useState<AdminModuleKey>(() => {
    if (typeof window === 'undefined') return 'dashboard';
    return resolveAdminModuleFromPath(window.location.pathname);
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [pendingStudentPrefill, setPendingStudentPrefill] =
    useState<StudentPrefillFromApplication | null>(null);

  // Sync active module URL with browser address bar cleanly without full-page reloads.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const targetPath = ADMIN_ROUTE_BY_KEY[activeModule].path;
    if (window.location.pathname !== targetPath) {
      window.history.replaceState({}, '', targetPath);
    }
  }, [activeModule]);

  const handleSelectModule = (key: AdminModuleKey) => {
    setActiveModule(key);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeLogout = async () => {
    setConfirmLogout(false);
    setSigningOut(true);
    try {
      await logoutAdmin();
    } finally {
      setSigningOut(false);
      onLoggedOut();
    }
  };

  const activeRoute = ADMIN_ROUTE_BY_KEY[activeModule];

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F1E36] flex">
      <AdminSidebar
        activeModule={activeModule}
        onSelectModule={handleSelectModule}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        signingOut={signingOut}
        onLogout={() => setConfirmLogout(true)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <AdminTopBar
          activeModule={activeModule}
          onSelectModule={handleSelectModule}
          onOpenMobileSidebar={() => setMobileMenuOpen(true)}
          onBackToWebsite={onBackToWebsite}
          signingOut={signingOut}
          onLogout={() => setConfirmLogout(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {activeModule === 'dashboard' ? (
            <AdminOverviewStage2 onSelectModule={handleSelectModule} />
          ) : activeModule === 'admissions' ? (
            <AdmissionsManagementView
              onInitiateStudentCreation={(prefill) => {
                setPendingStudentPrefill(prefill);
                handleSelectModule('students');
              }}
            />
          ) : activeModule === 'students' ? (
            <StudentManagementView
              prefillFromApplication={pendingStudentPrefill}
              onClearPrefill={() => setPendingStudentPrefill(null)}
            />
          ) : activeModule === 'parents' ? (
            <ParentManagementView />
          ) : activeModule === 'tutors' ? (
            <TutorManagementView />
          ) : activeModule === 'academic' ? (
            <AcademicManagementView />
          ) : activeModule === 'courses' ? (
            <CourseManagementView />
          ) : activeModule === 'timetables' ? (
            <TimetablesClassesView />
          ) : activeModule === 'cms' ? (
            <CmsWorkspaceEmbed />
          ) : activeModule === 'finance' ? (
            <FinancialManagementView />
          ) : activeModule === 'reports' ? (
            <ReportsAnalyticsView />
          ) : activeModule === 'notifications' ? (
            <NotificationsView />
          ) : activeModule === 'settings' ? (
            <SettingsView />
          ) : activeModule === 'audit-logs' ? (
            <AuditLogsView />
          ) : (
            <AdminModulePlaceholder
              route={activeRoute}
              onReturnToDashboard={() => handleSelectModule('dashboard')}
              onViewPublicSite={onBackToWebsite}
            />
          )}
        </main>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title="Log out of the Admin Dashboard?"
        description="Your active administrator session will be invalidated immediately on the server and you will be returned to the Administrator Login page."
        confirmLabel="Log Out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={executeLogout}
      />
    </div>
  );
}

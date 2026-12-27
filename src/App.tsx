/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { InstituteProvider, useInstitute } from './context/InstituteContext';
import { CmsProvider } from './context/CmsContext';
import { PublicSite } from './components/public/PublicSite';
import { StudentPortal } from './components/portals/StudentPortal';
import { ParentPortal } from './components/portals/ParentPortal';
import { TutorPortal } from './components/portals/TutorPortal';
import { AdminPortal } from './components/admin/AdminPortal';
import { ToastBanner } from './components/common/UiPrimitives';

function PlatformShell() {
  const { section, toastMessage } = useInstitute();

  return (
    <>
      {section === 'public' && <PublicSite />}
      {section === 'student' && <StudentPortal />}
      {section === 'parent' && <ParentPortal />}
      {section === 'tutor' && <TutorPortal />}
      {section === 'admin' && <AdminPortal />}
      <ToastBanner message={toastMessage} />
    </>
  );
}

export default function App() {
  return (
    <InstituteProvider>
      <CmsProvider>
        <PlatformShell />
      </CmsProvider>
    </InstituteProvider>
  );
}

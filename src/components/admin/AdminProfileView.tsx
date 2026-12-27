import React, { useState } from 'react';
import { Save, ShieldCheck, UserCircle } from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import { useInstitute } from '../../context/InstituteContext';

export function AdminProfileView() {
  const { adminProfile, updateAdminProfile } = useCms();
  const { showToast } = useInstitute();

  const [name, setName] = useState(adminProfile.name);
  const [roleTitle, setRoleTitle] = useState(adminProfile.roleTitle);
  const [email, setEmail] = useState(adminProfile.email);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Administrator display name cannot be empty.');
      return;
    }
    updateAdminProfile({
      name: name.trim(),
      roleTitle: roleTitle.trim() || 'Website Administrator',
      email: email.trim(),
    });
    showToast('Administrator profile updated.');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-1">
        <p className="text-xs font-semibold text-royal-800">Account & Access</p>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F1E36]">
          Admin Profile
        </h1>
        <p className="text-xs text-slate-600">
          Update the administrator display identity recorded in Content History revisions.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
          <div className="w-12 h-12 rounded-full bg-royal-900 text-gold-400 flex items-center justify-center shrink-0">
            <UserCircle className="w-7 h-7" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0F1E36]">{adminProfile.name}</p>
            <p className="text-xs text-slate-500">{adminProfile.roleTitle}</p>
            <p className="text-[11px] text-slate-400 font-mono mt-0.5">
              Last sign-in: {adminProfile.lastLoginAt}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block text-xs">
            <span className="font-medium text-slate-700">Display Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-slate-700">Role Title</span>
            <input
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
            />
          </label>
          <div className="sm:col-span-2">
            <label className="block text-xs">
              <span className="font-medium text-slate-700">Administrator Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
              />
            </label>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-royal-800 text-white rounded-md hover:bg-royal-900 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Profile
          </button>
        </div>
      </form>

      <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-royal-800 shrink-0 mt-0.5" />
        <div className="space-y-1.5 text-xs text-slate-600 leading-relaxed">
          <p className="font-semibold text-[#0F1E36]">Prototype Authentication Boundary</p>
          <p>
            This CMS currently operates strictly as a frontend prototype with browser-local persistence and a temporary verification boundary isolated inside the authentication utility module.
          </p>
          <p>
            Before deploying publicly in production, connect server-side authentication with hashed credentials, HTTP-only session cookies, and database-backed content storage so no privileged credentials or verification logic reside on the client.
          </p>
        </div>
      </div>
    </div>
  );
}

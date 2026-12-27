import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Eye,
  Info,
  Loader2,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import {
  MANAGED_ACCOUNT_STATUSES,
  ManagedAccountStatus,
  ManagedParentRecord,
  ManagedStudentRecord,
  StudentParentLinkRecord,
} from '../../../types/accounts';
import {
  archiveAccount,
  createAccountLink,
  createParent,
  fetchAccountLinks,
  fetchParents,
  fetchStudents,
  permanentDeleteAccount,
  removeAccountLink,
  restoreAccount,
  updateAccountLink,
  updateAccountStatus,
  updateParent,
} from '../../../utils/accountsApi';
import { EmptyState } from '../../common/UiPrimitives';
import { AccountStatusText } from './AccountUi';
import { ParentProfileView } from './ParentProfileView';
import { InvitationManagementPanel } from './InvitationManagementPanel';

interface ParentFormState {
  fullName: string;
  email: string;
  phone: string;
  whatsapp: string;
  residentialAddress: string;
  defaultRelationship: string;
  administrativeNotes: string;
  initialStatus: 'Unverified' | 'Invited';
}

const emptyParentForm = (): ParentFormState => ({
  fullName: '',
  email: '',
  phone: '',
  whatsapp: '',
  residentialAddress: '',
  defaultRelationship: 'Parent / Guardian',
  administrativeNotes: '',
  initialStatus: 'Unverified',
});

const toFormState = (p: ManagedParentRecord): ParentFormState => ({
  fullName: p.fullName,
  email: p.email,
  phone: p.phone,
  whatsapp: p.whatsapp,
  residentialAddress: p.residentialAddress,
  defaultRelationship: p.defaultRelationship,
  administrativeNotes: p.administrativeNotes,
  initialStatus: p.accountStatus === 'Invited' ? 'Invited' : 'Unverified',
});

export function ParentManagementView() {
  const { adminAuthToken } = useCms();
  const { showToast } = useInstitute();

  const [parents, setParents] = useState<ManagedParentRecord[]>([]);
  const [students, setStudents] = useState<ManagedStudentRecord[]>([]);
  const [links, setLinks] = useState<StudentParentLinkRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'active' | 'archived' | 'invitations'>('active');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ManagedAccountStatus>('All');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingParent, setEditingParent] = useState<ManagedParentRecord | null>(null);
  const [form, setForm] = useState<ParentFormState>(emptyParentForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [parRes, stuRes, lnkRes] = await Promise.all([
      fetchParents(adminAuthToken),
      fetchStudents(adminAuthToken),
      fetchAccountLinks(adminAuthToken),
    ]);
    if (!parRes.ok) {
      setLoadError(parRes.error || 'Could not load parent/guardian accounts.');
    } else {
      setParents(parRes.items);
    }
    if (stuRes.ok) setStudents(stuRes.items);
    if (lnkRes.ok) setLinks(lnkRes.items);
    setLoading(false);
  }, [adminAuthToken]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeCount = parents.filter((p) => p.accountStatus !== 'Archived').length;
  const archivedCount = parents.filter((p) => p.accountStatus === 'Archived').length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return parents.filter((p) => {
      const isArchived = p.accountStatus === 'Archived';
      if (viewMode === 'active' && isArchived) return false;
      if (viewMode === 'archived' && !isArchived) return false;
      if (viewMode === 'active' && statusFilter !== 'All' && p.accountStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.accountId.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
      );
    });
  }, [parents, viewMode, search, statusFilter]);

  const selectedParent = parents.find((p) => p.id === selectedId) ?? null;

  const openCreateModal = () => {
    setEditingParent(null);
    setForm(emptyParentForm());
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (parent: ManagedParentRecord) => {
    setEditingParent(parent);
    setForm(toFormState(parent));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      setFormError('Parent/guardian full name is required.');
      return;
    }
    if (!form.email.trim()) {
      setFormError('A valid email address is required.');
      return;
    }
    setFormError(null);
    setSaving(true);

    const payload = {
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      whatsapp: form.whatsapp.trim(),
      residentialAddress: form.residentialAddress.trim(),
      defaultRelationship: form.defaultRelationship.trim() || 'Parent / Guardian',
      administrativeNotes: form.administrativeNotes.trim(),
      initialStatus: form.initialStatus,
    };

    const res = editingParent
      ? await updateParent(adminAuthToken, editingParent.id, payload)
      : await createParent(adminAuthToken, payload);

    setSaving(false);
    if (!res.ok) {
      setFormError(res.error || 'Could not save parent/guardian account.');
      return;
    }
    setModalOpen(false);
    await loadAll();
    if (!editingParent) {
      showToast(`Parent/guardian account created (${res.item.accountId}) as ${res.item.accountStatus}.`);
    } else {
      showToast(`Updated profile for ${res.item.fullName}.`);
    }
  };

  return (
    <div className="space-y-6">
      {selectedParent ? (
        <ParentProfileView
          parent={selectedParent}
          students={students}
          links={links}
          onBack={() => setSelectedId(null)}
          onEdit={() => openEditModal(selectedParent)}
          onUpdateStatus={async (nextStatus, reason) => {
            const res = await updateAccountStatus<ManagedParentRecord>(
              adminAuthToken,
              'parents',
              selectedParent.id,
              nextStatus,
              reason
            );
            if (!res.ok) {
              showToast(res.error || 'Could not update status.');
              return;
            }
            await loadAll();
            showToast(`Account status changed to ${nextStatus}.`);
          }}
          onArchive={async () => {
            const res = await archiveAccount<ManagedParentRecord>(
              adminAuthToken,
              'parents',
              selectedParent.id
            );
            if (!res.ok) {
              showToast(res.error || 'Could not archive parent/guardian.');
              return;
            }
            await loadAll();
            showToast(`Archived ${selectedParent.fullName}.`);
          }}
          onRestore={async () => {
            const res = await restoreAccount<ManagedParentRecord>(
              adminAuthToken,
              'parents',
              selectedParent.id
            );
            if (!res.ok) {
              showToast(res.error || 'Could not restore parent/guardian.');
              return;
            }
            await loadAll();
            showToast(`Restored ${selectedParent.fullName}.`);
          }}
          onPermanentDelete={async () => {
            const res = await permanentDeleteAccount(
              adminAuthToken,
              'parents',
              selectedParent.id
            );
            if (!res.ok) {
              showToast(res.error || 'Could not delete parent/guardian.');
              return;
            }
            setSelectedId(null);
            await loadAll();
            showToast('Archived parent/guardian account permanently deleted.');
          }}
          onCreateLink={async (payload) => {
            const res = await createAccountLink(adminAuthToken, {
              parentId: selectedParent.id,
              ...payload,
            });
            if (!res.ok) {
              showToast(res.error || 'Could not create student link.');
              return;
            }
            await loadAll();
            showToast('Student–parent relationship saved.');
          }}
          onUpdateLink={async (linkId, payload) => {
            const res = await updateAccountLink(adminAuthToken, linkId, payload);
            if (!res.ok) {
              showToast(res.error || 'Could not update link.');
              return;
            }
            await loadAll();
            showToast('Relationship updated.');
          }}
          onRemoveLink={async (linkId) => {
            const res = await removeAccountLink(adminAuthToken, linkId);
            if (!res.ok) {
              showToast(res.error || 'Could not remove link.');
              return;
            }
            await loadAll();
            showToast('Student link removed.');
          }}
        />
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-royal-800">Account Management · Parents/Guardians</p>
              <h1 className="font-serif text-3xl font-semibold text-[#0F1E36]">
                Parent/Guardian Management
              </h1>
              <p className="text-xs text-slate-600">
                Manage separate guardian accounts and authorise one-to-many student relationships with granular visibility permissions.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 text-gold-400" />
              Create Parent/Guardian Account
            </button>
          </div>

          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-royal-50/70 border border-royal-100 text-xs text-royal-900">
            <Info className="w-4 h-4 text-royal-800 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Students are <strong>never auto-linked</strong> by matching names or email addresses. Open any parent/guardian profile to explicitly link students and manage their portal visibility permissions.
            </p>
          </div>

          {/* Tabs + Filters */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setViewMode('active')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    viewMode === 'active'
                      ? 'bg-royal-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Active Listings ({activeCount})
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('archived')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    viewMode === 'archived'
                      ? 'bg-royal-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Archive className="w-3.5 h-3.5" />
                  Archived Accounts ({archivedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('invitations')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    viewMode === 'invitations'
                      ? 'bg-royal-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Invitations &amp; Verification
                </button>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                Showing {filtered.length} record{filtered.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="relative lg:col-span-2">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, parent ID, email, or phone..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-royal-700/20"
                />
              </div>

              {viewMode === 'active' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'All' | ManagedAccountStatus)}
                  className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
                >
                  <option value="All">All Account Statuses</option>
                  {MANAGED_ACCOUNT_STATUSES.filter((s) => s !== 'Archived').map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {viewMode === 'invitations' ? (
            <InvitationManagementPanel categoryFilter="parents" />
          ) : loading ? (
            <div className="bg-white border border-slate-200 rounded-lg p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
              Loading parent/guardian accounts...
            </div>
          ) : loadError ? (
            <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {loadError}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              title={
                viewMode === 'archived'
                  ? 'No archived parent/guardian accounts'
                  : parents.length === 0
                  ? 'No parent/guardian accounts created yet'
                  : 'No parents/guardians matched your filters'
              }
              description={
                viewMode === 'archived'
                  ? 'Archived parent/guardian accounts appear here with restore and retention options.'
                  : parents.length === 0
                  ? 'Create a parent/guardian account when a student requires family oversight. No imaginary guardian records are preloaded.'
                  : 'Try adjusting your search query or account status filter.'
              }
              actionLabel={
                viewMode === 'active' && parents.length === 0
                  ? 'Create Parent/Guardian Account'
                  : undefined
              }
              onAction={
                viewMode === 'active' && parents.length === 0 ? openCreateModal : undefined
              }
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Parent/Guardian</th>
                      <th className="py-3 px-4 font-semibold">Contact</th>
                      <th className="py-3 px-4 font-semibold">Relationship</th>
                      <th className="py-3 px-4 font-semibold">Linked Students</th>
                      <th className="py-3 px-4 font-semibold">Account Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((p) => {
                      const pLinks = links.filter((l) => l.parentId === p.id && l.status !== 'Revoked');
                      const authCount = pLinks.filter((l) => l.status === 'Authorised').length;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-semibold text-[#0F1E36]">{p.fullName}</p>
                            <p className="text-[11px] font-mono text-royal-800">{p.accountId}</p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="text-slate-700">{p.email}</p>
                            <p className="text-[11px] font-mono text-slate-500">
                              {p.phone || 'No phone'}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                            {p.defaultRelationship || 'Parent / Guardian'}
                          </td>
                          <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                            {authCount} authorised
                            {pLinks.length > authCount && (
                              <span className="text-amber-700"> · {pLinks.length - authCount} pending</span>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <AccountStatusText status={p.accountStatus} />
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedId(p.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold border border-royal-800 text-royal-800 rounded hover:bg-royal-50 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              View Profile
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create / Edit Parent Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/60 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 max-w-xl w-full shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#0F1E36]">
                  {editingParent
                    ? `Edit Parent/Guardian — ${editingParent.accountId}`
                    : 'Create Parent/Guardian Account'}
                </h2>
                <p className="text-xs text-slate-500">
                  Student links are managed explicitly from the profile page after creation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              {formError && (
                <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 font-medium">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block sm:col-span-2">
                  <span className="font-medium text-slate-700">Full Name *</span>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="Parent or guardian's full name"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="font-medium text-slate-700">Email Address *</span>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="guardian@example.com"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </label>

                <label className="block">
                  <span className="font-medium text-slate-700">Phone Number</span>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+234..."
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </label>

                <label className="block">
                  <span className="font-medium text-slate-700">WhatsApp Number</span>
                  <input
                    type="tel"
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="font-medium text-slate-700">Default Relationship</span>
                  <input
                    type="text"
                    value={form.defaultRelationship}
                    onChange={(e) => setForm({ ...form, defaultRelationship: e.target.value })}
                    placeholder="e.g. Father, Mother, Legal Guardian"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="font-medium text-slate-700">Residential Address</span>
                  <input
                    type="text"
                    value={form.residentialAddress}
                    onChange={(e) => setForm({ ...form, residentialAddress: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="font-medium text-slate-700">Administrative Notes</span>
                  <textarea
                    rows={2}
                    value={form.administrativeNotes}
                    onChange={(e) => setForm({ ...form, administrativeNotes: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </label>
              </div>

              {!editingParent && (
                <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 space-y-1.5">
                  <label className="block">
                    <span className="font-medium text-slate-700">Initial Account Status</span>
                    <select
                      value={form.initialStatus}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          initialStatus: e.target.value as 'Unverified' | 'Invited',
                        })
                      }
                      className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                    >
                      <option value="Unverified">Unverified (Default)</option>
                      <option value="Invited">Invited (Prepared for Stage 4 email delivery)</option>
                    </select>
                  </label>
                  <p className="text-[11px] text-slate-500">
                    No email invitation or OTP is sent in Stage 3. Accounts remain inactive for portal login until activated.
                  </p>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-60"
                >
                  {saving
                    ? 'Saving...'
                    : editingParent
                    ? 'Save Changes'
                    : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

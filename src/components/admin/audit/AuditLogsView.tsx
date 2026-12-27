import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  History,
  Loader2,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import type { UnifiedAuditLogItem } from '../../../types/stage10And11';
import { downloadAuditLogsCsv, fetchAuditLogsPage } from '../../../utils/stage10And11Api';
import { EmptyState } from '../../common/UiPrimitives';

export function AuditLogsView() {
  const { adminAuthToken } = useCms();
  const { showToast } = useInstitute();

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<UnifiedAuditLogItem[]>([]);
  const [actors, setActors] = useState<string[]>([]);
  const [modules, setModules] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [actorFilter, setActorFilter] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selected, setSelected] = useState<UnifiedAuditLogItem | null>(null);
  const [exporting, setExporting] = useState(false);

  const loadLogs = useCallback(async () => {
    if (!adminAuthToken) return;
    setLoading(true);
    const res = await fetchAuditLogsPage(adminAuthToken, {
      search,
      actor: actorFilter,
      module: moduleFilter,
      dateFrom,
      dateTo,
      page,
      pageSize: 25,
    });
    if (res.ok) {
      setItems(res.items);
      setActors(res.actors);
      setModules(res.modules);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    }
    setLoading(false);
  }, [adminAuthToken, search, actorFilter, moduleFilter, dateFrom, dateTo, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleExport = async () => {
    if (!adminAuthToken) return;
    setExporting(true);
    const res = await downloadAuditLogsCsv(adminAuthToken);
    setExporting(false);
    if (!res.ok) showToast('Failed to export audit logs CSV.');
    else showToast('Audit logs exported to CSV.');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-gold-700">Stage 10 · Read-Only Security Trail</p>
          <h1 className="font-serif text-3xl font-semibold text-[#0F1E36] tracking-tight">
            Audit Logs
          </h1>
          <p className="text-xs text-slate-600">
            Immutable, chronological record of administrator sign-ins, logouts, account updates, academic changes, financial actions, settings updates, and backup snapshots. Passwords, tokens, and secrets are never logged.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
            <ShieldCheck className="w-4 h-4" />
            Read-Only Protected
          </span>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-royal-900 text-white text-xs font-semibold rounded-md hover:bg-royal-800 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search reference, action, affected record, or details..."
            className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-md"
          />
        </div>
        <select
          value={moduleFilter}
          onChange={(e) => {
            setModuleFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-white border border-slate-300 rounded-md"
        >
          <option value="">All Modules</option>
          {modules.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select
          value={actorFilter}
          onChange={(e) => {
            setActorFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-white border border-slate-300 rounded-md"
        >
          <option value="">All Administrators</option>
          {actors.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Audit start date"
            className="w-full px-2 py-2 border border-slate-300 rounded-md"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="Audit end date"
            className="w-full px-2 py-2 border border-slate-300 rounded-md"
          />
        </div>
      </div>

      {/* Log Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden text-xs">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          <h2 className="font-semibold text-[#0F1E36] flex items-center gap-2">
            <History className="w-4 h-4 text-royal-800" />
            Recorded Events ({total})
          </h2>
          <span className="text-[11px] text-slate-500">
            Page {page} of {totalPages}
          </span>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-royal-800" />
            Loading audit records...
          </div>
        ) : items.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No audit records match your filters"
              description="Administrative sign-ins, settings changes, account updates, payments, and backup snapshots are automatically logged here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Ref / Timestamp</th>
                  <th className="py-2.5 px-4 font-semibold">Module</th>
                  <th className="py-2.5 px-4 font-semibold">Action</th>
                  <th className="py-2.5 px-4 font-semibold">Affected Record</th>
                  <th className="py-2.5 px-4 font-semibold">Actor</th>
                  <th className="py-2.5 px-4 font-semibold">Outcome</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-mono text-[11px] font-semibold text-royal-800">
                        {log.referenceCode}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {new Date(log.timestamp).toLocaleString('en-GB')}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0F1E36] whitespace-nowrap">
                      {log.module}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#0F1E36]">{log.action}</td>
                    <td className="py-3 px-4 text-slate-600 max-w-[180px] truncate">
                      {log.affectedRecord || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{log.actor}</td>
                    <td
                      className={`py-3 px-4 font-semibold whitespace-nowrap ${
                        log.outcome === 'Success' || log.outcome === 'Recorded'
                          ? 'text-emerald-800'
                          : 'text-rose-800'
                      }`}
                    >
                      {log.outcome}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelected(log)}
                        className="text-royal-800 hover:underline font-medium cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 bg-white rounded-md font-medium disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <span className="text-[11px] text-slate-600">
              Showing page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 bg-white rounded-md font-medium disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Read-only Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-[#0A1B38]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <p className="font-mono text-[11px] text-royal-800">{selected.referenceCode}</p>
                <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">{selected.action}</h2>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-slate-500 hover:text-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">Module</p>
                  <p className="font-semibold text-[#0F1E36]">{selected.module}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">Outcome</p>
                  <p className="font-semibold text-emerald-800">{selected.outcome}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">Actor</p>
                  <p className="font-medium text-[#0F1E36]">{selected.actor}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">Timestamp</p>
                  <p className="font-mono text-[11px]">{new Date(selected.timestamp).toLocaleString('en-GB')}</p>
                </div>
              </div>
              <div>
                <p className="font-semibold text-slate-700 mb-1">Affected Record</p>
                <p className="font-mono text-[11px] text-[#0F1E36]">{selected.affectedRecord || '—'}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-700 mb-1">Details</p>
                <p className="text-slate-600 leading-relaxed">{selected.details || '—'}</p>
              </div>
              {selected.previousValue && (
                <div>
                  <p className="font-semibold text-slate-700 mb-1">Previous Value (Sanitized)</p>
                  <pre className="p-2.5 bg-slate-50 border border-slate-200 rounded font-mono text-[10px] whitespace-pre-wrap break-all">
                    {selected.previousValue}
                  </pre>
                </div>
              )}
              {selected.newValue && (
                <div>
                  <p className="font-semibold text-slate-700 mb-1">New Value (Sanitized)</p>
                  <pre className="p-2.5 bg-slate-50 border border-slate-200 rounded font-mono text-[10px] whitespace-pre-wrap break-all">
                    {selected.newValue}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

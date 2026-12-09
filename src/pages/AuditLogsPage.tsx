import React, { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { Activity, Search } from 'lucide-react';
import { db } from '../core/firebase/client';
import { handleFirestoreError, OperationType } from '../core/firebase/errors';
import type { AuditLogEntry } from '../core/types';
import { formatFirestoreTimestampColombo } from '../modules/late-arrivals/timeUtils';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');

  useEffect(() => {
    const q = query(
      collection(db, 'audit_logs'),
      orderBy('timestamp', 'desc'),
      limit(250)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setLogs(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AuditLogEntry, 'id'>),
          }))
        );
        setLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'audit_logs')
    );
    return unsub;
  }, []);

  const uniqueActions = useMemo(
    () => Array.from(new Set(logs.map((l) => l.action))).sort(),
    [logs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter && l.action !== actionFilter) return false;
      if (q) {
        const hay = `${l.actorName} ${l.actorEmail} ${l.action} ${l.entityId} ${l.summary} ${l.details || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, search, actionFilter]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Activity className="h-6 w-6 text-[#0F2D52]" />
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            System Audit Logs
          </h1>
          <p className="text-sm text-slate-600">
            Immutable record of system changes, user authorizations, backups, and record activity
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by user, email, record ID, or summary..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Action Types</option>
          {uniqueActions.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Date & Time (Colombo)</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Entity / ID</th>
                <th className="py-3 px-4">Activity Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    Loading audit trail...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No audit log entries match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono-tabular whitespace-nowrap text-slate-600">
                      {formatFirestoreTimestampColombo(log.timestamp)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{log.actorName}</p>
                      <p className="text-[11px] text-slate-500">
                        {log.actorEmail} · {log.actorRole}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular font-semibold text-[#0F2D52] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-600 whitespace-nowrap">
                      {log.entityType} / {log.entityId}
                    </td>
                    <td className="py-3 px-4 text-slate-800">
                      <p className="font-medium">{log.summary}</p>
                      {log.details && (
                        <p className="mt-0.5 text-[11px] text-slate-500">{log.details}</p>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

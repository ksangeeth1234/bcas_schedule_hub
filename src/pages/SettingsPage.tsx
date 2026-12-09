import React, { useState } from 'react';
import { Blocks, RefreshCw, Settings } from 'lucide-react';
import { useAuth } from '../core/auth/AuthContext';
import { OFFICIAL_DEPARTMENTS, OFFICIAL_LECTURERS } from '../core/master/masterData';
import { ensureMasterDataSeeded } from '../core/master/seedService';
import type { SystemModuleRecord, SystemSettings } from '../core/types';
import { SCHEDULEHUB_MODULES } from '../modules/registry';
import { useToast } from '../components/shared/ToastContext';

interface SettingsPageProps {
  systemSettings: SystemSettings | null;
  modules: SystemModuleRecord[];
  departmentCount: number;
  lecturerCount: number;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  systemSettings,
  modules,
  departmentCount,
  lecturerCount,
}) => {
  const { userProfile } = useAuth();
  const { showToast } = useToast();
  const [syncing, setSyncing] = useState(false);

  const handleResyncMasterData = async () => {
    if (!userProfile) return;
    setSyncing(true);
    try {
      const res = await ensureMasterDataSeeded(userProfile, true);
      showToast(
        'success',
        'Master Data Synchronized',
        `Synced ${res.departmentsCount} official departments and ${res.lecturersCount} lecturers.`
      );
    } catch (err) {
      showToast(
        'error',
        'Sync failed',
        err instanceof Error ? err.message : 'Unable to sync master data.'
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Settings className="h-6 w-6 text-[#0F2D52]" />
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            System Settings & Module Management
          </h1>
          <p className="text-sm text-slate-600">
            Configure BCAS ScheduleHub institutional defaults, modules, and master data integrity
          </p>
        </div>
      </div>

      {/* Campus Configuration */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="font-display text-sm font-bold text-slate-900">
          Institutional Configuration
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-slate-500">System Name</p>
            <p className="mt-1 font-semibold text-slate-900">BCAS ScheduleHub</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-slate-500">Reporting Timezone</p>
            <p className="mt-1 font-mono-tabular font-semibold text-slate-900">
              {systemSettings?.timezone || 'Asia/Colombo'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-slate-500">Master Data Records</p>
            <p className="mt-1 font-mono-tabular font-semibold text-slate-900">
              {departmentCount} Depts · {lecturerCount} Lecturers
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <div>
            <p className="text-xs font-semibold text-slate-800">
              Official BCAS Academic Staff & Department Master Sync
            </p>
            <p className="text-xs text-slate-500">
              Re-import or verify all {OFFICIAL_DEPARTMENTS.length} departments and{' '}
              {OFFICIAL_LECTURERS.length} official lecturers in Firestore without overwriting late-arrival records.
            </p>
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleResyncMasterData()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F2D52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163d6e] disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Synchronizing...' : 'Sync Official Master Data'}
          </button>
        </div>
      </div>

      {/* Module Registry */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Blocks className="h-4 w-4 text-[#0F2D52]" />
          <h2 className="font-display text-sm font-bold text-slate-900">
            Modular Architecture Registry
          </h2>
        </div>
        <p className="text-xs text-slate-600">
          BCAS ScheduleHub uses an isolated module architecture. New campus scheduling modules can
          be registered and mounted independently without modifying existing modules.
        </p>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
          {SCHEDULEHUB_MODULES.map((mod) => {
            const dbMod = modules.find((m) => m.moduleKey === mod.key);
            const active = dbMod ? dbMod.enabled : mod.enabledByDefault;
            return (
              <div
                key={mod.key}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {mod.name}{' '}
                    <span className="ml-1.5 font-mono-tabular text-xs font-normal text-slate-500">
                      v{mod.version}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">{mod.description}</p>
                </div>
                <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
                  {active ? 'Active Phase-1 Module' : 'Inactive'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

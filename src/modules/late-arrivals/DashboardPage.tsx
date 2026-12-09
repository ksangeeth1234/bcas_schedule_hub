import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Calendar,
  Clock,
  Minus,
  Plus,
  RotateCcw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import type { AppPageId, Department, LateArrivalRecord, Lecturer } from '../../core/types';
import { BcasLogo } from '../../components/shared/BcasLogo';
import { computeDashboardSummary } from './analyticsEngine';
import { LateArrivalFormModal } from './LateArrivalFormModal';

interface DashboardPageProps {
  records: LateArrivalRecord[];
  lecturers: Lecturer[];
  departments: Department[];
  loading: boolean;
  onNavigate: (page: AppPageId) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  records,
  lecturers,
  departments,
  loading,
  onNavigate,
}) => {
  const { permissions } = useAuth();

  // Dashboard Filters
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const availableYears = useMemo(() => {
    const set = new Set(records.map((r) => r.year));
    return Array.from(set).sort((a, b) => b - a);
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (fromDate && r.date < fromDate) return false;
      if (toDate && r.date > toDate) return false;
      if (yearFilter && r.year !== Number(yearFilter)) return false;
      if (monthFilter && r.month !== Number(monthFilter)) return false;
      if (departmentFilter && r.departmentId !== departmentFilter) return false;
      return true;
    });
  }, [records, fromDate, toDate, yearFilter, monthFilter, departmentFilter]);

  const summary = useMemo(
    () => computeDashboardSummary(filteredRecords, records, departmentFilter || undefined),
    [filteredRecords, records, departmentFilter]
  );

  const maxMonthlyMinutes = Math.max(
    1,
    ...summary.monthlyTrends.map((m) => m.totalLateMinutes)
  );
  const maxDeptMinutes = Math.max(
    1,
    ...summary.departmentStats.map((d) => d.totalLateMinutes)
  );

  const resetFilters = () => {
    setFromDate('');
    setToDate('');
    setMonthFilter('');
    setYearFilter('');
    setDepartmentFilter('');
  };

  const monthImproved = summary.monthMinuteDelta < 0;
  const monthWorsened = summary.monthMinuteDelta > 0;

  return (
    <div className="space-y-6">
      {/* Top Institutional Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <BcasLogo size="lg" />
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
              Lecturer Late Arrival Dashboard
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
              BCAS City Campus · Real-time punctuality analytics calculated from Firestore records
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('late_arrivals')}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            View All Records
          </button>
          {permissions.canEditRecords && (
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F2D52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163d6e] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Record Late Arrival
            </button>
          )}
        </div>
      </div>

      {/* Dashboard Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-xs font-semibold text-slate-700">Dashboard Filters</span>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-tabular text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-tabular text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Month</label>
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            >
              <option value="">All Months</option>
              {[
                'January',
                'February',
                'March',
                'April',
                'May',
                'June',
                'July',
                'August',
                'September',
                'October',
                'November',
                'December',
              ].map((mName, idx) => (
                <option key={mName} value={String(idx + 1)}>
                  {mName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Year</label>
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            >
              <option value="">All Years</option>
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Department</label>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Late Records</span>
            <Calendar className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold font-mono-tabular text-slate-900">
            {loading ? '—' : summary.totalRecords.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">Recorded lecture sessions</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Late Minutes</span>
            <Clock className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold font-mono-tabular text-[#0F2D52]">
            {loading ? '—' : summary.totalLateMinutes.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Cumulative delay across filtered scope
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Average Late Minutes</span>
            <TrendingUp className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold font-mono-tabular text-slate-900">
            {loading ? '—' : summary.averageLateMinutes}
            <span className="ml-1 text-sm font-normal text-slate-500">min</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">Mean delay per incident</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Affected Lecturers</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold font-mono-tabular text-slate-900">
            {loading ? '—' : summary.affectedLecturersCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Distinct lecturers with late arrivals (&gt;0m)
          </p>
        </div>
      </div>

      {/* Secondary KPI Highlights & Month Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Highest-Late Department</span>
            <Building2 className="h-4 w-4 text-slate-400" />
          </div>
          {summary.highestLateDepartment ? (
            <div className="mt-2.5">
              <p className="font-display text-lg font-bold text-slate-900 truncate">
                {summary.highestLateDepartment.departmentName}
              </p>
              <p className="mt-1 text-xs text-slate-600 font-mono-tabular">
                {summary.highestLateDepartment.totalLateMinutes.toLocaleString()} mins ·{' '}
                {summary.highestLateDepartment.recordCount} incidents ·{' '}
                {summary.highestLateDepartment.affectedLecturersCount} lecturers
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-400">No records in selected range</p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Most Frequently Late Lecturer</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          {summary.mostFrequentlyLateLecturer ? (
            <div className="mt-2.5">
              <p className="font-display text-lg font-bold text-slate-900 truncate">
                {summary.mostFrequentlyLateLecturer.lecturerName}
              </p>
              <p className="mt-1 text-xs text-slate-600 font-mono-tabular">
                {summary.mostFrequentlyLateLecturer.recordCount} occurrences ·{' '}
                {summary.mostFrequentlyLateLecturer.totalLateMinutes.toLocaleString()} mins ·{' '}
                {summary.mostFrequentlyLateLecturer.departmentName}
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-400">No records in selected range</p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Current vs Previous Month</span>
            {monthImproved ? (
              <ArrowDownRight className="h-4 w-4 text-emerald-600" />
            ) : monthWorsened ? (
              <ArrowUpRight className="h-4 w-4 text-red-600" />
            ) : (
              <Minus className="h-4 w-4 text-slate-400" />
            )}
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <div>
              <p className="font-display text-xl font-bold font-mono-tabular text-slate-900">
                {summary.currentMonthMinutes.toLocaleString()}m
              </p>
              <p className="text-[11px] text-slate-500">
                {summary.currentMonthLabel} ({summary.currentMonthRecords} recs)
              </p>
            </div>
            <div className="text-right">
              <p
                className={`text-sm font-bold font-mono-tabular ${
                  monthImproved
                    ? 'text-emerald-700'
                    : monthWorsened
                    ? 'text-red-700'
                    : 'text-slate-600'
                }`}
              >
                {summary.monthMinuteDelta > 0 ? '+' : ''}
                {summary.monthMinuteDelta}m{' '}
                {summary.monthPctChange !== null ? `(${summary.monthPctChange}%)` : ''}
              </p>
              <p className="text-[11px] text-slate-500">
                vs {summary.previousMonthLabel}: {summary.previousMonthMinutes}m
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Monthly Late-Minute Trends */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Monthly Late-Minute Trends
              </h2>
              <p className="text-xs text-slate-500">Total late minutes per calendar month</p>
            </div>
          </div>

          {summary.monthlyTrends.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              No monthly data available for the current filters.
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex h-52 items-end gap-2 border-b border-slate-200 pt-6 pb-2 px-1">
                {summary.monthlyTrends.map((m) => {
                  const pct = Math.max(
                    4,
                    Math.round((m.totalLateMinutes / maxMonthlyMinutes) * 100)
                  );
                  return (
                    <div
                      key={m.yearMonth}
                      className="group relative flex flex-1 flex-col items-center justify-end h-full"
                    >
                      <span className="mb-1 text-[10px] font-mono-tabular font-semibold text-slate-600">
                        {m.totalLateMinutes}m
                      </span>
                      <div
                        style={{ height: `${pct}%` }}
                        className="w-full max-w-[36px] rounded-t-md bg-[#0F2D52] group-hover:bg-blue-700 transition-colors"
                        title={`${m.label}: ${m.totalLateMinutes} min (${m.recordCount} records)`}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-2 px-1">
                {summary.monthlyTrends.map((m) => (
                  <div
                    key={m.yearMonth}
                    className="flex-1 text-center text-[10px] font-mono-tabular text-slate-500 truncate"
                  >
                    {m.yearMonth}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Chart 2: Department-wise Late Minutes */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h2 className="font-display text-sm font-bold text-slate-900">
              Department-wise Late Minutes
            </h2>
            <p className="text-xs text-slate-500">Ranked by total cumulative delay</p>
          </div>

          {summary.departmentStats.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              No department data available for the current filters.
            </div>
          ) : (
            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {summary.departmentStats.map((d) => {
                const widthPct = Math.max(
                  4,
                  Math.round((d.totalLateMinutes / maxDeptMinutes) * 100)
                );
                return (
                  <div key={d.departmentId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 truncate pr-2">
                        {d.departmentName}
                      </span>
                      <span className="font-mono-tabular text-slate-600 shrink-0">
                        {d.totalLateMinutes}m · {d.recordCount} recs
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className="h-full rounded-full bg-[#1E3A8A]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Chart 3: Top Frequently Late Lecturers */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h2 className="font-display text-sm font-bold text-slate-900">
              Top Frequently Late Lecturers
            </h2>
            <p className="text-xs text-slate-500">Ranked by total late minutes and frequency</p>
          </div>

          {summary.topLecturers.length === 0 ? (
            <div className="flex h-48 items-center justify-center text-xs text-slate-400">
              No lecturer records available.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {summary.topLecturers.slice(0, 6).map((l, idx) => (
                <div key={l.lecturerId} className="flex items-center justify-between py-2.5 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 font-mono-tabular font-bold text-slate-400">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{l.lecturerName}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {l.lecturerCode} · {l.departmentName}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono-tabular shrink-0 pl-3">
                    <p className="font-bold text-slate-900">{l.totalLateMinutes} mins</p>
                    <p className="text-[11px] text-slate-500">
                      {l.recordCount} times · avg {l.averageLateMinutes}m
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Chart 4: Late-Arrival Distribution */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4">
            <h2 className="font-display text-sm font-bold text-slate-900">
              Late-Arrival Severity Distribution
            </h2>
            <p className="text-xs text-slate-500">Breakdown by delay duration bucket</p>
          </div>

          <div className="space-y-3.5">
            {summary.distribution.map((bucket) => {
              const barColor = bucket.label.startsWith('On Time')
                ? 'bg-emerald-600'
                : bucket.label.startsWith('31+')
                ? 'bg-red-600'
                : bucket.label.startsWith('21')
                ? 'bg-amber-600'
                : 'bg-[#0F2D52]';

              return (
                <div key={bucket.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{bucket.label}</span>
                    <span className="font-mono-tabular text-slate-600">
                      {bucket.count} ({bucket.percentage}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      style={{ width: `${bucket.percentage}%` }}
                      className={`h-full rounded-full ${barColor}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {formOpen && (
        <LateArrivalFormModal
          open={formOpen}
          editingRecord={null}
          lecturers={lecturers}
          departments={departments}
          existingRecords={records}
          onClose={() => setFormOpen(false)}
        />
      )}
    </div>
  );
};

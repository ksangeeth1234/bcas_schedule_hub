import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  CalendarX2,
  Clock,
  Minus,
  Plus,
  RotateCcw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAuth } from '../../core/auth/AuthContext';
import type {
  AppPageId,
  BatchCatalogRecord,
  CourseModuleCatalogRecord,
  Department,
  LateArrivalRecord,
  LectureCancellationRecord,
  LectureExchangeRecord,
  Lecturer,
} from '../../core/types';
import { BcasLogo } from '../../components/shared/BcasLogo';
import { classifyCancellationRecord } from '../lecture-cancellations/cancellationAnalytics';
import { LectureCancellationFormModal } from '../lecture-cancellations/LectureCancellationFormModal';
import { LectureExchangeFormModal } from '../lecture-exchanges/LectureExchangeFormModal';
import { computeDashboardSummary } from './analyticsEngine';
import { LateArrivalFormModal } from './LateArrivalFormModal';
import {
  formatDateDisplay,
  getColomboCurrentYearMonth,
  getPreviousYearMonth,
} from './timeUtils';

interface DashboardPageProps {
  records: LateArrivalRecord[];
  exchangeRecords: LectureExchangeRecord[];
  cancellationRecords: LectureCancellationRecord[];
  lecturers: Lecturer[];
  departments: Department[];
  batches: BatchCatalogRecord[];
  courseModules: CourseModuleCatalogRecord[];
  extraBatchNames: string[];
  extraModuleNames: string[];
  loading: boolean;
  onNavigate: (page: AppPageId) => void;
}

type TrendMetricTab = 'late' | 'cancellations' | 'exchanges';

export const DashboardPage: React.FC<DashboardPageProps> = ({
  records,
  exchangeRecords,
  cancellationRecords,
  lecturers,
  departments,
  batches,
  courseModules,
  extraBatchNames,
  extraModuleNames,
  loading,
  onNavigate,
}) => {
  const { permissions } = useAuth();

  // Shared Dashboard Filters (applies to all 3 modules)
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  // Quick-add Modals
  const [lateFormOpen, setLateFormOpen] = useState(false);
  const [exchangeFormOpen, setExchangeFormOpen] = useState(false);
  const [cancellationFormOpen, setCancellationFormOpen] = useState(false);

  // Interactive trend selector
  const [trendTab, setTrendTab] = useState<TrendMetricTab>('late');

  const availableYears = useMemo(() => {
    const set = new Set<number>();
    for (const r of records) set.add(r.year);
    for (const r of exchangeRecords) set.add(r.year);
    for (const r of cancellationRecords) set.add(r.year);
    return Array.from(set).sort((a, b) => b - a);
  }, [records, exchangeRecords, cancellationRecords]);

  const matchesScope = <
    T extends { date: string; year: number; month: number; departmentId: string }
  >(
    item: T
  ) => {
    if (fromDate && item.date < fromDate) return false;
    if (toDate && item.date > toDate) return false;
    if (yearFilter && item.year !== Number(yearFilter)) return false;
    if (monthFilter && item.month !== Number(monthFilter)) return false;
    if (departmentFilter && item.departmentId !== departmentFilter) return false;
    return true;
  };

  const filteredLate = useMemo(
    () => records.filter(matchesScope),
    [records, fromDate, toDate, yearFilter, monthFilter, departmentFilter]
  );

  const filteredExchanges = useMemo(
    () => exchangeRecords.filter(matchesScope),
    [exchangeRecords, fromDate, toDate, yearFilter, monthFilter, departmentFilter]
  );

  const filteredCancellations = useMemo(
    () => cancellationRecords.filter(matchesScope),
    [cancellationRecords, fromDate, toDate, yearFilter, monthFilter, departmentFilter]
  );

  const summary = useMemo(
    () => computeDashboardSummary(filteredLate, records, departmentFilter || undefined),
    [filteredLate, records, departmentFilter]
  );

  const currentYm = getColomboCurrentYearMonth();
  const prevYm = getPreviousYearMonth(currentYm);

  // Mutual Lecture Exchanges Summary
  const exchangeStats = useMemo(() => {
    const programs = new Set<string>();
    const depts = new Set<string>();
    let currentMonthCount = 0;
    let prevMonthCount = 0;

    for (const ex of filteredExchanges) {
      if (ex.program) programs.add(ex.program);
      depts.add(ex.departmentId);
    }

    const deptScopedAll = departmentFilter
      ? exchangeRecords.filter((x) => x.departmentId === departmentFilter)
      : exchangeRecords;
    for (const ex of deptScopedAll) {
      if (ex.yearMonth === currentYm) currentMonthCount += 1;
      if (ex.yearMonth === prevYm) prevMonthCount += 1;
    }

    const monthlyMap = new Map<string, number>();
    for (const ex of filteredExchanges) {
      monthlyMap.set(ex.yearMonth, (monthlyMap.get(ex.yearMonth) || 0) + 1);
    }
    const monthlySeries = Array.from(monthlyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12)
      .map(([ym, count]) => ({ yearMonth: ym, value: count }));

    return {
      total: filteredExchanges.length,
      programsCount: programs.size,
      departmentsCount: depts.size,
      currentMonthCount,
      prevMonthCount,
      recent: filteredExchanges.slice(0, 5),
      monthlySeries,
    };
  }, [filteredExchanges, exchangeRecords, departmentFilter, currentYm, prevYm]);

  // Lecture Cancellations Summary (respecting cross-month reschedule rule)
  const cancellationStats = useMemo(() => {
    let effectiveCancelled = 0;
    let directCancelled = 0;
    let rescheduledNotConducted = 0;
    let nextMonthSpillover = 0;
    let conductedSameMonth = 0;
    const monthlyMap = new Map<string, number>();

    for (const c of filteredCancellations) {
      const cls = classifyCancellationRecord(c);
      if (cls.countsAsCancelled) {
        effectiveCancelled += 1;
        monthlyMap.set(c.yearMonth, (monthlyMap.get(c.yearMonth) || 0) + 1);
      }
      if (cls.isDirectCancel) directCancelled += 1;
      if (cls.isRescheduled && !cls.isConducted) rescheduledNotConducted += 1;
      if (cls.isRescheduled && cls.isConducted && cls.isNextMonthReschedule) {
        nextMonthSpillover += 1;
      }
      if (cls.isRescheduled && cls.isConducted && !cls.isNextMonthReschedule) {
        conductedSameMonth += 1;
      }
    }

    const deptScopedAll = departmentFilter
      ? cancellationRecords.filter((c) => c.departmentId === departmentFilter)
      : cancellationRecords;
    let currentMonthCancels = 0;
    let prevMonthCancels = 0;
    for (const c of deptScopedAll) {
      const cls = classifyCancellationRecord(c);
      if (!cls.countsAsCancelled) continue;
      if (c.yearMonth === currentYm) currentMonthCancels += 1;
      if (c.yearMonth === prevYm) prevMonthCancels += 1;
    }

    const monthlySeries = Array.from(monthlyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12)
      .map(([ym, count]) => ({ yearMonth: ym, value: count }));

    return {
      totalLogged: filteredCancellations.length,
      effectiveCancelled,
      directCancelled,
      rescheduledNotConducted,
      nextMonthSpillover,
      conductedSameMonth,
      currentMonthCancels,
      prevMonthCancels,
      recent: filteredCancellations.slice(0, 5),
      monthlySeries,
    };
  }, [filteredCancellations, cancellationRecords, departmentFilter, currentYm, prevYm]);

  // Unified Cross-Module Department Breakdown
  const crossModuleDepartments = useMemo(() => {
    const map = new Map<
      string,
      {
        departmentId: string;
        departmentName: string;
        lateCount: number;
        lateMinutes: number;
        exchangesCount: number;
        effectiveCancels: number;
        conductedSameMonth: number;
      }
    >();

    const ensureDept = (departmentId: string, departmentName: string) => {
      const found = map.get(departmentId);
      if (found) return found;
      const created = {
        departmentId,
        departmentName,
        lateCount: 0,
        lateMinutes: 0,
        exchangesCount: 0,
        effectiveCancels: 0,
        conductedSameMonth: 0,
      };
      map.set(departmentId, created);
      return created;
    };

    for (const r of filteredLate) {
      const row = ensureDept(r.departmentId, r.departmentName);
      row.lateCount += 1;
      row.lateMinutes += r.lateMinutes;
    }
    for (const ex of filteredExchanges) {
      const row = ensureDept(ex.departmentId, ex.departmentName);
      row.exchangesCount += 1;
    }
    for (const c of filteredCancellations) {
      const row = ensureDept(c.departmentId, c.departmentName);
      const cls = classifyCancellationRecord(c);
      if (cls.countsAsCancelled) row.effectiveCancels += 1;
      else if (cls.isRescheduled && cls.isConducted) row.conductedSameMonth += 1;
    }

    return Array.from(map.values()).sort(
      (a, b) =>
        b.lateMinutes +
          b.effectiveCancels * 30 +
          b.exchangesCount * 10 -
          (a.lateMinutes + a.effectiveCancels * 30 + a.exchangesCount * 10) ||
        a.departmentName.localeCompare(b.departmentName)
    );
  }, [filteredLate, filteredExchanges, filteredCancellations]);

  const activeTrendSeries = useMemo(() => {
    if (trendTab === 'late') {
      return summary.monthlyTrends.map((m) => ({
        yearMonth: m.yearMonth,
        value: m.totalLateMinutes,
        suffix: 'm',
        title: `${m.label}: ${m.totalLateMinutes} min (${m.recordCount} records)`,
        barClass: 'bg-[#0F2D52] group-hover:bg-blue-700',
      }));
    }
    if (trendTab === 'cancellations') {
      return cancellationStats.monthlySeries.map((m) => ({
        yearMonth: m.yearMonth,
        value: m.value,
        suffix: '',
        title: `${m.yearMonth}: ${m.value} effective cancellation(s)`,
        barClass: 'bg-red-600 group-hover:bg-red-700',
      }));
    }
    return exchangeStats.monthlySeries.map((m) => ({
      yearMonth: m.yearMonth,
      value: m.value,
      suffix: '',
      title: `${m.yearMonth}: ${m.value} mutual exchange(s)`,
      barClass: 'bg-emerald-600 group-hover:bg-emerald-700',
    }));
  }, [trendTab, summary.monthlyTrends, cancellationStats.monthlySeries, exchangeStats.monthlySeries]);

  const maxTrendValue = Math.max(1, ...activeTrendSeries.map((item) => item.value));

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
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <BcasLogo size="lg" />
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
              BCAS ScheduleHub — Central Dashboard
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
              BCAS City Campus · Unified real-time overview across Late Arrivals, Mutual Lecture Exchanges &amp; Lecture Cancellations
            </p>
          </div>
        </div>

        {permissions.canEditRecords && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLateFormOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2D52] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163d6e] transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Late Arrival
            </button>
            <button
              type="button"
              onClick={() => setExchangeFormOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-700" />
              Lecture Exchange
            </button>
            <button
              type="button"
              onClick={() => setCancellationFormOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <CalendarX2 className="h-3.5 w-3.5 text-red-600" />
              Cancellation
            </button>
          </div>
        )}
      </div>

      {/* Shared Dashboard Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-xs font-semibold text-slate-700">
            Unified Dashboard Filters (applies across all modules)
          </span>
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

      {/* 3-Module Executive Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Module 1: Late Arrivals */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F2D52]">
                <Clock className="h-4 w-4" />
                Lecturer Late Arrivals
              </div>
              <button
                type="button"
                onClick={() => onNavigate('late_arrivals')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2D52] hover:underline"
              >
                Open <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] text-slate-500">Total Late Minutes</p>
                <p className="font-display text-2xl font-bold font-mono-tabular text-[#0F2D52]">
                  {loading ? '—' : `${summary.totalLateMinutes.toLocaleString()}m`}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Records / Avg</p>
                <p className="font-display text-xl font-bold font-mono-tabular text-slate-900">
                  {loading ? '—' : `${summary.totalRecords}`}
                  <span className="ml-1.5 text-xs font-normal text-slate-500">
                    ({summary.averageLateMinutes}m avg)
                  </span>
                </p>
              </div>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Affected Lecturers: {summary.affectedLecturersCount}</span>
            <span className="font-mono-tabular">
              This Mo: {summary.currentMonthMinutes}m
            </span>
          </div>
        </div>

        {/* Module 2: Mutual Lecture Exchanges */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
                <ArrowLeftRight className="h-4 w-4 text-emerald-700" />
                Mutual Lecture Exchanges
              </div>
              <button
                type="button"
                onClick={() => onNavigate('lecture_exchanges')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
              >
                Open <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] text-slate-500">Total Exchanges</p>
                <p className="font-display text-2xl font-bold font-mono-tabular text-emerald-700">
                  {loading ? '—' : exchangeStats.total.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">This Month</p>
                <p className="font-display text-xl font-bold font-mono-tabular text-slate-900">
                  {loading ? '—' : exchangeStats.currentMonthCount}
                  <span className="ml-1.5 text-xs font-normal text-slate-500">
                    (prev {exchangeStats.prevMonthCount})
                  </span>
                </p>
              </div>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Programs Covered: {exchangeStats.programsCount}</span>
            <span>Departments: {exchangeStats.departmentsCount}</span>
          </div>
        </div>

        {/* Module 3: Lecture Cancellations */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-700">
                <CalendarX2 className="h-4 w-4 text-red-600" />
                Lecture Cancellations
              </div>
              <button
                type="button"
                onClick={() => onNavigate('lecture_cancellations')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline"
              >
                Open <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] text-slate-500">Effective Cancel Count</p>
                <p className="font-display text-2xl font-bold font-mono-tabular text-red-700">
                  {loading ? '—' : cancellationStats.effectiveCancelled.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Same-Month Conducted</p>
                <p className="font-display text-xl font-bold font-mono-tabular text-emerald-700">
                  {loading ? '—' : cancellationStats.conductedSameMonth}
                  <span className="ml-1.5 text-xs font-normal text-slate-500">
                    ({cancellationStats.totalLogged} logged)
                  </span>
                </p>
              </div>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Next-Mo Spillovers: {cancellationStats.nextMonthSpillover}</span>
            <span className="font-mono-tabular">
              This Mo: {cancellationStats.currentMonthCancels} cancels
            </span>
          </div>
        </div>
      </div>

      {/* Secondary Late-Arrival & Campus Highlights */}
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
            <p className="mt-3 text-sm text-slate-400">No late records in selected range</p>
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
            <p className="mt-3 text-sm text-slate-400">No late records in selected range</p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Late Minutes: Current vs Previous Month</span>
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

      {/* Charts & Unified Department Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Interactive Multi-Module Monthly Trend */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Monthly Trend by Module
              </h2>
              <p className="text-xs text-slate-500">
                {trendTab === 'late'
                  ? 'Total late minutes per calendar month'
                  : trendTab === 'cancellations'
                  ? 'Effective cancellations per calendar month'
                  : 'Mutual lecture exchanges per calendar month'}
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setTrendTab('late')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  trendTab === 'late'
                    ? 'bg-white text-[#0F2D52] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Late Mins
              </button>
              <button
                type="button"
                onClick={() => setTrendTab('cancellations')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  trendTab === 'cancellations'
                    ? 'bg-white text-red-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cancels
              </button>
              <button
                type="button"
                onClick={() => setTrendTab('exchanges')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  trendTab === 'exchanges'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Exchanges
              </button>
            </div>
          </div>

          {activeTrendSeries.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              No monthly data available for the selected module and filters.
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex h-52 items-end gap-2 border-b border-slate-200 pt-6 pb-2 px-1">
                {activeTrendSeries.map((m) => {
                  const pct = Math.max(4, Math.round((m.value / maxTrendValue) * 100));
                  return (
                    <div
                      key={m.yearMonth}
                      className="group relative flex flex-1 flex-col items-center justify-end h-full"
                    >
                      <span className="mb-1 text-[10px] font-mono-tabular font-semibold text-slate-600">
                        {m.value}
                        {m.suffix}
                      </span>
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-full max-w-[36px] rounded-t-md transition-colors ${m.barClass}`}
                        title={m.title}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-2 px-1">
                {activeTrendSeries.map((m) => (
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

        {/* Chart 2: Cross-Module Department Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Department Activity Across All Modules
              </h2>
              <p className="text-xs text-slate-500">
                Late Arrivals, Mutual Exchanges &amp; Effective Cancellations
              </p>
            </div>
            <TrendingUp className="h-4 w-4 text-slate-400" />
          </div>

          {crossModuleDepartments.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              No department activity recorded in the selected scope.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-60 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-2.5">Department</th>
                    <th className="py-2 px-2.5 text-right">Late Mins</th>
                    <th className="py-2 px-2.5 text-right">Exchanges</th>
                    <th className="py-2 px-2.5 text-right">Eff. Cancels</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {crossModuleDepartments.map((d) => (
                    <tr key={d.departmentId} className="hover:bg-slate-50/70">
                      <td className="py-2 px-2.5 font-medium text-slate-800 truncate max-w-[190px]">
                        {d.departmentName}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono-tabular text-[#0F2D52]">
                        {d.lateMinutes > 0 ? `${d.lateMinutes}m (${d.lateCount})` : '—'}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono-tabular text-emerald-700 font-semibold">
                        {d.exchangesCount > 0 ? d.exchangesCount : '—'}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono-tabular text-red-700 font-bold">
                        {d.effectiveCancels > 0 ? d.effectiveCancels : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Recent Mutual Lecture Exchanges & Lecture Cancellations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Mutual Lecture Exchanges */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Recent Mutual Lecture Exchanges
              </h2>
              <p className="text-xs text-slate-500">
                Latest lecturer substitution &amp; module swaps
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('lecture_exchanges')}
              className="text-xs font-semibold text-[#0F2D52] hover:underline"
            >
              View All
            </button>
          </div>

          {exchangeStats.recent.length === 0 ? (
            <div className="flex h-44 items-center justify-center text-xs text-slate-400">
              No mutual lecture exchanges recorded for current filters.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {exchangeStats.recent.map((ex) => (
                <div key={ex.id} className="py-2.5 text-xs flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {ex.program} · {ex.conductedModule}
                    </p>
                    <p className="text-[11px] text-slate-600 truncate mt-0.5">
                      Acting: <span className="font-medium text-emerald-800">{ex.actingLecturerName}</span>{' '}
                      (instead of {ex.originalLecturerName})
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {ex.departmentName}
                      {ex.remark ? ` · ${ex.remark}` : ''}
                    </p>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-slate-500 shrink-0">
                    {formatDateDisplay(ex.date)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Lecture Cancellations & Reschedule Status */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Recent Lecture Cancellations &amp; Reschedules
              </h2>
              <p className="text-xs text-slate-500">
                Direct: {cancellationStats.directCancelled} · Not Cond: {cancellationStats.rescheduledNotConducted} · Next-Mo Spillover: {cancellationStats.nextMonthSpillover} · Same-Mo Conducted: {cancellationStats.conductedSameMonth}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('lecture_cancellations')}
              className="text-xs font-semibold text-[#0F2D52] hover:underline shrink-0"
            >
              View All
            </button>
          </div>

          {cancellationStats.recent.length === 0 ? (
            <div className="flex h-44 items-center justify-center text-xs text-slate-400">
              No lecture cancellations recorded for current filters.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {cancellationStats.recent.map((c) => {
                const cls = classifyCancellationRecord(c);
                return (
                  <div key={c.id} className="py-2.5 text-xs flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-slate-900 truncate">
                          {c.batchNumber} · {c.moduleName}
                        </p>
                        <span
                          className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            cls.countsAsCancelled
                              ? 'bg-red-50 text-red-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {cls.countsAsCancelled ? 'Counted Cancel' : 'Conducted'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 truncate mt-0.5">
                        {c.lecturerName} · {c.departmentName}
                      </p>
                    </div>
                    <span className="font-mono-tabular text-[11px] text-slate-500 shrink-0">
                      {formatDateDisplay(c.date)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Top Frequently Late Lecturers & Late-Arrival Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Top Frequently Late Lecturers
              </h2>
              <p className="text-xs text-slate-500">Ranked by total late minutes and frequency</p>
            </div>
            <Calendar className="h-4 w-4 text-slate-400" />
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

      {/* Quick-Add Modals */}
      {lateFormOpen && (
        <LateArrivalFormModal
          open={lateFormOpen}
          editingRecord={null}
          lecturers={lecturers}
          departments={departments}
          existingRecords={records}
          onClose={() => setLateFormOpen(false)}
        />
      )}

      {exchangeFormOpen && (
        <LectureExchangeFormModal
          open={exchangeFormOpen}
          editingRecord={null}
          lecturers={lecturers}
          departments={departments}
          onClose={() => setExchangeFormOpen(false)}
        />
      )}

      {cancellationFormOpen && (
        <LectureCancellationFormModal
          open={cancellationFormOpen}
          editingRecord={null}
          lecturers={lecturers}
          departments={departments}
          batches={batches}
          courseModules={courseModules}
          extraBatchNames={extraBatchNames}
          extraModuleNames={extraModuleNames}
          onClose={() => setCancellationFormOpen(false)}
        />
      )}
    </div>
  );
};

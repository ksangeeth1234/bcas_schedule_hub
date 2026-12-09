import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Minus,
} from 'lucide-react';
import type {
  Department,
  LateArrivalRecord,
  LectureCancellationRecord,
  LectureExchangeRecord,
} from '../../core/types';
import { useToast } from '../../components/shared/ToastContext';
import {
  buildCancellationAnnualCumulativeReport,
  buildCancellationComparisonReport,
  buildCancellationMonthlyReport,
  classifyCancellationRecord,
} from '../lecture-cancellations/cancellationAnalytics';
import {
  exportCancellationAnnualCumulativeExcel,
  exportCancellationAnnualCumulativePdf,
  exportCancellationComparisonExcel,
  exportCancellationComparisonPdf,
  exportCancellationMonthlyExcel,
  exportCancellationMonthlyPdf,
} from '../lecture-cancellations/cancellationExportService';
import {
  exportLectureExchangesExcel,
  exportLectureExchangesPdf,
} from '../lecture-exchanges/exchangeExportService';
import {
  buildAnnualReport,
  buildCumulativeReport,
  buildMonthComparisonReport,
  buildMonthlyReport,
} from './analyticsEngine';
import {
  exportAnnualExcel,
  exportAnnualPdf,
  exportComparisonExcel,
  exportComparisonPdf,
  exportCumulativeExcel,
  exportCumulativePdf,
  exportMonthlyExcel,
  exportMonthlyPdf,
} from './exportService';
import {
  formatDateDisplay,
  formatTime12h,
  getColomboCurrentYearMonth,
  MONTH_NAMES_SHORT,
} from './timeUtils';

interface ReportsPageProps {
  records: LateArrivalRecord[];
  exchangeRecords: LectureExchangeRecord[];
  cancellationRecords: LectureCancellationRecord[];
  departments: Department[];
  canViewLateReports: boolean;
  isAdmin: boolean;
}

type ReportTab =
  | 'monthly'
  | 'comparison'
  | 'annual'
  | 'cumulative'
  | 'exchanges'
  | 'cancel_monthly'
  | 'cancel_comparison'
  | 'cancel_annual_cumulative';

export const ReportsPage: React.FC<ReportsPageProps> = ({
  records,
  exchangeRecords,
  cancellationRecords,
  departments,
  canViewLateReports,
  isAdmin,
}) => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<ReportTab>(
    canViewLateReports ? 'monthly' : 'exchanges'
  );

  const defaultYm = getColomboCurrentYearMonth();
  const [selectedYearMonth, setSelectedYearMonth] = useState(defaultYm);
  const [selectedYear, setSelectedYear] = useState(Number(defaultYm.slice(0, 4)));
  const [exporting, setExporting] = useState(false);

  const availableYears = useMemo(() => {
    const set = new Set<number>([Number(defaultYm.slice(0, 4))]);
    for (const r of records) set.add(r.year);
    for (const r of cancellationRecords) set.add(r.year);
    return Array.from(set).sort((a, b) => b - a);
  }, [records, cancellationRecords, defaultYm]);

  const effectiveYearMonth = selectedYearMonth || defaultYm;

  const monthlyData = useMemo(
    () => buildMonthlyReport(records, effectiveYearMonth),
    [records, effectiveYearMonth]
  );

  const comparisonData = useMemo(
    () => buildMonthComparisonReport(records, effectiveYearMonth),
    [records, effectiveYearMonth]
  );

  const annualData = useMemo(
    () => buildAnnualReport(records, selectedYear),
    [records, selectedYear]
  );

  const cumulativeData = useMemo(() => buildCumulativeReport(records), [records]);

  const filteredExchanges = useMemo(() => {
    if (!selectedYearMonth) return exchangeRecords;
    return exchangeRecords.filter((r) => r.yearMonth === selectedYearMonth);
  }, [exchangeRecords, selectedYearMonth]);

  const cancelMonthlyData = useMemo(
    () => buildCancellationMonthlyReport(cancellationRecords, effectiveYearMonth),
    [cancellationRecords, effectiveYearMonth]
  );

  const cancelComparisonData = useMemo(
    () => buildCancellationComparisonReport(cancellationRecords, effectiveYearMonth),
    [cancellationRecords, effectiveYearMonth]
  );

  const cancelAnnualCumulativeData = useMemo(
    () => buildCancellationAnnualCumulativeReport(cancellationRecords, selectedYear, departments),
    [cancellationRecords, selectedYear, departments]
  );

  const handleExport = async (format: 'xlsx' | 'pdf') => {
    setExporting(true);
    try {
      if (activeTab === 'monthly') {
        if (format === 'xlsx') await exportMonthlyExcel(monthlyData);
        else exportMonthlyPdf(monthlyData);
      } else if (activeTab === 'comparison') {
        if (format === 'xlsx') await exportComparisonExcel(comparisonData);
        else exportComparisonPdf(comparisonData);
      } else if (activeTab === 'annual') {
        if (format === 'xlsx') await exportAnnualExcel(annualData);
        else exportAnnualPdf(annualData);
      } else if (activeTab === 'exchanges') {
        const label = selectedYearMonth || 'All Recorded Exchanges';
        if (format === 'xlsx') await exportLectureExchangesExcel(filteredExchanges, label);
        else exportLectureExchangesPdf(filteredExchanges, label);
      } else if (activeTab === 'cancel_monthly') {
        if (!isAdmin) throw new Error('Administrator permission is required for cancellation reports.');
        if (format === 'xlsx') await exportCancellationMonthlyExcel(cancelMonthlyData);
        else exportCancellationMonthlyPdf(cancelMonthlyData);
      } else if (activeTab === 'cancel_comparison') {
        if (!isAdmin) throw new Error('Administrator permission is required for cancellation reports.');
        if (format === 'xlsx') await exportCancellationComparisonExcel(cancelComparisonData);
        else exportCancellationComparisonPdf(cancelComparisonData);
      } else if (activeTab === 'cancel_annual_cumulative') {
        if (!isAdmin) throw new Error('Administrator permission is required for cancellation reports.');
        if (format === 'xlsx') {
          await exportCancellationAnnualCumulativeExcel(cancelAnnualCumulativeData);
        } else {
          exportCancellationAnnualCumulativePdf(cancelAnnualCumulativeData);
        }
      } else {
        if (format === 'xlsx') await exportCumulativeExcel(cumulativeData, records);
        else exportCumulativePdf(cumulativeData);
      }
      showToast(
        'success',
        `${format.toUpperCase()} Report Generated`,
        'Your BCAS report file download has started.'
      );
    } catch (err) {
      showToast(
        'error',
        'Export failed',
        err instanceof Error ? err.message : 'Unable to generate report.'
      );
    } finally {
      setExporting(false);
    }
  };

  const maxAnnualMonthMinutes = Math.max(
    1,
    ...annualData.monthlyTotals.map((m) => m.minutes)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Analytics & Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live reports generated directly from Firestore records · Asia/Colombo timezone
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport('xlsx')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F2D52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163d6e] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-300" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport('pdf')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <FileText className="h-4 w-4 text-red-600" />
            Export PDF (.pdf)
          </button>
        </div>
      </div>

      {/* Report Tabs + Period Selector */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {[
            ...(canViewLateReports
              ? [
                  { id: 'monthly', label: 'Late: Monthly' },
                  { id: 'comparison', label: 'Late: Comparison' },
                  { id: 'annual', label: 'Late: Annual' },
                  { id: 'cumulative', label: 'Late: Cumulative' },
                ]
              : []),
            { id: 'exchanges', label: 'Mutual Lecture Exchanges' },
            ...(isAdmin
              ? [
                  { id: 'cancel_monthly', label: 'Cancellation: Monthly' },
                  { id: 'cancel_comparison', label: 'Cancellation: Comparison' },
                  { id: 'cancel_annual_cumulative', label: 'Cancellation: Annual & Cumulative' },
                ]
              : []),
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as ReportTab)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white text-[#0F2D52] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {(activeTab === 'monthly' ||
          activeTab === 'comparison' ||
          activeTab === 'exchanges' ||
          activeTab === 'cancel_monthly' ||
          activeTab === 'cancel_comparison') && (
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600 whitespace-nowrap">
              Reporting Month:
            </label>
            <input
              type="month"
              value={activeTab === 'exchanges' ? selectedYearMonth : effectiveYearMonth}
              onChange={(e) => setSelectedYearMonth(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-tabular text-slate-900"
            />
            {activeTab === 'exchanges' && selectedYearMonth && (
              <button
                type="button"
                onClick={() => setSelectedYearMonth('')}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
              >
                All Months
              </button>
            )}
          </div>
        )}

        {(activeTab === 'annual' || activeTab === 'cancel_annual_cumulative') && (
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600 whitespace-nowrap">
              Reporting Year:
            </label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-tabular text-slate-900"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: MONTHLY REPORT */}
      {activeTab === 'monthly' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Reporting Month</p>
              <p className="mt-1 font-display text-lg font-bold text-slate-900">
                {monthlyData.monthLabel}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total Late-Arrival Records</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-900">
                {monthlyData.totalRecords}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total & Average Late Minutes</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-[#0F2D52]">
                {monthlyData.totalLateMinutes}m{' '}
                <span className="text-xs font-normal text-slate-500">
                  (avg {monthlyData.averageLateMinutes}m)
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total Affected Lecturers</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-900">
                {monthlyData.totalAffectedLecturers}
              </p>
            </div>
          </div>

          {/* B. Department-wise Summary */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Department-wise Summary · {monthlyData.monthLabel}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4 text-right">Records</th>
                    <th className="py-2.5 px-4 text-right">Total Late (min)</th>
                    <th className="py-2.5 px-4 text-right">Average (min)</th>
                    <th className="py-2.5 px-4 text-right">Affected Lecturers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthlyData.departments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No records found for {monthlyData.monthLabel}.
                      </td>
                    </tr>
                  ) : (
                    monthlyData.departments.map((d) => (
                      <tr key={d.departmentId}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {d.departmentName}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {d.recordCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold">
                          {d.totalLateMinutes}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {d.averageLateMinutes}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {d.affectedLecturersCount}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* C. Frequently Late Lecturers */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Frequently Late Lecturers · {monthlyData.monthLabel}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Rank</th>
                    <th className="py-2.5 px-4">Lecturer</th>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4 text-right">Late Count</th>
                    <th className="py-2.5 px-4 text-right">Total Late (min)</th>
                    <th className="py-2.5 px-4 text-right">Avg (min)</th>
                    <th className="py-2.5 px-4 text-right">Affected Batches</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthlyData.frequentlyLateLecturers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No lecturer records found for {monthlyData.monthLabel}.
                      </td>
                    </tr>
                  ) : (
                    monthlyData.frequentlyLateLecturers.map((l, idx) => (
                      <tr key={l.lecturerId}>
                        <td className="py-2.5 px-4 font-mono-tabular font-bold text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {l.lecturerName}{' '}
                          <span className="font-mono-tabular font-normal text-slate-500">
                            ({l.lecturerCode})
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{l.departmentName}</td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {l.recordCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold">
                          {l.totalLateMinutes}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {l.averageLateMinutes}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {l.affectedBatchesCount}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* D. Detailed Records */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Detailed Records · {monthlyData.monthLabel}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Lecturer</th>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4">Batch</th>
                    <th className="py-2.5 px-4">Scheduled</th>
                    <th className="py-2.5 px-4">Actual</th>
                    <th className="py-2.5 px-4 text-right">Late (min)</th>
                    <th className="py-2.5 px-4">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthlyData.detailedRecords.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No detailed records for {monthlyData.monthLabel}.
                      </td>
                    </tr>
                  ) : (
                    monthlyData.detailedRecords.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 px-4 font-mono-tabular whitespace-nowrap">
                          {formatDateDisplay(r.date)}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {r.lecturerName}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{r.departmentName}</td>
                        <td className="py-2.5 px-4 font-mono-tabular">{r.batchNumber}</td>
                        <td className="py-2.5 px-4 font-mono-tabular whitespace-nowrap">
                          {formatTime12h(r.scheduledStartTime)} – {formatTime12h(r.scheduledEndTime)}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular whitespace-nowrap">
                          {formatTime12h(r.actualStartTime)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold">
                          {r.lateMinutes}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{r.reason}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CURRENT MONTH VS PREVIOUS MONTH COMPARISON */}
      {activeTab === 'comparison' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Comparison Period</p>
              <p className="mt-1 font-display text-base font-bold text-slate-900">
                {comparisonData.previousLabel} vs {comparisonData.currentLabel}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{comparisonData.previousLabel} Total</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-700">
                {comparisonData.previousTotalMinutes}m{' '}
                <span className="text-xs font-normal">
                  ({comparisonData.previousTotalRecords} recs)
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{comparisonData.currentLabel} Total</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-[#0F2D52]">
                {comparisonData.currentTotalMinutes}m{' '}
                <span className="text-xs font-normal">
                  ({comparisonData.currentTotalRecords} recs)
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Net Change & Status</p>
              <div className="mt-1 flex items-center gap-2">
                {comparisonData.overallStatus === 'Improved' ? (
                  <ArrowDownRight className="h-5 w-5 text-emerald-600" />
                ) : comparisonData.overallStatus === 'Deteriorated' ? (
                  <ArrowUpRight className="h-5 w-5 text-red-600" />
                ) : (
                  <Minus className="h-5 w-5 text-slate-400" />
                )}
                <span
                  className={`font-display text-xl font-bold font-mono-tabular ${
                    comparisonData.overallStatus === 'Improved'
                      ? 'text-emerald-700'
                      : comparisonData.overallStatus === 'Deteriorated'
                      ? 'text-red-700'
                      : 'text-slate-700'
                  }`}
                >
                  {comparisonData.differenceMinutes > 0 ? '+' : ''}
                  {comparisonData.differenceMinutes}m · {comparisonData.overallStatus}
                </span>
              </div>
            </div>
          </div>

          {/* 1. Departments First */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Department Comparison ({comparisonData.previousLabel} vs{' '}
                {comparisonData.currentLabel})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4 text-right">Prev Count</th>
                    <th className="py-2.5 px-4 text-right">Prev Min</th>
                    <th className="py-2.5 px-4 text-right">Curr Count</th>
                    <th className="py-2.5 px-4 text-right">Curr Min</th>
                    <th className="py-2.5 px-4 text-right">Diff (min)</th>
                    <th className="py-2.5 px-4 text-right">% Change</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comparisonData.departments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No data in either month for comparison.
                      </td>
                    </tr>
                  ) : (
                    comparisonData.departments.map((d) => (
                      <tr key={d.departmentId}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {d.departmentName}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {d.previousCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {d.previousMinutes}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {d.currentCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold">
                          {d.currentMinutes}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {d.differenceMinutes > 0 ? '+' : ''}
                          {d.differenceMinutes}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {d.percentageChange === null ? 'New' : `${d.percentageChange}%`}
                        </td>
                        <td className="py-2.5 px-4 font-semibold">
                          <span
                            className={
                              d.status === 'Improved'
                                ? 'text-emerald-700'
                                : d.status === 'Deteriorated'
                                ? 'text-red-700'
                                : 'text-slate-500'
                            }
                          >
                            {d.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 2. Frequently Late Lecturers Below */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Lecturer-Level Comparison
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Lecturer</th>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4 text-right">Prev Min</th>
                    <th className="py-2.5 px-4 text-right">Curr Min</th>
                    <th className="py-2.5 px-4 text-right">Difference</th>
                    <th className="py-2.5 px-4 text-right">% Change</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comparisonData.lecturers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No lecturer comparison records available.
                      </td>
                    </tr>
                  ) : (
                    comparisonData.lecturers.map((l) => (
                      <tr key={l.lecturerId}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {l.lecturerName}{' '}
                          <span className="font-mono-tabular font-normal text-slate-500">
                            ({l.lecturerCode})
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{l.departmentName}</td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {l.previousMinutes}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold">
                          {l.currentMinutes}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {l.differenceMinutes > 0 ? '+' : ''}
                          {l.differenceMinutes}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {l.percentageChange === null ? 'New' : `${l.percentageChange}%`}
                        </td>
                        <td className="py-2.5 px-4 font-semibold">
                          <span
                            className={
                              l.status === 'Improved'
                                ? 'text-emerald-700'
                                : l.status === 'Deteriorated'
                                ? 'text-red-700'
                                : 'text-slate-500'
                            }
                          >
                            {l.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ANNUAL REPORT */}
      {activeTab === 'annual' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Annual Totals ({annualData.year})</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-[#0F2D52]">
                {annualData.totalLateMinutes.toLocaleString()}m{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({annualData.totalRecords} incidents · {annualData.totalAffectedLecturers} lecturers)
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Monthly Average & Peak Month</p>
              <p className="mt-1 font-display text-lg font-bold text-slate-900">
                {annualData.monthlyAverageLateMinutes}m/mo · Peak:{' '}
                {annualData.highestLateMonthLabel} ({annualData.highestLateMonthMinutes}m)
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Highest Annual Late Department</p>
              <p className="mt-1 font-display text-lg font-bold text-slate-900 truncate">
                {annualData.highestLateDepartmentName} (
                {annualData.highestLateDepartmentMinutes}m)
              </p>
            </div>
          </div>

          {/* D. Monthly Trend Chart (Jan-Dec) */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="h-4 w-4 text-[#0F2D52]" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                January – December Trend ({annualData.year})
              </h2>
            </div>
            <div className="flex h-44 items-end gap-2 border-b border-slate-200 pt-5 pb-2">
              {annualData.monthlyTotals.map((m) => {
                const h = m.minutes > 0 ? Math.max(5, Math.round((m.minutes / maxAnnualMonthMinutes) * 100)) : 2;
                return (
                  <div
                    key={m.monthLabel}
                    className="flex flex-1 flex-col items-center justify-end h-full"
                  >
                    <span className="mb-1 text-[10px] font-mono-tabular text-slate-600">
                      {m.minutes > 0 ? `${m.minutes}` : ''}
                    </span>
                    <div
                      style={{ height: `${h}%` }}
                      className={`w-full max-w-[32px] rounded-t ${
                        m.minutes > 0 ? 'bg-[#0F2D52]' : 'bg-slate-100'
                      }`}
                      title={`${m.monthLabel} ${annualData.year}: ${m.minutes}m (${m.count} incidents)`}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex gap-2 pt-1.5">
              {annualData.monthlyTotals.map((m) => (
                <div
                  key={m.monthLabel}
                  className="flex-1 text-center text-[11px] font-medium text-slate-500"
                >
                  {m.monthLabel}
                </div>
              ))}
            </div>
          </div>

          {/* B. Department Jan-Dec */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Department-wise Annual Analysis ({annualData.year})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Department</th>
                    {MONTH_NAMES_SHORT.map((m) => (
                      <th key={m} className="py-2.5 px-2 text-right">
                        {m}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 px-3 text-right">Count</th>
                    <th className="py-2.5 px-3 text-right">Avg/Mo</th>
                    <th className="py-2.5 px-3">Trend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {annualData.departments.length === 0 ? (
                    <tr>
                      <td colSpan={18} className="py-8 text-center text-slate-400">
                        No annual department records for {annualData.year}.
                      </td>
                    </tr>
                  ) : (
                    annualData.departments.map((d) => (
                      <tr key={d.departmentId}>
                        <td className="py-2.5 px-3 font-mono-tabular font-bold text-slate-400">
                          {d.rank}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                          {d.departmentName}
                        </td>
                        {d.monthlyMinutes.map((val, idx) => (
                          <td
                            key={idx}
                            className="py-2.5 px-2 text-right font-mono-tabular text-slate-600"
                          >
                            {val || '—'}
                          </td>
                        ))}
                        <td className="py-2.5 px-3 text-right font-mono-tabular font-bold text-slate-900">
                          {d.annualTotalMinutes}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular">
                          {d.annualCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular">
                          {d.monthlyAverage}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">
                          <span
                            className={
                              d.trend === 'Improving'
                                ? 'text-emerald-700'
                                : d.trend === 'Increasing'
                                ? 'text-red-700'
                                : 'text-slate-500'
                            }
                          >
                            {d.trend}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* C. Lecturer Jan-Dec */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Lecturer-wise Annual Analysis ({annualData.year})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Lecturer</th>
                    <th className="py-2.5 px-3">Department</th>
                    {MONTH_NAMES_SHORT.map((m) => (
                      <th key={m} className="py-2.5 px-2 text-right">
                        {m}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 px-3 text-right">Cnt</th>
                    <th className="py-2.5 px-3 text-right">Months</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {annualData.lecturers.length === 0 ? (
                    <tr>
                      <td colSpan={18} className="py-8 text-center text-slate-400">
                        No annual lecturer records for {annualData.year}.
                      </td>
                    </tr>
                  ) : (
                    annualData.lecturers.map((l) => (
                      <tr key={l.lecturerId}>
                        <td className="py-2.5 px-3 font-mono-tabular font-bold text-slate-400">
                          {l.rank}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                          {l.lecturerName}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {l.departmentName}
                        </td>
                        {l.monthlyMinutes.map((val, idx) => (
                          <td
                            key={idx}
                            className="py-2.5 px-2 text-right font-mono-tabular text-slate-600"
                          >
                            {val || '—'}
                          </td>
                        ))}
                        <td className="py-2.5 px-3 text-right font-mono-tabular font-bold text-slate-900">
                          {l.annualTotalMinutes}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular">
                          {l.annualCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular">
                          {l.activeMonthsCount}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CUMULATIVE ANALYTICS */}
      {activeTab === 'cumulative' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Cumulative Late Minutes (All Time)</p>
              <p className="mt-1 font-display text-3xl font-bold font-mono-tabular text-[#0F2D52]">
                {cumulativeData.totalLateMinutes.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Total Late-Arrival Incidents (All Time)</p>
              <p className="mt-1 font-display text-3xl font-bold font-mono-tabular text-slate-900">
                {cumulativeData.totalIncidents.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">Distinct Lecturers Across All History</p>
              <p className="mt-1 font-display text-3xl font-bold font-mono-tabular text-slate-900">
                {cumulativeData.totalAffectedLecturers}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Department Cumulative */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-200 px-5 py-3.5">
                <h2 className="font-display text-sm font-bold text-slate-900">
                  Department-wise Cumulative Totals
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Department</th>
                      <th className="py-2.5 px-4 text-right">Incidents</th>
                      <th className="py-2.5 px-4 text-right">Cumulative Min</th>
                      <th className="py-2.5 px-4 text-right">Avg Min</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cumulativeData.departments.map((d) => (
                      <tr key={d.departmentId}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {d.departmentName}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {d.recordCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-bold">
                          {d.totalLateMinutes}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {d.averageLateMinutes}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Historical Yearly & Monthly Trends */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-200 px-5 py-3.5">
                <h2 className="font-display text-sm font-bold text-slate-900">
                  Historical Monthly & Yearly Totals
                </h2>
              </div>
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Period</th>
                      <th className="py-2.5 px-4 text-right">Incidents</th>
                      <th className="py-2.5 px-4 text-right">Total Late Min</th>
                      <th className="py-2.5 px-4 text-right">Avg Min</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cumulativeData.monthlyHistory.map((m) => (
                      <tr key={m.yearMonth}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{m.label}</td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {m.recordCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-bold">
                          {m.totalLateMinutes}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {m.averageLateMinutes}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Overall Cumulative Lecturer Ranking */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Overall Cumulative Lecturer Ranking
              </h2>
              <button
                type="button"
                onClick={() => void handleExport('xlsx')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2D52] hover:underline"
              >
                <Download className="h-3.5 w-3.5" />
                Download Workbook
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Rank</th>
                    <th className="py-2.5 px-4">Lecturer</th>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4 text-right">Cumulative Incidents</th>
                    <th className="py-2.5 px-4 text-right">Cumulative Late (min)</th>
                    <th className="py-2.5 px-4 text-right">Avg Late (min)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cumulativeData.lecturers.map((l) => (
                    <tr key={l.lecturerId}>
                      <td className="py-2.5 px-4 font-mono-tabular font-bold text-slate-400">
                        {l.rank}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900">
                        {l.lecturerName}{' '}
                        <span className="font-mono-tabular font-normal text-slate-500">
                          ({l.lecturerCode})
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">{l.departmentName}</td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular">
                        {l.recordCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular font-bold text-[#0F2D52]">
                        {l.totalLateMinutes}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular">
                        {l.averageLateMinutes}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: MUTUAL LECTURE EXCHANGES REPORT */}
      {activeTab === 'exchanges' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Reporting Scope</p>
              <p className="mt-1 font-display text-lg font-bold text-slate-900">
                {selectedYearMonth || 'All Months'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total Mutual Exchanges</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-[#0F2D52]">
                {filteredExchanges.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Departments Represented</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-900">
                {new Set(filteredExchanges.map((x) => x.departmentId)).size}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Mutual Lecture Exchange Register ({filteredExchanges.length})
              </h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleExport('xlsx')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2D52] hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  Excel (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport('pdf')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  PDF (.pdf)
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Program</th>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4">Original Module</th>
                    <th className="py-2.5 px-4">Original Lecturer</th>
                    <th className="py-2.5 px-4">Conducted Module</th>
                    <th className="py-2.5 px-4">Acting Lecturer (Instead of Assigned)</th>
                    <th className="py-2.5 px-4">Remark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredExchanges.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No mutual lecture exchange records found for this scope.
                      </td>
                    </tr>
                  ) : (
                    filteredExchanges.map((ex) => (
                      <tr key={ex.id}>
                        <td className="py-2.5 px-4 font-mono-tabular whitespace-nowrap">
                          {formatDateDisplay(ex.date)}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{ex.program}</td>
                        <td className="py-2.5 px-4 text-slate-700">{ex.departmentName}</td>
                        <td className="py-2.5 px-4 text-slate-800">{ex.originalModule}</td>
                        <td className="py-2.5 px-4 text-slate-900">
                          {ex.originalLecturerName}{' '}
                          <span className="font-mono-tabular text-slate-500">
                            ({ex.originalLecturerCode})
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-800">{ex.conductedModule}</td>
                        <td className="py-2.5 px-4 font-semibold text-[#0F2D52]">
                          {ex.actingLecturerName}{' '}
                          <span className="font-mono-tabular font-normal text-slate-500">
                            ({ex.actingLecturerCode})
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{ex.remark || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {/* TAB 6: ADMIN ONLY - CANCELLATION MONTHLY REPORT */}
      {isAdmin && activeTab === 'cancel_monthly' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Reporting Month</p>
              <p className="mt-1 font-display text-lg font-bold text-slate-900">
                {cancelMonthlyData.monthLabel}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Effective Cancel Count</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-red-700">
                {cancelMonthlyData.effectiveCancelled}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Includes {cancelMonthlyData.nextMonthSpillover} next-month reschedule(s)
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Conducted Same Month</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-emerald-700">
                {cancelMonthlyData.conductedSameMonth}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Excluded from cancel count</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total Logged Events</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-[#0F2D52]">
                {cancelMonthlyData.totalLogged}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Department Cancellation Breakdown ({cancelMonthlyData.monthLabel})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4 text-right">Total Logged</th>
                    <th className="py-2.5 px-4 text-right">Effective Cancelled</th>
                    <th className="py-2.5 px-4 text-right">Direct Cancelled</th>
                    <th className="py-2.5 px-4 text-right">Not Conducted</th>
                    <th className="py-2.5 px-4 text-right">Next-Month Spillover</th>
                    <th className="py-2.5 px-4 text-right">Conducted Same Month</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cancelMonthlyData.departments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No cancellation records found for {cancelMonthlyData.monthLabel}.
                      </td>
                    </tr>
                  ) : (
                    cancelMonthlyData.departments.map((d) => (
                      <tr key={d.departmentId}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{d.departmentName}</td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">{d.totalLogged}</td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-bold text-red-700">
                          {d.effectiveCancelled}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">{d.directCancelled}</td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {d.rescheduledNotConducted}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular text-red-700">
                          {d.nextMonthSpillover}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular text-emerald-700">
                          {d.conductedSameMonth}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Detailed Cancellation Register ({cancelMonthlyData.records.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Batch</th>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4">Module</th>
                    <th className="py-2.5 px-4">Lecturer</th>
                    <th className="py-2.5 px-4">Status / Outcome</th>
                    <th className="py-2.5 px-4">Remark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cancelMonthlyData.records.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No records logged in this month.
                      </td>
                    </tr>
                  ) : (
                    cancelMonthlyData.records.map((r) => {
                      const cls = classifyCancellationRecord(r);
                      return (
                        <tr key={r.id}>
                          <td className="py-2.5 px-4 font-mono-tabular whitespace-nowrap">
                            {formatDateDisplay(r.date)}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-slate-900">{r.batchNumber}</td>
                          <td className="py-2.5 px-4 text-slate-700">{r.departmentName}</td>
                          <td className="py-2.5 px-4 text-slate-800">{r.moduleName}</td>
                          <td className="py-2.5 px-4 text-slate-900">
                            {r.lecturerName}{' '}
                            <span className="font-mono-tabular text-slate-500">({r.lecturerCode})</span>
                          </td>
                          <td className="py-2.5 px-4">
                            <span
                              className={`inline-flex rounded px-2 py-0.5 text-[11px] font-semibold ${
                                cls.countsAsCancelled
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {cls.effectiveStatusLabel}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-slate-600">{r.remark || '—'}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: ADMIN ONLY - CANCELLATION MONTH COMPARISON */}
      {isAdmin && activeTab === 'cancel_comparison' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Previous Month ({cancelComparisonData.previousLabel})
              </p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-800">
                {cancelComparisonData.previousEffectiveCancelled} cancels
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {cancelComparisonData.previousTotalLogged} logged ·{' '}
                {cancelComparisonData.previousConductedSameMonth} conducted same month
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Selected Month ({cancelComparisonData.currentLabel})
              </p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-[#0F2D52]">
                {cancelComparisonData.currentEffectiveCancelled} cancels
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {cancelComparisonData.currentTotalLogged} logged ·{' '}
                {cancelComparisonData.currentConductedSameMonth} conducted same month
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Month-over-Month Change</p>
              <div className="mt-1 flex items-center gap-2">
                <p
                  className={`font-display text-2xl font-bold font-mono-tabular ${
                    cancelComparisonData.effectiveDelta < 0
                      ? 'text-emerald-600'
                      : cancelComparisonData.effectiveDelta > 0
                      ? 'text-red-600'
                      : 'text-slate-600'
                  }`}
                >
                  {cancelComparisonData.effectiveDelta > 0 ? '+' : ''}
                  {cancelComparisonData.effectiveDelta} cancels
                </p>
                {cancelComparisonData.effectivePctChange !== null && (
                  <span className="text-xs font-semibold text-slate-600">
                    ({cancelComparisonData.effectivePctChange > 0 ? '+' : ''}
                    {cancelComparisonData.effectivePctChange}%)
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {cancelComparisonData.effectiveDelta < 0
                  ? 'Improved: fewer effective cancellations'
                  : cancelComparisonData.effectiveDelta > 0
                  ? 'Increased cancellation volume vs last month'
                  : 'No change compared to previous month'}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Department Cancellation Comparison: {cancelComparisonData.previousLabel} vs{' '}
                {cancelComparisonData.currentLabel}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4 text-right">{cancelComparisonData.previousLabel}</th>
                    <th className="py-2.5 px-4 text-right">{cancelComparisonData.currentLabel}</th>
                    <th className="py-2.5 px-4 text-right">Variance</th>
                    <th className="py-2.5 px-4 text-right">% Change</th>
                    <th className="py-2.5 px-4">Trend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cancelComparisonData.departmentComparison.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No comparison data available for these months.
                      </td>
                    </tr>
                  ) : (
                    cancelComparisonData.departmentComparison.map((d) => (
                      <tr key={d.departmentId}>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{d.departmentName}</td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {d.previousCancelled}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-bold">
                          {d.currentCancelled}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono-tabular font-semibold ${
                            d.delta < 0
                              ? 'text-emerald-600'
                              : d.delta > 0
                              ? 'text-red-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {d.delta > 0 ? `+${d.delta}` : d.delta}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          {d.pctChange !== null ? `${d.pctChange}%` : '—'}
                        </td>
                        <td className="py-2.5 px-4 font-semibold">
                          <span
                            className={
                              d.trend === 'Improved'
                                ? 'text-emerald-700'
                                : d.trend === 'Increased'
                                ? 'text-red-700'
                                : 'text-slate-500'
                            }
                          >
                            {d.trend}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: ADMIN ONLY - CANCELLATION ANNUAL & CUMULATIVE REPORT */}
      {isAdmin && activeTab === 'cancel_annual_cumulative' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{cancelAnnualCumulativeData.year} Effective Cancels</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-red-700">
                {cancelAnnualCumulativeData.yearEffectiveCancelled}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {cancelAnnualCumulativeData.yearTotalLogged} logged in {cancelAnnualCumulativeData.year}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{cancelAnnualCumulativeData.year} Same-Month Conducted</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-emerald-700">
                {cancelAnnualCumulativeData.yearConductedSameMonth}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Next-month spillovers: {cancelAnnualCumulativeData.yearNextMonthSpillover}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">All-Time Cumulative Cancels</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-[#0F2D52]">
                {cancelAnnualCumulativeData.cumulativeEffectiveCancelled}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Out of {cancelAnnualCumulativeData.cumulativeTotalLogged} total entries
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Cumulative Lecturers Affected</p>
              <p className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-900">
                {cancelAnnualCumulativeData.cumulativeAffectedLecturers}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">With effective cancellations</p>
            </div>
          </div>

          {/* Department-wise Annual Matrix (Jan–Dec Columns) */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Department-wise Annual Cancellation Matrix ({cancelAnnualCumulativeData.year})
              </h2>
              <span className="text-[11px] text-slate-500">
                Monthly cells show effective cancel counts (includes unconducted &amp; next-month reschedules)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Department</th>
                    {MONTH_NAMES_SHORT.map((m) => (
                      <th key={m} className="py-2.5 px-2 text-right">
                        {m}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 text-right">Total Cancels</th>
                    <th className="py-2.5 px-3 text-right">Logged</th>
                    <th className="py-2.5 px-3 text-right">Cond. Same Mo</th>
                    <th className="py-2.5 px-3">Trend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cancelAnnualCumulativeData.yearDepartmentMatrix.length === 0 ? (
                    <tr>
                      <td colSpan={18} className="py-8 text-center text-slate-400">
                        No department records available for {cancelAnnualCumulativeData.year}.
                      </td>
                    </tr>
                  ) : (
                    cancelAnnualCumulativeData.yearDepartmentMatrix.map((d) => (
                      <tr key={d.departmentId} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-mono-tabular font-bold text-slate-400">
                          {d.rank}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                          {d.departmentName}
                        </td>
                        {d.monthlyEffectiveCancelled.map((val, idx) => (
                          <td
                            key={idx}
                            className={`py-2.5 px-2 text-right font-mono-tabular ${
                              val > 0 ? 'font-semibold text-red-700' : 'text-slate-400'
                            }`}
                          >
                            {val > 0 ? val : '—'}
                          </td>
                        ))}
                        <td className="py-2.5 px-3 text-right font-mono-tabular font-bold text-red-700">
                          {d.annualEffectiveCancelled}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-700">
                          {d.annualTotalLogged}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-emerald-700">
                          {d.annualConductedSameMonth}
                        </td>
                        <td className="py-2.5 px-3 font-semibold whitespace-nowrap">
                          <span
                            className={
                              d.trend === 'Improving'
                                ? 'text-emerald-700'
                                : d.trend === 'Increasing'
                                ? 'text-red-700'
                                : 'text-slate-500'
                            }
                          >
                            {d.trend}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {cancelAnnualCumulativeData.yearDepartmentMatrix.length > 0 && (
                  <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-semibold text-slate-900">
                    <tr>
                      <td className="py-2.5 px-3" />
                      <td className="py-2.5 px-3 whitespace-nowrap">Campus Total</td>
                      {cancelAnnualCumulativeData.yearMonthlyBreakdown.map((m) => (
                        <td
                          key={m.month}
                          className={`py-2.5 px-2 text-right font-mono-tabular ${
                            m.effectiveCancelled > 0 ? 'text-[#0F2D52]' : 'text-slate-400'
                          }`}
                        >
                          {m.effectiveCancelled > 0 ? m.effectiveCancelled : '—'}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-right font-mono-tabular font-bold text-red-700">
                        {cancelAnnualCumulativeData.yearEffectiveCancelled}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular">
                        {cancelAnnualCumulativeData.yearTotalLogged}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-tabular text-emerald-700">
                        {cancelAnnualCumulativeData.yearConductedSameMonth}
                      </td>
                      <td className="py-2.5 px-3" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                All-Time Cumulative Lecturer Cancellation Ranking
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Rank</th>
                    <th className="py-2.5 px-4">Lecturer</th>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4 text-right">Total Logged</th>
                    <th className="py-2.5 px-4 text-right">Effective Cancelled</th>
                    <th className="py-2.5 px-4 text-right">Next-Month Spillover</th>
                    <th className="py-2.5 px-4 text-right">Conducted Same Month</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cancelAnnualCumulativeData.cumulativeLecturers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No cumulative cancellation records found yet.
                      </td>
                    </tr>
                  ) : (
                    cancelAnnualCumulativeData.cumulativeLecturers.map((l) => (
                      <tr key={l.lecturerId}>
                        <td className="py-2.5 px-4 font-mono-tabular font-bold text-slate-400">
                          {l.rank}
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-slate-900">
                          {l.lecturerName}{' '}
                          <span className="font-mono-tabular font-normal text-slate-500">
                            ({l.lecturerCode})
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{l.departmentName}</td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">{l.totalLogged}</td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-bold text-red-700">
                          {l.effectiveCancelled}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular text-red-600">
                          {l.nextMonthSpillover}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular text-emerald-700">
                          {l.conductedSameMonth}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

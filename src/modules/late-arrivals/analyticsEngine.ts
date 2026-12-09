import type { LateArrivalRecord } from '../../core/types';
import {
  formatYearMonthLabel,
  getColomboCurrentYearMonth,
  getPreviousYearMonth,
} from './timeUtils';

export interface DepartmentStat {
  departmentId: string;
  departmentName: string;
  recordCount: number;
  totalLateMinutes: number;
  averageLateMinutes: number;
  affectedLecturersCount: number;
}

export interface LecturerStat {
  lecturerId: string;
  lecturerCode: string;
  lecturerName: string;
  departmentName: string;
  recordCount: number;
  totalLateMinutes: number;
  averageLateMinutes: number;
  affectedBatchesCount: number;
}

export interface MonthlyTrendPoint {
  yearMonth: string;
  label: string;
  recordCount: number;
  totalLateMinutes: number;
  averageLateMinutes: number;
}

export interface DistributionBucket {
  label: string;
  count: number;
  percentage: number;
}

export interface DashboardSummary {
  totalRecords: number;
  totalLateMinutes: number;
  averageLateMinutes: number;
  affectedLecturersCount: number;
  highestLateDepartment: DepartmentStat | null;
  mostFrequentlyLateLecturer: LecturerStat | null;
  currentMonthLabel: string;
  currentMonthMinutes: number;
  currentMonthRecords: number;
  previousMonthLabel: string;
  previousMonthMinutes: number;
  previousMonthRecords: number;
  monthMinuteDelta: number;
  monthPctChange: number | null;
  monthlyTrends: MonthlyTrendPoint[];
  departmentStats: DepartmentStat[];
  topLecturers: LecturerStat[];
  distribution: DistributionBucket[];
}

export function computePercentageChange(
  previous: number,
  current: number
): number | null {
  if (previous === 0 && current === 0) return 0;
  if (previous === 0 && current > 0) return null;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

export function aggregateDepartments(records: LateArrivalRecord[]): DepartmentStat[] {
  const map = new Map<
    string,
    {
      departmentId: string;
      departmentName: string;
      recordCount: number;
      totalLateMinutes: number;
      lecturers: Set<string>;
    }
  >();

  for (const r of records) {
    const existing = map.get(r.departmentId);
    if (existing) {
      existing.recordCount += 1;
      existing.totalLateMinutes += r.lateMinutes;
      if (r.lateMinutes > 0) existing.lecturers.add(r.lecturerId);
    } else {
      const set = new Set<string>();
      if (r.lateMinutes > 0) set.add(r.lecturerId);
      map.set(r.departmentId, {
        departmentId: r.departmentId,
        departmentName: r.departmentName,
        recordCount: 1,
        totalLateMinutes: r.lateMinutes,
        lecturers: set,
      });
    }
  }

  return Array.from(map.values())
    .map((item) => ({
      departmentId: item.departmentId,
      departmentName: item.departmentName,
      recordCount: item.recordCount,
      totalLateMinutes: item.totalLateMinutes,
      averageLateMinutes:
        item.recordCount > 0
          ? Number((item.totalLateMinutes / item.recordCount).toFixed(1))
          : 0,
      affectedLecturersCount: item.lecturers.size,
    }))
    .sort((a, b) => b.totalLateMinutes - a.totalLateMinutes || b.recordCount - a.recordCount);
}

export function aggregateLecturers(records: LateArrivalRecord[]): LecturerStat[] {
  const map = new Map<
    string,
    {
      lecturerId: string;
      lecturerCode: string;
      lecturerName: string;
      departmentName: string;
      recordCount: number;
      totalLateMinutes: number;
      batches: Set<string>;
    }
  >();

  for (const r of records) {
    const existing = map.get(r.lecturerId);
    if (existing) {
      existing.recordCount += 1;
      existing.totalLateMinutes += r.lateMinutes;
      existing.batches.add(r.batchNumber);
    } else {
      map.set(r.lecturerId, {
        lecturerId: r.lecturerId,
        lecturerCode: r.lecturerCode,
        lecturerName: r.lecturerName,
        departmentName: r.departmentName,
        recordCount: 1,
        totalLateMinutes: r.lateMinutes,
        batches: new Set([r.batchNumber]),
      });
    }
  }

  return Array.from(map.values())
    .map((item) => ({
      lecturerId: item.lecturerId,
      lecturerCode: item.lecturerCode,
      lecturerName: item.lecturerName,
      departmentName: item.departmentName,
      recordCount: item.recordCount,
      totalLateMinutes: item.totalLateMinutes,
      averageLateMinutes:
        item.recordCount > 0
          ? Number((item.totalLateMinutes / item.recordCount).toFixed(1))
          : 0,
      affectedBatchesCount: item.batches.size,
    }))
    .sort(
      (a, b) =>
        b.totalLateMinutes - a.totalLateMinutes || b.recordCount - a.recordCount
    );
}

export function computeDashboardSummary(
  filteredRecords: LateArrivalRecord[],
  allRecordsForMonthComparison: LateArrivalRecord[],
  departmentFilterId?: string
): DashboardSummary {
  const totalRecords = filteredRecords.length;
  const totalLateMinutes = filteredRecords.reduce((s, r) => s + r.lateMinutes, 0);
  const averageLateMinutes =
    totalRecords > 0 ? Number((totalLateMinutes / totalRecords).toFixed(1)) : 0;

  const lateLecturerIds = new Set(
    filteredRecords.filter((r) => r.lateMinutes > 0).map((r) => r.lecturerId)
  );
  const affectedLecturersCount = lateLecturerIds.size;

  const departmentStats = aggregateDepartments(filteredRecords);
  const topLecturers = aggregateLecturers(filteredRecords);
  const highestLateDepartment =
    departmentStats.length > 0 ? departmentStats[0] : null;

  const mostFrequentList = [...topLecturers].sort(
    (a, b) => b.recordCount - a.recordCount || b.totalLateMinutes - a.totalLateMinutes
  );
  const mostFrequentlyLateLecturer =
    mostFrequentList.length > 0 ? mostFrequentList[0] : null;

  // Current vs Previous Month (scoped by department if active)
  const scopedBase = departmentFilterId
    ? allRecordsForMonthComparison.filter((r) => r.departmentId === departmentFilterId)
    : allRecordsForMonthComparison;

  const currentYm = getColomboCurrentYearMonth();
  const prevYm = getPreviousYearMonth(currentYm);

  const currMonthRecs = scopedBase.filter((r) => r.yearMonth === currentYm);
  const prevMonthRecs = scopedBase.filter((r) => r.yearMonth === prevYm);

  const currentMonthMinutes = currMonthRecs.reduce((s, r) => s + r.lateMinutes, 0);
  const previousMonthMinutes = prevMonthRecs.reduce((s, r) => s + r.lateMinutes, 0);

  // Monthly Trends
  const monthMap = new Map<string, { count: number; mins: number }>();
  for (const r of filteredRecords) {
    const cur = monthMap.get(r.yearMonth) || { count: 0, mins: 0 };
    cur.count += 1;
    cur.mins += r.lateMinutes;
    monthMap.set(r.yearMonth, cur);
  }
  const monthlyTrends: MonthlyTrendPoint[] = Array.from(monthMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-12)
    .map(([ym, v]) => ({
      yearMonth: ym,
      label: formatYearMonthLabel(ym),
      recordCount: v.count,
      totalLateMinutes: v.mins,
      averageLateMinutes: v.count > 0 ? Number((v.mins / v.count).toFixed(1)) : 0,
    }));

  // Distribution
  const buckets = [
    { label: 'On Time (0m)', count: 0 },
    { label: '1–10 mins', count: 0 },
    { label: '11–20 mins', count: 0 },
    { label: '21–30 mins', count: 0 },
    { label: '31+ mins', count: 0 },
  ];
  for (const r of filteredRecords) {
    if (r.lateMinutes === 0) buckets[0].count += 1;
    else if (r.lateMinutes <= 10) buckets[1].count += 1;
    else if (r.lateMinutes <= 20) buckets[2].count += 1;
    else if (r.lateMinutes <= 30) buckets[3].count += 1;
    else buckets[4].count += 1;
  }
  const distribution: DistributionBucket[] = buckets.map((b) => ({
    label: b.label,
    count: b.count,
    percentage: totalRecords > 0 ? Number(((b.count / totalRecords) * 100).toFixed(1)) : 0,
  }));

  return {
    totalRecords,
    totalLateMinutes,
    averageLateMinutes,
    affectedLecturersCount,
    highestLateDepartment,
    mostFrequentlyLateLecturer,
    currentMonthLabel: formatYearMonthLabel(currentYm),
    currentMonthMinutes,
    currentMonthRecords: currMonthRecs.length,
    previousMonthLabel: formatYearMonthLabel(prevYm),
    previousMonthMinutes,
    previousMonthRecords: prevMonthRecs.length,
    monthMinuteDelta: currentMonthMinutes - previousMonthMinutes,
    monthPctChange: computePercentageChange(previousMonthMinutes, currentMonthMinutes),
    monthlyTrends,
    departmentStats,
    topLecturers,
    distribution,
  };
}

// -----------------------------------------------------------------------------
// Monthly Report Data
// -----------------------------------------------------------------------------
export interface MonthlyReportData {
  yearMonth: string;
  monthLabel: string;
  totalRecords: number;
  totalLateMinutes: number;
  averageLateMinutes: number;
  totalAffectedLecturers: number;
  departments: DepartmentStat[];
  frequentlyLateLecturers: LecturerStat[];
  detailedRecords: LateArrivalRecord[];
}

export function buildMonthlyReport(
  allRecords: LateArrivalRecord[],
  yearMonth: string
): MonthlyReportData {
  const monthRecords = allRecords
    .filter((r) => r.yearMonth === yearMonth)
    .sort((a, b) => a.date.localeCompare(b.date) || a.scheduledStartTime.localeCompare(b.scheduledStartTime));

  const totalRecords = monthRecords.length;
  const totalLateMinutes = monthRecords.reduce((s, r) => s + r.lateMinutes, 0);
  const averageLateMinutes =
    totalRecords > 0 ? Number((totalLateMinutes / totalRecords).toFixed(1)) : 0;
  const totalAffectedLecturers = new Set(
    monthRecords.filter((r) => r.lateMinutes > 0).map((r) => r.lecturerId)
  ).size;

  return {
    yearMonth,
    monthLabel: formatYearMonthLabel(yearMonth),
    totalRecords,
    totalLateMinutes,
    averageLateMinutes,
    totalAffectedLecturers,
    departments: aggregateDepartments(monthRecords),
    frequentlyLateLecturers: aggregateLecturers(monthRecords),
    detailedRecords: monthRecords,
  };
}

// -----------------------------------------------------------------------------
// Month vs Previous Month Comparison Data
// -----------------------------------------------------------------------------
export type ComparisonStatus = 'Improved' | 'Deteriorated' | 'Unchanged';

export interface DepartmentComparisonRow {
  departmentId: string;
  departmentName: string;
  previousCount: number;
  previousMinutes: number;
  currentCount: number;
  currentMinutes: number;
  differenceMinutes: number;
  percentageChange: number | null;
  status: ComparisonStatus;
}

export interface LecturerComparisonRow {
  lecturerId: string;
  lecturerCode: string;
  lecturerName: string;
  departmentName: string;
  previousCount: number;
  previousMinutes: number;
  currentCount: number;
  currentMinutes: number;
  differenceMinutes: number;
  percentageChange: number | null;
  status: ComparisonStatus;
}

export interface MonthComparisonReportData {
  currentYearMonth: string;
  previousYearMonth: string;
  currentLabel: string;
  previousLabel: string;
  previousTotalMinutes: number;
  currentTotalMinutes: number;
  previousTotalRecords: number;
  currentTotalRecords: number;
  differenceMinutes: number;
  percentageChange: number | null;
  overallStatus: ComparisonStatus;
  departments: DepartmentComparisonRow[];
  lecturers: LecturerComparisonRow[];
  detailedRecords: LateArrivalRecord[];
}

function getComparisonStatus(diffMinutes: number): ComparisonStatus {
  if (diffMinutes < 0) return 'Improved';
  if (diffMinutes > 0) return 'Deteriorated';
  return 'Unchanged';
}

export function buildMonthComparisonReport(
  allRecords: LateArrivalRecord[],
  selectedYearMonth: string
): MonthComparisonReportData {
  const prevYm = getPreviousYearMonth(selectedYearMonth);
  const prevRecords = allRecords.filter((r) => r.yearMonth === prevYm);
  const currRecords = allRecords.filter((r) => r.yearMonth === selectedYearMonth);

  const prevDeptMap = new Map<string, { name: string; count: number; mins: number }>();
  for (const r of prevRecords) {
    const cur = prevDeptMap.get(r.departmentId) || {
      name: r.departmentName,
      count: 0,
      mins: 0,
    };
    cur.count += 1;
    cur.mins += r.lateMinutes;
    prevDeptMap.set(r.departmentId, cur);
  }

  const currDeptMap = new Map<string, { name: string; count: number; mins: number }>();
  for (const r of currRecords) {
    const cur = currDeptMap.get(r.departmentId) || {
      name: r.departmentName,
      count: 0,
      mins: 0,
    };
    cur.count += 1;
    cur.mins += r.lateMinutes;
    currDeptMap.set(r.departmentId, cur);
  }

  const allDeptIds = new Set([...prevDeptMap.keys(), ...currDeptMap.keys()]);
  const departments: DepartmentComparisonRow[] = Array.from(allDeptIds)
    .map((deptId) => {
      const prev = prevDeptMap.get(deptId) || { name: '', count: 0, mins: 0 };
      const curr = currDeptMap.get(deptId) || { name: '', count: 0, mins: 0 };
      const diff = curr.mins - prev.mins;
      return {
        departmentId: deptId,
        departmentName: curr.name || prev.name,
        previousCount: prev.count,
        previousMinutes: prev.mins,
        currentCount: curr.count,
        currentMinutes: curr.mins,
        differenceMinutes: diff,
        percentageChange: computePercentageChange(prev.mins, curr.mins),
        status: getComparisonStatus(diff),
      };
    })
    .sort((a, b) => b.currentMinutes - a.currentMinutes || b.previousMinutes - a.previousMinutes);

  // Lecturer Comparison
  const prevLecMap = new Map<
    string,
    { code: string; name: string; dept: string; count: number; mins: number }
  >();
  for (const r of prevRecords) {
    const cur = prevLecMap.get(r.lecturerId) || {
      code: r.lecturerCode,
      name: r.lecturerName,
      dept: r.departmentName,
      count: 0,
      mins: 0,
    };
    cur.count += 1;
    cur.mins += r.lateMinutes;
    prevLecMap.set(r.lecturerId, cur);
  }

  const currLecMap = new Map<
    string,
    { code: string; name: string; dept: string; count: number; mins: number }
  >();
  for (const r of currRecords) {
    const cur = currLecMap.get(r.lecturerId) || {
      code: r.lecturerCode,
      name: r.lecturerName,
      dept: r.departmentName,
      count: 0,
      mins: 0,
    };
    cur.count += 1;
    cur.mins += r.lateMinutes;
    currLecMap.set(r.lecturerId, cur);
  }

  const allLecIds = new Set([...prevLecMap.keys(), ...currLecMap.keys()]);
  const lecturers: LecturerComparisonRow[] = Array.from(allLecIds)
    .map((lecId) => {
      const prev = prevLecMap.get(lecId) || { code: '', name: '', dept: '', count: 0, mins: 0 };
      const curr = currLecMap.get(lecId) || { code: '', name: '', dept: '', count: 0, mins: 0 };
      const diff = curr.mins - prev.mins;
      return {
        lecturerId: lecId,
        lecturerCode: curr.code || prev.code,
        lecturerName: curr.name || prev.name,
        departmentName: curr.dept || prev.dept,
        previousCount: prev.count,
        previousMinutes: prev.mins,
        currentCount: curr.count,
        currentMinutes: curr.mins,
        differenceMinutes: diff,
        percentageChange: computePercentageChange(prev.mins, curr.mins),
        status: getComparisonStatus(diff),
      };
    })
    .sort((a, b) => b.currentMinutes - a.currentMinutes || b.previousMinutes - a.previousMinutes);

  const previousTotalMinutes = prevRecords.reduce((s, r) => s + r.lateMinutes, 0);
  const currentTotalMinutes = currRecords.reduce((s, r) => s + r.lateMinutes, 0);
  const differenceMinutes = currentTotalMinutes - previousTotalMinutes;

  return {
    currentYearMonth: selectedYearMonth,
    previousYearMonth: prevYm,
    currentLabel: formatYearMonthLabel(selectedYearMonth),
    previousLabel: formatYearMonthLabel(prevYm),
    previousTotalMinutes,
    currentTotalMinutes,
    previousTotalRecords: prevRecords.length,
    currentTotalRecords: currRecords.length,
    differenceMinutes,
    percentageChange: computePercentageChange(previousTotalMinutes, currentTotalMinutes),
    overallStatus: getComparisonStatus(differenceMinutes),
    departments,
    lecturers,
    detailedRecords: [...prevRecords, ...currRecords].sort((a, b) =>
      a.date.localeCompare(b.date)
    ),
  };
}

// -----------------------------------------------------------------------------
// Annual Report Data
// -----------------------------------------------------------------------------
export interface DepartmentAnnualRow {
  rank: number;
  departmentId: string;
  departmentName: string;
  monthlyMinutes: number[]; // length 12 (Jan..Dec)
  annualTotalMinutes: number;
  annualCount: number;
  monthlyAverage: number;
  trend: 'Improving' | 'Increasing' | 'Stable';
}

export interface LecturerAnnualRow {
  rank: number;
  lecturerId: string;
  lecturerCode: string;
  lecturerName: string;
  departmentName: string;
  monthlyMinutes: number[]; // length 12
  annualCount: number;
  annualTotalMinutes: number;
  averageLateMinutes: number;
  activeMonthsCount: number;
}

export interface AnnualReportData {
  year: number;
  totalRecords: number;
  totalLateMinutes: number;
  totalAffectedLecturers: number;
  monthlyAverageLateMinutes: number;
  highestLateMonthLabel: string;
  highestLateMonthMinutes: number;
  highestLateDepartmentName: string;
  highestLateDepartmentMinutes: number;
  monthlyTotals: { monthIndex: number; monthLabel: string; minutes: number; count: number }[];
  departments: DepartmentAnnualRow[];
  lecturers: LecturerAnnualRow[];
  detailedRecords: LateArrivalRecord[];
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function buildAnnualReport(
  allRecords: LateArrivalRecord[],
  year: number
): AnnualReportData {
  const yearRecords = allRecords
    .filter((r) => r.year === year)
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalRecords = yearRecords.length;
  const totalLateMinutes = yearRecords.reduce((s, r) => s + r.lateMinutes, 0);
  const totalAffectedLecturers = new Set(
    yearRecords.filter((r) => r.lateMinutes > 0).map((r) => r.lecturerId)
  ).size;
  const monthlyAverageLateMinutes = Number((totalLateMinutes / 12).toFixed(1));

  const monthlyTotals = SHORT_MONTHS.map((label, idx) => {
    const m = idx + 1;
    const recs = yearRecords.filter((r) => r.month === m);
    return {
      monthIndex: m,
      monthLabel: label,
      minutes: recs.reduce((s, r) => s + r.lateMinutes, 0),
      count: recs.length,
    };
  });

  const highestMonth = [...monthlyTotals].sort((a, b) => b.minutes - a.minutes)[0];

  // Department Jan-Dec
  const deptMap = new Map<
    string,
    { name: string; months: number[]; count: number; total: number }
  >();
  for (const r of yearRecords) {
    const entry = deptMap.get(r.departmentId) || {
      name: r.departmentName,
      months: Array(12).fill(0),
      count: 0,
      total: 0,
    };
    const mIdx = Math.max(0, Math.min(11, r.month - 1));
    entry.months[mIdx] += r.lateMinutes;
    entry.count += 1;
    entry.total += r.lateMinutes;
    deptMap.set(r.departmentId, entry);
  }

  const departmentsSorted = Array.from(deptMap.entries())
    .map(([deptId, d]) => {
      const h1 = d.months.slice(0, 6).reduce((a, b) => a + b, 0);
      const h2 = d.months.slice(6, 12).reduce((a, b) => a + b, 0);
      const trend: 'Improving' | 'Increasing' | 'Stable' =
        h2 < h1 ? 'Improving' : h2 > h1 ? 'Increasing' : 'Stable';
      return {
        rank: 0,
        departmentId: deptId,
        departmentName: d.name,
        monthlyMinutes: d.months,
        annualTotalMinutes: d.total,
        annualCount: d.count,
        monthlyAverage: Number((d.total / 12).toFixed(1)),
        trend,
      };
    })
    .sort((a, b) => b.annualTotalMinutes - a.annualTotalMinutes)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  // Lecturer Jan-Dec
  const lecMap = new Map<
    string,
    { code: string; name: string; dept: string; months: number[]; count: number; total: number }
  >();
  for (const r of yearRecords) {
    const entry = lecMap.get(r.lecturerId) || {
      code: r.lecturerCode,
      name: r.lecturerName,
      dept: r.departmentName,
      months: Array(12).fill(0),
      count: 0,
      total: 0,
    };
    const mIdx = Math.max(0, Math.min(11, r.month - 1));
    entry.months[mIdx] += r.lateMinutes;
    entry.count += 1;
    entry.total += r.lateMinutes;
    lecMap.set(r.lecturerId, entry);
  }

  const lecturersSorted = Array.from(lecMap.entries())
    .map(([lecId, l]) => ({
      rank: 0,
      lecturerId: lecId,
      lecturerCode: l.code,
      lecturerName: l.name,
      departmentName: l.dept,
      monthlyMinutes: l.months,
      annualCount: l.count,
      annualTotalMinutes: l.total,
      averageLateMinutes: l.count > 0 ? Number((l.total / l.count).toFixed(1)) : 0,
      activeMonthsCount: l.months.filter((m) => m > 0).length,
    }))
    .sort((a, b) => b.annualTotalMinutes - a.annualTotalMinutes || b.annualCount - a.annualCount)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  return {
    year,
    totalRecords,
    totalLateMinutes,
    totalAffectedLecturers,
    monthlyAverageLateMinutes,
    highestLateMonthLabel: highestMonth ? `${highestMonth.monthLabel} ${year}` : '—',
    highestLateMonthMinutes: highestMonth ? highestMonth.minutes : 0,
    highestLateDepartmentName:
      departmentsSorted.length > 0 ? departmentsSorted[0].departmentName : '—',
    highestLateDepartmentMinutes:
      departmentsSorted.length > 0 ? departmentsSorted[0].annualTotalMinutes : 0,
    monthlyTotals,
    departments: departmentsSorted,
    lecturers: lecturersSorted,
    detailedRecords: yearRecords,
  };
}

// -----------------------------------------------------------------------------
// Cumulative Historical Report (Always computed from full history)
// -----------------------------------------------------------------------------
export interface CumulativeReportData {
  totalLateMinutes: number;
  totalIncidents: number;
  totalAffectedLecturers: number;
  departments: DepartmentStat[];
  lecturers: (LecturerStat & { rank: number })[];
  monthlyHistory: MonthlyTrendPoint[];
  yearlyHistory: { year: number; recordCount: number; totalLateMinutes: number }[];
}

export function buildCumulativeReport(
  allRecords: LateArrivalRecord[]
): CumulativeReportData {
  const totalLateMinutes = allRecords.reduce((s, r) => s + r.lateMinutes, 0);
  const totalIncidents = allRecords.length;
  const totalAffectedLecturers = new Set(
    allRecords.filter((r) => r.lateMinutes > 0).map((r) => r.lecturerId)
  ).size;

  const departments = aggregateDepartments(allRecords);
  const lecturers = aggregateLecturers(allRecords).map((l, idx) => ({
    ...l,
    rank: idx + 1,
  }));

  const monthMap = new Map<string, { count: number; mins: number }>();
  const yearMap = new Map<number, { count: number; mins: number }>();

  for (const r of allRecords) {
    const m = monthMap.get(r.yearMonth) || { count: 0, mins: 0 };
    m.count += 1;
    m.mins += r.lateMinutes;
    monthMap.set(r.yearMonth, m);

    const y = yearMap.get(r.year) || { count: 0, mins: 0 };
    y.count += 1;
    y.mins += r.lateMinutes;
    yearMap.set(r.year, y);
  }

  const monthlyHistory: MonthlyTrendPoint[] = Array.from(monthMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([ym, v]) => ({
      yearMonth: ym,
      label: formatYearMonthLabel(ym),
      recordCount: v.count,
      totalLateMinutes: v.mins,
      averageLateMinutes: v.count > 0 ? Number((v.mins / v.count).toFixed(1)) : 0,
    }));

  const yearlyHistory = Array.from(yearMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([year, v]) => ({
      year,
      recordCount: v.count,
      totalLateMinutes: v.mins,
    }));

  return {
    totalLateMinutes,
    totalIncidents,
    totalAffectedLecturers,
    departments,
    lecturers,
    monthlyHistory,
    yearlyHistory,
  };
}

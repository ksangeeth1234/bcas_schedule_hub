import type { Department, LectureCancellationRecord } from '../../core/types';
import { formatYearMonthLabel, getPreviousYearMonth, MONTH_NAMES_SHORT } from '../late-arrivals/timeUtils';

export interface CancellationClassification {
  isDirectCancel: boolean;
  isRescheduled: boolean;
  isConducted: boolean;
  isNextMonthReschedule: boolean;
  countsAsCancelled: boolean;
  effectiveStatusLabel: string;
}

/**
 * Business rules for BCAS Lecture Cancellation counting:
 * - Status = 'Cancelled' -> counts toward cancelled count.
 * - Status = 'Re-scheduled' & Not Conducted -> counts toward cancelled count.
 * - Status = 'Re-scheduled' & Conducted in a DIFFERENT / NEXT month (rescheduledYearMonth !== record.yearMonth)
 *   -> STILL counts toward cancelled count for the original month!
 * - Status = 'Re-scheduled' & Conducted in the SAME month (rescheduledYearMonth === record.yearMonth)
 *   -> Resolved / Conducted (does NOT count toward cancelled count).
 */
export function classifyCancellationRecord(
  rec: LectureCancellationRecord
): CancellationClassification {
  if (rec.status === 'Cancelled') {
    return {
      isDirectCancel: true,
      isRescheduled: false,
      isConducted: false,
      isNextMonthReschedule: false,
      countsAsCancelled: true,
      effectiveStatusLabel: 'Cancelled',
    };
  }

  const origYm = rec.yearMonth;
  const reschedYm =
    rec.rescheduledYearMonth || (rec.rescheduledDate ? rec.rescheduledDate.slice(0, 7) : '');
  const isNextMonthReschedule = Boolean(reschedYm && reschedYm !== origYm);
  const isConducted = Boolean(rec.rescheduledConducted);
  const countsAsCancelled = !isConducted || isNextMonthReschedule;

  const effectiveStatusLabel = !isConducted
    ? 'Re-scheduled (Not Conducted -> Cancel)'
    : isNextMonthReschedule
    ? 'Re-scheduled (Next Month -> Cancel)'
    : 'Re-scheduled & Conducted';

  return {
    isDirectCancel: false,
    isRescheduled: true,
    isConducted,
    isNextMonthReschedule,
    countsAsCancelled,
    effectiveStatusLabel,
  };
}

export interface CancellationDepartmentStat {
  departmentId: string;
  departmentName: string;
  totalLogged: number;
  effectiveCancelled: number;
  directCancelled: number;
  rescheduledNotConducted: number;
  nextMonthSpillover: number;
  conductedSameMonth: number;
  affectedLecturersCount: number;
}

export interface CancellationLecturerStat {
  rank: number;
  lecturerId: string;
  lecturerCode: string;
  lecturerName: string;
  departmentName: string;
  totalLogged: number;
  effectiveCancelled: number;
  conductedSameMonth: number;
  nextMonthSpillover: number;
}

export interface CancellationMonthlyReportData {
  yearMonth: string;
  monthLabel: string;
  totalLogged: number;
  effectiveCancelled: number;
  directCancelled: number;
  rescheduledNotConducted: number;
  nextMonthSpillover: number;
  conductedSameMonth: number;
  affectedLecturersCount: number;
  affectedBatchesCount: number;
  departments: CancellationDepartmentStat[];
  lecturers: CancellationLecturerStat[];
  records: LectureCancellationRecord[];
}

function aggregateDepartments(
  records: LectureCancellationRecord[]
): CancellationDepartmentStat[] {
  const map = new Map<
    string,
    {
      departmentId: string;
      departmentName: string;
      totalLogged: number;
      effectiveCancelled: number;
      directCancelled: number;
      rescheduledNotConducted: number;
      nextMonthSpillover: number;
      conductedSameMonth: number;
      lecturers: Set<string>;
    }
  >();

  for (const r of records) {
    const cls = classifyCancellationRecord(r);
    const existing = map.get(r.departmentId) || {
      departmentId: r.departmentId,
      departmentName: r.departmentName,
      totalLogged: 0,
      effectiveCancelled: 0,
      directCancelled: 0,
      rescheduledNotConducted: 0,
      nextMonthSpillover: 0,
      conductedSameMonth: 0,
      lecturers: new Set<string>(),
    };

    existing.totalLogged += 1;
    if (cls.countsAsCancelled) {
      existing.effectiveCancelled += 1;
      existing.lecturers.add(r.lecturerId);
    }
    if (cls.isDirectCancel) existing.directCancelled += 1;
    if (cls.isRescheduled && !cls.isConducted) existing.rescheduledNotConducted += 1;
    if (cls.isRescheduled && cls.isConducted && cls.isNextMonthReschedule) {
      existing.nextMonthSpillover += 1;
    }
    if (cls.isRescheduled && cls.isConducted && !cls.isNextMonthReschedule) {
      existing.conductedSameMonth += 1;
    }

    map.set(r.departmentId, existing);
  }

  return Array.from(map.values())
    .map((d) => ({
      departmentId: d.departmentId,
      departmentName: d.departmentName,
      totalLogged: d.totalLogged,
      effectiveCancelled: d.effectiveCancelled,
      directCancelled: d.directCancelled,
      rescheduledNotConducted: d.rescheduledNotConducted,
      nextMonthSpillover: d.nextMonthSpillover,
      conductedSameMonth: d.conductedSameMonth,
      affectedLecturersCount: d.lecturers.size,
    }))
    .sort((a, b) => b.effectiveCancelled - a.effectiveCancelled || b.totalLogged - a.totalLogged);
}

function aggregateLecturers(
  records: LectureCancellationRecord[]
): CancellationLecturerStat[] {
  const map = new Map<string, Omit<CancellationLecturerStat, 'rank'>>();

  for (const r of records) {
    const cls = classifyCancellationRecord(r);
    const existing = map.get(r.lecturerId) || {
      lecturerId: r.lecturerId,
      lecturerCode: r.lecturerCode,
      lecturerName: r.lecturerName,
      departmentName: r.departmentName,
      totalLogged: 0,
      effectiveCancelled: 0,
      conductedSameMonth: 0,
      nextMonthSpillover: 0,
    };

    existing.totalLogged += 1;
    if (cls.countsAsCancelled) existing.effectiveCancelled += 1;
    if (cls.isRescheduled && cls.isConducted && !cls.isNextMonthReschedule) {
      existing.conductedSameMonth += 1;
    }
    if (cls.isRescheduled && cls.isConducted && cls.isNextMonthReschedule) {
      existing.nextMonthSpillover += 1;
    }

    map.set(r.lecturerId, existing);
  }

  return Array.from(map.values())
    .sort((a, b) => b.effectiveCancelled - a.effectiveCancelled || b.totalLogged - a.totalLogged)
    .map((l, idx) => ({ ...l, rank: idx + 1 }));
}

export function buildCancellationMonthlyReport(
  allRecords: LectureCancellationRecord[],
  yearMonth: string
): CancellationMonthlyReportData {
  const records = allRecords
    .filter((r) => r.yearMonth === yearMonth)
    .sort((a, b) => b.date.localeCompare(a.date));

  let effectiveCancelled = 0;
  let directCancelled = 0;
  let rescheduledNotConducted = 0;
  let nextMonthSpillover = 0;
  let conductedSameMonth = 0;
  const lecturersSet = new Set<string>();
  const batchesSet = new Set<string>();

  for (const r of records) {
    const cls = classifyCancellationRecord(r);
    if (cls.countsAsCancelled) {
      effectiveCancelled += 1;
      lecturersSet.add(r.lecturerId);
      batchesSet.add(r.batchNumber);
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

  return {
    yearMonth,
    monthLabel: formatYearMonthLabel(yearMonth),
    totalLogged: records.length,
    effectiveCancelled,
    directCancelled,
    rescheduledNotConducted,
    nextMonthSpillover,
    conductedSameMonth,
    affectedLecturersCount: lecturersSet.size,
    affectedBatchesCount: batchesSet.size,
    departments: aggregateDepartments(records),
    lecturers: aggregateLecturers(records),
    records,
  };
}

export interface CancellationComparisonReportData {
  currentYearMonth: string;
  previousYearMonth: string;
  currentLabel: string;
  previousLabel: string;
  currentEffectiveCancelled: number;
  previousEffectiveCancelled: number;
  effectiveDelta: number;
  effectivePctChange: number | null;
  currentTotalLogged: number;
  previousTotalLogged: number;
  currentConductedSameMonth: number;
  previousConductedSameMonth: number;
  departmentComparison: {
    departmentId: string;
    departmentName: string;
    previousCancelled: number;
    currentCancelled: number;
    delta: number;
    pctChange: number | null;
    trend: 'Improved' | 'Increased' | 'Unchanged';
  }[];
  lecturerComparison: {
    lecturerId: string;
    lecturerCode: string;
    lecturerName: string;
    departmentName: string;
    previousCancelled: number;
    currentCancelled: number;
    delta: number;
  }[];
}

export function buildCancellationComparisonReport(
  allRecords: LectureCancellationRecord[],
  currentYearMonth: string
): CancellationComparisonReportData {
  const previousYearMonth = getPreviousYearMonth(currentYearMonth);
  const curr = buildCancellationMonthlyReport(allRecords, currentYearMonth);
  const prev = buildCancellationMonthlyReport(allRecords, previousYearMonth);

  const effectiveDelta = curr.effectiveCancelled - prev.effectiveCancelled;
  const effectivePctChange =
    prev.effectiveCancelled > 0
      ? Number(((effectiveDelta / prev.effectiveCancelled) * 100).toFixed(1))
      : null;

  const deptIds = new Set([
    ...curr.departments.map((d) => d.departmentId),
    ...prev.departments.map((d) => d.departmentId),
  ]);

  const departmentComparison = Array.from(deptIds)
    .map((id) => {
      const c = curr.departments.find((x) => x.departmentId === id);
      const p = prev.departments.find((x) => x.departmentId === id);
      const currVal = c?.effectiveCancelled || 0;
      const prevVal = p?.effectiveCancelled || 0;
      const delta = currVal - prevVal;
      const pctChange =
        prevVal > 0 ? Number(((delta / prevVal) * 100).toFixed(1)) : null;
      return {
        departmentId: id,
        departmentName: c?.departmentName || p?.departmentName || 'Unknown',
        previousCancelled: prevVal,
        currentCancelled: currVal,
        delta,
        pctChange,
        trend: (delta < 0 ? 'Improved' : delta > 0 ? 'Increased' : 'Unchanged') as
          | 'Improved'
          | 'Increased'
          | 'Unchanged',
      };
    })
    .sort((a, b) => b.currentCancelled - a.currentCancelled || b.previousCancelled - a.previousCancelled);

  const lecIds = new Set([
    ...curr.lecturers.map((l) => l.lecturerId),
    ...prev.lecturers.map((l) => l.lecturerId),
  ]);

  const lecturerComparison = Array.from(lecIds)
    .map((id) => {
      const c = curr.lecturers.find((x) => x.lecturerId === id);
      const p = prev.lecturers.find((x) => x.lecturerId === id);
      const currVal = c?.effectiveCancelled || 0;
      const prevVal = p?.effectiveCancelled || 0;
      return {
        lecturerId: id,
        lecturerCode: c?.lecturerCode || p?.lecturerCode || '',
        lecturerName: c?.lecturerName || p?.lecturerName || 'Unknown',
        departmentName: c?.departmentName || p?.departmentName || 'Unknown',
        previousCancelled: prevVal,
        currentCancelled: currVal,
        delta: currVal - prevVal,
      };
    })
    .sort((a, b) => b.currentCancelled - a.currentCancelled || b.previousCancelled - a.previousCancelled);

  return {
    currentYearMonth,
    previousYearMonth,
    currentLabel: curr.monthLabel,
    previousLabel: prev.monthLabel,
    currentEffectiveCancelled: curr.effectiveCancelled,
    previousEffectiveCancelled: prev.effectiveCancelled,
    effectiveDelta,
    effectivePctChange,
    currentTotalLogged: curr.totalLogged,
    previousTotalLogged: prev.totalLogged,
    currentConductedSameMonth: curr.conductedSameMonth,
    previousConductedSameMonth: prev.conductedSameMonth,
    departmentComparison,
    lecturerComparison,
  };
}

export interface CancellationDepartmentAnnualRow {
  rank: number;
  departmentId: string;
  departmentName: string;
  monthlyEffectiveCancelled: number[]; // length 12 (Jan..Dec)
  annualEffectiveCancelled: number;
  annualTotalLogged: number;
  annualConductedSameMonth: number;
  annualNextMonthSpillover: number;
  trend: 'Improving' | 'Increasing' | 'Stable';
}

export interface CancellationAnnualCumulativeReportData {
  year: number;
  yearTotalLogged: number;
  yearEffectiveCancelled: number;
  yearConductedSameMonth: number;
  yearNextMonthSpillover: number;
  yearMonthlyBreakdown: {
    month: number;
    label: string;
    totalLogged: number;
    effectiveCancelled: number;
    conductedSameMonth: number;
    nextMonthSpillover: number;
  }[];
  yearDepartmentMatrix: CancellationDepartmentAnnualRow[];
  yearDepartments: CancellationDepartmentStat[];
  yearLecturers: CancellationLecturerStat[];
  cumulativeTotalLogged: number;
  cumulativeEffectiveCancelled: number;
  cumulativeConductedSameMonth: number;
  cumulativeNextMonthSpillover: number;
  cumulativeAffectedLecturers: number;
  cumulativeDepartments: CancellationDepartmentStat[];
  cumulativeLecturers: CancellationLecturerStat[];
  yearRecords: LectureCancellationRecord[];
}

export function buildCancellationAnnualCumulativeReport(
  allRecords: LectureCancellationRecord[],
  year: number,
  allDepartments: Department[] = []
): CancellationAnnualCumulativeReportData {
  const yearRecords = allRecords
    .filter((r) => r.year === year)
    .sort((a, b) => b.date.localeCompare(a.date));

  const yearMonthlyBreakdown = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const mRecs = yearRecords.filter((r) => r.month === m);
    let effectiveCancelled = 0;
    let conductedSameMonth = 0;
    let nextMonthSpillover = 0;
    for (const r of mRecs) {
      const cls = classifyCancellationRecord(r);
      if (cls.countsAsCancelled) effectiveCancelled += 1;
      if (cls.isRescheduled && cls.isConducted && !cls.isNextMonthReschedule) {
        conductedSameMonth += 1;
      }
      if (cls.isRescheduled && cls.isConducted && cls.isNextMonthReschedule) {
        nextMonthSpillover += 1;
      }
    }
    return {
      month: m,
      label: MONTH_NAMES_SHORT[idx],
      totalLogged: mRecs.length,
      effectiveCancelled,
      conductedSameMonth,
      nextMonthSpillover,
    };
  });

  let yearEffectiveCancelled = 0;
  let yearConductedSameMonth = 0;
  let yearNextMonthSpillover = 0;
  for (const r of yearRecords) {
    const cls = classifyCancellationRecord(r);
    if (cls.countsAsCancelled) yearEffectiveCancelled += 1;
    if (cls.isRescheduled && cls.isConducted && !cls.isNextMonthReschedule) {
      yearConductedSameMonth += 1;
    }
    if (cls.isRescheduled && cls.isConducted && cls.isNextMonthReschedule) {
      yearNextMonthSpillover += 1;
    }
  }

  let cumulativeEffectiveCancelled = 0;
  let cumulativeConductedSameMonth = 0;
  let cumulativeNextMonthSpillover = 0;
  const cumLecSet = new Set<string>();
  for (const r of allRecords) {
    const cls = classifyCancellationRecord(r);
    if (cls.countsAsCancelled) {
      cumulativeEffectiveCancelled += 1;
      cumLecSet.add(r.lecturerId);
    }
    if (cls.isRescheduled && cls.isConducted && !cls.isNextMonthReschedule) {
      cumulativeConductedSameMonth += 1;
    }
    if (cls.isRescheduled && cls.isConducted && cls.isNextMonthReschedule) {
      cumulativeNextMonthSpillover += 1;
    }
  }

  // Department-wise Jan-Dec matrix (months as columns)
  const deptMatrixMap = new Map<
    string,
    {
      departmentId: string;
      departmentName: string;
      months: number[];
      annualEffectiveCancelled: number;
      annualTotalLogged: number;
      annualConductedSameMonth: number;
      annualNextMonthSpillover: number;
    }
  >();

  for (const d of allDepartments) {
    if (d.id === 'no_department') continue;
    deptMatrixMap.set(d.id, {
      departmentId: d.id,
      departmentName: d.name,
      months: Array(12).fill(0),
      annualEffectiveCancelled: 0,
      annualTotalLogged: 0,
      annualConductedSameMonth: 0,
      annualNextMonthSpillover: 0,
    });
  }

  for (const r of yearRecords) {
    const cls = classifyCancellationRecord(r);
    const existing = deptMatrixMap.get(r.departmentId) || {
      departmentId: r.departmentId,
      departmentName: r.departmentName,
      months: Array(12).fill(0),
      annualEffectiveCancelled: 0,
      annualTotalLogged: 0,
      annualConductedSameMonth: 0,
      annualNextMonthSpillover: 0,
    };
    const mIdx = Math.max(0, Math.min(11, r.month - 1));
    existing.annualTotalLogged += 1;
    if (cls.countsAsCancelled) {
      existing.months[mIdx] += 1;
      existing.annualEffectiveCancelled += 1;
    }
    if (cls.isRescheduled && cls.isConducted && !cls.isNextMonthReschedule) {
      existing.annualConductedSameMonth += 1;
    }
    if (cls.isRescheduled && cls.isConducted && cls.isNextMonthReschedule) {
      existing.annualNextMonthSpillover += 1;
    }
    deptMatrixMap.set(r.departmentId, existing);
  }

  const yearDepartmentMatrix: CancellationDepartmentAnnualRow[] = Array.from(deptMatrixMap.values())
    .map((d) => {
      const h1 = d.months.slice(0, 6).reduce((a, b) => a + b, 0);
      const h2 = d.months.slice(6, 12).reduce((a, b) => a + b, 0);
      const trend: 'Improving' | 'Increasing' | 'Stable' =
        h2 < h1 ? 'Improving' : h2 > h1 ? 'Increasing' : 'Stable';
      return {
        rank: 0,
        departmentId: d.departmentId,
        departmentName: d.departmentName,
        monthlyEffectiveCancelled: d.months,
        annualEffectiveCancelled: d.annualEffectiveCancelled,
        annualTotalLogged: d.annualTotalLogged,
        annualConductedSameMonth: d.annualConductedSameMonth,
        annualNextMonthSpillover: d.annualNextMonthSpillover,
        trend,
      };
    })
    .sort(
      (a, b) =>
        b.annualEffectiveCancelled - a.annualEffectiveCancelled ||
        b.annualTotalLogged - a.annualTotalLogged ||
        a.departmentName.localeCompare(b.departmentName)
    )
    .map((row, idx) => ({ ...row, rank: idx + 1 }));

  return {
    year,
    yearTotalLogged: yearRecords.length,
    yearEffectiveCancelled,
    yearConductedSameMonth,
    yearNextMonthSpillover,
    yearMonthlyBreakdown,
    yearDepartmentMatrix,
    yearDepartments: aggregateDepartments(yearRecords),
    yearLecturers: aggregateLecturers(yearRecords),
    cumulativeTotalLogged: allRecords.length,
    cumulativeEffectiveCancelled,
    cumulativeConductedSameMonth,
    cumulativeNextMonthSpillover,
    cumulativeAffectedLecturers: cumLecSet.size,
    cumulativeDepartments: aggregateDepartments(allRecords),
    cumulativeLecturers: aggregateLecturers(allRecords),
    yearRecords,
  };
}

import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { LateArrivalRecord } from '../../core/types';
import type {
  AnnualReportData,
  CumulativeReportData,
  MonthComparisonReportData,
  MonthlyReportData,
} from './analyticsEngine';
import {
  formatDateDisplay,
  formatTime12h,
  getColomboTimestampLabel,
  MONTH_NAMES_SHORT,
} from './timeUtils';

const NAVY_HEX = '0F2D52';
const HEADER_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: `FF${NAVY_HEX}` },
};
const SUBHEADER_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: 'FFE2E8F0' },
};
const TOTAL_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: 'FFF1F5F9' },
};
const GREEN_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: 'FFDCFCE7' },
};
const RED_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: 'FFFEE2E2' },
};

function triggerDownloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function saveWorkbook(workbook: ExcelJS.Workbook, filename: string): Promise<void> {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownloadBlob(blob, filename);
}

function styleHeaderRow(row: ExcelJS.Row): void {
  row.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });
  row.height = 24;
}

function addBannerTitle(
  sheet: ExcelJS.Worksheet,
  title: string,
  subtitle: string,
  colSpan: number
): void {
  sheet.addRow([title]);
  sheet.mergeCells(1, 1, 1, Math.max(2, colSpan));
  const titleRow = sheet.getRow(1);
  titleRow.getCell(1).font = { bold: true, size: 14, color: { argb: `FF${NAVY_HEX}` } };
  titleRow.height = 24;

  sheet.addRow([subtitle]);
  sheet.mergeCells(2, 1, 2, Math.max(2, colSpan));
  sheet.getRow(2).getCell(1).font = { size: 10, color: { argb: 'FF475569' } };
  sheet.addRow([]);
}

function addPdfHeader(doc: jsPDF, title: string, subtitle: string): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(15, 45, 82);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('BCAS ScheduleHub · BCAS City Campus', 14, 11);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(title, 14, 19);

  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.text(subtitle, 14, 33);
  doc.text(`Generated: ${getColomboTimestampLabel()} (Asia/Colombo)`, pageWidth - 14, 33, {
    align: 'right',
  });
}

function addPdfPageNumbers(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `BCAS City Campus – Schedule Management System · Page ${i} of ${totalPages}`,
      pw / 2,
      ph - 8,
      { align: 'center' }
    );
  }
}

// =============================================================================
// 1. MONTHLY REPORT EXPORTS
// =============================================================================
export async function exportMonthlyExcel(data: MonthlyReportData): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'BCAS ScheduleHub';

  // Sheet 1: Monthly Summary
  const summarySheet = wb.addWorksheet('Monthly Summary');
  addBannerTitle(
    summarySheet,
    `BCAS ScheduleHub — Monthly Late Arrival Report (${data.monthLabel})`,
    `Generated: ${getColomboTimestampLabel()} (Asia/Colombo)`,
    3
  );
  const sumHdr = summarySheet.addRow(['Metric', 'Value']);
  styleHeaderRow(sumHdr);
  summarySheet.addRow(['Reporting Month', data.monthLabel]);
  summarySheet.addRow(['Total Late-Arrival Records', data.totalRecords]);
  summarySheet.addRow(['Total Late Minutes', data.totalLateMinutes]);
  summarySheet.addRow(['Average Late Minutes', data.averageLateMinutes]);
  summarySheet.addRow(['Total Affected Lecturers', data.totalAffectedLecturers]);
  summarySheet.columns = [{ width: 34 }, { width: 24 }];

  // Sheet 2: Department-wise Summary
  const deptSheet = wb.addWorksheet('Department Summary');
  addBannerTitle(
    deptSheet,
    `Department-wise Late Arrival Summary — ${data.monthLabel}`,
    'BCAS City Campus · Colombo',
    5
  );
  const deptHdr = deptSheet.addRow([
    'Department',
    'Total Records',
    'Total Late Minutes',
    'Average Late Minutes',
    'Affected Lecturers',
  ]);
  styleHeaderRow(deptHdr);
  for (const d of data.departments) {
    deptSheet.addRow([
      d.departmentName,
      d.recordCount,
      d.totalLateMinutes,
      d.averageLateMinutes,
      d.affectedLecturersCount,
    ]);
  }
  const deptTotal = deptSheet.addRow([
    'TOTAL',
    data.totalRecords,
    data.totalLateMinutes,
    data.averageLateMinutes,
    data.totalAffectedLecturers,
  ]);
  deptTotal.eachCell((c) => {
    c.fill = TOTAL_FILL;
    c.font = { bold: true };
  });
  deptSheet.autoFilter = 'A4:E4';
  deptSheet.columns = [
    { width: 34 },
    { width: 16 },
    { width: 20 },
    { width: 22 },
    { width: 20 },
  ];

  // Sheet 3: Frequently Late Lecturers
  const lecSheet = wb.addWorksheet('Frequently Late Lecturers');
  addBannerTitle(
    lecSheet,
    `Frequently Late Lecturers — ${data.monthLabel}`,
    'Ranked by total late minutes and incident frequency',
    7
  );
  const lecHdr = lecSheet.addRow([
    'Rank',
    'Staff Code',
    'Lecturer Name',
    'Department',
    'Late Count',
    'Total Late Minutes',
    'Avg Late (min)',
    'Affected Batches',
  ]);
  styleHeaderRow(lecHdr);
  data.frequentlyLateLecturers.forEach((l, idx) => {
    lecSheet.addRow([
      idx + 1,
      l.lecturerCode,
      l.lecturerName,
      l.departmentName,
      l.recordCount,
      l.totalLateMinutes,
      l.averageLateMinutes,
      l.affectedBatchesCount,
    ]);
  });
  lecSheet.autoFilter = 'A4:H4';
  lecSheet.columns = [
    { width: 8 },
    { width: 14 },
    { width: 28 },
    { width: 30 },
    { width: 14 },
    { width: 18 },
    { width: 16 },
    { width: 16 },
  ];

  // Sheet 4: Detailed Records (with Department-wise grouping headers)
  const detSheet = wb.addWorksheet('Detailed Records');
  addBannerTitle(
    detSheet,
    `Detailed Late Arrival Records — ${data.monthLabel}`,
    'Grouped by Department · Asia/Colombo Timezone',
    9
  );
  const detHdr = detSheet.addRow([
    'Date',
    'Department',
    'Staff Code',
    'Lecturer Name',
    'Batch Number',
    'Scheduled Start',
    'Scheduled End',
    'Actual Start',
    'Late Minutes',
    'Reason',
  ]);
  styleHeaderRow(detHdr);

  const grouped = new Map<string, LateArrivalRecord[]>();
  for (const r of data.detailedRecords) {
    const arr = grouped.get(r.departmentName) || [];
    arr.push(r);
    grouped.set(r.departmentName, arr);
  }

  for (const [deptName, recs] of Array.from(grouped.entries()).sort((a, b) =>
    a[0].localeCompare(b[0])
  )) {
    const subRow = detSheet.addRow([`Department: ${deptName} (${recs.length} records)`]);
    subRow.eachCell((c) => {
      c.fill = SUBHEADER_FILL;
      c.font = { bold: true, size: 10 };
    });
    for (const r of recs) {
      detSheet.addRow([
        formatDateDisplay(r.date),
        r.departmentName,
        r.lecturerCode,
        r.lecturerName,
        r.batchNumber,
        formatTime12h(r.scheduledStartTime),
        formatTime12h(r.scheduledEndTime),
        formatTime12h(r.actualStartTime),
        r.lateMinutes,
        r.reason,
      ]);
    }
  }
  detSheet.autoFilter = 'A4:J4';
  detSheet.columns = [
    { width: 14 },
    { width: 28 },
    { width: 12 },
    { width: 24 },
    { width: 18 },
    { width: 15 },
    { width: 15 },
    { width: 15 },
    { width: 14 },
    { width: 38 },
  ];

  await saveWorkbook(wb, `BCAS_Monthly_Late_Report_${data.yearMonth}.xlsx`);
}

export function exportMonthlyPdf(data: MonthlyReportData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  addPdfHeader(
    doc,
    `Monthly Late Arrival Report — ${data.monthLabel}`,
    `Total Incidents: ${data.totalRecords} · Total Late Minutes: ${data.totalLateMinutes} · Affected Lecturers: ${data.totalAffectedLecturers}`
  );

  autoTable(doc, {
    startY: 38,
    head: [['Department', 'Records', 'Total Late (min)', 'Avg Late (min)', 'Affected Lecturers']],
    body: data.departments.map((d) => [
      d.departmentName,
      d.recordCount,
      d.totalLateMinutes,
      d.averageLateMinutes,
      d.affectedLecturersCount,
    ]),
    headStyles: { fillColor: [15, 45, 82] },
    styles: { fontSize: 8.5 },
  });

  const afterDeptY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 45, 82);
  doc.text('Frequently Late Lecturers', 14, afterDeptY);

  autoTable(doc, {
    startY: afterDeptY + 3,
    head: [['#', 'Lecturer', 'Department', 'Count', 'Total Min', 'Avg Min', 'Batches']],
    body: data.frequentlyLateLecturers.map((l, i) => [
      i + 1,
      `${l.lecturerName} (${l.lecturerCode})`,
      l.departmentName,
      l.recordCount,
      l.totalLateMinutes,
      l.averageLateMinutes,
      l.affectedBatchesCount,
    ]),
    headStyles: { fillColor: [15, 45, 82] },
    styles: { fontSize: 8 },
  });

  const afterLecY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 45, 82);
  doc.text('Detailed Late Arrival Records', 14, afterLecY);

  autoTable(doc, {
    startY: afterLecY + 3,
    head: [['Date', 'Lecturer', 'Department', 'Batch', 'Sched.', 'Actual', 'Late', 'Reason']],
    body: data.detailedRecords.map((r) => [
      r.date,
      r.lecturerName,
      r.departmentName,
      r.batchNumber,
      `${r.scheduledStartTime}-${r.scheduledEndTime}`,
      r.actualStartTime,
      `${r.lateMinutes}m`,
      r.reason,
    ]),
    headStyles: { fillColor: [15, 45, 82] },
    styles: { fontSize: 7.5 },
  });

  addPdfPageNumbers(doc);
  doc.save(`BCAS_Monthly_Late_Report_${data.yearMonth}.pdf`);
}

// =============================================================================
// 2. MONTH-TO-MONTH COMPARISON EXPORTS
// =============================================================================
export async function exportComparisonExcel(data: MonthComparisonReportData): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'BCAS ScheduleHub';

  // Sheet 1: Overall Summary
  const sumSheet = wb.addWorksheet('Overall Summary');
  addBannerTitle(
    sumSheet,
    `Month-to-Month Comparison: ${data.previousLabel} vs ${data.currentLabel}`,
    `Generated: ${getColomboTimestampLabel()} (Asia/Colombo)`,
    3
  );
  const sumHdr = sumSheet.addRow(['Metric', 'Value']);
  styleHeaderRow(sumHdr);
  sumSheet.addRow(['Previous Month', data.previousLabel]);
  sumSheet.addRow(['Current Month', data.currentLabel]);
  sumSheet.addRow(['Previous Month Total Records', data.previousTotalRecords]);
  sumSheet.addRow(['Current Month Total Records', data.currentTotalRecords]);
  sumSheet.addRow(['Previous Month Total Late Minutes', data.previousTotalMinutes]);
  sumSheet.addRow(['Current Month Total Late Minutes', data.currentTotalMinutes]);
  sumSheet.addRow(['Difference (Minutes)', data.differenceMinutes]);
  sumSheet.addRow([
    'Percentage Change',
    data.percentageChange === null ? 'N/A (New)' : `${data.percentageChange}%`,
  ]);
  const statusRow = sumSheet.addRow(['Overall Status', data.overallStatus]);
  statusRow.getCell(2).fill =
    data.overallStatus === 'Improved'
      ? GREEN_FILL
      : data.overallStatus === 'Deteriorated'
      ? RED_FILL
      : TOTAL_FILL;
  sumSheet.columns = [{ width: 34 }, { width: 26 }];

  // Sheet 2: Department Comparison
  const deptSheet = wb.addWorksheet('Department Comparison');
  addBannerTitle(
    deptSheet,
    `Department Comparison (${data.previousLabel} vs ${data.currentLabel})`,
    'Green = Improved · Red = Deteriorated',
    8
  );
  const dHdr = deptSheet.addRow([
    'Department',
    `${data.previousLabel} Count`,
    `${data.previousLabel} Minutes`,
    `${data.currentLabel} Count`,
    `${data.currentLabel} Minutes`,
    'Diff (min)',
    '% Change',
    'Status',
  ]);
  styleHeaderRow(dHdr);
  for (const d of data.departments) {
    const row = deptSheet.addRow([
      d.departmentName,
      d.previousCount,
      d.previousMinutes,
      d.currentCount,
      d.currentMinutes,
      d.differenceMinutes,
      d.percentageChange === null ? 'New' : `${d.percentageChange}%`,
      d.status,
    ]);
    const stCell = row.getCell(8);
    if (d.status === 'Improved') {
      stCell.fill = GREEN_FILL;
      stCell.font = { bold: true, color: { argb: 'FF166534' } };
    } else if (d.status === 'Deteriorated') {
      stCell.fill = RED_FILL;
      stCell.font = { bold: true, color: { argb: 'FF991B1B' } };
    }
  }
  deptSheet.autoFilter = 'A4:H4';
  deptSheet.columns = [
    { width: 32 },
    { width: 18 },
    { width: 20 },
    { width: 18 },
    { width: 20 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
  ];

  // Sheet 3: Lecturer Comparison
  const lecSheet = wb.addWorksheet('Lecturer Comparison');
  addBannerTitle(
    lecSheet,
    `Lecturer Comparison (${data.previousLabel} vs ${data.currentLabel})`,
    'Green = Improved · Red = Deteriorated',
    9
  );
  const lHdr = lecSheet.addRow([
    'Staff Code',
    'Lecturer Name',
    'Department',
    `${data.previousLabel} Min`,
    `${data.currentLabel} Min`,
    'Diff (min)',
    '% Change',
    'Status',
  ]);
  styleHeaderRow(lHdr);
  for (const l of data.lecturers) {
    const row = lecSheet.addRow([
      l.lecturerCode,
      l.lecturerName,
      l.departmentName,
      l.previousMinutes,
      l.currentMinutes,
      l.differenceMinutes,
      l.percentageChange === null ? 'New' : `${l.percentageChange}%`,
      l.status,
    ]);
    const stCell = row.getCell(8);
    if (l.status === 'Improved') {
      stCell.fill = GREEN_FILL;
      stCell.font = { bold: true, color: { argb: 'FF166534' } };
    } else if (l.status === 'Deteriorated') {
      stCell.fill = RED_FILL;
      stCell.font = { bold: true, color: { argb: 'FF991B1B' } };
    }
  }
  lecSheet.autoFilter = 'A4:H4';
  lecSheet.columns = [
    { width: 12 },
    { width: 26 },
    { width: 28 },
    { width: 18 },
    { width: 18 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
  ];

  // Sheet 4: Detailed Records
  const detSheet = wb.addWorksheet('Detailed Records');
  addBannerTitle(
    detSheet,
    `Combined Records (${data.previousLabel} & ${data.currentLabel})`,
    'BCAS City Campus',
    9
  );
  const detHdr = detSheet.addRow([
    'Date',
    'Month',
    'Lecturer',
    'Department',
    'Batch',
    'Scheduled',
    'Actual',
    'Late Min',
    'Reason',
  ]);
  styleHeaderRow(detHdr);
  for (const r of data.detailedRecords) {
    detSheet.addRow([
      formatDateDisplay(r.date),
      r.yearMonth,
      r.lecturerName,
      r.departmentName,
      r.batchNumber,
      `${r.scheduledStartTime}-${r.scheduledEndTime}`,
      r.actualStartTime,
      r.lateMinutes,
      r.reason,
    ]);
  }
  detSheet.autoFilter = 'A4:I4';
  detSheet.columns = [
    { width: 14 },
    { width: 12 },
    { width: 24 },
    { width: 28 },
    { width: 16 },
    { width: 16 },
    { width: 12 },
    { width: 12 },
    { width: 34 },
  ];

  await saveWorkbook(
    wb,
    `BCAS_Comparison_${data.previousYearMonth}_vs_${data.currentYearMonth}.xlsx`
  );
}

export function exportComparisonPdf(data: MonthComparisonReportData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  addPdfHeader(
    doc,
    `Comparison Report: ${data.previousLabel} vs ${data.currentLabel}`,
    `Prev: ${data.previousTotalMinutes}m · Curr: ${data.currentTotalMinutes}m · Diff: ${data.differenceMinutes > 0 ? '+' : ''}${data.differenceMinutes}m (${data.overallStatus})`
  );

  autoTable(doc, {
    startY: 38,
    head: [['Department', 'Prev Min', 'Curr Min', 'Diff (m)', '% Change', 'Status']],
    body: data.departments.map((d) => [
      d.departmentName,
      d.previousMinutes,
      d.currentMinutes,
      `${d.differenceMinutes > 0 ? '+' : ''}${d.differenceMinutes}`,
      d.percentageChange === null ? 'New' : `${d.percentageChange}%`,
      d.status,
    ]),
    headStyles: { fillColor: [15, 45, 82] },
    styles: { fontSize: 8.5 },
  });

  const afterDeptY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 45, 82);
  doc.text('Lecturer-Level Comparison', 14, afterDeptY);

  autoTable(doc, {
    startY: afterDeptY + 3,
    head: [['Lecturer', 'Department', 'Prev Min', 'Curr Min', 'Diff', '% Chg', 'Status']],
    body: data.lecturers.map((l) => [
      l.lecturerName,
      l.departmentName,
      l.previousMinutes,
      l.currentMinutes,
      `${l.differenceMinutes > 0 ? '+' : ''}${l.differenceMinutes}`,
      l.percentageChange === null ? 'New' : `${l.percentageChange}%`,
      l.status,
    ]),
    headStyles: { fillColor: [15, 45, 82] },
    styles: { fontSize: 8 },
  });

  addPdfPageNumbers(doc);
  doc.save(`BCAS_Comparison_${data.previousYearMonth}_vs_${data.currentYearMonth}.pdf`);
}

// =============================================================================
// 3. ANNUAL REPORT EXPORTS
// =============================================================================
export async function exportAnnualExcel(data: AnnualReportData): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'BCAS ScheduleHub';

  const ovSheet = wb.addWorksheet('Annual Overview');
  addBannerTitle(
    ovSheet,
    `BCAS ScheduleHub — Annual Late Arrival Report (${data.year})`,
    `Generated: ${getColomboTimestampLabel()} (Asia/Colombo)`,
    2
  );
  const ovHdr = ovSheet.addRow(['Annual Metric', 'Value']);
  styleHeaderRow(ovHdr);
  ovSheet.addRow(['Reporting Year', data.year]);
  ovSheet.addRow(['Total Late-Arrival Records', data.totalRecords]);
  ovSheet.addRow(['Total Late Minutes', data.totalLateMinutes]);
  ovSheet.addRow(['Total Affected Lecturers', data.totalAffectedLecturers]);
  ovSheet.addRow(['Monthly Average Late Minutes', data.monthlyAverageLateMinutes]);
  ovSheet.addRow([
    'Highest Late-Arrival Month',
    `${data.highestLateMonthLabel} (${data.highestLateMonthMinutes} min)`,
  ]);
  ovSheet.addRow([
    'Highest Annual Late Department',
    `${data.highestLateDepartmentName} (${data.highestLateDepartmentMinutes} min)`,
  ]);
  ovSheet.columns = [{ width: 34 }, { width: 36 }];

  // Sheet 2: Department Jan-Dec
  const dSheet = wb.addWorksheet('Department Annual Analysis');
  addBannerTitle(
    dSheet,
    `Department-wise Monthly Breakdown (${data.year})`,
    'January through December late minutes',
    17
  );
  const dHdr = dSheet.addRow([
    'Rank',
    'Department',
    ...MONTH_NAMES_SHORT,
    'Annual Total',
    'Count',
    'Monthly Avg',
    'Trend',
  ]);
  styleHeaderRow(dHdr);
  for (const d of data.departments) {
    dSheet.addRow([
      d.rank,
      d.departmentName,
      ...d.monthlyMinutes,
      d.annualTotalMinutes,
      d.annualCount,
      d.monthlyAverage,
      d.trend,
    ]);
  }
  dSheet.autoFilter = 'A4:R4';
  dSheet.columns = [
    { width: 7 },
    { width: 28 },
    ...Array.from({ length: 12 }, () => ({ width: 7 })),
    { width: 13 },
    { width: 9 },
    { width: 12 },
    { width: 12 },
  ];

  // Sheet 3: Lecturer Jan-Dec
  const lSheet = wb.addWorksheet('Lecturer Annual Analysis');
  addBannerTitle(
    lSheet,
    `Lecturer-wise Annual Breakdown (${data.year})`,
    'Ranked by total annual late minutes',
    18
  );
  const lHdr = lSheet.addRow([
    'Rank',
    'Code',
    'Lecturer',
    'Department',
    ...MONTH_NAMES_SHORT,
    'Total Min',
    'Count',
    'Active Months',
  ]);
  styleHeaderRow(lHdr);
  for (const l of data.lecturers) {
    lSheet.addRow([
      l.rank,
      l.lecturerCode,
      l.lecturerName,
      l.departmentName,
      ...l.monthlyMinutes,
      l.annualTotalMinutes,
      l.annualCount,
      l.activeMonthsCount,
    ]);
  }
  lSheet.autoFilter = 'A4:S4';
  lSheet.columns = [
    { width: 7 },
    { width: 11 },
    { width: 24 },
    { width: 24 },
    ...Array.from({ length: 12 }, () => ({ width: 7 })),
    { width: 11 },
    { width: 9 },
    { width: 13 },
  ];

  // Sheet 4: Detailed Records
  const detSheet = wb.addWorksheet('Annual Detailed Records');
  addBannerTitle(detSheet, `All Late Arrival Records — ${data.year}`, 'BCAS City Campus', 9);
  const detHdr = detSheet.addRow([
    'Date',
    'Department',
    'Code',
    'Lecturer',
    'Batch',
    'Sched Start',
    'Sched End',
    'Actual Start',
    'Late Min',
    'Reason',
  ]);
  styleHeaderRow(detHdr);
  for (const r of data.detailedRecords) {
    detSheet.addRow([
      formatDateDisplay(r.date),
      r.departmentName,
      r.lecturerCode,
      r.lecturerName,
      r.batchNumber,
      r.scheduledStartTime,
      r.scheduledEndTime,
      r.actualStartTime,
      r.lateMinutes,
      r.reason,
    ]);
  }
  detSheet.autoFilter = 'A4:J4';

  await saveWorkbook(wb, `BCAS_Annual_Late_Report_${data.year}.xlsx`);
}

export function exportAnnualPdf(data: AnnualReportData): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  addPdfHeader(
    doc,
    `Annual Late Arrival Report — ${data.year}`,
    `Total Incidents: ${data.totalRecords} · Total Late Minutes: ${data.totalLateMinutes} · Peak Month: ${data.highestLateMonthLabel}`
  );

  autoTable(doc, {
    startY: 38,
    head: [['Rank', 'Department', ...MONTH_NAMES_SHORT, 'Total', 'Count', 'Avg/Mo', 'Trend']],
    body: data.departments.map((d) => [
      d.rank,
      d.departmentName,
      ...d.monthlyMinutes,
      d.annualTotalMinutes,
      d.annualCount,
      d.monthlyAverage,
      d.trend,
    ]),
    headStyles: { fillColor: [15, 45, 82] },
    styles: { fontSize: 7 },
  });

  const nextY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 45, 82);
  doc.text('Top Lecturer Annual Analysis', 14, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    head: [['Rank', 'Lecturer', 'Department', ...MONTH_NAMES_SHORT, 'Total', 'Cnt', 'Months']],
    body: data.lecturers.slice(0, 35).map((l) => [
      l.rank,
      l.lecturerName,
      l.departmentName,
      ...l.monthlyMinutes,
      l.annualTotalMinutes,
      l.annualCount,
      l.activeMonthsCount,
    ]),
    headStyles: { fillColor: [15, 45, 82] },
    styles: { fontSize: 7 },
  });

  addPdfPageNumbers(doc);
  doc.save(`BCAS_Annual_Late_Report_${data.year}.pdf`);
}

// =============================================================================
// 4. CUMULATIVE REPORT EXPORTS
// =============================================================================
export async function exportCumulativeExcel(
  data: CumulativeReportData,
  allRecords: LateArrivalRecord[]
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'BCAS ScheduleHub';

  const sumSheet = wb.addWorksheet('Cumulative Summary');
  addBannerTitle(
    sumSheet,
    'BCAS ScheduleHub — Cumulative All-Time Report',
    `Generated: ${getColomboTimestampLabel()} (Asia/Colombo)`,
    2
  );
  const sHdr = sumSheet.addRow(['Cumulative Metric', 'Value']);
  styleHeaderRow(sHdr);
  sumSheet.addRow(['Total Late-Arrival Incidents (All Time)', data.totalIncidents]);
  sumSheet.addRow(['Total Cumulative Late Minutes', data.totalLateMinutes]);
  sumSheet.addRow(['Distinct Affected Lecturers', data.totalAffectedLecturers]);
  sumSheet.columns = [{ width: 38 }, { width: 22 }];

  const dSheet = wb.addWorksheet('Department Cumulative');
  addBannerTitle(dSheet, 'Department-wise Cumulative Totals', 'All recorded history', 5);
  const dHdr = dSheet.addRow([
    'Department',
    'Total Incidents',
    'Cumulative Late Min',
    'Average Late Min',
    'Affected Lecturers',
  ]);
  styleHeaderRow(dHdr);
  for (const d of data.departments) {
    dSheet.addRow([
      d.departmentName,
      d.recordCount,
      d.totalLateMinutes,
      d.averageLateMinutes,
      d.affectedLecturersCount,
    ]);
  }
  dSheet.autoFilter = 'A4:E4';
  dSheet.columns = [{ width: 32 }, { width: 16 }, { width: 20 }, { width: 18 }, { width: 18 }];

  const lSheet = wb.addWorksheet('Lecturer Cumulative Ranking');
  addBannerTitle(lSheet, 'Lecturer Cumulative Ranking', 'All recorded history', 8);
  const lHdr = lSheet.addRow([
    'Rank',
    'Staff Code',
    'Lecturer Name',
    'Department',
    'Cumulative Count',
    'Cumulative Late Min',
    'Avg Late Min',
    'Batches',
  ]);
  styleHeaderRow(lHdr);
  for (const l of data.lecturers) {
    lSheet.addRow([
      l.rank,
      l.lecturerCode,
      l.lecturerName,
      l.departmentName,
      l.recordCount,
      l.totalLateMinutes,
      l.averageLateMinutes,
      l.affectedBatchesCount,
    ]);
  }
  lSheet.autoFilter = 'A4:H4';
  lSheet.columns = [
    { width: 8 },
    { width: 13 },
    { width: 26 },
    { width: 28 },
    { width: 16 },
    { width: 18 },
    { width: 14 },
    { width: 12 },
  ];

  const tSheet = wb.addWorksheet('Historical Monthly Trends');
  addBannerTitle(tSheet, 'Monthly Historical Trend', 'Chronological order', 4);
  const tHdr = tSheet.addRow(['Month', 'Incidents', 'Total Late Min', 'Avg Late Min']);
  styleHeaderRow(tHdr);
  for (const m of data.monthlyHistory) {
    tSheet.addRow([m.label, m.recordCount, m.totalLateMinutes, m.averageLateMinutes]);
  }
  tSheet.columns = [{ width: 22 }, { width: 14 }, { width: 18 }, { width: 16 }];

  const allSheet = wb.addWorksheet('All Historical Records');
  addBannerTitle(allSheet, 'Complete Historical Dataset', `${allRecords.length} records`, 9);
  const aHdr = allSheet.addRow([
    'Date',
    'Department',
    'Code',
    'Lecturer',
    'Batch',
    'Sched Start',
    'Sched End',
    'Actual Start',
    'Late Min',
    'Reason',
  ]);
  styleHeaderRow(aHdr);
  for (const r of allRecords) {
    allSheet.addRow([
      r.date,
      r.departmentName,
      r.lecturerCode,
      r.lecturerName,
      r.batchNumber,
      r.scheduledStartTime,
      r.scheduledEndTime,
      r.actualStartTime,
      r.lateMinutes,
      r.reason,
    ]);
  }

  await saveWorkbook(wb, `BCAS_Cumulative_Late_Report.xlsx`);
}

export function exportCumulativePdf(data: CumulativeReportData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  addPdfHeader(
    doc,
    'Cumulative Historical Late Arrival Report',
    `All-Time Incidents: ${data.totalIncidents} · Cumulative Late Minutes: ${data.totalLateMinutes} · Affected Lecturers: ${data.totalAffectedLecturers}`
  );

  autoTable(doc, {
    startY: 38,
    head: [['Department', 'Incidents', 'Total Late Min', 'Avg Min', 'Affected Lecturers']],
    body: data.departments.map((d) => [
      d.departmentName,
      d.recordCount,
      d.totalLateMinutes,
      d.averageLateMinutes,
      d.affectedLecturersCount,
    ]),
    headStyles: { fillColor: [15, 45, 82] },
    styles: { fontSize: 8.5 },
  });

  const nextY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 45, 82);
  doc.text('Overall Cumulative Lecturer Ranking', 14, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    head: [['Rank', 'Lecturer', 'Department', 'Incidents', 'Cumulative Min', 'Avg Min']],
    body: data.lecturers.map((l) => [
      l.rank,
      `${l.lecturerName} (${l.lecturerCode})`,
      l.departmentName,
      l.recordCount,
      l.totalLateMinutes,
      l.averageLateMinutes,
    ]),
    headStyles: { fillColor: [15, 45, 82] },
    styles: { fontSize: 8 },
  });

  addPdfPageNumbers(doc);
  doc.save('BCAS_Cumulative_Late_Report.pdf');
}

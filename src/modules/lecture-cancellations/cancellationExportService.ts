import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  formatDateDisplay,
  getColomboTimestampLabel,
  MONTH_NAMES_SHORT,
} from '../late-arrivals/timeUtils';
import {
  classifyCancellationRecord,
  type CancellationAnnualCumulativeReportData,
  type CancellationComparisonReportData,
  type CancellationMonthlyReportData,
} from './cancellationAnalytics';

const NAVY_HEX = '0F2D52';
const HEADER_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: `FF${NAVY_HEX}` },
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

async function saveWorkbook(wb: ExcelJS.Workbook, filename: string): Promise<void> {
  const buffer = await wb.xlsx.writeBuffer();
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
  sheet.getRow(1).getCell(1).font = { bold: true, size: 14, color: { argb: `FF${NAVY_HEX}` } };
  sheet.getRow(1).height = 24;

  sheet.addRow([subtitle]);
  sheet.mergeCells(2, 1, 2, Math.max(2, colSpan));
  sheet.getRow(2).getCell(1).font = { size: 10, color: { argb: 'FF475569' } };
  sheet.addRow([]);
}

function addPdfHeader(doc: jsPDF, title: string, subtitle: string): void {
  const pw = doc.internal.pageSize.getWidth();
  doc.setFillColor(15, 45, 82);
  doc.rect(0, 0, pw, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('BCAS ScheduleHub · BCAS City Campus (Admin Report)', 14, 11);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(title, 14, 19);

  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.text(subtitle, 14, 33);
  doc.text(`Generated: ${getColomboTimestampLabel()} (Asia/Colombo)`, pw - 14, 33, {
    align: 'right',
  });
}

function addPdfPageNumbers(doc: jsPDF): void {
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `BCAS City Campus – Confidential Lecture Cancellation Report · Page ${i} of ${total}`,
      pw / 2,
      ph - 8,
      { align: 'center' }
    );
  }
}

export async function exportCancellationMonthlyExcel(
  data: CancellationMonthlyReportData
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'BCAS ScheduleHub';

  const summary = wb.addWorksheet('Executive Summary');
  addBannerTitle(
    summary,
    `BCAS Lecture Cancellation Monthly Report — ${data.monthLabel}`,
    `Generated ${getColomboTimestampLabel()} (Asia/Colombo)`,
    4
  );
  styleHeaderRow(summary.addRow(['Metric', 'Count', 'Notes']));
  summary.addRow(['Total Logged Events', data.totalLogged, 'All cancelled or rescheduled entries']);
  summary.addRow([
    'Effective Cancel Count',
    data.effectiveCancelled,
    'Includes Cancelled + Not Conducted + Next-Month Reschedules',
  ]);
  summary.addRow(['Direct Cancellations', data.directCancelled, 'Status = Cancelled']);
  summary.addRow([
    'Re-scheduled (Not Conducted)',
    data.rescheduledNotConducted,
    'Counted as Cancelled',
  ]);
  summary.addRow([
    'Re-scheduled (Next Month Spillover)',
    data.nextMonthSpillover,
    'Conducted in another month — counted in this month cancel count',
  ]);
  summary.addRow([
    'Re-scheduled & Conducted (Same Month)',
    data.conductedSameMonth,
    'Completed within same month (Excluded from cancel count)',
  ]);
  summary.columns = [{ width: 38 }, { width: 14 }, { width: 54 }];

  const deptSheet = wb.addWorksheet('Department Summary');
  addBannerTitle(deptSheet, `Department Breakdown — ${data.monthLabel}`, 'Ordered by Effective Cancel Count', 6);
  styleHeaderRow(
    deptSheet.addRow([
      'Department',
      'Total Logged',
      'Effective Cancelled',
      'Direct Cancel',
      'Next-Month Spillover',
      'Conducted Same Month',
    ])
  );
  for (const d of data.departments) {
    deptSheet.addRow([
      d.departmentName,
      d.totalLogged,
      d.effectiveCancelled,
      d.directCancelled,
      d.nextMonthSpillover,
      d.conductedSameMonth,
    ]);
  }
  deptSheet.columns = [{ width: 32 }, { width: 14 }, { width: 18 }, { width: 14 }, { width: 20 }, { width: 20 }];

  const regSheet = wb.addWorksheet('Detailed Register');
  addBannerTitle(regSheet, `Lecture Cancellation Register — ${data.monthLabel}`, `${data.records.length} entries`, 10);
  styleHeaderRow(
    regSheet.addRow([
      'Date',
      'Batch',
      'Department',
      'Module',
      'Lecturer',
      'Status',
      'Re-scheduled Date',
      'Conducted',
      'Counted Outcome',
      'Remark',
    ])
  );
  for (const r of data.records) {
    const cls = classifyCancellationRecord(r);
    regSheet.addRow([
      r.date,
      r.batchNumber,
      r.departmentName,
      r.moduleName,
      `${r.lecturerName} (${r.lecturerCode})`,
      r.status,
      r.status === 'Re-scheduled' ? r.rescheduledDate || '—' : '—',
      r.status === 'Re-scheduled' ? (r.rescheduledConducted ? 'Yes' : 'No') : '—',
      cls.effectiveStatusLabel,
      r.remark || '—',
    ]);
  }
  regSheet.autoFilter = 'A4:J4';
  regSheet.columns = [
    { width: 13 },
    { width: 16 },
    { width: 28 },
    { width: 28 },
    { width: 28 },
    { width: 14 },
    { width: 16 },
    { width: 11 },
    { width: 32 },
    { width: 30 },
  ];

  await saveWorkbook(wb, `BCAS_Lecture_Cancellation_Monthly_${data.yearMonth}.xlsx`);
}

export function exportCancellationMonthlyPdf(data: CancellationMonthlyReportData): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  addPdfHeader(
    doc,
    `Lecture Cancellation Monthly Report — ${data.monthLabel}`,
    `Effective Cancel Count: ${data.effectiveCancelled} (Total Logged: ${data.totalLogged} · Same-Month Conducted: ${data.conductedSameMonth})`
  );

  autoTable(doc, {
    startY: 38,
    head: [
      [
        'Date',
        'Batch',
        'Department',
        'Module',
        'Lecturer',
        'Status',
        'Resched. Date',
        'Conducted',
        'Outcome',
        'Remark',
      ],
    ],
    body: data.records.map((r) => {
      const cls = classifyCancellationRecord(r);
      return [
        formatDateDisplay(r.date),
        r.batchNumber,
        r.departmentName,
        r.moduleName,
        `${r.lecturerName} (${r.lecturerCode})`,
        r.status,
        r.status === 'Re-scheduled' ? r.rescheduledDate || '—' : '—',
        r.status === 'Re-scheduled' ? (r.rescheduledConducted ? 'Yes' : 'No') : '—',
        cls.countsAsCancelled ? 'Cancelled' : 'Conducted',
        r.remark || '—',
      ];
    }),
    headStyles: { fillColor: [15, 45, 82] },
    styles: { fontSize: 7.5, cellPadding: 2 },
  });

  addPdfPageNumbers(doc);
  doc.save(`BCAS_Lecture_Cancellation_Monthly_${data.yearMonth}.pdf`);
}

export async function exportCancellationComparisonExcel(
  data: CancellationComparisonReportData
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const s = wb.addWorksheet('Month Comparison');
  addBannerTitle(
    s,
    `Lecture Cancellation Comparison: ${data.previousLabel} vs ${data.currentLabel}`,
    `Generated ${getColomboTimestampLabel()} (Asia/Colombo)`,
    6
  );

  styleHeaderRow(
    s.addRow(['Department', data.previousLabel, data.currentLabel, 'Variance', '% Change', 'Trend'])
  );
  for (const d of data.departmentComparison) {
    s.addRow([
      d.departmentName,
      d.previousCancelled,
      d.currentCancelled,
      d.delta,
      d.pctChange !== null ? `${d.pctChange}%` : 'N/A',
      d.trend,
    ]);
  }
  s.columns = [{ width: 34 }, { width: 18 }, { width: 18 }, { width: 14 }, { width: 14 }, { width: 16 }];

  const lSheet = wb.addWorksheet('Lecturer Comparison');
  addBannerTitle(lSheet, `Lecturer Cancellation Comparison`, `${data.previousLabel} vs ${data.currentLabel}`, 5);
  styleHeaderRow(
    lSheet.addRow(['Code', 'Lecturer Name', 'Department', data.previousLabel, data.currentLabel, 'Variance'])
  );
  for (const l of data.lecturerComparison) {
    lSheet.addRow([
      l.lecturerCode,
      l.lecturerName,
      l.departmentName,
      l.previousCancelled,
      l.currentCancelled,
      l.delta,
    ]);
  }
  lSheet.columns = [{ width: 13 }, { width: 28 }, { width: 28 }, { width: 16 }, { width: 16 }, { width: 12 }];

  await saveWorkbook(
    wb,
    `BCAS_Lecture_Cancellation_Comparison_${data.previousYearMonth}_vs_${data.currentYearMonth}.xlsx`
  );
}

export function exportCancellationComparisonPdf(data: CancellationComparisonReportData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  addPdfHeader(
    doc,
    `Cancellation Month Comparison — ${data.previousLabel} vs ${data.currentLabel}`,
    `${data.previousLabel}: ${data.previousEffectiveCancelled} Cancel(s) -> ${data.currentLabel}: ${data.currentEffectiveCancelled} Cancel(s) (Delta: ${data.effectiveDelta >= 0 ? '+' : ''}${data.effectiveDelta})`
  );

  autoTable(doc, {
    startY: 38,
    head: [['Department', data.previousLabel, data.currentLabel, 'Variance', '% Change', 'Trend']],
    body: data.departmentComparison.map((d) => [
      d.departmentName,
      d.previousCancelled,
      d.currentCancelled,
      `${d.delta >= 0 ? '+' : ''}${d.delta}`,
      d.pctChange !== null ? `${d.pctChange}%` : 'N/A',
      d.trend,
    ]),
    headStyles: { fillColor: [15, 45, 82] },
    styles: { fontSize: 8.5 },
  });

  addPdfPageNumbers(doc);
  doc.save(
    `BCAS_Lecture_Cancellation_Comparison_${data.previousYearMonth}_vs_${data.currentYearMonth}.pdf`
  );
}

export async function exportCancellationAnnualCumulativeExcel(
  data: CancellationAnnualCumulativeReportData
): Promise<void> {
  const wb = new ExcelJS.Workbook();

  // Sheet 1: Department-wise Annual Matrix (Jan-Dec Columns)
  const deptMatrixSheet = wb.addWorksheet(`${data.year} Dept Matrix`);
  addBannerTitle(
    deptMatrixSheet,
    `Department-Wise Annual Lecture Cancellations (${data.year})`,
    `Months as Columns (Effective Cancel Count) · Generated ${getColomboTimestampLabel()} (Asia/Colombo)`,
    19
  );
  styleHeaderRow(
    deptMatrixSheet.addRow([
      '#',
      'Department',
      ...MONTH_NAMES_SHORT,
      'Effective Cancels',
      'Total Logged',
      'Next-Month Spillover',
      'Conducted Same Month',
      'Trend',
    ])
  );
  for (const d of data.yearDepartmentMatrix) {
    deptMatrixSheet.addRow([
      d.rank,
      d.departmentName,
      ...d.monthlyEffectiveCancelled,
      d.annualEffectiveCancelled,
      d.annualTotalLogged,
      d.annualNextMonthSpillover,
      d.annualConductedSameMonth,
      d.trend,
    ]);
  }
  const totalRow = deptMatrixSheet.addRow([
    '',
    'Campus Total',
    ...data.yearMonthlyBreakdown.map((m) => m.effectiveCancelled),
    data.yearEffectiveCancelled,
    data.yearTotalLogged,
    data.yearNextMonthSpillover,
    data.yearConductedSameMonth,
    '',
  ]);
  totalRow.eachCell((cell) => {
    cell.font = { bold: true, size: 10, color: { argb: `FF${NAVY_HEX}` } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  });
  deptMatrixSheet.columns = [
    { width: 6 },
    { width: 32 },
    ...MONTH_NAMES_SHORT.map(() => ({ width: 7 })),
    { width: 17 },
    { width: 14 },
    { width: 19 },
    { width: 20 },
    { width: 12 },
  ];

  // Sheet 2: Monthly Trend
  const mSheet = wb.addWorksheet(`${data.year} Monthly Trend`);
  addBannerTitle(
    mSheet,
    `BCAS Lecture Cancellation Annual & Cumulative Report (${data.year})`,
    `Year Effective Cancellations: ${data.yearEffectiveCancelled} · All-Time Cumulative Cancellations: ${data.cumulativeEffectiveCancelled}`,
    5
  );
  styleHeaderRow(
    mSheet.addRow([
      'Month',
      'Total Logged',
      'Effective Cancelled',
      'Next-Month Spillover',
      'Conducted Same Month',
    ])
  );
  for (const m of data.yearMonthlyBreakdown) {
    mSheet.addRow([
      m.label,
      m.totalLogged,
      m.effectiveCancelled,
      m.nextMonthSpillover,
      m.conductedSameMonth,
    ]);
  }
  mSheet.columns = [{ width: 14 }, { width: 16 }, { width: 20 }, { width: 22 }, { width: 22 }];

  // Sheet 3: Cumulative Lecturer Ranking
  const cSheet = wb.addWorksheet('Cumulative Lecturer Ranking');
  addBannerTitle(cSheet, 'Cumulative All-Time Lecturer Cancellations', `All recorded history (${data.cumulativeTotalLogged} events)`, 6);
  styleHeaderRow(
    cSheet.addRow([
      'Rank',
      'Staff Code',
      'Lecturer Name',
      'Department',
      'Effective Cancelled',
      'Conducted Same Month',
    ])
  );
  for (const l of data.cumulativeLecturers) {
    cSheet.addRow([
      l.rank,
      l.lecturerCode,
      l.lecturerName,
      l.departmentName,
      l.effectiveCancelled,
      l.conductedSameMonth,
    ]);
  }
  cSheet.columns = [{ width: 8 }, { width: 13 }, { width: 28 }, { width: 28 }, { width: 18 }, { width: 20 }];

  // Sheet 4: Cumulative Departments
  const dSheet = wb.addWorksheet('Cumulative Departments');
  addBannerTitle(dSheet, 'Cumulative All-Time Department Breakdown', 'Across all years', 5);
  styleHeaderRow(
    dSheet.addRow([
      'Department',
      'Total Logged',
      'Effective Cancelled',
      'Next-Month Spillover',
      'Conducted Same Month',
    ])
  );
  for (const d of data.cumulativeDepartments) {
    dSheet.addRow([
      d.departmentName,
      d.totalLogged,
      d.effectiveCancelled,
      d.nextMonthSpillover,
      d.conductedSameMonth,
    ]);
  }
  dSheet.columns = [{ width: 32 }, { width: 14 }, { width: 18 }, { width: 20 }, { width: 20 }];

  await saveWorkbook(wb, `BCAS_Lecture_Cancellation_Annual_Cumulative_${data.year}.xlsx`);
}

export function exportCancellationAnnualCumulativePdf(
  data: CancellationAnnualCumulativeReportData
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  addPdfHeader(
    doc,
    `Department-Wise Annual & Cumulative Lecture Cancellation Report (${data.year})`,
    `${data.year} Effective Cancels: ${data.yearEffectiveCancelled} · Same-Mo Conducted: ${data.yearConductedSameMonth} · All-Time Cumulative Cancels: ${data.cumulativeEffectiveCancelled}`
  );

  autoTable(doc, {
    startY: 38,
    head: [
      [
        '#',
        'Department',
        ...MONTH_NAMES_SHORT,
        'Total',
        'Logged',
        'Cond.',
        'Trend',
      ],
    ],
    body: [
      ...data.yearDepartmentMatrix.map((d) => [
        d.rank,
        d.departmentName,
        ...d.monthlyEffectiveCancelled.map((v) => (v > 0 ? v : '—')),
        d.annualEffectiveCancelled,
        d.annualTotalLogged,
        d.annualConductedSameMonth,
        d.trend,
      ]),
      [
        '',
        'Campus Total',
        ...data.yearMonthlyBreakdown.map((m) => (m.effectiveCancelled > 0 ? m.effectiveCancelled : '—')),
        data.yearEffectiveCancelled,
        data.yearTotalLogged,
        data.yearConductedSameMonth,
        '',
      ],
    ],
    headStyles: { fillColor: [15, 45, 82], fontSize: 7.5 },
    styles: { fontSize: 7.5, cellPadding: 1.8 },
  });

  const nextY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 45, 82);
  doc.text('All-Time Cumulative Department Cancellations', 14, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    head: [['Department', 'Total Logged', 'Effective Cancelled', 'Next-Month Spillover', 'Conducted Same Month']],
    body: data.cumulativeDepartments.map((d) => [
      d.departmentName,
      d.totalLogged,
      d.effectiveCancelled,
      d.nextMonthSpillover,
      d.conductedSameMonth,
    ]),
    headStyles: { fillColor: [15, 45, 82] },
    styles: { fontSize: 8 },
  });

  addPdfPageNumbers(doc);
  doc.save(`BCAS_Lecture_Cancellation_Annual_Cumulative_${data.year}.pdf`);
}

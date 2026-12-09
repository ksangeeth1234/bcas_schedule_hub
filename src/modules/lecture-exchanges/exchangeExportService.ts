import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { LectureExchangeRecord } from '../../core/types';
import { formatDateDisplay, getColomboTimestampLabel } from '../late-arrivals/timeUtils';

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

export async function exportLectureExchangesExcel(
  records: LectureExchangeRecord[],
  scopeLabel = 'All Recorded Exchanges'
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'BCAS ScheduleHub';
  wb.created = new Date();

  const sheet = wb.addWorksheet('Mutual Lecture Exchanges');
  sheet.addRow(['BCAS ScheduleHub · Mutual Lecture Exchange Report']);
  sheet.mergeCells(1, 1, 1, 9);
  const titleRow = sheet.getRow(1);
  titleRow.getCell(1).font = { bold: true, size: 14, color: { argb: `FF${NAVY_HEX}` } };
  titleRow.height = 24;

  sheet.addRow([
    `Scope: ${scopeLabel} · Records: ${records.length} · Generated: ${getColomboTimestampLabel()} (Asia/Colombo)`,
  ]);
  sheet.mergeCells(2, 1, 2, 9);
  sheet.getRow(2).getCell(1).font = { size: 10, color: { argb: 'FF475569' } };
  sheet.addRow([]);

  const headerRow = sheet.addRow([
    'Date',
    'Program',
    'Department',
    'Original Module',
    'Original Lecturer',
    'Conducted Module',
    'Acting Lecturer (Instead of Assigned)',
    'Remark',
    'Recorded By',
  ]);
  headerRow.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });
  headerRow.height = 24;

  for (const r of records) {
    sheet.addRow([
      r.date,
      r.program,
      r.departmentName,
      r.originalModule,
      `${r.originalLecturerName} (${r.originalLecturerCode})`,
      r.conductedModule,
      `${r.actingLecturerName} (${r.actingLecturerCode})`,
      r.remark || '—',
      r.createdByEmail,
    ]);
  }

  sheet.autoFilter = 'A4:I4';
  sheet.columns = [
    { width: 14 },
    { width: 24 },
    { width: 28 },
    { width: 26 },
    { width: 28 },
    { width: 26 },
    { width: 32 },
    { width: 30 },
    { width: 24 },
  ];

  // Department Summary sheet
  const deptMap = new Map<string, { name: string; count: number; originalSet: Set<string>; actingSet: Set<string> }>();
  for (const r of records) {
    const existing = deptMap.get(r.departmentId) || {
      name: r.departmentName,
      count: 0,
      originalSet: new Set<string>(),
      actingSet: new Set<string>(),
    };
    existing.count += 1;
    existing.originalSet.add(r.originalLecturerId);
    existing.actingSet.add(r.actingLecturerId);
    deptMap.set(r.departmentId, existing);
  }

  const deptSheet = wb.addWorksheet('Department Summary');
  deptSheet.addRow(['Department-Wise Mutual Lecture Exchange Summary']);
  deptSheet.mergeCells(1, 1, 1, 4);
  deptSheet.getRow(1).getCell(1).font = { bold: true, size: 14, color: { argb: `FF${NAVY_HEX}` } };
  deptSheet.addRow([`Scope: ${scopeLabel}`]);
  deptSheet.mergeCells(2, 1, 2, 4);
  deptSheet.addRow([]);

  const dHdr = deptSheet.addRow([
    'Department',
    'Total Exchanges',
    'Distinct Original Lecturers',
    'Distinct Acting Lecturers',
  ]);
  dHdr.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
  });
  dHdr.height = 22;

  for (const d of Array.from(deptMap.values()).sort((a, b) => b.count - a.count)) {
    deptSheet.addRow([d.name, d.count, d.originalSet.size, d.actingSet.size]);
  }
  deptSheet.columns = [{ width: 34 }, { width: 18 }, { width: 24 }, { width: 24 }];

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownloadBlob(blob, 'BCAS_Mutual_Lecture_Exchange_Report.xlsx');
}

export function exportLectureExchangesPdf(
  records: LectureExchangeRecord[],
  scopeLabel = 'All Recorded Exchanges'
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 45, 82);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('BCAS ScheduleHub · BCAS City Campus', 14, 11);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Mutual Lecture Exchange Report', 14, 19);

  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.text(`Scope: ${scopeLabel} · Total Exchanges: ${records.length}`, 14, 33);
  doc.text(`Generated: ${getColomboTimestampLabel()} (Asia/Colombo)`, pageWidth - 14, 33, {
    align: 'right',
  });

  autoTable(doc, {
    startY: 38,
    head: [
      [
        'Date',
        'Program',
        'Department',
        'Original Module',
        'Original Lecturer',
        'Conducted Module',
        'Acting Lecturer (Instead of Assigned)',
        'Remark',
      ],
    ],
    body: records.map((r) => [
      formatDateDisplay(r.date),
      r.program,
      r.departmentName,
      r.originalModule,
      `${r.originalLecturerName} (${r.originalLecturerCode})`,
      r.conductedModule,
      `${r.actingLecturerName} (${r.actingLecturerCode})`,
      r.remark || '—',
    ]),
    headStyles: { fillColor: [15, 45, 82] },
    styles: { fontSize: 7.5, cellPadding: 2 },
    columnStyles: {
      0: { cellWidth: 22 },
      7: { cellWidth: 38 },
    },
  });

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

  doc.save('BCAS_Mutual_Lecture_Exchange_Report.pdf');
}

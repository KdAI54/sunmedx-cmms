import type {
  Asset,
  Calibration,
  CallLog,
  CapaRecord,
  ComplianceRecord,
  NabhReadinessReport,
  PreventiveMaintenanceSchedule,
  WorkOrder,
} from '../types/cmms';
import type { ComplianceSummary } from './cmmsRules';
import {
  formatCallResponseDuration,
  formatPartsSummary,
  NABH_DISCLAIMER,
  NABH_INDICATOR_NOTE,
  NABH_INDICATOR_TITLE,
  NABH_STANDARD_TITLE,
} from './cmmsRules';
import { formatIstDate, formatIstDateTime } from './istDate';

export interface AuditBinderPayload {
  generatedAt: string;
  hospital: string;
  standard: string;
  summary: ComplianceSummary;
  nabhReport?: NabhReadinessReport;
  records: ComplianceRecord[];
  allRecords?: ComplianceRecord[];
  assets?: Asset[];
  pmEvidence: PreventiveMaintenanceSchedule[];
  closedWorkOrders: WorkOrder[];
  correctiveWorkOrders: WorkOrder[];
  calibrations: Calibration[];
  capaRecords: Array<
    CapaRecord & {
      assetName: string;
      assetSerial: string;
      woStatus: string;
    }
  >;
  technicians: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    qualification: string;
    totalWorkOrders: number;
    closedWorkOrders: number;
    validUntil: string;
  }>;
  callLogSummary?: {
    totalCalls: number;
    openCalls: number;
    unacknowledgedCount: number;
    avgResponseMinutes: number | null;
    convertedToWoCount: number;
    resolvedAtCallCount: number;
    closedCount: number;
    repeatFailureDevices: Array<{
      assetId: string;
      assetName: string;
      assetSerial: string;
      callCount: number;
    }>;
    recentCalls: CallLog[];
  };
}

const STATUS_RGB: Record<'Ready' | 'Partial' | 'Gap', [number, number, number]> = {
  Ready: [29, 158, 117],
  Partial: [217, 119, 6],
  Gap: [225, 29, 72],
};

export async function buildAuditBinderPdf(data: AuditBinderPayload, _targetStandard?: string): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;
  const generatedIst = formatIstDateTime(data.generatedAt || new Date().toISOString(), true);
  const dateOnlyIst = formatIstDate(data.generatedAt || new Date().toISOString());

  let pageNumber = 1;
  const addFooter = () => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(NABH_DISCLAIMER, margin, pageHeight - 22);
    doc.text(`Generated ${generatedIst} · Page ${pageNumber}`, pageWidth - margin, pageHeight - 22, {
      align: 'right',
    });
  };

  let y = margin;
  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 44) {
      addFooter();
      doc.addPage();
      pageNumber += 1;
      y = margin;
    }
  };

  const drawSectionHeader = (title: string, subtitle?: string) => {
    ensureSpace(48);
    doc.setFillColor(240, 253, 249);
    doc.setDrawColor(29, 158, 117);
    doc.roundedRect(margin, y, contentWidth, subtitle ? 36 : 24, 4, 4, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin + 10, y + 16);
    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(subtitle, margin + 10, y + 29);
    }
    y += subtitle ? 46 : 34;
  };

  const drawTable = (headers: string[], colWidths: number[], rows: string[][]) => {
    const rowHeaderHeight = 20;
    ensureSpace(rowHeaderHeight + 18);
    doc.setFillColor(15, 23, 42);
    doc.rect(margin, y, contentWidth, rowHeaderHeight, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(255, 255, 255);

    let x = margin + 5;
    headers.forEach((h, idx) => {
      doc.text(h, x, y + 13);
      x += colWidths[idx];
    });
    y += rowHeaderHeight;

    rows.forEach((cells, rowIdx) => {
      const wrapped = cells.map((c, idx) => doc.splitTextToSize(c || '—', colWidths[idx] - 8) as string[]);
      const maxLines = Math.max(1, ...wrapped.map((w) => w.length));
      const rowH = Math.max(18, maxLines * 10 + 8);
      ensureSpace(rowH + 4);

      if (rowIdx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, rowH, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + rowH, margin + contentWidth, y + rowH);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(30, 41, 59);
      let cx = margin + 5;
      wrapped.forEach((lines, idx) => {
        doc.text(lines, cx, y + 12);
        cx += colWidths[idx];
      });
      y += rowH;
    });
    y += 12;
  };

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 108, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(255, 255, 255);
  doc.text('NABH Evidence Pack', margin, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text('NABH 6th Edition, Medical Equipment Management evidence', margin, 60);
  doc.text(data.hospital, margin, 76);
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Generated: ${generatedIst}`, margin, 92);

  const report = data.nabhReport;
  const readyCount = report?.readyCount ?? data.records.filter((r) => r.status === 'COMPLIANT').length;
  const partialCount = report?.partialCount ?? data.records.filter((r) => r.status === 'PENDING').length;
  const gapCount = report?.gapCount ?? data.records.filter((r) => r.status === 'GAP').length;
  const totalAreas = report?.totalAreas ?? Math.max(6, data.records.length);

  y = 128;

  // Section 1: Summary
  drawSectionHeader(
    '1. Summary — Internal readiness indicator',
    `${NABH_STANDARD_TITLE} · ${NABH_INDICATOR_NOTE}`
  );

  const badgeW = (contentWidth - 20) / 3;
  const indicatorCards: Array<{ label: string; count: number; status: 'Ready' | 'Partial' | 'Gap' }> = [
    { label: 'Ready Areas', count: readyCount, status: 'Ready' },
    { label: 'Partial Areas', count: partialCount, status: 'Partial' },
    { label: 'Gap Areas', count: gapCount, status: 'Gap' },
  ];
  indicatorCards.forEach((card, idx) => {
    const bx = margin + idx * (badgeW + 10);
    const rgb = STATUS_RGB[card.status];
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(bx, y, badgeW, 50, 5, 5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`${card.label} (of ${totalAreas})`, bx + 10, y + 17);
    doc.setFontSize(17);
    doc.setTextColor(rgb[0], rgb[1], rgb[2]);
    doc.text(`${card.count}`, bx + 10, y + 39);
  });
  y += 62;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`${NABH_INDICATOR_TITLE}: ${NABH_INDICATOR_NOTE}`, margin, y);
  y += 14;

  const summaryRows = report
    ? report.areas.map((a) => [a.name, a.description, a.countLabel, a.status, a.gapSummary])
    : data.records.map((r) => [
        r.clauseName,
        r.requiredEvidence || '—',
        r.evidenceLinked || '—',
        r.status === 'COMPLIANT' ? 'Ready' : r.status === 'PENDING' ? 'Partial' : 'Gap',
        r.gapSummary || 'None',
      ]);
  drawTable(
    ['Readiness Area', 'Requirement', 'Coverage', 'Status', 'Identified Gap'],
    [108, 122, 74, 48, contentWidth - 352],
    summaryRows
  );

  // Section 2: Equipment Register
  const assetList = data.assets ?? [];
  drawSectionHeader(
    '2. Equipment Register',
    `${assetList.length} registered biomedical assets with department, criticality, and clinical status`
  );
  drawTable(
    ['Asset ID', 'Device & Model', 'Serial No.', 'Dept', 'Criticality', 'Status', 'Risk'],
    [48, 145, 76, 62, 72, 76, contentWidth - 479],
    assetList.length
      ? assetList.map((a) => [
          a.id.toUpperCase(),
          `${a.name}\n${a.make} ${a.model}`,
          a.serialNumber,
          a.departmentName || a.departmentId,
          a.criticality,
          a.status,
          String(a.riskScore),
        ])
      : [['—', 'No registered assets supplied in payload', '—', '—', '—', '—', '—']]
  );

  // Section 3: PM Completion
  drawSectionHeader(
    '3. PM Completion',
    `${data.pmEvidence.length} active preventive maintenance schedules and verification checklists`
  );
  drawTable(
    ['Schedule', 'Equipment', 'Checklist', 'Trigger', 'Next Due (IST)', 'Status'],
    [52, 138, 86, 78, 82, contentWidth - 436],
    data.pmEvidence.map((pm) => [
      pm.id.toUpperCase(),
      `${pm.assetName || pm.assetId}\n${pm.departmentName || ''}`,
      pm.checklistTemplateId,
      pm.triggerType,
      `${formatIstDate(pm.nextDueAt)} IST`,
      pm.status,
    ])
  );

  // Section 4: Calibration Certificates
  drawSectionHeader(
    '4. Calibration Certificates',
    `${data.calibrations.length} NABL traceable calibration certificates & clinical lockout verifications`
  );
  drawTable(
    ['Cert ID', 'Equipment', 'Post / Tolerance', 'Result', 'Next Due (IST)', 'Traceability'],
    [48, 128, 102, 50, 82, contentWidth - 410],
    data.calibrations.map((c) => [
      c.id.toUpperCase(),
      `${c.assetName || c.assetId}\n${c.assetSerial || ''}`,
      `${c.postReading} ${c.unit} (${c.toleranceMin}–${c.toleranceMax})`,
      c.isClinicallyBlocked ? 'LOCKED' : c.result,
      `${formatIstDate(c.nextDueAt)} IST`,
      c.labAccreditationNo || c.referenceStandard,
    ])
  );

  // Section 5: Breakdown Complaint Register (from Call Log)
  const calls = data.callLogSummary?.recentCalls ?? [];
  drawSectionHeader(
    '5. Breakdown Complaint Register',
    `Hospital equipment breakdown & service calls logged (${calls.length} records · IST timestamps)`
  );
  drawTable(
    ['CL ID', 'Received (IST)', 'Caller & Dept', 'Device & Serial', 'Complaint', 'Action / WO Ref', 'Closed (IST)'],
    [44, 72, 72, 82, 102, 78, contentWidth - 450],
    calls.length
      ? calls.map((cl) => [
          cl.id,
          formatIstDateTime(cl.receivedAt, true),
          `${cl.callerName}\n${cl.callerDepartment}`,
          `${cl.assetName || cl.assetFreeText || 'Unregistered'}${cl.assetSerial ? `\nSN: ${cl.assetSerial}` : ''}`,
          cl.complaintDescription,
          [
            cl.resolutionNote || cl.status,
            cl.linkedWorkOrderId ? `WO: ${cl.linkedWorkOrderId.toUpperCase()}` : '',
            cl.responseTimeMinutes != null ? `Resp: ${formatCallResponseDuration(cl.responseTimeMinutes)}` : '',
          ]
            .filter(Boolean)
            .join('\n'),
          cl.closedAt ? formatIstDateTime(cl.closedAt, true) : cl.status,
        ])
      : [['—', 'No breakdown calls recorded', '—', '—', '—', '—', '—']]
  );

  // Section 6: CAPA Records
  drawSectionHeader(
    '6. CAPA Records',
    `${data.capaRecords.length} documented 5-Why root-cause and effectiveness verification records`
  );
  drawTable(
    ['CAPA ID', 'WO Ref', 'Device', 'Root Cause (Why 1)', 'Corrective Action', 'Verified (IST)'],
    [52, 48, 92, 118, 128, contentWidth - 438],
    data.capaRecords.length
      ? data.capaRecords.map((cp) => [
          cp.id.toUpperCase(),
          cp.workOrderId.toUpperCase(),
          cp.assetName,
          cp.rootCauseWhy1,
          cp.correctiveAction,
          cp.effectivenessVerifiedAt
            ? `${cp.actionStatus}\n${formatIstDate(cp.effectivenessVerifiedAt)} IST`
            : cp.actionStatus,
        ])
      : [['—', '—', '—', 'No CAPA records logged', '—', '—']]
  );

  // Section 7: Corrective Work Orders
  drawSectionHeader(
    '7. Corrective Work Orders',
    `${data.correctiveWorkOrders.length} corrective maintenance records with parts, labor & sign-off`
  );
  drawTable(
    ['WO ID', 'Equipment', 'Priority', 'Status', 'Technician', 'Parts Used', 'Closed (IST)'],
    [48, 112, 52, 68, 72, 86, contentWidth - 438],
    data.correctiveWorkOrders.map((wo) => [
      wo.id.toUpperCase(),
      `${wo.assetName || wo.assetId}\n${wo.assetSerial || ''}`,
      wo.priority,
      wo.status,
      wo.assignedTo,
      formatPartsSummary(wo.partsUsed),
      wo.closedAt ? `${formatIstDate(wo.closedAt)} IST` : 'Open',
    ])
  );

  // Section 8: Staff Qualifications
  drawSectionHeader(
    '8. Staff Qualifications',
    `${data.technicians.length} active biomedical engineering, calibration & field service specialists`
  );
  drawTable(
    ['Engineer / Lead', 'Role', 'Qualification & Certification', 'WOs Closed', 'Valid Until'],
    [104, 86, 184, 64, contentWidth - 438],
    data.technicians.map((t) => [
      t.name,
      t.role.replace(/_/g, ' '),
      t.qualification,
      `${t.closedWorkOrders} / ${t.totalWorkOrders}`,
      t.validUntil,
    ])
  );

  addFooter();

  const fileName = `SunMedX_NABH_Evidence_Pack_${dateOnlyIst}.pdf`;
  doc.save(fileName);
  return fileName;
}

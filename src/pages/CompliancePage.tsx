import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  Printer,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { SkeletonTable } from '../components/ClinicalBadges';
import { useAuth } from '../context/AuthContext';
import type {
  AccreditationStandard,
  NabhReadinessArea,
  NabhReadinessReport,
  NabhReadinessStatus,
} from '../types/cmms';
import { buildAuditBinderPdf, type AuditBinderPayload } from '../utils/auditBinderPdf';
import {
  formatCallResponseDuration,
  formatPartsSummary,
  NABH_DISCLAIMER,
  NABH_INDICATOR_NOTE,
  NABH_INDICATOR_TITLE,
  NABH_STANDARD_TITLE,
} from '../utils/cmmsRules';
import { downloadCsv } from '../utils/csvExport';
import { formatIstDate, formatIstDateTime } from '../utils/istDate';

function getAreaStatusStyles(status: NabhReadinessStatus) {
  if (status === 'Gap') {
    return {
      badge:
        'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300',
      border: 'border-l-rose-500',
      bar: 'bg-rose-500',
      icon: XCircle,
      iconColor: 'text-rose-600 dark:text-rose-400',
    };
  }
  if (status === 'Partial') {
    return {
      badge:
        'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300',
      border: 'border-l-amber-500',
      bar: 'bg-amber-500',
      icon: AlertTriangle,
      iconColor: 'text-amber-600 dark:text-amber-400',
    };
  }
  return {
    badge:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
    border: 'border-l-[#1D9E75]',
    bar: 'bg-[#1D9E75]',
    icon: CheckCircle2,
    iconColor: 'text-[#1D9E75] dark:text-emerald-400',
  };
}

export const CompliancePage: React.FC<{
  mode: 'overview' | 'standard' | 'binder';
  standard?: AccreditationStandard | string;
}> = ({ mode }) => {
  const { apiFetch, navigate } = useAuth();
  const [nabhReport, setNabhReport] = useState<NabhReadinessReport | null>(null);
  const [binderData, setBinderData] = useState<AuditBinderPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const [showPackModal, setShowPackModal] = useState(false);
  const [generatingPack, setGeneratingPack] = useState(false);
  const [packProgress, setPackProgress] = useState(0);
  const [packStage, setPackStage] = useState('');
  const [generatedFileName, setGeneratedFileName] = useState<string | null>(null);
  const [lastPackPayload, setLastPackPayload] = useState<AuditBinderPayload | null>(null);
  const [inspectedArea, setInspectedArea] = useState<NabhReadinessArea | null>(null);

  const load = () => {
    setLoading(true);
    if (mode === 'binder') {
      apiFetch<AuditBinderPayload>('/compliance/binder?standard=NABH')
        .then((res) => {
          setBinderData(res);
          if (res.nabhReport) setNabhReport(res.nabhReport);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      apiFetch<{ nabhReport: NabhReadinessReport }>('/compliance/score')
        .then((res) => {
          setNabhReport(res.nabhReport);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  };

  useEffect(() => {
    load();
  }, [mode]);

  const handleGenerateEvidencePack = async () => {
    setShowPackModal(true);
    setGeneratingPack(true);
    setGeneratedFileName(null);
    setPackProgress(18);
    setPackStage('Collecting hospital equipment inventory & NABH readiness records...');

    try {
      const payload = await apiFetch<AuditBinderPayload>('/compliance/binder?standard=NABH');
      setLastPackPayload(payload);
      setPackProgress(48);
      setPackStage('Compiling PM completion logs & NABL traceable calibration certificates...');
      await new Promise((r) => setTimeout(r, 150));

      setPackProgress(78);
      setPackStage('Assembling breakdown complaint register, CAPA records & staff qualifications...');
      await new Promise((r) => setTimeout(r, 150));

      setPackProgress(94);
      setPackStage('Rendering NABH Evidence Pack PDF (IST)...');
      const fileName = await buildAuditBinderPdf(payload, 'NABH');

      setPackProgress(100);
      setPackStage(`NABH Evidence Pack ready: ${fileName}`);
      setGeneratedFileName(fileName);
    } catch (err) {
      setPackStage(err instanceof Error ? err.message : 'Failed to generate NABH Evidence Pack.');
    } finally {
      setGeneratingPack(false);
    }
  };

  if (loading) return <SkeletonTable rows={6} cols={5} />;

  // NABH Evidence Pack Online View (/compliance/binder)
  if (mode === 'binder' && binderData) {
    const report = binderData.nabhReport ?? nabhReport;
    const assetsList = binderData.assets ?? [];
    const calls = binderData.callLogSummary?.recentCalls ?? [];
    return (
      <div className="space-y-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/compliance')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Accreditation Readiness
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void buildAuditBinderPdf(binderData, 'NABH')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D9E75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#178562]"
            >
              <Download className="h-4 w-4" />
              Download NABH Evidence Pack PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Printer className="h-4 w-4" />
              Print View
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          {/* Header */}
          <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#1D9E75]">
              NABH 6th Edition, Medical Equipment Management evidence
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              NABH Evidence Pack
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-400">
              <span>{binderData.hospital}</span>
              <span className="font-mono text-xs">
                Generated: {formatIstDateTime(binderData.generatedAt, true)}
              </span>
            </div>
            {report && (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {NABH_INDICATOR_TITLE}:
                </span>
                <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono font-bold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
                  {report.readyCount} Ready
                </span>
                <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono font-bold text-amber-700 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                  {report.partialCount} Partial
                </span>
                <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono font-bold text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
                  {report.gapCount} Gap
                </span>
                <span className="text-slate-500 dark:text-slate-400">{NABH_INDICATOR_NOTE}</span>
              </div>
            )}
          </div>

          {/* 1. Summary */}
          <h2 className="mt-6 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            1. Summary ({report?.areas.length ?? 6} Readiness Areas)
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Area</th>
                  <th className="py-2 pr-3">Description</th>
                  <th className="py-2 pr-3">Coverage</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Specific Gap</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(report?.areas ?? []).map((area) => {
                  const st = getAreaStatusStyles(area.status);
                  return (
                    <tr key={area.id}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-800 dark:text-slate-100">
                        {area.name}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-500 dark:text-slate-400">{area.description}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {area.countLabel}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${st.badge}`}>
                          {area.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-600 dark:text-slate-300">{area.gapSummary}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 2. Equipment Register */}
          <h2 className="mt-8 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            2. Equipment Register ({assetsList.length})
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Asset ID</th>
                  <th className="py-2 pr-3">Device & Model</th>
                  <th className="py-2 pr-3">Serial</th>
                  <th className="py-2 pr-3">Department</th>
                  <th className="py-2 pr-3">Criticality</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {assetsList.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-3 font-mono font-semibold text-[#211D70] dark:text-amber-400">
                      {a.id.toUpperCase()}
                    </td>
                    <td className="py-2 pr-3">
                      <span className="font-medium text-slate-800 dark:text-slate-100">{a.name}</span>{' '}
                      <span className="text-slate-500">({a.make} {a.model})</span>
                    </td>
                    <td className="py-2 pr-3 font-mono">{a.serialNumber}</td>
                    <td className="py-2 pr-3">{a.departmentName || a.departmentId}</td>
                    <td className="py-2 pr-3 font-mono">{a.criticality}</td>
                    <td className="py-2 pr-3 font-mono">{a.status}</td>
                    <td className="py-2 font-mono">{a.riskScore}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 3. PM Completion */}
          <h2 className="mt-8 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            3. PM Completion ({binderData.pmEvidence.length})
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Schedule</th>
                  <th className="py-2 pr-3">Device</th>
                  <th className="py-2 pr-3">Checklist</th>
                  <th className="py-2 pr-3">Trigger</th>
                  <th className="py-2 pr-3">Next Due (IST)</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {binderData.pmEvidence.map((pm) => (
                  <tr key={pm.id}>
                    <td className="py-2 pr-3 font-mono font-semibold">{pm.id.toUpperCase()}</td>
                    <td className="py-2 pr-3 font-medium">{pm.assetName || pm.assetId}</td>
                    <td className="py-2 pr-3 font-mono">{pm.checklistTemplateId}</td>
                    <td className="py-2 pr-3">{pm.triggerType}</td>
                    <td className="py-2 pr-3 font-mono">{formatIstDate(pm.nextDueAt)}</td>
                    <td className="py-2 font-mono font-semibold">{pm.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 4. Calibration Certificates */}
          <h2 className="mt-8 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            4. Calibration Certificates ({binderData.calibrations.length})
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Cert ID</th>
                  <th className="py-2 pr-3">Device</th>
                  <th className="py-2 pr-3">Post Reading</th>
                  <th className="py-2 pr-3">Result</th>
                  <th className="py-2 pr-3">Next Due (IST)</th>
                  <th className="py-2">Traceable Standard</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {binderData.calibrations.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 pr-3 font-mono font-semibold">{c.id.toUpperCase()}</td>
                    <td className="py-2 pr-3 font-medium">{c.assetName || c.assetId}</td>
                    <td className="py-2 pr-3 font-mono">
                      {c.postReading} {c.unit} ({c.toleranceMin}–{c.toleranceMax})
                    </td>
                    <td className="py-2 pr-3 font-mono font-bold">
                      <span className={c.isClinicallyBlocked ? 'text-rose-600' : 'text-emerald-600'}>
                        {c.isClinicallyBlocked ? 'CLINICALLY LOCKED OUT' : c.result}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono">{formatIstDate(c.nextDueAt)}</td>
                    <td className="py-2 text-slate-500">{c.labAccreditationNo || c.referenceStandard}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 5. Breakdown Complaint Register */}
          <h2 className="mt-8 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            5. Breakdown Complaint Register ({calls.length})
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">CL ID</th>
                  <th className="py-2 pr-3">Received (IST)</th>
                  <th className="py-2 pr-3">Caller & Dept</th>
                  <th className="py-2 pr-3">Device & Serial</th>
                  <th className="py-2 pr-3">Complaint</th>
                  <th className="py-2 pr-3">Action / WO Ref</th>
                  <th className="py-2">Closed (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {calls.map((cl) => (
                  <tr key={cl.id}>
                    <td className="py-2 pr-3 font-mono font-bold text-[#211D70] dark:text-amber-400">
                      {cl.id}
                    </td>
                    <td className="py-2 pr-3 font-mono whitespace-nowrap">
                      {formatIstDateTime(cl.receivedAt, true)}
                    </td>
                    <td className="py-2 pr-3">
                      {cl.callerName} ({cl.callerDepartment})
                    </td>
                    <td className="py-2 pr-3">
                      {cl.assetName || cl.assetFreeText || 'Unregistered'}
                      {cl.assetSerial ? ` · ${cl.assetSerial}` : ''}
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{cl.complaintDescription}</td>
                    <td className="py-2 pr-3">
                      {cl.resolutionNote || cl.status}
                      {cl.linkedWorkOrderId ? ` (${cl.linkedWorkOrderId.toUpperCase()})` : ''}
                      {cl.responseTimeMinutes != null
                        ? ` · Resp: ${formatCallResponseDuration(cl.responseTimeMinutes)}`
                        : ''}
                    </td>
                    <td className="py-2 font-mono whitespace-nowrap">
                      {cl.closedAt ? formatIstDate(cl.closedAt) : cl.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 6. CAPA Records */}
          <h2 className="mt-8 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            6. CAPA Records ({binderData.capaRecords.length})
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">CAPA ID</th>
                  <th className="py-2 pr-3">WO Ref</th>
                  <th className="py-2 pr-3">Device</th>
                  <th className="py-2 pr-3">Root Cause (Why 1)</th>
                  <th className="py-2 pr-3">Corrective Action</th>
                  <th className="py-2">Status & Verified (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {binderData.capaRecords.map((cp) => (
                  <tr key={cp.id}>
                    <td className="py-2 pr-3 font-mono font-semibold">{cp.id.toUpperCase()}</td>
                    <td className="py-2 pr-3 font-mono">{cp.workOrderId.toUpperCase()}</td>
                    <td className="py-2 pr-3 font-medium">{cp.assetName}</td>
                    <td className="py-2 pr-3">{cp.rootCauseWhy1}</td>
                    <td className="py-2 pr-3">{cp.correctiveAction}</td>
                    <td className="py-2 font-mono">
                      {cp.actionStatus}
                      {cp.effectivenessVerifiedAt ? ` (${formatIstDate(cp.effectivenessVerifiedAt)})` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 7. Corrective Work Orders */}
          <h2 className="mt-8 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            7. Corrective Work Orders ({binderData.correctiveWorkOrders.length})
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">WO ID</th>
                  <th className="py-2 pr-3">Device</th>
                  <th className="py-2 pr-3">Priority</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Technician</th>
                  <th className="py-2 pr-3">Parts Used</th>
                  <th className="py-2">Closed (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {binderData.correctiveWorkOrders.map((wo) => (
                  <tr key={wo.id}>
                    <td className="py-2 pr-3 font-mono font-semibold">{wo.id.toUpperCase()}</td>
                    <td className="py-2 pr-3">{wo.assetName}</td>
                    <td className="py-2 pr-3 font-mono">{wo.priority}</td>
                    <td className="py-2 pr-3 font-mono">{wo.status}</td>
                    <td className="py-2 pr-3">{wo.assignedTo}</td>
                    <td className="py-2 pr-3">{formatPartsSummary(wo.partsUsed)}</td>
                    <td className="py-2 font-mono">{wo.closedAt ? formatIstDate(wo.closedAt) : 'Open'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 8. Staff Qualifications */}
          <h2 className="mt-8 font-display text-base font-bold text-slate-900 dark:text-slate-100">
            8. Staff Qualifications ({binderData.technicians.length})
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Engineer / Specialist</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Qualification & Certification</th>
                  <th className="py-2 pr-3">WOs Closed</th>
                  <th className="py-2">Valid Until</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {binderData.technicians.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2 pr-3 font-medium">{t.name}</td>
                    <td className="py-2 pr-3 font-mono">{t.role.replace(/_/g, ' ')}</td>
                    <td className="py-2 pr-3">{t.qualification}</td>
                    <td className="py-2 pr-3 font-mono">
                      {t.closedWorkOrders} / {t.totalWorkOrders}
                    </td>
                    <td className="py-2 font-mono">{t.validUntil}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {NABH_DISCLAIMER}
          </p>
        </div>
      </div>
    );
  }

  // Accreditation Readiness Overview (ONE NABH view split into 6 areas)
  const report = nabhReport;
  const readyCount = report?.readyCount ?? 0;
  const partialCount = report?.partialCount ?? 0;
  const gapCount = report?.gapCount ?? 0;
  const totalAreas = report?.totalAreas ?? 6;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#1D9E75]">
            {NABH_STANDARD_TITLE}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Accreditation Readiness
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Self-assessment across medical equipment inventory, preventive maintenance, calibration, breakdown handling, CAPA, and staff competency.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!report) return;
              const exportedAtIst = formatIstDateTime(new Date().toISOString(), true);
              downloadCsv(
                `sunmedx-nabh-readiness-${formatIstDate(new Date().toISOString())}.csv`,
                ['Readiness Area', 'Description', 'Status', 'Coverage', 'Specific Gap', 'Exported At (IST)'],
                report.areas.map((a) => [
                  a.name,
                  a.description,
                  a.status,
                  a.countLabel,
                  a.gapSummary,
                  exportedAtIst,
                ])
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV (IST)
          </button>
          <button
            type="button"
            onClick={() => navigate('/compliance/binder')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Preview NABH Evidence Pack
          </button>
          <button
            type="button"
            data-testid="generate-audit-binder-btn"
            onClick={() => void handleGenerateEvidencePack()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1D9E75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#178562]"
          >
            <FileCheck2 className="h-4 w-4" />
            Generate NABH Evidence Pack
          </button>
        </div>
      </div>

      {/* Internal readiness indicator */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#1D9E75]" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                {NABH_INDICATOR_TITLE}
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {NABH_INDICATOR_NOTE}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {NABH_STANDARD_TITLE} · Live status derived from equipment, PM, calibration, call log, CAPA & technician records.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:min-w-[340px]">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-center dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <p className="font-mono text-2xl font-bold text-[#1D9E75] tabular-nums dark:text-emerald-400">
                {readyCount}
              </p>
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">Ready</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-center dark:border-amber-900/60 dark:bg-amber-950/30">
              <p className="font-mono text-2xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
                {partialCount}
              </p>
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">Partial</p>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-center dark:border-rose-900/60 dark:bg-rose-950/30">
              <p className="font-mono text-2xl font-bold text-rose-600 tabular-nums dark:text-rose-400">
                {gapCount}
              </p>
              <p className="text-xs font-semibold text-rose-800 dark:text-rose-300">Gap</p>
            </div>
          </div>
        </div>

        {/* Visual Area Strip (no percentage) */}
        <div className="mt-5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="bg-[#1D9E75] transition-all"
            style={{ width: `${(readyCount / Math.max(1, totalAreas)) * 100}%` }}
            title={`Ready: ${readyCount} of ${totalAreas}`}
          />
          <div
            className="bg-amber-500 transition-all"
            style={{ width: `${(partialCount / Math.max(1, totalAreas)) * 100}%` }}
            title={`Partial: ${partialCount} of ${totalAreas}`}
          />
          <div
            className="bg-rose-500 transition-all"
            style={{ width: `${(gapCount / Math.max(1, totalAreas)) * 100}%` }}
            title={`Gap: ${gapCount} of ${totalAreas}`}
          />
        </div>
      </div>

      {/* 6 NABH Readiness Areas */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {(report?.areas ?? []).map((area) => {
          const st = getAreaStatusStyles(area.status);
          const StatusIcon = st.icon;
          const progressWidth =
            area.totalCount > 0 ? Math.min(100, Math.round((area.linkedCount / area.totalCount) * 100)) : 0;
          return (
            <div
              key={area.id}
              data-testid={`nabh-area-${area.key}`}
              className={`flex flex-col justify-between rounded-xl border border-slate-200 border-l-4 ${st.border} bg-white p-5 transition-shadow hover:shadow-sm dark:border-slate-800 dark:bg-slate-900`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                      {area.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{area.description}</p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold ${st.badge}`}
                  >
                    <StatusIcon className={`h-3.5 w-3.5 ${st.iconColor}`} />
                    {area.status}
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {area.countLabel}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Checked {formatIstDateTime(area.lastCheckedAt, true)}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className={`h-full rounded-full ${st.bar}`} style={{ width: `${progressWidth}%` }} />
                </div>

                <div className="mt-4 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-800/60">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {area.gapItems.length > 0 ? 'Specific gap: ' : 'Status note: '}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">{area.gapSummary}</span>
                  {area.gapItems.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {area.gapItems.map((item) =>
                        item.linkPath ? (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => navigate(item.linkPath!)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-[#211D70] hover:border-[#211D70] dark:border-slate-700 dark:bg-slate-900 dark:text-amber-400"
                          >
                            {item.label} →
                          </button>
                        ) : (
                          <span
                            key={item.label}
                            className="inline-flex rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          >
                            {item.label}
                          </span>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">
                  {area.evidenceWorkOrderIds.length +
                    area.evidenceCalibrationIds.length +
                    area.evidenceCallLogIds.length}{' '}
                  linked records
                </span>
                <button
                  type="button"
                  onClick={() => setInspectedArea(area)}
                  className="font-semibold text-[#1D9E75] hover:underline"
                >
                  Inspect Evidence →
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Disclaimer */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
        {NABH_DISCLAIMER}
      </div>

      {/* Area Evidence Drawer Modal */}
      {inspectedArea && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setInspectedArea(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <span className="font-mono text-xs font-semibold text-[#1D9E75]">
                  NABH 6th Edition · {inspectedArea.countLabel}
                </span>
                <h2 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  {inspectedArea.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">{inspectedArea.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedArea(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                <p className="font-semibold text-slate-700 dark:text-slate-300">Gap Assessment</p>
                <p className="mt-1 text-slate-600 dark:text-slate-400">{inspectedArea.gapSummary}</p>
              </div>

              <div>
                <p className="font-semibold text-slate-700 dark:text-slate-300">
                  Linked Records & Direct Navigation
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {inspectedArea.gapItems.map((item) =>
                    item.linkPath ? (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setInspectedArea(null);
                          navigate(item.linkPath!);
                        }}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 font-mono text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
                      >
                        {item.label} →
                      </button>
                    ) : null
                  )}
                  {inspectedArea.evidenceWorkOrderIds.map((woId) => (
                    <button
                      key={woId}
                      type="button"
                      onClick={() => {
                        setInspectedArea(null);
                        navigate(`/work-orders/${woId}`);
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#1D9E75] hover:border-[#1D9E75] dark:border-slate-700 dark:bg-slate-800"
                    >
                      {woId.toUpperCase()} →
                    </button>
                  ))}
                  {inspectedArea.evidenceCalibrationIds.map((calId) => (
                    <button
                      key={calId}
                      type="button"
                      onClick={() => {
                        setInspectedArea(null);
                        navigate(`/calibration/${calId}`);
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-amber-600 hover:border-amber-500 dark:border-slate-700 dark:bg-slate-800"
                    >
                      {calId.toUpperCase()} →
                    </button>
                  ))}
                  {inspectedArea.evidenceCallLogIds.map((clId) => (
                    <button
                      key={clId}
                      type="button"
                      onClick={() => {
                        setInspectedArea(null);
                        navigate(`/call-log/${clId}`);
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#211D70] hover:border-[#211D70] dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-300"
                    >
                      {clId} →
                    </button>
                  ))}
                  {inspectedArea.key === 'inventory_logs' && (
                    <button
                      type="button"
                      onClick={() => {
                        setInspectedArea(null);
                        navigate('/assets');
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#1D9E75] hover:border-[#1D9E75] dark:border-slate-700 dark:bg-slate-800"
                    >
                      Open Equipment Register →
                    </button>
                  )}
                  {inspectedArea.key === 'staff_competency' && (
                    <button
                      type="button"
                      onClick={() => {
                        setInspectedArea(null);
                        navigate('/compliance/binder');
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#1D9E75] hover:border-[#1D9E75] dark:border-slate-700 dark:bg-slate-800"
                    >
                      View Staff Qualifications →
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* NABH Evidence Pack Export Modal */}
      {showPackModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => !generatingPack && setShowPackModal(false)}
        >
          <div
            data-testid="audit-binder-modal"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <FileCheck2 className="h-5 w-5 text-[#1D9E75]" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  NABH Evidence Pack Export
                </h2>
              </div>
              {!generatingPack && (
                <button
                  type="button"
                  onClick={() => setShowPackModal(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>{packStage}</span>
                <span className="font-mono font-bold text-[#1D9E75]">{packProgress}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-[#1D9E75] transition-all duration-300"
                  style={{ width: `${packProgress}%` }}
                />
              </div>
            </div>

            {generatedFileName && lastPackPayload && (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
                  <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                    NABH Evidence Pack Compiled & Downloaded ({formatIstDateTime(lastPackPayload.generatedAt, true)})
                  </p>
                  <p className="mt-1 font-mono text-slate-700 dark:text-slate-300">{generatedFileName}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                    <span>• Equipment Register: {lastPackPayload.assets?.length ?? 0}</span>
                    <span>• PM Schedules: {lastPackPayload.pmEvidence.length}</span>
                    <span>• Calibration Certs: {lastPackPayload.calibrations.length}</span>
                    <span>• Breakdown Calls: {lastPackPayload.callLogSummary?.recentCalls.length ?? 0}</span>
                    <span>• CAPA Records: {lastPackPayload.capaRecords.length}</span>
                    <span>• Staff Qualifications: {lastPackPayload.technicians.length}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void buildAuditBinderPdf(lastPackPayload, 'NABH')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPackModal(false);
                      navigate('/compliance/binder');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D9E75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#178562]"
                  >
                    Open Printable Pack View
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Inbox,
  KeyRound,
  Layers,
  Mail,
  MessageSquarePlus,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import { renderLeadTemplateText } from '../api/leadTemplates';
import { SkeletonTable } from '../components/ClinicalBadges';
import { useAuth } from '../context/AuthContext';
import type {
  DemoLead,
  EmailAlertStatus,
  LeadDetailResponse,
  LeadEmailTemplate,
  LeadNote,
  LeadPipelineStageConfig,
  LeadStatus,
  LeadTemplateTone,
  LeadsListResponse,
  LeadsSummary,
  UserRole,
} from '../types/cmms';
import { formatIstDate, formatIstDateTime } from '../utils/istDate';

const STAGE_ORDER: LeadStatus[] = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'DEMO_SCHEDULED',
  'CLOSED_WON',
  'ARCHIVED',
];

const STATUS_STYLE: Record<LeadStatus, string> = {
  NEW: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300',
  CONTACTED:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300',
  QUALIFIED:
    'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/50 dark:text-violet-300',
  DEMO_SCHEDULED:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300',
  CLOSED_WON:
    'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-300',
  ARCHIVED:
    'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

const STAGE_ACCENT: Record<LeadStatus, string> = {
  NEW: '#211D70',
  CONTACTED: '#D97706',
  QUALIFIED: '#7C3AED',
  DEMO_SCHEDULED: '#1D9E75',
  CLOSED_WON: '#0F766E',
  ARCHIVED: '#475569',
};

const ACCENT_SWATCHES = ['#211D70', '#D97706', '#7C3AED', '#1D9E75', '#0F766E', '#475569'];

const TONE_OPTIONS: LeadTemplateTone[] = ['Consultative', 'Executive', 'Concise', 'Technical'];

const EMAIL_STATUS_LABEL: Record<EmailAlertStatus, { label: string; className: string }> = {
  SENT: {
    label: 'Email Sent',
    className: 'text-emerald-700 dark:text-emerald-400',
  },
  PENDING: {
    label: 'Dispatching',
    className: 'text-amber-600 dark:text-amber-400',
  },
  FAILED: {
    label: 'Delivery Failed',
    className: 'text-[#D9232E] dark:text-rose-400',
  },
  SKIPPED_UNCONFIGURED: {
    label: 'Inbox Only',
    className: 'text-slate-500 dark:text-slate-400',
  },
};

const ROLE_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Visitor Roles' },
  { value: 'BME_HEAD', label: 'Biomedical Eng. Head' },
  { value: 'BIOMEDICAL_ENGINEER', label: 'Biomedical Engineer' },
  { value: 'HOSPITAL_ADMIN', label: 'Hospital Admin' },
  { value: 'QUALITY_COMPLIANCE', label: 'Quality & Compliance' },
  { value: 'CLINICAL_OPS', label: 'Clinical Operations' },
  { value: 'VENDOR_PARTNER', label: 'Vendor Partner' },
  { value: 'IT_SECURITY', label: 'Healthcare IT & Security' },
];

function formatCode(val: string): string {
  return val
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

interface DirectoryStaff {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

interface PipelineConfigResponse {
  stages: LeadPipelineStageConfig[];
  templates: LeadEmailTemplate[];
  emailConfigured: boolean;
  outboundMailConfigured: boolean;
  aiConfigured: boolean;
}

interface SendTemplateResponse extends LeadDetailResponse {
  deliveryStatus?: EmailAlertStatus;
  deliveryError?: string;
}

interface AiGenerateResponse {
  draft: {
    name: string;
    stage: LeadStatus;
    tone: LeadTemplateTone;
    subject: string;
    preheader: string;
    body: string;
    ctaLabel: string;
    accentColor: string;
    aiGenerated: boolean;
  };
}

interface LeadsInboxPageProps {
  onConvertLead?: (lead: DemoLead) => void;
  refreshToken?: number;
}

interface ToggleSwitchProps {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onToggle: () => void;
}

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ checked, disabled, label, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={onToggle}
    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-[#211D70]/30 disabled:cursor-not-allowed disabled:opacity-50 ${
      checked
        ? 'border-[#1D9E75] bg-[#1D9E75]'
        : 'border-slate-300 bg-slate-200 dark:border-[#343A68] dark:bg-[#1E234B]'
    }`}
  >
    <span
      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
        checked ? 'translate-x-4' : 'translate-x-0.5'
      }`}
    />
  </button>
);

export const LeadsInboxPage: React.FC<LeadsInboxPageProps> = ({ onConvertLead, refreshToken = 0 }) => {
  const { apiFetch, route, navigate, user } = useAuth();

  const [workspaceTab, setWorkspaceTab] = useState<'funnel' | 'templates'>('funnel');

  // Leads data
  const [leads, setLeads] = useState<DemoLead[]>([]);
  const [summary, setSummary] = useState<LeadsSummary>({
    total: 0,
    newCount: 0,
    qualifiedOrScheduledCount: 0,
    emailsSentCount: 0,
    emailConfigured: false,
    outboundMailConfigured: false,
  });
  const [staffDirectory, setStaffDirectory] = useState<DirectoryStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & multi-select
  const [statusFilter, setStatusFilter] = useState<'ALL' | LeadStatus>('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);

  // Detail pane state
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [selectedLead, setSelectedLead] = useState<DemoLead | null>(null);
  const [timeline, setTimeline] = useState<LeadNote[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const [noteInput, setNoteInput] = useState('');
  const [savingPatch, setSavingPatch] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [retryingEmail, setRetryingEmail] = useState(false);
  const [resendingCredentials, setResendingCredentials] = useState(false);
  const [issuedCredentials, setIssuedCredentials] = useState<LeadDetailResponse['demoCredentials'] | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Send-template composer on lead detail
  const [sendTemplateId, setSendTemplateId] = useState<string>('');
  const [sendSubject, setSendSubject] = useState('');
  const [sendPreheader, setSendPreheader] = useState('');
  const [sendBody, setSendBody] = useState('');
  const [sendCtaLabel, setSendCtaLabel] = useState('');
  const [sendAccentColor, setSendAccentColor] = useState('#211D70');
  const [composerPreview, setComposerPreview] = useState(true);
  const [sendingTemplate, setSendingTemplate] = useState(false);

  // Stage config & Template Library state
  const [stages, setStages] = useState<LeadPipelineStageConfig[]>([]);
  const [stagesDirty, setStagesDirty] = useState(false);
  const [savingStages, setSavingStages] = useState(false);
  const [templates, setTemplates] = useState<LeadEmailTemplate[]>([]);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [outboundMailConfigured, setOutboundMailConfigured] = useState(false);
  const [libraryStageFilter, setLibraryStageFilter] = useState<'ALL' | LeadStatus>('ALL');

  // AI & Template Builder form state
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplStage, setTplStage] = useState<LeadStatus>('NEW');
  const [tplTone, setTplTone] = useState<LeadTemplateTone>('Consultative');
  const [tplSubject, setTplSubject] = useState('');
  const [tplPreheader, setTplPreheader] = useState('');
  const [tplBody, setTplBody] = useState('');
  const [tplCtaLabel, setTplCtaLabel] = useState('Open SunMedX Demo');
  const [tplAccentColor, setTplAccentColor] = useState('#211D70');
  const [tplIsDefault, setTplIsDefault] = useState(false);
  const [tplAiGenerated, setTplAiGenerated] = useState(false);
  const [aiHospitalContext, setAiHospitalContext] = useState('');
  const [aiFocusPrompt, setAiFocusPrompt] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [builderFeedback, setBuilderFeedback] = useState<string | null>(null);
  const [builderError, setBuilderError] = useState<string | null>(null);

  // Delete confirmation modal state (lead single/bulk or template)
  const [deleteDialog, setDeleteDialog] = useState<
    | { kind: 'single_lead'; lead: DemoLead }
    | { kind: 'bulk_leads'; ids: string[] }
    | { kind: 'template'; template: LeadEmailTemplate }
    | null
  >(null);
  const [deleting, setDeleting] = useState(false);

  // Sync deep-link ?selected=demo-xxxx
  useEffect(() => {
    const qIdx = route.indexOf('?');
    if (qIdx >= 0) {
      const params = new URLSearchParams(route.slice(qIdx + 1));
      const requestedId = params.get('selected');
      if (requestedId) {
        setSelectedLeadId(requestedId);
        setWorkspaceTab('funnel');
      }
    }
  }, [route]);

  const loadPipelineConfig = useCallback(async () => {
    try {
      const res = await apiFetch<PipelineConfigResponse>('/leads/pipeline-config');
      setStages(res.stages);
      setTemplates(res.templates);
      setAiConfigured(Boolean(res.aiConfigured));
      setOutboundMailConfigured(Boolean(res.outboundMailConfigured));
      setStagesDirty(false);
    } catch {
      // Errors surfaced if leads call fails
    }
  }, [apiFetch]);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (roleFilter !== 'ALL') params.set('role', roleFilter);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      const queryStr = params.toString() ? `?${params.toString()}` : '';
      const res = await apiFetch<LeadsListResponse>(`/demo-requests${queryStr}`);
      setLeads(res.items);
      setSummary(res.summary);
      if (typeof res.summary.outboundMailConfigured === 'boolean') {
        setOutboundMailConfigured(res.summary.outboundMailConfigured);
      }
      setSelectedLeadIds((prev) => prev.filter((id) => res.items.some((item) => item.id === id)));
      setSelectedLeadId((prev) => {
        if (prev && res.items.some((item) => item.id === prev)) return prev;
        return res.items[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load leads & funnel.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, statusFilter, roleFilter, searchQuery]);

  useEffect(() => {
    loadLeads();
    loadPipelineConfig();
  }, [loadLeads, loadPipelineConfig, refreshToken]);

  useEffect(() => {
    apiFetch<DirectoryStaff[]>('/users/directory')
      .then(setStaffDirectory)
      .catch(() => {});
  }, [apiFetch]);

  const loadDetail = useCallback(
    async (id: string) => {
      setDetailLoading(true);
      setIssuedCredentials(null);
      setActionFeedback(null);
      try {
        const res = await apiFetch<LeadDetailResponse>(`/demo-requests/${encodeURIComponent(id)}`);
        setSelectedLead(res.lead);
        setTimeline(res.timeline);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load lead timeline.');
      } finally {
        setDetailLoading(false);
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    if (selectedLeadId) {
      loadDetail(selectedLeadId);
    } else {
      setSelectedLead(null);
      setTimeline([]);
    }
  }, [selectedLeadId, loadDetail]);

  const applyTemplateToComposer = useCallback((tpl: LeadEmailTemplate) => {
    setSendTemplateId(tpl.id);
    setSendSubject(tpl.subject);
    setSendPreheader(tpl.preheader);
    setSendBody(tpl.body);
    setSendCtaLabel(tpl.ctaLabel);
    setSendAccentColor(tpl.accentColor || '#211D70');
  }, []);

  // Automatically pick stage default template when selected lead changes or its stage changes
  useEffect(() => {
    if (!selectedLead || templates.length === 0) return;
    const stageCfg = stages.find((s) => s.stage === selectedLead.status);
    const preferred =
      (stageCfg?.defaultTemplateId && templates.find((t) => t.id === stageCfg.defaultTemplateId)) ||
      templates.find((t) => t.stage === selectedLead.status && t.isDefault) ||
      templates.find((t) => t.stage === selectedLead.status) ||
      templates[0];
    if (preferred) {
      applyTemplateToComposer(preferred);
    }
  }, [selectedLead?.id, selectedLead?.status, stages, templates, applyTemplateToComposer]);

  const stageLabelMap = useMemo(() => {
    const map = new Map<LeadStatus, string>();
    for (const s of stages) {
      map.set(s.stage, s.label);
    }
    return map;
  }, [stages]);

  const getStageLabel = (stage: LeadStatus) => stageLabelMap.get(stage) || formatCode(stage);

  const stageCountMap = useMemo(() => {
    const counts: Record<LeadStatus, number> = {
      NEW: summary.stageCounts?.NEW ?? 0,
      CONTACTED: summary.stageCounts?.CONTACTED ?? 0,
      QUALIFIED: summary.stageCounts?.QUALIFIED ?? 0,
      DEMO_SCHEDULED: summary.stageCounts?.DEMO_SCHEDULED ?? 0,
      CLOSED_WON: summary.stageCounts?.CLOSED_WON ?? 0,
      ARCHIVED: summary.stageCounts?.ARCHIVED ?? 0,
    };
    return counts;
  }, [summary.stageCounts]);

  const handleUpdateLead = async (patch: { status?: LeadStatus; assignedTo?: string }) => {
    if (!selectedLead) return;
    setSavingPatch(true);
    setActionFeedback(null);
    try {
      const res = await apiFetch<LeadDetailResponse>(
        `/demo-requests/${encodeURIComponent(selectedLead.id)}`,
        {
          method: 'PATCH',
          body: patch,
        }
      );
      setSelectedLead(res.lead);
      setTimeline(res.timeline);
      setLeads((prev) => prev.map((item) => (item.id === res.lead.id ? res.lead : item)));
      loadLeads();
    } catch (err) {
      setActionFeedback(err instanceof Error ? err.message : 'Failed to update lead.');
    } finally {
      setSavingPatch(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !noteInput.trim()) return;
    setSavingNote(true);
    setActionFeedback(null);
    try {
      const created = await apiFetch<LeadNote>(
        `/demo-requests/${encodeURIComponent(selectedLead.id)}/notes`,
        {
          method: 'POST',
          body: { body: noteInput.trim() },
        }
      );
      setTimeline((prev) => [created, ...prev]);
      setNoteInput('');
      setLeads((prev) =>
        prev.map((item) =>
          item.id === selectedLead.id ? { ...item, noteCount: item.noteCount + 1 } : item
        )
      );
    } catch (err) {
      setActionFeedback(err instanceof Error ? err.message : 'Unable to save follow-up note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleResendAlert = async () => {
    if (!selectedLead) return;
    setRetryingEmail(true);
    setActionFeedback(null);
    try {
      const res = await apiFetch<LeadDetailResponse>(
        `/demo-requests/${encodeURIComponent(selectedLead.id)}/resend-alert`,
        { method: 'POST' }
      );
      setSelectedLead(res.lead);
      setTimeline(res.timeline);
      setLeads((prev) => prev.map((item) => (item.id === res.lead.id ? res.lead : item)));
      setActionFeedback(
        res.lead.emailStatus === 'SENT'
          ? 'Team lead alert email dispatched.'
          : res.lead.emailError || 'Lead alert check completed.'
      );
    } catch (err) {
      setActionFeedback(err instanceof Error ? err.message : 'Unable to resend email alert.');
    } finally {
      setRetryingEmail(false);
    }
  };

  const handleResendDemoCredentials = async () => {
    if (!selectedLead) return;
    setResendingCredentials(true);
    setActionFeedback(null);
    setCopiedCreds(false);
    try {
      const res = await apiFetch<LeadDetailResponse>(
        `/demo-requests/${encodeURIComponent(selectedLead.id)}/resend-credentials`,
        { method: 'POST' }
      );
      setSelectedLead(res.lead);
      setTimeline(res.timeline);
      setLeads((prev) => prev.map((item) => (item.id === res.lead.id ? res.lead : item)));
      if (res.demoCredentials) {
        setIssuedCredentials(res.demoCredentials);
        setActionFeedback(
          res.demoCredentials.emailDispatched
            ? `Fresh 24h demo credentials emailed to ${selectedLead.workEmail}.`
            : `Fresh 24h demo credentials generated for ${res.demoCredentials.email} (copy below).`
        );
      }
    } catch (err) {
      setActionFeedback(
        err instanceof Error ? err.message : 'Unable to issue fresh demo credentials.'
      );
    } finally {
      setResendingCredentials(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!issuedCredentials) return;
    const text = [
      'SunMedX Hospital CMMS — 24h Live Demo Access',
      'Demo Portal: https://demo.sunmedx.sbs/login',
      `Login Email: ${issuedCredentials.email}`,
      `Password: ${issuedCredentials.password}`,
      `Role: ${formatCode(issuedCredentials.role)}`,
      `Valid Until: ${formatIstDateTime(issuedCredentials.expiresAt)}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      setTimeout(() => setCopiedCreds(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSendTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !sendBody.trim()) return;
    setSendingTemplate(true);
    setActionFeedback(null);
    try {
      const res = await apiFetch<SendTemplateResponse>(
        `/demo-requests/${encodeURIComponent(selectedLead.id)}/send-template`,
        {
          method: 'POST',
          body: {
            templateId: sendTemplateId || undefined,
            subject: sendSubject,
            preheader: sendPreheader,
            body: sendBody,
            ctaLabel: sendCtaLabel,
            accentColor: sendAccentColor,
          },
        }
      );
      setSelectedLead(res.lead);
      setTimeline(res.timeline);
      setLeads((prev) => prev.map((item) => (item.id === res.lead.id ? res.lead : item)));
      setActionFeedback(
        res.deliveryStatus === 'SENT'
          ? `Template email delivered to ${selectedLead.workEmail}.`
          : res.deliveryError || 'Template logged in lead timeline.'
      );
    } catch (err) {
      setActionFeedback(err instanceof Error ? err.message : 'Failed to send template email.');
    } finally {
      setSendingTemplate(false);
    }
  };

  // Multi-select checkboxes
  const allVisibleSelected =
    leads.length > 0 && leads.every((lead) => selectedLeadIds.includes(lead.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedLeadIds([]);
    } else {
      setSelectedLeadIds(leads.map((l) => l.id));
    }
  };

  const toggleRowSelection = (id: string) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Stage config toggle mutators
  const updateStageField = (
    stageKey: LeadStatus,
    patch: Partial<LeadPipelineStageConfig>
  ) => {
    setStages((prev) =>
      prev.map((s) => {
        if (s.stage !== stageKey) return s;
        return {
          ...s,
          ...patch,
          active: stageKey === 'NEW' ? true : patch.active ?? s.active,
        };
      })
    );
    setStagesDirty(true);
  };

  const handleSaveStages = async () => {
    setSavingStages(true);
    setBuilderError(null);
    setBuilderFeedback(null);
    try {
      const res = await apiFetch<{ stages: LeadPipelineStageConfig[] }>('/leads/pipeline-config', {
        method: 'PUT',
        body: { stages },
      });
      setStages(res.stages);
      setStagesDirty(false);
      setBuilderFeedback('Pipeline stage switches and automation rules saved.');
    } catch (err) {
      setBuilderError(err instanceof Error ? err.message : 'Unable to save stage settings.');
    } finally {
      setSavingStages(false);
    }
  };

  // AI & Manual Template Builder handlers
  const resetBuilder = (stageForNew: LeadStatus = 'NEW') => {
    setEditingTemplateId(null);
    setTplName('');
    setTplStage(stageForNew);
    setTplTone('Consultative');
    setTplSubject('');
    setTplPreheader('');
    setTplBody('');
    setTplCtaLabel('Open SunMedX Demo');
    setTplAccentColor(STAGE_ACCENT[stageForNew]);
    setTplIsDefault(false);
    setTplAiGenerated(false);
    setBuilderError(null);
  };

  const loadTemplateIntoBuilder = (tpl: LeadEmailTemplate) => {
    setEditingTemplateId(tpl.id);
    setTplName(tpl.name);
    setTplStage(tpl.stage);
    setTplTone(tpl.tone);
    setTplSubject(tpl.subject);
    setTplPreheader(tpl.preheader);
    setTplBody(tpl.body);
    setTplCtaLabel(tpl.ctaLabel);
    setTplAccentColor(tpl.accentColor || STAGE_ACCENT[tpl.stage]);
    setTplIsDefault(tpl.isDefault);
    setTplAiGenerated(tpl.aiGenerated);
    setBuilderError(null);
    setBuilderFeedback(null);
  };

  const handleAiGenerate = async () => {
    setGeneratingAi(true);
    setBuilderError(null);
    setBuilderFeedback(null);
    try {
      const res = await apiFetch<AiGenerateResponse>('/leads/templates/ai-generate', {
        method: 'POST',
        body: {
          stage: tplStage,
          tone: tplTone,
          hospitalContext: aiHospitalContext.trim(),
          focusPrompt: aiFocusPrompt.trim(),
        },
      });
      setEditingTemplateId(null);
      setTplName(res.draft.name);
      setTplStage(res.draft.stage);
      setTplTone(res.draft.tone);
      setTplSubject(res.draft.subject);
      setTplPreheader(res.draft.preheader);
      setTplBody(res.draft.body);
      setTplCtaLabel(res.draft.ctaLabel);
      setTplAccentColor(res.draft.accentColor);
      setTplAiGenerated(true);
      setBuilderFeedback('AI template draft ready. Review below and click Save to Template Library.');
    } catch (err) {
      setBuilderError(
        err instanceof Error ? err.message : 'Unable to generate AI template draft.'
      );
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTemplate(true);
    setBuilderError(null);
    setBuilderFeedback(null);
    try {
      if (editingTemplateId) {
        await apiFetch<{ template: LeadEmailTemplate }>(
          `/leads/templates/${encodeURIComponent(editingTemplateId)}`,
          {
            method: 'PUT',
            body: {
              name: tplName,
              stage: tplStage,
              tone: tplTone,
              subject: tplSubject,
              preheader: tplPreheader,
              body: tplBody,
              ctaLabel: tplCtaLabel,
              accentColor: tplAccentColor,
              isDefault: tplIsDefault,
            },
          }
        );
        setBuilderFeedback(`Updated "${tplName}" in Template Library.`);
      } else {
        await apiFetch<{ template: LeadEmailTemplate }>('/leads/templates', {
          method: 'POST',
          body: {
            name: tplName,
            stage: tplStage,
            tone: tplTone,
            subject: tplSubject,
            preheader: tplPreheader,
            body: tplBody,
            ctaLabel: tplCtaLabel,
            accentColor: tplAccentColor,
            isDefault: tplIsDefault,
            aiGenerated: tplAiGenerated,
          },
        });
        setBuilderFeedback(`Saved "${tplName}" to Template Library.`);
      }
      await loadPipelineConfig();
      resetBuilder(tplStage);
    } catch (err) {
      setBuilderError(err instanceof Error ? err.message : 'Unable to save template.');
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleSetDefaultTemplate = async (tpl: LeadEmailTemplate) => {
    setBuilderError(null);
    setBuilderFeedback(null);
    try {
      await apiFetch<{ template: LeadEmailTemplate }>(
        `/leads/templates/${encodeURIComponent(tpl.id)}`,
        {
          method: 'PUT',
          body: { isDefault: true, stage: tpl.stage },
        }
      );
      await loadPipelineConfig();
      setBuilderFeedback(`Set "${tpl.name}" as default for ${getStageLabel(tpl.stage)}.`);
    } catch (err) {
      setBuilderError(err instanceof Error ? err.message : 'Failed to set default template.');
    }
  };

  // Confirmed deletion handler
  const handleConfirmDelete = async () => {
    if (!deleteDialog) return;
    setDeleting(true);
    setError(null);
    setBuilderError(null);
    try {
      if (deleteDialog.kind === 'single_lead') {
        const targetId = deleteDialog.lead.id;
        await apiFetch(`/demo-requests/${encodeURIComponent(targetId)}`, { method: 'DELETE' });
        setLeads((prev) => prev.filter((l) => l.id !== targetId));
        setSelectedLeadIds((prev) => prev.filter((id) => id !== targetId));
        if (selectedLeadId === targetId) {
          setSelectedLeadId(null);
          setSelectedLead(null);
        }
        setDeleteDialog(null);
        await loadLeads();
      } else if (deleteDialog.kind === 'bulk_leads') {
        const ids = deleteDialog.ids;
        await apiFetch('/demo-requests/bulk-delete', {
          method: 'POST',
          body: { ids },
        });
        setSelectedLeadIds([]);
        if (selectedLeadId && ids.includes(selectedLeadId)) {
          setSelectedLeadId(null);
          setSelectedLead(null);
        }
        setDeleteDialog(null);
        await loadLeads();
      } else if (deleteDialog.kind === 'template') {
        const tplId = deleteDialog.template.id;
        await apiFetch(`/leads/templates/${encodeURIComponent(tplId)}`, { method: 'DELETE' });
        if (editingTemplateId === tplId) resetBuilder(tplStage);
        setDeleteDialog(null);
        await loadPipelineConfig();
        setBuilderFeedback(`Deleted template "${deleteDialog.template.name}".`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Delete action failed.';
      if (deleteDialog.kind === 'template') {
        setBuilderError(msg);
      } else {
        setError(msg);
      }
      setDeleteDialog(null);
    } finally {
      setDeleting(false);
    }
  };

  const sampleLeadForPreview = useMemo<
    Pick<DemoLead, 'id' | 'fullName' | 'organization' | 'role' | 'fleetSize' | 'workEmail'>
  >(
    () =>
      selectedLead || {
        id: 'DEMO-SAMPLE',
        fullName: 'Dr. Ananya Rao',
        organization: 'Apollo Care Hospital',
        role: 'BME_HEAD',
        fleetSize: '100_500',
        workEmail: 'ananya@apollocare.org',
      },
    [selectedLead]
  );

  const visibleLibraryTemplates = useMemo(
    () =>
      libraryStageFilter === 'ALL'
        ? templates
        : templates.filter((t) => t.stage === libraryStageFilter),
    [templates, libraryStageFilter]
  );

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#211D70] dark:text-white">
            Leads &amp; Funnel
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage funnel stage activity switches, AI stage email templates, demo credentials, and lead cleanup
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-[#24284A] dark:bg-[#141836]">
            <button
              type="button"
              onClick={() => setWorkspaceTab('funnel')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                workspaceTab === 'funnel'
                  ? 'bg-[#211D70] text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1E234B]'
              }`}
            >
              <Inbox className="h-3.5 w-3.5" />
              <span>Funnel &amp; Leads</span>
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceTab('templates')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                workspaceTab === 'templates'
                  ? 'bg-[#211D70] text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1E234B]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Stage Toggles &amp; Templates</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              loadLeads();
              loadPipelineConfig();
            }}
            disabled={loading}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#211D70] hover:bg-slate-50 disabled:opacity-60 dark:border-[#24284A] dark:bg-[#141836] dark:text-slate-200 dark:hover:bg-[#1E234B]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-4 dark:divide-[#24284A] dark:border-[#24284A] dark:bg-[#141836]">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Funnel Leads</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#211D70] dark:text-white">
            {summary.total}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">New Uncontacted</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
            {summary.newCount}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Qualified / Scheduled</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {summary.qualifiedOrScheduledCount}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Saved Templates</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#1A1759] dark:text-[#FBBF24]">
            {templates.length}
          </p>
        </div>
      </div>

      {/* Email Transport Notice */}
      {!outboundMailConfigured && (
        <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              In-app capture &amp; demo password generation are active. To dispatch live template and credential emails to visitor inboxes, configure{' '}
              <span className="font-mono font-semibold">BREVO_API_KEY</span> (or{' '}
              <span className="font-mono font-semibold">RESEND_API_KEY</span>) and{' '}
              <span className="font-mono font-semibold">LEAD_ALERT_FROM_EMAIL</span> in server secrets.
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/api-docs')}
            className="shrink-0 font-semibold text-[#211D70] underline hover:text-[#D9232E] dark:text-amber-300"
          >
            View API Spec
          </button>
        </div>
      )}

      {workspaceTab === 'funnel' ? (
        <>
          {/* Interactive Pipeline Funnel Stage Bar */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {(stages.length > 0
              ? stages
              : STAGE_ORDER.map((st, idx) => ({
                  stage: st,
                  label: formatCode(st),
                  description: '',
                  active: true,
                  autoSendTemplate: false,
                  defaultTemplateId: null,
                  sortOrder: idx + 1,
                }))
            ).map((st) => {
              const isSelected = statusFilter === st.stage;
              const count = stageCountMap[st.stage] ?? 0;
              return (
                <button
                  key={st.stage}
                  type="button"
                  onClick={() =>
                    setStatusFilter((prev) => (prev === st.stage ? 'ALL' : st.stage))
                  }
                  className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-colors ${
                    isSelected
                      ? 'border-[#211D70] bg-indigo-50/70 dark:border-[#FBBF24] dark:bg-[#1E234B]'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-[#24284A] dark:bg-[#141836] dark:hover:border-[#343A68]'
                  } ${!st.active ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-[#1A1759] dark:text-slate-100">
                      {st.label}
                    </span>
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        st.active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                      title={st.active ? 'Stage Active' : 'Stage Paused'}
                    />
                  </div>
                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <span className="font-mono text-xl font-bold tabular-nums text-[#211D70] dark:text-white">
                      {count}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      {st.active ? (st.autoSendTemplate ? 'Auto-Mail' : 'Active') : 'Paused'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Filter & Search Toolbar */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-[#24284A] dark:bg-[#141836]">
                <button
                  type="button"
                  onClick={() => setStatusFilter('ALL')}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    statusFilter === 'ALL'
                      ? 'bg-[#211D70] text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1E234B]'
                  }`}
                >
                  All Stages
                </button>
                {STAGE_ORDER.map((stageKey) => (
                  <button
                    key={stageKey}
                    type="button"
                    onClick={() => setStatusFilter(stageKey)}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      statusFilter === stageKey
                        ? 'bg-[#211D70] text-white'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1E234B]'
                    }`}
                  >
                    {getStageLabel(stageKey)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <select
                aria-label="Filter leads by visitor role"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#24284A] dark:bg-[#141836] dark:text-slate-200"
              >
                {ROLE_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search hospital, contact, or email..."
                  className="w-full rounded-md border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-[#1A1759] outline-none focus:border-[#211D70] sm:w-64 dark:border-[#24284A] dark:bg-[#141836] dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {selectedLeadIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-2.5 text-xs dark:border-rose-900/70 dark:bg-rose-950/30">
              <span className="font-semibold text-[#D9232E] dark:text-rose-300">
                {selectedLeadIds.length} lead{selectedLeadIds.length > 1 ? 's' : ''} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedLeadIds([])}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2D325A] dark:bg-[#141836] dark:text-slate-200"
                >
                  Clear Selection
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteDialog({ kind: 'bulk_leads', ids: [...selectedLeadIds] })
                  }
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#D9232E] px-3 py-1 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Selected</span>
                </button>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          {/* Split Workspace: Table Left + Detail & Actions Right */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#24284A] dark:bg-[#141836] lg:col-span-7">
              {loading ? (
                <div className="p-4">
                  <SkeletonTable rows={6} cols={5} />
                </div>
              ) : leads.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                  <Inbox className="h-10 w-10 text-slate-300 dark:text-slate-600" />
                  <h2 className="mt-3 font-display text-base font-bold text-[#211D70] dark:text-white">
                    No matching leads yet
                  </h2>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Submissions from the Book a Demo and Contact form on the landing page appear
                    here for funnel tracking, template outreach, and demo credential management.
                  </p>
                  {(statusFilter !== 'ALL' || roleFilter !== 'ALL' || searchQuery.trim()) && (
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('ALL');
                        setRoleFilter('ALL');
                        setSearchQuery('');
                      }}
                      className="mt-4 rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-[#211D70] hover:bg-slate-50 dark:border-[#2D325A] dark:text-slate-200 dark:hover:bg-[#1E234B]"
                    >
                      Clear Active Filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-[#211D70] text-white">
                        <th className="w-9 px-3 py-3">
                          <input
                            type="checkbox"
                            aria-label="Select all visible leads"
                            checked={allVisibleSelected}
                            onChange={toggleSelectAllVisible}
                            className="h-3.5 w-3.5 rounded border-white/40 accent-[#D9232E]"
                          />
                        </th>
                        <th className="px-3 py-3 font-semibold">Contact &amp; Organization</th>
                        <th className="px-3 py-3 font-semibold">Role / Track</th>
                        <th className="px-3 py-3 font-semibold">Stage</th>
                        <th className="px-3 py-3 font-semibold">Received</th>
                        <th className="w-10 px-3 py-3 text-right font-semibold">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#24284A]">
                      {leads.map((lead) => {
                        const selected = lead.id === selectedLeadId;
                        const checked = selectedLeadIds.includes(lead.id);
                        return (
                          <tr
                            key={lead.id}
                            onClick={() => setSelectedLeadId(lead.id)}
                            className={`cursor-pointer transition-colors ${
                              selected
                                ? 'bg-indigo-50/80 dark:bg-[#1E234B]/80'
                                : 'hover:bg-slate-50 dark:hover:bg-[#191E42]/50'
                            }`}
                          >
                            <td
                              className="px-3 py-3"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                aria-label={`Select ${lead.fullName}`}
                                checked={checked}
                                onChange={() => toggleRowSelection(lead.id)}
                                className="h-3.5 w-3.5 rounded border-slate-300 accent-[#211D70]"
                              />
                            </td>
                            <td className="px-3 py-3">
                              <p className="font-semibold text-[#1A1759] dark:text-white">
                                {lead.fullName}
                              </p>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                {lead.organization} ·{' '}
                                <span className="font-mono text-slate-500 dark:text-slate-400">
                                  {lead.workEmail}
                                </span>
                              </p>
                            </td>
                            <td className="px-3 py-3">
                              <p className="font-medium text-slate-700 dark:text-slate-200">
                                {formatCode(lead.role)}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {formatCode(lead.preferredContact)}
                              </p>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <span
                                className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                  STATUS_STYLE[lead.status] || STATUS_STYLE.NEW
                                }`}
                              >
                                {getStageLabel(lead.status)}
                              </span>
                            </td>
                            <td className="px-3 py-3 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {formatIstDate(lead.createdAt)}
                            </td>
                            <td
                              className="px-3 py-3 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                aria-label={`Delete lead ${lead.fullName}`}
                                onClick={() => setDeleteDialog({ kind: 'single_lead', lead })}
                                className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-[#D9232E] dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Right Detail, Credentials, Template Sender & Timeline Panel */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#24284A] dark:bg-[#141836] lg:col-span-5">
              {!selectedLeadId || !selectedLead ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  {detailLoading
                    ? 'Loading lead profile...'
                    : 'Select a lead row to inspect details, send stage templates, or resend demo credentials.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#24284A]">
                  {/* Profile Header */}
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[11px] font-semibold text-[#D9232E]">
                          {selectedLead.id.toUpperCase()}
                        </p>
                        <h2 className="mt-0.5 font-display text-lg font-bold text-[#211D70] dark:text-white">
                          {selectedLead.fullName}
                        </h2>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                          <Building2 className="h-3.5 w-3.5 text-slate-400" />
                          <span>{selectedLead.organization}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            STATUS_STYLE[selectedLead.status]
                          }`}
                        >
                          {getStageLabel(selectedLead.status)}
                        </span>
                        <button
                          type="button"
                          aria-label="Delete unwanted lead"
                          onClick={() =>
                            setDeleteDialog({ kind: 'single_lead', lead: selectedLead })
                          }
                          className="rounded-md border border-rose-200 bg-rose-50 p-1.5 text-[#D9232E] hover:bg-rose-100 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-300"
                          title="Delete unwanted lead"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-2 text-xs text-slate-600 sm:grid-cols-2 dark:text-slate-300">
                      <div className="flex items-center gap-1.5 truncate">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate font-mono text-[11px]">
                          {selectedLead.workEmail}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="font-mono text-[11px]">
                          {selectedLead.phone || 'No phone provided'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        Role:{' '}
                        <strong className="text-[#1A1759] dark:text-slate-200">
                          {formatCode(selectedLead.role)}
                        </strong>
                      </span>
                      <span>
                        Fleet:{' '}
                        <strong className="text-[#1A1759] dark:text-slate-200">
                          {formatCode(selectedLead.fleetSize)}
                        </strong>
                      </span>
                      <span>
                        Track:{' '}
                        <strong className="text-[#1A1759] dark:text-slate-200">
                          {formatCode(selectedLead.preferredContact)}
                        </strong>
                      </span>
                    </div>

                    {selectedLead.notes && (
                      <div className="mt-3 rounded-md border border-slate-200 bg-[#F7F8FC] p-3 text-xs text-slate-700 dark:border-[#24284A] dark:bg-[#0D1025] dark:text-slate-300">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Visitor Scope Notes
                        </p>
                        <p className="mt-1 leading-relaxed">{selectedLead.notes}</p>
                      </div>
                    )}
                  </div>

                  {/* Pipeline Stage, Owner, Demo Credentials & Alert */}
                  <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="lead-stage-select"
                        className="block text-[11px] font-semibold text-[#1A1759] dark:text-slate-200"
                      >
                        Pipeline Stage
                      </label>
                      <select
                        id="lead-stage-select"
                        disabled={savingPatch}
                        value={selectedLead.status}
                        onChange={(e) =>
                          handleUpdateLead({ status: e.target.value as LeadStatus })
                        }
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-[#1A1759] outline-none focus:border-[#211D70] disabled:opacity-60 dark:border-[#2D325A] dark:bg-[#0D1025] dark:text-slate-100"
                      >
                        {STAGE_ORDER.map((stageKey) => {
                          const cfg = stages.find((s) => s.stage === stageKey);
                          const isActive = cfg ? cfg.active : true;
                          const isCurrent = selectedLead.status === stageKey;
                          return (
                            <option
                              key={stageKey}
                              value={stageKey}
                              disabled={!isActive && !isCurrent}
                            >
                              {getStageLabel(stageKey)}
                              {!isActive ? ' (Paused)' : ''}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="lead-owner-select"
                        className="flex items-center gap-1 text-[11px] font-semibold text-[#1A1759] dark:text-slate-200"
                      >
                        <UserCheck className="h-3 w-3" />
                        <span>Assigned Owner</span>
                      </label>
                      <select
                        id="lead-owner-select"
                        disabled={savingPatch}
                        value={selectedLead.assignedTo}
                        onChange={(e) => handleUpdateLead({ assignedTo: e.target.value })}
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-[#1A1759] outline-none focus:border-[#211D70] disabled:opacity-60 dark:border-[#2D325A] dark:bg-[#0D1025] dark:text-slate-100"
                      >
                        <option value="">Unassigned</option>
                        {staffDirectory.map((member) => (
                          <option key={member.id} value={member.name}>
                            {member.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Demo Sandbox Credentials + Resend Button */}
                    <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-[#F7F8FC] p-3 text-xs dark:border-[#24284A] dark:bg-[#0D1025]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 font-semibold text-[#211D70] dark:text-white">
                            <KeyRound className="h-3.5 w-3.5 text-[#1D9E75]" />
                            <span>Demo Workspace Credentials (24h Expiry)</span>
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-600 dark:text-slate-300">
                            {selectedLead.demoAccountEmail
                              ? selectedLead.demoAccountEmail
                              : 'No sandbox credentials generated yet'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleResendDemoCredentials}
                          disabled={resendingCredentials}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#211D70] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#181454] disabled:opacity-60"
                        >
                          <KeyRound className="h-3 w-3" />
                          <span>
                            {resendingCredentials
                              ? 'Issuing...'
                              : 'Resend Demo Credentials'}
                          </span>
                        </button>
                      </div>

                      {issuedCredentials && (
                        <div className="mt-3 rounded-md border border-emerald-200 bg-emerald-50/80 p-2.5 text-[11px] text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">
                              Fresh 24h Demo Credentials Issued
                            </span>
                            <button
                              type="button"
                              onClick={handleCopyCredentials}
                              className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#141836] dark:text-emerald-200"
                            >
                              {copiedCreds ? (
                                <>
                                  <Check className="h-3 w-3" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Copy Access</span>
                                </>
                              )}
                            </button>
                          </div>
                          <div className="mt-1.5 space-y-0.5 font-mono">
                            <p>
                              Email: <strong>{issuedCredentials.email}</strong>
                            </p>
                            <p>
                              Password: <strong>{issuedCredentials.password}</strong>
                            </p>
                            <p className="text-[10px] opacity-80">
                              Portal: https://demo.sunmedx.sbs/login · Expires{' '}
                              {formatIstDateTime(issuedCredentials.expiresAt)}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Email Delivery Status & Resend Alert */}
                    <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-[#F7F8FC] px-3 py-2 text-xs dark:border-[#24284A] dark:bg-[#0D1025]">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400">Admin Alert: </span>
                        <span
                          className={`font-semibold ${
                            EMAIL_STATUS_LABEL[selectedLead.emailStatus].className
                          }`}
                        >
                          {EMAIL_STATUS_LABEL[selectedLead.emailStatus].label}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleResendAlert}
                        disabled={retryingEmail}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#211D70] hover:bg-slate-50 disabled:opacity-60 dark:border-[#2D325A] dark:bg-[#141836] dark:text-slate-200"
                      >
                        <Send className="h-3 w-3" />
                        <span>{retryingEmail ? 'Sending...' : 'Resend Alert'}</span>
                      </button>
                    </div>

                    {selectedLead.convertedClientId ? (
                      <div className="sm:col-span-2 flex items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                        <span>
                          Provisioned Tenant:{' '}
                          <strong className="font-mono">{selectedLead.convertedClientId}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              `/super-admin/clients?clientId=${encodeURIComponent(
                                selectedLead.convertedClientId || ''
                              )}`
                            )
                          }
                          className="font-semibold text-[#211D70] underline hover:text-[#D9232E] dark:text-emerald-300"
                        >
                          Open White-Label Studio
                        </button>
                      </div>
                    ) : (
                      user?.role === 'SUPER_ADMIN' &&
                      onConvertLead && (
                        <div className="sm:col-span-2 flex items-center justify-between gap-2 rounded-md border border-indigo-200 bg-indigo-50/70 px-3 py-2.5 text-xs dark:border-[#2D325A] dark:bg-[#1A1F42]">
                          <div>
                            <p className="font-semibold text-[#211D70] dark:text-white">
                              Ready to onboard {selectedLead.organization}?
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                              Convert lead into a white-label SaaS tenant
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onConvertLead(selectedLead)}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#211D70] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#181454]"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Convert to Client</span>
                          </button>
                        </div>
                      )
                    )}

                    {actionFeedback && (
                      <p className="sm:col-span-2 text-[11px] font-medium text-[#211D70] dark:text-[#FBBF24]">
                        {actionFeedback}
                      </p>
                    )}
                  </div>

                  {/* Send Stage Template Email Composer */}
                  <div className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#211D70] dark:text-white">
                        <Mail className="h-3.5 w-3.5 text-[#D9232E]" />
                        <span>Send Stage Template Email</span>
                      </h3>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setComposerPreview((p) => !p)}
                          className="text-[11px] font-semibold text-[#211D70] underline dark:text-[#FBBF24]"
                        >
                          {composerPreview ? 'Edit Copy' : 'Live Preview'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setWorkspaceTab('templates')}
                          className="text-[11px] font-semibold text-slate-500 hover:text-[#211D70] dark:text-slate-400"
                        >
                          Open Library
                        </button>
                      </div>
                    </div>

                    <form onSubmit={handleSendTemplate} className="mt-3 space-y-2.5">
                      <div>
                        <label
                          htmlFor="lead-send-template-select"
                          className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                        >
                          Template from Library
                        </label>
                        <select
                          id="lead-send-template-select"
                          value={sendTemplateId}
                          onChange={(e) => {
                            const found = templates.find((t) => t.id === e.target.value);
                            if (found) applyTemplateToComposer(found);
                          }}
                          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#0D1025] dark:text-slate-100"
                        >
                          {templates.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                              [{getStageLabel(tpl.stage)}] {tpl.name}
                              {tpl.isDefault ? ' ★ Default' : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      {composerPreview ? (
                        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white text-xs dark:border-[#24284A] dark:bg-[#0D1025]">
                          <div
                            className="h-1 w-full"
                            style={{ backgroundColor: sendAccentColor }}
                          />
                          <div className="space-y-2 p-3">
                            <p className="font-semibold text-[#1A1759] dark:text-white">
                              Subject:{' '}
                              {renderLeadTemplateText(sendSubject, selectedLead, {
                                senderName: user?.name,
                              })}
                            </p>
                            <div className="space-y-1.5 whitespace-pre-line text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                              {renderLeadTemplateText(sendBody, selectedLead, {
                                senderName: user?.name,
                              })}
                            </div>
                            {sendCtaLabel && (
                              <div className="pt-1">
                                <span
                                  className="inline-block rounded px-2.5 py-1 text-[10px] font-semibold text-white"
                                  style={{ backgroundColor: sendAccentColor }}
                                >
                                  {sendCtaLabel}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <>
                          <input
                            type="text"
                            value={sendSubject}
                            onChange={(e) => setSendSubject(e.target.value)}
                            placeholder="Email subject (supports {{fullName}}, {{organization}})"
                            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#0D1025] dark:text-slate-100"
                          />
                          <textarea
                            rows={4}
                            value={sendBody}
                            onChange={(e) => setSendBody(e.target.value)}
                            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#0D1025] dark:text-slate-100"
                          />
                        </>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          To: {selectedLead.workEmail}
                        </span>
                        <button
                          type="submit"
                          disabled={sendingTemplate || !sendBody.trim()}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#1D9E75] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#168260] disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>
                            {sendingTemplate ? 'Sending...' : 'Send Template Email'}
                          </span>
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Follow-Up Notes & Timeline */}
                  <div className="p-5">
                    <form onSubmit={handleAddNote} className="space-y-2">
                      <label
                        htmlFor="lead-followup-note"
                        className="block text-[11px] font-semibold text-[#1A1759] dark:text-slate-200"
                      >
                        Add Follow-Up Note
                      </label>
                      <textarea
                        id="lead-followup-note"
                        rows={2}
                        maxLength={2000}
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Record call outcomes, scheduled demo dates, or NABH questions..."
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#0D1025] dark:text-slate-100"
                      />
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={savingNote || !noteInput.trim()}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#D9232E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50"
                        >
                          <MessageSquarePlus className="h-3.5 w-3.5" />
                          <span>{savingNote ? 'Saving Note...' : 'Save Note'}</span>
                        </button>
                      </div>
                    </form>

                    <div className="mt-5">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Activity &amp; Follow-Up Timeline
                      </h3>
                      <div className="mt-3 max-h-60 space-y-2.5 overflow-y-auto pr-1">
                        {timeline.length === 0 ? (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            No follow-up entries recorded yet.
                          </p>
                        ) : (
                          timeline.map((item) => (
                            <div
                              key={item.id}
                              className="rounded-md border border-slate-100 bg-[#F7F8FC]/60 p-2.5 text-xs dark:border-[#24284A] dark:bg-[#0D1025]"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-[#211D70] dark:text-indigo-200">
                                  {item.authorName}
                                </span>
                                <span className="font-mono text-[10px] tabular-nums text-slate-400">
                                  {formatIstDateTime(item.createdAt, true)}
                                </span>
                              </div>
                              <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-300">
                                {item.body}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        /* STAGE TOGGLES & TEMPLATE LIBRARY TAB */
        <div className="space-y-6">
          {(builderError || builderFeedback) && (
            <div
              role={builderError ? 'alert' : 'status'}
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
                builderError
                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
              }`}
            >
              <span>{builderError || builderFeedback}</span>
              <button
                type="button"
                onClick={() => {
                  setBuilderError(null);
                  setBuilderFeedback(null);
                }}
                aria-label="Dismiss message"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Section 1: Pipeline Stage Toggle Switches */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#24284A] dark:bg-[#141836]">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#24284A]">
              <div>
                <h2 className="font-display text-base font-bold text-[#211D70] dark:text-white">
                  Pipeline Stage Activity Toggles
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Activate or pause pipeline stages with toggle switches and set automatic stage-entry template emails
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveStages}
                disabled={savingStages || !stagesDirty}
                className="inline-flex items-center gap-1.5 self-start rounded-md bg-[#211D70] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#181454] disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {savingStages
                    ? 'Saving...'
                    : stagesDirty
                    ? 'Save Stage Controls'
                    : 'All Stages Saved'}
                </span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-[#0D1025] dark:text-slate-400">
                    <th className="px-5 py-3">Pipeline Stage</th>
                    <th className="px-4 py-3">Stage Active</th>
                    <th className="px-4 py-3">Auto-Send on Entry</th>
                    <th className="px-5 py-3">Default Stage Template</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#24284A]">
                  {stages.map((st) => {
                    const stageTemplates = templates.filter((t) => t.stage === st.stage);
                    return (
                      <tr key={st.stage} className="hover:bg-slate-50/60 dark:hover:bg-[#191E42]/40">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: STAGE_ACCENT[st.stage] }}
                            />
                            <span className="font-semibold text-[#1A1759] dark:text-white">
                              {st.label}
                            </span>
                            {st.stage === 'NEW' && (
                              <span className="font-mono text-[10px] text-slate-400">
                                (Entry Stage)
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 pl-4.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {st.description}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <ToggleSwitch
                              checked={st.active}
                              disabled={st.stage === 'NEW'}
                              label={`Toggle ${st.label} stage activity`}
                              onToggle={() =>
                                updateStageField(st.stage, { active: !st.active })
                              }
                            />
                            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                              {st.active ? 'Active' : 'Paused'}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <ToggleSwitch
                              checked={st.autoSendTemplate}
                              disabled={!st.active}
                              label={`Toggle auto-send email for ${st.label}`}
                              onToggle={() =>
                                updateStageField(st.stage, {
                                  autoSendTemplate: !st.autoSendTemplate,
                                })
                              }
                            />
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {st.autoSendTemplate ? 'Auto-Send On' : 'Manual Send'}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <select
                            aria-label={`Default template for ${st.label}`}
                            value={st.defaultTemplateId || ''}
                            onChange={(e) =>
                              updateStageField(st.stage, {
                                defaultTemplateId: e.target.value || null,
                              })
                            }
                            className="w-full max-w-xs rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#0D1025] dark:text-slate-100"
                          >
                            <option value="">Select template...</option>
                            {stageTemplates.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name} ({t.tone})
                              </option>
                            ))}
                            {templates
                              .filter((t) => t.stage !== st.stage)
                              .map((t) => (
                                <option key={t.id} value={t.id}>
                                  [{getStageLabel(t.stage)}] {t.name}
                                </option>
                              ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 2: Small Templates AI Builder + Live Card Preview */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            <form
              onSubmit={handleSaveTemplate}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-[#24284A] dark:bg-[#141836] lg:col-span-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#211D70] dark:text-white">
                    <Wand2 className="h-4 w-4 text-[#D9232E]" />
                    <span>
                      {editingTemplateId
                        ? 'Edit Stage Template'
                        : 'Small Stage Template AI Builder'}
                    </span>
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Draft compact, conversion-ready stage emails with AI or craft manually, then store to your library
                  </p>
                </div>
                {editingTemplateId && (
                  <button
                    type="button"
                    onClick={() => resetBuilder(tplStage)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#211D70] hover:bg-slate-50 dark:border-[#2D325A] dark:text-slate-200"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New Template</span>
                  </button>
                )}
              </div>

              {/* AI Prompt Strip */}
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3.5 dark:border-[#2D325A] dark:bg-[#0D1025]">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="tpl-stage"
                      className="block text-[11px] font-semibold text-[#1A1759] dark:text-slate-200"
                    >
                      Target Pipeline Stage
                    </label>
                    <select
                      id="tpl-stage"
                      value={tplStage}
                      onChange={(e) => {
                        const next = e.target.value as LeadStatus;
                        setTplStage(next);
                        if (!editingTemplateId) setTplAccentColor(STAGE_ACCENT[next]);
                      }}
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#141836] dark:text-slate-100"
                    >
                      {STAGE_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {getStageLabel(s)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="tpl-tone"
                      className="block text-[11px] font-semibold text-[#1A1759] dark:text-slate-200"
                    >
                      Email Voice &amp; Tone
                    </label>
                    <select
                      id="tpl-tone"
                      value={tplTone}
                      onChange={(e) => setTplTone(e.target.value as LeadTemplateTone)}
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#141836] dark:text-slate-100"
                    >
                      {TONE_OPTIONS.map((tone) => (
                        <option key={tone} value={tone}>
                          {tone}
                        </option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    value={aiHospitalContext}
                    onChange={(e) => setAiHospitalContext(e.target.value)}
                    placeholder="Hospital focus (e.g., 350-bed tertiary ICU, NABH prep)"
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#141836] dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={aiFocusPrompt}
                    onChange={(e) => setAiFocusPrompt(e.target.value)}
                    placeholder="Goal (e.g., highlight NABL calibration lockout & fast onboarding)"
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#141836] dark:text-slate-100"
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {aiConfigured
                      ? 'AI model ready · Merge tags {{fullName}}, {{organization}}, {{referenceId}}'
                      : 'Configure GEMINI_API_KEY in Settings > Secrets for live AI generation (or compose manually below)'}
                  </span>
                  <button
                    type="button"
                    onClick={handleAiGenerate}
                    disabled={generatingAi}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#211D70] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#181454] disabled:opacity-60"
                  >
                    <Sparkles className={`h-3.5 w-3.5 ${generatingAi ? 'animate-spin' : ''}`} />
                    <span>{generatingAi ? 'Generating Draft...' : 'Generate with AI'}</span>
                  </button>
                </div>
              </div>

              {/* Manual / Editable Template Fields */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="tpl-name"
                    className="block text-[11px] font-semibold text-[#1A1759] dark:text-slate-200"
                  >
                    Template Card Title
                  </label>
                  <input
                    id="tpl-name"
                    required
                    minLength={2}
                    maxLength={100}
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder="e.g., ICU Walkthrough Follow-Up"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#0D1025] dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="tpl-cta"
                    className="block text-[11px] font-semibold text-[#1A1759] dark:text-slate-200"
                  >
                    CTA Button Label
                  </label>
                  <input
                    id="tpl-cta"
                    maxLength={80}
                    value={tplCtaLabel}
                    onChange={(e) => setTplCtaLabel(e.target.value)}
                    placeholder="Open SunMedX Demo"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#0D1025] dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="tpl-subject"
                  className="block text-[11px] font-semibold text-[#1A1759] dark:text-slate-200"
                >
                  Subject Line
                </label>
                <input
                  id="tpl-subject"
                  required
                  minLength={3}
                  maxLength={220}
                  value={tplSubject}
                  onChange={(e) => setTplSubject(e.target.value)}
                  placeholder="SunMedX Walkthrough for {{organization}}"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#0D1025] dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="tpl-preheader"
                  className="block text-[11px] font-semibold text-[#1A1759] dark:text-slate-200"
                >
                  Inbox Preview Preheader
                </label>
                <input
                  id="tpl-preheader"
                  maxLength={240}
                  value={tplPreheader}
                  onChange={(e) => setTplPreheader(e.target.value)}
                  placeholder="Short one-line summary shown next to subject in visitor inbox"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#0D1025] dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="tpl-body"
                  className="block text-[11px] font-semibold text-[#1A1759] dark:text-slate-200"
                >
                  Concise Email Body
                </label>
                <textarea
                  id="tpl-body"
                  required
                  minLength={10}
                  rows={5}
                  maxLength={8000}
                  value={tplBody}
                  onChange={(e) => setTplBody(e.target.value)}
                  placeholder="Hello {{fullName}},&#10;&#10;Thank you for evaluating SunMedX for {{organization}}..."
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-[#1A1759] outline-none focus:border-[#211D70] dark:border-[#2D325A] dark:bg-[#0D1025] dark:text-slate-100"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    {ACCENT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Select accent color ${hex}`}
                        onClick={() => setTplAccentColor(hex)}
                        className={`h-5 w-5 rounded-full border-2 transition-transform ${
                          tplAccentColor === hex
                            ? 'scale-110 border-slate-900 dark:border-white'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={tplIsDefault}
                      onChange={(e) => setTplIsDefault(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 accent-[#211D70]"
                    />
                    <span>Default for stage</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingTemplate}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#D9232E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>
                    {savingTemplate
                      ? 'Saving...'
                      : editingTemplateId
                      ? 'Update Library Template'
                      : 'Save to Template Library'}
                  </span>
                </button>
              </div>
            </form>

            {/* Right: Live Branded Small Card Preview */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#24284A] dark:bg-[#141836] lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Live Small Email Preview
                </h3>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {getStageLabel(tplStage)} · {tplTone}
                </span>
              </div>

              <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-[#F7F8FC] shadow-xs dark:border-[#24284A] dark:bg-[#0D1025]">
                <div className="h-1.5 w-full" style={{ backgroundColor: tplAccentColor }} />
                <div className="space-y-3 p-4">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-display font-bold text-[#211D70] dark:text-white">
                      SunMedX Biomedical CMMS
                    </span>
                    <span
                      className="font-mono text-[10px] font-semibold"
                      style={{ color: tplAccentColor }}
                    >
                      {getStageLabel(tplStage)}
                    </span>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-[#24284A] dark:bg-[#141836]">
                    <p className="font-display text-sm font-bold text-[#1A1759] dark:text-white">
                      {renderLeadTemplateText(
                        tplSubject || 'Your template subject appears here',
                        sampleLeadForPreview
                      )}
                    </p>
                    {tplPreheader && (
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {renderLeadTemplateText(tplPreheader, sampleLeadForPreview)}
                      </p>
                    )}

                    <div className="mt-3 whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {renderLeadTemplateText(
                        tplBody ||
                          'Generate with AI or type your concise message on the left to preview merge-tag rendering for {{fullName}} at {{organization}}.',
                        sampleLeadForPreview
                      )}
                    </div>

                    {tplCtaLabel && (
                      <div className="mt-4">
                        <span
                          className="inline-block rounded-md px-3.5 py-1.5 text-xs font-semibold text-white"
                          style={{ backgroundColor: tplAccentColor }}
                        >
                          {tplCtaLabel}
                        </span>
                      </div>
                    )}
                  </div>

                  <p className="text-[10px] text-slate-400">
                    Preview rendered for {sampleLeadForPreview.fullName} (
                    {sampleLeadForPreview.organization})
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Persistent Template Library Grid */}
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-[#211D70] dark:text-white">
                  Saved Template Library ({visibleLibraryTemplates.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Compact stage-ready cards — set as stage default, edit, or send directly to a selected lead
                </p>
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-[#24284A] dark:bg-[#141836]">
                <button
                  type="button"
                  onClick={() => setLibraryStageFilter('ALL')}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    libraryStageFilter === 'ALL'
                      ? 'bg-[#211D70] text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1E234B]'
                  }`}
                >
                  All Stages
                </button>
                {STAGE_ORDER.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setLibraryStageFilter(s)}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      libraryStageFilter === s
                        ? 'bg-[#211D70] text-white'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1E234B]'
                    }`}
                  >
                    {getStageLabel(s)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visibleLibraryTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300 dark:border-[#24284A] dark:bg-[#141836] dark:hover:border-[#343A68]"
                >
                  <div>
                    <div
                      className="h-1 w-full"
                      style={{ backgroundColor: tpl.accentColor || STAGE_ACCENT[tpl.stage] }}
                    />
                    <div className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            STATUS_STYLE[tpl.stage]
                          }`}
                        >
                          {getStageLabel(tpl.stage)}
                        </span>
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                          <span className="text-slate-500 dark:text-slate-400">{tpl.tone}</span>
                          {tpl.aiGenerated && (
                            <span
                              className="inline-flex items-center gap-0.5 text-violet-600 dark:text-violet-300"
                              title="Generated with Gemini AI"
                            >
                              <Sparkles className="h-3 w-3" />
                              AI
                            </span>
                          )}
                          {tpl.isDefault && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                              <Star className="h-3 w-3 fill-current" />
                              Default
                            </span>
                          )}
                        </div>
                      </div>

                      <h3 className="mt-2.5 font-display text-sm font-bold text-[#211D70] dark:text-white">
                        {tpl.name}
                      </h3>
                      <p className="mt-1 line-clamp-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {tpl.subject}
                      </p>
                      <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {tpl.body}
                      </p>
                      {tpl.ctaLabel && (
                        <p className="mt-2.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          CTA: <span className="text-[#1A1759] dark:text-slate-200">{tpl.ctaLabel}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-[#F7F8FC]/60 px-4 py-2.5 dark:border-[#24284A] dark:bg-[#0D1025]/60">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => loadTemplateIntoBuilder(tpl)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#211D70] hover:bg-slate-50 dark:border-[#2D325A] dark:bg-[#141836] dark:text-slate-200"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                      {!tpl.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultTemplate(tpl)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-[#2D325A] dark:bg-[#141836] dark:text-emerald-400"
                        >
                          <Star className="h-3 w-3" />
                          <span>Set Default</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          applyTemplateToComposer(tpl);
                          setWorkspaceTab('funnel');
                        }}
                        className="inline-flex items-center gap-1 rounded bg-[#211D70] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#181454]"
                      >
                        <Send className="h-3 w-3" />
                        <span>Use</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete template ${tpl.name}`}
                        onClick={() => setDeleteDialog({ kind: 'template', template: tpl })}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-[#D9232E] dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal (Single/Bulk Lead Delete or Template Delete) */}
      {deleteDialog && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#24284A] dark:bg-[#141836]">
            <h2 className="font-display text-base font-bold text-[#D9232E]">
              {deleteDialog.kind === 'template'
                ? 'Delete Email Template?'
                : deleteDialog.kind === 'bulk_leads'
                ? `Delete ${deleteDialog.ids.length} Selected Leads?`
                : 'Delete Unwanted Lead?'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {deleteDialog.kind === 'template' ? (
                <>
                  This removes <strong>{deleteDialog.template.name}</strong> from your Template
                  Library permanently.
                </>
              ) : deleteDialog.kind === 'bulk_leads' ? (
                <>
                  This permanently deletes <strong>{deleteDialog.ids.length}</strong> selected lead
                  record{deleteDialog.ids.length > 1 ? 's' : ''}, along with their follow-up notes
                  and scoped visitor demo accounts.
                </>
              ) : (
                <>
                  This permanently deletes <strong>{deleteDialog.lead.fullName}</strong> (
                  {deleteDialog.lead.organization}), their follow-up notes, and any temporary demo
                  credentials created for this inquiry.
                </>
              )}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteDialog(null)}
                className="rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-[#2D325A] dark:bg-[#0D1025] dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#D9232E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{deleting ? 'Deleting...' : 'Confirm Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import type {
  DemoLead,
  LeadEmailTemplate,
  LeadPipelineStageConfig,
  LeadStatus,
  LeadTemplateTone,
} from '../types/cmms.ts';

export const ALLOWED_TEMPLATE_TONES = new Set<LeadTemplateTone>([
  'Executive',
  'Consultative',
  'Concise',
  'Technical',
]);

export const DEFAULT_PIPELINE_STAGES: LeadPipelineStageConfig[] = [
  {
    stage: 'NEW',
    label: 'New',
    description: 'Fresh inbound inquiries & instant demo requests',
    active: true,
    autoSendTemplate: false,
    defaultTemplateId: 'ltpl-new-welcome',
    sortOrder: 1,
  },
  {
    stage: 'CONTACTED',
    label: 'Contacted',
    description: 'Initial BME outreach & hospital fleet discovery',
    active: true,
    autoSendTemplate: false,
    defaultTemplateId: 'ltpl-contacted-discovery',
    sortOrder: 2,
  },
  {
    stage: 'QUALIFIED',
    label: 'Qualified',
    description: 'Validated asset scope & NABH readiness alignment',
    active: true,
    autoSendTemplate: false,
    defaultTemplateId: 'ltpl-qualified-nabh',
    sortOrder: 3,
  },
  {
    stage: 'DEMO_SCHEDULED',
    label: 'Demo Scheduled',
    description: 'Confirmed live clinical walkthrough session',
    active: true,
    autoSendTemplate: false,
    defaultTemplateId: 'ltpl-demo-scheduled',
    sortOrder: 4,
  },
  {
    stage: 'CLOSED_WON',
    label: 'Closed Won',
    description: 'Approved hospital tenant ready for onboarding',
    active: true,
    autoSendTemplate: false,
    defaultTemplateId: 'ltpl-closed-won',
    sortOrder: 5,
  },
  {
    stage: 'ARCHIVED',
    label: 'Archived',
    description: 'Deferred or inactive hospital inquiries',
    active: true,
    autoSendTemplate: false,
    defaultTemplateId: 'ltpl-archived-checkin',
    sortOrder: 6,
  },
];

export function buildDefaultLeadTemplates(nowIso: string = new Date().toISOString()): LeadEmailTemplate[] {
  return [
    {
      id: 'ltpl-new-welcome',
      name: 'Instant Inquiry Welcome',
      stage: 'NEW',
      tone: 'Consultative',
      subject: 'Welcome to SunMedX, {{fullName}} — {{organization}} CMMS Overview',
      preheader: 'Your biomedical asset management inquiry is with our clinical engineering team.',
      body: [
        'Hello {{fullName}},',
        'Thank you for reaching out to SunMedX for {{organization}} ({{fleetSize}}). Our biomedical engineering team has received your inquiry ({{referenceId}}).',
        'SunMedX unifies your Equipment Register, Call Log & Complaint Register, PM Checklists, NABL Calibration Lockouts, and NABH 6th Edition Evidence Pack in one hospital workspace.',
        'Reply with a convenient 20-minute window this week and we will walk your team through the live ICU & Imaging workflows.',
      ].join('\n\n'),
      ctaLabel: 'Open SunMedX Demo Portal',
      accentColor: '#211D70',
      isDefault: true,
      aiGenerated: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ltpl-contacted-discovery',
      name: 'BME Fleet Discovery Note',
      stage: 'CONTACTED',
      tone: 'Concise',
      subject: 'Quick follow-up for {{organization}} biomedical engineering team',
      preheader: 'Confirming your priority modules and equipment fleet mix.',
      body: [
        'Hi {{fullName}},',
        'Following up on our initial outreach regarding {{organization}}. To tailor your SunMedX workspace walkthrough for {{role}}, could you confirm:',
        '1. Approximate count of life-support & diagnostic devices ({{fleetSize}}).\n2. Whether NABH 6th Edition Evidence Pack & Calibration Lockout tracking are immediate priorities.',
        'I can share a pre-configured sandbox tailored to your department structure right away.',
      ].join('\n\n'),
      ctaLabel: 'Launch Live Sandbox',
      accentColor: '#D97706',
      isDefault: true,
      aiGenerated: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ltpl-qualified-nabh',
      name: 'NABH Readiness Fit Brief',
      stage: 'QUALIFIED',
      tone: 'Executive',
      subject: '{{organization}} × SunMedX — NABH 6th Edition Readiness & ROI Brief',
      preheader: 'How SunMedX closes breakdown, PM, and calibration gaps before assessment.',
      body: [
        'Dear {{fullName}},',
        'Based on our discovery review for {{organization}}, SunMedX aligns directly with your clinical safety and biomedical governance goals.',
        'With automated 5-Why CAPA gates on critical repairs, real-time Call Log SLA timers (IST), and one-click NABH Evidence Pack PDFs, your team eliminates manual spreadsheet chasing.',
        'Let us know which stakeholders from Biomedical and Medical Administration should join the next technical review.',
      ].join('\n\n'),
      ctaLabel: 'Explore Live Console',
      accentColor: '#7C3AED',
      isDefault: true,
      aiGenerated: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ltpl-demo-scheduled',
      name: 'Live Walkthrough Confirmation',
      stage: 'DEMO_SCHEDULED',
      tone: 'Technical',
      subject: 'Confirmed: SunMedX Clinical Walkthrough for {{organization}}',
      preheader: 'Agenda and sandbox login details ahead of your scheduled walkthrough.',
      body: [
        'Hello {{fullName}},',
        'Your live SunMedX walkthrough for {{organization}} is confirmed. During our session we will demonstrate:',
        '• Equipment QR tagging & ICU breakdown Call Log escalation\n• Digital PM checklists with out-of-tolerance alerts\n• NABL Calibration lockout & 1-click NABH Evidence Pack export',
        'You can preview the environment beforehand using the sign-in button below.',
      ].join('\n\n'),
      ctaLabel: 'Sign In to Demo Workspace',
      accentColor: '#1D9E75',
      isDefault: true,
      aiGenerated: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ltpl-closed-won',
      name: 'Hospital Onboarding Kickoff',
      stage: 'CLOSED_WON',
      tone: 'Executive',
      subject: 'Welcome aboard, {{organization}} — SunMedX Tenant Provisioning',
      preheader: 'Next steps for branding, asset import, and staff onboarding.',
      body: [
        'Dear {{fullName}},',
        'Welcome to SunMedX! We are excited to provision {{organization}} as an active hospital workspace.',
        'Our onboarding specialist will coordinate your hospital branding, department roster, staff RBAC roles, and CSV asset register import within 24 hours.',
        'Your team will be ready for live call logging and PM scheduling immediately after tenant activation.',
      ].join('\n\n'),
      ctaLabel: 'Access Hospital Portal',
      accentColor: '#0F766E',
      isDefault: true,
      aiGenerated: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ltpl-archived-checkin',
      name: 'Quarterly Check-In Note',
      stage: 'ARCHIVED',
      tone: 'Concise',
      subject: 'Checking in with {{organization}} — SunMedX Biomedical CMMS',
      preheader: 'Whenever your team revisits biomedical asset digitization, we are here.',
      body: [
        'Hello {{fullName}},',
        'I am closing out our active inquiry thread ({{referenceId}}) for {{organization}} for now so we do not clutter your inbox.',
        'Whenever your biomedical engineering or quality team is ready to review automated PM schedules, calibration lockouts, or NABH readiness, simply reply to reopen your workspace.',
      ].join('\n\n'),
      ctaLabel: 'Revisit SunMedX Demo',
      accentColor: '#475569',
      isDefault: true,
      aiGenerated: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

function formatReadableCode(code: string): string {
  return (code || '')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function renderLeadTemplateText(
  raw: string,
  lead: Pick<DemoLead, 'id' | 'fullName' | 'organization' | 'role' | 'fleetSize' | 'workEmail'>,
  options: { demoUrl?: string; senderName?: string } = {}
): string {
  const demoUrl = options.demoUrl || 'https://demo.sunmedx.sbs/login';
  const senderName = options.senderName || 'SunMedX Clinical Engineering Team';
  const vars: Record<string, string> = {
    fullName: lead.fullName || 'Colleague',
    organization: lead.organization || 'your hospital',
    role: formatReadableCode(lead.role || 'BME_HEAD'),
    fleetSize: formatReadableCode(lead.fleetSize || '100_500'),
    workEmail: lead.workEmail || '',
    referenceId: (lead.id || '').toUpperCase(),
    demoUrl,
    senderName,
  };

  return (raw || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    return key in vars ? vars[key] : '';
  });
}

export function normalizePipelineStages(
  raw: unknown
): LeadPipelineStageConfig[] {
  const baseMap = new Map(DEFAULT_PIPELINE_STAGES.map((s) => [s.stage, { ...s }]));
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<LeadPipelineStageConfig>;
      if (!rec.stage || !baseMap.has(rec.stage)) continue;
      const current = baseMap.get(rec.stage)!;
      baseMap.set(rec.stage, {
        ...current,
        label: typeof rec.label === 'string' && rec.label.trim() ? rec.label.trim().slice(0, 40) : current.label,
        description:
          typeof rec.description === 'string' && rec.description.trim()
            ? rec.description.trim().slice(0, 120)
            : current.description,
        // Keep NEW active as the public entry stage
        active: rec.stage === 'NEW' ? true : typeof rec.active === 'boolean' ? rec.active : current.active,
        autoSendTemplate:
          typeof rec.autoSendTemplate === 'boolean' ? rec.autoSendTemplate : current.autoSendTemplate,
        defaultTemplateId:
          typeof rec.defaultTemplateId === 'string' && rec.defaultTemplateId.trim()
            ? rec.defaultTemplateId.trim()
            : rec.defaultTemplateId === null
            ? null
            : current.defaultTemplateId,
      });
    }
  }
  return Array.from(baseMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
}

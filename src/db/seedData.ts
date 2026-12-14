import type { DbClient } from '../api/types.ts';
import type {
  Asset,
  Calibration,
  CallLog,
  CallLogActivity,
  CapaRecord,
  ComplianceRecord,
  Contract,
  Department,
  Hospital,
  NotificationItem,
  PaymentGatewayConfig,
  PreventiveMaintenanceSchedule,
  SaasClient,
  SaasInvoice,
  ScheduledReport,
  SubscriptionPlan,
  Vendor,
  WorkOrder,
  WorkOrderActivity,
  WorkOrderPhoto,
} from '../types/cmms.ts';
import { getIstDateKey } from '../utils/istDate.ts';

export interface DynamicHospitalSeed {
  nowIso: string;
  hospital: Hospital;
  departments: Department[];
  vendors: Vendor[];
  assets: Asset[];
  capas: CapaRecord[];
  workOrders: WorkOrder[];
  activities: WorkOrderActivity[];
  photos: WorkOrderPhoto[];
  pmSchedules: PreventiveMaintenanceSchedule[];
  calibrations: Calibration[];
  contracts: Contract[];
  complianceRecords: ComplianceRecord[];
  notifications: NotificationItem[];
  scheduledReports: ScheduledReport[];
  subscriptionPlans: SubscriptionPlan[];
  saasClients: SaasClient[];
  paymentGatewayConfig: PaymentGatewayConfig;
  saasInvoices: SaasInvoice[];
  callLogs: CallLog[];
  callLogActivities: CallLogActivity[];
}

export function makeEvidenceSvg(title: string, code: string, metric: string, accent: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320">
      <rect width="480" height="320" fill="#0F1E2E"/>
      <rect x="20" y="20" width="440" height="280" rx="12" fill="#16293D" stroke="${accent}" stroke-width="2"/>
      <text x="40" y="58" fill="#94A3B8" font-family="monospace" font-size="14">${code}</text>
      <text x="40" y="96" fill="#F8FAFC" font-family="sans-serif" font-size="20" font-weight="bold">${title}</text>
      <path d="M40 190 L110 190 L135 140 L165 230 L195 160 L220 190 L440 190" fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="40" y="242" width="400" height="36" rx="6" fill="#0F1E2E"/>
      <text x="56" y="265" fill="#E2E8F0" font-family="monospace" font-size="13">${metric}</text>
    </svg>`
  )}`;
}

export function buildDynamicHospitalSeed(nowMs: number = Date.now()): DynamicHospitalSeed {
  const nowIso = new Date(nowMs).toISOString();
  const relMinutes = (mins: number) => new Date(nowMs + mins * 60_000).toISOString();
  const relHours = (hrs: number) => new Date(nowMs + hrs * 3_600_000).toISOString();
  const relDays = (days: number) => new Date(nowMs + days * 86_400_000).toISOString();
  const relDateKey = (days: number) => getIstDateKey(nowMs + days * 86_400_000);

  const hospital: Hospital = {
    id: 'hosp-01',
    name: 'SunMedX Flagship Medical Center',
    code: 'SMX-MUM-01',
    city: 'Mumbai',
  };

  const departments: Department[] = [
    {
      id: 'dept-icu',
      hospitalId: 'hosp-01',
      name: 'ICU & Critical Care',
      floor: 'Floor 4, East Wing',
      headName: 'Dr. Kavita Rao',
    },
    {
      id: 'dept-img',
      hospitalId: 'hosp-01',
      name: 'Diagnostic Imaging',
      floor: 'Floor 1, West Wing',
      headName: 'Dr. Arjun Deshmukh',
    },
    {
      id: 'dept-ot',
      hospitalId: 'hosp-01',
      name: 'Operating Theatre Complex',
      floor: 'Floor 3, Central Block',
      headName: 'Dr. Meera Iyer',
    },
  ];

  const vendors: Vendor[] = [
    {
      id: 'vend-01',
      name: 'Dräger MedTech India Services',
      contactName: 'Rohan Kulkarni',
      email: 'service@draeger-amc.com',
      phone: '+91 22 4092 1800',
      address: 'Andheri East, Mumbai 400093',
      performanceScore: 94.2,
      avgResponseTime: 1.8,
      firstTimeFixRate: 91.5,
      slaComplianceRate: 96.0,
      portalAccess: true,
    },
    {
      id: 'vend-02',
      name: 'GE Healthcare Precision Care',
      contactName: 'Sneha Nair',
      email: 'support@ge-precision.in',
      phone: '+91 22 6120 4400',
      address: 'BKC Tower B, Mumbai 400051',
      performanceScore: 87.6,
      avgResponseTime: 3.4,
      firstTimeFixRate: 84.0,
      slaComplianceRate: 89.5,
      portalAccess: true,
    },
  ];

  const rawAssets: Array<[
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    Asset['criticality'],
    string,
    string,
    string,
    number,
    number,
    string,
    string,
    Asset['status'],
    number,
    number,
    number
  ]> = [
    ['ast-001', 'dept-icu', 'ICU Mechanical Ventilator #1', 'Dräger', 'Evita V800', 'SN-EV8-4401', '14-361', 'ECRI-14361', 'LIFE_SUPPORT', '2022-03-15', '2022-04-01', '2025-04-01', 10, 2850000, 'ICU Bed 01', 'v2.4.1', 'ACTIVE', 44, 6820, 412],
    ['ast-002', 'dept-icu', 'ICU Mechanical Ventilator #2', 'Dräger', 'Evita V800', 'SN-EV8-4402', '14-361', 'ECRI-14361', 'LIFE_SUPPORT', '2017-01-10', '2017-02-01', '2020-02-01', 8, 2650000, 'ICU Bed 02', 'v2.1.0', 'CLINICALLY_BLOCKED', 88, 18400, 1290],
    ['ast-003', 'dept-icu', 'Multiparameter Patient Monitor #1', 'Philips', 'IntelliVue MX800', 'SN-MX8-9012', '12-636', 'ECRI-12636', 'LIFE_SUPPORT', '2023-05-10', '2023-06-01', '2026-06-01', 8, 920000, 'ICU Bed 03', 'v4.0.3', 'ACTIVE', 22, 5400, 610],
    ['ast-004', 'dept-icu', 'Biphasic Defibrillator & AED', 'Zoll', 'R Series ALS', 'SN-ZRS-3310', '11-134', 'ECRI-11134', 'LIFE_SUPPORT', '2021-07-12', '2021-08-01', '2024-08-01', 8, 640000, 'ICU Crash Cart A', 'v3.2.0', 'UNDER_MAINTENANCE', 74, 1950, 285],
    ['ast-005', 'dept-icu', 'Syringe Infusion Pump #1', 'B. Braun', 'Perfusor Space', 'SN-BBP-7711', '13-217', 'ECRI-13217', 'LIFE_SUPPORT', '2024-01-05', '2024-01-20', relDateKey(45), 7, 135000, 'ICU Bed 04', 'v1.9.4', 'ACTIVE', 18, 4120, 890],
    ['ast-006', 'dept-icu', 'Continuous Renal Replacement Unit', 'Baxter', 'PrisMax v2', 'SN-BXP-1109', '11-218', 'ECRI-11218', 'LIFE_SUPPORT', '2020-09-14', '2020-10-01', '2023-10-01', 7, 1950000, 'ICU Isolation Bay 1', 'v2.8.0', 'ACTIVE', 56, 7300, 320],
    ['ast-007', 'dept-icu', 'Neonatal Radiant Warmer', 'GE Healthcare', 'Giraffe Omnibed', 'SN-GEG-6610', '12-084', 'ECRI-12084', 'LIFE_SUPPORT', '2022-11-11', '2022-12-01', '2025-12-01', 9, 1180000, 'NICU Step-Down 2', 'v3.0.1', 'ACTIVE', 26, 6100, 240],
    ['ast-008', 'dept-img', '64-Slice CT Scanner', 'GE Healthcare', 'Revolution EVO', 'SN-GCT-8820', '13-469', 'ECRI-13469', 'DIAGNOSTIC', '2019-04-01', '2019-05-15', '2022-05-15', 10, 38500000, 'Radiology CT Bay 1', 'v5.4.2', 'ACTIVE', 62, 11200, 14500],
    ['ast-009', 'dept-img', '1.5T MRI Imaging System', 'Siemens Healthineers', 'MAGNETOM Altea', 'SN-SMR-2041', '16-260', 'ECRI-16260', 'DIAGNOSTIC', '2021-02-18', '2021-04-10', '2024-04-10', 12, 72000000, 'MRI Suite 01', 'v6.1.0', 'ACTIVE', 39, 9800, 8400],
    ['ast-010', 'dept-img', 'Portable Digital X-Ray C-Arm', 'Siemens Healthineers', 'Cios Select', 'SN-SCS-5530', '14-490', 'ECRI-14490', 'DIAGNOSTIC', '2023-08-01', '2023-08-22', relDateKey(180), 10, 4800000, 'Imaging Bay 3', 'v2.2.1', 'ACTIVE', 21, 2100, 980],
    ['ast-011', 'dept-img', 'Echocardiography Ultrasound', 'Philips', 'EPIQ CVx', 'SN-PEC-9120', '14-278', 'ECRI-14278', 'DIAGNOSTIC', '2022-06-15', '2022-07-01', '2025-07-01', 8, 6200000, 'Cardiology Echo Room', 'v7.0.2', 'UNDER_MAINTENANCE', 58, 5200, 3100],
    ['ast-012', 'dept-img', '12-Lead Diagnostic ECG Cart', 'GE Healthcare', 'MAC 5500 HD', 'SN-GMC-3112', '11-407', 'ECRI-11407', 'DIAGNOSTIC', '2016-05-01', '2016-05-20', '2019-05-20', 8, 380000, 'Cardiology OPD', 'v1.4.0', 'ACTIVE', 67, 8900, 9200],
    ['ast-013', 'dept-img', 'Automated Hematology Analyzer', 'Sysmex', 'XN-1000', 'SN-SXN-4490', '15-104', 'ECRI-15104', 'DIAGNOSTIC', '2023-01-12', '2023-02-01', '2026-02-01', 8, 3200000, 'Central Pathology Lab', 'v3.5.0', 'ACTIVE', 24, 6500, 22400],
    ['ast-014', 'dept-img', 'Point-of-Care Blood Gas Analyzer', 'Radiometer', 'ABL90 FLEX', 'SN-RAB-7021', '15-051', 'ECRI-15051', 'DIAGNOSTIC', '2020-03-10', '2020-04-01', '2023-04-01', 7, 1450000, 'ER Stat Lab', 'v2.9.8', 'CLINICALLY_BLOCKED', 81, 10200, 15800],
    ['ast-015', 'dept-ot', 'Anaesthesia Workstation #1', 'Dräger', 'Perseus A500', 'SN-DPA-1088', '10-134', 'ECRI-10134', 'LIFE_SUPPORT', '2022-09-01', '2022-09-25', '2025-09-25', 10, 4200000, 'Modular OT-1', 'v2.0.5', 'ACTIVE', 34, 4900, 1180],
    ['ast-016', 'dept-ot', 'Electrosurgical Unit (Diathermy)', 'Medtronic', 'Valleylab FT10', 'SN-MVF-8841', '11-490', 'ECRI-11490', 'THERAPEUTIC', '2021-11-15', '2021-12-01', '2024-12-01', 8, 980000, 'Modular OT-2', 'v4.0.1', 'ACTIVE', 29, 3150, 2100],
    ['ast-017', 'dept-ot', 'LED Surgical Shadowless Light', 'Maquet', 'PowerLED II 700', 'SN-MPL-3092', '12-276', 'ECRI-12276', 'THERAPEUTIC', '2023-04-10', '2023-05-01', '2026-05-01', 12, 1650000, 'Modular OT-1', 'v1.2.0', 'ACTIVE', 12, 4200, 900],
    ['ast-018', 'dept-ot', 'Laparoscopic 4K Video Tower', 'Karl Storz', 'IMAGE1 S 4U', 'SN-KSI-6199', '11-620', 'ECRI-11620', 'DIAGNOSTIC', '2022-02-01', '2022-02-20', '2025-02-20', 8, 3900000, 'Modular OT-3', 'v3.1.2', 'ACTIVE', 25, 2900, 740],
    ['ast-019', 'dept-ot', 'High-Speed Steam Autoclave', 'Getinge', 'GSS67H', 'SN-GTG-5008', '13-740', 'ECRI-13740', 'THERAPEUTIC', '2016-08-01', '2016-09-01', '2019-09-01', 9, 4400000, 'CSSD Sterile Core', 'v2.5.4', 'ACTIVE', 72, 14800, 9600],
    ['ast-020', 'dept-ot', 'Patient Forced-Air Warming Unit', '3M', 'Bair Hugger 775', 'SN-MBH-9914', '14-410', 'ECRI-14410', 'THERAPEUTIC', '2024-03-01', '2024-03-15', relDateKey(110), 7, 190000, 'PACU Recovery Bay 4', 'v1.1.0', 'ACTIVE', 14, 1850, 520],
  ];

  const assets: Asset[] = rawAssets.map((a) => ({
    id: a[0],
    hospitalId: 'hosp-01',
    departmentId: a[1],
    name: a[2],
    make: a[3],
    model: a[4],
    serialNumber: a[5],
    umdnsCode: a[6],
    ecriCode: a[7],
    criticality: a[8],
    purchaseDate: a[9],
    installationDate: a[10],
    warrantyExpiry: a[11],
    expectedLifespanYears: a[12],
    purchaseCost: a[13],
    currentLocation: a[14],
    firmwareVersion: a[15],
    status: a[16],
    qrCodeUrl: `/assets/${a[0]}/qr`,
    rfidTag: `RFID-${a[0].toUpperCase()}`,
    riskScore: a[17],
    runHours: a[18],
    useCycles: a[19],
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  // 2 Verified CAPA Records covering both closed critical repairs -> CAPA Readiness: "Ready"
  const capas: CapaRecord[] = [
    {
      id: 'capa-001',
      workOrderId: 'wo-009',
      rootCauseWhy1: 'Expiratory flow sensor diaphragm accumulated moisture condensation.',
      rootCauseWhy2: 'Heated humidifier trap was overdue for cartridge replacement.',
      rootCauseWhy3: 'Shift handover checklist missed water-trap inspection step.',
      rootCauseWhy4: 'ICU nursing intake card lacked visual moisture alert.',
      rootCauseWhy5: 'Standard operating protocol required automated PM cycle reminder.',
      correctiveAction:
        'Replaced heated expiratory valve assembly and updated ICU daily ventilator pre-check sheet.',
      actionOwner: 'Rajesh Patel',
      actionDueDate: relDays(-5.5),
      actionStatus: 'VERIFIED',
      effectivenessCheckDue: relDays(10),
      effectivenessVerifiedAt: relDays(-4.5),
      effectivenessResult: 'Zero recurrence across 140 ventilator run-hours',
      createdAt: relDays(-5.8),
      updatedAt: relDays(-4.5),
    },
    {
      id: 'capa-002',
      workOrderId: 'wo-010',
      rootCauseWhy1: 'High-pressure steam door gasket hardened after 9,500 thermal cycles.',
      rootCauseWhy2: 'Annual gasket durometer check was deferred during CSSD expansion.',
      rootCauseWhy3: 'CSSD thermal log did not flag cumulative cycle count threshold.',
      rootCauseWhy4: 'PM trigger relied solely on calendar interval instead of cycle counter.',
      rootCauseWhy5: 'Equipment lifecycle SOP lacked automated dual-trigger PM alerts.',
      correctiveAction: 'Installed OEM silicone door seal kit and validated Bowie-Dick vacuum leak test.',
      actionOwner: 'Ananya Sharma',
      actionDueDate: relDays(-4.0),
      actionStatus: 'VERIFIED',
      effectivenessCheckDue: relDays(12),
      effectivenessVerifiedAt: relDays(-3.5),
      effectivenessResult: 'Bowie-Dick vacuum leak test passed across 12 sterilization cycles',
      createdAt: relDays(-4.2),
      updatedAt: relDays(-3.5),
    },
  ];

  // 10 Work Orders:
  // - wo-001: CRITICAL, breached by 1.5h (< 6h, zero multi-day breaches)
  // - wo-002: CRITICAL, At Risk (< 20% left)
  // - wo-003, wo-004: HIGH (12h SLA, < 50% elapsed -> ON_TRACK)
  // - wo-005, wo-006: MEDIUM (24h SLA, < 50% elapsed -> ON_TRACK)
  // - wo-007, wo-008: LOW (72h SLA, < 50% elapsed -> ON_TRACK)
  // - wo-009, wo-010: Created 6d and 4.5d ago -> CLOSED on time
  // Open priority spread: C:2 · H:2 · M:2 · L:2
  const workOrders: WorkOrder[] = [
    {
      id: 'wo-001',
      assetId: 'ast-002',
      hospitalId: 'hosp-01',
      type: 'CORRECTIVE',
      priority: 'CRITICAL',
      status: 'OPEN',
      reportedBy: 'Dr. Kavita Rao',
      assignedTo: 'Rajesh Patel',
      reportedAt: relHours(-5.5),
      acknowledgedAt: null,
      closedAt: null,
      faultDescription: 'O2 proportional valve pressure drift alarm during self-test; unit isolated from ICU Bed 02.',
      findings: null,
      partsUsed: null,
      laborHours: 0,
      slaDeadline: relHours(-1.5),
      escalationLevel: 1,
      capaRequired: true,
      capaId: null,
      vendorId: 'vend-01',
      signedOffBy: null,
      signedOffAt: null,
      supervisorApprovedBy: null,
      createdAt: relHours(-5.5),
      updatedAt: nowIso,
    },
    {
      id: 'wo-002',
      assetId: 'ast-004',
      hospitalId: 'hosp-01',
      type: 'CORRECTIVE',
      priority: 'CRITICAL',
      status: 'IN_PROGRESS',
      reportedBy: 'ICU Charge Nurse',
      assignedTo: 'Rajesh Patel',
      reportedAt: relHours(-3.3),
      acknowledgedAt: relHours(-2.8),
      closedAt: null,
      faultDescription: 'Defibrillator capacitor charge cycle exceeded 8 seconds during daily crash cart check.',
      findings: 'Testing high-voltage energy discharge board and battery pack impedance.',
      partsUsed: JSON.stringify([{ name: 'Zoll 10.8V Li-Ion Battery Pack', qty: 1, cost: 18500 }]),
      laborHours: 1.5,
      slaDeadline: relHours(0.7),
      escalationLevel: 1,
      capaRequired: true,
      capaId: null,
      vendorId: null,
      signedOffBy: null,
      signedOffAt: null,
      supervisorApprovedBy: null,
      createdAt: relHours(-3.3),
      updatedAt: nowIso,
    },
    {
      id: 'wo-003',
      assetId: 'ast-014',
      hospitalId: 'hosp-01',
      type: 'CALIBRATION',
      priority: 'HIGH',
      status: 'PENDING_CAPA',
      reportedBy: 'ER Lab Lead',
      assignedTo: 'Priya Iyer',
      reportedAt: relHours(-3.5),
      acknowledgedAt: relHours(-3.0),
      closedAt: null,
      faultDescription: 'Blood gas pO2 channel failed 2-point linearity check (+6.2% bias above tolerance).',
      findings: 'Electrode membrane fouled; unit clinically locked out pending CAPA sign-off.',
      partsUsed: JSON.stringify([{ name: 'Radiometer pO2 Sensor Cassette Kit', qty: 1, cost: 14200 }]),
      laborHours: 2.0,
      slaDeadline: relHours(8.5),
      escalationLevel: 0,
      capaRequired: true,
      capaId: null,
      vendorId: null,
      signedOffBy: null,
      signedOffAt: null,
      supervisorApprovedBy: null,
      createdAt: relHours(-3.5),
      updatedAt: nowIso,
    },
    {
      id: 'wo-004',
      assetId: 'ast-011',
      hospitalId: 'hosp-01',
      type: 'CORRECTIVE',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      reportedBy: 'Dr. Arjun Deshmukh',
      assignedTo: 'Sneha Nair',
      reportedAt: relHours(-4.2),
      acknowledgedAt: relHours(-3.8),
      closedAt: null,
      faultDescription: 'Phased-array cardiac probe sector dropout on lower 20 degrees of sector.',
      findings: 'Transducer cable strain relief intermittent; vendor diagnostic active.',
      partsUsed: null,
      laborHours: 2.5,
      slaDeadline: relHours(7.8),
      escalationLevel: 0,
      capaRequired: false,
      capaId: null,
      vendorId: 'vend-02',
      signedOffBy: null,
      signedOffAt: null,
      supervisorApprovedBy: null,
      createdAt: relHours(-4.2),
      updatedAt: nowIso,
    },
    {
      id: 'wo-005',
      assetId: 'ast-008',
      hospitalId: 'hosp-01',
      type: 'PREVENTIVE',
      priority: 'MEDIUM',
      status: 'ACKNOWLEDGED',
      reportedBy: 'BME Scheduler',
      assignedTo: 'Sneha Nair',
      reportedAt: relHours(-8.0),
      acknowledgedAt: relHours(-7.2),
      closedAt: null,
      faultDescription: 'Quarterly CT gantry slip-ring cleaning, cooling oil check, and tube mAs verification.',
      findings: null,
      partsUsed: null,
      laborHours: 0,
      slaDeadline: relHours(16.0),
      escalationLevel: 0,
      capaRequired: false,
      capaId: null,
      vendorId: 'vend-02',
      signedOffBy: null,
      signedOffAt: null,
      supervisorApprovedBy: null,
      createdAt: relHours(-8.0),
      updatedAt: nowIso,
    },
    {
      id: 'wo-006',
      assetId: 'ast-015',
      hospitalId: 'hosp-01',
      type: 'INSPECTION',
      priority: 'MEDIUM',
      status: 'OPEN',
      reportedBy: 'Dr. Meera Iyer',
      assignedTo: 'Rohan Kulkarni',
      reportedAt: relHours(-6.5),
      acknowledgedAt: null,
      closedAt: null,
      faultDescription: 'Pre-OT safety inspection: low-flow breathing circuit leak rate 65 mL/min.',
      findings: null,
      partsUsed: null,
      laborHours: 0,
      slaDeadline: relHours(17.5),
      escalationLevel: 0,
      capaRequired: false,
      capaId: null,
      vendorId: 'vend-01',
      signedOffBy: null,
      signedOffAt: null,
      supervisorApprovedBy: null,
      createdAt: relHours(-6.5),
      updatedAt: nowIso,
    },
    {
      id: 'wo-007',
      assetId: 'ast-006',
      hospitalId: 'hosp-01',
      type: 'CORRECTIVE',
      priority: 'LOW',
      status: 'OPEN',
      reportedBy: 'ICU Dialysis Nurse',
      assignedTo: 'Rajesh Patel',
      reportedAt: relDays(-1.1),
      acknowledgedAt: null,
      closedAt: null,
      faultDescription: 'Effluent scale drift warning on CRRT scale #2 during priming sequence.',
      findings: null,
      partsUsed: null,
      laborHours: 0,
      slaDeadline: relDays(1.9),
      escalationLevel: 0,
      capaRequired: false,
      capaId: null,
      vendorId: null,
      signedOffBy: null,
      signedOffAt: null,
      supervisorApprovedBy: null,
      createdAt: relDays(-1.1),
      updatedAt: nowIso,
    },
    {
      id: 'wo-008',
      assetId: 'ast-012',
      hospitalId: 'hosp-01',
      type: 'PREVENTIVE',
      priority: 'LOW',
      status: 'PENDING_CAPA',
      reportedBy: 'Cardiology Tech',
      assignedTo: 'Rajesh Patel',
      reportedAt: relDays(-1.25),
      acknowledgedAt: relDays(-1.1),
      closedAt: null,
      faultDescription: 'Annual electrical safety & leakage current check exceeded 95 uA chassis limit.',
      findings: 'Replaced frayed mains hospital-grade plug; awaiting CAPA documentation.',
      partsUsed: JSON.stringify([{ name: 'Hospital-Grade Detachable Mains Power Cord', qty: 1, cost: 2400 }]),
      laborHours: 1.0,
      slaDeadline: relDays(1.75),
      escalationLevel: 0,
      capaRequired: true,
      capaId: null,
      vendorId: null,
      signedOffBy: null,
      signedOffAt: null,
      supervisorApprovedBy: null,
      createdAt: relDays(-1.25),
      updatedAt: nowIso,
    },
    {
      id: 'wo-009',
      assetId: 'ast-001',
      hospitalId: 'hosp-01',
      type: 'CORRECTIVE',
      priority: 'CRITICAL',
      status: 'CLOSED',
      reportedBy: 'Dr. Kavita Rao',
      assignedTo: 'Rohan Kulkarni',
      reportedAt: relDays(-6),
      acknowledgedAt: relDays(-5.95),
      closedAt: relDays(-5.85),
      faultDescription: 'High expiratory resistance alert during weaning mode.',
      findings: 'Replaced expiratory valve diaphragm & recalibrated flow sensor.',
      partsUsed: JSON.stringify([{ name: 'Dräger Expiratory Valve Diaphragm Kit', qty: 1, cost: 9800 }]),
      laborHours: 3.5,
      slaDeadline: relDays(-5.83),
      escalationLevel: 0,
      capaRequired: true,
      capaId: 'capa-001',
      vendorId: 'vend-01',
      signedOffBy: 'Rohan Kulkarni',
      signedOffAt: relDays(-5.84),
      supervisorApprovedBy: 'Ananya Sharma (BME Head)',
      createdAt: relDays(-6),
      updatedAt: nowIso,
    },
    {
      id: 'wo-010',
      assetId: 'ast-019',
      hospitalId: 'hosp-01',
      type: 'CORRECTIVE',
      priority: 'HIGH',
      status: 'CLOSED',
      reportedBy: 'CSSD Supervisor',
      assignedTo: 'Rajesh Patel',
      reportedAt: relDays(-4.5),
      acknowledgedAt: relDays(-4.4),
      closedAt: relDays(-4.1),
      faultDescription: 'Chamber vacuum leak test failed at -0.82 bar.',
      findings: 'Replaced chamber door silicone gasket and verified 3 biological spore runs.',
      partsUsed: JSON.stringify([
        { name: 'Getinge Silicone Door Seal Gasket', qty: 1, cost: 16500 },
        { name: 'Bowie-Dick Test Pack', qty: 3, cost: 450 },
      ]),
      laborHours: 4.0,
      slaDeadline: relDays(-4.0),
      escalationLevel: 0,
      capaRequired: true,
      capaId: 'capa-002',
      vendorId: null,
      signedOffBy: 'Rajesh Patel',
      signedOffAt: relDays(-4.05),
      supervisorApprovedBy: 'Ananya Sharma (BME Head)',
      createdAt: relDays(-4.5),
      updatedAt: nowIso,
    },
  ];

  const activities: WorkOrderActivity[] = [
    { id: 'act-001', workOrderId: 'wo-001', action: 'CREATED', fromStatus: null, toStatus: 'OPEN', note: 'Work order logged after O2 valve pressure drift alarm.', performedBy: 'Dr. Kavita Rao', createdAt: relHours(-5.5) },
    { id: 'act-002', workOrderId: 'wo-002', action: 'CREATED', fromStatus: null, toStatus: 'OPEN', note: 'Crash cart check detected slow capacitor charge time.', performedBy: 'ICU Charge Nurse', createdAt: relHours(-3.3) },
    { id: 'act-003', workOrderId: 'wo-002', action: 'STATUS_CHANGE', fromStatus: 'OPEN', toStatus: 'ACKNOWLEDGED', note: 'Dispatched to ICU Crash Cart A.', performedBy: 'Rajesh Patel', createdAt: relHours(-2.8) },
    { id: 'act-004', workOrderId: 'wo-002', action: 'STATUS_CHANGE', fromStatus: 'ACKNOWLEDGED', toStatus: 'IN_PROGRESS', note: 'Impedance & discharge board diagnostics underway.', performedBy: 'Rajesh Patel', createdAt: relHours(-2.2) },
    { id: 'act-005', workOrderId: 'wo-003', action: 'CREATED', fromStatus: null, toStatus: 'OPEN', note: 'Failed pO2 calibration linearity check.', performedBy: 'ER Lab Lead', createdAt: relHours(-3.5) },
    { id: 'act-006', workOrderId: 'wo-003', action: 'STATUS_CHANGE', fromStatus: 'OPEN', toStatus: 'PENDING_CAPA', note: 'Unit clinically locked out; awaiting 5-Why CAPA sign-off.', performedBy: 'Priya Iyer', createdAt: relHours(-3.0) },
    { id: 'act-007', workOrderId: 'wo-005', action: 'CREATED', fromStatus: null, toStatus: 'OPEN', note: 'Quarterly CT PM schedule generated.', performedBy: 'BME Scheduler', createdAt: relHours(-8.0) },
    { id: 'act-008', workOrderId: 'wo-005', action: 'STATUS_CHANGE', fromStatus: 'OPEN', toStatus: 'ACKNOWLEDGED', note: 'Vendor engineer confirmed PM window.', performedBy: 'Sneha Nair', createdAt: relHours(-7.2) },
    { id: 'act-009', workOrderId: 'wo-009', action: 'CREATED', fromStatus: null, toStatus: 'OPEN', note: 'High expiratory resistance alert reported in ICU Bed 01.', performedBy: 'Dr. Kavita Rao', createdAt: relDays(-6) },
    { id: 'act-010', workOrderId: 'wo-009', action: 'STATUS_CHANGE', fromStatus: 'OPEN', toStatus: 'IN_PROGRESS', note: 'Disassembled expiratory block for valve inspection.', performedBy: 'Rohan Kulkarni', createdAt: relDays(-5.92) },
    { id: 'act-011', workOrderId: 'wo-009', action: 'CAPA_SAVED', fromStatus: 'IN_PROGRESS', toStatus: 'PENDING_CAPA', note: '5-Why CAPA CAPA-001 documented and verified.', performedBy: 'Rajesh Patel', createdAt: relDays(-5.88) },
    { id: 'act-012', workOrderId: 'wo-009', action: 'STATUS_CHANGE', fromStatus: 'PENDING_CAPA', toStatus: 'CLOSED', note: 'Verified flow sensor calibration and closed work order.', performedBy: 'Rohan Kulkarni', createdAt: relDays(-5.85) },
    { id: 'act-013', workOrderId: 'wo-009', action: 'SIGNED_OFF', fromStatus: 'CLOSED', toStatus: 'CLOSED', note: 'Digital BME Head clinical release sign-off recorded.', performedBy: 'Ananya Sharma (BME Head)', createdAt: relDays(-5.84) },
  ];

  const photos: WorkOrderPhoto[] = [
    {
      id: 'pho-001',
      workOrderId: 'wo-001',
      caption: 'O2 proportional valve pressure trace (+14% drift)',
      imageUrl: makeEvidenceSvg('O2 Valve Drift Waveform', 'WO-001 · SN-EV8-4402', 'Peak Drift: +14.2 cmH2O · Self-Test Fail', '#E11D48'),
      uploadedBy: 'Rajesh Patel',
      createdAt: relHours(-4.5),
    },
    {
      id: 'pho-002',
      workOrderId: 'wo-001',
      caption: 'Clinical Lockout Tag applied at ICU Bed 02',
      imageUrl: makeEvidenceSvg('ICU Bed 02 Isolation Tag', 'LOCKOUT · CLINICAL SAFETY', 'Device Isolated · Tagged Out of Service', '#F59E0B'),
      uploadedBy: 'Dr. Kavita Rao',
      createdAt: relHours(-4.2),
    },
    {
      id: 'pho-003',
      workOrderId: 'wo-002',
      caption: 'Defibrillator 200J discharge waveform capture',
      imageUrl: makeEvidenceSvg('200J Capacitor Charge Curve', 'WO-002 · SN-ZRS-3310', 'Charge Time: 8.6s (Threshold <= 7.0s)', '#F97316'),
      uploadedBy: 'Rajesh Patel',
      createdAt: relHours(-2.1),
    },
    {
      id: 'pho-004',
      workOrderId: 'wo-009',
      caption: 'Post-repair expiratory flow verification pass',
      imageUrl: makeEvidenceSvg('Flow Sensor Post-Repair Pass', 'WO-009 · SN-EV8-4401', 'Resistance: 1.8 cmH2O/L/s · PASS', '#1D9E75'),
      uploadedBy: 'Rohan Kulkarni',
      createdAt: relDays(-5.85),
    },
  ];

  // 8 PM Schedules (2 overdue -> 6 of 8 on time => "Partial")
  const pmSchedules: PreventiveMaintenanceSchedule[] = [
    { id: 'pm-001', assetId: 'ast-001', triggerType: 'MULTI_CONDITION', logicOperator: 'OR', intervalDays: 180, intervalHours: 2000, intervalCycles: null, thresholdValue: 45, thresholdOperator: '>', lastCompletedAt: relDays(-176), nextDueAt: relDays(4), standardClause: 'NABH', checklistTemplateId: 'CHK-VENT-800', assignedTo: 'Rajesh Patel', status: 'DUE_SOON', overdueBlockDays: 14, lastChecklistNotes: null },
    { id: 'pm-002', assetId: 'ast-002', triggerType: 'CALENDAR', logicOperator: 'OR', intervalDays: 90, intervalHours: null, intervalCycles: null, thresholdValue: null, thresholdOperator: null, lastCompletedAt: relDays(-95), nextDueAt: relDays(-5), standardClause: 'NABH', checklistTemplateId: 'CHK-VENT-800', assignedTo: 'Rohan Kulkarni', status: 'OVERDUE', overdueBlockDays: 14, lastChecklistNotes: null },
    { id: 'pm-003', assetId: 'ast-008', triggerType: 'USE_CYCLES', logicOperator: 'OR', intervalDays: 90, intervalHours: null, intervalCycles: 5000, thresholdValue: null, thresholdOperator: null, lastCompletedAt: relDays(-83), nextDueAt: relDays(7), standardClause: 'NABH', checklistTemplateId: 'CHK-CT-64', assignedTo: 'Sneha Nair', status: 'SCHEDULED', overdueBlockDays: 21, lastChecklistNotes: null },
    { id: 'pm-004', assetId: 'ast-015', triggerType: 'MULTI_CONDITION', logicOperator: 'AND', intervalDays: 180, intervalHours: 1500, intervalCycles: 600, thresholdValue: null, thresholdOperator: null, lastCompletedAt: relDays(-120), nextDueAt: relDays(60), standardClause: 'NABH', checklistTemplateId: 'CHK-ANAES-500', assignedTo: 'Rohan Kulkarni', status: 'SCHEDULED', overdueBlockDays: 14, lastChecklistNotes: null },
    { id: 'pm-005', assetId: 'ast-004', triggerType: 'CALENDAR', logicOperator: 'OR', intervalDays: 30, intervalHours: null, intervalCycles: null, thresholdValue: null, thresholdOperator: null, lastCompletedAt: relDays(-28), nextDueAt: relDays(2), standardClause: 'NABH', checklistTemplateId: 'CHK-DEFIB-ALS', assignedTo: 'Rajesh Patel', status: 'DUE_SOON', overdueBlockDays: 7, lastChecklistNotes: null },
    { id: 'pm-006', assetId: 'ast-005', triggerType: 'RUN_HOURS', logicOperator: 'OR', intervalDays: 90, intervalHours: 2000, intervalCycles: null, thresholdValue: null, thresholdOperator: null, lastCompletedAt: relDays(-92), nextDueAt: relDays(-2), standardClause: 'NABH', checklistTemplateId: 'CHK-STD-GEN', assignedTo: 'Rajesh Patel', status: 'OVERDUE', overdueBlockDays: 14, lastChecklistNotes: null },
    { id: 'pm-007', assetId: 'ast-007', triggerType: 'CALENDAR', logicOperator: 'OR', intervalDays: 180, intervalHours: null, intervalCycles: null, thresholdValue: null, thresholdOperator: null, lastCompletedAt: relDays(-164), nextDueAt: relDays(16), standardClause: 'NABH', checklistTemplateId: 'CHK-STD-GEN', assignedTo: 'Sneha Nair', status: 'SCHEDULED', overdueBlockDays: 14, lastChecklistNotes: null },
    { id: 'pm-008', assetId: 'ast-019', triggerType: 'USE_CYCLES', logicOperator: 'OR', intervalDays: 90, intervalHours: null, intervalCycles: 1000, thresholdValue: null, thresholdOperator: null, lastCompletedAt: relDays(-68), nextDueAt: relDays(22), standardClause: 'NABH', checklistTemplateId: 'CHK-STD-GEN', assignedTo: 'Rajesh Patel', status: 'SCHEDULED', overdueBlockDays: 14, lastChecklistNotes: null },
  ];

  // 4 Calibration Records (1 failed & locked out, 2 expiring at +6d and +10d -> "Gap")
  const calibrations: Calibration[] = [
    { id: 'cal-001', assetId: 'ast-001', protocolId: 'PROTO-VENT-FLOW', performedBy: 'Priya Iyer (NABL)', performedAt: relDays(-120), nextDueAt: relDays(245), preReading: 500.0, postReading: 501.2, toleranceMin: 485.0, toleranceMax: 515.0, unit: 'mL', result: 'PASS', referenceStandard: 'Fluke Biomedical VT900A Gas Flow Analyzer', certificateUrl: '/api/v1/calibrations/cal-001/certificate-doc', externalLabId: 'lab-nabl-01', externalLabName: 'MedMetro NABL Calibration Labs', labAccreditationNo: 'CC-2948-NABL', labCertificateNo: 'NABL-CERT-0814', certificateFileName: 'cal-001-vent-flow.pdf', isClinicallyBlocked: false, blockedAt: null, unblockedAt: null },
    { id: 'cal-002', assetId: 'ast-014', protocolId: 'PROTO-BGA-PO2', performedBy: 'Priya Iyer (NABL)', performedAt: relDays(-2), nextDueAt: relDays(180), preReading: 106.4, postReading: 106.2, toleranceMin: 95.0, toleranceMax: 105.0, unit: 'mmHg', result: 'FAIL', referenceStandard: 'NIST SRM 186g Gas Reference Standard', certificateUrl: '/api/v1/calibrations/cal-002/certificate-doc', externalLabId: 'lab-nabl-01', externalLabName: 'MedMetro NABL Calibration Labs', labAccreditationNo: 'CC-2948-NABL', labCertificateNo: 'NABL-CERT-1192', certificateFileName: 'cal-002-bga-po2-fail.pdf', isClinicallyBlocked: true, blockedAt: relDays(-2), unblockedAt: null },
    { id: 'cal-003', assetId: 'ast-003', protocolId: 'PROTO-NIBP-SIM', performedBy: 'Rajesh Patel', performedAt: relDays(-355), nextDueAt: relDays(10), preReading: 120.0, postReading: 120.5, toleranceMin: 117.0, toleranceMax: 123.0, unit: 'mmHg', result: 'PASS', referenceStandard: 'Fluke ProSim 8 Vital Signs Simulator', certificateUrl: '/api/v1/calibrations/cal-003/certificate-doc', externalLabId: null, externalLabName: null, labAccreditationNo: null, labCertificateNo: null, certificateFileName: 'cal-003-nibp-cert.pdf', isClinicallyBlocked: false, blockedAt: null, unblockedAt: null },
    { id: 'cal-004', assetId: 'ast-005', protocolId: 'PROTO-INF-RATE', performedBy: 'Priya Iyer (NABL)', performedAt: relDays(-359), nextDueAt: relDays(6), preReading: 100.0, postReading: 100.4, toleranceMin: 98.0, toleranceMax: 102.0, unit: 'mL/hr', result: 'PASS', referenceStandard: 'Fluke IDA-5 Infusion Device Analyzer', certificateUrl: '/api/v1/calibrations/cal-004/certificate-doc', externalLabId: 'lab-nabl-01', externalLabName: 'MedMetro NABL Calibration Labs', labAccreditationNo: 'CC-2948-NABL', labCertificateNo: 'NABL-CERT-4410', certificateFileName: 'cal-004-infusion-cert.pdf', isClinicallyBlocked: false, blockedAt: null, unblockedAt: null },
  ];

  // 2 Contracts with relative dates
  const contracts: Contract[] = [
    {
      id: 'ctr-001',
      vendorId: 'vend-01',
      hospitalId: 'hosp-01',
      contractType: 'CMC',
      startDate: relDays(-341),
      endDate: relDays(24),
      responseTimeHours: 4,
      visitFrequency: 'Quarterly Preventive + Unlimited Breakdown',
      coveredAssetIds: ['ast-001', 'ast-002', 'ast-015'],
      contractValue: 1450000,
      paymentTerms: 'Quarterly in arrears',
      status: 'EXPIRING',
      renewalReminderSentAt: relDays(-4),
      visitLog: [
        { date: relDateKey(-79), engineer: 'Rohan Kulkarni', notes: 'Q3 ventilator PM & O2 cell replacement completed' },
        { date: relDateKey(-6), engineer: 'Rohan Kulkarni', notes: 'Emergency valve inspection on Evita V800 #1' },
      ],
    },
    {
      id: 'ctr-002',
      vendorId: 'vend-02',
      hospitalId: 'hosp-01',
      contractType: 'AMC',
      startDate: relDays(-270),
      endDate: relDays(240),
      responseTimeHours: 6,
      visitFrequency: 'Bi-Annual Comprehensive Inspection',
      coveredAssetIds: ['ast-007', 'ast-008', 'ast-011', 'ast-012'],
      contractValue: 3680000,
      paymentTerms: 'Annual advance 50% / 50% mid-term',
      status: 'ACTIVE',
      renewalReminderSentAt: null,
      visitLog: [
        { date: relDateKey(-100), engineer: 'Sneha Nair', notes: 'Revolution EVO CT tube heat exchanger service' },
      ],
    },
  ];

  // 6 Plain-Language NABH Readiness Rows (3 COMPLIANT, 2 PENDING, 1 GAP; zero clause/rule numbers)
  const complianceRecords: ComplianceRecord[] = [
    {
      id: 'comp-001',
      hospitalId: 'hosp-01',
      standard: 'NABH',
      clauseId: 'EQP-INV',
      clauseName: 'Equipment Inventory and Logs',
      requiredEvidence: 'every device registered and logged',
      evidenceLinked: '20 of 20 linked',
      gapSummary: 'All active devices registered with UMDNS classification, serial tracking, and risk scores',
      status: 'COMPLIANT',
      evidenceWorkOrderIds: ['wo-009', 'wo-010'],
      evidenceCalibrationIds: [],
      lastCheckedAt: nowIso,
    },
    {
      id: 'comp-002',
      hospitalId: 'hosp-01',
      standard: 'NABH',
      clauseId: 'PM-SCHED',
      clauseName: 'Preventive Maintenance',
      requiredEvidence: 'schedules completed on time',
      evidenceLinked: '6 of 8 on time',
      gapSummary: 'ICU Mechanical Ventilator #2 (PM-002), Syringe Infusion Pump #1 (PM-006)',
      status: 'PENDING',
      evidenceWorkOrderIds: ['wo-005'],
      evidenceCalibrationIds: [],
      lastCheckedAt: nowIso,
    },
    {
      id: 'comp-003',
      hospitalId: 'hosp-01',
      standard: 'NABH',
      clauseId: 'CAL-TRACE',
      clauseName: 'Calibration',
      requiredEvidence: 'current, traceable certificates, failed units locked out',
      evidenceLinked: '3 of 4 current',
      gapSummary: 'Point-of-Care Blood Gas Analyzer (CAL-002 — failed & clinically locked out)',
      status: 'GAP',
      evidenceWorkOrderIds: ['wo-003'],
      evidenceCalibrationIds: ['cal-002', 'cal-003', 'cal-004'],
      lastCheckedAt: nowIso,
    },
    {
      id: 'comp-004',
      hospitalId: 'hosp-01',
      standard: 'NABH',
      clauseId: 'BRK-RESP',
      clauseName: 'Breakdown Handling',
      requiredEvidence: 'complaints logged, response time, repairs',
      evidenceLinked: '10 of 12 within SLA',
      gapSummary: 'CL-0001 (ICU Mechanical Ventilator #2 — SLA exceeded), CL-0002 (Biphasic Defibrillator & AED — approaching SLA)',
      status: 'PENDING',
      evidenceWorkOrderIds: ['wo-001', 'wo-004', 'wo-006'],
      evidenceCalibrationIds: [],
      lastCheckedAt: nowIso,
    },
    {
      id: 'comp-005',
      hospitalId: 'hosp-01',
      standard: 'NABH',
      clauseId: 'CAPA-COMP',
      clauseName: 'Corrective and Preventive Action (CAPA)',
      requiredEvidence: 'root cause recorded and verified on critical repairs',
      evidenceLinked: '2 of 2 verified',
      gapSummary: 'Root cause and effectiveness verification recorded on all closed critical repairs',
      status: 'COMPLIANT',
      evidenceWorkOrderIds: ['wo-009', 'wo-010'],
      evidenceCalibrationIds: [],
      lastCheckedAt: nowIso,
    },
    {
      id: 'comp-006',
      hospitalId: 'hosp-01',
      standard: 'NABH',
      clauseId: 'STAFF-COMP',
      clauseName: 'Staff Competency',
      requiredEvidence: 'technician qualifications on record',
      evidenceLinked: '6 of 6 on record',
      gapSummary: 'All active biomedical engineers and calibration specialists have documented credentials',
      status: 'COMPLIANT',
      evidenceWorkOrderIds: [],
      evidenceCalibrationIds: [],
      lastCheckedAt: nowIso,
    },
  ];

  const notifications: NotificationItem[] = [
    { id: 'notif-001', title: 'SLA Breached — Level 1 Escalation', message: 'WO-001 (ICU Mechanical Ventilator #2) exceeded SLA window by 1.5h. Escalated to BME Head.', severity: 'CRITICAL', channel: 'IN_APP', targetRole: 'ALL', entityType: 'work_order', entityId: 'wo-001', read: false, createdAt: relHours(-1.5) },
    { id: 'notif-002', title: 'Clinical Lockout Triggered', message: 'Point-of-Care Blood Gas Analyzer (SN-RAB-7021) failed pO2 calibration and has been clinically blocked.', severity: 'CRITICAL', channel: 'WHATSAPP', targetRole: 'ALL', entityType: 'calibration', entityId: 'cal-002', read: false, createdAt: relDays(-2) },
    { id: 'notif-003', title: 'PM Due in 4 Days', message: 'ICU Mechanical Ventilator #1 multi-condition PM is due in 4 days.', severity: 'WARNING', channel: 'EMAIL', targetRole: 'ALL', entityType: 'pm', entityId: 'pm-001', read: false, createdAt: relHours(-4) },
    { id: 'notif-004', title: 'Contract Expiring in 24 Days', message: 'Dräger MedTech CMC (CTR-001) expires in 24 days. Renewal workflow pending.', severity: 'WARNING', channel: 'EMAIL', targetRole: 'BME_HEAD', entityType: 'contract', entityId: 'ctr-001', read: false, createdAt: relDays(-1) },
    { id: 'notif-005', title: 'Calibration Due in 6 Days', message: 'Syringe Infusion Pump #1 calibration due in 6 days.', severity: 'INFO', channel: 'PUSH', targetRole: 'ALL', entityType: 'calibration', entityId: 'cal-004', read: true, createdAt: relDays(-1) },
  ];

  const scheduledReports: ScheduledReport[] = [
    { id: 'rep-001', name: 'Monthly NABH Biomedical Readiness & MTTR Executive Summary', module: 'COMPLIANCE_AUDIT', frequency: 'MONTHLY', recipients: 'bme.head@sunmedx.org, admin.exec@sunmedx.org', format: 'PDF', lastRunAt: relDays(-15), createdAt: relDays(-45) },
    { id: 'rep-002', name: 'Weekly Vendor SLA & Open Critical Work Orders Digest', module: 'VENDOR_SLA', frequency: 'WEEKLY', recipients: 'bme.head@sunmedx.org', format: 'CSV', lastRunAt: relDays(-3), createdAt: relDays(-30) },
  ];

  const subscriptionPlans: SubscriptionPlan[] = [
    {
      id: 'plan-starter',
      code: 'STARTER_CLINIC',
      name: 'Starter Clinic',
      monthlyPriceInr: 12500,
      monthlyPriceUsd: 149,
      maxAssets: 150,
      maxUsers: 10,
      whiteLabelEnabled: false,
      features: ['UMDNS Asset Registry', 'Work Orders & QR Tags', 'Calendar PM Schedules'],
      active: true,
    },
    {
      id: 'plan-pro',
      code: 'HOSPITAL_PRO',
      name: 'Tertiary Hospital Pro',
      monthlyPriceInr: 39000,
      monthlyPriceUsd: 449,
      maxAssets: 750,
      maxUsers: 40,
      whiteLabelEnabled: true,
      features: ['NABL Calibration Lockout', '5-Why CAPA Gates', 'NABH Evidence Pack', 'Custom Logo & Colors'],
      active: true,
    },
    {
      id: 'plan-enterprise',
      code: 'ENTERPRISE_NETWORK',
      name: 'Multi-Hospital Enterprise',
      monthlyPriceInr: 85000,
      monthlyPriceUsd: 999,
      maxAssets: 3500,
      maxUsers: 150,
      whiteLabelEnabled: true,
      features: ['NABH Readiness Engine', 'Vendor AMC/CMC SLA Portal', 'OpenAPI 3.0 REST Access', 'Custom Domain White-Label'],
      active: true,
    },
    {
      id: 'plan-whitelabel',
      code: 'WHITE_LABEL_OEM',
      name: 'White-Label Partner',
      monthlyPriceInr: 145000,
      monthlyPriceUsd: 1799,
      maxAssets: 10000,
      maxUsers: 500,
      whiteLabelEnabled: true,
      features: ['Full White-Label Domain', 'Unlimited Role Policies', 'Dedicated Gateway Billing', 'Priority Engineering SLA'],
      active: true,
    },
  ];

  const saasClients: SaasClient[] = [
    {
      id: 'client-flagship',
      hospitalId: 'hosp-01',
      name: 'SunMedX Flagship Medical Center',
      slug: 'flagship-mumbai',
      customDomain: '',
      brandName: 'SunMedX Flagship',
      brandSubtitle: 'Biomedical Engineering CMMS',
      logoUrl: '',
      primaryColor: '#211D70',
      accentColor: '#D9232E',
      status: 'ACTIVE',
      planId: 'plan-enterprise',
      planName: 'Multi-Hospital Enterprise',
      maxAssets: 3500,
      maxUsers: 150,
      enabledModules: ['ASSETS', 'WORK_ORDERS', 'CALL_LOG', 'PM', 'CALIBRATION', 'CONTRACTS', 'COMPLIANCE', 'API_DOCS'],
      allowedRoles: ['BME_HEAD', 'BME_TECHNICIAN', 'HOSPITAL_ADMIN', 'VENDOR', 'CALIBRATION_LAB'],
      convertedFromLeadId: '',
      billingEmail: 'bme.head@sunmedx.org',
      renewalDate: relDays(300),
      createdAt: relDays(-60),
      updatedAt: nowIso,
    },
  ];

  const paymentGatewayConfig: PaymentGatewayConfig = {
    activeProvider: 'BOTH',
    mode: 'TEST',
    defaultCurrency: 'INR',
    razorpayEnabled: true,
    stripeEnabled: true,
    razorpayUpiEnabled: true,
    razorpayConfigured: false,
    stripeConfigured: false,
    razorpayPublishableId: '',
    stripePublishableKey: '',
    updatedAt: nowIso,
  };

  const saasInvoices: SaasInvoice[] = [
    {
      id: 'inv-1001',
      clientId: 'client-flagship',
      clientName: 'SunMedX Flagship Medical Center',
      planId: 'plan-enterprise',
      planName: 'Multi-Hospital Enterprise',
      gateway: 'RAZORPAY',
      amount: 85000,
      currency: 'INR',
      status: 'PAID',
      gatewayOrderId: 'order_rzp_flagship01',
      checkoutUrl: '',
      paidAt: relDays(-4),
      createdAt: relDays(-4),
    },
  ];

  // 12 Call Logs (logged 5 minutes to 3 days ago; 1 breached by 1h, 1 at risk 55%, 10 within SLA)
  const callLogs: CallLog[] = [
    {
      id: 'CL-0001',
      receivedAt: relMinutes(-300), // 5h ago (Critical 4h SLA -> breached by 1h, < 6h)
      loggedBy: 'Rajesh Patel (Sr. BME Tech)',
      callerName: 'Dr. Kavita Rao',
      callerDepartment: 'ICU',
      callerPhone: '+91 98201 44102',
      channel: 'Phone',
      assetId: 'ast-002',
      assetFreeText: null,
      complaintCategory: 'Safety Concern',
      complaintDescription: 'O2 proportional valve pressure drift alarm during pre-use ventilation check; patient shifted to backup unit.',
      priority: 'Critical',
      status: 'New',
      acknowledgedAt: null,
      acknowledgedBy: null,
      linkedWorkOrderId: null,
      resolutionNote: null,
      closedAt: null,
      escalationLevel: 1,
      createdAt: relMinutes(-300),
      updatedAt: relMinutes(-300),
    },
    {
      id: 'CL-0002',
      receivedAt: relMinutes(-132), // 2.2h ago (55% of 4h Critical SLA -> At Risk WARNING_50)
      loggedBy: 'Ananya Sharma (BME Head)',
      callerName: 'Nurse Rekha Menon',
      callerDepartment: 'ICU',
      callerPhone: '+91 98204 77810',
      channel: 'WhatsApp',
      assetId: 'ast-004',
      assetFreeText: null,
      complaintCategory: 'Alarm/Error',
      complaintDescription: 'Crash cart biphasic defibrillator reports slow capacitor charge warning (>8s) on morning 30J test.',
      priority: 'Critical',
      status: 'New',
      acknowledgedAt: null,
      acknowledgedBy: null,
      linkedWorkOrderId: null,
      resolutionNote: null,
      closedAt: null,
      escalationLevel: 1,
      createdAt: relMinutes(-132),
      updatedAt: relMinutes(-132),
    },
    {
      id: 'CL-0003',
      receivedAt: relDays(-3),
      loggedBy: 'Rajesh Patel (Sr. BME Tech)',
      callerName: 'Dr. Kavita Rao',
      callerDepartment: 'ICU',
      callerPhone: '+91 98201 44102',
      channel: 'Phone',
      assetId: 'ast-001',
      assetFreeText: null,
      complaintCategory: 'Breakdown',
      complaintDescription: 'High expiratory resistance alert triggered during weaning trial at ICU Bed 01.',
      priority: 'Critical',
      status: 'Converted to WO',
      acknowledgedAt: relMinutes(-3 * 1440 + 12),
      acknowledgedBy: 'Rajesh Patel (Sr. BME Tech)',
      linkedWorkOrderId: 'wo-009',
      resolutionNote: 'Converted to corrective WO-009; expiratory diaphragm replaced and verified.',
      closedAt: null,
      escalationLevel: 0,
      createdAt: relDays(-3),
      updatedAt: relMinutes(-3 * 1440 + 15),
    },
    {
      id: 'CL-0004',
      receivedAt: relMinutes(-110),
      loggedBy: 'Ananya Sharma (BME Head)',
      callerName: 'Sr. Nurse Priya Nair',
      callerDepartment: 'ICU',
      callerPhone: '+91 98205 12990',
      channel: 'QR Scan',
      assetId: 'ast-001',
      assetFreeText: null,
      complaintCategory: 'Alarm/Error',
      complaintDescription: 'Intermittent proximal flow sensor occlusion alert during nebulization cycle.',
      priority: 'High',
      status: 'Acknowledged',
      acknowledgedAt: relMinutes(-92),
      acknowledgedBy: 'Rajesh Patel (Sr. BME Tech)',
      linkedWorkOrderId: null,
      resolutionNote: null,
      closedAt: null,
      escalationLevel: 0,
      createdAt: relMinutes(-110),
      updatedAt: relMinutes(-92),
    },
    {
      id: 'CL-0005',
      receivedAt: relDays(-2),
      loggedBy: 'Rajesh Patel (Sr. BME Tech)',
      callerName: 'Dr. Sameer Kulkarni',
      callerDepartment: 'ICU',
      callerPhone: '+91 98208 33140',
      channel: 'Walk-in',
      assetId: 'ast-001',
      assetFreeText: null,
      complaintCategory: 'Performance Issue',
      complaintDescription: 'Inspiratory tidal volume reading fluctuating +/- 8% compared to clinical monitor spirometry.',
      priority: 'High',
      status: 'Closed',
      acknowledgedAt: relMinutes(-2 * 1440 + 18),
      acknowledgedBy: 'Rajesh Patel (Sr. BME Tech)',
      linkedWorkOrderId: null,
      resolutionNote: 'Flow sensor water trap drained and zero-calibrated at bedside; verified 500mL within +/-2%.',
      closedAt: relMinutes(-2 * 1440 + 55),
      escalationLevel: 0,
      createdAt: relDays(-2),
      updatedAt: relMinutes(-2 * 1440 + 55),
    },
    {
      id: 'CL-0006',
      receivedAt: relDays(-1.15),
      loggedBy: 'Ananya Sharma (BME Head)',
      callerName: 'Dr. Meera Iyer',
      callerDepartment: 'OT',
      callerPhone: '+91 98203 90011',
      channel: 'Email',
      assetId: 'ast-015',
      assetFreeText: null,
      complaintCategory: 'Safety Concern',
      complaintDescription: 'Pre-OT leak check detected 65 mL/min fresh-gas circuit leak in Modular OT-1 before morning list.',
      priority: 'High',
      status: 'Converted to WO',
      acknowledgedAt: relMinutes(-Math.round(1.15 * 1440) + 15),
      acknowledgedBy: 'Ananya Sharma (BME Head)',
      linkedWorkOrderId: 'wo-006',
      resolutionNote: 'Escalated to inspection WO-006 with Dräger AMC engineer.',
      closedAt: null,
      escalationLevel: 0,
      createdAt: relDays(-1.15),
      updatedAt: relDays(-1.1),
    },
    {
      id: 'CL-0007',
      receivedAt: relDays(-1.25),
      loggedBy: 'Rajesh Patel (Sr. BME Tech)',
      callerName: 'Dr. Arjun Deshmukh',
      callerDepartment: 'Radiology',
      callerPhone: '+91 98207 51204',
      channel: 'Phone',
      assetId: 'ast-011',
      assetFreeText: null,
      complaintCategory: 'Performance Issue',
      complaintDescription: 'Phased-array cardiac probe showing 20-degree sector dropout during cardiology echo clinic.',
      priority: 'High',
      status: 'Converted to WO',
      acknowledgedAt: relMinutes(-Math.round(1.25 * 1440) + 14),
      acknowledgedBy: 'Rajesh Patel (Sr. BME Tech)',
      linkedWorkOrderId: 'wo-004',
      resolutionNote: 'Converted to WO-004 for transducer strain-relief repair with GE Precision Care.',
      closedAt: null,
      escalationLevel: 0,
      createdAt: relDays(-1.25),
      updatedAt: relDays(-1.2),
    },
    {
      id: 'CL-0008',
      receivedAt: relHours(-26),
      loggedBy: 'Rajesh Patel (Sr. BME Tech)',
      callerName: 'ER Lab Lead Vikas Joshi',
      callerDepartment: 'ER',
      callerPhone: '+91 98206 44321',
      channel: 'Walk-in',
      assetId: 'ast-014',
      assetFreeText: null,
      complaintCategory: 'Consumable/Accessory',
      complaintDescription: 'ER blood gas analyzer paper thermal printer jammed during shift change; requested thermal roll & cleaning.',
      priority: 'Medium',
      status: 'Resolved at Call',
      acknowledgedAt: relMinutes(-1550),
      acknowledgedBy: 'Rajesh Patel (Sr. BME Tech)',
      linkedWorkOrderId: null,
      resolutionNote: 'Cleared paper feed roller debris and loaded fresh thermal roll; test slip verified.',
      closedAt: relMinutes(-1535),
      escalationLevel: 0,
      createdAt: relHours(-26),
      updatedAt: relMinutes(-1535),
    },
    {
      id: 'CL-0009',
      receivedAt: relMinutes(-5),
      loggedBy: 'Ananya Sharma (BME Head)',
      callerName: 'Nurse Sunita Verma',
      callerDepartment: 'NICU',
      callerPhone: '+91 98209 61882',
      channel: 'WhatsApp',
      assetId: 'ast-007',
      assetFreeText: null,
      complaintCategory: 'Request for Service',
      complaintDescription: 'Skin temperature probe adhesive sensor replacement requested for Giraffe Omnibed at Step-Down 2.',
      priority: 'Low',
      status: 'Resolved at Call',
      acknowledgedAt: relMinutes(-2),
      acknowledgedBy: 'Rajesh Patel (Sr. BME Tech)',
      linkedWorkOrderId: null,
      resolutionNote: 'Supplied sealed OEM reusable skin probe and verified 36.5°C reference reading with NICU charge nurse.',
      closedAt: relMinutes(-1),
      escalationLevel: 0,
      createdAt: relMinutes(-5),
      updatedAt: relMinutes(-1),
    },
    {
      id: 'CL-0010',
      receivedAt: relDays(-3),
      loggedBy: 'Ananya Sharma (BME Head)',
      callerName: 'Tech Imran Khan',
      callerDepartment: 'Radiology',
      callerPhone: '+91 98202 11904',
      channel: 'Email',
      assetId: 'ast-008',
      assetFreeText: null,
      complaintCategory: 'Performance Issue',
      complaintDescription: 'CT gantry table longitudinal laser alignment drift of ~1.5mm noted during phantom QA check.',
      priority: 'Medium',
      status: 'Acknowledged',
      acknowledgedAt: relMinutes(-3 * 1440 + 28),
      acknowledgedBy: 'Ananya Sharma (BME Head)',
      linkedWorkOrderId: null,
      resolutionNote: null,
      closedAt: null,
      escalationLevel: 0,
      createdAt: relDays(-3),
      updatedAt: relMinutes(-3 * 1440 + 28),
    },
    {
      id: 'CL-0011',
      receivedAt: relDays(-2.5),
      loggedBy: 'Rajesh Patel (Sr. BME Tech)',
      callerName: 'OT Scrub Lead Asha Rao',
      callerDepartment: 'OT',
      callerPhone: '+91 98203 74220',
      channel: 'QR Scan',
      assetId: 'ast-016',
      assetFreeText: null,
      complaintCategory: 'Alarm/Error',
      complaintDescription: 'Return electrode REM impedance alert triggered when using disposable dispersive pad in Modular OT-2.',
      priority: 'Medium',
      status: 'Closed',
      acknowledgedAt: relMinutes(-Math.round(2.5 * 1440) + 15),
      acknowledgedBy: 'Rajesh Patel (Sr. BME Tech)',
      linkedWorkOrderId: null,
      resolutionNote: 'Inspected patient return cable pin continuity and replaced faulty disposable pad lot; unit passed self-test.',
      closedAt: relMinutes(-Math.round(2.5 * 1440) + 45),
      escalationLevel: 0,
      createdAt: relDays(-2.5),
      updatedAt: relMinutes(-Math.round(2.5 * 1440) + 45),
    },
    {
      id: 'CL-0012',
      receivedAt: relDays(-2.8),
      loggedBy: 'Rajesh Patel (Sr. BME Tech)',
      callerName: 'Dr. Kavita Rao',
      callerDepartment: 'ICU',
      callerPhone: '+91 98201 44102',
      channel: 'WhatsApp',
      assetId: 'ast-001',
      assetFreeText: null,
      complaintCategory: 'Alarm/Error',
      complaintDescription: 'Repeated O2 sensor calibration prompt after overnight humidifier run at ICU Bed 01.',
      priority: 'High',
      status: 'Closed',
      acknowledgedAt: relMinutes(-Math.round(2.8 * 1440) + 20),
      acknowledgedBy: 'Rajesh Patel (Sr. BME Tech)',
      linkedWorkOrderId: null,
      resolutionNote: 'Performed 21%/100% O2 cell calibration and checked paramagnetic sensor zero offset.',
      closedAt: relMinutes(-Math.round(2.8 * 1440) + 65),
      escalationLevel: 0,
      createdAt: relDays(-2.8),
      updatedAt: relMinutes(-Math.round(2.8 * 1440) + 65),
    },
  ];

  const callLogActivities: CallLogActivity[] = [
    { id: 'clact-001', callLogId: 'CL-0001', action: 'LOGGED', fromStatus: null, toStatus: 'New', note: 'Critical breakdown call logged via Phone from ICU (Dr. Kavita Rao).', performedBy: 'Rajesh Patel (Sr. BME Tech)', createdAt: relMinutes(-300) },
    { id: 'clact-002', callLogId: 'CL-0002', action: 'LOGGED', fromStatus: null, toStatus: 'New', note: 'Critical alarm report logged via WhatsApp from ICU (Nurse Rekha Menon).', performedBy: 'Ananya Sharma (BME Head)', createdAt: relMinutes(-132) },
    { id: 'clact-003', callLogId: 'CL-0003', action: 'LOGGED', fromStatus: null, toStatus: 'New', note: 'Ventilator high expiratory resistance call logged.', performedBy: 'Rajesh Patel (Sr. BME Tech)', createdAt: relDays(-3) },
    { id: 'clact-004', callLogId: 'CL-0003', action: 'ACKNOWLEDGED', fromStatus: 'New', toStatus: 'Acknowledged', note: 'Dispatched to ICU Bed 01 within 12 minutes.', performedBy: 'Rajesh Patel (Sr. BME Tech)', createdAt: relMinutes(-3 * 1440 + 12) },
    { id: 'clact-005', callLogId: 'CL-0003', action: 'CONVERTED_TO_WO', fromStatus: 'Acknowledged', toStatus: 'Converted to WO', note: 'Converted into Work Order WO-009 (CAPA required for Life Support).', performedBy: 'Rajesh Patel (Sr. BME Tech)', createdAt: relMinutes(-3 * 1440 + 15) },
    { id: 'clact-006', callLogId: 'CL-0004', action: 'LOGGED', fromStatus: null, toStatus: 'New', note: 'QR Scan call logged for ICU Mechanical Ventilator #1.', performedBy: 'Ananya Sharma (BME Head)', createdAt: relMinutes(-110) },
    { id: 'clact-007', callLogId: 'CL-0004', action: 'ACKNOWLEDGED', fromStatus: 'New', toStatus: 'Acknowledged', note: 'Assigned bedside flow-sensor check; technician en route.', performedBy: 'Rajesh Patel (Sr. BME Tech)', createdAt: relMinutes(-92) },
    { id: 'clact-008', callLogId: 'CL-0005', action: 'LOGGED', fromStatus: null, toStatus: 'New', note: 'Walk-in complaint logged for ICU Mechanical Ventilator #1.', performedBy: 'Rajesh Patel (Sr. BME Tech)', createdAt: relDays(-2) },
    { id: 'clact-009', callLogId: 'CL-0005', action: 'CLOSED', fromStatus: 'Acknowledged', toStatus: 'Closed', note: 'Flow sensor water trap drained and zero-calibrated; closed.', performedBy: 'Rajesh Patel (Sr. BME Tech)', createdAt: relMinutes(-2 * 1440 + 55) },
    { id: 'clact-010', callLogId: 'CL-0006', action: 'CONVERTED_TO_WO', fromStatus: 'Acknowledged', toStatus: 'Converted to WO', note: 'Converted to inspection Work Order WO-006.', performedBy: 'Ananya Sharma (BME Head)', createdAt: relDays(-1.1) },
    { id: 'clact-011', callLogId: 'CL-0007', action: 'CONVERTED_TO_WO', fromStatus: 'Acknowledged', toStatus: 'Converted to WO', note: 'Converted to corrective Work Order WO-004.', performedBy: 'Rajesh Patel (Sr. BME Tech)', createdAt: relDays(-1.2) },
    { id: 'clact-012', callLogId: 'CL-0008', action: 'RESOLVED_AT_CALL', fromStatus: 'Acknowledged', toStatus: 'Resolved at Call', note: 'Thermal paper jam cleared at ER Stat Lab without WO.', performedBy: 'Rajesh Patel (Sr. BME Tech)', createdAt: relMinutes(-1535) },
    { id: 'clact-013', callLogId: 'CL-0009', action: 'RESOLVED_AT_CALL', fromStatus: 'Acknowledged', toStatus: 'Resolved at Call', note: 'Replacement skin temperature probe delivered and verified.', performedBy: 'Rajesh Patel (Sr. BME Tech)', createdAt: relMinutes(-1) },
  ];

  return {
    nowIso,
    hospital,
    departments,
    vendors,
    assets,
    capas,
    workOrders,
    activities,
    photos,
    pmSchedules,
    calibrations,
    contracts,
    complianceRecords,
    notifications,
    scheduledReports,
    subscriptionPlans,
    saasClients,
    paymentGatewayConfig,
    saasInvoices,
    callLogs,
    callLogActivities,
  };
}

export async function normalizeLegacyComplianceDataAsync(db: DbClient, nowMs: number = Date.now()): Promise<void> {
  try {
    await db.run(
      `UPDATE preventive_maintenance_schedules
       SET standard_clause = 'NABH'
       WHERE standard_clause != 'NABH'`
    );
    await db.run(
      `UPDATE work_order_photos
       SET image_url = ?
       WHERE id = 'pho-002' AND image_url LIKE '%FMS.8.1%'`,
      [makeEvidenceSvg('ICU Bed 02 Isolation Tag', 'LOCKOUT · CLINICAL SAFETY', 'Device Isolated · Tagged Out of Service', '#F59E0B')]
    );
    await db.run(
      `UPDATE work_orders
       SET parts_used = ?
       WHERE id = 'wo-008' AND parts_used LIKE '%IEC%'`,
      [JSON.stringify([{ name: 'Hospital-Grade Detachable Mains Power Cord', qty: 1, cost: 2400 }])]
    );
    await db.run(
      `UPDATE subscription_plans
       SET features = ?
       WHERE id = 'plan-pro' AND (features LIKE '%JCI%' OR features LIKE '%Audit Binder%')`,
      [JSON.stringify(['NABL Calibration Lockout', '5-Why CAPA Gates', 'NABH Evidence Pack', 'Custom Logo & Colors'])]
    );
    await db.run(
      `UPDATE subscription_plans
       SET features = ?
       WHERE id = 'plan-enterprise' AND (features LIKE '%All Compliance Standards%' OR features LIKE '%HL7%')`,
      [JSON.stringify(['NABH Readiness Engine', 'Vendor AMC/CMC SLA Portal', 'OpenAPI 3.0 REST Access', 'Custom Domain White-Label'])]
    );
    await db.run(
      `UPDATE saas_clients
       SET custom_domain = ''
       WHERE lower(custom_domain) IN ('cmms.sunmedx-flagship.org', 'demo.sunmedx.sbs', 'https://demo.sunmedx.sbs', 'https://demo.sunmedx.sbs/')`
    );

    const legacyComp = await db.get<{ cnt: number }>(
      `SELECT COUNT(*) as cnt FROM compliance_records
       WHERE standard != 'NABH'
          OR clause_id IN ('3.7', '3.8', 'FMS.4.a', 'FMS.4', 'FMS.8.1', 'EC.02.04.03', 'MDR 2017', 'MD-Rule-41')`
    );
    if ((legacyComp?.cnt ?? 0) > 0) {
      const seed = buildDynamicHospitalSeed(nowMs);
      const stmts: Array<{ sql: string; params?: unknown[] }> = [
        { sql: `DELETE FROM compliance_records` },
        ...seed.complianceRecords.map((cp) => ({
          sql: `INSERT INTO compliance_records (
                  id, hospital_id, standard, clause_id, clause_name, required_evidence,
                  evidence_linked, gap_summary, status, evidence_work_order_ids,
                  evidence_calibration_ids, last_checked_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          params: [
            cp.id,
            cp.hospitalId,
            cp.standard,
            cp.clauseId,
            cp.clauseName,
            cp.requiredEvidence ?? '',
            cp.evidenceLinked ?? '',
            cp.gapSummary ?? '',
            cp.status,
            JSON.stringify(cp.evidenceWorkOrderIds),
            JSON.stringify(cp.evidenceCalibrationIds),
            cp.lastCheckedAt,
          ],
        })),
      ];
      await db.batch(stmts);
    }
  } catch (err) {
    console.warn('Non-fatal error normalizing legacy compliance records:', err);
  }
}

const dailyResetInFlight = new WeakMap<DbClient, Promise<void>>();

export async function purgeExpiredDemoUsersAsync(db: DbClient, nowMs: number = Date.now()): Promise<number> {
  try {
    const res = await db.run(
      `DELETE FROM users WHERE is_demo = 1 AND expires_at IS NOT NULL AND expires_at <= ?`,
      [new Date(nowMs).toISOString()]
    );
    return res.changes;
  } catch {
    return 0;
  }
}

export async function ensureDailyDemoResetAsync(db: DbClient, nowMs: number = Date.now()): Promise<void> {
  const existingPromise = dailyResetInFlight.get(db);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async () => {
    try {
      await purgeExpiredDemoUsersAsync(db, nowMs);

      const autoResetCfg = await db
        .get<{ value: string }>(`SELECT value FROM app_config WHERE key = 'demo_auto_reset_daily'`)
        .catch(() => undefined);
      if (autoResetCfg?.value === '0') return;

      const todayIst = getIstDateKey(nowMs);
      const lastResetRow = await db
        .get<{ value: string }>(`SELECT value FROM app_config WHERE key = 'demo_last_reset_ist_date'`)
        .catch(() => undefined);

      // Also detect if existing demo work orders still have the legacy all-LOW priority skew (C:2 H:0 M:0 L:6)
      const skewedRows = await db
        .get<{ cnt: number }>(
          `SELECT COUNT(*) as cnt FROM work_orders WHERE id IN ('wo-003','wo-004','wo-005','wo-006') AND priority = 'LOW'`
        )
        .catch(() => undefined);

      const needsDailyReset =
        !lastResetRow?.value || lastResetRow.value !== todayIst || (skewedRows?.cnt ?? 0) === 4;

      if (!needsDailyReset) return;

      const clientCheck = await db
        .get<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM saas_clients`)
        .catch(() => undefined);
      const flagshipExists = await db
        .get<{ id: string }>(`SELECT id FROM saas_clients WHERE id = 'client-flagship'`)
        .catch(() => undefined);

      // Only auto-reset single-tenant shared demo workspaces so dedicated multi-tenant deployments stay untouched
      if ((clientCheck?.cnt ?? 0) <= 1 && flagshipExists) {
        await seedOrResetHospitalDemoDataAsync(db, { reset: true, nowMs });
        await db.run(
          `INSERT OR REPLACE INTO app_config (key, value) VALUES ('demo_last_reset_ist_date', ?)`,
          [todayIst]
        );
      }
    } catch (err) {
      console.warn('Non-fatal daily demo reset check error:', err);
    } finally {
      dailyResetInFlight.delete(db);
    }
  })();

  dailyResetInFlight.set(db, task);
  return task;
}

export async function seedOrResetHospitalDemoDataAsync(
  db: DbClient,
  options: { reset?: boolean; nowMs?: number; includeBaseEntities?: boolean } = {}
): Promise<{
  nowIso: string;
  counts: {
    assets: number;
    callLogs: number;
    workOrders: number;
    pmSchedules: number;
    calibrations: number;
    capas: number;
    complianceRecords: number;
  };
}> {
  const nowMs = options.nowMs ?? Date.now();
  const seed = buildDynamicHospitalSeed(nowMs);
  const reset = Boolean(options.reset);
  const includeBase = options.includeBaseEntities !== false;
  const insertVerb = reset ? 'INSERT OR REPLACE' : 'INSERT OR IGNORE';

  const statements: Array<{ sql: string; params?: unknown[] }> = [];

  if (reset) {
    statements.push(
      { sql: `DELETE FROM call_log_activity` },
      { sql: `DELETE FROM call_logs` },
      { sql: `DELETE FROM pm_executions` },
      { sql: `DELETE FROM work_order_photos` },
      { sql: `DELETE FROM work_order_activity` },
      { sql: `DELETE FROM work_orders` },
      { sql: `DELETE FROM capa_records` },
      { sql: `DELETE FROM preventive_maintenance_schedules` },
      { sql: `DELETE FROM calibrations` },
      { sql: `DELETE FROM contracts` },
      { sql: `DELETE FROM compliance_records` },
      { sql: `DELETE FROM notifications` },
      { sql: `DELETE FROM scheduled_reports` },
      { sql: `DELETE FROM assets` }
    );
  }

  if (includeBase) {
    statements.push({
      sql: `INSERT OR IGNORE INTO hospitals (id, name, code, city) VALUES (?, ?, ?, ?)`,
      params: [seed.hospital.id, seed.hospital.name, seed.hospital.code, seed.hospital.city],
    });
    for (const d of seed.departments) {
      statements.push({
        sql: `INSERT OR IGNORE INTO departments (id, hospital_id, name, floor, head_name) VALUES (?, ?, ?, ?, ?)`,
        params: [d.id, d.hospitalId, d.name, d.floor, d.headName],
      });
    }
    for (const v of seed.vendors) {
      statements.push({
        sql: `INSERT OR IGNORE INTO vendors (
                id, name, contact_name, email, phone, address, performance_score,
                avg_response_time, first_time_fix_rate, sla_compliance_rate, portal_access
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          v.id,
          v.name,
          v.contactName,
          v.email,
          v.phone,
          v.address,
          v.performanceScore,
          v.avgResponseTime,
          v.firstTimeFixRate,
          v.slaComplianceRate,
          v.portalAccess ? 1 : 0,
        ],
      });
    }
  }

  for (const a of seed.assets) {
    statements.push({
      sql: `${insertVerb} INTO assets (
              id, hospital_id, department_id, name, make, model, serial_number, umdns_code, ecri_code,
              criticality, purchase_date, installation_date, warranty_expiry, expected_lifespan_years,
              purchase_cost, current_location, firmware_version, status, qr_code_url, rfid_tag,
              risk_score, run_hours, use_cycles, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        a.id,
        a.hospitalId,
        a.departmentId,
        a.name,
        a.make,
        a.model,
        a.serialNumber,
        a.umdnsCode,
        a.ecriCode,
        a.criticality,
        a.purchaseDate,
        a.installationDate,
        a.warrantyExpiry,
        a.expectedLifespanYears,
        a.purchaseCost,
        a.currentLocation,
        a.firmwareVersion,
        a.status,
        a.qrCodeUrl,
        a.rfidTag,
        a.riskScore,
        a.runHours,
        a.useCycles,
        a.createdAt,
        a.updatedAt,
      ],
    });
  }

  for (const c of seed.capas) {
    statements.push({
      sql: `${insertVerb} INTO capa_records (
              id, work_order_id, root_cause_why1, root_cause_why2, root_cause_why3,
              root_cause_why4, root_cause_why5, corrective_action, action_owner,
              action_due_date, action_status, effectiveness_check_due,
              effectiveness_verified_at, effectiveness_result, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        c.id,
        c.workOrderId,
        c.rootCauseWhy1,
        c.rootCauseWhy2,
        c.rootCauseWhy3,
        c.rootCauseWhy4,
        c.rootCauseWhy5,
        c.correctiveAction,
        c.actionOwner,
        c.actionDueDate,
        c.actionStatus,
        c.effectivenessCheckDue,
        c.effectivenessVerifiedAt,
        c.effectivenessResult,
        c.createdAt,
        c.updatedAt,
      ],
    });
  }

  for (const w of seed.workOrders) {
    statements.push({
      sql: `${insertVerb} INTO work_orders (
              id, asset_id, hospital_id, type, priority, status, reported_by, assigned_to,
              reported_at, acknowledged_at, closed_at, fault_description, findings, parts_used,
              labor_hours, sla_deadline, escalation_level, capa_required, capa_id, vendor_id,
              signed_off_by, signed_off_at, supervisor_approved_by, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        w.id,
        w.assetId,
        w.hospitalId,
        w.type,
        w.priority,
        w.status,
        w.reportedBy,
        w.assignedTo,
        w.reportedAt,
        w.acknowledgedAt,
        w.closedAt,
        w.faultDescription,
        w.findings,
        w.partsUsed,
        w.laborHours,
        w.slaDeadline,
        w.escalationLevel,
        w.capaRequired ? 1 : 0,
        w.capaId,
        w.vendorId,
        w.signedOffBy ?? null,
        w.signedOffAt ?? null,
        w.supervisorApprovedBy ?? null,
        w.createdAt,
        w.updatedAt,
      ],
    });
  }

  for (const act of seed.activities) {
    statements.push({
      sql: `${insertVerb} INTO work_order_activity (
              id, work_order_id, action, from_status, to_status, note, performed_by, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [act.id, act.workOrderId, act.action, act.fromStatus, act.toStatus, act.note, act.performedBy, act.createdAt],
    });
  }

  for (const ph of seed.photos) {
    statements.push({
      sql: `${insertVerb} INTO work_order_photos (
              id, work_order_id, caption, image_url, uploaded_by, created_at
            ) VALUES (?, ?, ?, ?, ?, ?)`,
      params: [ph.id, ph.workOrderId, ph.caption, ph.imageUrl, ph.uploadedBy, ph.createdAt],
    });
  }

  for (const p of seed.pmSchedules) {
    statements.push({
      sql: `${insertVerb} INTO preventive_maintenance_schedules (
              id, asset_id, trigger_type, logic_operator, interval_days, interval_hours, interval_cycles,
              threshold_value, threshold_operator, last_completed_at, next_due_at, standard_clause,
              checklist_template_id, assigned_to, status, overdue_block_days
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        p.id,
        p.assetId,
        p.triggerType,
        p.logicOperator,
        p.intervalDays,
        p.intervalHours,
        p.intervalCycles,
        p.thresholdValue,
        p.thresholdOperator,
        p.lastCompletedAt,
        p.nextDueAt,
        p.standardClause,
        p.checklistTemplateId,
        p.assignedTo,
        p.status,
        p.overdueBlockDays,
      ],
    });
  }

  for (const c of seed.calibrations) {
    statements.push({
      sql: `${insertVerb} INTO calibrations (
              id, asset_id, protocol_id, performed_by, performed_at, next_due_at,
              pre_reading, post_reading, tolerance_min, tolerance_max, unit, result,
              reference_standard, certificate_url, external_lab_id, external_lab_name,
              lab_accreditation_no, lab_certificate_no, certificate_file_name,
              is_clinically_blocked, blocked_at, unblocked_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        c.id,
        c.assetId,
        c.protocolId,
        c.performedBy,
        c.performedAt,
        c.nextDueAt,
        c.preReading,
        c.postReading,
        c.toleranceMin,
        c.toleranceMax,
        c.unit,
        c.result,
        c.referenceStandard,
        c.certificateUrl,
        c.externalLabId,
        c.externalLabName ?? null,
        c.labAccreditationNo ?? null,
        c.labCertificateNo ?? null,
        c.certificateFileName ?? null,
        c.isClinicallyBlocked ? 1 : 0,
        c.blockedAt,
        c.unblockedAt,
      ],
    });
  }

  for (const ct of seed.contracts) {
    statements.push({
      sql: `${insertVerb} INTO contracts (
              id, vendor_id, hospital_id, contract_type, start_date, end_date, response_time_hours,
              visit_frequency, covered_asset_ids, contract_value, payment_terms, status,
              renewal_reminder_sent_at, visit_log
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        ct.id,
        ct.vendorId,
        ct.hospitalId,
        ct.contractType,
        ct.startDate,
        ct.endDate,
        ct.responseTimeHours,
        ct.visitFrequency,
        JSON.stringify(ct.coveredAssetIds),
        ct.contractValue,
        ct.paymentTerms,
        ct.status,
        ct.renewalReminderSentAt,
        JSON.stringify(ct.visitLog ?? []),
      ],
    });
  }

  for (const cp of seed.complianceRecords) {
    statements.push({
      sql: `${insertVerb} INTO compliance_records (
              id, hospital_id, standard, clause_id, clause_name, required_evidence,
              evidence_linked, gap_summary, status, evidence_work_order_ids,
              evidence_calibration_ids, last_checked_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        cp.id,
        cp.hospitalId,
        cp.standard,
        cp.clauseId,
        cp.clauseName,
        cp.requiredEvidence ?? '',
        cp.evidenceLinked ?? '',
        cp.gapSummary ?? '',
        cp.status,
        JSON.stringify(cp.evidenceWorkOrderIds),
        JSON.stringify(cp.evidenceCalibrationIds),
        cp.lastCheckedAt,
      ],
    });
  }

  for (const n of seed.notifications) {
    statements.push({
      sql: `${insertVerb} INTO notifications (
              id, title, message, severity, channel, target_role, entity_type, entity_id, read, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [n.id, n.title, n.message, n.severity, n.channel, n.targetRole, n.entityType, n.entityId, n.read ? 1 : 0, n.createdAt],
    });
  }

  for (const r of seed.scheduledReports) {
    statements.push({
      sql: `${insertVerb} INTO scheduled_reports (
              id, name, module, frequency, recipients, format, last_run_at, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [r.id, r.name, r.module, r.frequency, r.recipients, r.format, r.lastRunAt, r.createdAt],
    });
  }

  for (const cl of seed.callLogs) {
    statements.push({
      sql: `${insertVerb} INTO call_logs (
              id, received_at, logged_by, caller_name, caller_department, caller_phone,
              channel, asset_id, asset_free_text, complaint_category, complaint_description,
              priority, status, acknowledged_at, acknowledged_by, linked_work_order_id,
              resolution_note, closed_at, escalation_level, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        cl.id,
        cl.receivedAt,
        cl.loggedBy,
        cl.callerName,
        cl.callerDepartment,
        cl.callerPhone,
        cl.channel,
        cl.assetId,
        cl.assetFreeText,
        cl.complaintCategory,
        cl.complaintDescription,
        cl.priority,
        cl.status,
        cl.acknowledgedAt,
        cl.acknowledgedBy,
        cl.linkedWorkOrderId,
        cl.resolutionNote,
        cl.closedAt,
        cl.escalationLevel,
        cl.createdAt,
        cl.updatedAt,
      ],
    });
  }

  for (const act of seed.callLogActivities) {
    statements.push({
      sql: `${insertVerb} INTO call_log_activity (
              id, call_log_id, action, from_status, to_status, note, performed_by, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [act.id, act.callLogId, act.action, act.fromStatus, act.toStatus, act.note, act.performedBy, act.createdAt],
    });
  }

  // Execute in chunks of 25 statements so D1 / SQLite stays well within limits
  const CHUNK_SIZE = 25;
  for (let i = 0; i < statements.length; i += CHUNK_SIZE) {
    await db.batch(statements.slice(i, i + CHUNK_SIZE));
  }

  if (reset) {
    await purgeExpiredDemoUsersAsync(db, nowMs);
    await db
      .run(`INSERT OR REPLACE INTO app_config (key, value) VALUES ('demo_last_reset_ist_date', ?)`, [
        getIstDateKey(nowMs),
      ])
      .catch(() => {});
  }

  return {
    nowIso: seed.nowIso,
    counts: {
      assets: seed.assets.length,
      callLogs: seed.callLogs.length,
      workOrders: seed.workOrders.length,
      pmSchedules: seed.pmSchedules.length,
      calibrations: seed.calibrations.length,
      capas: seed.capas.length,
      complianceRecords: seed.complianceRecords.length,
    },
  };
}

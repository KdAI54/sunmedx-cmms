import { createD1Client } from '../api/db.ts';
import type { D1Database } from '../api/types.ts';
import {
  ensureDailyDemoResetAsync,
  normalizeLegacyComplianceDataAsync,
  seedOrResetHospitalDemoDataAsync,
} from './seedData.ts';

export const INIT_D1_SQL = `
CREATE TABLE IF NOT EXISTS app_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_blobs (
  key TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS hospitals (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  city TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  hospital_id TEXT NOT NULL REFERENCES hospitals(id),
  name TEXT NOT NULL,
  floor TEXT NOT NULL,
  head_name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vendors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  performance_score REAL NOT NULL DEFAULT 90,
  avg_response_time REAL NOT NULL DEFAULT 2.5,
  first_time_fix_rate REAL NOT NULL DEFAULT 88,
  sla_compliance_rate REAL NOT NULL DEFAULT 94,
  portal_access INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  password_hash TEXT NOT NULL DEFAULT '',
  department_id TEXT,
  vendor_id TEXT REFERENCES vendors(id),
  active INTEGER NOT NULL DEFAULT 1,
  is_demo INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  hospital_id TEXT NOT NULL REFERENCES hospitals(id),
  department_id TEXT NOT NULL REFERENCES departments(id),
  name TEXT NOT NULL,
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  serial_number TEXT NOT NULL UNIQUE,
  umdns_code TEXT NOT NULL,
  ecri_code TEXT NOT NULL,
  criticality TEXT NOT NULL,
  purchase_date TEXT NOT NULL,
  installation_date TEXT NOT NULL,
  warranty_expiry TEXT NOT NULL,
  expected_lifespan_years INTEGER NOT NULL,
  purchase_cost REAL NOT NULL,
  current_location TEXT NOT NULL,
  firmware_version TEXT NOT NULL,
  status TEXT NOT NULL,
  qr_code_url TEXT NOT NULL,
  rfid_tag TEXT,
  risk_score INTEGER NOT NULL DEFAULT 15,
  run_hours REAL NOT NULL DEFAULT 0,
  use_cycles INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS capa_records (
  id TEXT PRIMARY KEY,
  work_order_id TEXT NOT NULL UNIQUE,
  root_cause_why1 TEXT NOT NULL,
  root_cause_why2 TEXT,
  root_cause_why3 TEXT,
  root_cause_why4 TEXT,
  root_cause_why5 TEXT,
  corrective_action TEXT NOT NULL,
  action_owner TEXT NOT NULL,
  action_due_date TEXT NOT NULL,
  action_status TEXT NOT NULL,
  effectiveness_check_due TEXT NOT NULL,
  effectiveness_verified_at TEXT,
  effectiveness_result TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS work_orders (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES assets(id),
  hospital_id TEXT NOT NULL REFERENCES hospitals(id),
  type TEXT NOT NULL,
  priority TEXT NOT NULL,
  status TEXT NOT NULL,
  reported_by TEXT NOT NULL,
  assigned_to TEXT NOT NULL,
  reported_at TEXT NOT NULL,
  acknowledged_at TEXT,
  closed_at TEXT,
  fault_description TEXT NOT NULL,
  findings TEXT,
  parts_used TEXT,
  labor_hours REAL NOT NULL DEFAULT 0,
  sla_deadline TEXT NOT NULL,
  escalation_level INTEGER NOT NULL DEFAULT 0,
  capa_required INTEGER NOT NULL DEFAULT 0,
  capa_id TEXT REFERENCES capa_records(id),
  vendor_id TEXT REFERENCES vendors(id),
  signed_off_by TEXT,
  signed_off_at TEXT,
  supervisor_approved_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS work_order_activity (
  id TEXT PRIMARY KEY,
  work_order_id TEXT NOT NULL REFERENCES work_orders(id),
  action TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT,
  note TEXT NOT NULL,
  performed_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS work_order_photos (
  id TEXT PRIMARY KEY,
  work_order_id TEXT NOT NULL REFERENCES work_orders(id),
  caption TEXT NOT NULL,
  image_url TEXT NOT NULL,
  uploaded_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS preventive_maintenance_schedules (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES assets(id),
  trigger_type TEXT NOT NULL,
  logic_operator TEXT NOT NULL DEFAULT 'OR',
  interval_days INTEGER,
  interval_hours INTEGER,
  interval_cycles INTEGER,
  threshold_value REAL,
  threshold_operator TEXT,
  last_completed_at TEXT,
  next_due_at TEXT NOT NULL,
  standard_clause TEXT NOT NULL,
  checklist_template_id TEXT NOT NULL,
  assigned_to TEXT NOT NULL,
  status TEXT NOT NULL,
  overdue_block_days INTEGER NOT NULL DEFAULT 14,
  last_checklist_notes TEXT
);

CREATE TABLE IF NOT EXISTS pm_executions (
  id TEXT PRIMARY KEY,
  pm_schedule_id TEXT NOT NULL REFERENCES preventive_maintenance_schedules(id),
  asset_id TEXT NOT NULL REFERENCES assets(id),
  checklist_template_id TEXT NOT NULL,
  performed_by TEXT NOT NULL,
  performed_at TEXT NOT NULL,
  checklist_passed INTEGER NOT NULL DEFAULT 1,
  step_results TEXT NOT NULL DEFAULT '[]',
  notes TEXT,
  signature_data_url TEXT,
  certificate_url TEXT,
  certificate_file_name TEXT,
  next_due_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS calibrations (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES assets(id),
  protocol_id TEXT NOT NULL,
  performed_by TEXT NOT NULL,
  performed_at TEXT NOT NULL,
  next_due_at TEXT NOT NULL,
  pre_reading REAL NOT NULL,
  post_reading REAL NOT NULL,
  tolerance_min REAL NOT NULL,
  tolerance_max REAL NOT NULL,
  unit TEXT NOT NULL,
  result TEXT NOT NULL,
  reference_standard TEXT NOT NULL,
  certificate_url TEXT,
  external_lab_id TEXT,
  external_lab_name TEXT,
  lab_accreditation_no TEXT,
  lab_certificate_no TEXT,
  certificate_file_name TEXT,
  is_clinically_blocked INTEGER NOT NULL DEFAULT 0,
  blocked_at TEXT,
  unblocked_at TEXT
);

CREATE TABLE IF NOT EXISTS contracts (
  id TEXT PRIMARY KEY,
  vendor_id TEXT NOT NULL REFERENCES vendors(id),
  hospital_id TEXT NOT NULL REFERENCES hospitals(id),
  contract_type TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  response_time_hours INTEGER NOT NULL,
  visit_frequency TEXT NOT NULL,
  covered_asset_ids TEXT NOT NULL,
  contract_value REAL NOT NULL,
  payment_terms TEXT NOT NULL,
  status TEXT NOT NULL,
  renewal_reminder_sent_at TEXT,
  visit_log TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS compliance_records (
  id TEXT PRIMARY KEY,
  hospital_id TEXT NOT NULL REFERENCES hospitals(id),
  standard TEXT NOT NULL,
  clause_id TEXT NOT NULL,
  clause_name TEXT NOT NULL,
  required_evidence TEXT NOT NULL DEFAULT '',
  evidence_linked TEXT NOT NULL DEFAULT '',
  gap_summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  evidence_work_order_ids TEXT NOT NULL DEFAULT '[]',
  evidence_calibration_ids TEXT NOT NULL DEFAULT '[]',
  last_checked_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL,
  channel TEXT NOT NULL,
  target_role TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scheduled_reports (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  module TEXT NOT NULL,
  frequency TEXT NOT NULL,
  recipients TEXT NOT NULL,
  format TEXT NOT NULL,
  last_run_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS demo_requests (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  work_email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  organization TEXT NOT NULL,
  role TEXT NOT NULL,
  fleet_size TEXT NOT NULL,
  preferred_contact TEXT NOT NULL,
  selected_options TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  source_path TEXT NOT NULL DEFAULT '/',
  status TEXT NOT NULL DEFAULT 'NEW',
  assigned_to TEXT NOT NULL DEFAULT '',
  email_status TEXT NOT NULL DEFAULT 'PENDING',
  email_error TEXT NOT NULL DEFAULT '',
  converted_client_id TEXT NOT NULL DEFAULT '',
  demo_account_email TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS demo_request_notes (
  id TEXT PRIMARY KEY,
  demo_request_id TEXT NOT NULL REFERENCES demo_requests(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  note_type TEXT NOT NULL DEFAULT 'NOTE',
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lead_email_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  stage TEXT NOT NULL,
  tone TEXT NOT NULL DEFAULT 'Consultative',
  subject TEXT NOT NULL,
  preheader TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  cta_label TEXT NOT NULL DEFAULT '',
  accent_color TEXT NOT NULL DEFAULT '#211D70',
  is_default INTEGER NOT NULL DEFAULT 0,
  ai_generated INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subscription_plans (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  monthly_price_inr INTEGER NOT NULL,
  monthly_price_usd INTEGER NOT NULL,
  max_assets INTEGER NOT NULL,
  max_users INTEGER NOT NULL,
  white_label_enabled INTEGER NOT NULL DEFAULT 0,
  features TEXT NOT NULL DEFAULT '[]',
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS saas_clients (
  id TEXT PRIMARY KEY,
  hospital_id TEXT NOT NULL REFERENCES hospitals(id),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  custom_domain TEXT NOT NULL DEFAULT '',
  brand_name TEXT NOT NULL,
  brand_subtitle TEXT NOT NULL DEFAULT 'Biomedical Engineering CMMS',
  logo_url TEXT NOT NULL DEFAULT '',
  primary_color TEXT NOT NULL DEFAULT '#211D70',
  accent_color TEXT NOT NULL DEFAULT '#D9232E',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  plan_id TEXT NOT NULL REFERENCES subscription_plans(id),
  max_assets INTEGER NOT NULL DEFAULT 500,
  max_users INTEGER NOT NULL DEFAULT 25,
  enabled_modules TEXT NOT NULL DEFAULT '[]',
  allowed_roles TEXT NOT NULL DEFAULT '[]',
  converted_from_lead_id TEXT NOT NULL DEFAULT '',
  billing_email TEXT NOT NULL DEFAULT '',
  renewal_date TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payment_gateway_config (
  id TEXT PRIMARY KEY,
  active_provider TEXT NOT NULL DEFAULT 'BOTH',
  mode TEXT NOT NULL DEFAULT 'TEST',
  default_currency TEXT NOT NULL DEFAULT 'INR',
  razorpay_enabled INTEGER NOT NULL DEFAULT 1,
  stripe_enabled INTEGER NOT NULL DEFAULT 1,
  razorpay_upi_enabled INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS saas_invoices (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES saas_clients(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL REFERENCES subscription_plans(id),
  gateway TEXT NOT NULL,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  gateway_order_id TEXT NOT NULL DEFAULT '',
  checkout_url TEXT NOT NULL DEFAULT '',
  paid_at TEXT,
  created_at TEXT NOT NULL
);

-- Seed Hospital, Departments, Vendors, Users
INSERT OR IGNORE INTO hospitals (id, name, code, city)
VALUES ('hosp-01', 'SunMedX Flagship Medical Center', 'SMX-MUM-01', 'Mumbai');

INSERT OR IGNORE INTO departments (id, hospital_id, name, floor, head_name) VALUES
  ('dept-icu', 'hosp-01', 'ICU & Critical Care', 'Floor 4, East Wing', 'Dr. Kavita Rao'),
  ('dept-img', 'hosp-01', 'Diagnostic Imaging', 'Floor 1, West Wing', 'Dr. Arjun Deshmukh'),
  ('dept-ot', 'hosp-01', 'Operating Theatre Complex', 'Floor 3, Central Block', 'Dr. Meera Iyer');

INSERT OR IGNORE INTO vendors (id, name, contact_name, email, phone, address, performance_score, avg_response_time, first_time_fix_rate, sla_compliance_rate, portal_access) VALUES
  ('vend-01', 'Dräger MedTech India Services', 'Rohan Kulkarni', 'service@draeger-amc.com', '+91 22 4092 1800', 'Andheri East, Mumbai 400093', 94.2, 1.8, 91.5, 96.0, 1),
  ('vend-02', 'GE Healthcare Precision Care', 'Sneha Nair', 'support@ge-precision.in', '+91 22 6120 4400', 'BKC Tower B, Mumbai 400051', 87.6, 3.4, 84.0, 89.5, 1);

INSERT OR IGNORE INTO users (id, email, name, role, password_hash, department_id, vendor_id, active, is_demo, created_at) VALUES
  ('usr-super', 'krishnadigitalai@gmail.com', 'Krishna (Super Admin)', 'SUPER_ADMIN', 'pbkdf2$100000$0805caa11045047eb60260a2aa5e49e2$9cbead987c7e0aa20cd229258c30d98bea1252ad8cbe0398f5d3045b1565ff82', NULL, NULL, 1, 0, strftime('%Y-%m-%dT%H:%M:%S.000Z', 'now')),
  ('usr-super-alias', 'admin@sunmedx.org', 'Workspace Super Admin', 'SUPER_ADMIN', 'pbkdf2$100000$0805caa11045047eb60260a2aa5e49e2$9cbead987c7e0aa20cd229258c30d98bea1252ad8cbe0398f5d3045b1565ff82', NULL, NULL, 1, 0, strftime('%Y-%m-%dT%H:%M:%S.000Z', 'now')),
  ('usr-head', 'bme.head@sunmedx.org', 'Ananya Sharma (BME Head)', 'BME_HEAD', 'pbkdf2$100000$0805caa11045047eb60260a2aa5e49e2$9cbead987c7e0aa20cd229258c30d98bea1252ad8cbe0398f5d3045b1565ff82', NULL, NULL, 1, 0, strftime('%Y-%m-%dT%H:%M:%S.000Z', 'now')),
  ('usr-tech', 'tech@sunmedx.org', 'Rajesh Patel (Sr. BME Tech)', 'BME_TECHNICIAN', 'pbkdf2$100000$0805caa11045047eb60260a2aa5e49e2$9cbead987c7e0aa20cd229258c30d98bea1252ad8cbe0398f5d3045b1565ff82', 'dept-icu', NULL, 1, 0, strftime('%Y-%m-%dT%H:%M:%S.000Z', 'now')),
  ('usr-admin', 'admin.exec@sunmedx.org', 'Dr. Suresh Menon (Medical Dir.)', 'HOSPITAL_ADMIN', 'pbkdf2$100000$0805caa11045047eb60260a2aa5e49e2$9cbead987c7e0aa20cd229258c30d98bea1252ad8cbe0398f5d3045b1565ff82', NULL, NULL, 1, 0, strftime('%Y-%m-%dT%H:%M:%S.000Z', 'now')),
  ('usr-vendor', 'service@draeger-amc.com', 'Rohan Kulkarni (Dräger AMC)', 'VENDOR', 'pbkdf2$100000$0805caa11045047eb60260a2aa5e49e2$9cbead987c7e0aa20cd229258c30d98bea1252ad8cbe0398f5d3045b1565ff82', NULL, 'vend-01', 1, 0, strftime('%Y-%m-%dT%H:%M:%S.000Z', 'now')),
  ('usr-lab', 'lab@nabl-cal.org', 'Priya Iyer (NABL Calibration Lab)', 'CALIBRATION_LAB', 'pbkdf2$100000$0805caa11045047eb60260a2aa5e49e2$9cbead987c7e0aa20cd229258c30d98bea1252ad8cbe0398f5d3045b1565ff82', NULL, NULL, 1, 0, strftime('%Y-%m-%dT%H:%M:%S.000Z', 'now'));

INSERT OR IGNORE INTO app_config (key, value) VALUES ('workspace_claimed', '1');

INSERT OR IGNORE INTO subscription_plans (id, code, name, monthly_price_inr, monthly_price_usd, max_assets, max_users, white_label_enabled, features, active) VALUES
  ('plan-starter', 'STARTER_CLINIC', 'Starter Clinic', 12500, 149, 150, 10, 0, '["UMDNS Asset Registry","Work Orders & QR Tags","Calendar PM Schedules"]', 1),
  ('plan-pro', 'HOSPITAL_PRO', 'Tertiary Hospital Pro', 39000, 449, 750, 40, 1, '["NABL Calibration Lockout","5-Why CAPA Gates","NABH Evidence Pack","Custom Logo & Colors"]', 1),
  ('plan-enterprise', 'ENTERPRISE_NETWORK', 'Multi-Hospital Enterprise', 85000, 999, 3500, 150, 1, '["NABH Readiness Engine","Vendor AMC/CMC SLA Portal","OpenAPI 3.0 REST Access","Custom Domain White-Label"]', 1),
  ('plan-whitelabel', 'WHITE_LABEL_OEM', 'White-Label Partner', 145000, 1799, 10000, 500, 1, '["Full White-Label Domain","Unlimited Role Policies","Dedicated Gateway Billing","Priority Engineering SLA"]', 1);

INSERT OR IGNORE INTO payment_gateway_config (id, active_provider, mode, default_currency, razorpay_enabled, stripe_enabled, razorpay_upi_enabled, updated_at)
VALUES ('default', 'BOTH', 'TEST', 'INR', 1, 1, 1, strftime('%Y-%m-%dT%H:%M:%S.000Z', 'now'));

INSERT OR IGNORE INTO saas_clients (
  id, hospital_id, name, slug, custom_domain, brand_name, brand_subtitle, logo_url,
  primary_color, accent_color, status, plan_id, max_assets, max_users,
  enabled_modules, allowed_roles, converted_from_lead_id, billing_email, renewal_date, created_at, updated_at
) VALUES (
  'client-flagship', 'hosp-01', 'SunMedX Flagship Medical Center', 'flagship-mumbai', '',
  'SunMedX Flagship', 'Biomedical Engineering CMMS', '', '#211D70', '#D9232E', 'ACTIVE', 'plan-enterprise',
  3500, 150,
  '["ASSETS","WORK_ORDERS","CALL_LOG","PM","CALIBRATION","CONTRACTS","COMPLIANCE","API_DOCS"]',
  '["BME_HEAD","BME_TECHNICIAN","HOSPITAL_ADMIN","VENDOR","CALIBRATION_LAB"]',
  '', 'bme.head@sunmedx.org', strftime('%Y-%m-%dT%H:%M:%S.000Z', 'now', '+300 days'), strftime('%Y-%m-%dT%H:%M:%S.000Z', 'now', '-60 days'), strftime('%Y-%m-%dT%H:%M:%S.000Z', 'now')
);

INSERT OR IGNORE INTO saas_invoices (id, client_id, plan_id, gateway, amount, currency, status, gateway_order_id, checkout_url, paid_at, created_at)
VALUES ('inv-1001', 'client-flagship', 'plan-enterprise', 'RAZORPAY', 85000, 'INR', 'PAID', 'order_rzp_flagship01', '', strftime('%Y-%m-%dT%H:%M:%S.000Z', 'now', '-4 days'), strftime('%Y-%m-%dT%H:%M:%S.000Z', 'now', '-4 days'));
`;

export function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current: string[] = [];
  let inString = false;
  let quoteChar: string | null = null;
  let inLineComment = false;
  let i = 0;

  while (i < sql.length) {
    const ch = sql[i];
    const next = i + 1 < sql.length ? sql[i + 1] : '';

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
      }
      i++;
      continue;
    }

    if (!inString && ch === '-' && next === '-') {
      inLineComment = true;
      i += 2;
      continue;
    }

    if (inString) {
      current.push(ch);
      if (ch === quoteChar) {
        if (next === quoteChar) {
          current.push(next);
          i++;
        } else {
          inString = false;
          quoteChar = null;
        }
      }
    } else {
      if (ch === "'" || ch === '"') {
        inString = true;
        quoteChar = ch;
        current.push(ch);
      } else if (ch === ';') {
        const stmt = current.join('').trim();
        if (stmt.length > 0) {
          statements.push(stmt);
        }
        current = [];
      } else {
        current.push(ch);
      }
    }
    i++;
  }

  const rem = current.join('').trim();
  if (rem.length > 0) {
    statements.push(rem);
  }

  return statements;
}

const DEFAULT_ADMIN_HASH =
  'pbkdf2$100000$0805caa11045047eb60260a2aa5e49e2$9cbead987c7e0aa20cd229258c30d98bea1252ad8cbe0398f5d3045b1565ff82';

const bootstrappedDbs = new WeakSet<D1Database>();

export const CALL_LOGS_D1_SQL = `
CREATE TABLE IF NOT EXISTS call_logs (
  id TEXT PRIMARY KEY,
  received_at TEXT NOT NULL,
  logged_by TEXT NOT NULL,
  caller_name TEXT NOT NULL,
  caller_department TEXT NOT NULL,
  caller_phone TEXT,
  channel TEXT NOT NULL,
  asset_id TEXT REFERENCES assets(id),
  asset_free_text TEXT,
  complaint_category TEXT NOT NULL,
  complaint_description TEXT NOT NULL,
  priority TEXT NOT NULL,
  status TEXT NOT NULL,
  acknowledged_at TEXT,
  acknowledged_by TEXT,
  linked_work_order_id TEXT REFERENCES work_orders(id),
  resolution_note TEXT,
  closed_at TEXT,
  escalation_level INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS call_log_activity (
  id TEXT PRIMARY KEY,
  call_log_id TEXT NOT NULL REFERENCES call_logs(id),
  action TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT,
  note TEXT NOT NULL,
  performed_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_call_logs_status ON call_logs(status);
CREATE INDEX IF NOT EXISTS idx_call_logs_asset_id ON call_logs(asset_id);
CREATE INDEX IF NOT EXISTS idx_call_logs_received_at ON call_logs(received_at DESC);
CREATE INDEX IF NOT EXISTS idx_call_log_activity_call_id ON call_log_activity(call_log_id);
`;

async function executeD1StatementsChunked(db: D1Database, statements: string[]): Promise<number> {
  if (statements.length === 0) return 0;
  const CHUNK_SIZE = 25;
  if (typeof db.batch === 'function') {
    try {
      for (let i = 0; i < statements.length; i += CHUNK_SIZE) {
        const slice = statements.slice(i, i + CHUNK_SIZE);
        await db.batch(slice.map((stmt) => db.prepare(stmt)));
      }
      return statements.length;
    } catch (batchErr) {
      console.warn('D1 chunked batch init fell back to sequential execution:', batchErr);
    }
  }

  let count = 0;
  for (const stmt of statements) {
    try {
      await db.prepare(stmt).run();
      count++;
    } catch (err) {
      console.error(`Error executing D1 statement (${count + 1}/${statements.length}):`, stmt.slice(0, 80), err);
      throw err;
    }
  }
  return count;
}

async function ensureCallLogsTableAndSeedD1(db: D1Database): Promise<void> {
  const ddlStatements = splitSqlStatements(`
    CREATE TABLE IF NOT EXISTS auth_rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      reset_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS lead_email_templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      stage TEXT NOT NULL,
      tone TEXT NOT NULL DEFAULT 'Consultative',
      subject TEXT NOT NULL,
      preheader TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL,
      cta_label TEXT NOT NULL DEFAULT '',
      accent_color TEXT NOT NULL DEFAULT '#211D70',
      is_default INTEGER NOT NULL DEFAULT 0,
      ai_generated INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    ${CALL_LOGS_D1_SQL}
  `);
  await executeD1StatementsChunked(db, ddlStatements);

  const client = createD1Client(db);
  const userCols = await client.all<{ name: string }>('PRAGMA table_info(users)').catch(() => []);
  if (userCols.length > 0 && !userCols.some((c) => c.name === 'expires_at')) {
    await client.run('ALTER TABLE users ADD COLUMN expires_at TEXT').catch(() => {});
  }
  const demoCols = await client.all<{ name: string }>('PRAGMA table_info(demo_requests)').catch(() => []);
  if (demoCols.length > 0 && !demoCols.some((c) => c.name === 'demo_account_email')) {
    await client.run("ALTER TABLE demo_requests ADD COLUMN demo_account_email TEXT NOT NULL DEFAULT ''").catch(() => {});
  }

  const existingAssets = await client.get<{ cnt: number }>('SELECT COUNT(*) as cnt FROM assets').catch(() => null);
  const existingCalls = await client.get<{ cnt: number }>('SELECT COUNT(*) as cnt FROM call_logs').catch(() => null);
  if (!existingAssets || Number(existingAssets.cnt) === 0 || !existingCalls || Number(existingCalls.cnt) === 0) {
    await seedOrResetHospitalDemoDataAsync(client, {
      reset: false,
      includeBaseEntities: true,
    });
  }
  await normalizeLegacyComplianceDataAsync(client);
  await ensureDailyDemoResetAsync(client);
}

export async function initializeD1Database(db: D1Database): Promise<{ count: number }> {
  const statements = splitSqlStatements(`${INIT_D1_SQL}\n${CALL_LOGS_D1_SQL}`);
  const count = await executeD1StatementsChunked(db, statements);

  const client = createD1Client(db);
  await seedOrResetHospitalDemoDataAsync(client, {
    reset: false,
    includeBaseEntities: false,
  });
  await normalizeLegacyComplianceDataAsync(client);

  bootstrappedDbs.add(db);
  return { count };
}

export async function ensureD1Bootstrap(db: D1Database, force = false): Promise<void> {
  if (!force && bootstrappedDbs.has(db)) return;
  try {
    if (!force) {
      const claimed = await db
        .prepare("SELECT value FROM app_config WHERE key = 'workspace_claimed'")
        .first<{ value: string }>()
        .catch(() => null);
      if (claimed?.value === '1') {
        await ensureCallLogsTableAndSeedD1(db);
        bootstrappedDbs.add(db);
        return;
      }
    }

    const tableCheck = await db
      .prepare("SELECT COUNT(*) as cnt FROM sqlite_master WHERE type='table' AND name IN ('users', 'app_config', 'app_blobs')")
      .first<{ cnt: number }>();
    if (!tableCheck || Number(tableCheck.cnt) < 3) {
      console.log('D1 tables not found. Automatically running schema & seed migration...');
      await initializeD1Database(db);
      console.log('D1 schema & seed migration completed successfully!');
    } else {
      const admin = await db
        .prepare("SELECT password_hash FROM users WHERE email = 'krishnadigitalai@gmail.com'")
        .first<{ password_hash: string }>();
      if (admin && (!admin.password_hash || admin.password_hash.length < 10)) {
        await db
          .prepare("UPDATE users SET password_hash = ? WHERE email = 'krishnadigitalai@gmail.com'")
          .bind(DEFAULT_ADMIN_HASH)
          .run();
      }
      await ensureCallLogsTableAndSeedD1(db);
    }
    bootstrappedDbs.add(db);
  } catch (err) {
    console.error('Error in D1 auto-initialization check:', err);
    throw err;
  }
}

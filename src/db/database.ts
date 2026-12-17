import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { buildDefaultLeadTemplates, DEFAULT_PIPELINE_STAGES } from '../api/leadTemplates.ts';
import { buildDynamicHospitalSeed, makeEvidenceSvg } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
const DB_PATH = path.join(DATA_DIR, 'sunmedx.sqlite');

function removeCorruptSqliteFiles() {
  for (const suffix of ['', '-wal', '-shm']) {
    const filePath = `${DB_PATH}${suffix}`;
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // Ignore cleanup failures
      }
    }
  }
}

function openSqliteDb(): DatabaseSync {
  const conn = new DatabaseSync(DB_PATH);
  try {
    conn.exec('PRAGMA journal_mode = DELETE; PRAGMA foreign_keys = ON;');
    return conn;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/malformed|not a database|disk I\/O/i.test(msg)) {
      try {
        conn.close();
      } catch {
        // Ignore close failures
      }
      removeCorruptSqliteFiles();
      const fresh = new DatabaseSync(DB_PATH);
      fresh.exec('PRAGMA journal_mode = DELETE; PRAGMA foreign_keys = ON;');
      return fresh;
    }
    throw err;
  }
}

export let db = openSqliteDb();

export function hashPassword(password: string, saltHex?: string): string {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function runSchemaInitStatements() {
  db.exec(`
    PRAGMA journal_mode = DELETE;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS app_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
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

    DROP TABLE IF EXISTS campaign_leads;
  `);

  const woCols = db.prepare(`PRAGMA table_info(work_orders)`).all() as Array<{ name: string }>;
  if (!woCols.some((c) => c.name === 'signed_off_by')) {
    db.exec(`ALTER TABLE work_orders ADD COLUMN signed_off_by TEXT`);
  }
  if (!woCols.some((c) => c.name === 'signed_off_at')) {
    db.exec(`ALTER TABLE work_orders ADD COLUMN signed_off_at TEXT`);
  }
  if (!woCols.some((c) => c.name === 'supervisor_approved_by')) {
    db.exec(`ALTER TABLE work_orders ADD COLUMN supervisor_approved_by TEXT`);
  }

  const calCols = db.prepare(`PRAGMA table_info(calibrations)`).all() as Array<{ name: string }>;
  if (!calCols.some((c) => c.name === 'external_lab_name')) {
    db.exec(`ALTER TABLE calibrations ADD COLUMN external_lab_name TEXT`);
  }
  if (!calCols.some((c) => c.name === 'lab_accreditation_no')) {
    db.exec(`ALTER TABLE calibrations ADD COLUMN lab_accreditation_no TEXT`);
  }
  if (!calCols.some((c) => c.name === 'lab_certificate_no')) {
    db.exec(`ALTER TABLE calibrations ADD COLUMN lab_certificate_no TEXT`);
  }
  if (!calCols.some((c) => c.name === 'certificate_file_name')) {
    db.exec(`ALTER TABLE calibrations ADD COLUMN certificate_file_name TEXT`);
  }

  const compCols = db.prepare(`PRAGMA table_info(compliance_records)`).all() as Array<{ name: string }>;
  if (!compCols.some((c) => c.name === 'required_evidence')) {
    db.exec(`ALTER TABLE compliance_records ADD COLUMN required_evidence TEXT NOT NULL DEFAULT ''`);
  }
  if (!compCols.some((c) => c.name === 'evidence_linked')) {
    db.exec(`ALTER TABLE compliance_records ADD COLUMN evidence_linked TEXT NOT NULL DEFAULT ''`);
  }
  if (!compCols.some((c) => c.name === 'gap_summary')) {
    db.exec(`ALTER TABLE compliance_records ADD COLUMN gap_summary TEXT NOT NULL DEFAULT ''`);
  }

  const pmExecCols = db.prepare(`PRAGMA table_info(pm_executions)`).all() as Array<{ name: string }>;
  if (!pmExecCols.some((c) => c.name === 'certificate_url')) {
    db.exec(`ALTER TABLE pm_executions ADD COLUMN certificate_url TEXT`);
  }
  if (!pmExecCols.some((c) => c.name === 'certificate_file_name')) {
    db.exec(`ALTER TABLE pm_executions ADD COLUMN certificate_file_name TEXT`);
  }

  const demoCols = db.prepare(`PRAGMA table_info(demo_requests)`).all() as Array<{ name: string }>;
  if (!demoCols.some((c) => c.name === 'status')) {
    db.exec(`ALTER TABLE demo_requests ADD COLUMN status TEXT NOT NULL DEFAULT 'NEW'`);
  }
  if (!demoCols.some((c) => c.name === 'assigned_to')) {
    db.exec(`ALTER TABLE demo_requests ADD COLUMN assigned_to TEXT NOT NULL DEFAULT ''`);
  }
  if (!demoCols.some((c) => c.name === 'email_status')) {
    db.exec(`ALTER TABLE demo_requests ADD COLUMN email_status TEXT NOT NULL DEFAULT 'PENDING'`);
  }
  if (!demoCols.some((c) => c.name === 'email_error')) {
    db.exec(`ALTER TABLE demo_requests ADD COLUMN email_error TEXT NOT NULL DEFAULT ''`);
  }
  if (!demoCols.some((c) => c.name === 'updated_at')) {
    db.exec(`ALTER TABLE demo_requests ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''`);
  }
  if (!demoCols.some((c) => c.name === 'converted_client_id')) {
    db.exec(`ALTER TABLE demo_requests ADD COLUMN converted_client_id TEXT NOT NULL DEFAULT ''`);
  }
  if (!demoCols.some((c) => c.name === 'demo_account_email')) {
    db.exec(`ALTER TABLE demo_requests ADD COLUMN demo_account_email TEXT NOT NULL DEFAULT ''`);
  }

  const userCols = db.prepare(`PRAGMA table_info(users)`).all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'is_demo')) {
    db.exec(`ALTER TABLE users ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0`);
  }
  if (!userCols.some((c) => c.name === 'expires_at')) {
    db.exec(`ALTER TABLE users ADD COLUMN expires_at TEXT`);
  }

  const ensureSaasSeedData = () => {
    const seed = buildDynamicHospitalSeed(Date.now());
    const existingPlans = db.prepare(`SELECT COUNT(*) as cnt FROM subscription_plans`).get() as { cnt: number };
    if (existingPlans.cnt === 0) {
      const insertPlan = db.prepare(
        `INSERT INTO subscription_plans (id, code, name, monthly_price_inr, monthly_price_usd, max_assets, max_users, white_label_enabled, features, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
      );
      for (const p of seed.subscriptionPlans) {
        insertPlan.run(
          p.id,
          p.code,
          p.name,
          p.monthlyPriceInr,
          p.monthlyPriceUsd,
          p.maxAssets,
          p.maxUsers,
          p.whiteLabelEnabled ? 1 : 0,
          JSON.stringify(p.features)
        );
      }
    } else {
      db.prepare(
        `UPDATE subscription_plans SET features = ? WHERE id = 'plan-pro' AND (features LIKE '%JCI%' OR features LIKE '%Audit Binder%')`
      ).run(JSON.stringify(['NABL Calibration Lockout', '5-Why CAPA Gates', 'NABH Evidence Pack', 'Custom Logo & Colors']));
      db.prepare(
        `UPDATE subscription_plans SET features = ? WHERE id = 'plan-enterprise' AND (features LIKE '%All Compliance Standards%' OR features LIKE '%HL7%')`
      ).run(JSON.stringify(['NABH Readiness Engine', 'Vendor AMC/CMC SLA Portal', 'OpenAPI 3.0 REST Access', 'Custom Domain White-Label']));
    }
    db.prepare(
      `UPDATE saas_clients SET custom_domain = '' WHERE lower(custom_domain) IN ('cmms.sunmedx-flagship.org', 'demo.sunmedx.sbs', 'https://demo.sunmedx.sbs', 'https://demo.sunmedx.sbs/')`
    ).run();

    const existingGateway = db.prepare(`SELECT id FROM payment_gateway_config WHERE id = 'default'`).get();
    if (!existingGateway) {
      db.prepare(
        `INSERT INTO payment_gateway_config (id, active_provider, mode, default_currency, razorpay_enabled, stripe_enabled, razorpay_upi_enabled, updated_at)
         VALUES ('default', 'BOTH', 'TEST', 'INR', 1, 1, 1, ?)`
      ).run(seed.nowIso);
    }

    const existingHospitalForSaas = db.prepare('SELECT id, name FROM hospitals LIMIT 1').get() as
      | { id: string; name: string }
      | undefined;
    const existingClientCount = db.prepare(`SELECT COUNT(*) as cnt FROM saas_clients`).get() as { cnt: number };
    if (existingHospitalForSaas && existingClientCount.cnt === 0) {
      const c = seed.saasClients[0];
      db.prepare(
        `INSERT INTO saas_clients (
          id, hospital_id, name, slug, custom_domain, brand_name, brand_subtitle, logo_url,
          primary_color, accent_color, status, plan_id, max_assets, max_users,
          enabled_modules, allowed_roles, converted_from_lead_id, billing_email, renewal_date, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?)`
      ).run(
        c.id,
        existingHospitalForSaas.id,
        existingHospitalForSaas.name,
        c.slug,
        c.customDomain,
        c.brandName,
        c.brandSubtitle,
        c.primaryColor,
        c.accentColor,
        c.status,
        c.planId,
        c.maxAssets,
        c.maxUsers,
        JSON.stringify(c.enabledModules),
        JSON.stringify(c.allowedRoles),
        c.billingEmail,
        c.renewalDate,
        c.createdAt,
        c.updatedAt
      );

      const inv = seed.saasInvoices[0];
      db.prepare(
        `INSERT INTO saas_invoices (id, client_id, plan_id, gateway, amount, currency, status, gateway_order_id, checkout_url, paid_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        inv.id,
        inv.clientId,
        inv.planId,
        inv.gateway,
        inv.amount,
        inv.currency,
        inv.status,
        inv.gatewayOrderId,
        inv.checkoutUrl,
        inv.paidAt,
        inv.createdAt
      );
    }

    const existingPipelineCfg = db.prepare(`SELECT value FROM app_config WHERE key = 'lead_pipeline_stages'`).get();
    if (!existingPipelineCfg) {
      db.prepare(`INSERT OR IGNORE INTO app_config (key, value) VALUES ('lead_pipeline_stages', ?)`).run(
        JSON.stringify(DEFAULT_PIPELINE_STAGES)
      );
    }

    const existingLeadTemplates = db.prepare(`SELECT COUNT(*) as cnt FROM lead_email_templates`).get() as {
      cnt: number;
    };
    if (existingLeadTemplates.cnt === 0) {
      const insertTpl = db.prepare(`
        INSERT OR IGNORE INTO lead_email_templates (
          id, name, stage, tone, subject, preheader, body, cta_label, accent_color, is_default, ai_generated, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const tpl of buildDefaultLeadTemplates(seed.nowIso)) {
        insertTpl.run(
          tpl.id,
          tpl.name,
          tpl.stage,
          tpl.tone,
          tpl.subject,
          tpl.preheader,
          tpl.body,
          tpl.ctaLabel,
          tpl.accentColor,
          tpl.isDefault ? 1 : 0,
          tpl.aiGenerated ? 1 : 0,
          tpl.createdAt,
          tpl.updatedAt
        );
      }
    }
  };

  const ensureCallLogSeedData = () => {
    const existingCalls = db.prepare(`SELECT COUNT(*) as cnt FROM call_logs`).get() as { cnt: number };
    if (existingCalls.cnt > 0) return;

    const seed = buildDynamicHospitalSeed(Date.now());
    const insertCall = db.prepare(`
      INSERT OR IGNORE INTO call_logs (
        id, received_at, logged_by, caller_name, caller_department, caller_phone,
        channel, asset_id, asset_free_text, complaint_category, complaint_description,
        priority, status, acknowledged_at, acknowledged_by, linked_work_order_id,
        resolution_note, closed_at, escalation_level, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const cl of seed.callLogs) {
      insertCall.run(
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
        cl.updatedAt
      );
    }

    const insertAct = db.prepare(`
      INSERT OR IGNORE INTO call_log_activity (
        id, call_log_id, action, from_status, to_status, note, performed_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const act of seed.callLogActivities) {
      insertAct.run(
        act.id,
        act.callLogId,
        act.action,
        act.fromStatus,
        act.toStatus,
        act.note,
        act.performedBy,
        act.createdAt
      );
    }
  };

  const normalizeLegacyRecordsSync = () => {
    db.prepare(`UPDATE preventive_maintenance_schedules SET standard_clause = 'NABH' WHERE standard_clause != 'NABH'`).run();
    db.prepare(`UPDATE work_order_photos SET image_url = ? WHERE id = 'pho-002' AND image_url LIKE '%FMS.8.1%'`).run(
      makeEvidenceSvg('ICU Bed 02 Isolation Tag', 'LOCKOUT · CLINICAL SAFETY', 'Device Isolated · Tagged Out of Service', '#F59E0B')
    );
    db.prepare(`UPDATE work_orders SET parts_used = ? WHERE id = 'wo-008' AND parts_used LIKE '%IEC%'`).run(
      JSON.stringify([{ name: 'Hospital-Grade Detachable Mains Power Cord', qty: 1, cost: 2400 }])
    );

    const legacyComp = db.prepare(
      `SELECT COUNT(*) as cnt FROM compliance_records
       WHERE standard != 'NABH'
          OR clause_id IN ('3.7', '3.8', 'FMS.4.a', 'FMS.4', 'FMS.8.1', 'EC.02.04.03', 'MDR 2017', 'MD-Rule-41')`
    ).get() as { cnt: number };

    if ((legacyComp?.cnt ?? 0) > 0) {
      const seed = buildDynamicHospitalSeed(Date.now());
      db.exec('BEGIN');
      try {
        db.prepare(`DELETE FROM compliance_records`).run();
        const insertComp = db.prepare(`
          INSERT INTO compliance_records (
            id, hospital_id, standard, clause_id, clause_name, required_evidence,
            evidence_linked, gap_summary, status, evidence_work_order_ids,
            evidence_calibration_ids, last_checked_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const cp of seed.complianceRecords) {
          insertComp.run(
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
            cp.lastCheckedAt
          );
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    }
  };

  const existingHospital = db.prepare('SELECT id FROM hospitals LIMIT 1').get();
  if (existingHospital) {
    ensureSaasSeedData();
    ensureCallLogSeedData();
    normalizeLegacyRecordsSync();
    return;
  }

  const seed = buildDynamicHospitalSeed(Date.now());

  // 1 Hospital
  db.prepare(`INSERT INTO hospitals (id, name, code, city) VALUES (?, ?, ?, ?)`).run(
    seed.hospital.id,
    seed.hospital.name,
    seed.hospital.code,
    seed.hospital.city
  );

  // 3 Departments
  const insertDept = db.prepare(
    `INSERT INTO departments (id, hospital_id, name, floor, head_name) VALUES (?, ?, ?, ?, ?)`
  );
  for (const d of seed.departments) {
    insertDept.run(d.id, d.hospitalId, d.name, d.floor, d.headName);
  }

  // 2 Vendors
  const insertVendor = db.prepare(
    `INSERT INTO vendors (id, name, contact_name, email, phone, address, performance_score, avg_response_time, first_time_fix_rate, sla_compliance_rate, portal_access) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const v of seed.vendors) {
    insertVendor.run(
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
      v.portalAccess ? 1 : 0
    );
  }

  // 6 Role Users (password_hash left empty until workspace claim/bootstrap or admin creation)
  const users = [
    ['usr-super', 'admin@sunmedx.org', 'Workspace Super Admin', 'SUPER_ADMIN', null, null],
    ['usr-head', 'bme.head@sunmedx.org', 'Ananya Sharma (BME Head)', 'BME_HEAD', null, null],
    ['usr-tech', 'tech@sunmedx.org', 'Rajesh Patel (Sr. BME Tech)', 'BME_TECHNICIAN', 'dept-icu', null],
    ['usr-admin', 'admin.exec@sunmedx.org', 'Dr. Suresh Menon (Medical Dir.)', 'HOSPITAL_ADMIN', null, null],
    ['usr-vendor', 'service@draeger-amc.com', 'Rohan Kulkarni (Dräger AMC)', 'VENDOR', null, 'vend-01'],
    ['usr-lab', 'lab@nabl-cal.org', 'Priya Iyer (NABL Calibration Lab)', 'CALIBRATION_LAB', null, null],
  ];
  const insertUser = db.prepare(
    `INSERT INTO users (id, email, name, role, password_hash, department_id, vendor_id, active, created_at) VALUES (?, ?, ?, ?, '', ?, ?, 1, ?)`
  );
  for (const u of users) insertUser.run(...u, seed.nowIso);

  // 20 Sample Assets across all criticality classes
  const insertAsset = db.prepare(`
    INSERT INTO assets (
      id, hospital_id, department_id, name, make, model, serial_number, umdns_code, ecri_code,
      criticality, purchase_date, installation_date, warranty_expiry, expected_lifespan_years,
      purchase_cost, current_location, firmware_version, status, qr_code_url, rfid_tag,
      risk_score, run_hours, use_cycles, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const a of seed.assets) {
    insertAsset.run(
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
      a.updatedAt
    );
  }

  // 2 Verified CAPA Records
  const insertCapa = db.prepare(`
    INSERT INTO capa_records (
      id, work_order_id, root_cause_why1, root_cause_why2, root_cause_why3, root_cause_why4, root_cause_why5,
      corrective_action, action_owner, action_due_date, action_status,
      effectiveness_check_due, effectiveness_verified_at, effectiveness_result, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of seed.capas) {
    insertCapa.run(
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
      c.updatedAt
    );
  }

  // 10 Work Orders
  const insertWo = db.prepare(`
    INSERT INTO work_orders (
      id, asset_id, hospital_id, type, priority, status, reported_by, assigned_to,
      reported_at, acknowledged_at, closed_at, fault_description, findings, parts_used,
      labor_hours, sla_deadline, escalation_level, capa_required, capa_id, vendor_id,
      signed_off_by, signed_off_at, supervisor_approved_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const w of seed.workOrders) {
    insertWo.run(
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
      w.updatedAt
    );
  }

  // Activity Log Seed
  const insertActivity = db.prepare(`
    INSERT INTO work_order_activity (id, work_order_id, action, from_status, to_status, note, performed_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const act of seed.activities) {
    insertActivity.run(
      act.id,
      act.workOrderId,
      act.action,
      act.fromStatus,
      act.toStatus,
      act.note,
      act.performedBy,
      act.createdAt
    );
  }

  // Clinical SVG Evidence Photos
  const insertPhoto = db.prepare(`
    INSERT INTO work_order_photos (id, work_order_id, caption, image_url, uploaded_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const ph of seed.photos) {
    insertPhoto.run(ph.id, ph.workOrderId, ph.caption, ph.imageUrl, ph.uploadedBy, ph.createdAt);
  }

  // 8 PM Schedules
  const insertPm = db.prepare(`
    INSERT INTO preventive_maintenance_schedules (
      id, asset_id, trigger_type, logic_operator, interval_days, interval_hours, interval_cycles,
      threshold_value, threshold_operator, last_completed_at, next_due_at, standard_clause,
      checklist_template_id, assigned_to, status, overdue_block_days
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of seed.pmSchedules) {
    insertPm.run(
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
      p.overdueBlockDays
    );
  }

  // 4 Calibration Records
  const insertCal = db.prepare(`
    INSERT INTO calibrations (
      id, asset_id, protocol_id, performed_by, performed_at, next_due_at,
      pre_reading, post_reading, tolerance_min, tolerance_max, unit, result,
      reference_standard, certificate_url, external_lab_id, external_lab_name,
      lab_accreditation_no, lab_certificate_no, certificate_file_name,
      is_clinically_blocked, blocked_at, unblocked_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of seed.calibrations) {
    insertCal.run(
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
      c.unblockedAt
    );
  }

  // 2 Contracts (AMC/CMC)
  const insertContract = db.prepare(`
    INSERT INTO contracts (
      id, vendor_id, hospital_id, contract_type, start_date, end_date, response_time_hours,
      visit_frequency, covered_asset_ids, contract_value, payment_terms, status, renewal_reminder_sent_at, visit_log
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const ct of seed.contracts) {
    insertContract.run(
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
      JSON.stringify(ct.visitLog ?? [])
    );
  }

  // 6 Plain-Language NABH Readiness Rows
  const insertComp = db.prepare(`
    INSERT INTO compliance_records (
      id, hospital_id, standard, clause_id, clause_name, required_evidence, evidence_linked, gap_summary, status, evidence_work_order_ids, evidence_calibration_ids, last_checked_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const cp of seed.complianceRecords) {
    insertComp.run(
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
      cp.lastCheckedAt
    );
  }

  // Initial Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (id, title, message, severity, channel, target_role, entity_type, entity_id, read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const n of seed.notifications) {
    insertNotif.run(
      n.id,
      n.title,
      n.message,
      n.severity,
      n.channel,
      n.targetRole,
      n.entityType,
      n.entityId,
      n.read ? 1 : 0,
      n.createdAt
    );
  }

  // Initial Scheduled Reports
  const insertReport = db.prepare(`
    INSERT INTO scheduled_reports (id, name, module, frequency, recipients, format, last_run_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const r of seed.scheduledReports) {
    insertReport.run(r.id, r.name, r.module, r.frequency, r.recipients, r.format, r.lastRunAt, r.createdAt);
  }

  ensureSaasSeedData();
  ensureCallLogSeedData();
}

export function initSchemaAndSeed() {
  try {
    runSchemaInitStatements();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/malformed|not a database|disk I\/O/i.test(msg)) {
      console.warn('Recovering corrupted local SQLite database file...');
      try {
        db.close();
      } catch {
        // Ignore close errors
      }
      removeCorruptSqliteFiles();
      db = openSqliteDb();
      runSchemaInitStatements();
      return;
    }
    throw err;
  }
}

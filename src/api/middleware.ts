import type { Context, Next } from 'hono';
import type { UserRole } from '../types/cmms.ts';
import { resolveEffectiveSessionSecret, verifySessionTokenPortable } from './crypto.ts';
import type { ApiContextVars, DbClient } from './types.ts';

export type ApiContext = Context<{ Variables: ApiContextVars }>;

const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

export function getClientIp(c: ApiContext): string {
  return (
    c.req.header('cf-connecting-ip') ||
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

function checkMemoryRateLimit(key: string, maxRequests: number, windowMs: number) {
  const now = Date.now();
  const entry = rateLimitBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  entry.count += 1;
  if (entry.count > maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export async function checkDbRateLimitAsync(
  db: DbClient,
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const now = Date.now();
  try {
    const row = await db.get<{ count: number; reset_at: number }>(
      `SELECT count, reset_at FROM auth_rate_limits WHERE key = ?`,
      [key]
    );
    if (!row || now > Number(row.reset_at)) {
      await db.run(
        `INSERT OR REPLACE INTO auth_rate_limits (key, count, reset_at) VALUES (?, 1, ?)`,
        [key, now + windowMs]
      );
      return { allowed: true, retryAfterSec: 0 };
    }
    const nextCount = Number(row.count) + 1;
    if (nextCount > maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((Number(row.reset_at) - now) / 1000));
      return { allowed: false, retryAfterSec };
    }
    await db.run(`UPDATE auth_rate_limits SET count = ? WHERE key = ?`, [nextCount, key]);
    return { allowed: true, retryAfterSec: 0 };
  } catch {
    return checkMemoryRateLimit(key, maxRequests, windowMs);
  }
}

export async function isRateLimitedOnlyAsync(
  db: DbClient,
  key: string,
  maxRequests: number
): Promise<{ limited: boolean; retryAfterSec: number }> {
  const now = Date.now();
  try {
    const row = await db.get<{ count: number; reset_at: number }>(
      `SELECT count, reset_at FROM auth_rate_limits WHERE key = ?`,
      [key]
    );
    if (row && now <= Number(row.reset_at) && Number(row.count) >= maxRequests) {
      return {
        limited: true,
        retryAfterSec: Math.max(1, Math.ceil((Number(row.reset_at) - now) / 1000)),
      };
    }
    return { limited: false, retryAfterSec: 0 };
  } catch {
    const mem = rateLimitBuckets.get(key);
    if (mem && now <= mem.resetAt && mem.count >= maxRequests) {
      return {
        limited: true,
        retryAfterSec: Math.max(1, Math.ceil((mem.resetAt - now) / 1000)),
      };
    }
    return { limited: false, retryAfterSec: 0 };
  }
}

export async function recordRateLimitHitAsync(
  db: DbClient,
  key: string,
  windowMs: number
): Promise<void> {
  const now = Date.now();
  try {
    const row = await db.get<{ count: number; reset_at: number }>(
      `SELECT count, reset_at FROM auth_rate_limits WHERE key = ?`,
      [key]
    );
    if (!row || now > Number(row.reset_at)) {
      await db.run(
        `INSERT OR REPLACE INTO auth_rate_limits (key, count, reset_at) VALUES (?, 1, ?)`,
        [key, now + windowMs]
      );
      return;
    }
    await db.run(`UPDATE auth_rate_limits SET count = ? WHERE key = ?`, [Number(row.count) + 1, key]);
  } catch {
    const mem = rateLimitBuckets.get(key);
    if (!mem || now > mem.resetAt) {
      rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    } else {
      mem.count += 1;
    }
  }
}

export async function resetDbRateLimitAsync(db: DbClient, key: string): Promise<void> {
  rateLimitBuckets.delete(key);
  try {
    await db.run(`DELETE FROM auth_rate_limits WHERE key = ?`, [key]);
  } catch {
    // Ignore when table not yet initialized
  }
}

export function createRateLimiter(bucketPrefix: string, maxRequests: number, windowMs: number) {
  return async (c: ApiContext, next: Next) => {
    const key = `${bucketPrefix}:${getClientIp(c)}`;
    const db = c.get('db');
    const result = db
      ? await checkDbRateLimitAsync(db, key, maxRequests, windowMs)
      : checkMemoryRateLimit(key, maxRequests, windowMs);
    if (!result.allowed) {
      c.header('Retry-After', String(result.retryAfterSec));
      return c.json({ error: 'Too many requests. Please wait a few minutes and try again.' }, 429);
    }
    await next();
  };
}

export async function requireAuthMiddleware(c: ApiContext, next: Next) {
  const authHeader = c.req.header('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Authentication required' }, 401);
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const db = c.get('db');
  const sessionSecret = await resolveEffectiveSessionSecret(db, c.get('env').SESSION_SECRET);
  const payload = await verifySessionTokenPortable(token, sessionSecret);
  if (!payload) {
    return c.json({ error: 'Invalid or expired session token' }, 401);
  }
  const row = await db.get<{
    id: string;
    email: string;
    name: string;
    role: UserRole;
    department_id: string | null;
    vendor_id: string | null;
    active: number;
    is_demo?: number;
    expires_at?: string | null;
  }>(
    `SELECT id, email, name, role, department_id, vendor_id, active, is_demo, expires_at FROM users WHERE id = ?`,
    [payload.sub]
  );

  if (!row || row.active !== 1) {
    return c.json({ error: 'User account inactive or not found' }, 401);
  }

  if (row.expires_at) {
    const expMs = new Date(row.expires_at).getTime();
    if (Number.isFinite(expMs) && expMs <= Date.now()) {
      if (row.is_demo) {
        await db.run(`DELETE FROM users WHERE id = ?`, [row.id]).catch(() => undefined);
      } else {
        await db.run(`UPDATE users SET active = 0 WHERE id = ?`, [row.id]).catch(() => undefined);
      }
      return c.json(
        { error: 'Your 24-hour demo access has expired. Please request a new demo.' },
        401
      );
    }
  }

  c.set('user', {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    departmentId: row.department_id,
    vendorId: row.vendor_id,
    isDemo: Boolean(row.is_demo),
    expiresAt: row.expires_at || null,
  });
  await next();
}

export function requireRoleMiddleware(...allowedRoles: UserRole[]) {
  return async (c: ApiContext, next: Next) => {
    const user = c.get('user');
    if (!user) {
      return c.json({ error: 'Authentication required' }, 401);
    }
    if (!allowedRoles.includes(user.role)) {
      return c.json(
        { error: `Access restricted: requires one of [${allowedRoles.join(', ')}]` },
        403
      );
    }
    await next();
  };
}

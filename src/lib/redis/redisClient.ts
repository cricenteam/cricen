import Redis from 'ioredis';
import { createHash } from 'crypto';
import { queryDb } from '../database/db';
import { getCurrentYearMonth, getWebsiteMonthlyUsageAndLimits } from '../database/usageLimiter';
import {
  AllowedDeveloperModule,
  filterDeveloperModules,
  getAllowedDeveloperLinks,
} from '../developer/navModules';

interface CacheEntry {
  value: string;
  expiresAt: number;
}

interface GlobalRedisState {
  client: Redis | null;
  available: boolean;
  initAttempted: boolean;
  lastAttemptAt: number;
  connectPromise: Promise<boolean> | null;
  l1Cache: Map<string, CacheEntry>;
  l1TagIndex: Map<string, Set<string>>;
  inFlight: Map<string, Promise<any>>;
}

const g = globalThis as typeof globalThis & { __platformRedisState?: GlobalRedisState };

function getState(): GlobalRedisState {
  if (!g.__platformRedisState) {
    g.__platformRedisState = {
      client: null,
      available: false,
      initAttempted: false,
      lastAttemptAt: 0,
      connectPromise: null,
      l1Cache: new Map<string, CacheEntry>(),
      l1TagIndex: new Map<string, Set<string>>(),
      inFlight: new Map<string, Promise<any>>(),
    };
  }
  return g.__platformRedisState;
}

const RECONNECT_COOLDOWN_MS = 15000;
const L1_MAX_ENTRIES = 2500;

function l1Get(key: string): string | null {
  const state = getState();
  const entry = state.l1Cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    state.l1Cache.delete(key);
    return null;
  }
  return entry.value;
}

function l1Set(key: string, value: string, ttlSeconds: number): void {
  const state = getState();
  if (state.l1Cache.size >= L1_MAX_ENTRIES) {
    const firstKey = state.l1Cache.keys().next().value;
    if (firstKey !== undefined) {
      state.l1Cache.delete(firstKey);
    }
  }
  state.l1Cache.set(key, {
    value,
    expiresAt: Date.now() + Math.max(1, ttlSeconds) * 1000,
  });
}

function l1Delete(patternOrKey: string): void {
  const state = getState();
  if (!patternOrKey.includes('*')) {
    state.l1Cache.delete(patternOrKey);
    return;
  }
  const escaped = patternOrKey.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  const regex = new RegExp(`^${escaped}$`);
  for (const key of Array.from(state.l1Cache.keys())) {
    if (regex.test(key)) {
      state.l1Cache.delete(key);
    }
  }
}

const DEFAULT_REDIS_TTL_SECONDS = Math.max(1, Number(process.env.DEFAULT_REDIS_TTL_SEC) || 300);

function buildRedisClientOptions(): { uri?: string; options: Record<string, any> } {
  const rawUri = (process.env.REDIS_SERVICE_URI || process.env.REDIS_URL || '').trim();
  const host = (process.env.REDIS_HOST || '').trim();
  const port = Number(process.env.REDIS_PORT || 6379);
  const username = (process.env.REDIS_USER || '').trim() || undefined;
  const password = (process.env.REDIS_PASSWORD || '').trim() || undefined;

  const isTlsUri = /^rediss:\/\//i.test(rawUri);
  const isRemoteHost = Boolean(
    host && host !== 'localhost' && host !== '127.0.0.1' && host !== '::1'
  );
  const forceTls =
    isTlsUri ||
    process.env.REDIS_TLS === 'true' ||
    (Boolean(rawUri) && /aivencloud\.com/i.test(rawUri)) ||
    (isRemoteHost && port !== 6379);

  const tlsConfig = forceTls
    ? {
        rejectUnauthorized: false,
      }
    : undefined;

  const baseOptions: Record<string, any> = {
    maxRetriesPerRequest: 2,
    connectTimeout: forceTls ? 4500 : 1800,
    lazyConnect: true,
    enableReadyCheck: true,
    enableOfflineQueue: false,
    retryStrategy: (times: number) => (times <= 3 ? Math.min(times * 400, 1500) : null),
    ...(tlsConfig ? { tls: tlsConfig } : {}),
  };

  if (rawUri) {
    return { uri: rawUri, options: baseOptions };
  }

  if (host) {
    return {
      options: {
        ...baseOptions,
        host,
        port: Number.isFinite(port) && port > 0 ? port : 6379,
        ...(username ? { username } : {}),
        ...(password ? { password } : {}),
      },
    };
  }

  return { uri: 'redis://127.0.0.1:6379', options: baseOptions };
}

function createRedisConnection(state: GlobalRedisState): Redis | null {
  try {
    const { uri, options } = buildRedisClientOptions();
    const client = uri ? new Redis(uri, options) : new Redis(options);

    client.on('error', () => {
      state.available = false;
    });

    client.on('close', () => {
      state.available = false;
    });

    client.on('end', () => {
      state.available = false;
    });

    client.on('ready', () => {
      state.available = true;
    });

    client.on('connect', () => {
      state.available = true;
    });

    return client;
  } catch {
    state.available = false;
    return null;
  }
}

export async function ensureRedisReady(): Promise<Redis | null> {
  const state = getState();
  if (state.available && state.client && state.client.status === 'ready') {
    return state.client;
  }
  if (state.connectPromise) {
    await state.connectPromise;
    return state.available ? state.client : null;
  }
  const now = Date.now();
  if (state.initAttempted && now - state.lastAttemptAt < RECONNECT_COOLDOWN_MS) {
    return state.available ? state.client : null;
  }

  state.initAttempted = true;
  state.lastAttemptAt = now;

  if (!state.client || state.client.status === 'end' || state.client.status === 'close') {
    if (state.client) {
      try {
        state.client.disconnect();
      } catch {}
    }
    state.client = createRedisConnection(state);
  }

  const client = state.client;
  if (!client) return null;

  const isRemoteOrTls = Boolean(
    /^rediss:\/\//i.test(process.env.REDIS_SERVICE_URI || process.env.REDIS_URL || '') ||
    (process.env.REDIS_HOST && process.env.REDIS_HOST !== '127.0.0.1' && process.env.REDIS_HOST !== 'localhost')
  );
  const connectWaitMs = isRemoteOrTls ? 4500 : 1200;

  state.connectPromise = new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => {
      state.available = false;
      resolve(false);
    }, connectWaitMs);

    client
      .connect()
      .then(() => {
        clearTimeout(timer);
        state.available = true;
        resolve(true);
      })
      .catch(() => {
        clearTimeout(timer);
        state.available = false;
        resolve(false);
      });
  }).finally(() => {
    state.connectPromise = null;
  });

  await state.connectPromise;
  return state.available ? state.client : null;
}

export function getRedisClient(): Redis | null {
  const state = getState();
  if (state.initAttempted) {
    if (!state.available && Date.now() - state.lastAttemptAt >= RECONNECT_COOLDOWN_MS) {
      ensureRedisReady().catch(() => {});
    }
    return state.client;
  }
  state.initAttempted = true;
  state.lastAttemptAt = Date.now();
  state.client = createRedisConnection(state);
  if (state.client) {
    state.client
      .connect()
      .then(() => {
        state.available = true;
      })
      .catch(() => {
        state.available = false;
      });
  }
  return state.client;
}

export function isRedisConnected(): boolean {
  const state = getState();
  return Boolean(state.available && state.client && state.client.status === 'ready');
}

export interface RecordSentSmsParams {
  websiteId: string | number;
  recipientType?: string;
  recipientId?: string | number | null;
  recipientIdentifier: string;
  recipientName?: string | null;
  type?: string;
  message?: string;
  status?: string;
  failureReason?: string | null;
  provider?: string;
  partsCount?: number | string;
}

export async function recordSentSms({
  websiteId,
  recipientType = 'other',
  recipientId = null,
  recipientIdentifier,
  recipientName = null,
  type = 'notification',
  message,
  status = 'Sent',
  failureReason = null,
  provider = 'zendsms',
  partsCount = 1,
}: RecordSentSmsParams): Promise<any> {
  if (!websiteId || !recipientIdentifier) return null;
  const yearMonth = getCurrentYearMonth();
  const count = Math.max(1, parseInt(String(partsCount), 10) || 1);
  const normalizedType = String(type || 'notification').toLowerCase().trim();
  const normalizedRole = String(recipientType || 'other').toLowerCase().trim();

  let insertedRow = null;
  try {
    const insertRes = await queryDb(
      `INSERT INTO website_sent_sms (
        website_id, recipient_type, recipient_id, recipient_identifier,
        recipient_name, type, message, status, failure_reason,
        provider, parts_count, year_month
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *`,
      [
        websiteId,
        normalizedRole,
        recipientId ? Number(recipientId) : null,
        String(recipientIdentifier).trim(),
        recipientName ? String(recipientName).trim() : null,
        normalizedType,
        String(message || '').trim(),
        String(status || 'Sent'),
        failureReason ? String(failureReason) : null,
        String(provider || 'zendsms'),
        count,
        yearMonth,
      ]
    );
    insertedRow = insertRes.rows[0] || null;
  } catch (err: any) {
    console.error('Error inserting into website_sent_sms:', err.message);
  }

  const isCountableSuccess = String(status || '').toLowerCase() === 'sent';
  if (isCountableSuccess) {
    let monthlyBurn = count;
    try {
      const { consumeWebsiteCreditOrQuota } = await import('../database/creditLedger');
      const consumed = await consumeWebsiteCreditOrQuota({
        websiteId,
        metric: 'sms',
        count,
        yearMonth,
        referenceId: insertedRow?.id ? `sms:${insertedRow.id}` : null,
        notes: `${normalizedType} (${normalizedRole})`,
      });
      monthlyBurn = consumed.monthlyBurn;
    } catch (err: any) {
      console.error('Error consuming SMS quota/credits:', err.message);
    }

    try {
      const client = getRedisClient();
      if (client && isRedisConnected()) {
        const monthKey = `tenant:${websiteId}:sms:${yearMonth}`;
        const roleKey = `tenant:${websiteId}:sms:${yearMonth}:roles`;
        const typeKey = `tenant:${websiteId}:sms:${yearMonth}:types`;

        const redisOps: Promise<any>[] = [
          client.hincrby(roleKey, normalizedRole, count),
          client.hincrby(typeKey, normalizedType, count),
          client.expire(roleKey, 60 * 24 * 60 * 60),
          client.expire(typeKey, 60 * 24 * 60 * 60),
        ];
        if (monthlyBurn > 0) {
          redisOps.push(client.incrby(monthKey, monthlyBurn), client.expire(monthKey, 60 * 24 * 60 * 60));
        }
        await Promise.all(redisOps);
      }
    } catch { }
  }

  return insertedRow;
}

export interface RecordSentMailParams {
  websiteId: string | number;
  recipientType?: string;
  recipientId?: string | number | null;
  recipientIdentifier: string;
  recipientName?: string | null;
  type?: string;
  subject?: string;
  content?: string | null;
  status?: string;
  failureReason?: string | null;
  provider?: string;
}

export async function recordSentMail({
  websiteId,
  recipientType = 'other',
  recipientId = null,
  recipientIdentifier,
  recipientName = null,
  type = 'notification',
  subject,
  content = null,
  status = 'Sent',
  failureReason = null,
  provider = 'brevo',
}: RecordSentMailParams): Promise<any> {
  if (!websiteId || !recipientIdentifier) return null;
  const yearMonth = getCurrentYearMonth();
  const normalizedType = String(type || 'notification').toLowerCase().trim();
  const normalizedRole = String(recipientType || 'other').toLowerCase().trim();

  let insertedRow = null;
  try {
    const insertRes = await queryDb(
      `INSERT INTO website_sent_mails (
        website_id, recipient_type, recipient_id, recipient_identifier,
        recipient_name, type, subject, content, status, failure_reason,
        provider, year_month
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *`,
      [
        websiteId,
        normalizedRole,
        recipientId ? Number(recipientId) : null,
        String(recipientIdentifier).trim(),
        recipientName ? String(recipientName).trim() : null,
        normalizedType,
        String(subject || 'Institutional Notification').trim(),
        content ? String(content).trim() : null,
        String(status || 'Sent'),
        failureReason ? String(failureReason) : null,
        String(provider || 'brevo'),
        yearMonth,
      ]
    );
    insertedRow = insertRes.rows[0] || null;
  } catch (err: any) {
    console.error('Error inserting into website_sent_mails:', err.message);
  }

  const isCountableMailSuccess = String(status || '').toLowerCase() === 'sent';
  if (isCountableMailSuccess) {
    let monthlyBurn = 1;
    try {
      const { consumeWebsiteCreditOrQuota } = await import('../database/creditLedger');
      const consumed = await consumeWebsiteCreditOrQuota({
        websiteId,
        metric: 'mail',
        count: 1,
        yearMonth,
        referenceId: insertedRow?.id ? `mail:${insertedRow.id}` : null,
        notes: `${normalizedType} (${normalizedRole})`,
      });
      monthlyBurn = consumed.monthlyBurn;
    } catch (err: any) {
      console.error('Error consuming Mail quota/credits:', err.message);
    }

    try {
      const client = getRedisClient();
      if (client && isRedisConnected()) {
        const monthKey = `tenant:${websiteId}:mail:${yearMonth}`;
        const roleKey = `tenant:${websiteId}:mail:${yearMonth}:roles`;
        const typeKey = `tenant:${websiteId}:mail:${yearMonth}:types`;

        const redisOps: Promise<any>[] = [
          client.hincrby(roleKey, normalizedRole, 1),
          client.hincrby(typeKey, normalizedType, 1),
          client.expire(roleKey, 60 * 24 * 60 * 60),
          client.expire(typeKey, 60 * 24 * 60 * 60),
        ];
        if (monthlyBurn > 0) {
          redisOps.push(client.incrby(monthKey, monthlyBurn), client.expire(monthKey, 60 * 24 * 60 * 60));
        }
        await Promise.all(redisOps);
      }
    } catch { }
  }

  return insertedRow;
}

export async function getMonthlySmsAnalytics(websiteId: string | number, targetYearMonth: string | null = null): Promise<any> {
  const yearMonth = targetYearMonth || getCurrentYearMonth();
  const limits = await getWebsiteMonthlyUsageAndLimits(websiteId);
  const monthlyQuota = limits.monthlySms;
  const packageName = limits.packageName || 'Standard';

  let usedSms = 0;
  let roleBreakdown: Record<string, number> = { student: 0, teacher: 0, officer: 0, admin: 0, applicant: 0, other: 0 };
  let typeBreakdown: Record<string, number> = {};
  let redisUsed = false;

  try {
    const client = getRedisClient();
    if (client && isRedisConnected()) {
      const monthKey = `tenant:${websiteId}:sms:${yearMonth}`;
      const roleKey = `tenant:${websiteId}:sms:${yearMonth}:roles`;
      const typeKey = `tenant:${websiteId}:sms:${yearMonth}:types`;

      const [cachedCount, cachedRoles, cachedTypes] = await Promise.all([
        client.get(monthKey),
        client.hgetall(roleKey),
        client.hgetall(typeKey),
      ]);

      if (cachedCount !== null) {
        usedSms = parseInt(cachedCount, 10) || 0;
        if (cachedRoles && typeof cachedRoles === 'object') {
          for (const [r, cnt] of Object.entries(cachedRoles)) {
            roleBreakdown[r] = (roleBreakdown[r] || 0) + (parseInt(cnt, 10) || 0);
          }
        }
        if (cachedTypes && typeof cachedTypes === 'object') {
          for (const [t, cnt] of Object.entries(cachedTypes)) {
            typeBreakdown[t] = parseInt(cnt, 10) || 0;
          }
        }
        redisUsed = true;
      }
    }
  } catch { }

  if (!redisUsed) {
    try {
      const dbUsageRes = await queryDb(
        `SELECT sms_count FROM website_monthly_usages WHERE website_id = $1 AND year_month = $2 LIMIT 1`,
        [websiteId, yearMonth]
      );
      usedSms = parseInt(dbUsageRes.rows[0]?.sms_count, 10) || 0;

      const roleRes = await queryDb(
        `SELECT recipient_type, SUM(parts_count) as total
         FROM website_sent_sms
         WHERE website_id = $1 AND year_month = $2
         GROUP BY recipient_type`,
        [websiteId, yearMonth]
      );
      roleRes.rows.forEach((r: any) => {
        const key = r.recipient_type || 'other';
        roleBreakdown[key] = (roleBreakdown[key] || 0) + (parseInt(r.total, 10) || 0);
      });

      const typeRes = await queryDb(
        `SELECT type, SUM(parts_count) as total
         FROM website_sent_sms
         WHERE website_id = $1 AND year_month = $2
         GROUP BY type`,
        [websiteId, yearMonth]
      );
      typeRes.rows.forEach((t: any) => {
        typeBreakdown[t.type] = parseInt(t.total, 10) || 0;
      });

      try {
        const client = getRedisClient();
        if (client && isRedisConnected()) {
          const monthKey = `tenant:${websiteId}:sms:${yearMonth}`;
          const roleKey = `tenant:${websiteId}:sms:${yearMonth}:roles`;
          const typeKey = `tenant:${websiteId}:sms:${yearMonth}:types`;

          await client.set(monthKey, usedSms, 'EX', 60 * 24 * 60 * 60);
          const roleEntries = Object.entries(roleBreakdown).filter(([_, v]) => v > 0);
          if (roleEntries.length > 0) {
            await client.hset(roleKey, Object.fromEntries(roleEntries));
            await client.expire(roleKey, 60 * 24 * 60 * 60);
          }
          const typeEntries = Object.entries(typeBreakdown).filter(([_, v]) => v > 0);
          if (typeEntries.length > 0) {
            await client.hset(typeKey, Object.fromEntries(typeEntries));
            await client.expire(typeKey, 60 * 24 * 60 * 60);
          }
        }
      } catch { }
    } catch (err: any) {
      console.error('Error fetching SMS analytics from DB:', err.message);
    }
  }

  const remainingSms = limits.isSmsAllowed ? Math.max(0, monthlyQuota - usedSms) : 0;
  const usagePercentage = monthlyQuota > 0 ? Math.min(100, Math.round((usedSms / monthlyQuota) * 100)) : 0;

  return {
    yearMonth,
    packageName,
    isSmsAllowed: limits.isSmsAllowed,
    canSendSms: limits.canSendSms,
    monthlyQuota,
    usedSms,
    remainingSms,
    addonSmsBalance: limits.addonSmsBalance,
    totalRemainingSms: limits.totalSmsRemaining,
    creditsResetAt: limits.creditsResetAt,
    usagePercentage,
    roleBreakdown,
    typeBreakdown,
    redisConnected: isRedisConnected(),
  };
}

export async function getMonthlyMailAnalytics(websiteId: string | number, targetYearMonth: string | null = null): Promise<any> {
  const yearMonth = targetYearMonth || getCurrentYearMonth();
  const limits = await getWebsiteMonthlyUsageAndLimits(websiteId);
  const monthlyQuota = limits.monthlyMail ?? 1000;
  const packageName = limits.packageName || 'Standard';

  let usedMail = 0;
  let roleBreakdown: Record<string, number> = { student: 0, teacher: 0, officer: 0, admin: 0, applicant: 0, other: 0 };
  let typeBreakdown: Record<string, number> = {};
  let redisUsed = false;

  try {
    const client = getRedisClient();
    if (client && isRedisConnected()) {
      const monthKey = `tenant:${websiteId}:mail:${yearMonth}`;
      const roleKey = `tenant:${websiteId}:mail:${yearMonth}:roles`;
      const typeKey = `tenant:${websiteId}:mail:${yearMonth}:types`;

      const [cachedCount, cachedRoles, cachedTypes] = await Promise.all([
        client.get(monthKey),
        client.hgetall(roleKey),
        client.hgetall(typeKey),
      ]);

      if (cachedCount !== null) {
        usedMail = parseInt(cachedCount, 10) || 0;
        if (cachedRoles && typeof cachedRoles === 'object') {
          for (const [r, cnt] of Object.entries(cachedRoles)) {
            roleBreakdown[r] = (roleBreakdown[r] || 0) + (parseInt(cnt, 10) || 0);
          }
        }
        if (cachedTypes && typeof cachedTypes === 'object') {
          for (const [t, cnt] of Object.entries(cachedTypes)) {
            typeBreakdown[t] = parseInt(cnt, 10) || 0;
          }
        }
        redisUsed = true;
      }
    }
  } catch { }

  if (!redisUsed) {
    try {
      const dbUsageRes = await queryDb(
        `SELECT mail_count FROM website_monthly_usages WHERE website_id = $1 AND year_month = $2 LIMIT 1`,
        [websiteId, yearMonth]
      );
      usedMail = parseInt(dbUsageRes.rows[0]?.mail_count, 10) || 0;

      const roleRes = await queryDb(
        `SELECT recipient_type, COUNT(*) as total
         FROM website_sent_mails
         WHERE website_id = $1 AND year_month = $2
         GROUP BY recipient_type`,
        [websiteId, yearMonth]
      );
      roleRes.rows.forEach((r: any) => {
        const key = r.recipient_type || 'other';
        roleBreakdown[key] = (roleBreakdown[key] || 0) + (parseInt(r.total, 10) || 0);
      });

      const typeRes = await queryDb(
        `SELECT type, COUNT(*) as total
         FROM website_sent_mails
         WHERE website_id = $1 AND year_month = $2
         GROUP BY type`,
        [websiteId, yearMonth]
      );
      typeRes.rows.forEach((t: any) => {
        typeBreakdown[t.type] = parseInt(t.total, 10) || 0;
      });

      try {
        const client = getRedisClient();
        if (client && isRedisConnected()) {
          const monthKey = `tenant:${websiteId}:mail:${yearMonth}`;
          const roleKey = `tenant:${websiteId}:mail:${yearMonth}:roles`;
          const typeKey = `tenant:${websiteId}:mail:${yearMonth}:types`;

          await client.set(monthKey, usedMail, 'EX', 60 * 24 * 60 * 60);
          const roleEntries = Object.entries(roleBreakdown).filter(([_, v]) => v > 0);
          if (roleEntries.length > 0) {
            await client.hset(roleKey, Object.fromEntries(roleEntries));
            await client.expire(roleKey, 60 * 24 * 60 * 60);
          }
          const typeEntries = Object.entries(typeBreakdown).filter(([_, v]) => v > 0);
          if (typeEntries.length > 0) {
            await client.hset(typeKey, Object.fromEntries(typeEntries));
            await client.expire(typeKey, 60 * 24 * 60 * 60);
          }
        }
      } catch { }
    } catch (err: any) {
      console.error('Error fetching Mail analytics from DB:', err.message);
    }
  }

  const remainingMail = Math.max(0, monthlyQuota - usedMail);
  const usagePercentage = monthlyQuota > 0 ? Math.min(100, Math.round((usedMail / monthlyQuota) * 100)) : 0;

  return {
    yearMonth,
    packageName,
    monthlyQuota,
    usedMail,
    remainingMail,
    addonMailBalance: limits.addonMailBalance,
    totalRemainingMail: limits.totalMailRemaining,
    creditsResetAt: limits.creditsResetAt,
    usagePercentage,
    roleBreakdown,
    typeBreakdown,
    redisConnected: isRedisConnected(),
  };
}

export function hashSessionToken(token: string): string {
  return createHash('sha1').update(String(token || '')).digest('hex').slice(0, 24);
}

export async function fetchWithCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = DEFAULT_REDIS_TTL_SECONDS
): Promise<T> {
  const ttl = Math.max(1, Number(ttlSeconds) || DEFAULT_REDIS_TTL_SECONDS);
  try {
    const client = await ensureRedisReady();
    if (client && isRedisConnected()) {
      const cached = await client.get(key);
      if (cached !== null && cached !== undefined) {
        try {
          return JSON.parse(cached) as T;
        } catch {
          return cached as unknown as T;
        }
      }
    } else {
      const memCached = l1Get(key);
      if (memCached !== null) {
        try {
          return JSON.parse(memCached) as T;
        } catch {
          return memCached as unknown as T;
        }
      }
    }
  } catch {}

  const state = getState();
  const withTimeout = <R>(promise: Promise<R>, timeoutMs: number, label: string): Promise<R> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    return Promise.race([
      promise,
      new Promise<R>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]).finally(() => {
      if (timer) clearTimeout(timer);
    });
  };

  const existingPromise = state.inFlight.get(key);
  if (existingPromise) {
    return withTimeout(existingPromise as Promise<T>, 15000, `Cache wait (${key})`).catch(() => {
      if (state.inFlight.get(key) === existingPromise) {
        state.inFlight.delete(key);
      }
      return fetcher();
    });
  }

  const runPromise = (async () => {
    const result = await withTimeout(fetcher(), 15000, `Cache fetch (${key})`);
    if (result !== undefined && result !== null) {
      const payload = typeof result === 'string' ? result : JSON.stringify(result);
      l1Set(key, payload, ttl);
      try {
        const client = await ensureRedisReady();
        if (client && isRedisConnected()) {
          await client.set(key, payload, 'EX', ttl);
        }
      } catch {}
    }
    return result;
  })().finally(() => {
    if (state.inFlight.get(key) === runPromise) {
      state.inFlight.delete(key);
    }
  });

  state.inFlight.set(key, runPromise);
  return runPromise;
}

export async function invalidateCache(patternOrKey: string): Promise<void> {
  l1Delete(patternOrKey);
  try {
    const client = await ensureRedisReady();
    if (!client || !isRedisConnected()) return;
    if (patternOrKey.includes('*')) {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await client.scan(cursor, 'MATCH', patternOrKey, 'COUNT', 200);
        cursor = nextCursor;
        if (keys.length > 0) {
          await client.del(...keys);
        }
      } while (cursor !== '0');
    } else {
      await client.del(patternOrKey);
    }
  } catch {}
}

export async function shouldTouchSessionActivity(
  scope: string,
  token: string,
  intervalSeconds: number = 300
): Promise<boolean> {
  if (!token) return false;
  const key = `sess:touch:${scope}:${hashSessionToken(token)}`;
  const cached = l1Get(key);
  if (cached !== null) return false;
  try {
    const client = await ensureRedisReady();
    if (client && isRedisConnected()) {
      const res = await client.set(key, '1', 'EX', intervalSeconds, 'NX');
      if (res === null) {
        l1Set(key, '1', Math.min(intervalSeconds, 60));
        return false;
      }
      l1Set(key, '1', intervalSeconds);
      return true;
    }
  } catch {}
  l1Set(key, '1', intervalSeconds);
  return true;
}

function registerL1Tag(tagKey: string, sessionKey: string): void {
  const state = getState();
  let set = state.l1TagIndex.get(tagKey);
  if (!set) {
    set = new Set<string>();
    state.l1TagIndex.set(tagKey, set);
  }
  set.add(sessionKey);
}

export async function fetchPanelSession<T>(
  panel: 'developer' | 'creator' | 'admin' | 'teacher' | 'student' | 'officer' | 'learner' | 'applicant',
  token: string,
  indexTags: string[],
  fetcher: () => Promise<T | null>,
  ttlSeconds: number = 180
): Promise<T | null> {
  if (!token) return null;
  const tokenHash = hashSessionToken(token);
  const sessionKey = `auth:panel:${panel}:tok:${tokenHash}`;
  const result = await fetchWithCache<T | null>(sessionKey, fetcher, ttlSeconds);
  if (result) {
    const normalizedTags = (indexTags || []).filter(Boolean);
    for (const tag of normalizedTags) {
      const tagKey = `auth:panel:${panel}:tag:${tag}`;
      registerL1Tag(tagKey, sessionKey);
      try {
        const client = getRedisClient();
        if (client && isRedisConnected()) {
          client.sadd(tagKey, sessionKey).catch(() => {});
          client.expire(tagKey, Math.max(ttlSeconds * 2, 600)).catch(() => {});
        }
      } catch {}
    }
  }
  return result;
}

export async function invalidatePanelSessionByToken(
  panel: 'developer' | 'creator' | 'admin' | 'teacher' | 'student' | 'officer' | 'learner' | 'applicant',
  token: string
): Promise<void> {
  if (!token) return;
  const key = `auth:panel:${panel}:tok:${hashSessionToken(token)}`;
  await invalidateCache(key);
}

export async function invalidatePanelSessionsByTag(
  panel: 'developer' | 'creator' | 'admin' | 'teacher' | 'student' | 'officer' | 'learner' | 'applicant',
  tag: string
): Promise<void> {
  if (!tag) return;
  const state = getState();
  const tagKey = `auth:panel:${panel}:tag:${tag}`;
  const l1Keys = state.l1TagIndex.get(tagKey);
  if (l1Keys) {
    for (const k of l1Keys) {
      state.l1Cache.delete(k);
    }
    state.l1TagIndex.delete(tagKey);
  }
  try {
    const client = await ensureRedisReady();
    if (client && isRedisConnected()) {
      const members = await client.smembers(tagKey);
      if (members && members.length > 0) {
        for (const k of members) {
          state.l1Cache.delete(k);
        }
        await client.del(...members, tagKey);
      } else {
        await client.del(tagKey);
      }
    }
  } catch {}
}

export async function clearPanelSessions(
  panel: 'developer' | 'creator' | 'admin' | 'teacher' | 'student' | 'officer' | 'learner'
): Promise<void> {
  await invalidateCache(`auth:panel:${panel}:*`);
}

export async function fetchCreatorCredential(identifier: string, fetcher: () => Promise<any>): Promise<any> {
  const clean = String(identifier || '').trim().toLowerCase();
  const cacheKey = `auth:creator:ident:${clean}`;
  return fetchWithCache(cacheKey, fetcher, 300);
}

export async function fetchCreatorSessionById(id: number | string, fetcher: () => Promise<any>): Promise<any> {
  const cacheKey = `auth:creator:id:${id}`;
  return fetchWithCache(cacheKey, fetcher, 300);
}

export async function invalidateCreatorCache(id?: number | string, identifier?: string): Promise<void> {
  if (id) await invalidateCache(`auth:creator:id:${id}`);
  if (identifier) await invalidateCache(`auth:creator:ident:${String(identifier).trim().toLowerCase()}`);
  await invalidateCache('auth:creator:*');
}

export async function fetchDeveloperCredential(identifier: string, fetcher: () => Promise<any>): Promise<any> {
  const clean = String(identifier || '').trim().toLowerCase();
  const cacheKey = `auth:developer:ident:${clean}`;
  return fetchWithCache(cacheKey, fetcher, 300);
}

export async function fetchDeveloperSessionById(id: number | string, fetcher: () => Promise<any>): Promise<any> {
  const cacheKey = `auth:developer:id:${id}`;
  return fetchWithCache(cacheKey, fetcher, 300);
}

export async function invalidateDeveloperCache(id?: number | string, identifier?: string): Promise<void> {
  if (id) await invalidateCache(`auth:developer:id:${id}`);
  if (identifier) await invalidateCache(`auth:developer:ident:${String(identifier).trim().toLowerCase()}`);
  await invalidateCache('auth:developer:*');
}

export async function fetchDeveloperPermissions(
  devId: number | string,
  roleId: number | string | null,
  fetcher: () => Promise<any>
): Promise<any> {
  const cacheKey = `auth:dev:perms:${devId}:${roleId || 'norole'}`;
  return fetchWithCache(cacheKey, fetcher, 300);
}

export async function fetchDeveloperLoginSessionActive(
  devId: number | string,
  token: string,
  fetcher: () => Promise<{ active: boolean } | null>
): Promise<{ active: boolean } | null> {
  const tokenHash = hashSessionToken(token);
  const cacheKey = `auth:dev:sess:${devId}:${tokenHash}`;
  return fetchWithCache(cacheKey, fetcher, 180);
}

export async function invalidateDeveloperLoginSessionCache(devId?: number | string, token?: string): Promise<void> {
  if (devId && token) {
    await invalidateCache(`auth:dev:sess:${devId}:${hashSessionToken(token)}`);
  } else if (devId) {
    await invalidateCache(`auth:dev:sess:${devId}:*`);
  } else if (token) {
    await invalidateCache(`auth:dev:sess:*:${hashSessionToken(token)}`);
  } else {
    await invalidateCache('auth:dev:sess:*');
  }
}

export async function fetchActiveModuleSlugs(fetcher: () => Promise<string[]>): Promise<string[]> {
  return fetchWithCache('marketing:modules:active_slugs', fetcher, 300);
}

export async function invalidateDeveloperPermissionsCache(devId?: number | string): Promise<void> {
  if (devId) {
    await Promise.all([
      invalidateCache(`auth:developer:id:${devId}`),
      invalidateCache(`auth:dev:perms:${devId}:*`),
      invalidateCache(`dev:modules:allowed:${devId}:*`),
      invalidateCache(`dev:modules:search:${devId}:*`),
      invalidatePanelSessionsByTag('developer', `dev:${devId}`),
    ]);
  } else {
    await Promise.all([
      invalidateCache('auth:developer:*'),
      invalidateCache('auth:dev:perms:*'),
      invalidateCache('dev:modules:*'),
      invalidateCache('marketing:modules:*'),
      clearPanelSessions('developer'),
    ]);
  }
}

function getDeveloperPermissionHash(user: any): string {
  const perms = Array.isArray(user?.permissions)
    ? [...user.permissions].map((p) => String(p).toLowerCase().trim()).sort()
    : [];
  const raw = `${user?.id || 'anon'}:${user?.roleId || 'norole'}:${perms.join(',')}`;
  return createHash('sha1').update(raw).digest('hex').slice(0, 12);
}

/**
 * Searches the developer's allowed modules using Redis-backed per-user module indexes and query caches,
 * falling back to in-memory filtering if Redis is unavailable.
 */
export async function searchDeveloperModulesInRedis(
  user: any,
  query: string = ''
): Promise<{ modules: AllowedDeveloperModule[]; source: 'redis' | 'memory'; cached: boolean }> {
  const normalizedQuery = String(query || '').toLowerCase().trim().replace(/\s+/g, ' ');
  const userId = user?.id || 'anon';
  const permHash = getDeveloperPermissionHash(user);
  const allowedKey = `dev:modules:allowed:${userId}:${permHash}`;
  const queryKeySuffix = normalizedQuery
    ? createHash('sha1').update(normalizedQuery).digest('hex').slice(0, 16)
    : '_all';
  const searchKey = `dev:modules:search:${userId}:${permHash}:${queryKeySuffix}`;

  const state = getState();
  const l1Search = l1Get(searchKey);
  if (l1Search && !isRedisConnected()) {
    try {
      const parsed = JSON.parse(l1Search) as AllowedDeveloperModule[];
      if (Array.isArray(parsed)) {
        return { modules: parsed, source: 'memory', cached: true };
      }
    } catch {}
  }

  try {
    const client = await ensureRedisReady();
    if (client && isRedisConnected()) {
      const cachedSearch = await client.get(searchKey);
      if (cachedSearch) {
        try {
          const parsed = JSON.parse(cachedSearch) as AllowedDeveloperModule[];
          if (Array.isArray(parsed)) {
            l1Set(searchKey, cachedSearch, 120);
            return { modules: parsed, source: 'redis', cached: true };
          }
        } catch { }
      }

      let allowedModules: AllowedDeveloperModule[] | null = null;
      const cachedAllowed = await client.get(allowedKey);
      if (cachedAllowed) {
        try {
          const parsed = JSON.parse(cachedAllowed) as AllowedDeveloperModule[];
          if (Array.isArray(parsed)) {
            allowedModules = parsed;
          }
        } catch { }
      }

      if (!allowedModules) {
        allowedModules = getAllowedDeveloperLinks(user);
        const payload = JSON.stringify(allowedModules);
        l1Set(allowedKey, payload, 300);
        await client.set(allowedKey, payload, 'EX', 300);
      }

      const filtered = filterDeveloperModules(allowedModules, normalizedQuery);
      const filteredPayload = JSON.stringify(filtered);
      l1Set(searchKey, filteredPayload, 120);
      await client.set(searchKey, filteredPayload, 'EX', 120);
      return { modules: filtered, source: 'redis', cached: false };
    }
  } catch { }

  let allowed: AllowedDeveloperModule[] | null = null;
  const l1Allowed = l1Get(allowedKey);
  if (l1Allowed) {
    try {
      const parsed = JSON.parse(l1Allowed) as AllowedDeveloperModule[];
      if (Array.isArray(parsed)) allowed = parsed;
    } catch {}
  }
  if (!allowed) {
    allowed = getAllowedDeveloperLinks(user);
    l1Set(allowedKey, JSON.stringify(allowed), 300);
  }
  const filteredMem = filterDeveloperModules(allowed, normalizedQuery);
  l1Set(searchKey, JSON.stringify(filteredMem), 120);
  return {
    modules: filteredMem,
    source: state.l1Cache.has(allowedKey) ? 'memory' : 'memory',
    cached: false,
  };
}

export async function fetchModulesList(fetcher: () => Promise<any>): Promise<any> {
  const cacheKey = 'marketing:modules:active';
  return fetchWithCache(cacheKey, fetcher, 300);
}

export async function fetchPlatformControlModules<T = any[]>(fetcher: () => Promise<T>): Promise<T> {
  return fetchWithCache('marketing:modules:control:all', fetcher, 300);
}

export async function invalidateModulesCache(): Promise<void> {
  await Promise.all([
    invalidateCache('marketing:modules:*'),
    invalidateCache('package:modules:*'),
    invalidateCache('subscription:modules:*'),
    invalidateCache('website:modules:*'),
    invalidateCache('admin:modules:*'),
  ]);
}

export async function fetchPackageModulesCache<T = any>(
  packageId: number | string,
  fetcher: () => Promise<T>
): Promise<T> {
  const cleanId = String(packageId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`package:modules:${cleanId}`, fetcher, 300);
}

export async function invalidatePackageModulesCache(packageId?: number | string): Promise<void> {
  if (packageId) {
    const cleanId = String(packageId).trim();
    await Promise.all([
      invalidateCache(`package:modules:${cleanId}`),
      invalidateCache('subscription:modules:*'),
      invalidateCache('website:modules:*'),
      invalidateCache('admin:modules:*'),
    ]);
  } else {
    await Promise.all([
      invalidateCache('package:modules:*'),
      invalidateCache('subscription:modules:*'),
      invalidateCache('website:modules:*'),
      invalidateCache('admin:modules:*'),
    ]);
  }
}

export async function fetchSubscriptionModulesCache<T = any>(
  subscriptionId: number | string,
  fetcher: () => Promise<T>
): Promise<T> {
  const cleanId = String(subscriptionId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`subscription:modules:${cleanId}`, fetcher, 300);
}

export async function invalidateSubscriptionModulesCache(subscriptionId?: number | string): Promise<void> {
  if (subscriptionId) {
    await invalidateCache(`subscription:modules:${String(subscriptionId).trim()}`);
  } else {
    await invalidateCache('subscription:modules:*');
  }
}

export async function fetchWebsiteModulesCache<T = any>(
  websiteId: number | string,
  fetcher: () => Promise<T>
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  const cacheKey = `website:modules:${cleanId}`;
  return fetchWithCache(cacheKey, fetcher, 300);
}

export async function invalidateWebsiteModulesCache(websiteId?: number | string): Promise<void> {
  if (websiteId) {
    const cleanId = String(websiteId).trim();
    await Promise.all([
      invalidateCache(`website:modules:${cleanId}`),
      invalidateCache(`admin:modules:${cleanId}:*`),
    ]);
  } else {
    await Promise.all([
      invalidateCache('website:modules:*'),
      invalidateCache('admin:modules:*'),
    ]);
  }
}

export async function fetchAdminModulesCache<T = any>(
  websiteId: number | string,
  adminId: number | string,
  fetcher: () => Promise<T>
): Promise<T> {
  const wId = String(websiteId || '').trim();
  const sId = String(adminId || '').trim();
  const cacheKey = `admin:modules:${wId}:${sId}`;
  return fetchWithCache(cacheKey, fetcher, 300);
}

export async function invalidateAdminModulesCache(
  websiteId: number | string,
  adminId?: number | string
): Promise<void> {
  const wId = String(websiteId || '').trim();
  if (wId && adminId) {
    await invalidateCache(`admin:modules:${wId}:${String(adminId).trim()}`);
  } else if (wId) {
    await invalidateCache(`admin:modules:${wId}:*`);
  } else {
    await invalidateCache('admin:modules:*');
  }
}

export async function fetchPackagesList(fetcher: () => Promise<any>): Promise<any> {
  const cacheKey = 'marketing:packages:v3:public';
  return fetchWithCache(cacheKey, fetcher, 300);
}

export async function fetchPackageByIdOrSlug(idOrSlug: string | number, fetcher: () => Promise<any>): Promise<any> {
  const clean = String(idOrSlug).trim().toLowerCase();
  const cacheKey = `marketing:packages:v3:single:${clean}`;
  return fetchWithCache(cacheKey, fetcher, 300);
}

export async function invalidatePackagesCache(): Promise<void> {
  await Promise.all([
    invalidateCache('marketing:packages:*'),
    invalidateCache('package:modules:*'),
    invalidateCache('subscription:modules:*'),
    invalidateCache('website:modules:*'),
    invalidateCache('admin:modules:*'),
  ]);
}

export async function fetchCreatorWishlist(creatorId: number | string, fetcher: () => Promise<any>): Promise<any> {
  const cacheKey = `marketing:wishlist:${creatorId}`;
  return fetchWithCache(cacheKey, fetcher, 300);
}

export async function invalidateWishlistCache(creatorId: number | string): Promise<void> {
  await invalidateCache(`marketing:wishlist:${creatorId}`);
  await invalidateCache('marketing:wishlist:*');
}

export async function fetchPublicPromos(fetcher: () => Promise<any>): Promise<any> {
  const cacheKey = 'marketing:promos:public';
  return fetchWithCache(cacheKey, fetcher, 300);
}

export async function fetchPromoByCode(code: string, fetcher: () => Promise<any>): Promise<any> {
  const clean = String(code || '').trim().toUpperCase();
  const cacheKey = `marketing:promos:code:${clean}`;
  return fetchWithCache(cacheKey, fetcher, 300);
}

export async function invalidatePromosCache(): Promise<void> {
  await invalidateCache('marketing:promos:*');
}

export interface CachedWebsiteContext {
  websiteId: number;
  academicConfig: any;
  domain: string | null;
  subdomain: string | null;
  customDomain: string | null;
  slug: string | null;
  updatedAt: string;
}

function normalizeHostAlias(value?: string | number | null): string | null {
  if (value === undefined || value === null) return null;
  const clean = String(value).trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
  return clean || null;
}

function buildWebsiteHostAliases(input: {
  domain?: string | null;
  subdomain?: string | null;
  customDomain?: string | null;
  slug?: string | null;
  extraAliases?: Array<string | null | undefined>;
}): string[] {
  const aliases = new Set<string>();
  const rawList = [
    input.domain,
    input.subdomain,
    input.customDomain,
    input.slug,
    ...(input.extraAliases || []),
  ];
  for (const item of rawList) {
    const norm = normalizeHostAlias(item);
    if (!norm) continue;
    aliases.add(norm);
    const noWww = norm.replace(/^www\./, '');
    if (noWww) aliases.add(noWww);
    if (norm.includes('.')) {
      const firstLabel = norm.split('.')[0];
      if (firstLabel && firstLabel !== 'www') {
        aliases.add(firstLabel);
      }
    }
  }
  return Array.from(aliases);
}

export async function setWebsiteContextCache(input: {
  websiteId: number | string;
  academicConfig: any;
  domain?: string | null;
  subdomain?: string | null;
  customDomain?: string | null;
  slug?: string | null;
  extraAliases?: Array<string | null | undefined>;
  ttlSeconds?: number;
}): Promise<CachedWebsiteContext | null> {
  const numericId = Number(input.websiteId);
  if (!Number.isFinite(numericId) || numericId <= 0) return null;

  const ttl = Math.max(30, Number(input.ttlSeconds) || 600);
  const contextPayload: CachedWebsiteContext = {
    websiteId: numericId,
    academicConfig: input.academicConfig || null,
    domain: normalizeHostAlias(input.domain),
    subdomain: normalizeHostAlias(input.subdomain),
    customDomain: normalizeHostAlias(input.customDomain),
    slug: normalizeHostAlias(input.slug),
    updatedAt: new Date().toISOString(),
  };

  const serializedContext = JSON.stringify(contextPayload);
  const serializedConfig = JSON.stringify(contextPayload.academicConfig);
  const idKey = `website:context:id:${numericId}`;
  const cfgKey = `website:academic-config:${numericId}`;
  const aliasSetKey = `website:context:aliases:${numericId}`;
  const aliases = buildWebsiteHostAliases(input);

  l1Set(idKey, serializedContext, ttl);
  if (contextPayload.academicConfig) {
    l1Set(cfgKey, serializedConfig, ttl);
  }
  for (const alias of aliases) {
    l1Set(`website:context:domain:${alias}`, serializedContext, ttl);
  }

  try {
    const client = await ensureRedisReady();
    if (client && isRedisConnected()) {
      const pipeline = client.pipeline();
      pipeline.set(idKey, serializedContext, 'EX', ttl);
      if (contextPayload.academicConfig) {
        pipeline.set(cfgKey, serializedConfig, 'EX', ttl);
      }
      for (const alias of aliases) {
        pipeline.set(`website:context:domain:${alias}`, serializedContext, 'EX', ttl);
      }
      if (aliases.length > 0) {
        pipeline.sadd(aliasSetKey, ...aliases);
        pipeline.expire(aliasSetKey, ttl);
      }
      await pipeline.exec();
    }
  } catch {}

  return contextPayload;
}

export async function getWebsiteContextFromCache(
  identifierOrId: string | number
): Promise<CachedWebsiteContext | null> {
  const raw = String(identifierOrId || '').trim().toLowerCase();
  if (!raw) return null;
  const clean = normalizeHostAlias(raw) || raw;
  const isNumeric = /^[0-9]+$/.test(clean);
  const candidateKeys = isNumeric
    ? [`website:context:id:${clean}`]
    : Array.from(new Set([
        `website:context:domain:${clean}`,
        `website:context:domain:${clean.replace(/^www\./, '')}`,
      ]));

  try {
    const client = await ensureRedisReady();
    if (client && isRedisConnected()) {
      for (const key of candidateKeys) {
        const cached = await client.get(key);
        if (cached) {
          try {
            const parsed = JSON.parse(cached) as CachedWebsiteContext;
            if (parsed?.websiteId) {
              l1Set(key, cached, 300);
              return parsed;
            }
          } catch {}
        }
      }
    }
  } catch {}

  for (const key of candidateKeys) {
    const mem = l1Get(key);
    if (mem) {
      try {
        const parsed = JSON.parse(mem) as CachedWebsiteContext;
        if (parsed?.websiteId) return parsed;
      } catch {}
    }
  }
  return null;
}

export async function fetchWebsiteAcademicConfigCache<T = any>(
  websiteId: number | string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 600
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:academic-config:${cleanId}`, fetcher, ttlSeconds);
}

export async function setWebsiteAcademicConfigCache(
  websiteId: number | string,
  academicConfig: any,
  ttlSeconds: number = 600
): Promise<void> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return;

  const ttl = Math.max(30, Number(ttlSeconds) || 600);
  const cfgKey = `website:academic-config:${cleanId}`;
  const idKey = `website:context:id:${cleanId}`;
  const aliasSetKey = `website:context:aliases:${cleanId}`;
  const serializedCfg = JSON.stringify(academicConfig);

  l1Set(cfgKey, serializedCfg, ttl);
  await invalidateStudentFilterMetadataCache(cleanId).catch(() => {});

  try {
    const existing = await getWebsiteContextFromCache(cleanId);
    if (existing) {
      const updatedContext: CachedWebsiteContext = {
        ...existing,
        academicConfig,
        updatedAt: new Date().toISOString(),
      };
      const serializedContext = JSON.stringify(updatedContext);
      l1Set(idKey, serializedContext, ttl);

      const client = await ensureRedisReady();
      if (client && isRedisConnected()) {
        const aliases = await client.smembers(aliasSetKey).catch(() => []);
        const pipeline = client.pipeline();
        pipeline.set(cfgKey, serializedCfg, 'EX', ttl);
        pipeline.set(idKey, serializedContext, 'EX', ttl);
        if (Array.isArray(aliases)) {
          for (const alias of aliases) {
            if (alias) {
              l1Set(`website:context:domain:${alias}`, serializedContext, ttl);
              pipeline.set(`website:context:domain:${alias}`, serializedContext, 'EX', ttl);
            }
          }
          if (aliases.length > 0) {
            pipeline.expire(aliasSetKey, ttl);
          }
        }
        await pipeline.exec();
        return;
      }
    }

    const client = await ensureRedisReady();
    if (client && isRedisConnected()) {
      await client.set(cfgKey, serializedCfg, 'EX', ttl);
    }
  } catch {}
}

export async function invalidateWebsiteAcademicConfigCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await Promise.all([
      invalidateCache('website:academic-config:*'),
      invalidateCache('website:context:*'),
      invalidateCache('website:student-filters:*'),
      invalidateCache('website:*:departments:*'),
      invalidateCache('website:*:classes:*'),
    ]);
    return;
  }

  await invalidateStudentFilterMetadataCache(websiteId).catch(() => {});
  const cleanId = String(websiteId).trim().toLowerCase();
  const cfgKey = `website:academic-config:${cleanId}`;
  const idKey = `website:context:id:${cleanId}`;
  const aliasSetKey = `website:context:aliases:${cleanId}`;

  l1Delete(cfgKey);
  l1Delete(idKey);
  l1Delete(`website:context:domain:${cleanId}`);

  await Promise.all([
    invalidateCache(`website:${cleanId}:departments:*`),
    invalidateCache(`website:${cleanId}:classes:*`),
  ]);
  safeRevalidateWebsiteTags(cleanId);

  try {
    const client = await ensureRedisReady();
    if (client && isRedisConnected()) {
      const aliases = await client.smembers(aliasSetKey).catch(() => []);
      const keysToDelete = new Set<string>([cfgKey, idKey, aliasSetKey, `website:context:domain:${cleanId}`]);
      if (Array.isArray(aliases)) {
        for (const alias of aliases) {
          if (alias) {
            const domainKey = `website:context:domain:${alias}`;
            l1Delete(domainKey);
            keysToDelete.add(domainKey);
          }
        }
      }
      if (keysToDelete.size > 0) {
        await client.del(...Array.from(keysToDelete));
      }
    }
  } catch {}
}

function normalizeCacheSubKey(raw?: string): string {
  const val = String(raw || 'default').trim();
  if (!val) return 'default';
  return createHash('sha1').update(val).digest('hex').slice(0, 16);
}

export async function fetchTeacherDesignationsCache<T = any>(
  websiteId: number | string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 300
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:teacher-designations:${cleanId}`, fetcher, ttlSeconds);
}

export async function invalidateTeacherDesignationsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:teacher-designations:*');
    return;
  }
  await invalidateCache(`website:teacher-designations:${String(websiteId).trim()}`);
}

export async function fetchTeacherSettingsCache<T = any>(
  websiteId: number | string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 300
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:teacher-settings:${cleanId}`, fetcher, ttlSeconds);
}

export async function invalidateTeacherSettingsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:teacher-settings:*');
    return;
  }
  await invalidateCache(`website:teacher-settings:${String(websiteId).trim()}`);
}

export async function fetchTeachersListCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 180
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:teachers:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateTeachersCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:teachers:*');
    return;
  }
  const cleanId = String(websiteId).trim();
  await invalidateCache(`website:teachers:${cleanId}:*`);
  safeRevalidateWebsiteTags(cleanId);
}

export async function fetchTeacherAssignCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 180
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:teacher-assign:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateTeacherAssignCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:teacher-assign:*');
    return;
  }
  await invalidateCache(`website:teacher-assign:${String(websiteId).trim()}:*`);
}

export async function fetchAcademicHeadsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 180
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:academic-heads:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateAcademicHeadsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await Promise.all([
      invalidateCache('website:academic-heads:*'),
      invalidateCache('website:student-filters:*'),
    ]);
    return;
  }
  const cleanId = String(websiteId).trim();
  await Promise.all([
    invalidateCache(`website:academic-heads:${cleanId}:*`),
    invalidateCache(`website:student-filters:${cleanId}:*`),
  ]);
}

export async function fetchAcademicSubjectCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 180
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:academic-subject:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateAcademicSubjectCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await Promise.all([
      invalidateCache('website:academic-subject:*'),
      invalidateCache('website:teacher-assign:*'),
      invalidateCache('website:exams:*'),
    ]);
    return;
  }
  const cleanId = String(websiteId).trim();
  await Promise.all([
    invalidateCache(`website:academic-subject:${cleanId}:*`),
    invalidateCache(`website:teacher-assign:${cleanId}:*`),
    invalidateCache(`website:exams:${cleanId}:*`),
  ]);
}

export async function fetchExamsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 180
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:exams:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateExamsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:exams:*');
    return;
  }
  await invalidateCache(`website:exams:${String(websiteId).trim()}:*`);
}

export async function fetchTeacherPayrollsCache<T = any>(
  _websiteId: number | string,
  _queryKey: string,
  fetcher: () => Promise<T>,
  _ttlSeconds: number = 300
): Promise<T> {
  // Payment/payroll records are excluded from Redis caching.
  return fetcher();
}

export async function invalidateTeacherPayrollsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:teacher-payrolls:*');
    return;
  }
  await invalidateCache(`website:teacher-payrolls:${String(websiteId).trim()}:*`);
}

export async function fetchTeacherQualificationsCache<T = any>(
  websiteId: number | string,
  teacherId: number | string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 180
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  const cleanTeacherId = String(teacherId || '').trim();
  if (!cleanId || !cleanTeacherId) return fetcher();
  return fetchWithCache(`website:teacher-qual:${cleanId}:${cleanTeacherId}`, fetcher, ttlSeconds);
}

export async function invalidateTeacherQualificationsCache(
  websiteId?: number | string,
  teacherId?: number | string
): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:teacher-qual:*');
    return;
  }
  const cleanId = String(websiteId).trim();
  if (teacherId) {
    await invalidateCache(`website:teacher-qual:${cleanId}:${String(teacherId).trim()}`);
    return;
  }
  await invalidateCache(`website:teacher-qual:${cleanId}:*`);
}

export async function fetchStudentsListCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:students:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateStudentsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:students:*');
    return;
  }
  await invalidateCache(`website:students:${String(websiteId).trim()}:*`);
}

export async function fetchStudentVerifyCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:student-verify:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateStudentVerifyCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:student-verify:*');
    return;
  }
  await invalidateCache(`website:student-verify:${String(websiteId).trim()}:*`);
}

export async function fetchStudentExitsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:student-exits:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateStudentExitsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:student-exits:*');
    return;
  }
  await invalidateCache(`website:student-exits:${String(websiteId).trim()}:*`);
}

export async function fetchStudentIdsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:student-ids:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateStudentIdsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:student-ids:*');
    return;
  }
  await invalidateCache(`website:student-ids:${String(websiteId).trim()}:*`);
}

export async function fetchStudentFilterMetadataCache<T = any>(
  websiteId: number | string,
  configSignature: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 180
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:student-filters:${cleanId}:${normalizeCacheSubKey(configSignature)}`, fetcher, ttlSeconds);
}

export async function invalidateStudentFilterMetadataCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:student-filters:*');
    return;
  }
  await invalidateCache(`website:student-filters:${String(websiteId).trim()}:*`);
}

export async function fetchAdmissionsListCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:admissions:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateAdmissionsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await Promise.all([
      invalidateCache('website:admissions:*'),
      invalidateCache('website:admission-applicants:*'),
      invalidateCache('website:admission-results:*'),
    ]);
    return;
  }
  const cleanId = String(websiteId).trim();
  await Promise.all([
    invalidateCache(`website:admissions:${cleanId}:*`),
    invalidateCache(`website:admission-applicants:${cleanId}:*`),
    invalidateCache(`website:admission-results:${cleanId}:*`),
  ]);
  safeRevalidateWebsiteTags(cleanId);
}

export async function fetchAdmissionApplicantsCache<T = any>(
  _websiteId: number | string,
  _queryKey: string,
  fetcher: () => Promise<T>,
  _ttlSeconds: number = 90
): Promise<T> {
  // Sensitive applicant PII records are excluded from Redis caching.
  return fetcher();
}

export async function invalidateAdmissionApplicantsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:admission-applicants:*');
    return;
  }
  await invalidateCache(`website:admission-applicants:${String(websiteId).trim()}:*`);
}

export async function fetchAdmissionResultsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:admission-results:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateAdmissionResultsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:admission-results:*');
    return;
  }
  await invalidateCache(`website:admission-results:${String(websiteId).trim()}:*`);
}

export async function fetchResidenceHallsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:residence-halls:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function fetchResidenceRoomsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:residence-rooms:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function fetchResidenceSeatsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 90
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:residence-seats:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function fetchResidenceAllocationsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 90
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:residence-allocations:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function fetchResidenceApplicationsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 90
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:residence-applications:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function fetchResidenceReportsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:residence-reports:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function fetchResidenceFeesCache<T = any>(
  _websiteId: number | string,
  _queryKey: string,
  fetcher: () => Promise<T>,
  _ttlSeconds: number = 90
): Promise<T> {
  // Fee/payment records are excluded from Redis caching.
  return fetcher();
}

export async function invalidateResidenceCache(websiteId?: number | string): Promise<void> {
  const prefixes = [
    'website:residence-halls',
    'website:residence-rooms',
    'website:residence-seats',
    'website:residence-allocations',
    'website:residence-applications',
    'website:residence-reports',
    'website:residence-fees',
  ];
  if (!websiteId) {
    await Promise.all(prefixes.map((p) => invalidateCache(`${p}:*`)));
    return;
  }
  const cleanId = String(websiteId).trim();
  await Promise.all(prefixes.map((p) => invalidateCache(`${p}:${cleanId}:*`)));
}

export async function fetchClassroomsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:classrooms:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateClassroomsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:classrooms:*');
    return;
  }
  const cleanId = String(websiteId).trim();
  await invalidateCache(`website:classrooms:${cleanId}:*`);
}

export async function fetchNoticesCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:notices:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateNoticesCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:notices:*');
    return;
  }
  const cleanId = String(websiteId).trim();
  await Promise.all([
    invalidateCache(`website:notices:${cleanId}:*`),
    invalidateCache(`website:${cleanId}:binding:*`),
  ]);
  safeRevalidateWebsiteTags(cleanId);
}

export async function fetchClubsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:clubs:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateClubsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:clubs:*');
    return;
  }
  const cleanId = String(websiteId).trim();
  await invalidateCache(`website:clubs:${cleanId}:*`);
}

export async function fetchLibraryCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 90
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:library:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateLibraryCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:library:*');
    return;
  }
  const cleanId = String(websiteId).trim();
  await invalidateCache(`website:library:${cleanId}:*`);
}

export async function fetchDocumentsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:documents:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateDocumentsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await Promise.all([invalidateCache('website:documents:*'), invalidateCache('website:templates:*')]);
    return;
  }
  const cleanId = String(websiteId).trim();
  await Promise.all([
    invalidateCache(`website:documents:${cleanId}:*`),
    invalidateCache(`website:templates:${cleanId}:*`),
  ]);
}

export async function fetchTemplatesCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 180
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:templates:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateTemplatesCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:templates:*');
    return;
  }
  const cleanId = String(websiteId).trim();
  await invalidateCache(`website:templates:${cleanId}:*`);
}

export async function fetchNewsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:news:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateNewsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:news:*');
    return;
  }
  const cleanId = String(websiteId).trim();
  await Promise.all([
    invalidateCache(`website:news:${cleanId}:*`),
    invalidateCache(`website:${cleanId}:binding:*`),
  ]);
  safeRevalidateWebsiteTags(cleanId);
}

export async function fetchAwardsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:awards:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateAwardsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:awards:*');
    return;
  }
  await invalidateCache(`website:awards:${String(websiteId).trim()}:*`);
}

export async function fetchEventsCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 90
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:events:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateEventsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:events:*');
    return;
  }
  const cleanId = String(websiteId).trim();
  await Promise.all([
    invalidateCache(`website:events:${cleanId}:*`),
    invalidateCache(`website:${cleanId}:binding:*`),
  ]);
  safeRevalidateWebsiteTags(cleanId);
}

export async function fetchAlumniCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:alumni:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateAlumniCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:alumni:*');
    return;
  }
  await invalidateCache(`website:alumni:${String(websiteId).trim()}:*`);
}

export async function fetchInstitutionCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 180
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:institution:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateInstitutionCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await Promise.all([
      invalidateCache('website:institution:*'),
      invalidateCache('website:*:departments:*'),
      invalidateCache('website:*:classes:*'),
    ]);
    return;
  }
  const cleanId = String(websiteId).trim();
  await Promise.all([
    invalidateCache(`website:institution:${cleanId}:*`),
    invalidateCache(`website:${cleanId}:departments:*`),
    invalidateCache(`website:${cleanId}:classes:*`),
  ]);
  safeRevalidateWebsiteTags(cleanId);
}

export async function fetchOfficersCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 90
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:officers:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateOfficersCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await Promise.all([
      invalidateCache('website:officers:*'),
      invalidateCache('website:officer_payrolls:*'),
    ]);
    return;
  }
  const cleanId = String(websiteId).trim();
  await Promise.all([
    invalidateCache(`website:officers:${cleanId}:*`),
    invalidateCache(`website:officer_payrolls:${cleanId}:*`),
  ]);
}

export async function fetchOfficerPayrollsCache<T = any>(
  _websiteId: number | string,
  _queryKey: string,
  fetcher: () => Promise<T>,
  _ttlSeconds: number = 90
): Promise<T> {
  // Payment/payroll records are excluded from Redis caching.
  return fetcher();
}

export async function invalidateOfficerPayrollsCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:officer_payrolls:*');
    return;
  }
  await invalidateCache(`website:officer_payrolls:${String(websiteId).trim()}:*`);
}

export async function fetchCoursesCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 120
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:courses:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateCoursesCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:courses:*');
    return;
  }
  const cleanId = String(websiteId).trim();
  await Promise.all([
    invalidateCache(`website:courses:${cleanId}:*`),
    invalidateCache(`website:${cleanId}:binding:*`),
  ]);
  safeRevalidateWebsiteTags(cleanId);
}

export async function fetchEducationalExpensesCache<T = any>(
  websiteId: number | string,
  queryKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 180
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:educational-expenses:${cleanId}:${normalizeCacheSubKey(queryKey)}`, fetcher, ttlSeconds);
}

export async function invalidateEducationalExpensesCache(websiteId?: number | string): Promise<void> {
  if (!websiteId) {
    await invalidateCache('website:educational-expenses:*');
    return;
  }
  await invalidateCache(`website:educational-expenses:${String(websiteId).trim()}:*`);
}

export function safeRevalidateWebsiteTags(websiteId?: number | string, slug?: string): void {
  if (!websiteId) return;
  const cleanId = String(websiteId).trim();
  if (!cleanId) return;
  try {
    void import('next/cache')
      .then((mod: any) => {
        if (typeof mod?.revalidateTag === 'function') {
          try {
            mod.revalidateTag(`website:${cleanId}`, 'max');
            if (slug) {
              const cleanSlug = String(slug).trim().toLowerCase().replace(/^\/+|\/+$/g, '');
              if (cleanSlug) {
                mod.revalidateTag(`website:${cleanId}:page:${cleanSlug}`, 'max');
              }
            }
          } catch {}
        }
      })
      .catch(() => {});
  } catch {}
}

export async function fetchWebsiteThemeCache<T = any>(
  websiteId: number | string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 180
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:${cleanId}`, fetcher, ttlSeconds);
}

export async function fetchWebsitePageCache<T = any>(
  websiteId: number | string,
  slug: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 180
): Promise<T> {
  const cleanId = String(websiteId || '').trim();
  const cleanSlug = String(slug || 'home').trim().toLowerCase().replace(/^\/+|\/+$/g, '') || 'home';
  if (!cleanId) return fetcher();
  return fetchWithCache(`website:${cleanId}:page:${cleanSlug}`, fetcher, ttlSeconds);
}

export async function invalidateWebsiteThemeAndPagesCache(
  websiteId?: number | string,
  slug?: string
): Promise<void> {
  if (!websiteId) {
    await Promise.all([
      invalidateCache('website:[0-9]*'),
      invalidateCache('website:*:page:*'),
      invalidateCache('website:*:modular-files'),
      invalidateCache('website:*:binding:*'),
    ]);
    return;
  }
  const cleanId = String(websiteId).trim();
  const tasks: Array<Promise<any>> = [
    invalidateCache(`website:${cleanId}`),
    invalidateCache(`website:${cleanId}:modular-files`),
    invalidateCache(`website:${cleanId}:binding:*`),
  ];
  if (slug) {
    const cleanSlug = String(slug).trim().toLowerCase().replace(/^\/+|\/+$/g, '');
    if (cleanSlug) {
      tasks.push(invalidateCache(`website:${cleanId}:page:${cleanSlug}`));
    }
  } else {
    tasks.push(invalidateCache(`website:${cleanId}:page:*`));
  }
  await Promise.all(tasks);
  safeRevalidateWebsiteTags(cleanId, slug);
}

export async function fetchPublicThemesShowcaseCache<T = any>(
  subKey: string,
  fetcher: () => Promise<T>,
  ttlSeconds: number = 300
): Promise<T> {
  const cleanSub = normalizeCacheSubKey(subKey || 'list');
  return fetchWithCache(`public:themes:${cleanSub}`, fetcher, ttlSeconds);
}

export async function invalidatePublicThemesShowcaseCache(): Promise<void> {
  await invalidateCache('public:themes:*');
  try {
    void import('next/cache')
      .then((mod: any) => {
        if (typeof mod?.revalidateTag === 'function') {
          try {
            mod.revalidateTag('public-themes', 'max');
          } catch {}
        }
      })
      .catch(() => {});
  } catch {}
}

export async function invalidatePrefix(prefix: string): Promise<void> {
  const clean = String(prefix || '').trim();
  if (!clean) return;
  const pattern = clean.includes('*') ? clean : clean.endsWith(':') ? `${clean}*` : `${clean}:*`;
  await invalidateCache(pattern);
}

const RATE_LIMIT_MEM = new Map<string, { count: number; resetAt: number }>();

export async function checkRateLimit(
  key: string,
  maxRequests: number = 30,
  windowSeconds: number = 300
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const now = Date.now();
  try {
    const client = await ensureRedisReady();
    if (client && isRedisConnected()) {
      const count = await client.incr(key);
      if (count === 1) {
        await client.expire(key, windowSeconds);
      }
      return {
        allowed: count <= maxRequests,
        remaining: Math.max(0, maxRequests - count),
        resetAt: now + windowSeconds * 1000,
      };
    }
  } catch {}

  const entry = RATE_LIMIT_MEM.get(key);
  if (!entry || now > entry.resetAt) {
    const resetAt = now + windowSeconds * 1000;
    RATE_LIMIT_MEM.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, maxRequests - 1), resetAt };
  }
  entry.count += 1;
  return {
    allowed: entry.count <= maxRequests,
    remaining: Math.max(0, maxRequests - entry.count),
    resetAt: entry.resetAt,
  };
}

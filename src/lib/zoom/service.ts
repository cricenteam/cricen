import { queryDb } from '../database/db';
import { encryptCredentials, decryptCredentials } from '../tenant-gateways/crypto';

export function maskSecretValue(val: string | null | undefined): string {
  if (!val) return '';
  const str = String(val).trim();
  if (str.length <= 8) return '••••••••';
  return `${str.slice(0, 4)}••••••••${str.slice(-4)}`;
}

function decryptField(raw: any): string {
  if (!raw) return '';
  if (typeof raw === 'string') {
    if (raw.startsWith('{') && raw.includes('__encrypted')) {
      try {
        const parsed = JSON.parse(raw);
        const dec = decryptCredentials(parsed);
        return String(dec.value || '');
      } catch {
        return '';
      }
    }
    return raw;
  }
  if (typeof raw === 'object' && raw.__encrypted) {
    const dec = decryptCredentials(raw);
    return String(dec.value || '');
  }
  return String(raw || '');
}

function encryptField(plain: string): string {
  const clean = String(plain || '').trim();
  if (!clean) return '';
  const env = encryptCredentials({ value: clean });
  return JSON.stringify(env);
}

export interface ZoomSettingsRecord {
  id: number;
  website_id: number;
  account_name: string;
  account_email: string | null;
  zoom_account_id: string;
  client_id: string;
  client_secret: string;
  sdk_key: string | null;
  sdk_secret: string | null;
  default_host_email: string | null;
  is_active: boolean;
  is_verified: boolean;
  last_verified_at: string | null;
}

export async function getRawZoomSettings(websiteId: number | string): Promise<ZoomSettingsRecord | null> {
  const credRes = await queryDb(
    `SELECT id, website_id, account_name, NULL::varchar AS account_email, account_id AS zoom_account_id,
            client_id, client_secret_encrypted AS client_secret,
            sdk_key, sdk_secret_encrypted AS sdk_secret, host_email AS default_host_email,
            is_active, is_verified, last_verified_at
     FROM website_zoom_credentials
     WHERE website_id = $1
     LIMIT 1`,
    [websiteId]
  ).catch(() => ({ rows: [] as any[] }));

  if (credRes.rows.length > 0) {
    const r = credRes.rows[0];
    return {
      ...r,
      client_secret: decryptField(r.client_secret),
      sdk_secret: r.sdk_secret ? decryptField(r.sdk_secret) : null,
    } as ZoomSettingsRecord;
  }

  const res = await queryDb(
    `SELECT id, website_id, account_name, account_email, zoom_account_id, client_id, client_secret,
            sdk_key, sdk_secret, default_host_email, is_active, is_verified, last_verified_at
     FROM website_zoom_settings
     WHERE website_id = $1
     LIMIT 1`,
    [websiteId]
  );
  if (res.rows.length === 0) return null;
  const r = res.rows[0];
  return {
    ...r,
    client_secret: decryptField(r.client_secret),
    sdk_secret: r.sdk_secret ? decryptField(r.sdk_secret) : null,
  } as ZoomSettingsRecord;
}

export async function getMaskedZoomSettings(websiteId: number | string): Promise<any> {
  const raw = await getRawZoomSettings(websiteId);
  if (!raw) return null;
  return {
    id: raw.id,
    website_id: raw.website_id,
    account_name: raw.account_name,
    account_email: raw.account_email,
    zoom_account_id: raw.zoom_account_id,
    client_id: raw.client_id,
    has_client_secret: Boolean(raw.client_secret),
    client_secret_masked: maskSecretValue(raw.client_secret),
    sdk_key: raw.sdk_key || '',
    has_sdk_secret: Boolean(raw.sdk_secret),
    sdk_secret_masked: maskSecretValue(raw.sdk_secret),
    default_host_email: raw.default_host_email || '',
    is_active: Boolean(raw.is_active),
    is_verified: Boolean(raw.is_verified),
    last_verified_at: raw.last_verified_at,
  };
}

export async function saveZoomSettings(
  websiteId: number | string,
  input: {
    account_name?: string;
    account_email?: string;
    zoom_account_id: string;
    client_id: string;
    client_secret?: string;
    sdk_key?: string;
    sdk_secret?: string;
    default_host_email?: string;
    is_active?: boolean;
    admin_id?: number | null;
  }
) {
  const existing = await getRawZoomSettings(websiteId);
  const resolvedClientSecret =
    input.client_secret && !input.client_secret.includes('••••')
      ? input.client_secret.trim()
      : existing?.client_secret || '';
  if (!input.zoom_account_id?.trim() || !input.client_id?.trim() || !resolvedClientSecret) {
    throw new Error('Zoom Account ID, Client ID, and Client Secret are required.');
  }

  const resolvedSdkSecret =
    input.sdk_secret !== undefined
      ? input.sdk_secret && !input.sdk_secret.includes('••••')
        ? input.sdk_secret.trim()
        : existing?.sdk_secret || ''
      : existing?.sdk_secret || '';

  const encClientSecret = encryptField(resolvedClientSecret);
  const encSdkSecret = resolvedSdkSecret ? encryptField(resolvedSdkSecret) : null;
  const accountName = (input.account_name || 'Institutional Zoom').trim();
  const zoomAccountId = input.zoom_account_id.trim();
  const clientId = input.client_id.trim();
  const sdkKey = input.sdk_key ? input.sdk_key.trim() : null;
  const hostEmail = (input.default_host_email || input.account_email || '').trim().toLowerCase() || null;
  const isActive = input.is_active !== false;

  await queryDb(
    `INSERT INTO website_zoom_credentials (
       website_id, account_name, account_id, client_id, client_secret_encrypted,
       host_email, sdk_key, sdk_secret_encrypted, is_active, is_verified, created_by_admin_id
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, FALSE, $10)
     ON CONFLICT (website_id) DO UPDATE SET
       account_name = EXCLUDED.account_name,
       account_id = EXCLUDED.account_id,
       client_id = EXCLUDED.client_id,
       client_secret_encrypted = EXCLUDED.client_secret_encrypted,
       host_email = EXCLUDED.host_email,
       sdk_key = EXCLUDED.sdk_key,
       sdk_secret_encrypted = EXCLUDED.sdk_secret_encrypted,
       is_active = EXCLUDED.is_active,
       is_verified = FALSE,
       updated_at = CURRENT_TIMESTAMP`,
    [websiteId, accountName, zoomAccountId, clientId, encClientSecret, hostEmail, sdkKey, encSdkSecret, isActive, input.admin_id || null]
  ).catch(() => {});

  await queryDb(
    `INSERT INTO website_zoom_settings (
       website_id, account_name, account_email, zoom_account_id, client_id, client_secret,
       sdk_key, sdk_secret, default_host_email, is_active, is_verified, created_by_admin_id
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, FALSE, $11)
     ON CONFLICT (website_id) DO UPDATE SET
       account_name = EXCLUDED.account_name,
       account_email = EXCLUDED.account_email,
       zoom_account_id = EXCLUDED.zoom_account_id,
       client_id = EXCLUDED.client_id,
       client_secret = EXCLUDED.client_secret,
       sdk_key = EXCLUDED.sdk_key,
       sdk_secret = EXCLUDED.sdk_secret,
       default_host_email = EXCLUDED.default_host_email,
       is_active = EXCLUDED.is_active,
       is_verified = FALSE,
       updated_at = CURRENT_TIMESTAMP`,
    [
      websiteId,
      accountName,
      input.account_email ? input.account_email.trim().toLowerCase() : hostEmail,
      zoomAccountId,
      clientId,
      encClientSecret,
      sdkKey,
      encSdkSecret,
      hostEmail,
      isActive,
      input.admin_id || null,
    ]
  ).catch(() => {});

  return getMaskedZoomSettings(websiteId);
}

export async function fetchZoomAccessToken(settings: ZoomSettingsRecord): Promise<string> {
  const basic = Buffer.from(`${settings.client_id}:${settings.client_secret}`).toString('base64');
  const url = `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(
    settings.zoom_account_id
  )}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });

  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data?.access_token) {
    throw new Error(data?.reason || data?.error_description || data?.message || `Zoom OAuth failed (${res.status})`);
  }
  return String(data.access_token);
}

export async function verifyZoomConnection(websiteId: number | string) {
  const settings = await getRawZoomSettings(websiteId);
  if (!settings) {
    throw new Error('Zoom credentials are not configured for this institution.');
  }
  const accessToken = await fetchZoomAccessToken(settings);
  const hostUser = settings.default_host_email || settings.account_email || 'me';
  const userRes = await fetch(`https://api.zoom.us/v2/users/${encodeURIComponent(hostUser)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const userData: any = await userRes.json().catch(() => ({}));
  if (!userRes.ok) {
    throw new Error(userData?.message || `Zoom host verification failed (${userRes.status})`);
  }

  await Promise.all([
    queryDb(
      `UPDATE website_zoom_credentials
       SET is_verified = TRUE, last_verified_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $1`,
      [websiteId]
    ).catch(() => {}),
    queryDb(
      `UPDATE website_zoom_settings
       SET is_verified = TRUE, last_verified_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $1`,
      [websiteId]
    ).catch(() => {}),
  ]);

  return {
    verified: true,
    hostEmail: userData.email || hostUser,
    hostName: [userData.first_name, userData.last_name].filter(Boolean).join(' ') || settings.account_name,
  };
}

export async function createZoomMeetingForInstitution(
  websiteId: number | string,
  params: {
    topic: string;
    startTime: string;
    durationMinutes?: number;
    agenda?: string;
    password?: string;
  }
): Promise<{
  zoomMeetingId: string;
  joinUrl: string;
  startUrl: string;
  password: string;
}> {
  const settings = await getRawZoomSettings(websiteId);
  if (!settings || !settings.is_active) {
    const err: any = new Error(
      'Institutional Zoom credentials are not configured. Please ask admin to configure Zoom in Admin Panel → Zoom & Live Classes Config.'
    );
    err.zoomNotConfigured = true;
    throw err;
  }

  const accessToken = await fetchZoomAccessToken(settings);
  const hostUser = settings.default_host_email || settings.account_email || 'me';

  const isoStart = new Date(params.startTime).toISOString();
  const body: any = {
    topic: String(params.topic || 'Live Academic Class').slice(0, 190),
    type: 2, // Scheduled meeting
    start_time: isoStart,
    duration: Math.min(480, Math.max(15, Number(params.durationMinutes || 45))),
    timezone: 'Asia/Dhaka',
    agenda: params.agenda ? String(params.agenda).slice(0, 1500) : undefined,
    settings: {
      host_video: true,
      participant_video: true,
      join_before_host: false,
      mute_upon_entry: true,
      waiting_room: true,
      auto_recording: 'none',
    },
  };
  if (params.password) {
    body.password = String(params.password).slice(0, 10);
  }

  const res = await fetch(`https://api.zoom.us/v2/users/${encodeURIComponent(hostUser)}/meetings`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data?.join_url) {
    throw new Error(data?.message || `Zoom meeting creation failed (${res.status})`);
  }

  return {
    zoomMeetingId: String(data.id),
    joinUrl: String(data.join_url),
    startUrl: String(data.start_url || data.join_url),
    password: String(data.password || params.password || ''),
  };
}

export async function endZoomMeetingForInstitution(
  websiteId: number | string,
  zoomMeetingId: string | null | undefined
): Promise<boolean> {
  if (!zoomMeetingId) return false;
  try {
    const settings = await getRawZoomSettings(websiteId);
    if (!settings || !settings.is_active) return false;
    const accessToken = await fetchZoomAccessToken(settings);
    const res = await fetch(
      `https://api.zoom.us/v2/meetings/${encodeURIComponent(String(zoomMeetingId).trim())}/status`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'end' }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

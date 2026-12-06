import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { BASE_DOMAIN, BASE_HOST, getBaseProtocol, getWebsiteUrl } from 'src/lib/database/secret';

const MAGIC_BYTES = Buffer.from('SIIWEBV1', 'ascii');
const TEMPLATE_PATH = path.join(process.cwd(), 'src', 'lib', 'desktop', 'campus-webview-base.exe');

let cachedBaseExe: Buffer | null = null;

function loadBaseExeBuffer(): Buffer {
    if (cachedBaseExe) return cachedBaseExe;
    if (!fs.existsSync(TEMPLATE_PATH)) {
        throw new Error(`Desktop WebView template binary not found at ${TEMPLATE_PATH}`);
    }
    const buf = fs.readFileSync(TEMPLATE_PATH);
    cachedBaseExe = buf;
    return buf;
}

export interface TenantExeConfig {
    url: string;
    title: string;
    slug: string;
    primaryColor?: string;
}

export function sanitizeHttpUrl(rawUrl?: string | null): string | null {
    if (!rawUrl) return null;
    const trimmed = String(rawUrl).trim();
    if (!trimmed) return null;
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
        return parsed.toString();
    } catch {
        return null;
    }
}

export function resolveTenantExeTargetUrl(website: any, request?: NextRequest | null, overrideUrl?: string | null): string {
    const explicit = sanitizeHttpUrl(overrideUrl);
    if (explicit) return explicit;

    const reqHostRaw =
        request?.headers?.get('x-forwarded-host') ||
        request?.headers?.get('host') ||
        '';
    const reqHost = reqHostRaw.split(',')[0].trim().toLowerCase();
    const reqHostNoPort = reqHost.split(':')[0];

    if (
        reqHost &&
        reqHost !== BASE_DOMAIN &&
        reqHost !== `www.${BASE_DOMAIN}` &&
        reqHostNoPort !== BASE_HOST &&
        reqHostNoPort !== 'localhost' &&
        reqHostNoPort !== '127.0.0.1'
    ) {
        const proto = getBaseProtocol(request);
        return `${proto}://${reqHost}`;
    }

    if ((reqHostNoPort === '127.0.0.1' || /^\d+\.\d+\.\d+\.\d+$/.test(reqHostNoPort)) && website?.slug) {
        const proto = getBaseProtocol(request);
        return `${proto}://${reqHost}/${website.slug}`;
    }

    return getWebsiteUrl(website, request);
}

export function sanitizeExeFileName(slugOrName: string): string {
    const clean = String(slugOrName || 'campus')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48);
    return `${clean || 'campus'}-Desktop-App.exe`;
}

export function buildTenantWebViewExeBuffer(config: TenantExeConfig): Buffer {
    const baseExe = loadBaseExeBuffer();
    const safeUrl = sanitizeHttpUrl(config.url);
    if (!safeUrl) {
        throw new Error('Cannot build WebView executable without a valid http/https target URL.');
    }

    const payloadJson = JSON.stringify({
        url: safeUrl,
        title: String(config.title || 'Campus WebView').trim().slice(0, 120),
        slug: String(config.slug || 'campus').trim().slice(0, 64),
        primaryColor: String(config.primaryColor || '#1e3a8a').trim().slice(0, 32),
    });

    const payloadBuf = Buffer.from(payloadJson, 'utf8');
    const lenBuf = Buffer.alloc(8);
    lenBuf.writeBigInt64LE(BigInt(payloadBuf.length), 0);

    return Buffer.concat([baseExe, payloadBuf, lenBuf, MAGIC_BYTES]);
}

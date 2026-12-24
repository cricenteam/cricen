'use client';

import React, { useContext, useEffect, useMemo, useState } from 'react';
import {
  FiAlertCircle,
  FiCheckCircle,
  FiDatabase,
  FiDownload,
  FiLock,
  FiRefreshCw,
  FiSearch,
  FiShield,
} from 'react-icons/fi';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';

interface TableSummary {
  tableName: string;
  orderIndex: number;
  rowCount: number;
  columnsCount: number;
  primaryKeyColumns: string[];
  parentTables: string[];
  encryptedColumns: string[];
  hasSerialId: boolean;
}

interface EncryptedColumnEntry {
  tableName: string;
  columnName: string;
  encryption: string;
}

interface BackupManifest {
  generatedAt: string;
  databaseEngine: string;
  totalTables: number;
  totalRows: number;
  cyclicEdgesBroken: Array<{ childTable: string; childColumn: string; parentTable: string }>;
  encryptedColumnsPreserved: EncryptedColumnEntry[];
  tables: TableSummary[];
}

export default function DeveloperDatabaseBackupPage() {
  const { t } = useTranslation('common');
  const { user, loading: authLoading } = useContext<any>(Context) || {};

  const isOwner = Boolean(
    user &&
      (Number(user.id) === 1 || String(user.email || '').toLowerCase() === 'tanvir004006@gmail.com')
  );
  const perms: string[] = Array.isArray(user?.permissions) ? user.permissions : [];
  const hasAccess = isOwner || perms.includes('database-backup') || perms.includes('db-backup') || perms.includes('*');

  const [manifest, setManifest] = useState<BackupManifest | null>(null);
  const [canExport, setCanExport] = useState(false);
  const [loading, setLoading] = useState(true);
  const [exactLoading, setExactLoading] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState<'sql' | 'json' | null>(null);
  const [includeEmptyTables, setIncludeEmptyTables] = useState(true);
  const [includeSessionTables, setIncludeSessionTables] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadManifest = async (exact = false) => {
    try {
      if (exact) setExactLoading(true);
      else setLoading(true);
      setErrorMsg('');

      const res = await fetch(`/api/developer/database-backup${exact ? '?exact=true' : ''}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setErrorMsg(json?.error || t('You do not have permission to access database backups.'));
        return;
      }
      setManifest(json.manifest);
      setCanExport(Boolean(json.permissions?.canExport));
    } catch (err: any) {
      setErrorMsg(err?.message || t('Failed to load database backup manifest.'));
    } finally {
      setLoading(false);
      setExactLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && hasAccess) {
      loadManifest(false);
    } else if (!authLoading && !hasAccess) {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, hasAccess]);

  const handleDownloadBackup = async (format: 'sql' | 'json') => {
    if (!canExport) {
      setErrorMsg(t('Permission denied: export privilege required on database-backup module.'));
      return;
    }
    setDownloadingFormat(format);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/developer/database-backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          includeEmptyTables,
          includeSessionTables,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || t('Failed to download backup file.'));
      }

      const disposition = res.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/i);
      const fallbackName = `cricen-db-backup-${new Date().toISOString().slice(0, 10)}.${format}`;
      const filename = match?.[1] || fallbackName;

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);

      setSuccessMsg(`${t('Backup downloaded cleanly:')} ${filename}`);
    } catch (err: any) {
      setErrorMsg(err?.message || t('Backup export failed.'));
    } finally {
      setDownloadingFormat(null);
    }
  };

  const filteredTables = useMemo(() => {
    const tables = manifest?.tables || [];
    const q = searchTerm.trim().toLowerCase();
    if (!q) return tables;
    return tables.filter(
      (tbl) =>
        tbl.tableName.toLowerCase().includes(q) ||
        tbl.parentTables.some((p) => p.toLowerCase().includes(q))
    );
  }, [manifest?.tables, searchTerm]);

  if (authLoading || loading) {
    return <LoadingScreen label={t('Loading Database Backup Console...')} />;
  }

  if (!hasAccess) {
    return (
      <div className="max-w-3xl mx-auto py-16 px-4">
        <div className="rounded-xl border border-danger-border bg-surface p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-danger-soft text-danger mx-auto flex items-center justify-center">
            <FiLock className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-semibold text-fg">{t('403 — Access Restricted')}</h1>
          <p className="text-xs text-fg-muted max-w-md mx-auto">
            {t('Database backup generation and downloads are strictly restricted to authorized developers with the database-backup permission.')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[11px] font-medium text-primary">
            <FiDatabase className="w-3.5 h-3.5" />
            <span>{t('PostgreSQL Full Backup & Seed Archive')}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">
            {t('Database Backup & Seed Download')}
          </h1>
          <p className="text-xs text-fg-muted">
            {t('Exports every PostgreSQL table in foreign-key dependency order for clean re-seeding without decrypting AES-256-GCM credentials or caching dumps in Redis.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadManifest(true)}
            disabled={exactLoading}
            className="magic-btn-secondary px-3 py-2 text-xs cursor-pointer disabled:opacity-50"
          >
            <FiRefreshCw className={`w-3.5 h-3.5 ${exactLoading ? 'animate-spin' : ''}`} />
            <span>{exactLoading ? t('Counting Rows...') : t('Verify Exact Counts')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadBackup('json')}
            disabled={!canExport || downloadingFormat !== null}
            className="magic-btn-secondary px-3.5 py-2 text-xs cursor-pointer disabled:opacity-50"
          >
            <FiDownload className="w-3.5 h-3.5" />
            <span>{downloadingFormat === 'json' ? t('Streaming JSON...') : t('Download Seed (.json)')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadBackup('sql')}
            disabled={!canExport || downloadingFormat !== null}
            className="magic-btn-primary px-4 py-2 text-xs cursor-pointer disabled:opacity-50"
          >
            <FiDownload className="w-3.5 h-3.5" />
            <span>{downloadingFormat === 'sql' ? t('Streaming SQL...') : t('Download SQL (.sql)')}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-danger-border bg-danger-soft px-4 py-3 text-xs text-danger flex items-center gap-2">
          <FiAlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="rounded-lg border border-primary-border bg-primary-soft px-4 py-3 text-xs text-primary flex items-center gap-2">
          <FiCheckCircle className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
          <p className="text-[11px] font-medium text-fg-muted">{t('FK-Ordered Tables')}</p>
          <p className="text-2xl font-semibold text-fg tabular-nums">{manifest?.totalTables || 0}</p>
          <p className="text-[11px] text-fg-subtle">{t('Sorted parent-before-child')}</p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
          <p className="text-[11px] font-medium text-fg-muted">{t('Estimated / Verified Rows')}</p>
          <p className="text-2xl font-semibold text-fg tabular-nums">
            {(manifest?.totalRows || 0).toLocaleString()}
          </p>
          <p className="text-[11px] text-fg-subtle">{t('Snapshot consistent (REPEATABLE READ)')}</p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
          <p className="text-[11px] font-medium text-fg-muted">{t('Encrypted Columns Protected')}</p>
          <p className="text-2xl font-semibold text-fg tabular-nums">
            {manifest?.encryptedColumnsPreserved?.length || 0}
          </p>
          <p className="text-[11px] text-fg-subtle">{t('AES-256-GCM kept as ciphertext')}</p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4 space-y-1">
          <p className="text-[11px] font-medium text-fg-muted">{t('Cache & Storage Policy')}</p>
          <p className="text-sm font-semibold text-fg pt-1">{t('Direct Memory Stream')}</p>
          <p className="text-[11px] text-fg-subtle">{t('Zero Redis cache • Zero temp files')}</p>
        </div>
      </div>

      {/* Export Options & Security Notice */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-border bg-surface p-5 space-y-3">
          <h2 className="text-sm font-semibold text-fg flex items-center gap-2">
            <FiShield className="w-4 h-4 text-primary" />
            <span>{t('Export Options & Re-Seed Compatibility')}</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-border bg-bg-subtle cursor-pointer">
              <input
                type="checkbox"
                checked={includeEmptyTables}
                onChange={(e) => setIncludeEmptyTables(e.target.checked)}
                className="mt-0.5 rounded border-border"
              />
              <div>
                <div className="font-medium text-fg">{t('Include Empty Tables in Manifest')}</div>
                <div className="text-[11px] text-fg-muted">
                  {t('Keeps 0-row schema references inside JSON and SQL comments.')}
                </div>
              </div>
            </label>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-border bg-bg-subtle cursor-pointer">
              <input
                type="checkbox"
                checked={includeSessionTables}
                onChange={(e) => setIncludeSessionTables(e.target.checked)}
                className="mt-0.5 rounded border-border"
              />
              <div>
                <div className="font-medium text-fg">{t('Include Login Activity & Session Logs')}</div>
                <div className="text-[11px] text-fg-muted">
                  {t('Uncheck to omit volatile session token and login activity logs.')}
                </div>
              </div>
            </label>
          </div>
          <p className="text-[11px] text-fg-muted">
            {t('Restore workflow: apply')} <code className="px-1 py-0.5 rounded bg-surface-muted text-fg">psql/schema.psql</code> {t('and')}{' '}
            <code className="px-1 py-0.5 rounded bg-surface-muted text-fg">psql/website_tables.psql</code>, {t('then run the downloaded')}{' '}
            <code className="px-1 py-0.5 rounded bg-surface-muted text-fg">.sql</code> {t('or execute')}{' '}
            <code className="px-1 py-0.5 rounded bg-surface-muted text-fg">node --experimental-strip-types seed/restore.ts &lt;backup.json|sql&gt;</code>.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5 space-y-2">
          <h2 className="text-sm font-semibold text-fg">{t('Preserved Ciphertext Columns')}</h2>
          <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
            {(manifest?.encryptedColumnsPreserved || []).map((entry) => (
              <div
                key={`${entry.tableName}.${entry.columnName}`}
                className="text-[11px] px-2.5 py-1.5 rounded-md border border-border bg-bg-subtle flex items-center justify-between gap-2"
              >
                <span className="font-mono text-fg truncate">
                  {entry.tableName}.{entry.columnName}
                </span>
                <span className="text-[10px] font-medium text-primary shrink-0">AES-256-GCM</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Table Inspection Table */}
      <div className="rounded-xl border border-border bg-surface overflow-hidden">
        <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-fg">
            {t('Dependency-Ordered Tables')} ({filteredTables.length})
          </h2>
          <div className="relative w-full sm:w-72">
            <FiSearch className="w-3.5 h-3.5 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('Filter table or dependency...')}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-border bg-bg text-fg focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-bg-subtle border-b border-border text-[11px] text-fg-muted uppercase">
              <tr>
                <th className="px-4 py-2.5 font-medium w-16">#</th>
                <th className="px-4 py-2.5 font-medium">{t('Table Name')}</th>
                <th className="px-4 py-2.5 font-medium">{t('Rows')}</th>
                <th className="px-4 py-2.5 font-medium">{t('Cols')}</th>
                <th className="px-4 py-2.5 font-medium">{t('FK Dependencies (Parents)')}</th>
                <th className="px-4 py-2.5 font-medium">{t('Security / Sequences')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredTables.map((tbl) => (
                <tr key={tbl.tableName} className="hover:bg-surface-hover transition-colors">
                  <td className="px-4 py-2.5 font-mono text-[11px] text-fg-muted tabular-nums">
                    {tbl.orderIndex}
                  </td>
                  <td className="px-4 py-2.5 font-mono font-medium text-fg">{tbl.tableName}</td>
                  <td className="px-4 py-2.5 tabular-nums text-fg">{tbl.rowCount.toLocaleString()}</td>
                  <td className="px-4 py-2.5 tabular-nums text-fg-muted">{tbl.columnsCount}</td>
                  <td className="px-4 py-2.5 text-[11px] text-fg-muted max-w-md">
                    {tbl.parentTables.length > 0 ? tbl.parentTables.join(', ') : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-[11px]">
                    <div className="flex flex-wrap gap-1">
                      {tbl.hasSerialId && (
                        <span className="px-1.5 py-0.5 rounded bg-surface-muted border border-border text-fg-muted">
                          setval
                        </span>
                      )}
                      {tbl.encryptedColumns.map((col) => (
                        <span
                          key={col}
                          className="px-1.5 py-0.5 rounded bg-primary-soft border border-primary-border text-primary"
                        >
                          {col} (cipher)
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

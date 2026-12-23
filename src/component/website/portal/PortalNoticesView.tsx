'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import {
  FiFileText,
  FiSearch,
  FiCalendar,
  FiPaperclip,
  FiExternalLink,
  FiDownload,
  FiRefreshCw,
} from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

interface PortalNoticesViewProps {
  endpoint: 'student/notices' | 'teacher/notices' | 'officer/notices';
  title?: string;
  subtitle?: string;
}

export default function PortalNoticesView({
  endpoint,
  title = 'Institutional Notices & Circulars',
  subtitle = 'Official notices, announcements, and downloadable circulars scoped to your role.',
}: PortalNoticesViewProps) {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [notices, setNotices] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [selectedNotice, setSelectedNotice] = useState<any>(null);
  const [pdfViewerId, setPdfViewerId] = useState<number | null>(null);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadNotices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = debouncedSearch.trim() ? `?search=${encodeURIComponent(debouncedSearch.trim())}` : '';
      const res = await fetch(getApiEndpoint(`${endpoint}${qs}`));
      const data = await res.json();
      if (data.success) {
        setNotices(data.notices || []);
      } else {
        setError(data.error || 'Failed to load notices.');
      }
    } catch (err: any) {
      setError(err.message || 'Network error loading notices.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, endpoint, debouncedSearch]);

  useEffect(() => {
    loadNotices();
  }, [loadNotices]);

  return (
    <div className="space-y-5 pb-16">
      <div className="bg-surface border border-border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary dark:text-primary-light text-[11px] font-bold mb-1.5">
            <FiFileText className="text-xs" /> {t("Notice Board")}</span>
          <h1 className="text-lg font-bold text-fg tracking-tight">{title}</h1>
          <p className="text-xs text-fg-subtle mt-0.5">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle text-xs pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Search notices...")}
              className="pl-9 pr-3 py-1.5 bg-surface border border-border rounded-xl text-xs text-fg focus:outline-hidden focus:border-primary"
            />
          </div>
          <button
            type="button"
            onClick={loadNotices}
            className="p-2 rounded-xl border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer"
            title={t("Refresh")}
          >
            <FiRefreshCw className="text-xs" />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-secondary/10 border border-secondary/30 rounded-xl text-xs text-secondary-dark dark:text-secondary-light">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-surface border border-border rounded-2xl p-12 flex items-center justify-center">
          <div className="loader loader-md" />
        </div>
      ) : notices.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl p-12 text-center space-y-2">
          <FiFileText className="mx-auto text-3xl text-fg-muted" />
          <h3 className="text-sm font-bold text-fg">{t("No Active Notices")}</h3>
          <p className="text-xs text-fg-subtle">
            {t("There are no notices or circulars matching your search right now.")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notices.map((n: any) => {
            const pdfUrl = n.pdf_url || '';
            const driveUrl = n.drive_url || '';
            const noticeKey = n.slug || n.id;
            const inlinePdfUrl = pdfUrl ? getApiEndpoint(`home/notices/${encodeURIComponent(noticeKey)}/download?inline=1`) : '';
            const downloadPdfUrl = pdfUrl ? getApiEndpoint(`home/notices/${encodeURIComponent(noticeKey)}/download`) : '';
            const isOpen = selectedNotice?.id === n.id;
            const isPdfOpen = pdfViewerId === n.id;
            return (
              <div
                key={n.id}
                className={`bg-surface border rounded-2xl p-4 sm:p-5 transition-colors ${
                  n.is_pinned ? 'border-primary/40 bg-primary/5' : 'border-border'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {n.is_pinned && (
                        <span className="px-2 py-0.5 rounded bg-primary text-light text-[10px] font-bold uppercase">
                          {t("Pinned")}</span>
                      )}
                      <span className="px-2 py-0.5 rounded bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20 text-[10px] font-semibold">
                        {n.target_audience || 'All'}
                      </span>
                      {n.department_name && (
                        <span className="px-2 py-0.5 rounded bg-surface-muted bg-surface-hover text-fg-muted text-[10px] font-semibold">
                          {n.department_name}
                        </span>
                      )}
                      {n.class_name && (
                        <span className="px-2 py-0.5 rounded bg-surface-muted bg-surface-hover text-fg-muted text-[10px] font-semibold">
                          {n.class_name}
                        </span>
                      )}
                      {n.published_date && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-fg-subtle">
                          <FiCalendar className="text-xs" />
                          {new Date(n.published_date).toLocaleDateString()}
                        </span>
                      )}
                      {n.expiry_date && (
                        <span className="text-[11px] text-fg-subtle">
                          {"• "}{t("Valid until")}{' '}{new Date(n.expiry_date).toLocaleDateString()}
                        </span>
                      )}
                    </div>

                    <h3
                      onClick={() => setSelectedNotice(isOpen ? null : n)}
                      className="text-sm sm:text-base font-bold text-fg cursor-pointer hover:text-primary transition-colors"
                    >
                      {n.title}
                    </h3>

                    {n.description && (
                      <div
                        className={`text-xs sm:text-sm text-fg-muted prose prose-slate dark:prose-invert max-w-none ${
                          isOpen ? '':'line-clamp-2'
                        }`}
                        dangerouslySetInnerHTML={{ __html: n.description }}
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {n.description && (
                      <button
                        type="button"
                        onClick={() => setSelectedNotice(isOpen ? null : n)}
                        className="px-3 py-1.5 rounded-xl border border-border text-xs font-semibold text-fg-muted text-fg hover:border-primary hover:text-primary cursor-pointer"
                      >
                        {isOpen ? 'Collapse' : 'Read More'}
                      </button>
                    )}
                    {pdfUrl && (
                      <>
                        <button
                          type="button"
                          onClick={() => setPdfViewerId(isPdfOpen ? null : n.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-primary/30 text-primary text-xs font-semibold hover:bg-primary/10 cursor-pointer"
                        >
                          <FiPaperclip className="text-xs" /> {isPdfOpen ? t('Hide PDF') : t('View PDF')}
                        </button>
                        <a
                          href={downloadPdfUrl}
                          download={n.file_name || `${noticeKey}.pdf`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-light text-xs font-semibold"
                        >
                          <FiDownload className="text-xs" /> {t("Download PDF")}
                        </a>
                      </>
                    )}
                    {driveUrl && (
                      <a
                        href={driveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-secondary/10 hover:bg-secondary/20 text-secondary-dark dark:text-secondary-light border border-secondary/25 text-xs font-semibold"
                      >
                        <FiExternalLink className="text-xs" /> {t("Link")}</a>
                    )}
                  </div>
                </div>
                {isPdfOpen && inlinePdfUrl && (
                  <div className="mt-4 pt-3 border-t border-border">
                    <iframe
                      src={inlinePdfUrl}
                      title={n.title}
                      className="w-full h-[500px] rounded-xl border border-border bg-white"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

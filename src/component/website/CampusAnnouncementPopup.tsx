'use client';

import React, { useContext, useEffect, useState } from 'react';
import { FiChevronLeft, FiChevronRight, FiX } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';

export default function CampusAnnouncementPopup() {
  const { website, getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (!website?.domain) return;
    const storageKey = `cricen_announcement_dismissed_${website.id || website.domain}`;
    try {
      if (sessionStorage.getItem(storageKey) === '1') {
        setDismissed(true);
        return;
      }
    } catch {
      // Ignore storage failures
    }

    let cancelled = false;
    fetch(getApiEndpoint('home/announcements?limit=5'))
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const rows = Array.isArray(data?.data) ? data.data : [];
        if (rows.length > 0) {
          setAnnouncements(rows);
          setCurrentIndex(0);
          setDismissed(false);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [website?.domain, website?.id, getApiEndpoint]);

  const handleClose = () => {
    setDismissed(true);
    try {
      if (website?.domain) {
        sessionStorage.setItem(`cricen_announcement_dismissed_${website.id || website.domain}`, '1');
      }
    } catch {
      // Ignore
    }
  };

  if (dismissed || announcements.length === 0) return null;

  const active = announcements[currentIndex] || announcements[0];
  if (!active) return null;

  const styleCfg = (active.style_config && typeof active.style_config === 'object' ? active.style_config : {}) as Record<string, any>;
  const showTitle = active.show_title !== false;
  const showDescription = active.show_description !== false;
  const hasImage = Boolean(active.image);
  const isImageOnly = hasImage && !showTitle && !showDescription;
  const safeImage = hasImage ? sanitizeSafeUrl(String(active.image), '') : '';
  const safeButtonUrl = styleCfg.buttonUrl ? sanitizeSafeUrl(String(styleCfg.buttonUrl), '') : '';

  const cardBg = styleCfg.backgroundColor || 'var(--surface, #ffffff)';
  const cardText = styleCfg.textColor || 'var(--fg, #0f172a)';
  const accentColor = styleCfg.accentColor || 'var(--primary, #2457E8)';
  const borderRadius = styleCfg.borderRadius || '14px';
  const maxWidth = styleCfg.maxWidth || '520px';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={active.title || 'Announcement'}
    >
      <div
        className="relative w-full overflow-hidden border border-border shadow-2xl transition-all"
        style={{
          maxWidth,
          backgroundColor: cardBg,
          color: cardText,
          borderRadius,
        }}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close announcement"
          className="absolute top-2.5 right-2.5 z-10 inline-flex items-center justify-center w-8 h-8 rounded-full bg-surface/90 text-fg border border-border hover:bg-surface transition-colors"
        >
          <FiX className="w-4 h-4" />
        </button>

        {safeImage && (
          <div className={isImageOnly ? 'w-full' : 'w-full max-h-[320px] overflow-hidden bg-surface-muted'}>
            <img
              src={safeImage}
              alt={active.title || 'Campus announcement'}
              className={isImageOnly ? 'w-full h-auto max-h-[80vh] object-contain block' : 'w-full h-full max-h-[320px] object-cover block'}
            />
          </div>
        )}

        {(!isImageOnly && (showTitle || showDescription || (styleCfg.buttonLabel && safeButtonUrl))) && (
          <div className="p-5 space-y-3">
            {showTitle && (
              <h3 className="text-lg font-bold tracking-tight leading-snug pr-8" style={{ color: cardText }}>
                {active.title}
              </h3>
            )}

            {showDescription && active.description && (
              <p className="text-sm leading-relaxed opacity-90 whitespace-pre-line" style={{ color: cardText }}>
                {active.description}
              </p>
            )}

            {active.expire_date && (
              <p className="text-[11px] opacity-70">
                Valid until {new Date(active.expire_date).toLocaleDateString()}
              </p>
            )}

            {styleCfg.buttonLabel && safeButtonUrl && (
              <div className="pt-1">
                <a
                  href={safeButtonUrl}
                  onClick={handleClose}
                  className="inline-flex items-center justify-center px-4 py-2 rounded-md text-xs font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: accentColor }}
                >
                  {String(styleCfg.buttonLabel)}
                </a>
              </div>
            )}
          </div>
        )}

        {announcements.length > 1 && (
          <div className="px-4 py-2.5 border-t border-border/50 flex items-center justify-between text-xs bg-surface/60 text-fg">
            <button
              type="button"
              onClick={() => setCurrentIndex((prev) => (prev - 1 + announcements.length) % announcements.length)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border hover:bg-surface-hover"
            >
              <FiChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <span className="font-mono text-[11px] text-fg-muted">
              {currentIndex + 1} / {announcements.length}
            </span>
            <button
              type="button"
              onClick={() => setCurrentIndex((prev) => (prev + 1) % announcements.length)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border hover:bg-surface-hover"
            >
              <span>Next</span>
              <FiChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

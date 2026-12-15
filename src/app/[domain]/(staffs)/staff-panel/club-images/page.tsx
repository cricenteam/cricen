'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ClubImagesPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');

  const loadImages = useCallback(async () => {
    setLoading(true);
    try {
      const [clubsRes, newsRes] = await Promise.all([
        fetch(getApiEndpoint('staff/panel/clubs')).then((r) => r.json()),
        fetch(getApiEndpoint('staff/panel/clubs/news')).then((r) => r.json()),
      ]);
      const combined: any[] = [];
      if (clubsRes.success) {
        for (const c of clubsRes.clubs || []) {
          if (c.logo_url) {
            combined.push({ id: `club-${c.id}`, title: c.name, type: 'Club Logo', url: c.logo_url, subtitle: c.category });
          }
        }
      }
      if (newsRes.success) {
        for (const n of newsRes.news || []) {
          if (n.image_url) {
            combined.push({ id: `news-${n.id}`, title: n.title, type: 'Club News Cover', url: n.image_url, subtitle: n.club_name });
          }
        }
      }
      setItems(combined);
    } catch (err) {
      console.error('Error loading club media:', err);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadImages();
  }, [loadImages]);

  const filtered = items.filter((item) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return String(item.title || '').toLowerCase().includes(q) || String(item.subtitle || '').toLowerCase().includes(q);
  });

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("Club Media & Images Archive")}</h2>
          <p className="text-xs text-slate-500">{t("Logos and news photographs uploaded across active campus clubs.")}</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Filter by title or club...")}
            className="px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
          <Link
            href={tenantUrl ? tenantUrl('/staff-panel/club-news') : '/staff-panel/club-news'}
            className="px-3 py-1.5 text-xs font-semibold rounded bg-primary hover:bg-primary-dark text-white"
          >
            {t("Manage News Media")}</Link>
        </div>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-12 flex items-center justify-center">
          <div className="loader loader-sm" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-10 text-center text-xs text-slate-500">
          {t("No club logos or news images found. Upload logos in Clubs List or news images in Club News.")}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden flex flex-col"
            >
              <div className="relative w-full aspect-video bg-slate-100 dark:bg-slate-800">
                <Image src={item.url} alt={item.title} fill className="object-cover" unoptimized />
              </div>
              <div className="p-3 space-y-1">
                <span className="inline-block px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-semibold">
                  {item.type}
                </span>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">{item.title}</h3>
                {item.subtitle && <p className="text-[11px] text-slate-500">{item.subtitle}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

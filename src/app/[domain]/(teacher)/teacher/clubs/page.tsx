'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import Link from 'next/link';
import { FiAward, FiUsers, FiFileText, FiBell, FiArrowRight, FiMessageSquare } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function TeacherClubDashboardPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState<boolean>(true);
  const [clubs, setClubs] = useState<any[]>([]);
  const [selectedClub, setSelectedClub] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [news, setNews] = useState<any[]>([]);

  const fetchClubWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('teacher/clubs'));
      const data = await res.json();
      if (data.success && data.isClubAdmin) {
        setClubs(data.clubs || []);
        setSelectedClub(data.selectedClub || null);
        setMembers(data.members || []);
        setNotices(data.notices || []);
        setNews(data.news || []);
      }
    } catch (err) {
      console.error('Error fetching teacher club workspace:', err);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    fetchClubWorkspace();
  }, [fetchClubWorkspace]);

  if (loading) {
    return (
      <div className="magic-card p-12 flex items-center justify-center">
        <div className="loader loader-md" />
      </div>
    );
  }

  if (clubs.length === 0) {
    return (
      <div className="magic-card p-12 text-center space-y-3">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-primary-soft border border-primary-border text-primary flex items-center justify-center text-2xl">
          <FiAward />
        </div>
        <h2 className="text-base font-semibold tracking-tight text-fg">{t("No Club Assigned")}</h2>
        <p className="text-xs text-fg-muted max-w-md mx-auto">
          {t("You are not currently assigned as Moderator of any student club. Once administration assigns you as a club moderator, your workspace will appear here.")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="magic-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-primary-border bg-primary-soft/40">
        <div>
          <span className="magic-pill-primary text-[11px] font-semibold mb-2">
            <FiAward className="text-xs" /> {t("Club Moderator Workspace")}</span>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">
            {selectedClub?.name || 'Student Club Management'}
          </h1>
          <p className="text-xs text-fg-muted mt-1">
            {t("Coordinate student members, publish club notices and news, and moderate discussions.")}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={tenantUrl ? tenantUrl('/teacher/clubs/members') : '/teacher/clubs/members'}
            className="magic-btn-primary text-xs tabular-nums"
          >
            <FiUsers /> Members ({members.length})
          </Link>
          <Link
            href={tenantUrl ? tenantUrl('/teacher/clubs/news') : '/teacher/clubs/news'}
            className="magic-btn-secondary text-xs tabular-nums"
          >
            <FiFileText /> News ({news.length})
          </Link>
          <Link
            href={tenantUrl ? tenantUrl('/teacher/clubs/notice') : '/teacher/clubs/notice'}
            className="magic-btn-secondary text-xs tabular-nums"
          >
            <FiBell /> Notices ({notices.length})
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href={tenantUrl ? tenantUrl('/teacher/clubs/members') : '/teacher/clubs/members'}
          className="magic-card p-4 hover:border-primary-border transition flex items-center justify-between"
        >
          <div>
            <p className="text-[11px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Club Members")}</p>
            <p className="text-2xl font-semibold tracking-tight text-fg mt-1 tabular-nums">{members.length}</p>
          </div>
          <FiArrowRight className="text-primary" />
        </Link>
        <Link
          href={tenantUrl ? tenantUrl('/teacher/clubs/news') : '/teacher/clubs/news'}
          className="magic-card p-4 hover:border-primary-border transition flex items-center justify-between"
        >
          <div>
            <p className="text-[11px] font-semibold text-fg-subtle uppercase tracking-wider">{t("News Posts")}</p>
            <p className="text-2xl font-semibold tracking-tight text-primary mt-1 tabular-nums">{news.length}</p>
          </div>
          <FiArrowRight className="text-primary" />
        </Link>
        <Link
          href={tenantUrl ? tenantUrl('/teacher/clubs/notice') : '/teacher/clubs/notice'}
          className="magic-card p-4 hover:border-primary-border transition flex items-center justify-between"
        >
          <div>
            <p className="text-[11px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Club Notices")}</p>
            <p className="text-2xl font-semibold tracking-tight text-secondary mt-1 tabular-nums">{notices.length}</p>
          </div>
          <FiArrowRight className="text-secondary" />
        </Link>
        <div className="magic-card p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Moderated Clubs")}</p>
            <p className="text-2xl font-semibold tracking-tight text-fg mt-1 tabular-nums">{clubs.length}</p>
          </div>
          <FiMessageSquare className="text-fg-subtle" />
        </div>
      </div>

      <div className="magic-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-tight text-fg">{t("Recent Club Members")}</h2>
          <Link
            href={tenantUrl ? tenantUrl('/teacher/clubs/members') : '/teacher/clubs/members'}
            className="text-xs font-semibold text-primary hover:underline"
          >
            {t("Manage Members")}{" →"}</Link>
        </div>

        {members.length === 0 ? (
          <p className="text-xs text-fg-muted py-6 text-center">{t("No members enrolled yet.")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] text-fg-subtle uppercase tracking-wider">
                  <th className="py-2 px-3">{t("Student")}</th>
                  <th className="py-2 px-3">{t("Reg. No")}</th>
                  <th className="py-2 px-3">{t("Scope")}</th>
                  <th className="py-2 px-3">{t("Role")}</th>
                  <th className="py-2 px-3">{t("Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {members.slice(0, 10).map((m: any) => (
                  <tr key={m.id} className="hover:bg-surface-hover transition-colors">
                    <td className="py-2.5 px-3 font-medium text-fg">{m.student_name}</td>
                    <td className="py-2.5 px-3 font-mono text-fg-muted tabular-nums">{m.registration_no || '—'}</td>
                    <td className="py-2.5 px-3 text-fg-muted">
                      {[m.department_name, m.class_name, m.section_name].filter(Boolean).join(' • ') || 'Student'}
                    </td>
                    <td className="py-2.5 px-3 capitalize font-semibold text-primary">
                      {String(m.role || 'member').replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={
                          m.status === 'active'
                            ? 'magic-pill-secondary text-[10px] uppercase'
                            : 'magic-pill text-[10px] uppercase'
                        }
                      >
                        {m.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

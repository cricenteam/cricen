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
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex items-center justify-center">
        <div className="loader loader-md" />
      </div>
    );
  }

  if (clubs.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-primary/10 text-primary flex items-center justify-center text-2xl">
          <FiAward />
        </div>
        <h2 className="text-base font-bold text-slate-900 dark:text-white">{t("No Club Assigned")}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {t("You are not currently assigned as Moderator of any student club. Once administration assigns you as a club moderator, your workspace will appear here.")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="bg-gradient-to-r from-primary-dark via-primary to-secondary-dark rounded-2xl p-6 text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-white text-[11px] font-bold mb-2">
            <FiAward className="text-xs" /> {t("Club Moderator Workspace")}</span>
          <h1 className="text-2xl font-bold tracking-tight">
            {selectedClub?.name || 'Student Club Management'}
          </h1>
          <p className="text-xs text-white/80 mt-1">
            {t("Coordinate student members, publish club notices and news, and moderate discussions.")}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={tenantUrl ? tenantUrl('/teacher/clubs/members') : '/teacher/clubs/members'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-primary-dark hover:bg-slate-100 text-xs font-bold shadow-sm"
          >
            <FiUsers /> Members ({members.length})
          </Link>
          <Link
            href={tenantUrl ? tenantUrl('/teacher/clubs/news') : '/teacher/clubs/news'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary text-white hover:bg-secondary-dark text-xs font-bold shadow-sm"
          >
            <FiFileText /> News ({news.length})
          </Link>
          <Link
            href={tenantUrl ? tenantUrl('/teacher/clubs/notice') : '/teacher/clubs/notice'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
          >
            <FiBell /> Notices ({notices.length})
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href={tenantUrl ? tenantUrl('/teacher/clubs/members') : '/teacher/clubs/members'}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-primary/40 transition flex items-center justify-between"
        >
          <div>
            <p className="text-[11px] font-semibold text-slate-500 uppercase">{t("Club Members")}</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{members.length}</p>
          </div>
          <FiArrowRight className="text-primary" />
        </Link>
        <Link
          href={tenantUrl ? tenantUrl('/teacher/clubs/news') : '/teacher/clubs/news'}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-primary/40 transition flex items-center justify-between"
        >
          <div>
            <p className="text-[11px] font-semibold text-slate-500 uppercase">{t("News Posts")}</p>
            <p className="text-2xl font-bold text-primary mt-1">{news.length}</p>
          </div>
          <FiArrowRight className="text-primary" />
        </Link>
        <Link
          href={tenantUrl ? tenantUrl('/teacher/clubs/notice') : '/teacher/clubs/notice'}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 hover:border-primary/40 transition flex items-center justify-between"
        >
          <div>
            <p className="text-[11px] font-semibold text-slate-500 uppercase">{t("Club Notices")}</p>
            <p className="text-2xl font-bold text-secondary mt-1">{notices.length}</p>
          </div>
          <FiArrowRight className="text-secondary" />
        </Link>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-slate-500 uppercase">{t("Moderated Clubs")}</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{clubs.length}</p>
          </div>
          <FiMessageSquare className="text-slate-400" />
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("Recent Club Members")}</h2>
          <Link
            href={tenantUrl ? tenantUrl('/teacher/clubs/members') : '/teacher/clubs/members'}
            className="text-xs font-semibold text-primary hover:underline"
          >
            {t("Manage Members")}{" →"}</Link>
        </div>

        {members.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">{t("No members enrolled yet.")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 px-3">{t("Student")}</th>
                  <th className="py-2 px-3">{t("Reg. No")}</th>
                  <th className="py-2 px-3">{t("Scope")}</th>
                  <th className="py-2 px-3">{t("Role")}</th>
                  <th className="py-2 px-3">{t("Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {members.slice(0, 10).map((m: any) => (
                  <tr key={m.id}>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">{m.student_name}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">{m.registration_no || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-500">
                      {[m.department_name, m.class_name, m.section_name].filter(Boolean).join(' • ') || 'Student'}
                    </td>
                    <td className="py-2.5 px-3 capitalize font-semibold text-primary dark:text-primary-light">
                      {String(m.role || 'member').replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          m.status === 'active'
                            ? 'bg-secondary/15 text-secondary-dark dark:text-secondary-light'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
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

'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import Link from 'next/link';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ClubManagementHubPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [clubs, setClubs] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [clubsRes, membersRes] = await Promise.all([
        fetch(getApiEndpoint('staff/panel/clubs')).then((r) => r.json()),
        fetch(getApiEndpoint('staff/panel/clubs/members')).then((r) => r.json()),
      ]);
      if (clubsRes.success) setClubs(clubsRes.clubs || []);
      if (membersRes.success) setMembers(membersRes.members || []);
    } catch (err) {
      console.error('Error loading club management overview:', err);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const filteredClubs = clubs.filter((c: any) => {
    if (statusFilter === 'active' && !c.is_active) return false;
    if (statusFilter === 'inactive' && c.is_active) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.trim().toLowerCase();
    return (
      String(c.name || '').toLowerCase().includes(q) ||
      String(c.category_name || c.category || '').toLowerCase().includes(q) ||
      String(c.moderator_teacher_name || '').toLowerCase().includes(q)
    );
  });

  const activeClubs = clubs.filter((c: any) => c.is_active).length;
  const moderatedClubs = clubs.filter((c: any) => c.moderator_teacher_id).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{t("Total Clubs")}</span>
          <p className="text-xl font-semibold text-slate-900 dark:text-white font-mono mt-1">{clubs.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{t("Active Societies")}</span>
          <p className="text-xl font-semibold text-secondary dark:text-secondary-light font-mono mt-1">{activeClubs}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{t("Teacher Moderated")}</span>
          <p className="text-xl font-semibold text-primary font-mono mt-1">{moderatedClubs}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{t("Total Memberships")}</span>
          <p className="text-xl font-semibold text-slate-900 dark:text-white font-mono mt-1">{members.length}</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t("Search club or moderator...")}
            className="w-56 px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="all">{t("All Status")}</option>
            <option value="active">{t("Active")}</option>
            <option value="inactive">{t("Inactive")}</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={tenantUrl ? tenantUrl('/staff-panel/club-list') : '/staff-panel/club-list'}
            className="px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-primary hover:text-primary"
          >
            {t("Manage Clubs")}</Link>
          <Link
            href={tenantUrl ? tenantUrl('/staff-panel/club-members') : '/staff-panel/club-members'}
            className="px-3 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white"
          >
            {t("Members Roster")}</Link>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
        {loading ? (
          <div className="p-10 flex items-center justify-center">
            <div className="loader loader-sm" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-3">{t("Club Name")}</th>
                  <th className="py-2.5 px-3">{t("Category")}</th>
                  <th className="py-2.5 px-3">{t("Moderator Teacher")}</th>
                  <th className="py-2.5 px-3">{t("Members")}</th>
                  <th className="py-2.5 px-3">{t("News / Notices")}</th>
                  <th className="py-2.5 px-3">{t("Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredClubs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      {t("No clubs match your filter.")}</td>
                  </tr>
                ) : (
                  filteredClubs.map((c: any) => (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">{c.name}</td>
                      <td className="py-2.5 px-3 text-slate-500">{c.category_name || c.category || 'General'}</td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                        {c.moderator_teacher_name || 'Unassigned'}
                      </td>
                      <td className="py-2.5 px-3 font-mono">{c.member_count || 0}</td>
                      <td className="py-2.5 px-3 text-slate-500">
                        {c.news_count || 0} {t("News")}{" •"}{' '}{c.notices_count || 0} {t("Notices")}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[10px] font-medium ${
                            c.is_active
                              ? 'bg-secondary/15 text-secondary-dark dark:text-secondary-light'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {c.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

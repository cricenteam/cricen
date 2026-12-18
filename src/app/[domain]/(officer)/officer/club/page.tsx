'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerClubPage() {
  const { t: __t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();
  const [activeTab, setActiveTab] = useState<'clubs' | 'members'>('clubs');
  const [clubs, setClubs] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [canCreateClub, setCanCreateClub] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClubId, setSelectedClubId] = useState<string>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [newClub, setNewClub] = useState({
    name: '',
    category_id: '',
    moderator_teacher_id: '',
    description: '',
    create_chat_box: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [clubsRes, membersRes, meRes] = await Promise.all([
        fetch(getApiEndpoint('staff/panel/clubs')).then((r) => r.json()),
        fetch(getApiEndpoint(`staff/panel/clubs/members${selectedClubId !== 'all' ? `?club_id=${selectedClubId}` : ''}`)).then((r) => r.json()),
        fetch(getApiEndpoint('officer/me')).then((r) => r.json()).catch(() => ({})),
      ]);
      if (clubsRes.success) {
        setClubs(clubsRes.clubs || []);
        setCategories(clubsRes.categories || []);
        setTeachers(clubsRes.teachers || []);
      }
      if (membersRes.success) {
        setMembers(membersRes.members || []);
      }
      const perms = meRes?.permissions || meRes?.payload?.permissions || {};
      const clubsPerms = clubsRes?.permissions || {};
      const officerDept = String(meRes?.officer?.department || meRes?.payload?.officer?.department || '').toLowerCase();
      const allowedCreate =
        Boolean(clubsPerms?.can_create) ||
        officerDept === 'club' ||
        ['club', 'clubs', 'management-club', 'management_club', 'all'].some((k) => Boolean(perms[k]?.can_create));
      setCanCreateClub(allowedCreate);
    } catch {
      toast.error('Failed to load campus clubs.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, selectedClubId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateClub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClub.name.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('staff/panel/clubs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newClub),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to create club.');
      }
      toast.success('Club created successfully.');
      setShowCreateForm(false);
      setNewClub({ name: '', category_id: '', moderator_teacher_id: '', description: '', create_chat_box: true });
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredClubs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return clubs;
    return clubs.filter(
      (c) =>
        c.name?.toLowerCase().includes(q) ||
        (c.category_name || c.category || '').toLowerCase().includes(q) ||
        (c.moderator_teacher_name || '').toLowerCase().includes(q)
    );
  }, [clubs, searchTerm]);

  const filteredMembers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.student_name?.toLowerCase().includes(q) ||
        m.registration_no?.toLowerCase().includes(q) ||
        m.club_name?.toLowerCase().includes(q)
    );
  }, [members, searchTerm]);

  const totalMembersCount = clubs.reduce((acc, c) => acc + Number(c.member_count || 0), 0);
  const activeClubsCount = clubs.filter((c) => c.is_active !== false).length;
  const totalNoticesCount = clubs.reduce((acc, c) => acc + Number(c.notices_count || 0), 0);
  const totalNewsCount = clubs.reduce((acc, c) => acc + Number(c.news_count || 0), 0);

  return (
    <div className="w-full space-y-5">
      <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {__t("Clubs & Student Activities Operations")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {__t("Manage registered campus clubs, faculty moderators, active student memberships, and announcements.")}</p>
        </div>
        <div className="flex items-center gap-2">
          {canCreateClub && (
            <button
              type="button"
              onClick={() => setShowCreateForm(!showCreateForm)}
              className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer"
            >
              {showCreateForm ? 'Close Form' : '+ Register Club'}
            </button>
          )}
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
          >
            {__t("Refresh")}</button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{__t("Registered Clubs")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">{clubs.length}</span>
            <span className="text-[10px] text-secondary dark:text-secondary-light">{activeClubsCount} {__t("active")}</span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{__t("Student Members")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono">{totalMembersCount}</span>
            <span className="text-[10px] text-slate-500">{__t("Enrolled seats")}</span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{__t("Club Notices")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary font-mono">{totalNoticesCount}</span>
            <span className="text-[10px] text-slate-500">{__t("Published")}</span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{__t("Club News")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">{totalNewsCount}</span>
            <span className="text-[10px] text-slate-500">{__t("Updates logged")}</span>
          </div>
        </div>
      </div>

      {canCreateClub && showCreateForm && (
        <form
          onSubmit={handleCreateClub}
          className="bg-white dark:bg-slate-900 border border-primary/30 rounded p-4 space-y-3 text-xs"
        >
          <h2 className="font-semibold text-slate-900 dark:text-white text-sm">{__t("Register Campus Club")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder={__t("Club Name *")}
              value={newClub.name}
              onChange={(e) => setNewClub({ ...newClub, name: e.target.value })}
              className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <select
              value={newClub.category_id}
              onChange={(e) => setNewClub({ ...newClub, category_id: e.target.value })}
              className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="">Select Category (Default: Cultural)</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <select
              value={newClub.moderator_teacher_id}
              onChange={(e) => setNewClub({ ...newClub, moderator_teacher_id: e.target.value })}
              className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="">{__t("Assign Faculty Moderator")}</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.email})
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={2}
            placeholder={__t("Club description & charter...")}
            value={newClub.description}
            onChange={(e) => setNewClub({ ...newClub, description: e.target.value })}
            className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={newClub.create_chat_box}
                onChange={(e) => setNewClub({ ...newClub, create_chat_box: e.target.checked })}
              />
              <span>{__t("Initialize club discussion room")}</span>
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-semibold disabled:opacity-50 min-w-[110px] flex items-center justify-center"
            >
              {submitting ? <div className="loader loader-sm loader-white" /> : 'Create Club'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('clubs')}
              className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                activeTab === 'clubs' ? 'bg-primary text-white' : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              Clubs Directory ({filteredClubs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('members')}
              className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                activeTab === 'members' ? 'bg-primary text-white' : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              Members Roster ({filteredMembers.length})
            </button>
          </div>
          <div className="flex items-center gap-2 flex-1 max-w-md justify-end">
            {activeTab === 'members' && (
              <select
                value={selectedClubId}
                onChange={(e) => setSelectedClubId(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="all">{__t("All Clubs")}</option>
                {clubs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              placeholder={__t("Search clubs or members...")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {loading ? (
          <TenantLoader fullScreen={false} />
        ) : activeTab === 'clubs' ? (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2">{__t("Club Name")}</th>
                  <th className="px-3 py-2">{__t("Category")}</th>
                  <th className="px-3 py-2">{__t("Faculty Moderator")}</th>
                  <th className="px-3 py-2">{__t("Active Members")}</th>
                  <th className="px-3 py-2">{__t("Status")}</th>
                  <th className="px-3 py-2 text-right">{__t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredClubs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-slate-400">
                      {__t("No registered clubs match your search.")}</td>
                  </tr>
                ) : (
                  filteredClubs.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">{row.name}</td>
                      <td className="px-3 py-2 text-slate-500">{row.category_name || row.category || 'General'}</td>
                      <td className="px-3 py-2">{row.moderator_teacher_name || 'Unassigned'}</td>
                      <td className="px-3 py-2 font-mono text-[11px]">{row.member_count || 0} {__t("enrolled")}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${
                            row.is_active !== false
                              ? 'bg-secondary/15 text-secondary-dark border-secondary/30 dark:text-secondary-light'
                              : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {row.is_active !== false ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedClubId(String(row.id));
                            setActiveTab('members');
                          }}
                          className="px-2 py-1 text-[11px] font-medium border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {__t("View Roster")}</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2">{__t("Student")}</th>
                  <th className="px-3 py-2">{__t("Club")}</th>
                  <th className="px-3 py-2">{__t("Role")}</th>
                  <th className="px-3 py-2">{__t("Joined")}</th>
                  <th className="px-3 py-2">{__t("Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMembers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                      {__t("No club memberships found.")}</td>
                  </tr>
                ) : (
                  filteredMembers.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-900 dark:text-white">{m.student_name}</div>
                        <div className="text-[10px] font-mono text-slate-500">{m.registration_no || `Roll: ${m.roll_no || '—'}`}</div>
                      </td>
                      <td className="px-3 py-2">{m.club_name}</td>
                      <td className="px-3 py-2 uppercase text-[10px] font-semibold">{m.role}</td>
                      <td className="px-3 py-2 font-mono text-[11px]">{m.joined_date ? new Date(m.joined_date).toLocaleDateString() : '—'}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-medium border ${
                            m.status === 'active'
                              ? 'bg-secondary/15 text-secondary-dark border-secondary/30 dark:text-secondary-light'
                              : m.status === 'pending'
                              ? 'bg-primary/10 text-primary-dark border-primary/25 dark:text-primary-light'
                              : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {m.status}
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

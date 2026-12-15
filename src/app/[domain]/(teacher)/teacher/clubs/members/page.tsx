'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { FiArrowLeft, FiUsers, FiPlus, FiTrash2, FiMessageSquare } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

const CLUB_ROLES = [
  'member',
  'executive',
  'president',
  'vice_president',
  'general_secretary',
  'secretary',
  'treasurer',
];

export default function TeacherClubMembersPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState<boolean>(true);
  const [clubs, setClubs] = useState<any[]>([]);
  const [selectedClubId, setSelectedClubId] = useState<string>('');
  const [members, setMembers] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);

  const [addStudentId, setAddStudentId] = useState<string>('');
  const [addRole, setAddRole] = useState<string>('member');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const loadMembers = useCallback(
    async (clubIdParam?: string) => {
      setLoading(true);
      try {
        const cid = clubIdParam || selectedClubId;
        const url = getApiEndpoint(`teacher/clubs${cid ? `?club_id=${cid}` : ''}`);
        const res = await fetch(url);
        const data = await res.json();
        if (data.success && data.isClubAdmin) {
          setClubs(data.clubs || []);
          setSelectedClubId(String(data.selectedClub?.id || cid || ''));
          setMembers(data.members || []);
          setStudents(data.students || []);
        }
      } catch (err) {
        console.error('Error loading club members:', err);
      } finally {
        setLoading(false);
      }
    },
    [getApiEndpoint, selectedClubId]
  );

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addStudentId || !selectedClubId) return;
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('teacher/clubs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_member',
          club_id: selectedClubId,
          student_id: addStudentId,
          role: addRole,
          status: 'active',
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to add member.');
      toast.success(data.message || 'Member enrolled.');
      setAddStudentId('');
      await loadMembers(selectedClubId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateMember = async (m: any, patch: any) => {
    try {
      const res = await fetch(getApiEndpoint('teacher/clubs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_member',
          club_id: selectedClubId,
          member_id: m.id,
          role: patch.role ?? m.role,
          status: patch.status ?? m.status,
          can_access_chat: patch.can_access_chat ?? m.can_access_chat,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to update member.');
      toast.success('Member updated.');
      await loadMembers(selectedClubId);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleRemoveMember = async (m: any) => {
    if (!confirm(`Remove ${m.student_name} from club?`)) return;
    try {
      const res = await fetch(getApiEndpoint('teacher/clubs'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'remove_member',
          club_id: selectedClubId,
          member_id: m.id,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to remove member.');
      toast.success('Member removed.');
      await loadMembers(selectedClubId);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  if (loading && clubs.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex items-center justify-center">
        <div className="loader loader-md" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Link
            href={tenantUrl ? tenantUrl('/teacher/clubs') : '/teacher/clubs'}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary mb-1"
          >
            <FiArrowLeft /> {t("Back to Club Workspace")}</Link>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FiUsers className="text-primary" /> {t("Club Members Roster")}</h1>
        </div>

        {clubs.length > 1 && (
          <select
            value={selectedClubId}
            onChange={(e) => loadMembers(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            {clubs.map((c: any) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <form
        onSubmit={handleAddMember}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
      >
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
            {t("Add Student to Club")}</label>
          <select
            value={addStudentId}
            onChange={(e) => setAddStudentId(e.target.value)}
            required
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
          >
            <option value="">{t("Select Student")}</option>
            {students.map((s: any) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.registration_no})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Role")}</label>
          <select
            value={addRole}
            onChange={(e) => setAddRole(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs capitalize"
          >
            {CLUB_ROLES.map((r) => (
              <option key={r} value={r}>
                {r.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
        >
          <FiPlus /> {submitting ? 'Enrolling...' : 'Enroll Member'}
        </button>
      </form>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        {members.length === 0 ? (
          <p className="text-xs text-slate-500 p-10 text-center">{t("No members in this club yet.")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] text-slate-500 uppercase">
                  <th className="py-2.5 px-3">{t("Student")}</th>
                  <th className="py-2.5 px-3">{t("Reg. No")}</th>
                  <th className="py-2.5 px-3">{t("Role")}</th>
                  <th className="py-2.5 px-3">{t("Chat")}</th>
                  <th className="py-2.5 px-3">{t("Status")}</th>
                  <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {members.map((m: any) => (
                  <tr key={m.id}>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{m.student_name}</div>
                      <div className="text-[10px] text-slate-400">
                        {[m.department_name, m.class_name, m.section_name].filter(Boolean).join(' • ') || 'Student'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">{m.registration_no || '—'}</td>
                    <td className="py-2.5 px-3">
                      <select
                        value={m.role}
                        onChange={(e) => handleUpdateMember(m, { role: e.target.value })}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] capitalize cursor-pointer"
                      >
                        {CLUB_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => handleUpdateMember(m, { can_access_chat: !m.can_access_chat })}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                          m.can_access_chat
                            ? 'bg-secondary/15 text-secondary-dark dark:text-secondary-light'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        <FiMessageSquare /> {m.can_access_chat ? 'Enabled' : 'Blocked'}
                      </button>
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        value={m.status}
                        onChange={(e) => handleUpdateMember(m, { status: e.target.value })}
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] capitalize cursor-pointer"
                      >
                        {['active', 'pending', 'inactive', 'rejected'].map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(m)}
                        className="p-1.5 rounded text-slate-400 hover:text-primary-dark hover:bg-primary/10 cursor-pointer"
                        title={t("Remove member")}
                      >
                        <FiTrash2 />
                      </button>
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

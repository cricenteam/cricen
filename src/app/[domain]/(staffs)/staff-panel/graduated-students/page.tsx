'use client';
import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/staff/StudentFilterEmptyState';
import {
  FiAward,
  FiSearch,
  FiRefreshCw,
  FiClock,
  FiCheckCircle,
  FiLock,
  FiEdit2,
  FiTrash2,
  FiUserPlus,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

const LOGIN_PRESETS = [
  { value: '1_year', label: '1 Year After Graduation (Recommended)' },
  { value: '6_months', label: '6 Months After Graduation' },
  { value: '2_years', label: '2 Years After Graduation' },
  { value: '3_years', label: '3 Years After Graduation' },
  { value: 'unlimited', label: 'Unlimited Alumni Portal Access' },
  { value: 'custom_date', label: 'Custom Expiry Date' },
  { value: 'disabled', label: 'Disable Portal Login Immediately' },
];

export default function GraduatedStudentsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [activeTab, setActiveTab] = useState<'registry' | 'mark'>('registry');
  const [loading, setLoading] = useState(true);
  const [graduates, setGraduates] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ total_graduated: 0, active_access_count: 0, locked_access_count: 0 });
  const [academicConfig, setAcademicConfig] = useState<any>(null);
  const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
  const [searchTerm, setSearchTerm] = useState('');
  const [loginFilter, setLoginFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');

  // Inline edit limit state (no modals)
  const [editingRowId, setEditingRowId] = useState<number | null>(null);
  const [editPreset, setEditPreset] = useState('1_year');
  const [editCustomDate, setEditCustomDate] = useState('');
  const [editGradDate, setEditGradDate] = useState('');
  const [editRemarks, setEditRemarks] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<number | null>(null);

  // Mark graduated tab state
  const [hasFiltered, setHasFiltered] = useState(false);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [gradDate, setGradDate] = useState(new Date().toISOString().slice(0, 10));
  const [loginPreset, setLoginPreset] = useState('1_year');
  const [customExpiryDate, setCustomExpiryDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [submittingMark, setSubmittingMark] = useState(false);

  const loadGraduates = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      if (loginFilter !== 'all') params.set('login_status', loginFilter);
      if (yearFilter !== 'all') params.set('graduation_year', yearFilter);
      const res = await fetch(getApiEndpoint(`staff/panel/graduated-students?${params.toString()}`));
      const data = await res.json();
      if (res.ok && data.success) {
        setGraduates(data.payload?.graduates || []);
        setStats(data.payload?.stats || { total_graduated: 0, active_access_count: 0, locked_access_count: 0 });
        if (data.academicConfig || data.payload?.academicConfig) {
          setAcademicConfig(data.academicConfig || data.payload.academicConfig);
        }
        if (data.permissions || data.payload?.permissions) {
          setPermissions(data.permissions || data.payload.permissions);
        }
      } else {
        toast.error(data.error || 'Failed to load graduated students.');
      }
    } catch {
      toast.error('Network error loading graduated students.');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, loginFilter, yearFilter, getApiEndpoint]);

  useEffect(() => {
    loadGraduates();
  }, [loadGraduates]);

  const handleLoadCandidates = async ({ departmentId, sessionId, semesterId, classId, sectionId, academicConfig: barCfg }: any) => {
    if (barCfg) setAcademicConfig(barCfg);
    setLoadingCandidates(true);
    setSelectedIds([]);
    try {
      const params = new URLSearchParams({ limit: '200', exclude_exited: '1' });
      if (departmentId) params.set('department_id', departmentId);
      if (sessionId) params.set('session_id', sessionId);
      if (semesterId) params.set('semester_id', semesterId);
      if (classId) params.set('class_id', classId);
      if (sectionId) params.set('section_id', sectionId);
      const res = await fetch(getApiEndpoint(`staff/panel/students?${params.toString()}`));
      const data = await res.json();
      if (res.ok && data.success) {
        setCandidates(data.payload?.students || []);
        setHasFiltered(true);
      } else {
        toast.error(data.error || 'Failed to load students.');
      }
    } catch {
      toast.error('Network error loading students.');
    } finally {
      setLoadingCandidates(false);
    }
  };

  const handleMarkGraduated = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      toast.error('Select at least one student to mark as graduated.');
      return;
    }
    if (loginPreset === 'custom_date' && !customExpiryDate) {
      toast.error('Select a custom login expiry date.');
      return;
    }
    setSubmittingMark(true);
    try {
      const res = await fetch(getApiEndpoint('staff/panel/graduated-students'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_ids: selectedIds,
          graduation_date: gradDate,
          graduation_year: new Date(gradDate).getFullYear(),
          login_duration_preset: loginPreset,
          login_allowed_until: loginPreset === 'custom_date' ? customExpiryDate : null,
          is_login_allowed: loginPreset !== 'disabled',
          remarks,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || 'Students marked as graduated.');
        setSelectedIds([]);
        setRemarks('');
        setActiveTab('registry');
        loadGraduates();
      } else {
        toast.error(data.error || 'Failed to mark graduated students.');
      }
    } catch {
      toast.error('Error submitting graduation records.');
    } finally {
      setSubmittingMark(false);
    }
  };

  const handleSaveInlineEdit = async (rec: any) => {
    if (editPreset === 'custom_date' && !editCustomDate) {
      toast.error('Choose an expiry date.');
      return;
    }
    setSavingEdit(true);
    try {
      const res = await fetch(getApiEndpoint('staff/panel/graduated-students'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: rec.id,
          graduation_date: editGradDate || rec.graduation_date,
          login_duration_preset: editPreset,
          login_allowed_until: editPreset === 'custom_date' ? editCustomDate : null,
          is_login_allowed: editPreset !== 'disabled',
          remarks: editRemarks,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || 'Login window updated.');
        setEditingRowId(null);
        loadGraduates();
      } else {
        toast.error(data.error || 'Failed to update login window.');
      }
    } catch {
      toast.error('Error updating graduation access.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRemoveGraduation = async (id: number) => {
    try {
      const res = await fetch(getApiEndpoint(`staff/panel/graduated-students?id=${id}`), {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || 'Graduation record removed.');
        setConfirmRemoveId(null);
        loadGraduates();
      } else {
        toast.error(data.error || 'Failed to remove record.');
      }
    } catch {
      toast.error('Network error removing graduation record.');
    }
  };

  const cfg = academicConfig || { use_department: false, use_class: true, use_session: true, use_semester: false, labels: {} };
  const yearsList = Array.from(new Set(graduates.map((g: any) => Number(g.graduation_year)).filter(Boolean))).sort((a, b) => b - a);

  return (
    <div className="w-full space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FiAward className="w-4 h-4 text-primary" />
            <h1 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              {t('Graduated Students & Portal Access Limits')}
            </h1>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {t('Mark graduated students, publish their cohort on the public Alumni Directory, and enforce post-graduation portal login time limits.')}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('registry')}
            className={`px-3 py-1.5 rounded text-xs font-semibold border cursor-pointer transition ${
              activeTab === 'registry'
                ? 'bg-primary text-white border-primary'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            {t('Graduated Registry')} ({stats.total_graduated || 0})
          </button>
          {permissions.canCreate !== false && (
            <button
              type="button"
              onClick={() => setActiveTab('mark')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold border cursor-pointer transition ${
                activeTab === 'mark'
                  ? 'bg-primary text-white border-primary'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              <FiUserPlus className="w-3.5 h-3.5" />
              <span>{t('Mark Graduated')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{t('Total Graduated')}</div>
          <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{stats.total_graduated || 0}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{t('Active Portal Login')}</div>
          <div className="text-lg font-bold text-primary mt-0.5">{stats.active_access_count || 0}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{t('Expired / Locked Login')}</div>
          <div className="text-lg font-bold text-secondary mt-0.5">{stats.locked_access_count || 0}</div>
        </div>
      </div>

      {activeTab === 'mark' ? (
        <div className="space-y-4">
          <StudentFilterBar
            title={t('Select Cohort to Graduate')}
            description={t('Filter students by configured academic dimensions to mark them as graduated.')}
            onFilter={handleLoadCandidates}
            onReset={() => {
              setHasFiltered(false);
              setCandidates([]);
              setSelectedIds([]);
            }}
            loading={loadingCandidates}
          />

          {!hasFiltered ? (
            <StudentFilterEmptyState
              title={t('Load Student Cohort')}
              message={t('Use the academic filters above to load students eligible for graduation.')}
            />
          ) : (
            <form onSubmit={handleMarkGraduated} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase mb-1">
                    {t('Graduation Date')}
                  </label>
                  <input
                    type="date"
                    value={gradDate}
                    onChange={(e) => setGradDate(e.target.value)}
                    required
                    className="w-full px-3 py-1.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase mb-1">
                    {t('Portal Login Time Limit')}
                  </label>
                  <select
                    value={loginPreset}
                    onChange={(e) => setLoginPreset(e.target.value)}
                    className="w-full px-3 py-1.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white cursor-pointer"
                  >
                    {LOGIN_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                </div>
                {loginPreset === 'custom_date' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase mb-1">
                      {t('Custom Login Expiry Date')}
                    </label>
                    <input
                      type="date"
                      value={customExpiryDate}
                      onChange={(e) => setCustomExpiryDate(e.target.value)}
                      required
                      className="w-full px-3 py-1.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase mb-1">
                    {t('Remarks (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder={t('e.g. Convocation Batch 2026')}
                    className="w-full px-3 py-1.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="py-2 px-3 w-8">
                        <input
                          type="checkbox"
                          checked={candidates.length > 0 && selectedIds.length === candidates.length}
                          onChange={() =>
                            setSelectedIds(selectedIds.length === candidates.length ? [] : candidates.map((c) => Number(c.id)))
                          }
                        />
                      </th>
                      <th className="py-2 px-3">{t('Student Name')}</th>
                      <th className="py-2 px-3">{t('Reg / Roll No')}</th>
                      {cfg.use_department && <th className="py-2 px-3">{cfg.labels?.department || 'Department'}</th>}
                      {cfg.use_class && <th className="py-2 px-3">{cfg.labels?.class || 'Class'}</th>}
                      {cfg.use_session && <th className="py-2 px-3">{cfg.labels?.session || 'Session'}</th>}
                      {cfg.use_semester && <th className="py-2 px-3">{cfg.labels?.semester || 'Semester'}</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {candidates.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500">
                          {t('No students matched the selected academic filters.')}
                        </td>
                      </tr>
                    ) : (
                      candidates.map((stu: any) => {
                        const checked = selectedIds.includes(Number(stu.id));
                        return (
                          <tr key={stu.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-2 px-3">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedIds((prev) =>
                                    prev.includes(Number(stu.id))
                                      ? prev.filter((x) => x !== Number(stu.id))
                                      : [...prev, Number(stu.id)]
                                  )
                                }
                              />
                            </td>
                            <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">{stu.name || 'Student'}</td>
                            <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300">
                              {stu.registration_no || '—'} {stu.roll_no ? `(#${stu.roll_no})` : ''}
                            </td>
                            {cfg.use_department && <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{stu.department_name || '—'}</td>}
                            {cfg.use_class && <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{stu.class_name || '—'}</td>}
                            {cfg.use_session && <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{stu.session_name || '—'}</td>}
                            {cfg.use_semester && <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{stu.semester_name || '—'}</td>}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-500">
                  {selectedIds.length} {t('student(s) selected')}
                </span>
                <button
                  type="submit"
                  disabled={submittingMark || selectedIds.length === 0}
                  className="px-4 py-2 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submittingMark ? t('Saving...') : t('Mark Selected as Graduated')}
                </button>
              </div>
            </form>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative">
                <FiSearch className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t('Search name, reg no...')}
                  className="pl-8 pr-3 py-1.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <select
                value={loginFilter}
                onChange={(e) => setLoginFilter(e.target.value)}
                className="px-3 py-1.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">{t('All Login States')}</option>
                <option value="active">{t('Active Access')}</option>
                <option value="expired">{t('Expired Access')}</option>
                <option value="disabled">{t('Login Disabled')}</option>
              </select>
              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="px-3 py-1.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">{t('All Graduation Years')}</option>
                {yearsList.map((yr) => (
                  <option key={yr} value={String(yr)}>{yr}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={loadGraduates}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <FiRefreshCw className="w-3.5 h-3.5" />
              <span>{t('Refresh')}</span>
            </button>
          </div>

          {loading ? (
            <div className="py-12 flex justify-center">
              <div className="loader loader-sm" />
            </div>
          ) : graduates.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              {t('No graduated student records yet. Switch to "Mark Graduated" to record graduating cohorts.')}
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">{t('Graduate Name')}</th>
                    <th className="py-2.5 px-3">{t('Academic Cohort')}</th>
                    <th className="py-2.5 px-3">{t('Graduation')}</th>
                    <th className="py-2.5 px-3">{t('Portal Login Access')}</th>
                    <th className="py-2.5 px-3 text-right">{t('Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {graduates.map((g: any) => {
                    const isEditing = editingRowId === g.id;
                    const isRemoving = confirmRemoveId === g.id;
                    const dims = [
                      cfg.use_department && g.department_name ? `${cfg.labels?.department || 'Dept'}: ${g.department_name}` : null,
                      cfg.use_class && g.class_name ? `${cfg.labels?.class || 'Class'}: ${g.class_name}` : null,
                      cfg.use_session && g.session_name ? `${cfg.labels?.session || 'Session'}: ${g.session_name}` : null,
                      cfg.use_semester && g.semester_name ? `${cfg.labels?.semester || 'Semester'}: ${g.semester_name}` : null,
                    ].filter(Boolean);

                    return (
                      <React.Fragment key={g.id}>
                        <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 dark:text-white">{g.student_name}</div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {g.registration_no || '—'}{g.roll_no ? ` • Roll ${g.roll_no}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                            {dims.length > 0 ? dims.join(' | ') : 'General'}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-800 dark:text-slate-200">{g.graduation_year}</div>
                            <div className="text-[11px] text-slate-500">{String(g.graduation_date || '').slice(0, 10)}</div>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {g.certificate_no && <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-primary/10 text-primary">Cert #{g.certificate_no}</span>}
                              {g.testimonial_no && <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-secondary/10 text-secondary">Test #{g.testimonial_no}</span>}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            {g.login_access_active ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-primary/10 text-primary text-[11px] font-semibold">
                                <FiCheckCircle className="w-3 h-3" />
                                <span>{g.login_limit_label || 'Active'}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-secondary/10 text-secondary text-[11px] font-semibold">
                                <FiLock className="w-3 h-3" />
                                <span>{!g.is_login_allowed ? 'Disabled' : 'Expired'}</span>
                              </span>
                            )}
                            {g.login_allowed_until && (
                              <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1">
                                <FiClock className="w-3 h-3" />
                                <span>Until {String(g.login_allowed_until).slice(0, 10)}</span>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                            <Link
                              href={tenantUrl('/staff-panel/certificates')}
                              className="inline-flex items-center px-2 py-1 rounded border border-primary/30 text-primary text-[11px] hover:bg-primary/10"
                            >
                              {t('Certificate')}
                            </Link>
                            <Link
                              href={tenantUrl('/staff-panel/testimonials')}
                              className="inline-flex items-center px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[11px] hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {t('Testimonial')}
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  setEditingRowId(null);
                                } else {
                                  setEditingRowId(g.id);
                                  setEditGradDate(String(g.graduation_date || '').slice(0, 10));
                                  setEditPreset(g.is_login_allowed ? (g.login_allowed_until ? '1_year' : 'unlimited') : 'disabled');
                                  setEditCustomDate(g.login_allowed_until ? String(g.login_allowed_until).slice(0, 10) : '');
                                  setEditRemarks(g.remarks || '');
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300 hover:border-primary hover:text-primary cursor-pointer"
                            >
                              <FiEdit2 className="w-3 h-3" />
                              <span>{t('Limit')}</span>
                            </button>
                            {isRemoving ? (
                              <span className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveGraduation(g.id)}
                                  className="px-2 py-1 rounded bg-secondary text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  {t('Confirm')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveId(null)}
                                  className="px-2 py-1 rounded border border-slate-300 text-[11px] cursor-pointer"
                                >
                                  {t('Cancel')}
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveId(g.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-secondary/30 text-secondary text-[11px] hover:bg-secondary/10 cursor-pointer"
                              >
                                <FiTrash2 className="w-3 h-3" />
                              </button>
                            )}
                          </td>
                        </tr>
                        {isEditing && (
                          <tr className="bg-slate-50/80 dark:bg-slate-800/40">
                            <td colSpan={5} className="p-3">
                              <div className="flex flex-wrap items-end gap-2.5 text-xs">
                                <div>
                                  <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">{t('Graduation Date')}</label>
                                  <input
                                    type="date"
                                    value={editGradDate}
                                    onChange={(e) => setEditGradDate(e.target.value)}
                                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">{t('Login Limit')}</label>
                                  <select
                                    value={editPreset}
                                    onChange={(e) => setEditPreset(e.target.value)}
                                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
                                  >
                                    {LOGIN_PRESETS.map((p) => (
                                      <option key={p.value} value={p.value}>{p.label}</option>
                                    ))}
                                  </select>
                                </div>
                                {editPreset === 'custom_date' && (
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">{t('Expiry Date')}</label>
                                    <input
                                      type="date"
                                      value={editCustomDate}
                                      onChange={(e) => setEditCustomDate(e.target.value)}
                                      className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                                    />
                                  </div>
                                )}
                                <div className="flex-1 min-w-[160px]">
                                  <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">{t('Remarks')}</label>
                                  <input
                                    type="text"
                                    value={editRemarks}
                                    onChange={(e) => setEditRemarks(e.target.value)}
                                    className="w-full px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                                  />
                                </div>
                                <button
                                  type="button"
                                  disabled={savingEdit}
                                  onClick={() => handleSaveInlineEdit(g)}
                                  className="px-3 py-1 rounded bg-primary text-white font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {savingEdit ? t('Saving...') : t('Save')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingRowId(null)}
                                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                                >
                                  {t('Cancel')}
                                </button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

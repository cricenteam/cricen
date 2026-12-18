'use client';
import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/staff/StudentFilterEmptyState';
import {
  FiRepeat,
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
  { value: '1_year', label: '1 Year Portal Access (For TC Download)' },
  { value: '6_months', label: '6 Months Portal Access' },
  { value: '3_months', label: '3 Months Portal Access' },
  { value: '1_month', label: '1 Month Portal Access' },
  { value: 'unlimited', label: 'Unlimited Portal Access' },
  { value: 'custom_date', label: 'Custom Expiry Date' },
  { value: 'disabled', label: 'Disable Portal Login Immediately' },
];

export default function StudentTransferredPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [activeTab, setActiveTab] = useState<'registry' | 'mark'>('registry');
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ total_exits: 0, active_access_count: 0, locked_access_count: 0 });
  const [academicConfig, setAcademicConfig] = useState<any>(null);
  const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
  const [searchTerm, setSearchTerm] = useState('');
  const [loginFilter, setLoginFilter] = useState('all');

  const [editingRowId, setEditingRowId] = useState<number | null>(null);
  const [editPreset, setEditPreset] = useState('1_year');
  const [editCustomDate, setEditCustomDate] = useState('');
  const [editExitDate, setEditExitDate] = useState('');
  const [editDestination, setEditDestination] = useState('');
  const [editReason, setEditReason] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmRestoreId, setConfirmRestoreId] = useState<number | null>(null);

  const [hasFiltered, setHasFiltered] = useState(false);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [exitDate, setExitDate] = useState(new Date().toISOString().slice(0, 10));
  const [loginPreset, setLoginPreset] = useState('1_year');
  const [customExpiryDate, setCustomExpiryDate] = useState('');
  const [destinationInstitution, setDestinationInstitution] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      if (loginFilter !== 'all') params.set('login_status', loginFilter);
      const res = await fetch(getApiEndpoint(`staff/panel/student-transferred?${params.toString()}`));
      const data = await res.json();
      if (res.ok && data.success) {
        setRecords(data.payload?.exits || []);
        setStats(data.payload?.stats || { total_exits: 0, active_access_count: 0, locked_access_count: 0 });
        if (data.academicConfig || data.payload?.academicConfig) {
          setAcademicConfig(data.academicConfig || data.payload.academicConfig);
        }
        if (data.permissions || data.payload?.permissions) {
          setPermissions(data.permissions || data.payload.permissions);
        }
      } else {
        toast.error(data.error || 'Failed to load transferred students.');
      }
    } catch {
      toast.error('Network error loading transferred students.');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, loginFilter, getApiEndpoint]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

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

  const handleMarkTransferred = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      toast.error('Select at least one student to mark as transferred.');
      return;
    }
    if (loginPreset === 'custom_date' && !customExpiryDate) {
      toast.error('Select a custom login expiry date.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('staff/panel/student-transferred'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_ids: selectedIds,
          exit_date: exitDate,
          login_duration_preset: loginPreset,
          login_allowed_until: loginPreset === 'custom_date' ? customExpiryDate : null,
          is_login_allowed: loginPreset !== 'disabled',
          destination_institution: destinationInstitution.trim(),
          reason: reason.trim() || 'Transferred to another institution',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || 'Students marked as transferred.');
        setSelectedIds([]);
        setDestinationInstitution('');
        setReason('');
        setActiveTab('registry');
        loadRecords();
      } else {
        toast.error(data.error || 'Failed to mark transferred students.');
      }
    } catch {
      toast.error('Network error saving transferred records.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveInlineEdit = async (rec: any) => {
    if (editPreset === 'custom_date' && !editCustomDate) {
      toast.error('Choose an expiry date.');
      return;
    }
    setSavingEdit(true);
    try {
      const res = await fetch(getApiEndpoint('staff/panel/student-transferred'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: rec.id,
          exit_date: editExitDate || rec.exit_date,
          destination_institution: editDestination,
          login_duration_preset: editPreset,
          login_allowed_until: editPreset === 'custom_date' ? editCustomDate : null,
          is_login_allowed: editPreset !== 'disabled',
          reason: editReason,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || 'Transfer record updated.');
        setEditingRowId(null);
        loadRecords();
      } else {
        toast.error(data.error || 'Failed to update transfer record.');
      }
    } catch {
      toast.error('Error updating transfer record.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRestoreStudent = async (id: number) => {
    try {
      const res = await fetch(getApiEndpoint(`staff/panel/student-transferred?id=${id}`), { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || 'Student restored to active enrollment.');
        setConfirmRestoreId(null);
        loadRecords();
      } else {
        toast.error(data.error || 'Failed to restore student.');
      }
    } catch {
      toast.error('Network error restoring student.');
    }
  };

  const cfg = academicConfig || { use_department: false, use_class: true, use_session: true, use_semester: false };

  return (
    <div className="w-full space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FiRepeat className="w-4 h-4 text-primary" />
            <h1 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              {t('Transferred Students & TC Portal Access')}
            </h1>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {t('Manage transferred students, destination institutions, Transfer Certificate (TC) download eligibility, and portal login duration limits.')}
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
            {t('Transferred Registry')} ({stats.total_exits || 0})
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
              <span>{t('Record Transfer')}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{t('Total Transferred')}</span>
          <p className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-0.5">{stats.total_exits || 0}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-secondary dark:text-secondary-light">{t('Active Login Window')}</span>
          <p className="text-xl font-bold font-mono text-secondary mt-0.5">{stats.active_access_count || 0}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-primary">{t('Expired / Locked')}</span>
          <p className="text-xl font-bold font-mono text-primary mt-0.5">{stats.locked_access_count || 0}</p>
        </div>
      </div>

      {activeTab === 'registry' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <FiSearch className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t('Search name, reg no, destination...')}
                  className="pl-8 pr-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
              <select
                value={loginFilter}
                onChange={(e) => setLoginFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="all">{t('All Login States')}</option>
                <option value="active">{t('Active Login Window')}</option>
                <option value="expired">{t('Expired Window')}</option>
                <option value="disabled">{t('Login Disabled')}</option>
              </select>
            </div>
            <button
              type="button"
              onClick={loadRecords}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{t('Refresh')}</span>
            </button>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400">{t('Loading transferred students...')}</div>
          ) : records.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">{t('No transferred student records found.')}</div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
              <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                  <tr>
                    <th className="px-3 py-2.5">{t('Student')}</th>
                    <th className="px-3 py-2.5">{t('Last Academic Scope')}</th>
                    <th className="px-3 py-2.5">{t('Transfer & Destination')}</th>
                    <th className="px-3 py-2.5">{t('Portal Login Allowance')}</th>
                    <th className="px-3 py-2.5 text-right">{t('Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {records.map((rec: any) => {
                    const isEditing = editingRowId === rec.id;
                    const isConfirming = confirmRestoreId === rec.id;
                    const scopeParts = [
                      cfg.use_department ? rec.department_name : null,
                      cfg.use_class ? rec.class_name : null,
                      cfg.use_session ? rec.session_name : null,
                      cfg.use_semester ? rec.semester_name : null,
                    ].filter(Boolean);

                    return (
                      <React.Fragment key={rec.id}>
                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-slate-900 dark:text-white">{rec.student_name}</p>
                            <p className="text-[11px] font-mono text-slate-500">
                              {rec.registration_no}{rec.roll_no ? ` • Roll ${rec.roll_no}` : ''}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-[11px] text-slate-600 dark:text-slate-400">
                            {scopeParts.join(' • ') || '—'}
                          </td>
                          <td className="px-3 py-2.5 text-[11px]">
                            <p className="font-mono text-slate-800 dark:text-slate-200">{String(rec.exit_date || '').slice(0, 10)}</p>
                            <p className="text-slate-600 dark:text-slate-300 font-medium">{rec.destination_institution || rec.reason || '—'}</p>
                            <div className="flex flex-wrap gap-1 mt-0.5">
                              {rec.tc_number && <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-primary/10 text-primary">TC #{rec.tc_number}</span>}
                              {rec.testimonial_no && <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-secondary/10 text-secondary">Test #{rec.testimonial_no}</span>}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-col gap-0.5">
                              {rec.login_access_active ? (
                                <span className="inline-flex items-center gap-1 w-fit px-2 py-0.5 rounded text-[10px] font-semibold bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20">
                                  <FiCheckCircle className="w-3 h-3" /> {t('Active')} ({rec.login_limit_label || 'Limited'})
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 w-fit px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20">
                                  <FiLock className="w-3 h-3" /> {rec.is_login_allowed ? t('Expired') : t('Disabled')}
                                </span>
                              )}
                              {rec.login_allowed_until && rec.is_login_allowed && (
                                <span className="text-[10px] font-mono text-slate-500 flex items-center gap-1">
                                  <FiClock className="w-2.5 h-2.5" /> {t('Until')}: {new Date(rec.login_allowed_until).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                            <Link
                              href={tenantUrl('/staff-panel/tc')}
                              className="inline-flex items-center px-2 py-1 rounded text-[11px] font-medium border border-primary/30 text-primary hover:bg-primary/10"
                            >
                              {t('TC')}
                            </Link>
                            <Link
                              href={tenantUrl('/staff-panel/testimonials')}
                              className="inline-flex items-center px-2 py-1 rounded text-[11px] font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {t('Testimonial')}
                            </Link>
                            {permissions.canEdit !== false && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditing) {
                                    setEditingRowId(null);
                                  } else {
                                    setEditingRowId(rec.id);
                                    setEditExitDate(String(rec.exit_date || '').slice(0, 10));
                                    setEditDestination(rec.destination_institution || '');
                                    setEditPreset(rec.is_login_allowed === false ? 'disabled' : '1_year');
                                    setEditCustomDate(rec.login_allowed_until ? String(rec.login_allowed_until).slice(0, 10) : '');
                                    setEditReason(rec.reason || '');
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border border-primary/30 text-primary hover:bg-primary/10 cursor-pointer"
                              >
                                <FiEdit2 className="w-3 h-3" />
                                <span>{isEditing ? t('Close') : t('Edit Access')}</span>
                              </button>
                            )}
                            {permissions.canDelete !== false && (
                              isConfirming ? (
                                <span className="inline-flex items-center gap-1">
                                  <button type="button" onClick={() => handleRestoreStudent(rec.id)} className="px-2 py-1 rounded text-[11px] font-semibold bg-primary text-white cursor-pointer">
                                    {t('Confirm Restore')}
                                  </button>
                                  <button type="button" onClick={() => setConfirmRestoreId(null)} className="px-2 py-1 rounded text-[11px] border border-slate-200 dark:border-slate-700 cursor-pointer">
                                    {t('Cancel')}
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmRestoreId(rec.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border border-secondary/30 text-secondary hover:bg-secondary/10 cursor-pointer"
                                >
                                  <FiTrash2 className="w-3 h-3" />
                                  <span>{t('Restore')}</span>
                                </button>
                              )
                            )}
                          </td>
                        </tr>
                        {isEditing && (
                          <tr className="bg-slate-50/90 dark:bg-slate-800/40">
                            <td colSpan={5} className="p-3 border-t border-slate-200 dark:border-slate-700">
                              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
                                <div>
                                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">{t('Transfer Date')}</label>
                                  <input type="date" value={editExitDate} onChange={(e) => setEditExitDate(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">{t('Destination')}</label>
                                  <input type="text" value={editDestination} onChange={(e) => setEditDestination(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">{t('Portal Login Allowance')}</label>
                                  <select value={editPreset} onChange={(e) => setEditPreset(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                                    {LOGIN_PRESETS.map((p) => (<option key={p.value} value={p.value}>{p.label}</option>))}
                                  </select>
                                </div>
                                {editPreset === 'custom_date' && (
                                  <div>
                                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">{t('Custom Expiry')}</label>
                                    <input type="date" value={editCustomDate} onChange={(e) => setEditCustomDate(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                                  </div>
                                )}
                                <div className={editPreset === 'custom_date' ? '' : 'md:col-span-2'}>
                                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">{t('Reason / Remarks')}</label>
                                  <div className="flex gap-2">
                                    <input type="text" value={editReason} onChange={(e) => setEditReason(e.target.value)} className="flex-1 px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                                    <button type="button" disabled={savingEdit} onClick={() => handleSaveInlineEdit(rec)} className="px-3 py-1.5 rounded bg-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
                                      {savingEdit ? t('Saving...') : t('Save')}
                                    </button>
                                  </div>
                                </div>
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
      ) : (
        <div className="space-y-4">
          <StudentFilterBar
            onFilter={handleLoadCandidates}
            onReset={() => { setHasFiltered(false); setCandidates([]); setSelectedIds([]); }}
            onConfigLoaded={setAcademicConfig}
            loading={loadingCandidates}
            title={t('Select Students to Mark as Transferred')}
            description={t('Only transferred students are eligible to receive or download Transfer Certificates (TC)')}
          />

          {!hasFiltered ? (
            <StudentFilterEmptyState
              title={t('Filter Students to Record Transfer')}
              description={t('Choose academic filters above and click View Data to mark students as transferred.')}
            />
          ) : (
            <form onSubmit={handleMarkTransferred} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded p-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">{t('Transfer Date')}</label>
                  <input type="date" value={exitDate} onChange={(e) => setExitDate(e.target.value)} required className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">{t('Destination Institution')}</label>
                  <input type="text" value={destinationInstitution} onChange={(e) => setDestinationInstitution(e.target.value)} placeholder="New school / college" className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">{t('Portal Login Allowance')}</label>
                  <select value={loginPreset} onChange={(e) => setLoginPreset(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    {LOGIN_PRESETS.map((p) => (<option key={p.value} value={p.value}>{p.label}</option>))}
                  </select>
                </div>
                {loginPreset === 'custom_date' ? (
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">{t('Custom Expiry Date')}</label>
                    <input type="date" value={customExpiryDate} onChange={(e) => setCustomExpiryDate(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                  </div>
                ) : (
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">{t('Transfer Reason')}</label>
                    <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Guardian relocation / transfer" className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {candidates.length} {t('students loaded')} — <span className="text-primary">{selectedIds.length} {t('selected')}</span>
                </span>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setSelectedIds(candidates.map((c) => Number(c.id)))} className="px-2.5 py-1 text-[11px] font-semibold rounded border border-slate-200 dark:border-slate-700 cursor-pointer">
                    {t('Select All')}
                  </button>
                  <button type="button" onClick={() => setSelectedIds([])} className="px-2.5 py-1 text-[11px] font-semibold rounded border border-slate-200 dark:border-slate-700 cursor-pointer">
                    {t('Clear')}
                  </button>
                  <button type="submit" disabled={submitting || selectedIds.length === 0} className="px-3.5 py-1.5 text-xs font-semibold rounded bg-primary text-white hover:bg-primary-dark cursor-pointer disabled:opacity-50">
                    {submitting ? t('Saving...') : `${t('Mark Transferred')} (${selectedIds.length})`}
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded max-h-96">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500">
                    <tr>
                      <th className="px-3 py-2 w-8"></th>
                      <th className="px-3 py-2">{t('Reg No')}</th>
                      <th className="px-3 py-2">{t('Roll')}</th>
                      <th className="px-3 py-2">{t('Student Name')}</th>
                      <th className="px-3 py-2">{t('Cohort')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {candidates.map((s: any) => {
                      const checked = selectedIds.includes(Number(s.id));
                      return (
                        <tr
                          key={s.id}
                          onClick={() => {
                            const id = Number(s.id);
                            setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
                          }}
                          className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 ${checked ? 'bg-primary/5' : ''}`}
                        >
                          <td className="px-3 py-2"><input type="checkbox" checked={checked} onChange={() => {}} /></td>
                          <td className="px-3 py-2 font-mono">{s.registration_no}</td>
                          <td className="px-3 py-2 font-mono">{s.roll_no || '—'}</td>
                          <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">{s.name || '—'}</td>
                          <td className="px-3 py-2 text-[11px] text-slate-500">
                            {[s.department_name, s.class_name, s.session_name, s.semester_name].filter(Boolean).join(' • ') || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

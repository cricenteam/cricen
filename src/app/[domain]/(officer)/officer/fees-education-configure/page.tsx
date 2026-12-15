'use client';
import React, { useState, useEffect, useMemo } from 'react';
import { useParams } from 'next/navigation';
import TenantLoader from 'src/component/tenant/TenantLoader';
import {
  FiDollarSign,
  FiPlus,
  FiSearch,
  FiEdit2,
  FiTrash2,
  FiCheckCircle,
  FiAlertCircle,
  FiRefreshCw,
  FiX,
  FiLayers,
  FiTag,
  FiZap,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

const DEFAULT_CFG = {
  use_department: false,
  use_session: true,
  use_semester: false,
  use_class: true,
  use_section: true,
  labels: {
    department: 'Department',
    session: 'Session',
    semester: 'Semester',
    class: 'Class',
    section: 'Section',
  },
};

export default function OfficerFeesEducationConfigurePage() {
  const { t: __t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';

  const [fees, setFees] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>({
    academicConfig: DEFAULT_CFG,
    departments: [],
    classes: [],
    sections: [],
    sessions: [],
    semesters: [],
    feeTypes: [],
    feeTypeRecords: [],
    frequencies: [],
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [syncingAuto, setSyncingAuto] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<any>(null);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filterDepartment, setFilterDepartment] = useState<string>('all');
  const [filterClass, setFilterClass] = useState<string>('all');
  const [filterSession, setFilterSession] = useState<string>('all');
  const [filterSemester, setFilterSemester] = useState<string>('all');
  const [filterFeeType, setFilterFeeType] = useState<string>('all');
  const [filterApplyMode, setFilterApplyMode] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  const [showRuleForm, setShowRuleForm] = useState<boolean>(false);
  const [editingFee, setEditingFee] = useState<any>(null);
  const [formData, setFormData] = useState<any>({
    department_id: '',
    class_id: '',
    section_id: '',
    session_id: '',
    semester_id: '',
    fee_title: '',
    fee_type_id: '',
    fee_type: 'tuition',
    frequency: 'monthly',
    amount: '',
    late_fee: '0',
    due_day_of_month: '10',
    apply_mode: 'manual',
    apply_from: '',
    last_day: '',
    description: '',
    status: 'active',
  });

  const [showFeeTypePanel, setShowFeeTypePanel] = useState<boolean>(false);
  const [typeForm, setTypeForm] = useState<any>({
    name: '',
    code: '',
    description: '',
    is_recurring: true,
    status: 'active',
  });
  const [savingType, setSavingType] = useState<boolean>(false);

  const cfg = meta.academicConfig || DEFAULT_CFG;
  const labels = cfg.labels || DEFAULT_CFG.labels;

  const showFeedback = (type: string, message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = async () => {
    if (!domain) return;
    setLoading(true);
    try {
      const [metaRes, feesRes] = await Promise.all([
        fetch(`/api/${domain}/fees/education/meta`),
        fetch(`/api/${domain}/fees/education`),
      ]);
      if (metaRes.ok) {
        const metaJson = await metaRes.json();
        if (metaJson.success) {
          setMeta({
            academicConfig: metaJson.academicConfig || DEFAULT_CFG,
            departments: metaJson.departments || [],
            classes: metaJson.classes || [],
            sections: metaJson.sections || [],
            sessions: metaJson.sessions || [],
            semesters: metaJson.semesters || [],
            feeTypes: metaJson.feeTypes || [],
            feeTypeRecords: metaJson.feeTypeRecords || [],
            frequencies: metaJson.frequencies || [],
          });
        }
      }
      if (feesRes.ok) {
        const feesJson = await feesRes.json();
        if (feesJson.success) {
          setFees(feesJson.data || []);
        }
      }
    } catch (err) {
      console.error('Error loading fee configuration data:', err);
      showFeedback('error', 'Network error loading fee configuration data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (domain) loadData();
  }, [domain]);

  const activeFeeTypes = useMemo(
    () => (meta.feeTypeRecords || []).filter((t: any) => t.status === 'active'),
    [meta.feeTypeRecords]
  );

  const openRuleForm = (fee: any = null) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (fee) {
      setEditingFee(fee);
      setFormData({
        department_id: fee.department_id ? String(fee.department_id) : '',
        class_id: fee.class_id ? String(fee.class_id) : '',
        section_id: fee.section_id ? String(fee.section_id) : '',
        session_id: fee.session_id ? String(fee.session_id) : '',
        semester_id: fee.semester_id ? String(fee.semester_id) : '',
        fee_title: fee.fee_title || '',
        fee_type_id: fee.fee_type_id ? String(fee.fee_type_id) : '',
        fee_type: fee.fee_type || 'tuition',
        frequency: fee.frequency || 'monthly',
        amount: fee.amount || '',
        late_fee: fee.late_fee ?? '0',
        due_day_of_month: fee.due_day_of_month || '10',
        apply_mode: fee.apply_mode || 'manual',
        apply_from: fee.apply_from ? String(fee.apply_from).slice(0, 10) : '',
        last_day: fee.last_day ? String(fee.last_day).slice(0, 10) : '',
        description: fee.description || '',
        status: fee.status || 'active',
      });
    } else {
      const firstActiveType = activeFeeTypes[0];
      setEditingFee(null);
      setFormData({
        department_id: '',
        class_id: '',
        section_id: '',
        session_id: cfg.use_session ? (meta.sessions[0]?.id ? String(meta.sessions[0].id) : '') : '',
        semester_id: '',
        fee_title: '',
        fee_type_id: firstActiveType ? String(firstActiveType.id) : '',
        fee_type: firstActiveType ? firstActiveType.code : 'tuition',
        frequency: 'monthly',
        amount: '',
        late_fee: '0',
        due_day_of_month: '10',
        apply_mode: 'manual',
        apply_from: todayIso,
        last_day: '',
        description: '',
        status: 'active',
      });
    }
    setShowRuleForm(true);
  };

  const closeRuleForm = () => {
    setShowRuleForm(false);
    setEditingFee(null);
  };

  const handleSubmitRule = async (e: any) => {
    e.preventDefault();
    if (!formData.fee_title.trim()) {
      showFeedback('error', 'Please enter a fee title.');
      return;
    }
    if (formData.amount === '' || parseFloat(formData.amount) < 0) {
      showFeedback('error', 'Please enter a valid fee amount.');
      return;
    }
    if (formData.apply_mode === 'auto' && !formData.apply_from) {
      showFeedback('error', 'Please choose the Apply From trigger date for automatic fee rules.');
      return;
    }
    if (formData.apply_from && formData.last_day && formData.last_day < formData.apply_from) {
      showFeedback('error', 'Last Day cannot be earlier than Apply From date.');
      return;
    }

    setSaving(true);
    try {
      const url = `/api/${domain}/fees/education`;
      const method = editingFee ? 'PUT' : 'POST';
      const payload = editingFee ? { ...formData, id: editingFee.id } : formData;
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const resJson = await res.json();
      if (res.ok && resJson.success) {
        showFeedback('success', resJson.message || 'Fee rule saved successfully.');
        closeRuleForm();
        loadData();
      } else {
        showFeedback('error', resJson.error || 'Failed to save fee rule.');
      }
    } catch (err) {
      console.error('Error saving fee rule:', err);
      showFeedback('error', 'Network error occurred while saving.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateFeeType = async (e: any) => {
    e.preventDefault();
    if (!typeForm.name.trim()) {
      showFeedback('error', 'Fee type name is required.');
      return;
    }
    setSavingType(true);
    try {
      const res = await fetch(`/api/${domain}/fees/education`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resource: 'fee_type',
          ...typeForm,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showFeedback('success', json.message || 'Fee type created.');
        setTypeForm({ name: '', code: '', description: '', is_recurring: true, status: 'active' });
        loadData();
      } else {
        showFeedback('error', json.error || 'Failed to create fee type.');
      }
    } catch {
      showFeedback('error', 'Network error creating fee type.');
    } finally {
      setSavingType(false);
    }
  };

  const handleToggleFeeTypeStatus = async (ft: any) => {
    const nextStatus = ft.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await fetch(`/api/${domain}/fees/education`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource: 'fee_type', id: ft.id, status: nextStatus }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showFeedback('success', `Fee type "${ft.name}" is now ${nextStatus}.`);
        loadData();
      } else {
        showFeedback('error', json.error || 'Failed to update fee type.');
      }
    } catch {
      showFeedback('error', 'Network error updating fee type.');
    }
  };

  const handleDeleteFeeType = async (id: number) => {
    try {
      const res = await fetch(`/api/${domain}/fees/education?resource=fee_type&id=${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (res.ok && json.success) {
        showFeedback('success', json.message || 'Fee type removed.');
        loadData();
      } else {
        showFeedback('error', json.error || 'Failed to delete fee type.');
      }
    } catch {
      showFeedback('error', 'Network error deleting fee type.');
    }
  };

  const handleRunAutoTrigger = async () => {
    setSyncingAuto(true);
    try {
      const res = await fetch(`/api/${domain}/fees/education/make-due`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'run_auto_apply' }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showFeedback('success', json.message || 'Automatic fee rules synchronized.');
        loadData();
      } else {
        showFeedback('error', json.error || 'Failed to trigger automatic rules.');
      }
    } catch {
      showFeedback('error', 'Network error running automatic fee rules.');
    } finally {
      setSyncingAuto(false);
    }
  };

  const handleDelete = async (id: any) => {
    try {
      const res = await fetch(`/api/${domain}/fees/education?id=${id}`, { method: 'DELETE' });
      const resJson = await res.json();
      if (res.ok && resJson.success) {
        showFeedback('success', resJson.message || 'Fee rule removed.');
        loadData();
      } else {
        showFeedback('error', resJson.error || 'Failed to delete.');
      }
    } catch {
      showFeedback('error', 'Network error deleting fee structure.');
    }
  };

  const handleToggleStatus = async (fee: any) => {
    const nextStatus = fee.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await fetch(`/api/${domain}/fees/education`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: fee.id, status: nextStatus }),
      });
      const resJson = await res.json();
      if (res.ok && resJson.success) {
        showFeedback('success', `Status updated to ${nextStatus}.`);
        loadData();
      } else {
        showFeedback('error', resJson.error || 'Failed to update status.');
      }
    } catch {
      showFeedback('error', 'Network error toggling status.');
    }
  };

  const filteredSectionsForForm = useMemo(() => {
    return (meta.sections || []).filter((sec: any) => {
      if (formData.class_id && sec.class_id && String(sec.class_id) !== String(formData.class_id)) return false;
      if (formData.department_id && sec.department_id && String(sec.department_id) !== String(formData.department_id)) return false;
      return true;
    });
  }, [meta.sections, formData.class_id, formData.department_id]);

  const filteredFees = fees.filter((f: any) => {
    const q = searchTerm.toLowerCase();
    const matchSearch =
      !searchTerm ||
      f.fee_title?.toLowerCase().includes(q) ||
      f.class_name?.toLowerCase().includes(q) ||
      f.department_name?.toLowerCase().includes(q) ||
      f.semester_name?.toLowerCase().includes(q) ||
      f.session_name?.toLowerCase().includes(q) ||
      f.fee_type_name?.toLowerCase().includes(q) ||
      f.fee_type?.toLowerCase().includes(q);
    const matchDept = filterDepartment === 'all' || String(f.department_id || '') === String(filterDepartment);
    const matchClass = filterClass === 'all' || String(f.class_id || '') === String(filterClass);
    const matchSession = filterSession === 'all' || String(f.session_id || '') === String(filterSession);
    const matchSemester = filterSemester === 'all' || String(f.semester_id || '') === String(filterSemester);
    const matchType = filterFeeType === 'all' || f.fee_type === filterFeeType;
    const matchMode = filterApplyMode === 'all' || (f.apply_mode || 'manual') === filterApplyMode;
    const matchStatus = selectedStatus === 'all' || f.status === selectedStatus;
    return matchSearch && matchDept && matchClass && matchSession && matchSemester && matchType && matchMode && matchStatus;
  });

  const totalConfigs = fees.length;
  const activeConfigs = fees.filter((f: any) => f.status === 'active').length;
  const autoRulesCount = fees.filter((f: any) => f.apply_mode === 'auto' && f.status === 'active').length;
  const totalFeeTypesCount = activeFeeTypes.length;

  const formatScopeBadges = (fee: any) => {
    const tags: string[] = [];
    if (fee.department_name) tags.push(`${labels.department || 'Dept'}: ${fee.department_name}`);
    if (fee.session_name) tags.push(`${labels.session || 'Session'}: ${fee.session_name}`);
    if (fee.semester_name) tags.push(`${labels.semester || 'Semester'}: ${fee.semester_name}`);
    if (fee.class_name) tags.push(`${labels.class || 'Class'}: ${fee.class_name}`);
    if (fee.section_name) tags.push(`${labels.section || 'Section'}: ${fee.section_name}`);
    return tags;
  };

  return (
    <div className="w-full space-y-4">
      {feedback && (
        <div
          className={`px-3.5 py-2.5 rounded-lg border flex items-center justify-between text-xs font-semibold ${
            feedback.type === 'success'
              ? 'bg-primary/10 text-primary border-primary/30'
              : 'bg-secondary/10 text-secondary border-secondary/30'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? <FiCheckCircle className="text-sm" /> : <FiAlertCircle className="text-sm" />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <FiX />
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <FiDollarSign className="text-primary" /> {__t("Education Fees Configuration")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {__t("Define fee types and schedule manual or automatic fee rules by")}{' '}{labels.department}, {labels.class}, {labels.session}{", "}{__t("and")}{' '}{labels.semester}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleRunAutoTrigger}
            disabled={syncingAuto}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-secondary/30 bg-secondary/10 hover:bg-secondary/20 text-secondary text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <FiZap className={`text-sm ${syncingAuto ? 'animate-pulse' : ''}`} />
            <span>{syncingAuto ? 'Running...' : 'Trigger Auto Rules'}</span>
          </button>
          <button
            onClick={() => setShowFeeTypePanel((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer"
          >
            <FiTag className="text-sm text-primary" />
            <span>{showFeeTypePanel ? 'Hide Fee Types' : 'Fee Types'}</span>
          </button>
          <button
            onClick={() => (showRuleForm ? closeRuleForm() : openRuleForm())}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-colors shadow-xs cursor-pointer"
          >
            <FiPlus className="text-sm" /> {showRuleForm ? 'Close Rule Form' : 'Configure New Fee'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{__t("Total Fee Rules")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{totalConfigs}</span>
            <span className="text-[11px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">
              {activeConfigs} {__t("Active")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{__t("Automatic Rules")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary font-mono">{autoRulesCount}</span>
            <span className="text-[11px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">
              {__t("Auto-Triggered")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{__t("Fee Types Catalog")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{totalFeeTypesCount}</span>
            <span className="text-[11px] font-medium text-secondary bg-secondary/10 px-2 py-0.5 rounded-full">
              {__t("Categories")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{__t("Manual Rules")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
              {fees.filter((f: any) => (f.apply_mode || 'manual') === 'manual').length}
            </span>
            <span className="text-[11px] font-medium text-secondary bg-secondary/10 px-2 py-0.5 rounded-full">
              {__t("Batch Dispatch")}</span>
          </div>
        </div>
      </div>

      {showFeeTypePanel && (
        <div className="bg-white dark:bg-slate-900 border border-secondary/30 rounded-xl p-4 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FiTag className="text-secondary" /> {__t("Education Fee Types")}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {__t("Create or manage custom fee categories used when configuring academic fee rules.")}</p>
            </div>
            <button onClick={() => setShowFeeTypePanel(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer">
              <FiX className="text-base" />
            </button>
          </div>

          <form onSubmit={handleCreateFeeType} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                {__t("Type Name")}{' '}<span className="text-secondary">*</span>
              </label>
              <input
                type="text"
                value={typeForm.name}
                onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })}
                placeholder="e.g. Exam Lab Practical"
                className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Code (Optional)
              </label>
              <input
                type="text"
                value={typeForm.code}
                onChange={(e) => setTypeForm({ ...typeForm, code: e.target.value })}
                placeholder={__t("auto-generated")}
                className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                {__t("Description")}</label>
              <input
                type="text"
                value={typeForm.description}
                onChange={(e) => setTypeForm({ ...typeForm, description: e.target.value })}
                placeholder={__t("Optional note")}
                className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 py-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={typeForm.is_recurring}
                  onChange={(e) => setTypeForm({ ...typeForm, is_recurring: e.target.checked })}
                  className="accent-primary"
                />
                <span>{__t("Recurring Charge")}</span>
              </label>
            </div>
            <div>
              <button
                type="submit"
                disabled={savingType}
                className="w-full px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingType ? 'Adding...' : 'Add Fee Type'}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {(meta.feeTypeRecords || []).map((ft: any) => (
              <div
                key={ft.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">{ft.name}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                      {ft.code}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 truncate">
                    {ft.is_recurring ? 'Recurring' : 'One-Time / Ad-hoc'}
                    {ft.description ? ` • ${ft.description}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleFeeTypeStatus(ft)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase cursor-pointer ${
                      ft.status === 'active'
                        ? 'bg-primary/10 text-primary border border-primary/20'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                    }`}
                  >
                    {ft.status}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteFeeType(ft.id)}
                    className="p-1 rounded text-slate-400 hover:text-secondary cursor-pointer"
                    title={__t("Delete fee type")}
                  >
                    <FiTrash2 className="text-xs" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showRuleForm && (
        <div className="bg-white dark:bg-slate-900 border border-primary/30 rounded-xl p-4 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingFee ? 'Edit Education Fee Rule' : 'Configure New Education Fee Rule'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {__t("Leave any academic selector as \"All\" to share the fee across that dimension, or narrow down to a specific combination.")}</p>
            </div>
            <button onClick={closeRuleForm} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <FiX className="text-base" />
            </button>
          </div>

          <form onSubmit={handleSubmitRule} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {cfg.use_department && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    {labels.department || 'Department'}
                  </label>
                  <select
                    value={formData.department_id}
                    onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
                    className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                  >
                    <option value="">{__t("All")}{' '}{labels.department || 'Department'}s</option>
                    {meta.departments.map((d: any) => (
                      <option key={d.id} value={d.id}>
                        {d.department_name || d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {cfg.use_session && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    {labels.session || 'Session'}
                  </label>
                  <select
                    value={formData.session_id}
                    onChange={(e) => setFormData({ ...formData, session_id: e.target.value })}
                    className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                  >
                    <option value="">{__t("All")}{' '}{labels.session || 'Session'}s</option>
                    {meta.sessions.map((sess: any) => (
                      <option key={sess.id} value={sess.id}>
                        {sess.session_name || sess.name} {sess.is_current ? '(Active)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {cfg.use_semester && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    {labels.semester || 'Semester'}
                  </label>
                  <select
                    value={formData.semester_id}
                    onChange={(e) => setFormData({ ...formData, semester_id: e.target.value })}
                    className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                  >
                    <option value="">{__t("All")}{' '}{labels.semester || 'Semester'}s</option>
                    {meta.semesters.map((sem: any) => (
                      <option key={sem.id} value={sem.id}>
                        {sem.semester_name || sem.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {cfg.use_class && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    {labels.class || 'Class'}
                  </label>
                  <select
                    value={formData.class_id}
                    onChange={(e) => setFormData({ ...formData, class_id: e.target.value, section_id: '' })}
                    className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                  >
                    <option value="">{__t("All")}{' '}{labels.class || 'Class'}{__t("es")}</option>
                    {meta.classes.map((cls: any) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.class_name || cls.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {cfg.use_section && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    {labels.section || 'Section'}
                  </label>
                  <select
                    value={formData.section_id}
                    onChange={(e) => setFormData({ ...formData, section_id: e.target.value })}
                    className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                  >
                    <option value="">{__t("All")}{' '}{labels.section || 'Section'}s</option>
                    {filteredSectionsForForm.map((sec: any) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.section_name || sec.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  {__t("Fee Type")}{' '}<span className="text-secondary">*</span>
                </label>
                <select
                  value={formData.fee_type_id || ''}
                  onChange={(e) => {
                    const selected = activeFeeTypes.find((ft: any) => String(ft.id) === e.target.value);
                    setFormData({
                      ...formData,
                      fee_type_id: e.target.value,
                      fee_type: selected?.code || formData.fee_type,
                    });
                  }}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                >
                  <option value="">{__t("Select Fee Type")}</option>
                  {activeFeeTypes.map((t: any) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  {__t("Fee Title")}{' '}<span className="text-secondary">*</span>
                </label>
                <input
                  type="text"
                  value={formData.fee_title}
                  onChange={(e) => setFormData({ ...formData, fee_title: e.target.value })}
                  placeholder="e.g. Fall Semester Tuition Fee"
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  {__t("Frequency")}</label>
                <select
                  value={formData.frequency}
                  onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                >
                  {meta.frequencies.map((freq: any) => (
                    <option key={freq.id} value={freq.id}>
                      {freq.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Amount (৳) <span className="text-secondary">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  {__t("Application Mode")}{' '}<span className="text-secondary">*</span>
                </label>
                <select
                  value={formData.apply_mode}
                  onChange={(e) => setFormData({ ...formData, apply_mode: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                >
                  <option value="manual">{__t("Manual Dispatch")}</option>
                  <option value="auto">{__t("Automatic Trigger")}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Apply From (Trigger Day) {formData.apply_mode === 'auto' ? <span className="text-secondary">*</span> : ''}
                </label>
                <input
                  type="date"
                  required={formData.apply_mode === 'auto'}
                  value={formData.apply_from}
                  onChange={(e) => setFormData({ ...formData, apply_from: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Last Day (Final Deadline)
                </label>
                <input
                  type="date"
                  value={formData.last_day}
                  onChange={(e) => setFormData({ ...formData, last_day: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Late Fine (৳)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.late_fee}
                  onChange={(e) => setFormData({ ...formData, late_fee: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  {__t("Rule Status")}</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                >
                  <option value="active">{__t("Active")}</option>
                  <option value="inactive">{__t("Inactive")}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  {__t("Fallback Due Day of Month")}</label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={formData.due_day_of_month}
                  onChange={(e) => setFormData({ ...formData, due_day_of_month: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  {__t("Description / Remarks")}</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder={__t("Optional billing instructions or remarks")}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={closeRuleForm}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {__t("Cancel")}</button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 flex items-center justify-center min-w-[130px]"
              >
                {saving ? <div className="loader loader-sm loader-white" /> : editingFee ? 'Save Changes' : 'Create Fee Rule'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="relative flex-1 max-w-xs">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary"
              placeholder={__t("Search title, type, scope...")}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {cfg.use_department && (
              <select
                value={filterDepartment}
                onChange={(e) => setFilterDepartment(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">{__t("All")}{' '}{labels.department || 'Dept'}s</option>
                {meta.departments.map((d: any) => (
                  <option key={d.id} value={d.id}>
                    {d.department_name || d.name}
                  </option>
                ))}
              </select>
            )}

            {cfg.use_session && (
              <select
                value={filterSession}
                onChange={(e) => setFilterSession(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">{__t("All")}{' '}{labels.session || 'Session'}s</option>
                {meta.sessions.map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.session_name || s.name}
                  </option>
                ))}
              </select>
            )}

            {cfg.use_semester && (
              <select
                value={filterSemester}
                onChange={(e) => setFilterSemester(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">{__t("All")}{' '}{labels.semester || 'Semester'}s</option>
                {meta.semesters.map((sem: any) => (
                  <option key={sem.id} value={sem.id}>
                    {sem.semester_name || sem.name}
                  </option>
                ))}
              </select>
            )}

            {cfg.use_class && (
              <select
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">{__t("All")}{' '}{labels.class || 'Class'}{__t("es")}</option>
                {meta.classes.map((cls: any) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.class_name || cls.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={filterFeeType}
              onChange={(e) => setFilterFeeType(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">{__t("All Fee Types")}</option>
              {(meta.feeTypeRecords || []).map((t: any) => (
                <option key={t.id} value={t.code}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              value={filterApplyMode}
              onChange={(e) => setFilterApplyMode(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">{__t("All Modes")}</option>
              <option value="manual">{__t("Manual")}</option>
              <option value="auto">{__t("Automatic")}</option>
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">{__t("All Status")}</option>
              <option value="active">{__t("Active")}</option>
              <option value="inactive">{__t("Inactive")}</option>
            </select>

            <button
              onClick={loadData}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
              title={__t("Refresh")}
            >
              <FiRefreshCw className={`text-xs ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <TenantLoader fullScreen={false} />
        ) : filteredFees.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            <FiLayers className="text-2xl text-slate-300 mx-auto mb-1.5" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{__t("No education fee rules found")}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {__t("Click \"Configure New Fee\" above to define rules across departments, classes, sessions, or semesters.")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-3">{__t("Fee Title & Type")}</th>
                  <th className="py-2.5 px-3">{__t("Academic Scope")}</th>
                  <th className="py-2.5 px-3">{__t("Mode & Trigger Window")}</th>
                  <th className="py-2.5 px-3">{__t("Frequency")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Amount")}</th>
                  <th className="py-2.5 px-3 text-center">{__t("Status")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                {filteredFees.map((fee: any) => {
                  const scopeTags = formatScopeBadges(fee);
                  const isAuto = fee.apply_mode === 'auto';
                  return (
                    <tr key={fee.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>{fee.fee_title}</span>
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {fee.fee_type_name || fee.fee_type}
                          </span>
                        </div>
                        {fee.description && (
                          <p className="text-[11px] text-slate-400 font-normal mt-0.5 line-clamp-1">{fee.description}</p>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap gap-1">
                          {scopeTags.length > 0 ? (
                            scopeTags.map((tag, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20"
                              >
                                {tag}
                              </span>
                            ))
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              All Students (Global)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="space-y-0.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              isAuto
                                ? 'bg-primary/10 text-primary border border-primary/20'
                                : 'bg-secondary/10 text-secondary border border-secondary/20'
                            }`}
                          >
                            {isAuto ? <FiZap className="text-[10px]" /> : null}
                            {isAuto ? 'Automatic' : 'Manual'}
                          </span>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {__t("From")}{":"}{' '}{fee.apply_from ? String(fee.apply_from).slice(0, 10) : 'Anytime'} {"• "}{__t("Last")}{":"}{' '}{fee.last_day ? String(fee.last_day).slice(0, 10) : `${fee.due_day_of_month || 10}th`}
                          </div>
                          {fee.last_applied_cycle && (
                            <div className="text-[10px] text-primary font-medium">
                              {__t("Triggered")}{":"}{' '}{fee.last_applied_cycle} ({fee.generated_dues_count || 0})
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 capitalize">
                        {fee.frequency}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        <span className="font-bold text-slate-900 dark:text-white block">
                          ৳{parseFloat(fee.amount).toFixed(2)}
                        </span>
                        {parseFloat(fee.late_fee || 0) > 0 && (
                          <span className="text-[10px] text-secondary font-medium">
                            +৳{parseFloat(fee.late_fee).toFixed(2)} {__t("late")}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => handleToggleStatus(fee)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase cursor-pointer transition-all ${
                            fee.status === 'active'
                              ? 'bg-primary/10 text-primary border border-primary/20'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700'
                          }`}
                          title={__t("Click to toggle status")}
                        >
                          {fee.status === 'active' ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openRuleForm(fee)}
                            className="p-1.5 rounded-lg text-slate-600 hover:text-primary hover:bg-primary/10 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title={__t("Edit Rule")}
                          >
                            <FiEdit2 className="text-xs" />
                          </button>
                          <button
                            onClick={() => handleDelete(fee.id)}
                            className="p-1.5 rounded-lg text-slate-600 hover:text-secondary hover:bg-secondary/10 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title={__t("Delete Rule")}
                          >
                            <FiTrash2 className="text-xs" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

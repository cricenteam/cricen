'use client';
import React, { useState, useEffect, useMemo } from 'react';
import { useParams } from 'next/navigation';
import TenantLoader from 'src/component/tenant/TenantLoader';
import {
  FiDollarSign,
  FiSend,
  FiUsers,
  FiAlertCircle,
  FiCheckCircle,
  FiInfo,
  FiX,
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

function computeSuggestedCycle(rule: any): string {
  const now = new Date();
  const monthYear = now.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  if (!rule) return monthYear;
  const freq = String(rule.frequency || 'monthly').toLowerCase();
  if (freq === 'monthly') return monthYear;
  if (freq === 'quarterly') {
    const q = Math.floor(now.getMonth() / 3) + 1;
    return `Q${q} ${now.getFullYear()}`;
  }
  if (freq === 'term') {
    if (rule.semester_name) {
      return rule.session_name ? `${rule.semester_name} (${rule.session_name})` : rule.semester_name;
    }
    return rule.session_name ? `Term - ${rule.session_name}` : `${now.getMonth() < 6 ? 'Spring' : 'Fall'} ${now.getFullYear()}`;
  }
  if (freq === 'yearly') {
    return rule.session_name ? `Annual - ${rule.session_name}` : `Annual ${now.getFullYear()}`;
  }
  if (freq === 'one_time') {
    return rule.session_name ? `One-Time (${rule.session_name})` : 'One-Time';
  }
  return monthYear;
}

export default function OfficerFeesEducationMakePage() {
  const { t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';

  const [meta, setMeta] = useState<any>({
    academicConfig: DEFAULT_CFG,
    departments: [],
    classes: [],
    sections: [],
    sessions: [],
    semesters: [],
    feeTypeRecords: [],
  });
  const [rules, setRules] = useState<any[]>([]);
  const [loadingMeta, setLoadingMeta] = useState<boolean>(true);
  const [previewData, setPreviewData] = useState<any>(null);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [syncingAuto, setSyncingAuto] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<any>(null);

  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const currentMonthName = now.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  const [formData, setFormData] = useState<any>({
    education_fee_id: '',
    department_id: '',
    session_id: '',
    semester_id: '',
    class_id: '',
    section_id: '',
    month_name: currentMonthName,
    apply_from: todayIso,
    last_day: '',
    custom_amount: '',
    fine_amount: '0',
    notes: '',
  });

  const cfg = meta.academicConfig || DEFAULT_CFG;
  const labels = cfg.labels || DEFAULT_CFG.labels;

  const showFeedback = (type: string, message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const applyRuleDefaults = (rule: any) => {
    if (!rule) return;
    const dueDay = Math.min(Math.max(parseInt(String(rule.due_day_of_month || 10), 10) || 10, 1), 28);
    const fallbackLastDay = new Date(now.getFullYear(), now.getMonth(), dueDay).toISOString().slice(0, 10);
    setFormData((prev: any) => ({
      ...prev,
      education_fee_id: String(rule.id),
      department_id: rule.department_id ? String(rule.department_id) : '',
      session_id: rule.session_id ? String(rule.session_id) : '',
      semester_id: rule.semester_id ? String(rule.semester_id) : '',
      class_id: rule.class_id ? String(rule.class_id) : '',
      section_id: rule.section_id ? String(rule.section_id) : '',
      month_name: computeSuggestedCycle(rule),
      apply_from: rule.apply_from ? String(rule.apply_from).slice(0, 10) : todayIso,
      last_day: rule.last_day ? String(rule.last_day).slice(0, 10) : fallbackLastDay,
      custom_amount: rule.amount ?? '',
      fine_amount: rule.late_fee ? String(rule.late_fee) : '0',
    }));
  };

  const loadInitial = async () => {
    if (!domain) return;
    setLoadingMeta(true);
    try {
      const [metaRes, rulesRes] = await Promise.all([
        fetch(`/api/${domain}/fees/education/meta`),
        fetch(`/api/${domain}/fees/education?status=active`),
      ]);
      if (metaRes.ok) {
        const json = await metaRes.json();
        if (json.success) {
          setMeta({
            academicConfig: json.academicConfig || DEFAULT_CFG,
            departments: json.departments || [],
            classes: json.classes || [],
            sections: json.sections || [],
            sessions: json.sessions || [],
            semesters: json.semesters || [],
            feeTypeRecords: json.feeTypeRecords || [],
          });
        }
      }
      if (rulesRes.ok) {
        const rulesJson = await rulesRes.json();
        if (rulesJson.success) {
          const list = rulesJson.data || [];
          setRules(list);
          if (list.length > 0) {
            applyRuleDefaults(list[0]);
          }
        }
      }
    } catch (err) {
      console.error('Error loading batch fee data:', err);
      showFeedback('error', 'Network error loading education fee rules.');
    } finally {
      setLoadingMeta(false);
    }
  };

  useEffect(() => {
    loadInitial();
  }, [domain]);

  useEffect(() => {
    if (!domain || loadingMeta) return;
    const timer = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const qParams = new URLSearchParams();
        if (formData.department_id) qParams.set('department_id', formData.department_id);
        if (formData.session_id) qParams.set('session_id', formData.session_id);
        if (formData.semester_id) qParams.set('semester_id', formData.semester_id);
        if (formData.class_id) qParams.set('class_id', formData.class_id);
        if (formData.section_id) qParams.set('section_id', formData.section_id);
        if (formData.education_fee_id) qParams.set('education_fee_id', formData.education_fee_id);
        if (formData.month_name) qParams.set('month_name', formData.month_name);

        const res = await fetch(`/api/${domain}/fees/education/make-due?${qParams.toString()}`);
        if (res.ok) {
          const json = await res.json();
          if (json.success) {
            setPreviewData(json);
          }
        }
      } catch (err) {
        console.error('Error previewing students:', err);
      } finally {
        setPreviewLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [
    domain,
    loadingMeta,
    formData.department_id,
    formData.session_id,
    formData.semester_id,
    formData.class_id,
    formData.section_id,
    formData.education_fee_id,
    formData.month_name,
  ]);

  const handleRuleChange = (feeId: string) => {
    const found = rules.find((r: any) => String(r.id) === feeId);
    if (found) {
      applyRuleDefaults(found);
    } else {
      setFormData((prev: any) => ({ ...prev, education_fee_id: feeId }));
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
        setPreviewData((prev: any) => (prev ? { ...prev } : null));
      } else {
        showFeedback('error', json.error || 'Failed to sync automatic rules.');
      }
    } catch {
      showFeedback('error', 'Network error running automatic fee rules.');
    } finally {
      setSyncingAuto(false);
    }
  };

  const handleMakeDueSubmit = async (e: any) => {
    e.preventDefault();
    if (!formData.education_fee_id) {
      showFeedback('error', 'Please select a configured education fee rule.');
      return;
    }
    if (!formData.month_name.trim()) {
      showFeedback('error', 'Please specify a billing cycle / period label.');
      return;
    }
    if (formData.apply_from && formData.last_day && formData.last_day < formData.apply_from) {
      showFeedback('error', 'Last Day cannot be earlier than Apply From date.');
      return;
    }
    if ((previewData?.eligibleStudentsCount || 0) === 0 && (previewData?.existingDuesCount || 0) > 0) {
      showFeedback('error', `All matched students already have dues for "${formData.month_name}".`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/${domain}/fees/education/make-due`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          education_fee_id: formData.education_fee_id,
          department_id: formData.department_id || null,
          session_id: formData.session_id || null,
          semester_id: formData.semester_id || null,
          class_id: formData.class_id || null,
          section_id: formData.section_id || null,
          month_name: formData.month_name.trim(),
          apply_from: formData.apply_from || null,
          last_day: formData.last_day || null,
          due_date: formData.last_day || null,
          custom_amount: formData.custom_amount,
          fine_amount: formData.fine_amount,
          notes: formData.notes,
        }),
      });
      const resJson = await res.json();
      if (res.ok && resJson.success) {
        showFeedback('success', resJson.message || `Created ${resJson.createdCount} student fee invoices.`);
        setPreviewData((prev: any) =>
          prev ? { ...prev, eligibleStudentsCount: 0, existingDuesCount: prev.totalStudents } : null
        );
      } else {
        showFeedback('error', resJson.error || 'Failed to generate fee dues.');
      }
    } catch (err) {
      console.error('Error making dues:', err);
      showFeedback('error', 'Network error occurred while generating student dues.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredSections = useMemo(() => {
    return (meta.sections || []).filter((sec: any) => {
      if (formData.class_id && sec.class_id && String(sec.class_id) !== String(formData.class_id)) return false;
      if (formData.department_id && sec.department_id && String(sec.department_id) !== String(formData.department_id)) return false;
      return true;
    });
  }, [meta.sections, formData.class_id, formData.department_id]);

  const selectedRule = rules.find((r: any) => String(r.id) === String(formData.education_fee_id));
  const autoRulesCount = rules.filter((r: any) => r.apply_mode === 'auto').length;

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
            <FiSend className="text-primary" /> {t("Apply / Dispatch Education Fees")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Apply configured fee rules manually to matching students or trigger scheduled automatic rules across")}{' '}{labels.department}, {labels.class}, {labels.session}{", "}{t("and")}{' '}{labels.semester}.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunAutoTrigger}
          disabled={syncingAuto}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-secondary/30 bg-secondary/10 hover:bg-secondary/20 text-secondary text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
        >
          <FiZap className={`text-sm ${syncingAuto ? 'animate-pulse' : ''}`} />
          <span>{syncingAuto ? 'Syncing Auto Rules...' : `Trigger Auto Rules (${autoRulesCount})`}</span>
        </button>
      </div>

      {loadingMeta ? (
        <TenantLoader fullScreen={false} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <FiDollarSign className="text-primary" /> {t("Manual Fee Dispatch Setup")}</h2>

            {rules.length === 0 ? (
              <div className="p-4 rounded-lg bg-secondary/10 border border-secondary/30 text-secondary text-xs flex items-center gap-2">
                <FiAlertCircle className="shrink-0" />
                <span>{t("No active education fee rules found. Create a rule in \"Configure Fees\" first.")}</span>
              </div>
            ) : (
              <form onSubmit={handleMakeDueSubmit} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    {t("Select Configured Fee Rule")}{' '}<span className="text-secondary">*</span>
                  </label>
                  <select
                    value={formData.education_fee_id}
                    onChange={(e) => handleRuleChange(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                    required
                  >
                    {rules.map((r: any) => (
                      <option key={r.id} value={r.id}>
                        {r.fee_title} ({r.fee_type_name || r.fee_type}) — ৳{parseFloat(r.amount).toFixed(2)} [{r.apply_mode === 'auto' ? 'Auto' : 'Manual'}]
                      </option>
                    ))}
                  </select>
                  {selectedRule && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      {t("Default Scope")}{":"}{' '}{[
                        selectedRule.department_name && `${labels.department}: ${selectedRule.department_name}`,
                        selectedRule.session_name && `${labels.session}: ${selectedRule.session_name}`,
                        selectedRule.semester_name && `${labels.semester}: ${selectedRule.semester_name}`,
                        selectedRule.class_name && `${labels.class}: ${selectedRule.class_name}`,
                        selectedRule.section_name && `${labels.section}: ${selectedRule.section_name}`,
                      ].filter(Boolean).join(' • ') || 'All Students (Global)'}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                  {cfg.use_department && (
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        {t("Target")}{' '}{labels.department}
                      </label>
                      <select
                        value={formData.department_id}
                        onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        <option value="">{t("All")}{' '}{labels.department}s</option>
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
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        {t("Target")}{' '}{labels.session}
                      </label>
                      <select
                        value={formData.session_id}
                        onChange={(e) => setFormData({ ...formData, session_id: e.target.value })}
                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        <option value="">{t("All")}{' '}{labels.session}s</option>
                        {meta.sessions.map((s: any) => (
                          <option key={s.id} value={s.id}>
                            {s.session_name || s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {cfg.use_semester && (
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        {t("Target")}{' '}{labels.semester}
                      </label>
                      <select
                        value={formData.semester_id}
                        onChange={(e) => setFormData({ ...formData, semester_id: e.target.value })}
                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        <option value="">{t("All")}{' '}{labels.semester}s</option>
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
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        {t("Target")}{' '}{labels.class}
                      </label>
                      <select
                        value={formData.class_id}
                        onChange={(e) => setFormData({ ...formData, class_id: e.target.value, section_id: '' })}
                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        <option value="">{t("All")}{' '}{labels.class}{t("es")}</option>
                        {meta.classes.map((c: any) => (
                          <option key={c.id} value={c.id}>
                            {c.class_name || c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {cfg.use_section && (
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        {t("Target")}{' '}{labels.section}
                      </label>
                      <select
                        value={formData.section_id}
                        onChange={(e) => setFormData({ ...formData, section_id: e.target.value })}
                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        <option value="">{t("All")}{' '}{labels.section}s</option>
                        {filteredSections.map((s: any) => (
                          <option key={s.id} value={s.id}>
                            {s.section_name || s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      {t("Billing Cycle / Period")}{' '}<span className="text-secondary">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.month_name}
                      onChange={(e) => setFormData({ ...formData, month_name: e.target.value })}
                      className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Apply From (Activation Date)
                    </label>
                    <input
                      type="date"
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
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                      Due Amount (৳) <span className="text-secondary">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.custom_amount}
                      onChange={(e) => setFormData({ ...formData, custom_amount: e.target.value })}
                      className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                      required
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
                      value={formData.fine_amount}
                      onChange={(e) => setFormData({ ...formData, fine_amount: e.target.value })}
                      className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    {t("Dispatch Remarks / Invoice Notes")}</label>
                  <textarea
                    rows={2}
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting || !formData.education_fee_id || (previewData?.eligibleStudentsCount || 0) === 0}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {submitting ? (
                      <div className="loader loader-sm loader-white" />
                    ) : (
                      <>
                        <FiSend className="text-sm" />
                        <span>{t("Apply Fee to")}{' '}{previewData?.eligibleStudentsCount || 0} {t("Students")}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <FiUsers className="text-primary" /> {t("Eligibility Preview")}</h3>

              {previewLoading ? (
                <TenantLoader fullScreen={false} size="sm" />
              ) : previewData ? (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-primary/5 border border-primary/20">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                      {t("Matched Students")}</span>
                    <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
                      {previewData.totalStudents}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-secondary/10 border border-secondary/20">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block">
                      {t("Already Invoiced for Cycle")}</span>
                    <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
                      {previewData.existingDuesCount}
                    </span>
                    <span className="text-[11px] text-secondary block">
                      {t("Skipped automatically to prevent double-billing.")}</span>
                  </div>

                  <div className="p-3 rounded-xl bg-primary/10 border border-primary/25">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                      {t("Ready to Generate")}</span>
                    <span className="text-xl font-bold text-primary font-mono">
                      {previewData.eligibleStudentsCount}
                    </span>
                  </div>

                  {previewData.sampleStudents && previewData.sampleStudents.length > 0 && (
                    <div className="pt-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                        {t("Sample Matched Students")}{":"}</p>
                      <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
                        {previewData.sampleStudents.map((st: any) => (
                          <div
                            key={st.id}
                            className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate">
                                {st.name || 'Student'}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono block truncate">
                                {[st.department_name, st.class_name, st.semester_name, st.registration_no].filter(Boolean).join(' • ')}
                              </span>
                            </div>
                            <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 shrink-0">
                              {t("Roll")}{' '}{st.roll_no || '—'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-6 text-center">{t("Select a fee rule to preview matched students.")}</p>
              )}
            </div>

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-[11px] flex items-start gap-2">
              <FiInfo className="text-primary mt-0.5 shrink-0" />
              <span>
                {t("Invoices track Apply From and Last Day deadlines so students and fee counters see clear payment windows.")}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

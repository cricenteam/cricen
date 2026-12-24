'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';

const EXPENSE_TYPE_OPTIONS = [
  { value: 'tuition', label: 'Tuition Fee' },
  { value: 'admission', label: 'Admission Fee' },
  { value: 'examination', label: 'Examination Fee' },
  { value: 'laboratory', label: 'Laboratory Fee' },
  { value: 'library', label: 'Library Fee' },
  { value: 'hostel', label: 'Hostel / Residence Fee' },
  { value: 'transport', label: 'Transport Fee' },
  { value: 'development', label: 'Development Fee' },
  { value: 'other', label: 'Other Expense' },
];

const FREQUENCY_OPTIONS = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'semester', label: 'Per Semester' },
  { value: 'term', label: 'Per Term' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'one_time', label: 'One Time' },
];

export default function AcademicExpensesPage() {
  const { t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';

  const [expenses, setExpenses] = useState<any[]>([]);
  const [academicConfig, setAcademicConfig] = useState<any>(null);
  const [enabledDimensions, setEnabledDimensions] = useState<string[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [semesters, setSemesters] = useState<any[]>([]);
  const [funds, setFunds] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });

  const [hasFetched, setHasFetched] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dimFilters, setDimFilters] = useState<Record<string, string>>({
    department_id: '',
    class_id: '',
    section_id: '',
    session_id: '',
    semester_id: '',
  });

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<any>(null);
  const [formData, setFormData] = useState<any>({
    title: '',
    expense_type: 'tuition',
    frequency: 'monthly',
    amount: '',
    currency: 'BDT',
    department_id: '',
    class_id: '',
    section_id: '',
    session_id: '',
    semester_id: '',
    display_order: '0',
    is_featured: false,
    status: 'active',
    description: '',
    fund_id: '',
    vendor_or_payee: '',
    reference_no: '',
    expense_date: new Date().toISOString().slice(0, 10),
    disburse_now: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const formSectionRef = useRef<HTMLDivElement | null>(null);

  const fetchExpenses = useCallback(async (silent = false) => {
    if (!domain) return;
    try {
      if (!silent) setLoading(true);
      const res = await fetch(`/api/${domain}/admin-panel/academic-expenses`, { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setExpenses(data.expenses || []);
        setAcademicConfig(data.academicConfig || null);
        setEnabledDimensions(Array.isArray(data.enabledDimensions) ? data.enabledDimensions : []);
        setDepartments(data.departments || []);
        setClasses(data.classes || []);
        setSections(data.sections || []);
        setSessions(data.sessions || []);
        setSemesters(data.semesters || []);
        setFunds(data.funds || []);
        if (data.permissions) setPermissions(data.permissions);
      } else {
        setErrorMsg(data.error || 'Failed to load academic expenses.');
      }
    } catch {
      setErrorMsg('Network error loading academic expenses.');
    } finally {
      setHasFetched(true);
      setLoading(false);
    }
  }, [domain]);

  useEffect(() => {
    fetchExpenses(false);
  }, [fetchExpenses]);

  const showDepartment = enabledDimensions.includes('department') || Boolean(academicConfig?.use_department);
  const showClass = enabledDimensions.includes('class') || academicConfig?.use_class !== false;
  const showSection = enabledDimensions.includes('section') || Boolean(academicConfig?.use_section);
  const showSession = enabledDimensions.includes('session') || Boolean(academicConfig?.use_session);
  const showSemester = enabledDimensions.includes('semester') || Boolean(academicConfig?.use_semester);

  const dimLabels = {
    department: academicConfig?.labels?.department || 'Department',
    class: academicConfig?.labels?.class || 'Class',
    section: academicConfig?.labels?.section || 'Section',
    session: academicConfig?.labels?.session || 'Academic Year',
    semester: academicConfig?.labels?.semester || 'Semester',
  };

  const filteredExpenses = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return expenses.filter((e: any) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (typeFilter !== 'all' && String(e.expense_type || '').toLowerCase() !== typeFilter) return false;
      if (dimFilters.department_id && String(e.department_id || '') !== dimFilters.department_id) return false;
      if (dimFilters.class_id && String(e.class_id || '') !== dimFilters.class_id) return false;
      if (dimFilters.section_id && String(e.section_id || '') !== dimFilters.section_id) return false;
      if (dimFilters.session_id && String(e.session_id || '') !== dimFilters.session_id) return false;
      if (dimFilters.semester_id && String(e.semester_id || '') !== dimFilters.semester_id) return false;
      if (!q) return true;
      return (
        String(e.title || '').toLowerCase().includes(q) ||
        String(e.description || '').toLowerCase().includes(q) ||
        String(e.expense_type || '').toLowerCase().includes(q) ||
        String(e.department_name || '').toLowerCase().includes(q) ||
        String(e.class_name || '').toLowerCase().includes(q) ||
        String(e.section_name || '').toLowerCase().includes(q) ||
        String(e.session_name || '').toLowerCase().includes(q) ||
        String(e.semester_name || '').toLowerCase().includes(q)
      );
    });
  }, [expenses, searchTerm, statusFilter, typeFilter, dimFilters]);

  const activeCount = useMemo(
    () => expenses.filter((e: any) => e.status === 'active').length,
    [expenses]
  );

  const featuredCount = useMemo(
    () => expenses.filter((e: any) => Boolean(e.is_featured)).length,
    [expenses]
  );

  const openCreateForm = () => {
    setEditingExpense(null);
    setFormData({
      title: '',
      expense_type: 'tuition',
      frequency: 'monthly',
      amount: '',
      currency: 'BDT',
      department_id: '',
      class_id: '',
      section_id: '',
      session_id: '',
      semester_id: '',
      display_order: String(expenses.length + 1),
      is_featured: false,
      status: 'active',
      description: '',
      fund_id: '',
      vendor_or_payee: '',
      reference_no: '',
      expense_date: new Date().toISOString().slice(0, 10),
      disburse_now: false,
    });
    setErrorMsg('');
    setIsFormOpen(true);
    setDeleteConfirmId(null);
    setTimeout(() => formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  const openEditForm = (item: any) => {
    setEditingExpense(item);
    setFormData({
      title: item.title || '',
      expense_type: item.expense_type || 'tuition',
      frequency: item.frequency || 'monthly',
      amount: item.amount !== undefined && item.amount !== null ? String(item.amount) : '',
      currency: item.currency || 'BDT',
      department_id: item.department_id ? String(item.department_id) : '',
      class_id: item.class_id ? String(item.class_id) : '',
      section_id: item.section_id ? String(item.section_id) : '',
      session_id: item.session_id ? String(item.session_id) : '',
      semester_id: item.semester_id ? String(item.semester_id) : '',
      display_order: String(item.display_order ?? 0),
      is_featured: Boolean(item.is_featured),
      status: item.status || 'active',
      description: item.description || '',
      fund_id: item.fund_id ? String(item.fund_id) : '',
      vendor_or_payee: item.vendor_or_payee || '',
      reference_no: item.reference_no || '',
      expense_date: item.expense_date ? String(item.expense_date).slice(0, 10) : new Date().toISOString().slice(0, 10),
      disburse_now: false,
    });
    setErrorMsg('');
    setIsFormOpen(true);
    setDeleteConfirmId(null);
    setTimeout(() => formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingExpense(null);
    setErrorMsg('');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setErrorMsg(t('Expense title is required.'));
      return;
    }
    const amt = Number(formData.amount);
    if (formData.amount === '' || !Number.isFinite(amt) || amt < 0) {
      setErrorMsg(t('Please enter a valid non-negative amount.'));
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg('');
      const payload = editingExpense ? { ...formData, id: editingExpense.id } : formData;
      const res = await fetch(`/api/${domain}/admin-panel/academic-expenses`, {
        method: editingExpense ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg(data.message || (editingExpense ? t('Academic expense updated.') : t('Academic expense added.')));
        closeForm();
        await fetchExpenses(true);
        setTimeout(() => setSuccessMsg(''), 3500);
      } else {
        setErrorMsg(data.error || t('Operation failed.'));
      }
    } catch {
      setErrorMsg(t('Network error saving academic expense.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      setDeletingId(id);
      setErrorMsg('');
      const res = await fetch(`/api/${domain}/admin-panel/academic-expenses?id=${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg(data.message || t('Academic expense deleted.'));
        setDeleteConfirmId(null);
        await fetchExpenses(true);
        setTimeout(() => setSuccessMsg(''), 3500);
      } else {
        setErrorMsg(data.error || t('Delete failed.'));
      }
    } catch {
      setErrorMsg(t('Network error deleting academic expense.'));
    } finally {
      setDeletingId(null);
    }
  };

  if (loading && !hasFetched) {
    return (
      <div className="w-full min-h-[50vh] flex items-center justify-center">
        <div className="loader loader-sm" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-bold text-fg">
            {t('Academic Expenses')}
          </h1>
          <p className="text-xs text-fg-subtle">
            {t('Configure tuition, admission, exam, and recurring fee structures across departments, classes, sessions, and semesters.')}
          </p>
        </div>
        {permissions.canCreate && !isFormOpen && (
          <button
            type="button"
            onClick={openCreateForm}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light transition cursor-pointer self-start sm:self-center"
          >
            {t('Add Academic Expense')}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">
            {t('Published Entries')}
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-fg font-mono tabular-nums">{expenses.length}</span>
            <span className="text-[11px] font-medium text-fg-subtle">{t('Fee Structures')}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">
            {t('Active on Storefront')}
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary font-mono tabular-nums">{activeCount}</span>
            <span className="text-[11px] font-medium text-primary">{t('Visible Publicly')}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">
            {t('Featured Highlights')}
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary font-mono tabular-nums">{featuredCount}</span>
            <span className="text-[11px] font-medium text-fg-subtle">{t('Prioritized')}</span>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="px-3.5 py-2.5 rounded-lg text-xs font-medium bg-primary/10 border border-primary/30 text-primary flex items-center justify-between">
          <span>{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg('')} className="text-[10px] font-mono cursor-pointer hover:underline">
            {t('DISMISS')}
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-lg text-xs font-medium bg-secondary/10 border border-secondary/30 text-secondary flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="text-[10px] font-mono cursor-pointer hover:underline">
            {t('DISMISS')}
          </button>
        </div>
      )}

      {deleteConfirmId !== null && (
        <div className="p-4 rounded-xl bg-secondary/10 border border-secondary/30 text-fg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-secondary">
              {t('Confirm Deleting Expense')}: {expenses.find((x: any) => x.id === deleteConfirmId)?.title || `#${deleteConfirmId}`}?
            </p>
            <p className="text-[11px] text-fg-muted mt-0.5">
              {t('This removes the entry from the public fee breakdown shown on the website.')}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDeleteConfirmId(null)}
              className="px-3 py-1.5 rounded-lg text-xs border border-border text-fg-muted hover:bg-surface-hover cursor-pointer"
            >
              {t('Cancel')}
            </button>
            <button
              type="button"
              onClick={() => handleDelete(deleteConfirmId)}
              disabled={deletingId === deleteConfirmId}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-secondary hover:bg-secondary-dark text-light cursor-pointer disabled:opacity-50 min-w-[100px] flex items-center justify-center"
            >
              {deletingId === deleteConfirmId ? <div className="loader loader-xs loader-white" /> : t('Confirm Delete')}
            </button>
          </div>
        </div>
      )}

      {isFormOpen && (
        <div ref={formSectionRef} className="bg-surface border border-primary/30 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-border">
            <h3 className="text-sm font-semibold text-fg">
              {editingExpense ? `${t('Edit Expense')}: ${editingExpense.title}` : t('Add Academic Expense Schedule')}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              className="text-xs text-fg-subtle hover:text-fg px-2 py-0.5 rounded hover:bg-surface-hover cursor-pointer"
            >
              {t('Close')}
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                  {t('Expense Title')} <span className="text-secondary">*</span>
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Semester Tuition Fee"
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg focus:outline-hidden focus:ring-1 focus:ring-primary"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                  {t('Category / Type')}
                </label>
                <select
                  value={formData.expense_type}
                  onChange={(e) => setFormData({ ...formData, expense_type: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg focus:outline-hidden focus:ring-1 focus:ring-primary"
                >
                  {EXPENSE_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{t(opt.label)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                  {t('Frequency')}
                </label>
                <select
                  value={formData.frequency}
                  onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg focus:outline-hidden focus:ring-1 focus:ring-primary"
                >
                  {FREQUENCY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{t(opt.label)}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                    {t('Amount')} <span className="text-secondary">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    placeholder="0.00"
                    className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                    {t('Currency')}
                  </label>
                  <input
                    type="text"
                    value={formData.currency}
                    onChange={(e) => setFormData({ ...formData, currency: e.target.value.toUpperCase() })}
                    placeholder="BDT"
                    maxLength={10}
                    className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface text-fg font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {showDepartment && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                    {dimLabels.department} ({t('Optional')})
                  </label>
                  <select
                    value={formData.department_id}
                    onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
                    className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg"
                  >
                    <option value="">{t('All / General')}</option>
                    {departments.map((d: any) => (
                      <option key={d.id} value={String(d.id)}>{d.name}{d.code ? ` (${d.code})` : ''}</option>
                    ))}
                  </select>
                </div>
              )}

              {showClass && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                    {dimLabels.class} ({t('Optional')})
                  </label>
                  <select
                    value={formData.class_id}
                    onChange={(e) => setFormData({ ...formData, class_id: e.target.value })}
                    className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg"
                  >
                    <option value="">{t('All / General')}</option>
                    {classes.map((c: any) => (
                      <option key={c.id} value={String(c.id)}>{c.name}{c.code ? ` (${c.code})` : ''}</option>
                    ))}
                  </select>
                </div>
              )}

              {showSection && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                    {dimLabels.section} ({t('Optional')})
                  </label>
                  <select
                    value={formData.section_id}
                    onChange={(e) => setFormData({ ...formData, section_id: e.target.value })}
                    className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg"
                  >
                    <option value="">{t('All / General')}</option>
                    {sections.map((s: any) => (
                      <option key={s.id} value={String(s.id)}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {showSession && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                    {dimLabels.session} ({t('Optional')})
                  </label>
                  <select
                    value={formData.session_id}
                    onChange={(e) => setFormData({ ...formData, session_id: e.target.value })}
                    className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg"
                  >
                    <option value="">{t('All / General')}</option>
                    {sessions.map((s: any) => (
                      <option key={s.id} value={String(s.id)}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {showSemester && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                    {dimLabels.semester} ({t('Optional')})
                  </label>
                  <select
                    value={formData.semester_id}
                    onChange={(e) => setFormData({ ...formData, semester_id: e.target.value })}
                    className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg"
                  >
                    <option value="">{t('All / General')}</option>
                    {semesters.map((s: any) => (
                      <option key={s.id} value={String(s.id)}>{s.name}{s.code ? ` (${s.code})` : ''}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                  {t('Description / Notes')}
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Optional details visible on the public fee overview"
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                  {t('Display Order')}
                </label>
                <input
                  type="number"
                  value={formData.display_order}
                  onChange={(e) => setFormData({ ...formData, display_order: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                  {t('Status & Visibility')}
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="flex-1 text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface text-fg"
                  >
                    <option value="active">{t('Active')}</option>
                    <option value="inactive">{t('Inactive')}</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-xs text-fg-muted cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.is_featured)}
                      onChange={(e) => setFormData({ ...formData, is_featured: e.target.checked })}
                      className="rounded border-border text-primary focus:ring-primary"
                    />
                    <span>{t('Featured')}</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                  {t('Linked Fund')} ({t('Optional')})
                </label>
                <select
                  value={formData.fund_id || ''}
                  onChange={(e) => setFormData({ ...formData, fund_id: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg"
                >
                  <option value="">{t('Unlinked / Fee Schedule Only')}</option>
                  {funds.map((f: any) => (
                    <option key={f.id} value={String(f.id)}>
                      {f.name} ({f.currency} {Number(f.balance || 0).toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                  {t('Vendor / Payee')}
                </label>
                <input
                  type="text"
                  value={formData.vendor_or_payee || ''}
                  onChange={(e) => setFormData({ ...formData, vendor_or_payee: e.target.value })}
                  placeholder="Optional payee"
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                  {t('Reference No.')}
                </label>
                <input
                  type="text"
                  value={formData.reference_no || ''}
                  onChange={(e) => setFormData({ ...formData, reference_no: e.target.value })}
                  placeholder="Optional voucher ref"
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg font-mono"
                />
              </div>
              {!editingExpense && (
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 text-xs text-fg-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.disburse_now)}
                      onChange={(e) => setFormData({ ...formData, disburse_now: e.target.checked })}
                      className="rounded border-border text-primary focus:ring-primary"
                    />
                    <span>{t('Deduct amount from selected Fund now')}</span>
                  </label>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={closeForm}
                className="px-3.5 py-1.5 rounded-lg text-xs border border-border text-fg-muted hover:bg-surface-hover cursor-pointer"
              >
                {t('Cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light cursor-pointer disabled:opacity-50"
              >
                {submitting ? t('Saving...') : editingExpense ? t('Update Expense') : t('Save Expense')}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl p-3 flex flex-wrap items-center gap-2.5">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={t('Search expense title, class, department...')}
          className="flex-1 min-w-[200px] text-xs px-3 py-1.5 rounded-lg border border-border bg-surface text-fg"
        />

        {showDepartment && (
          <select
            value={dimFilters.department_id}
            onChange={(e) => setDimFilters({ ...dimFilters, department_id: e.target.value })}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface text-fg"
          >
            <option value="">{t('All')} {dimLabels.department}s</option>
            {departments.map((d: any) => (
              <option key={d.id} value={String(d.id)}>{d.name}</option>
            ))}
          </select>
        )}

        {showClass && (
          <select
            value={dimFilters.class_id}
            onChange={(e) => setDimFilters({ ...dimFilters, class_id: e.target.value })}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface text-fg"
          >
            <option value="">{t('All')} {dimLabels.class}es</option>
            {classes.map((c: any) => (
              <option key={c.id} value={String(c.id)}>{c.name}</option>
            ))}
          </select>
        )}

        {showSection && (
          <select
            value={dimFilters.section_id}
            onChange={(e) => setDimFilters({ ...dimFilters, section_id: e.target.value })}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface text-fg"
          >
            <option value="">{t('All')} {dimLabels.section}s</option>
            {sections.map((s: any) => (
              <option key={s.id} value={String(s.id)}>{s.name}</option>
            ))}
          </select>
        )}

        {showSession && (
          <select
            value={dimFilters.session_id}
            onChange={(e) => setDimFilters({ ...dimFilters, session_id: e.target.value })}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface text-fg"
          >
            <option value="">{t('All')} {dimLabels.session}s</option>
            {sessions.map((s: any) => (
              <option key={s.id} value={String(s.id)}>{s.name}</option>
            ))}
          </select>
        )}

        {showSemester && (
          <select
            value={dimFilters.semester_id}
            onChange={(e) => setDimFilters({ ...dimFilters, semester_id: e.target.value })}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface text-fg"
          >
            <option value="">{t('All')} {dimLabels.semester}s</option>
            {semesters.map((s: any) => (
              <option key={s.id} value={String(s.id)}>{s.name}</option>
            ))}
          </select>
        )}

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface text-fg"
        >
          <option value="all">{t('All Categories')}</option>
          {EXPENSE_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{t(opt.label)}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface text-fg"
        >
          <option value="all">{t('All Statuses')}</option>
          <option value="active">{t('Active')}</option>
          <option value="inactive">{t('Inactive')}</option>
        </select>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        {filteredExpenses.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-xs font-semibold text-fg-muted">
              {expenses.length === 0
                ? t('No academic expense schedules added yet.')
                : t('No academic expenses match the current filters.')}
            </p>
            <p className="text-[11px] text-fg-subtle">
              {t('Create entries to showcase department, class, section, session, or semester fee breakdowns on the website.')}
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface text-[10px] uppercase tracking-wider font-semibold text-fg-subtle">
                  <th className="px-4 py-3">{t('Expense Title')}</th>
                  <th className="px-4 py-3">{t('Academic Scope')}</th>
                  <th className="px-4 py-3">{t('Amount & Cycle')}</th>
                  <th className="px-4 py-3">{t('Status')}</th>
                  <th className="px-4 py-3 text-right">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredExpenses.map((item: any) => {
                  const scopeTags = [
                    item.department_name ? `${dimLabels.department}: ${item.department_name}` : null,
                    item.class_name ? `${dimLabels.class}: ${item.class_name}` : null,
                    item.section_name ? `${dimLabels.section}: ${item.section_name}` : null,
                    item.session_name ? `${dimLabels.session}: ${item.session_name}` : null,
                    item.semester_name ? `${dimLabels.semester}: ${item.semester_name}` : null,
                  ].filter(Boolean) as string[];

                  return (
                    <tr key={item.id} className="hover:bg-surface-hover transition-colors">
                      <td className="px-4 py-3 align-top">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-fg">{item.title}</span>
                          {item.is_featured && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-secondary/15 text-secondary">
                              {t('Featured')}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-fg-subtle mt-0.5 capitalize">
                          {t(EXPENSE_TYPE_OPTIONS.find((x) => x.value === item.expense_type)?.label || item.expense_type)}
                        </div>
                        {item.description && (
                          <p className="text-[11px] text-fg-subtle mt-1 line-clamp-2 max-w-md">
                            {item.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        {scopeTags.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {scopeTags.map((tag, idx) => (
                              <span
                                key={idx}
                                className="inline-block px-2 py-0.5 rounded-md bg-surface-muted border border-border text-[10px] font-medium text-fg-muted"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-fg-subtle italic">{t('All Programs / General')}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <div className="font-mono font-bold text-fg tabular-nums">
                          {Number(item.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                          <span className="text-[10px] font-semibold text-primary">{item.currency || 'BDT'}</span>
                        </div>
                        <div className="text-[10px] text-fg-subtle capitalize mt-0.5">
                          {t(FREQUENCY_OPTIONS.find((f) => f.value === item.frequency)?.label || item.frequency)}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            item.status === 'active'
                              ? 'bg-primary/10 text-primary border border-primary/20'
                              : 'bg-surface-muted text-fg-subtle border border-border'
                          }`}
                        >
                          {t(item.status === 'active' ? 'Active' : 'Inactive')}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top text-right whitespace-nowrap space-x-1.5">
                        {permissions.canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditForm(item)}
                            className="px-2.5 py-1 rounded-md border border-border hover:border-primary text-fg hover:text-primary font-medium cursor-pointer"
                          >
                            {t('Edit')}
                          </button>
                        )}
                        {permissions.canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(item.id)}
                            className="px-2.5 py-1 rounded-md border border-secondary/30 hover:bg-secondary hover:text-light text-secondary font-medium cursor-pointer transition-colors"
                          >
                            {t('Delete')}
                          </button>
                        )}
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

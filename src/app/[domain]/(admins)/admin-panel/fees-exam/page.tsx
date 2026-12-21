'use client';
import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useParams, useSearchParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import { FiPlus, FiSearch, FiEdit2, FiTrash2, FiDollarSign, FiCalendar, FiCheckCircle, FiAlertCircle, FiX } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
function FeesExamContent() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const pathname = usePathname();
    const domain = params?.domain || '';
    const basePanel = pathname?.includes('/officer') ? '/officer' : '/admin-panel';
    const initialExam = searchParams.get('exam_id') || 'all';
    const [fees, setFees] = useState<any>([]);
    const [meta, setMeta] = useState<any>({ exams: [] });
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedExam, setSelectedExam] = useState<any>(initialExam);
    const [selectedStatus, setSelectedStatus] = useState<any>('all');
    const [pagination, setPagination] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1 });
    const [isModalOpen, setIsModalOpen] = useState<any>(false);
    const [editingFee, setEditingFee] = useState<any>(null);
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const [deleting, setDeleting] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<any>(false);
    const [feedback, setFeedback] = useState<any>(null);
    const [formData, setFormData] = useState<any>({
        exam_id: '',
        fee_title: '',
        fee_kind: 'base',
        exam_type: 'all',
        amount: '500.00',
        per_subject_amount: '0.00',
        late_fee: '50.00',
        due_date: '',
        description: '',
        status: 'active',
        notify_students: false
    });
    useEffect(() => {
        async function loadMeta() {
            try {
                const res = await fetch(`/api/${domain}/admin-panel/exams/meta`);
                if (res.ok) {
                    const data = await res.json();
                    setMeta({
                        exams: data.exams || []
                    });
                    if (data.exams?.length > 0 && !formData.exam_id) {
                        setFormData((prev: any) => ({
                            ...prev,
                            exam_id: data.exams[0].id
                        }));
                    }
                }
            }
            catch (err: any) {
                console.error('Failed to load metadata:', err);
            }
        }
        loadMeta();
    }, [domain]);
    const fetchFees = useCallback(async (page: any = 1) => {
        setLoading(true);
        try {
            const qParams = new URLSearchParams({
                page: page.toString(),
                limit: '10'
            });
            if (searchTerm)
                qParams.append('search', searchTerm as any);
            if (selectedExam !== 'all')
                qParams.append('exam_id', selectedExam as any);
            if (selectedStatus !== 'all')
                qParams.append('status', selectedStatus as any);
            const res = await fetch(`/api/${domain}/admin-panel/exams/fees?${qParams.toString()}`);
            if (res.ok) {
                const data = await res.json();
                setFees(data.fees || []);
                if (data.pagination) {
                    setPagination(data.pagination);
                }
            }
        }
        catch (err: any) {
            console.error('Error fetching exam fees:', err);
        }
        finally {
            setLoading(false);
        }
    }, [domain, searchTerm, selectedExam, selectedStatus]);
    useEffect(() => {
        const timer = setTimeout(() => {
            fetchFees(1);
        }, 250);
        return () => clearTimeout(timer);
    }, [fetchFees]);
    const handleOpenCreate = () => {
        setEditingFee(null);
        setFormData({
            exam_id: meta.exams[0]?.id || '',
            fee_title: 'Exam Registration Fee',
            fee_kind: 'base',
            exam_type: 'all',
            amount: '500.00',
            per_subject_amount: '0.00',
            late_fee: '50.00',
            due_date: new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0],
            description: '',
            status: 'active',
            notify_students: false
        });
        setIsModalOpen(true);
    };
    const handleOpenEdit = (fee: any) => {
        setEditingFee(fee);
        setFormData({
            exam_id: fee.exam_id || '',
            fee_title: fee.fee_title || '',
            fee_kind: fee.fee_kind || 'base',
            exam_type: fee.exam_type || 'all',
            amount: fee.amount || '0.00',
            per_subject_amount: fee.per_subject_amount || '0.00',
            late_fee: fee.late_fee || '0.00',
            due_date: fee.due_date ? fee.due_date.split('T')[0] : '',
            description: fee.description || '',
            status: fee.status || 'active',
            notify_students: false
        });
        setIsModalOpen(true);
    };
    const handleSaveFee = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        try {
            const url = `/api/${domain}/admin-panel/exams/fees`;
            const method = editingFee ? 'PUT' : 'POST';
            const payload = editingFee ? { ...formData, id: editingFee.id } : formData;
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const resData = await res.json();
            if (!res.ok || !resData.success) {
                setFeedback({ type: 'error', text: resData.error || 'Failed to save exam fee.' });
            }
            else {
                setFeedback({ type: 'success', text: resData.message || 'Fee configuration saved successfully.' });
                setTimeout(() => {
                    setIsModalOpen(false);
                    setFeedback(null);
                    fetchFees(pagination.page);
                }, 800);
            }
        }
        catch (err: any) {
            setFeedback({ type: 'error', text: 'Network connection error.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/${domain}/admin-panel/exams/fees?id=${deleteTarget.id}`, { method: 'DELETE' });
            const resData = await res.json();
            if (res.ok && resData.success) {
                setDeleteTarget(null);
                fetchFees(pagination.page);
            }
        }
        finally {
            setDeleting(false);
        }
    };
    const totalCollected = fees.reduce((sum: any, f: any) => sum + (parseFloat(f.total_collected) || 0), 0);
    const activeRules = fees.filter((f: any) => f.status === 'active').length;
    return (<div className="w-full space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t("Fee Rules Defined")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-fg font-mono">{pagination.total}</span>
            <span className="text-[11px] font-semibold text-secondary-dark dark:text-secondary-light">{t("All Exams")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t("Active Rules")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary-dark dark:text-secondary-light font-mono">{activeRules}</span>
            <span className="text-[11px] font-medium text-fg-subtle">{t("Applicable")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">Total Collected (BDT)</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary dark:text-primary-light font-mono">৳{totalCollected.toFixed(2)}</span>
            <span className="text-[11px] font-medium text-primary/80 dark:text-primary-light/80">{t("Cleared")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t("Payment Records")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <Link href={`/${domain}${basePanel}/payment-exam-list`} className="text-xs font-semibold text-primary dark:text-primary-light hover:underline">
              {t("View All Payments")}{" →"}</Link>
            <span className="text-[11px] font-medium text-fg-subtle">{t("Ledger")}</span>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <FiSearch className="absolute left-3 top-2.5 text-fg-subtle text-xs"/>
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-border transition"/>
            </div>

            <select value={selectedExam} onChange={(e: any) => setSelectedExam(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Examinations")}</option>
              {meta.exams.map((ex: any) => (<option key={ex.id} value={ex.id}>{ex.name} ({ex.term})</option>))}
            </select>

            <select value={selectedStatus} onChange={(e: any) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Status")}</option>
              <option value="active">{t("Active")}</option>
              <option value="inactive">{t("Inactive")}</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={handleOpenCreate} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light transition-colors cursor-pointer">
              <FiPlus className="text-sm"/> {t("Configure Exam Fee")}</button>
          </div>
        </div>

        <div className="overflow-x-auto border border-border rounded-lg">
          <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
            <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-bold text-fg-subtle">
              <tr>
                <th className="px-3 py-2.5">{t("Fee Title")}</th>
                <th className="px-3 py-2.5">{t("Examination")}</th>
                <th className="px-3 py-2.5">{t("Scope")}</th>
                <th className="px-3 py-2.5 font-mono text-right">{t("Fee Amount")}</th>
                <th className="px-3 py-2.5 font-mono text-right">{t("Late Fine")}</th>
                <th className="px-3 py-2.5">{t("Due Date")}</th>
                <th className="px-3 py-2.5 text-center">{t("Paid Collections")}</th>
                <th className="px-3 py-2.5">{t("Status")}</th>
                <th className="px-3 py-2.5 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (<tr>
                  <td colSpan={9} className="px-3 py-10 text-center">
                    <div className="flex items-center justify-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : fees.length === 0 ? (<tr>
                  <td colSpan={9} className="px-3 py-8 text-center text-fg-subtle">
                    {t("No fee configurations found. Click \"Configure Exam Fee\" to add fees for examinations.")}</td>
                </tr>) : (fees.map((row: any) => (<tr key={row.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-fg">{row.fee_title}</div>
                      <div className="text-[10px] text-fg-subtle">
                        {row.fee_kind || 'base'} • {row.exam_type || 'all'}
                        {parseFloat(row.per_subject_amount || 0) > 0 ? ` • ৳${parseFloat(row.per_subject_amount).toFixed(2)}/subj` : ''}
                      </div>
                      {row.description && <div className="text-[10px] text-fg-subtle line-clamp-1">{row.description}</div>}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-fg">
                      <div>{row.exam_name}</div>
                      <div className="text-[10px] text-fg-subtle">{row.exam_term}</div>
                    </td>
                    <td className="px-3 py-2.5 font-medium text-fg-muted">
                      {[row.department_name, row.class_name, row.semester_name, row.section_name, row.session_name].filter(Boolean).join(' • ') || 'Exam Default Scope'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-fg">
                      ৳{parseFloat(row.amount).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-fg-subtle">
                      ৳{parseFloat(row.late_fee || 0).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-[11px] font-mono text-fg-muted">
                      {row.due_date ? new Date(row.due_date).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <Link href={`/${domain}${basePanel}/payment-exam-list?fee_id=${row.id}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30 hover:bg-secondary/15 transition">
                        ৳{parseFloat(row.total_collected || 0).toFixed(2)} ({row.paid_payments_count} {t("paid")}{")"}</Link>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${row.status === 'active'
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'
                : 'bg-surface-muted text-fg-muted border-border bg-surface-hover text-fg-subtle'}`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1">
                      <button onClick={() => handleOpenEdit(row)} title={t("Edit Fee Rule")} className="p-1 rounded text-fg-muted hover:bg-surface-muted hover:bg-surface-hover hover:text-primary transition cursor-pointer">
                        <FiEdit2 className="text-xs"/>
                      </button>
                      <button onClick={() => setDeleteTarget(row)} title={t("Delete Fee Rule")} className="p-1 rounded text-fg-subtle hover:text-primary-dark hover:bg-primary/10 transition cursor-pointer">
                        <FiTrash2 className="text-xs"/>
                      </button>
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-[11px] text-fg-subtle pt-2 border-t border-border">
          <span>
            {t("Showing")}{' '}{fees.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0} {t("to")}{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} {t("of")}{' '}{pagination.total} {t("entries")}</span>
          <div className="flex items-center gap-1 font-mono">
            <button onClick={() => fetchFees(pagination.page - 1)} disabled={pagination.page <= 1} className="px-2.5 py-1 rounded border border-border text-fg-muted text-fg-subtle hover:bg-bg-subtle hover:bg-surface-hover disabled:opacity-40 cursor-pointer">
              {t("Previous")}</button>
            <span className="px-2 py-1 bg-surface-muted bg-surface-hover rounded font-bold text-fg">
              {pagination.page} / {pagination.totalPages || 1}
            </span>
            <button onClick={() => fetchFees(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages} className="px-2.5 py-1 rounded border border-border text-fg-muted text-fg-subtle hover:bg-bg-subtle hover:bg-surface-hover disabled:opacity-40 cursor-pointer">
              {t("Next")}</button>
          </div>
        </div>
      </div>

      {isModalOpen && (<div className="bg-surface rounded-xl border border-primary/30 p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h3 className="font-bold text-fg text-base">
                {editingFee ? 'Edit Exam Fee Rule' : 'Configure New Exam Fee'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-fg-subtle hover:text-fg-muted hover:text-fg p-1 rounded-lg cursor-pointer">
                <FiX className="text-lg"/>
              </button>
            </div>

            <form onSubmit={handleSaveFee} className="space-y-4">
              {feedback && (<div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${feedback.type === 'error'
                    ? 'bg-primary/5 text-primary-dark border border-primary/25 dark:text-primary-light'
                    : 'bg-secondary/10 text-secondary-dark border border-secondary/30 dark:text-secondary-light'}`}>
                  {feedback.type === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}
                  <span>{feedback.text}</span>
                </div>)}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Select Examination")}{" *"}</label>
                  <select required value={formData.exam_id} onChange={(e: any) => setFormData({ ...formData, exam_id: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg">
                    <option value="">{t("Select Exam")}</option>
                    {meta.exams.map((ex: any) => (<option key={ex.id} value={ex.id}>{ex.name} ({ex.term})</option>))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Fee Title / Description")}{" *"}</label>
                  <input type="text" required value={formData.fee_title} onChange={(e: any) => setFormData({ ...formData, fee_title: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Fee Mode")}{" *"}</label>
                  <select value={formData.fee_kind} onChange={(e: any) => setFormData({ ...formData, fee_kind: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg">
                    <option value="base">{t("Base Exam Fee")}</option>
                    <option value="per_subject">{t("Per Subject Fee")}</option>
                    <option value="combined">Combined (Base + Per Subject)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Target Exam Type")}</label>
                  <select value={formData.exam_type} onChange={(e: any) => setFormData({ ...formData, exam_type: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg">
                    <option value="all">{t("All Types")}</option>
                    <option value="regular">{t("Regular")}</option>
                    <option value="improvement">{t("Improvement")}</option>
                    <option value="retake">{t("Retake")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Fee Status")}</label>
                  <select value={formData.status} onChange={(e: any) => setFormData({ ...formData, status: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg">
                    <option value="active">{t("Active")}</option>
                    <option value="inactive">{t("Inactive")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    Base Amount (BDT)
                  </label>
                  <input type="number" step="0.01" required value={formData.amount} onChange={(e: any) => setFormData({ ...formData, amount: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg font-mono"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    Per-Subject Fee (BDT)
                  </label>
                  <input type="number" step="0.01" value={formData.per_subject_amount} onChange={(e: any) => setFormData({ ...formData, per_subject_amount: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg font-mono"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    Late Fine / Penalty (BDT)
                  </label>
                  <input type="number" step="0.01" value={formData.late_fee} onChange={(e: any) => setFormData({ ...formData, late_fee: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg font-mono"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Payment Due Date")}</label>
                  <input type="date" value={formData.due_date} onChange={(e: any) => setFormData({ ...formData, due_date: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg"/>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Notes / Terms")}</label>
                  <input type="text" value={formData.description} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg"/>
                </div>

                {!editingFee && (
                  <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id="notify_fee_students"
                      checked={Boolean(formData.notify_students)}
                      onChange={(e: any) => setFormData({ ...formData, notify_students: e.target.checked })}
                      className="rounded accent-primary"
                    />
                    <label htmlFor="notify_fee_students" className="text-xs font-medium text-fg-muted cursor-pointer">
                      Notify eligible students about this exam fee (SMS with Email fallback)
                    </label>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-lg text-xs font-semibold text-fg-muted hover:bg-surface-muted hover:bg-surface-hover transition cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light transition cursor-pointer disabled:opacity-50 min-w-[120px] flex items-center justify-center">
                  {submitting ? (<div className="loader loader-sm loader-white"/>) : editingFee ? ('Update Fee Rule') : ('Save Fee Rule')}
                </button>
              </div>
            </form>
        </div>)}

      {deleteTarget && (<div className="bg-surface rounded-xl border border-secondary/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-fg">{t("Confirm Deletion")}</h3>
            <p className="text-xs text-fg-muted text-fg-subtle">{t("Remove exam fee")}{' '}<strong>{deleteTarget.fee_title}</strong>?</p>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeleteTarget(null)} className="px-3.5 py-1.5 rounded-lg text-xs border border-border text-fg-muted cursor-pointer">
              {t("Cancel")}</button>
            <button type="button" onClick={handleConfirmDelete} disabled={deleting} className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-secondary hover:bg-secondary-dark text-light disabled:opacity-50 cursor-pointer">
              {deleting ? 'Deleting...' : 'Confirm Delete'}
            </button>
          </div>
        </div>)}
    </div>);
}

export default function FeesExamPage() {
    return (
        <Suspense fallback={<div className="w-full py-12 flex justify-center"><div className="loader loader-sm" /></div>}>
            <FeesExamContent />
        </Suspense>
    );
}

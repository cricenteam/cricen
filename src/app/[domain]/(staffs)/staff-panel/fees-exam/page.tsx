'use client';
import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { FiPlus, FiSearch, FiEdit2, FiTrash2, FiDollarSign, FiCalendar, FiCheckCircle, FiAlertCircle, FiX } from 'react-icons/fi';
function FeesExamContent() {
    const params: any = useParams();
    const searchParams = useSearchParams();
    const domain = params?.domain || '';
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
        amount: '500.00',
        late_fee: '50.00',
        due_date: '',
        description: '',
        status: 'active'
    });
    useEffect(() => {
        async function loadMeta() {
            try {
                const res = await fetch(`/api/${domain}/exams/meta`);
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
            const res = await fetch(`/api/${domain}/exams/fees?${qParams.toString()}`);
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
            amount: '500.00',
            late_fee: '50.00',
            due_date: new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0],
            description: '',
            status: 'active'
        });
        setIsModalOpen(true);
    };
    const handleOpenEdit = (fee: any) => {
        setEditingFee(fee);
        setFormData({
            exam_id: fee.exam_id || '',
            fee_title: fee.fee_title || '',
            amount: fee.amount || '0.00',
            late_fee: fee.late_fee || '0.00',
            due_date: fee.due_date ? fee.due_date.split('T')[0] : '',
            description: fee.description || '',
            status: fee.status || 'active'
        });
        setIsModalOpen(true);
    };
    const handleSaveFee = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        try {
            const url = `/api/${domain}/exams/fees`;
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
            const res = await fetch(`/api/${domain}/exams/fees?id=${deleteTarget.id}`, { method: 'DELETE' });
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
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">Fee Rules Defined</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{pagination.total}</span>
            <span className="text-[11px] font-semibold text-secondary-dark dark:text-secondary-light">All Exams</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">Active Rules</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary-dark dark:text-secondary-light font-mono">{activeRules}</span>
            <span className="text-[11px] font-medium text-slate-500">Applicable</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">Total Collected (BDT)</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary dark:text-primary-light font-mono">৳{totalCollected.toFixed(2)}</span>
            <span className="text-[11px] font-medium text-primary/80 dark:text-primary-light/80">Cleared</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">Payment Records</p>
          <div className="flex items-baseline justify-between mt-1">
            <Link href={`/${domain}/staff-panel/payment-exam-list`} className="text-xs font-semibold text-primary dark:text-primary-light hover:underline">
              View All Payments &rarr;
            </Link>
            <span className="text-[11px] font-medium text-slate-500">Ledger</span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <FiSearch className="absolute left-3 top-2.5 text-slate-400 text-xs"/>
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-slate-400 transition"/>
            </div>

            <select value={selectedExam} onChange={(e: any) => setSelectedExam(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">All Examinations</option>
              {meta.exams.map((ex: any) => (<option key={ex.id} value={ex.id}>{ex.name} ({ex.term})</option>))}
            </select>

            <select value={selectedStatus} onChange={(e: any) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={handleOpenCreate} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition-colors cursor-pointer shadow-xs">
              <FiPlus className="text-sm"/> Configure Exam Fee
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2.5">Fee Title</th>
                <th className="px-3 py-2.5">Examination</th>
                <th className="px-3 py-2.5">Scope</th>
                <th className="px-3 py-2.5 font-mono text-right">Fee Amount</th>
                <th className="px-3 py-2.5 font-mono text-right">Late Fine</th>
                <th className="px-3 py-2.5">Due Date</th>
                <th className="px-3 py-2.5 text-center">Paid Collections</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (<tr>
                  <td colSpan={9} className="px-3 py-10 text-center">
                    <div className="flex items-center justify-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : fees.length === 0 ? (<tr>
                  <td colSpan={9} className="px-3 py-8 text-center text-slate-400">
                    No fee configurations found. Click &quot;Configure Exam Fee&quot; to add fees for examinations.
                  </td>
                </tr>) : (fees.map((row: any) => (<tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-white">{row.fee_title}</div>
                      {row.description && <div className="text-[10px] text-slate-400 line-clamp-1">{row.description}</div>}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-800 dark:text-slate-200">
                      <div>{row.exam_name}</div>
                      <div className="text-[10px] text-slate-400">{row.exam_term}</div>
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-600 dark:text-slate-300">
                      {[row.department_name, row.class_name, row.section_name, row.session_name].filter(Boolean).join(' • ') || 'Exam Default Scope'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                      ৳{parseFloat(row.amount).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-500 dark:text-slate-400">
                      ৳{parseFloat(row.late_fee || 0).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-[11px] font-mono text-slate-600 dark:text-slate-300">
                      {row.due_date ? new Date(row.due_date).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <Link href={`/${domain}/staff-panel/payment-exam-list?fee_id=${row.id}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30 hover:bg-secondary/15 transition">
                        ৳{parseFloat(row.total_collected || 0).toFixed(2)} ({row.paid_payments_count} paid)
                      </Link>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${row.status === 'active'
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'
                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1">
                      <button onClick={() => handleOpenEdit(row)} title="Edit Fee Rule" className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-primary transition cursor-pointer">
                        <FiEdit2 className="text-xs"/>
                      </button>
                      <button onClick={() => setDeleteTarget(row)} title="Delete Fee Rule" className="p-1 rounded text-slate-500 hover:text-primary-dark hover:bg-primary/10 transition cursor-pointer">
                        <FiTrash2 className="text-xs"/>
                      </button>
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span>
            Showing {fees.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0} to{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} entries
          </span>
          <div className="flex items-center gap-1 font-mono">
            <button onClick={() => fetchFees(pagination.page - 1)} disabled={pagination.page <= 1} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer">
              Previous
            </button>
            <span className="px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded font-bold text-slate-900 dark:text-white">
              {pagination.page} / {pagination.totalPages || 1}
            </span>
            <button onClick={() => fetchFees(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer">
              Next
            </button>
          </div>
        </div>
      </div>

      {isModalOpen && (<div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                {editingFee ? 'Edit Exam Fee Rule' : 'Configure New Exam Fee'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg">
                <FiX className="text-lg"/>
              </button>
            </div>

            <form onSubmit={handleSaveFee} className="p-6 space-y-4">
              {feedback && (<div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${feedback.type === 'error'
                    ? 'bg-primary/5 text-primary-dark border border-primary/25 dark:text-primary-light'
                    : 'bg-secondary/10 text-secondary-dark border border-secondary/30 dark:text-secondary-light'}`}>
                  {feedback.type === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}
                  <span>{feedback.text}</span>
                </div>)}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Select Examination *
                  </label>
                  <select required value={formData.exam_id} onChange={(e: any) => setFormData({ ...formData, exam_id: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="">Select Exam</option>
                    {meta.exams.map((ex: any) => (<option key={ex.id} value={ex.id}>{ex.name} ({ex.term})</option>))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Fee Title / Description *
                  </label>
                  <input type="text" required value={formData.fee_title} onChange={(e: any) => setFormData({ ...formData, fee_title: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Fee Status
                  </label>
                  <select value={formData.status} onChange={(e: any) => setFormData({ ...formData, status: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Fee Amount (BDT) *
                  </label>
                  <input type="number" step="0.01" required value={formData.amount} onChange={(e: any) => setFormData({ ...formData, amount: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Late Fine / Penalty (BDT)
                  </label>
                  <input type="number" step="0.01" value={formData.late_fee} onChange={(e: any) => setFormData({ ...formData, late_fee: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Payment Due Date
                  </label>
                  <input type="date" value={formData.due_date} onChange={(e: any) => setFormData({ ...formData, due_date: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Notes / Terms
                  </label>
                  <textarea rows={2} value={formData.description} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"></textarea>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition cursor-pointer disabled:opacity-50 min-w-[120px] flex items-center justify-center">
                  {submitting ? (<div className="loader loader-sm loader-white"/>) : editingFee ? ('Update Fee Rule') : ('Save Fee Rule')}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {deleteTarget && (<div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 w-full max-w-sm p-5 space-y-3 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Delete Exam Fee Rule</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Remove exam fee <strong>{deleteTarget.fee_title}</strong>?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={handleConfirmDelete} disabled={deleting} className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-white disabled:opacity-50 cursor-pointer">
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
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

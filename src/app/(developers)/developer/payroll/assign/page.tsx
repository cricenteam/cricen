'use client';
import { useState, useEffect, useContext, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { FiUsers, FiDollarSign, FiCheckCircle, FiClock, FiPlus, FiEdit3, FiTrash2, FiRefreshCw, FiCreditCard, FiArrowRight, FiAlertCircle } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function DeveloperPayrollAssignPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const searchParams = useSearchParams();
    const initialPayrollId = searchParams.get('payroll_id') || '';
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const isAdmin = Boolean(permissions.includes('payroll') ||
        permissions.includes('*') ||
        Number(user?.id) === 1 ||
        String(user?.email).toLowerCase() === 'tanvir004006@gmail.com');
    const [allocations, setAllocations] = useState<any>([]);
    const [payrolls, setPayrolls] = useState<any>([]);
    const [developers, setDevelopers] = useState<any>([]);
    const [stats, setStats] = useState<any>({
        total_allocated: 0,
        total_paid: 0,
        total_pending: 0,
        assigned_developers_count: 0,
        total_allocations: 0,
    });
    const [loading, setLoading] = useState<any>(true);
    const [saving, setSaving] = useState<any>(false);
    const [toast, setToast] = useState<any>(null);
    const [selectedPayrollFilter, setSelectedPayrollFilter] = useState<any>(initialPayrollId);
    const [selectedStatusFilter, setSelectedStatusFilter] = useState<any>('ALL');
    const [searchQuery, setSearchQuery] = useState<any>('');
    const [showAssignPanel, setShowAssignPanel] = useState<any>(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const [form, setForm] = useState<any>({
        payroll_id: initialPayrollId,
        developer_id: '',
        base_salary: 3000,
        bonus: 0,
        deductions: 0,
        payment_method: 'BANK_TRANSFER',
        notes: '',
    });
    const calculatedNet = useMemo(() => {
        const base = parseFloat(form.base_salary) || 0;
        const bon = parseFloat(form.bonus) || 0;
        const ded = parseFloat(form.deductions) || 0;
        return Math.max(0, base + bon - ded);
    }, [form.base_salary, form.bonus, form.deductions]);
    const showToastMsg = (msg: any, type: any = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3500);
    };
    const fetchAllocations = async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams();
            if (selectedPayrollFilter)
                params.append('payroll_id', selectedPayrollFilter as any);
            if (selectedStatusFilter !== 'ALL')
                params.append('status', selectedStatusFilter as any);
            const res = await fetch(`/api/marketing/developer/payroll/allocations?${params.toString()}`);
            const data = await res.json();
            if (data.success) {
                setAllocations(data.allocations || []);
                setStats(data.stats || {
                    total_allocated: 0,
                    total_paid: 0,
                    total_pending: 0,
                    assigned_developers_count: 0,
                    total_allocations: 0,
                });
                setPayrolls(data.payrolls || []);
                setDevelopers(data.developers || []);
                if (!form.payroll_id && data.payrolls?.length > 0) {
                    setForm((prev: any) => ({ ...prev, payroll_id: String(data.payrolls[0].id) }));
                }
            }
            else {
                showToastMsg(data.error || 'Failed to fetch allocations.', 'error');
            }
        }
        catch (err: any) {
            showToastMsg('Network connection error.', 'error');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchAllocations();
    }, [selectedPayrollFilter, selectedStatusFilter]);
    const handleAssignSubmit = async (e: any) => {
        e.preventDefault();
        if (!form.payroll_id || !form.developer_id) {
            showToastMsg('Please select a payroll cycle and developer.', 'error');
            return;
        }
        try {
            setSaving(true);
            const res = await fetch('/api/marketing/developer/payroll/allocations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
            });
            const data = await res.json();
            if (data.success) {
                showToastMsg('Developer assigned to payroll cycle successfully.');
                setShowAssignPanel(false);
                setForm({
                    payroll_id: form.payroll_id,
                    developer_id: '',
                    base_salary: 3000,
                    bonus: 0,
                    deductions: 0,
                    payment_method: 'BANK_TRANSFER',
                    notes: '',
                });
                fetchAllocations();
            }
            else {
                showToastMsg(data.error || 'Assignment failed.', 'error');
            }
        }
        catch (err: any) {
            showToastMsg('Network error while assigning developer.', 'error');
        }
        finally {
            setSaving(false);
        }
    };
    const handleUpdateItem = async (e: any) => {
        e.preventDefault();
        if (!editingItem)
            return;
        try {
            setSaving(true);
            const res = await fetch('/api/marketing/developer/payroll/allocations', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: editingItem.id,
                    base_salary: editingItem.base_salary,
                    bonus: editingItem.bonus,
                    deductions: editingItem.deductions,
                    payment_status: editingItem.payment_status,
                    payment_method: editingItem.payment_method,
                    notes: editingItem.notes,
                }),
            });
            const data = await res.json();
            if (data.success) {
                showToastMsg('Allocation updated successfully.');
                setEditingItem(null);
                fetchAllocations();
            }
            else {
                showToastMsg(data.error || 'Update failed.', 'error');
            }
        }
        catch (err: any) {
            showToastMsg('Network error while updating.', 'error');
        }
        finally {
            setSaving(false);
        }
    };
    const [confirmDeleteId, setConfirmDeleteId] = useState<any>(null);
    const handleDeleteItem = async (id: any) => {
        try {
            const res = await fetch(`/api/marketing/developer/payroll/allocations?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setConfirmDeleteId(null);
                showToastMsg('Allocation removed.');
                fetchAllocations();
            }
            else {
                showToastMsg(data.error || 'Removal failed.', 'error');
            }
        }
        catch (err: any) {
            showToastMsg('Network error.', 'error');
        }
    };
    const filteredAllocations = allocations.filter((item: any) => {
        if (!searchQuery.trim())
            return true;
        const q = searchQuery.toLowerCase();
        return (String(item.developer_name || '').toLowerCase().includes(q) ||
            String(item.developer_email || '').toLowerCase().includes(q) ||
            String(item.payroll_title || '').toLowerCase().includes(q) ||
            String(item.developer_role_name || '').toLowerCase().includes(q));
    });
    if (loading && allocations.length === 0) {
        return <LoadingScreen message="Loading developer payroll allocations..."/>;
    }
    return (<div className="w-full space-y-5">
      {toast && (<div className={`p-3 rounded border text-xs font-medium flex items-center justify-between ${toast.type === 'error'
                ? 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary dark:border-secondary'
                : 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary dark:border-primary'}`}>
          <span>{toast.msg}</span>
          <button type="button" onClick={() => setToast(null)} className="text-xs underline ml-4 cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-medium text-slate-900 dark:text-white tracking-tight">
            {t("Assign Salaries to Developers")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Allocate salary structures, bonuses, deductions, and payment methods for each staff member.")}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchAllocations} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-normal transition-colors cursor-pointer flex items-center gap-1.5">
            <FiRefreshCw className="text-xs"/>
            <span>{t("Refresh")}</span>
          </button>
          {isAdmin && (<button type="button" onClick={() => setShowAssignPanel(!showAssignPanel)} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-normal transition-colors cursor-pointer flex items-center gap-1.5">
              <FiPlus className="text-xs"/>
              <span>{showAssignPanel ? 'Close Form' : 'Assign Developer'}</span>
            </button>)}
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto text-xs">
        <Link href="/developer/payroll" className="px-3 py-1.5 rounded font-normal text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors">
          {t("Payroll Runs")}</Link>
        <Link href="/developer/payroll/assign" className="px-3 py-1.5 rounded font-medium bg-slate-900 text-white dark:bg-white dark:text-slate-900">
          {t("Assign to Developer")}</Link>
        <Link href="/developer/payroll/payments" className="px-3 py-1.5 rounded font-normal text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors">
          {t("Payroll Payments")}</Link>
        <Link href="/developer/my-salaries" className="px-3 py-1.5 rounded font-normal text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors">
          {t("My Salaries")}</Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-normal">{t("Total Allocated")}</span>
            <FiDollarSign className="text-primary text-sm"/>
          </div>
          <div className="text-lg font-medium text-slate-900 dark:text-white">
            ৳{Number(stats.total_allocated || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-400 font-normal">{t("Across all allocations")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-normal">{t("Paid Allocations")}</span>
            <FiCheckCircle className="text-primary text-sm"/>
          </div>
          <div className="text-lg font-medium text-slate-900 dark:text-white">
            ৳{Number(stats.total_paid || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-400 font-normal">{t("Successfully disbursed")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-normal">{t("Pending Payouts")}</span>
            <FiClock className="text-secondary text-sm"/>
          </div>
          <div className="text-lg font-medium text-slate-900 dark:text-white">
            ৳{Number(stats.total_pending || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-slate-400 font-normal">{t("Awaiting payment")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-normal">{t("Assigned Staff")}</span>
            <FiUsers className="text-secondary text-sm"/>
          </div>
          <div className="text-lg font-medium text-slate-900 dark:text-white">
            {Number(stats.assigned_developers_count || 0)}
          </div>
          <span className="text-[11px] text-slate-400 font-normal">{t("Distinct developers")}</span>
        </div>
      </div>

      {showAssignPanel && (<form onSubmit={handleAssignSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-xs space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-medium text-slate-900 dark:text-white">
                {t("Assign Salary to Developer")}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("Attach compensation and deduction breakdown for a specific cycle.")}</p>
            </div>
            <button type="button" onClick={() => setShowAssignPanel(false)} className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer">
              {t("Cancel")}</button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                {t("Target Payroll Cycle")}</label>
              <select required value={form.payroll_id} onChange={(e: any) => setForm({ ...form, payroll_id: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400 cursor-pointer">
                <option value="">{t("Select Payroll Run")}</option>
                {payrolls.map((p: any) => (<option key={p.id} value={p.id}>
                    {p.title} ({new Date(p.pay_period_start).toLocaleDateString()} {t("to")}{' '}{new Date(p.pay_period_end).toLocaleDateString()}) [{p.status}]
                  </option>))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                {t("Developer / Staff Member")}</label>
              <select required value={form.developer_id} onChange={(e: any) => setForm({ ...form, developer_id: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400 cursor-pointer">
                <option value="">{t("Select Developer")}</option>
                {developers.map((d: any) => (<option key={d.id} value={d.id}>
                    {d.name} ({d.email}) - {d.role_name}
                  </option>))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                Base Salary (৳)
              </label>
              <input type="number" min="0" step="0.01" required value={form.base_salary} onChange={(e: any) => setForm({ ...form, base_salary: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                Bonus / Incentive (৳)
              </label>
              <input type="number" min="0" step="0.01" value={form.bonus} onChange={(e: any) => setForm({ ...form, bonus: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                Deductions (৳)
              </label>
              <input type="number" min="0" step="0.01" value={form.deductions} onChange={(e: any) => setForm({ ...form, deductions: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                {t("Net Salary")}</label>
              <div className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white text-xs font-medium">
                ৳{calculatedNet.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                {t("Payment Method")}</label>
              <select value={form.payment_method} onChange={(e: any) => setForm({ ...form, payment_method: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400 cursor-pointer">
                <option value="BANK_TRANSFER">{t("Bank Transfer")}</option>
                <option value="BKASH">{t("bKash")}</option>
                <option value="NAGAD">{t("Nagad")}</option>
                <option value="ROCKET">{t("Rocket")}</option>
                <option value="CASH">{t("Cash")}</option>
                <option value="CRYPTO">{t("Crypto")}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                {t("Allocation Notes")}</label>
              <input type="text" value={form.notes} onChange={(e: any) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"/>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAssignPanel(false)} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-normal cursor-pointer">
              {t("Cancel")}</button>
            <button type="submit" disabled={saving} className="px-4 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-normal transition-colors cursor-pointer">
              {saving ? 'Assigning...' : 'Save Allocation'}
            </button>
          </div>
        </form>)}

      {editingItem && (<form onSubmit={handleUpdateItem} className="bg-white dark:bg-slate-900 border border-primary/25 dark:border-primary rounded p-5 shadow-xs space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-medium text-slate-900 dark:text-white">
                {t("Edit Developer Allocation")}{":"}{' '}{editingItem.developer_name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("Cycle")}{":"}{' '}{editingItem.payroll_title}
              </p>
            </div>
            <button type="button" onClick={() => setEditingItem(null)} className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer">
              {t("Cancel")}</button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                Base Salary (৳)
              </label>
              <input type="number" min="0" step="0.01" required value={editingItem.base_salary} onChange={(e: any) => setEditingItem({ ...editingItem, base_salary: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                Bonus (৳)
              </label>
              <input type="number" min="0" step="0.01" value={editingItem.bonus} onChange={(e: any) => setEditingItem({ ...editingItem, bonus: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                Deductions (৳)
              </label>
              <input type="number" min="0" step="0.01" value={editingItem.deductions} onChange={(e: any) => setEditingItem({ ...editingItem, deductions: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                {t("Payment Status")}</label>
              <select value={editingItem.payment_status} onChange={(e: any) => setEditingItem({ ...editingItem, payment_status: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400 cursor-pointer">
                <option value="UNPAID">{t("UNPAID")}</option>
                <option value="PENDING">{t("PENDING")}</option>
                <option value="PAID">{t("PAID")}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                {t("Payment Method")}</label>
              <select value={editingItem.payment_method || 'BANK_TRANSFER'} onChange={(e: any) => setEditingItem({ ...editingItem, payment_method: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400 cursor-pointer">
                <option value="BANK_TRANSFER">{t("Bank Transfer")}</option>
                <option value="BKASH">{t("bKash")}</option>
                <option value="NAGAD">{t("Nagad")}</option>
                <option value="ROCKET">{t("Rocket")}</option>
                <option value="CASH">{t("Cash")}</option>
                <option value="CRYPTO">{t("Crypto")}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">
                {t("Notes")}</label>
              <input type="text" value={editingItem.notes || ''} onChange={(e: any) => setEditingItem({ ...editingItem, notes: e.target.value })} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"/>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditingItem(null)} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-normal cursor-pointer">
              {t("Cancel")}</button>
            <button type="submit" disabled={saving} className="px-4 py-1.5 rounded bg-primary hover:bg-primary text-white text-xs font-normal transition-colors cursor-pointer">
              {saving ? 'Updating...' : 'Update Allocation'}
            </button>
          </div>
        </form>)}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select value={selectedPayrollFilter} onChange={(e: any) => setSelectedPayrollFilter(e.target.value)} className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-normal text-slate-700 dark:text-slate-300 cursor-pointer">
            <option value="">{t("All Payroll Cycles")}</option>
            {payrolls.map((p: any) => (<option key={p.id} value={p.id}>
                {p.title}
              </option>))}
          </select>

          <select value={selectedStatusFilter} onChange={(e: any) => setSelectedStatusFilter(e.target.value)} className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-normal text-slate-700 dark:text-slate-300 cursor-pointer">
            <option value="ALL">{t("All Statuses")}</option>
            <option value="UNPAID">{t("UNPAID")}</option>
            <option value="PAID">{t("PAID")}</option>
          </select>
        </div>

        <div className="w-full sm:w-64">
          <label className="block text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1">
            {t("Search Allocations")}</label>
          <input type="text" value={searchQuery} onChange={(e: any) => setSearchQuery(e.target.value)} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"/>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-normal">
                <th className="py-2.5 px-3">{t("Developer")}</th>
                <th className="py-2.5 px-3">{t("Payroll Cycle")}</th>
                <th className="py-2.5 px-3 text-right">{t("Base Salary")}</th>
                <th className="py-2.5 px-3 text-right">{t("Bonus")}</th>
                <th className="py-2.5 px-3 text-right">{t("Deductions")}</th>
                <th className="py-2.5 px-3 text-right">{t("Net Salary")}</th>
                <th className="py-2.5 px-3">{t("Method")}</th>
                <th className="py-2.5 px-3">{t("Status")}</th>
                <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {filteredAllocations.length === 0 ? (<tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400 font-normal">
                    {t("No developer salary allocations found. Click 'Assign Developer' to create one.")}</td>
                </tr>) : (filteredAllocations.map((item: any) => (<tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900 dark:text-white">
                        {item.developer_name}
                      </div>
                      <div className="text-[11px] text-slate-400 font-normal">
                        {item.developer_email} {t("&bull")}{";"}{' '}{item.developer_role_name}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-normal text-slate-900 dark:text-white">{item.payroll_title}</div>
                      <div className="text-[10px] text-slate-400 font-normal">
                        {new Date(item.pay_period_start).toLocaleDateString()} - {new Date(item.pay_period_end).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-normal">
                      ৳{Number(item.base_salary || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-right text-primary font-normal">
                      +৳{Number(item.bonus || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-right text-secondary font-normal">
                      -৳{Number(item.deductions || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      ৳{Number(item.net_salary || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] font-normal whitespace-nowrap">
                      {item.payment_method || 'BANK_TRANSFER'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-normal ${item.payment_status === 'PAID'
                ? 'bg-primary/10 text-primary dark:bg-primary/90 dark:text-primary'
                : 'bg-secondary/10 text-secondary dark:bg-secondary/90 dark:text-secondary'}`}>
                        {item.payment_status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                      {isAdmin && (<button type="button" onClick={() => setEditingItem(item)} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-normal transition-colors cursor-pointer">
                          {t("Edit")}</button>)}

                      {item.payment_status !== 'PAID' && isAdmin && (<Link href={`/developer/payroll/payments?allocation_id=${item.id}`} className="inline-block px-2 py-1 rounded bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-[11px] font-normal hover:bg-slate-800 transition-colors">
                          {t("Disburse")}</Link>)}

                      {isAdmin && (confirmDeleteId === item.id ? (<span className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => handleDeleteItem(item.id)} className="px-2 py-0.5 rounded bg-secondary text-white text-[10px] font-medium cursor-pointer">
                            {t("Confirm")}</button>
                          <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-1.5 py-0.5 rounded border border-slate-300 text-slate-600 text-[10px] cursor-pointer">
                            {t("Cancel")}</button>
                        </span>) : (<button type="button" onClick={() => setConfirmDeleteId(item.id)} className="p-1 rounded text-slate-400 hover:text-secondary transition-colors cursor-pointer">
                          <FiTrash2 className="text-xs"/>
                        </button>))}
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}

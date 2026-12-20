'use client';
import { useState, useEffect, useContext } from 'react';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { FiDollarSign, FiCalendar, FiUsers, FiCheckCircle, FiClock, FiAlertCircle, FiPlus, FiTrash2, FiEye, FiRefreshCw, FiArrowRight, FiCreditCard, FiShield } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function DeveloperPayrollPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const isAdmin = Boolean(permissions.includes('payroll') ||
        permissions.includes('*') ||
        Number(user?.id) === 1 ||
        String(user?.email).toLowerCase() === 'tanvir004006@gmail.com');
    const [payrolls, setPayrolls] = useState<any>([]);
    const [stats, setStats] = useState<any>({
        total_disbursed: 0,
        pending_payouts: 0,
        total_runs: 0,
        active_developers: 0,
    });
    const [developers, setDevelopers] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [statusFilter, setStatusFilter] = useState<any>('ALL');
    const [searchQuery, setSearchQuery] = useState<any>('');
    const [showCreatePanel, setShowCreatePanel] = useState<any>(false);
    const [selectedPayroll, setSelectedPayroll] = useState<any>(null);
    const [payrollDetail, setPayrollDetail] = useState<any>(null);
    const [detailLoading, setDetailLoading] = useState<any>(false);
    const [createForm, setCreateForm] = useState<any>({
        title: '',
        pay_period_start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
        pay_period_end: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0],
        notes: '',
        auto_seed_developers: true,
        default_base_salary: 3000,
    });
    const [saving, setSaving] = useState<any>(false);
    const [toast, setToast] = useState<any>(null);
    const showToastMsg = (msg: any, type: any = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3500);
    };
    const fetchPayrolls = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/developer/payroll');
            const data = await res.json();
            if (data.success) {
                setPayrolls(data.payrolls || []);
                setStats(data.stats || {
                    total_disbursed: 0,
                    pending_payouts: 0,
                    total_runs: 0,
                    active_developers: 0,
                });
                setDevelopers(data.developers || []);
            }
            else {
                showToastMsg(data.error || 'Failed to load payroll data.', 'error');
            }
        }
        catch (err: any) {
            showToastMsg('Network connection error while fetching payrolls.', 'error');
        }
        finally {
            setLoading(false);
        }
    };
    const fetchPayrollDetail = async (id: any) => {
        try {
            setDetailLoading(true);
            setSelectedPayroll(id);
            const res = await fetch(`/api/developer/payroll/${id}`);
            const data = await res.json();
            if (data.success) {
                setPayrollDetail(data);
            }
            else {
                showToastMsg(data.error || 'Failed to fetch payroll details.', 'error');
            }
        }
        catch (err: any) {
            showToastMsg('Failed to fetch details.', 'error');
        }
        finally {
            setDetailLoading(false);
        }
    };
    useEffect(() => {
        fetchPayrolls();
    }, []);
    const handleCreateSubmit = async (e: any) => {
        e.preventDefault();
        if (!createForm.title.trim() || !createForm.pay_period_start || !createForm.pay_period_end) {
            showToastMsg('Please provide a title and pay period dates.', 'error');
            return;
        }
        try {
            setSaving(true);
            let items: any[] = [];
            if (createForm.auto_seed_developers && developers.length > 0) {
                const base = parseFloat(createForm.default_base_salary) || 0;
                items = developers.map((dev: any) => ({
                    developer_id: dev.id,
                    base_salary: base,
                    bonus: 0,
                    deductions: 0,
                    payment_method: 'BANK_TRANSFER',
                    notes: '',
                }));
            }
            const payload: any = {
                title: createForm.title.trim(),
                pay_period_start: createForm.pay_period_start,
                pay_period_end: createForm.pay_period_end,
                notes: createForm.notes.trim(),
                items,
            };
            const res = await fetch('/api/developer/payroll', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                showToastMsg('Payroll run created successfully.');
                setShowCreatePanel(false);
                setCreateForm({
                    title: '',
                    pay_period_start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
                    pay_period_end: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0],
                    notes: '',
                    auto_seed_developers: true,
                    default_base_salary: 3000,
                });
                fetchPayrolls();
            }
            else {
                showToastMsg(data.error || 'Creation failed.', 'error');
            }
        }
        catch (err: any) {
            showToastMsg('Network error while creating payroll.', 'error');
        }
        finally {
            setSaving(false);
        }
    };
    const handleStatusUpdate = async (id: any, newStatus: any) => {
        try {
            const res = await fetch(`/api/developer/payroll/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus }),
            });
            const data = await res.json();
            if (data.success) {
                showToastMsg('Payroll status updated.');
                fetchPayrolls();
                if (selectedPayroll === id)
                    fetchPayrollDetail(id);
            }
            else {
                showToastMsg(data.error || 'Update failed.', 'error');
            }
        }
        catch (err: any) {
            showToastMsg('Network error.', 'error');
        }
    };
    const [confirmDeleteId, setConfirmDeleteId] = useState<any>(null);
    const handleDeletePayroll = async (id: any) => {
        try {
            const res = await fetch(`/api/developer/payroll/${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setConfirmDeleteId(null);
                showToastMsg('Payroll cycle deleted.');
                if (selectedPayroll === id) {
                    setSelectedPayroll(null);
                    setPayrollDetail(null);
                }
                fetchPayrolls();
            }
            else {
                showToastMsg(data.error || 'Deletion failed.', 'error');
            }
        }
        catch (err: any) {
            showToastMsg('Network error.', 'error');
        }
    };
    const filteredPayrolls = payrolls.filter((p: any) => {
        const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
        const matchesSearch = !searchQuery.trim() ||
            String(p.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            String(p.notes || '').toLowerCase().includes(searchQuery.toLowerCase());
        return matchesStatus && matchesSearch;
    });
    if (loading && payrolls.length === 0) {
        return <LoadingScreen message="Loading payroll cycles..."/>;
    }
    return (<div className="w-full space-y-5 text-fg">
      {toast && (<div className={`p-3 rounded-lg border text-xs font-medium flex items-center justify-between ${toast.type === 'error'
                ? 'bg-primary-soft text-primary border-primary-border'
                : 'bg-secondary-soft text-secondary border-secondary-border'}`}>
          <span>{toast.msg}</span>
          <button type="button" onClick={() => setToast(null)} className="text-xs underline ml-4 cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 magic-card p-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight">
            {t("Payroll & Salary Cycles")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Manage company payroll runs, salary disbursement schedules, and team compensation.")}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchPayrolls} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
            <FiRefreshCw className="text-xs"/>
            <span>{t("Refresh")}</span>
          </button>
          {isAdmin && (<button type="button" onClick={() => setShowCreatePanel(!showCreatePanel)} className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer">
              <FiPlus className="text-xs"/>
              <span>{showCreatePanel ? 'Close Form' : 'New Payroll Run'}</span>
            </button>)}
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-border pb-2 overflow-x-auto text-xs">
        <Link href="/developer/payroll" className="px-3 py-1.5 rounded-md font-medium bg-primary text-light">
          {t("Payroll Runs")}</Link>
        <Link href="/developer/payroll/assign" className="px-3 py-1.5 rounded-md font-normal text-fg-muted hover:text-fg hover:bg-surface-hover transition-colors">
          {t("Assign to Developer")}</Link>
        <Link href="/developer/payroll/payments" className="px-3 py-1.5 rounded-md font-normal text-fg-muted hover:text-fg hover:bg-surface-hover transition-colors">
          {t("Payroll Payments")}</Link>
        <Link href="/developer/my-salaries" className="px-3 py-1.5 rounded-md font-normal text-fg-muted hover:text-fg hover:bg-surface-hover transition-colors">
          {t("My Salaries")}</Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="magic-card p-4">
          <div className="flex items-center justify-between text-fg-muted mb-1">
            <span className="text-xs font-normal">{t("Total Disbursed")}</span>
            <FiCheckCircle className="text-secondary text-sm"/>
          </div>
          <div className="text-lg font-semibold text-fg tabular-nums">
            ৳{Number(stats.total_disbursed || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-fg-subtle font-normal">{t("Completed payouts")}</span>
        </div>

        <div className="magic-card p-4">
          <div className="flex items-center justify-between text-fg-muted mb-1">
            <span className="text-xs font-normal">{t("Pending Payouts")}</span>
            <FiClock className="text-primary text-sm"/>
          </div>
          <div className="text-lg font-semibold text-fg tabular-nums">
            ৳{Number(stats.pending_payouts || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          <span className="text-[11px] text-fg-subtle font-normal">{t("Awaiting disbursement")}</span>
        </div>

        <div className="magic-card p-4">
          <div className="flex items-center justify-between text-fg-muted mb-1">
            <span className="text-xs font-normal">{t("Total Payroll Runs")}</span>
            <FiCalendar className="text-primary text-sm"/>
          </div>
          <div className="text-lg font-semibold text-fg tabular-nums">
            {Number(stats.total_runs || 0)}
          </div>
          <span className="text-[11px] text-fg-subtle font-normal">{t("Recorded cycles")}</span>
        </div>

        <div className="magic-card p-4">
          <div className="flex items-center justify-between text-fg-muted mb-1">
            <span className="text-xs font-normal">{t("Active Developers")}</span>
            <FiUsers className="text-secondary text-sm"/>
          </div>
          <div className="text-lg font-semibold text-fg tabular-nums">
            {Number(stats.active_developers || developers.length || 0)}
          </div>
          <span className="text-[11px] text-fg-subtle font-normal">{t("Team staff on record")}</span>
        </div>
      </div>

      {showCreatePanel && (<form onSubmit={handleCreateSubmit} className="magic-card p-5 space-y-4">
          <div className="border-b border-border pb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-fg tracking-tight">
                {t("Create New Payroll Cycle")}</h2>
              <p className="text-xs text-fg-muted mt-0.5">
                {t("Set compensation period and allocate staff compensation.")}</p>
            </div>
            <button type="button" onClick={() => setShowCreatePanel(false)} className="text-xs text-fg-muted hover:text-fg cursor-pointer">
              {t("Cancel")}</button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-fg">
                {t("Cycle Title")}</label>
              <input type="text" required value={createForm.title} onChange={(e: any) => setCreateForm({ ...createForm, title: e.target.value })} className="input-style py-1.5 text-xs"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-fg">
                {t("Pay Period Start")}</label>
              <input type="date" required value={createForm.pay_period_start} onChange={(e: any) => setCreateForm({ ...createForm, pay_period_start: e.target.value })} className="input-style py-1.5 text-xs tabular-nums"/>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-fg">
                {t("Pay Period End")}</label>
              <input type="date" required value={createForm.pay_period_end} onChange={(e: any) => setCreateForm({ ...createForm, pay_period_end: e.target.value })} className="input-style py-1.5 text-xs tabular-nums"/>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-fg">
              {t("Notes & Description")}</label>
            <textarea rows={2} value={createForm.notes} onChange={(e: any) => setCreateForm({ ...createForm, notes: e.target.value })} className="input-style py-1.5 text-xs"/>
          </div>

          <div className="p-3 bg-bg-subtle border border-border rounded-lg space-y-3">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-normal text-fg">
              <input type="checkbox" checked={createForm.auto_seed_developers} onChange={(e: any) => setCreateForm({ ...createForm, auto_seed_developers: e.target.checked })} className="rounded accent-primary"/>
              <span>Automatically allocate all active developers ({developers.length} {t("found")}{")"}</span>
            </label>

            {createForm.auto_seed_developers && (<div className="max-w-xs space-y-1">
                <label className="text-xs font-normal text-fg-muted">
                  Default Base Salary (৳)
                </label>
                <input type="number" min="0" step="0.01" value={createForm.default_base_salary} onChange={(e: any) => setCreateForm({ ...createForm, default_base_salary: e.target.value })} className="input-style py-1.5 text-xs font-mono tabular-nums"/>
              </div>)}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowCreatePanel(false)} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
              {t("Cancel")}</button>
            <button type="submit" disabled={saving} className="magic-btn-primary px-4 py-1.5 text-xs cursor-pointer">
              {saving ? 'Creating...' : 'Create Payroll Cycle'}
            </button>
          </div>
        </form>)}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto text-xs">
          {['ALL', 'DRAFT', 'APPROVED', 'PAID', 'CANCELLED'].map((st: any) => (<button key={st} type="button" onClick={() => setStatusFilter(st)} className={`px-2.5 py-1 rounded-md text-xs transition-colors cursor-pointer ${statusFilter === st
                ? 'bg-primary text-light font-medium'
                : 'bg-surface text-fg-muted border border-border hover:bg-surface-hover font-normal'}`}>
              {st}
            </button>))}
        </div>

        <div className="w-full sm:w-64">
          <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
            {t("Search Payrolls")}</label>
          <input type="text" value={searchQuery} onChange={(e: any) => setSearchQuery(e.target.value)} className="input-style py-1.5 text-xs"/>
        </div>
      </div>

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-bg-subtle text-fg-muted font-medium">
                <th className="py-2.5 px-3">{t("Title & Notes")}</th>
                <th className="py-2.5 px-3">{t("Pay Period")}</th>
                <th className="py-2.5 px-3">{t("Status")}</th>
                <th className="py-2.5 px-3 text-right">{t("Total Amount")}</th>
                <th className="py-2.5 px-3 text-center">{t("Allocations")}</th>
                <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-fg">
              {filteredPayrolls.length === 0 ? (<tr>
                  <td colSpan={6} className="py-8 text-center text-fg-subtle font-normal">
                    {t("No payroll cycles found matching criteria.")}</td>
                </tr>) : (filteredPayrolls.map((p: any) => {
            const statusColors: any = {
                DRAFT: 'magic-pill',
                APPROVED: 'magic-pill-primary',
                PAID: 'magic-pill-secondary',
                CANCELLED: 'magic-pill-primary',
            };
            const isSelected = selectedPayroll === p.id;
            return (<tr key={p.id} className={`hover:bg-surface-hover transition-colors ${isSelected ? 'bg-bg-subtle' : ''}`}>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-fg">
                          {p.title}
                        </div>
                        {p.notes && (<div className="text-[11px] text-fg-muted truncate max-w-xs font-normal">
                            {p.notes}
                          </div>)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-[11px] font-normal tabular-nums">
                        <div>{new Date(p.pay_period_start).toLocaleDateString()}</div>
                        <div className="text-fg-subtle">{t("to")}{' '}{new Date(p.pay_period_end).toLocaleDateString()}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`text-[10px] ${statusColors[p.status] || statusColors.DRAFT}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-fg whitespace-nowrap tabular-nums">
                        ৳{Number(p.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap tabular-nums">
                        <span className="font-normal text-fg">
                          {p.paid_count || 0} / {p.developer_count || 0}
                        </span>
                        <span className="text-[10px] text-fg-subtle block font-normal">{t("paid staff")}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                        <button type="button" onClick={() => fetchPayrollDetail(p.id)} className="magic-btn-secondary px-2 py-1 text-[11px] cursor-pointer">
                          {isSelected ? 'Close' : 'Details'}
                        </button>

                        <Link href={`/developer/payroll/assign?payroll_id=${p.id}`} className="magic-btn-secondary inline-flex px-2 py-1 text-[11px]">
                          {t("Assign Staff")}</Link>

                        {isAdmin && (<select value={p.status} onChange={(e: any) => handleStatusUpdate(p.id, e.target.value)} className="input-style inline-block w-auto px-1.5 py-1 text-[11px] cursor-pointer">
                            <option value="DRAFT">{t("DRAFT")}</option>
                            <option value="APPROVED">{t("APPROVED")}</option>
                            <option value="PAID">{t("PAID")}</option>
                            <option value="CANCELLED">{t("CANCELLED")}</option>
                          </select>)}

                        {isAdmin && (confirmDeleteId === p.id ? (<span className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => handleDeletePayroll(p.id)} className="magic-btn-primary px-2 py-0.5 text-[10px] cursor-pointer">
                              {t("Confirm")}</button>
                            <button type="button" onClick={() => setConfirmDeleteId(null)} className="magic-btn-secondary px-1.5 py-0.5 text-[10px] cursor-pointer">
                              {t("Cancel")}</button>
                          </span>) : (<button type="button" onClick={() => setConfirmDeleteId(p.id)} className="p-1 rounded text-fg-subtle hover:text-primary transition-colors cursor-pointer">
                            <FiTrash2 className="text-xs"/>
                          </button>))}
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedPayroll && payrollDetail && (<div className="magic-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-semibold text-fg tracking-tight">
                {t("Payroll Cycle Breakdown")}{":"}{' '}{payrollDetail.payroll?.title}
              </h2>
              <p className="text-xs text-fg-muted tabular-nums">
                {t("Period")}{":"}{' '}{new Date(payrollDetail.payroll?.pay_period_start).toLocaleDateString()} {t("to")}{' '}{new Date(payrollDetail.payroll?.pay_period_end).toLocaleDateString()} {"| "}{t("Total: ৳")}{Number(payrollDetail.payroll?.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link href={`/developer/payroll/assign?payroll_id=${payrollDetail.payroll?.id}`} className="magic-btn-primary px-3 py-1 text-xs">
                {t("Manage Staff Allocations")}</Link>
              <button type="button" onClick={() => {
                setSelectedPayroll(null);
                setPayrollDetail(null);
            }} className="magic-btn-secondary px-2 py-1 text-xs cursor-pointer">
                {t("Close Drawer")}</button>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-medium text-fg-muted tabular-nums">
              Staff Allocations ({payrollDetail.items?.length || 0})
            </h3>
            <div className="border border-border rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-bg-subtle text-fg-muted text-[11px] border-b border-border">
                    <th className="py-2 px-3">{t("Developer")}</th>
                    <th className="py-2 px-3">{t("Base Salary")}</th>
                    <th className="py-2 px-3">{t("Bonus")}</th>
                    <th className="py-2 px-3">{t("Deductions")}</th>
                    <th className="py-2 px-3">{t("Net Salary")}</th>
                    <th className="py-2 px-3">{t("Status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-[11px]">
                  {(!payrollDetail.items || payrollDetail.items.length === 0) ? (<tr>
                      <td colSpan={6} className="py-4 text-center text-fg-subtle">
                        {t("No developer allocations attached yet. Click 'Manage Staff Allocations' to assign.")}</td>
                    </tr>) : (payrollDetail.items.map((item: any) => (<tr key={item.id}>
                        <td className="py-2 px-3 font-medium text-fg">
                          {item.developer_name}
                          <span className="text-[10px] text-fg-subtle block font-normal">{item.developer_email}</span>
                        </td>
                        <td className="py-2 px-3 font-mono font-normal tabular-nums">৳{Number(item.base_salary || 0).toFixed(2)}</td>
                        <td className="py-2 px-3 font-mono font-normal text-secondary tabular-nums">+৳{Number(item.bonus || 0).toFixed(2)}</td>
                        <td className="py-2 px-3 font-mono font-normal text-primary tabular-nums">-৳{Number(item.deductions || 0).toFixed(2)}</td>
                        <td className="py-2 px-3 font-mono font-semibold text-fg tabular-nums">৳{Number(item.net_salary || 0).toFixed(2)}</td>
                        <td className="py-2 px-3">
                          <span className={`text-[10px] ${item.payment_status === 'PAID'
                    ? 'magic-pill-secondary'
                    : 'magic-pill-primary'}`}>
                            {item.payment_status}
                          </span>
                        </td>
                      </tr>)))}
                </tbody>
              </table>
            </div>
          </div>
        </div>)}
    </div>);
}

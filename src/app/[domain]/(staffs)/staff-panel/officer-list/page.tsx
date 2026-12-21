'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { FiUsers, FiUserPlus, FiDollarSign, FiSearch, FiEdit2, FiTrash2, FiEye, FiRefreshCw, FiCheck, FiX, FiMail, FiPhone, FiCreditCard, FiAlertCircle } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
const DEPARTMENTS = [
    'All',
    'Administration',
    'Accounts',
    'Hall',
    'Library',
    'Club',
    'Hostel',
    'Inventory',
    'General'
];
export default function OfficerListPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const router = useRouter();
    const { website } = useTenantWebsite();
    const domain = params?.domain || '';
    const currency = website?.currency_symbol || (website?.currency ? `${website.currency} ` : 'BDT ');
    const [officers, setOfficers] = useState<any>([]);
    const [stats, setStats] = useState<any>({
        total: 0,
        active: 0,
        pending: 0,
        inactive: 0,
        departments: 0
    });
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [debouncedSearch, setDebouncedSearch] = useState<any>('');
    const [selectedDepartment, setSelectedDepartment] = useState<any>('All');
    const [selectedStatus, setSelectedStatus] = useState<any>('all');
    const [page, setPage] = useState<any>(1);
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchTerm);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);
    const [pagination, setPagination] = useState<any>({ page: 1, limit: 50, total: 0, totalPages: 1 });
    const [inlineDeleteId, setInlineDeleteId] = useState<any>(null);
    const [deletingId, setDeletingId] = useState<any>(null);
    const [viewDrawerOpen, setViewDrawerOpen] = useState<any>(false);
    const [selectedOfficer, setSelectedOfficer] = useState<any>(null);
    const [resendingId, setResendingId] = useState<any>(null);
    const [toastMessage, setToastMessage] = useState<any>(null);
    const [toastError, setToastError] = useState<any>(null);
    const showToast = useCallback((msg: any, isErr: any = false) => {
        if (isErr) {
            setToastError(msg);
            setTimeout(() => setToastError(null), 4000);
        }
        else {
            setToastMessage(msg);
            setTimeout(() => setToastMessage(null), 3000);
        }
    }, []);
    const fetchOfficers = useCallback(async () => {
        if (!domain)
            return;
        try {
            setLoading(true);
            const queryParams = new URLSearchParams();
            if (debouncedSearch)
                queryParams.set('search', debouncedSearch);
            if (selectedDepartment && selectedDepartment !== 'All') {
                queryParams.set('department', selectedDepartment);
            }
            if (selectedStatus && selectedStatus !== 'all') {
                queryParams.set('status', selectedStatus);
            }
            queryParams.set('page', String(page));
            queryParams.set('limit', '50');
            const res = await fetch(`/api/${domain}/staff-panel/officers?${queryParams.toString()}`);
            const data = await res.json();
            if (data.success) {
                setOfficers(data.officers || []);
                if (data.pagination)
                    setPagination(data.pagination);
                if (data.stats)
                    setStats(data.stats);
            }
            else {
                showToast(data.error || 'Failed to load officers.', true);
            }
        }
        catch (err: any) {
            console.error('Failed to fetch officers:', err);
            showToast('Network error loading officers roster.', true);
        }
        finally {
            setLoading(false);
        }
    }, [domain, debouncedSearch, selectedDepartment, selectedStatus, page, showToast]);
    useEffect(() => {
        fetchOfficers();
    }, [fetchOfficers]);
    const handleDeleteOfficer = async (id: any, name: any) => {
        try {
            setDeletingId(id);
            const res = await fetch(`/api/${domain}/staff-panel/officers?id=${id}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (data.success) {
                showToast(`Officer ${name} removed successfully.`);
                setInlineDeleteId(null);
                if (selectedOfficer?.id === id) {
                    setViewDrawerOpen(false);
                    setSelectedOfficer(null);
                }
                fetchOfficers();
            }
            else {
                showToast(data.error || 'Failed to delete officer.', true);
            }
        }
        catch (err: any) {
            console.error('Delete error:', err);
            showToast('Error deleting officer.', true);
        }
        finally {
            setDeletingId(null);
        }
    };
    const handleResendInvite = async (officerId: any) => {
        try {
            setResendingId(officerId);
            const res = await fetch(`/api/${domain}/staff-panel/officers/resend-invite`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ officerId })
            });
            const data = await res.json();
            if (data.success) {
                showToast('Fresh verification invitation dispatched to officer’s email.');
            }
            else {
                showToast(data.error || 'Failed to resend invitation.', true);
            }
        }
        catch (err: any) {
            console.error('Error resending invite:', err);
            showToast('Error resending verification invite.', true);
        }
        finally {
            setResendingId(null);
        }
    };
    const handleOpenDrawer = (officer: any) => {
        setSelectedOfficer(officer);
        setViewDrawerOpen(true);
    };
    return (<div className="w-full space-y-6 pb-16">
      {toastMessage && (<div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-primary text-light text-sm font-medium rounded-lg animate-in fade-in slide-in-from-top-2 duration-200">
          <FiCheck className="w-4 h-4 shrink-0"/>
          <span>{toastMessage}</span>
        </div>)}
      {toastError && (<div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-secondary text-light text-sm font-medium rounded-lg animate-in fade-in slide-in-from-top-2 duration-200">
          <FiX className="w-4 h-4 shrink-0"/>
          <span>{toastError}</span>
        </div>)}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-fg-subtle mb-1">
            <Link href={`/${domain}/staff-panel`} className="hover:text-primary transition-colors">
              {t("Staff Portal")}</Link>
            <span>/</span>
            <span className="text-fg font-medium">{t("Officers Roster")}</span>
          </div>
          <h1 className="text-2xl font-bold text-fg flex items-center gap-2.5">
            <FiUsers className="text-primary w-6 h-6"/>
            {t("Administrative Officers Directory")}</h1>
          <p className="text-xs sm:text-sm text-fg-subtle mt-0.5">
            {t("Manage administrative officers, assigned department placements, and direct payroll scales.")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href={`/${domain}/staff-panel/officer-payroll`} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-border bg-surface bg-surface-hover hover:bg-bg-subtle hover:bg-surface-muted text-fg-muted text-fg text-xs font-medium transition">
            <FiDollarSign className="w-4 h-4 text-primary"/>
            {t("Officer Payroll Scales")}</Link>

          <Link href={`/${domain}/staff-panel/officer-registration`} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-light text-xs font-semibold transition cursor-pointer">
            <FiUserPlus className="w-4 h-4"/>
            {t("Register New Officer")}</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl border border-border bg-surface">
          <p className="text-[11px] font-medium uppercase tracking-wider text-fg-subtle">
            {t("Total Officers")}</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold font-mono text-fg">
              {stats.total ?? officers.length}
            </span>
            <span className="text-xs font-medium text-primary">
              {t("Enrolled")}</span>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-surface">
          <p className="text-[11px] font-medium uppercase tracking-wider text-fg-subtle">
            {t("Active On-Duty")}</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold font-mono text-primary">
              {stats.active || 0}
            </span>
            <span className="text-xs font-medium text-primary">
              {t("Verified")}</span>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-surface">
          <p className="text-[11px] font-medium uppercase tracking-wider text-fg-subtle">
            {t("Pending Setup")}</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold font-mono text-secondary">
              {stats.pending || 0}
            </span>
            <span className="text-xs font-medium text-secondary">
              {t("Invitation Sent")}</span>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-surface">
          <p className="text-[11px] font-medium uppercase tracking-wider text-fg-subtle">
            {t("Units / Depts")}</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold font-mono text-fg">
              {stats.departments || 8}
            </span>
            <span className="text-xs font-medium text-fg-subtle">
              {t("Operational")}</span>
          </div>
        </div>
      </div>

      <div className="p-4 rounded-xl border border-border bg-surface space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <FiSearch className="w-4 h-4 text-fg-subtle absolute left-3 top-2.5 pointer-events-none"/>
            <input type="text" value={searchTerm} onChange={(e: any) => { setSearchTerm(e.target.value); setPage(1); }} placeholder={t("Search by name, email, phone, or designation...")} className="w-full text-xs pl-9 pr-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary"/>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select value={selectedDepartment} onChange={(e: any) => { setSelectedDepartment(e.target.value); setPage(1); }} className="text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-2 focus:ring-primary">
              {DEPARTMENTS.map((dept: any) => (<option key={dept} value={dept}>
                  {dept === 'All' ? 'All Departments' : dept}
                </option>))}
            </select>

            <select value={selectedStatus} onChange={(e: any) => { setSelectedStatus(e.target.value); setPage(1); }} className="text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-2 focus:ring-primary">
              <option value="all">{t("All Statuses")}</option>
              <option value="active">Active (Verified)</option>
              <option value="pending">{t("Pending Verification")}</option>
              <option value="inactive">{t("Inactive")}</option>
            </select>

            <button type="button" onClick={fetchOfficers} disabled={loading} className="p-2 rounded-lg border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover transition cursor-pointer" title={t("Refresh Roster")}>
              <FiRefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}/>
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-bg-subtle bg-surface-hover border-b border-border text-fg-muted font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">{t("Officer Profile")}</th>
                <th className="py-3 px-4">{t("Department & Role")}</th>
                <th className="py-3 px-4">{t("Contact Info")}</th>
                <th className="py-3 px-4">{t("Direct Payroll Scale")}</th>
                <th className="py-3 px-4 text-center">{t("Status")}</th>
                <th className="py-3 px-4 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (<tr>
                  <td colSpan={6} className="py-12 text-center">
                    <div className="flex justify-center items-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : officers.length === 0 ? (<tr>
                  <td colSpan={6} className="py-12 text-center text-fg-subtle">
                    <FiUsers className="w-8 h-8 mx-auto mb-2 text-fg-muted"/>
                    <p className="text-sm font-medium text-fg-muted">
                      {t("No officers found")}</p>
                    <p className="text-xs text-fg-subtle mt-1">
                      {searchTerm || selectedDepartment !== 'All' || selectedStatus !== 'all'
                ? 'Try clearing your filters or search query.'
                : 'Register an officer to populate this roster.'}
                    </p>
                  </td>
                </tr>) : (officers.map((officer: any) => (<React.Fragment key={officer.id}>
                    <tr className="hover:bg-bg-subtle hover:bg-surface-hover transition">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {officer.photo_url ? (<img src={officer.photo_url} alt={officer.name} className="w-10 h-10 rounded-full object-cover border border-border"/>) : (<div className="w-10 h-10 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-sm border border-primary/20">
                              {officer.name.charAt(0).toUpperCase()}
                            </div>)}
                          <div>
                            <span className="font-semibold text-fg block hover:text-primary cursor-pointer" onClick={() => handleOpenDrawer(officer)}>
                              {officer.name}
                            </span>
                            <span className="text-[11px] text-fg-subtle font-mono">
                              {t("ID: #")}{officer.id}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-muted bg-surface-hover text-fg-muted border border-border">
                            {officer.department || 'General'}
                          </span>
                          <span className="text-xs text-fg-muted text-fg block font-medium">
                            {officer.designation || 'Officer'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-0.5 text-fg-muted">
                          <div className="flex items-center gap-1.5 text-xs">
                            <FiMail className="w-3 h-3 text-fg-subtle shrink-0"/>
                            <span>{officer.email}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-fg-subtle">
                            <FiPhone className="w-3 h-3 text-fg-subtle shrink-0"/>
                            <span>{officer.phone}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        {officer.payroll_id ? (<div className="space-y-0.5">
                            <div className="flex items-center gap-1 font-semibold text-fg">
                              <span className="text-primary">
                                {officer.payroll_title || 'Payroll Scale'}
                              </span>
                              {officer.payroll_grade_code && (<span className="text-[10px] px-1.5 py-0.2 rounded bg-primary/10 text-primary border border-primary/20 font-mono">
                                  {officer.payroll_grade_code}
                                </span>)}
                            </div>
                            <div className="text-[11px] text-primary-dark dark:text-primary-light font-mono font-medium">
                              {t("Net")}{":"}{' '}{currency}{Number(officer.payroll_net_salary || officer.salary || 0).toLocaleString()} {"/"}{t("mo")}</div>
                          </div>) : (<span className="text-fg-subtle text-xs italic">
                            {t("No payroll assigned")}</span>)}
                      </td>

                      <td className="py-3 px-4 text-center">
                        {officer.is_active && officer.is_registered ? (<span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary"/>
                            {t("Active")}</span>) : !officer.is_registered ? (<span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-secondary/10 text-secondary border border-secondary/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-secondary"/>
                            {t("Pending Setup")}</span>) : (<span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-surface-muted bg-surface-hover text-fg-muted text-fg-subtle border border-border">
                            {t("Inactive")}</span>)}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button type="button" onClick={() => handleOpenDrawer(officer)} className="p-1.5 rounded-md text-fg-muted text-fg-subtle hover:text-primary hover:bg-surface-muted hover:bg-surface-hover transition cursor-pointer" title={t("Quick View Officer")}>
                            <FiEye className="w-3.5 h-3.5"/>
                          </button>

                          <Link href={`/${domain}/staff-panel/officer-update?id=${officer.id}`} className="p-1.5 rounded-md text-fg-muted text-fg-subtle hover:text-primary hover:bg-surface-muted hover:bg-surface-hover transition cursor-pointer" title="Edit Officer & Payroll">
                            <FiEdit2 className="w-3.5 h-3.5"/>
                          </Link>

                          <Link href={`/${domain}/staff-panel/officer-id-card?officer_id=${officer.id}`} className="p-1.5 rounded-md text-fg-muted text-fg-subtle hover:text-primary hover:bg-surface-muted hover:bg-surface-hover transition cursor-pointer" title="Officer ID Card">
                            <FiCreditCard className="w-3.5 h-3.5"/>
                          </Link>

                          {!officer.is_registered && (<button type="button" onClick={() => handleResendInvite(officer.id)} disabled={resendingId === officer.id} className="p-1.5 rounded-md text-secondary hover:bg-secondary/10 transition cursor-pointer disabled:opacity-50" title={t("Resend Activation Invite")}>
                              <FiMail className={`w-3.5 h-3.5 ${resendingId === officer.id ? 'animate-pulse' : ''}`}/>
                            </button>)}

                          <button type="button" onClick={() => setInlineDeleteId(inlineDeleteId === officer.id ? null : officer.id)} className="p-1.5 rounded-md text-fg-subtle hover:text-secondary hover:bg-secondary/10 transition cursor-pointer" title={t("Delete Officer")}>
                            <FiTrash2 className="w-3.5 h-3.5"/>
                          </button>
                        </div>
                      </td>
                    </tr>

                    {inlineDeleteId === officer.id && (<tr className="bg-secondary/10 border-b border-secondary/20 animate-in fade-in duration-150">
                        <td colSpan={6} className="py-3 px-4">
                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-secondary-dark dark:text-secondary-light">
                              <FiAlertCircle className="w-4 h-4 text-secondary shrink-0"/>
                              <span className="text-xs font-semibold">
                                {t("Delete officer")}{' '}{officer.name}{t("? This will remove all associated salary records and login sessions permanently.")}</span>
                            </div>

                            <div className="flex items-center gap-2 self-end sm:self-auto">
                              <button type="button" onClick={() => setInlineDeleteId(null)} className="px-3 py-1 rounded-md text-xs font-medium border border-border bg-surface bg-surface-hover text-fg-muted text-fg hover:bg-bg-subtle hover:bg-surface-muted transition cursor-pointer">
                                {t("Cancel")}</button>
                              <button type="button" onClick={() => handleDeleteOfficer(officer.id, officer.name)} disabled={deletingId === officer.id} className="px-3.5 py-1 rounded-md text-xs font-semibold bg-secondary hover:bg-secondary-dark text-light transition cursor-pointer disabled:opacity-50 min-w-[100px] flex items-center justify-center">
                                {deletingId === officer.id ? (<div className="loader loader-sm loader-white"/>) : ('Confirm Delete')}
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>)}
                  </React.Fragment>)))}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (<div className="flex items-center justify-between px-4 py-3 border-t border-border bg-bg-subtle bg-surface-hover text-xs text-fg-subtle">
            <span>
              {t("Showing")}{' '}{(page - 1) * pagination.limit + 1} {t("to")}{' '}{Math.min(page * pagination.limit, pagination.total)} {t("of")}{' '}{pagination.total} {t("officers")}</span>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => setPage((p: any) => Math.max(1, p - 1))} disabled={page <= 1} className="px-2.5 py-1 rounded border border-border disabled:opacity-40 hover:bg-surface-muted hover:bg-surface-hover transition cursor-pointer">
                {t("Previous")}</button>
              <span className="px-2 font-mono font-medium">
                {page} / {pagination.totalPages}
              </span>
              <button type="button" onClick={() => setPage((p: any) => Math.min(pagination.totalPages, p + 1))} disabled={page >= pagination.totalPages} className="px-2.5 py-1 rounded border border-border disabled:opacity-40 hover:bg-surface-muted hover:bg-surface-hover transition cursor-pointer">
                {t("Next")}</button>
            </div>
          </div>)}
      </div>

      {viewDrawerOpen && selectedOfficer && (<div className="fixed inset-0 z-40 flex justify-end bg-dark/60 backdrop-blur-2xs transition-opacity animate-in fade-in duration-200">
          <div className="w-full max-w-md h-full bg-surface border-l border-border p-6 overflow-y-auto space-y-6 shadow-2xl">
            <div className="flex items-start justify-between pb-4 border-b border-border">
              <div className="flex items-center gap-3">
                {selectedOfficer.photo_url ? (<img src={selectedOfficer.photo_url} alt={selectedOfficer.name} className="w-12 h-12 rounded-xl object-cover border border-border"/>) : (<div className="w-12 h-12 rounded-xl bg-primary/10 text-primary font-bold flex items-center justify-center text-lg">
                    {selectedOfficer.name.charAt(0).toUpperCase()}
                  </div>)}
                <div>
                  <h3 className="text-base font-bold text-fg">
                    {selectedOfficer.name}
                  </h3>
                  <p className="text-xs text-primary font-medium">
                    {selectedOfficer.designation} — {selectedOfficer.department}
                  </p>
                </div>
              </div>

              <button type="button" onClick={() => setViewDrawerOpen(false)} className="p-1 rounded-lg text-fg-subtle hover:text-fg-muted hover:text-fg hover:bg-surface-muted hover:bg-surface-hover transition cursor-pointer">
                <FiX className="w-5 h-5"/>
              </button>
            </div>

            <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-fg-muted">
                  {t("Assigned Payroll Scale")}{":"}</span>
                <span className="font-mono text-primary font-bold">
                  {selectedOfficer.payroll_title || 'None'}
                </span>
              </div>
              {selectedOfficer.payroll_grade_code && (<div className="flex items-center justify-between text-xs">
                  <span className="text-fg-subtle">{t("Grade Code")}{":"}</span>
                  <span className="font-mono text-fg-muted">
                    {selectedOfficer.payroll_grade_code}
                  </span>
                </div>)}
              <div className="flex items-center justify-between text-xs pt-1 border-t border-primary/15 font-bold text-primary">
                <span>{t("Net Monthly Salary")}{":"}</span>
                <span className="font-mono text-sm">
                  {currency}{Number(selectedOfficer.payroll_net_salary || selectedOfficer.salary || 0).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <h4 className="font-semibold text-fg uppercase tracking-wider text-[11px]">
                {t("Profile Information")}</h4>

              <div className="grid grid-cols-2 gap-2 text-fg-muted">
                <span className="text-fg-subtle">{t("Email")}{":"}</span>
                <span className="font-medium text-right break-all">{selectedOfficer.email}</span>

                <span className="text-fg-subtle">{t("Phone")}{":"}</span>
                <span className="font-medium text-right">{selectedOfficer.phone}</span>

                <span className="text-fg-subtle">{t("Joining Date")}{":"}</span>
                <span className="font-medium text-right font-mono">{selectedOfficer.joining_date || 'N/A'}</span>

                <span className="text-fg-subtle">{t("NID Number")}{":"}</span>
                <span className="font-medium text-right font-mono">{selectedOfficer.nid_number || 'N/A'}</span>

                <span className="text-fg-subtle">{t("Gender / Blood")}{":"}</span>
                <span className="font-medium text-right">
                  {selectedOfficer.gender || 'male'} / {selectedOfficer.blood_group || 'N/A'}
                </span>

                <span className="text-fg-subtle">{t("Address")}{":"}</span>
                <span className="font-medium text-right">{selectedOfficer.address || 'N/A'}</span>
              </div>

              {selectedOfficer.bio && (<div className="pt-2 border-t border-border space-y-1">
                  <span className="text-fg-subtle block">{t("Bio & Responsibilities")}{":"}</span>
                  <p className="text-fg-muted text-xs bg-bg-subtle bg-surface-hover p-2.5 rounded-lg">
                    {selectedOfficer.bio}
                  </p>
                </div>)}
            </div>

            <div className="pt-4 border-t border-border flex items-center justify-between gap-2">
              <Link href={`/${domain}/staff-panel/officer-update?id=${selectedOfficer.id}`} className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-dark text-light text-xs font-semibold transition">
                <FiEdit2 className="w-3.5 h-3.5"/>
                {t("Edit Full Profile")}</Link>
              <button type="button" onClick={() => setViewDrawerOpen(false)} className="px-4 py-2.5 rounded-lg border border-border text-fg-muted hover:bg-surface-muted hover:bg-surface-hover text-xs font-medium transition cursor-pointer">
                {t("Close")}</button>
            </div>
          </div>
        </div>)}
    </div>);
}

'use client';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function SalaryAssignmentManager({ roleType = 'teacher', title, subtitle }: any) {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useTenantWebsite();
    const isTeacher = roleType === 'teacher';
    const salariesApi = getApiEndpoint(isTeacher ? 'staff/panel/teacher-salaries' : 'staff/panel/officer-salaries');
    const payrollsApi = getApiEndpoint(isTeacher ? 'staff/panel/teacher-payrolls' : 'staff/panel/officer-payrolls');
    const currency = website?.currency_symbol || (website?.currency ? `${website.currency} ` : 'BDT ');
    const defaultTitle = isTeacher ? 'Teacher Salary Assignments' : 'Officer Salary Assignments';
    const defaultSubtitle = isTeacher
        ? 'Map institutional payroll scales and grade structures to academic teaching staff.'
        : 'Map institutional payroll scales and grade structures to administrative officers.';
    const [personnel, setPersonnel] = useState<any>([]);
    const [payrolls, setPayrolls] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [feedback, setFeedback] = useState<any>(null);
    const [assignModalOpen, setAssignModalOpen] = useState<any>(false);
    const [selectedPerson, setSelectedPerson] = useState<any>(null);
    const [selectedPayrollId, setSelectedPayrollId] = useState<any>('');
    const [effectiveDate, setEffectiveDate] = useState<any>(new Date().toISOString().split('T')[0]);
    const [assignmentStatus, setAssignmentStatus] = useState<any>('active');
    const [remarks, setRemarks] = useState<any>('');
    const [saving, setSaving] = useState<any>(false);
    const [unassignTarget, setUnassignTarget] = useState<any>(null);
    const [unassigning, setUnassigning] = useState<any>(false);
    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams();
            if (searchTerm)
                params.append('search', searchTerm);
            if (statusFilter !== 'all')
                params.append('status', statusFilter);
            const [personnelRes, payrollsRes] = await Promise.all([
                fetch(`${salariesApi}?${params.toString()}`),
                fetch(payrollsApi),
            ]);
            const [personnelData, payrollsData] = await Promise.all([
                personnelRes.json(),
                payrollsRes.json(),
            ]);
            if (personnelData.success) {
                setPersonnel(isTeacher ? personnelData.teachers || [] : personnelData.officers || []);
            }
            if (payrollsData.success) {
                setPayrolls(payrollsData.payrolls || []);
            }
        }
        catch (err: any) {
            console.error(err);
            setFeedback({ type: 'error', message: 'Failed to load roster and payroll scales.' });
        }
        finally {
            setLoading(false);
        }
    }, [salariesApi, payrollsApi, searchTerm, statusFilter, isTeacher]);
    useEffect(() => {
        fetchData();
    }, [fetchData]);
    const openAssignModal = (person: any) => {
        setSelectedPerson(person);
        setSelectedPayrollId(person.payroll_id ? String(person.payroll_id) : (payrolls[0]?.id ? String(payrolls[0].id) : ''));
        setEffectiveDate(person.effective_date ? String(person.effective_date).slice(0, 10) : new Date().toISOString().split('T')[0]);
        setAssignmentStatus(person.salary_status || 'active');
        setRemarks(person.remarks || '');
        setAssignModalOpen(true);
    };
    const handleSaveAssignment = async (e: any) => {
        e.preventDefault();
        if (!selectedPerson || !selectedPayrollId)
            return;
        setSaving(true);
        setFeedback(null);
        try {
            const payload = {
                teacher_id: isTeacher ? selectedPerson.teacher_id : undefined,
                officer_id: !isTeacher ? selectedPerson.officer_id : undefined,
                payroll_id: selectedPayrollId,
                effective_date: effectiveDate,
                status: assignmentStatus,
                remarks: remarks,
            };
            const res = await fetch(salariesApi, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message });
                setAssignModalOpen(false);
                fetchData();
            }
            else {
                setFeedback({ type: 'error', message: data.message || 'Failed to assign payroll scale.' });
            }
        }
        catch (err: any) {
            console.error(err);
            setFeedback({ type: 'error', message: 'Network error saving assignment.' });
        }
        finally {
            setSaving(false);
        }
    };
    const handleUnassign = (person: any) => {
        setUnassignTarget(person);
    };
    const confirmUnassign = async () => {
        if (!unassignTarget)
            return;
        const personId = isTeacher ? unassignTarget.teacher_id : unassignTarget.officer_id;
        setUnassigning(true);
        try {
            const url = `${salariesApi}?${isTeacher ? `teacher_id=${personId}` : `officer_id=${personId}`}`;
            const res = await fetch(url, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message });
                setUnassignTarget(null);
                fetchData();
            }
            else {
                setFeedback({ type: 'error', message: data.message || 'Failed to unassign.' });
            }
        }
        catch (err: any) {
            console.error(err);
            setFeedback({ type: 'error', message: 'Network error unassigning staff.' });
        }
        finally {
            setUnassigning(false);
        }
    };
    const selectedPayrollPreview = useMemo(() => {
        if (!selectedPayrollId)
            return null;
        return payrolls.find((p: any) => String(p.id) === String(selectedPayrollId));
    }, [payrolls, selectedPayrollId]);
    const metrics = useMemo(() => {
        const total = personnel.length;
        const assigned = personnel.filter((p: any) => p.salary_id).length;
        const unassigned = total - assigned;
        const totalMonthlyCommitment = personnel.reduce((acc: any, p: any) => acc + (parseFloat(p.net_salary) || 0), 0);
        return { total, assigned, unassigned, totalMonthlyCommitment };
    }, [personnel]);
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {title || defaultTitle}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {subtitle || defaultSubtitle}
          </p>
        </div>
      </div>

      {feedback && (<div className={`p-3 text-xs rounded border ${feedback.type === 'success'
                ? 'bg-primary/10 border-primary/20 text-primary'
                : 'bg-secondary/10 border-secondary/20 text-secondary-dark dark:text-secondary-light'}`}>
          <div className="flex justify-between items-center">
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="font-semibold text-slate-500 hover:text-slate-700 ml-2">
              ×
            </button>
          </div>
        </div>)}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Total")}{' '}{isTeacher ? 'Teachers' : 'Officers'}</p>
          <p className="text-lg font-semibold font-mono text-slate-900 dark:text-white mt-1">{metrics.total}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Assigned to Scale")}</p>
          <p className="text-lg font-semibold font-mono text-primary mt-1">{metrics.assigned}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Unassigned")}</p>
          <p className="text-lg font-semibold font-mono text-secondary mt-1">{metrics.unassigned}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Monthly Commitment")}</p>
          <p className="text-lg font-semibold font-mono text-slate-900 dark:text-white mt-1">
            {currency}{metrics.totalMonthlyCommitment.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-2.5">
        <div className="flex flex-1 items-center gap-2">
          <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} placeholder={t("Search by name, email, or scale...")} className="w-full max-w-sm text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 focus:outline-none focus:border-primary text-slate-900 dark:text-white"/>
          <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 text-slate-700 dark:text-slate-200">
            <option value="all">{t("All Records")}</option>
            <option value="assigned">{t("Assigned Only")}</option>
            <option value="unassigned">{t("Unassigned Only")}</option>
            <option value="active">{t("Active Assignment")}</option>
            <option value="inactive">{t("Inactive Assignment")}</option>
          </select>
        </div>
        <span className="text-[11px] text-slate-500 font-mono whitespace-nowrap">
          {personnel.length} {t("record")}{personnel.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-x-auto shadow-2xs">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-semibold text-[11px]">
              <th className="py-2.5 px-3">{t("Personnel")}</th>
              <th className="py-2.5 px-3">{isTeacher ? 'Designation' : 'Department'}</th>
              <th className="py-2.5 px-3">{t("Assigned Scale")}</th>
              <th className="py-2.5 px-3 font-mono text-right">{t("Basic")}</th>
              <th className="py-2.5 px-3 font-mono text-right">{t("Gross")}</th>
              <th className="py-2.5 px-3 font-mono text-right">{t("Deductions")}</th>
              <th className="py-2.5 px-3 font-mono text-right">{t("Net Payable")}</th>
              <th className="py-2.5 px-3 text-center">{t("Status")}</th>
              <th className="py-2.5 px-3 text-right">{t("Action")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
            {loading ? (<tr>
                <td colSpan={9} className="py-12 text-center">
                  <div className="flex justify-center items-center py-2">
                    <div className="loader loader-sm"/>
                  </div>
                </td>
              </tr>) : personnel.length === 0 ? (<tr>
                <td colSpan={9} className="py-8 text-center text-slate-400">
                  {t("No records found matching filters.")}</td>
              </tr>) : (personnel.map((person: any) => {
            const id = isTeacher ? person.teacher_id : person.officer_id;
            const name = isTeacher ? person.teacher_name : person.officer_name;
            const email = isTeacher ? person.teacher_email : person.officer_email;
            const phone = isTeacher ? person.teacher_phone : person.officer_phone;
            const roleDesc = isTeacher ? (person.designation_name || 'Teacher') : (`${person.department || 'General'} • ${person.designation || 'Officer'}`);
            const isAssigned = Boolean(person.salary_id);
            return (<tr key={id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{email} • {phone}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                      {roleDesc}
                    </td>
                    <td className="py-2.5 px-3">
                      {isAssigned ? (<div>
                          <span className="font-medium text-slate-900 dark:text-white">{person.payroll_title}</span>
                          {person.grade_code && (<span className="ml-1 text-[10px] font-mono text-slate-400">({person.grade_code})</span>)}
                        </div>) : (<span className="text-[11px] text-secondary italic">
                          {t("Not Assigned")}</span>)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-right">
                      {isAssigned ? `${currency}${Number(person.basic_salary).toLocaleString()}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-right text-slate-700 dark:text-slate-200">
                      {isAssigned ? `${currency}${Number(person.gross_salary).toLocaleString()}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-right text-secondary">
                      {isAssigned ? `-${currency}${Number(person.total_deductions).toLocaleString()}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-right font-semibold text-primary">
                      {isAssigned ? `${currency}${Number(person.net_salary).toLocaleString()}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {isAssigned ? (<span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-medium ${person.salary_status === 'active'
                        ? 'bg-primary/10 text-primary border border-primary/20'
                        : 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-400'}`}>
                          {person.salary_status}
                        </span>) : (<span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20">
                          {t("Unassigned")}</span>)}
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                      <button onClick={() => openAssignModal(person)} className={`px-2 py-1 text-[11px] font-medium rounded transition-colors ${isAssigned
                    ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 hover:bg-slate-200'
                    : 'bg-primary text-white hover:bg-primary-dark'}`}>
                        {isAssigned ? 'Change Scale' : 'Assign Scale'}
                      </button>
                      {isAssigned && (<button onClick={() => handleUnassign(person)} className="px-2 py-1 text-[11px] font-medium text-secondary hover:text-secondary-dark dark:hover:text-secondary-light hover:bg-secondary/10 rounded transition-colors">
                          {t("Unassign")}</button>)}
                    </td>
                  </tr>);
        }))}
          </tbody>
        </table>
      </div>

      {assignModalOpen && selectedPerson && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-2xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-lg max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t("Assign Payroll Scale")}{":"}{' '}{isTeacher ? selectedPerson.teacher_name : selectedPerson.officer_name}
              </h3>
              <button onClick={() => setAssignModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg leading-none">
                ×
              </button>
            </div>

            <form onSubmit={handleSaveAssignment} className="p-4 space-y-4 text-xs">
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
                <span className="block font-semibold text-slate-900 dark:text-white">
                  {isTeacher ? selectedPerson.teacher_name : selectedPerson.officer_name}
                </span>
                <span className="block text-[11px] text-slate-500">
                  {isTeacher ? (selectedPerson.designation_name || 'Teacher') : (`${selectedPerson.department} • ${selectedPerson.designation}`)} • {isTeacher ? selectedPerson.teacher_email : selectedPerson.officer_email}
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("Select Payroll Scale")}{" *"}</label>
                {payrolls.length === 0 ? (<p className="text-secondary text-[11px]">
                    {t("No payroll scales available. Please create scales first in the Payroll section.")}</p>) : (<select required value={selectedPayrollId} onChange={(e: any) => setSelectedPayrollId(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 text-slate-900 dark:text-white font-medium">
                    <option value="">{"-- "}{t("Choose a Scale")}{" --"}</option>
                    {payrolls.map((p: any) => (<option key={p.id} value={p.id}>
                        {p.title} {p.grade_code ? `(${p.grade_code})` : ''} {"— "}{t("Net")}{":"}{' '}{currency}{Number(p.net_salary).toLocaleString()}
                      </option>))}
                  </select>)}
              </div>

              {selectedPayrollPreview && (<div className="border border-slate-200 dark:border-slate-800 rounded p-3 bg-slate-50/50 dark:bg-slate-800/30 space-y-2">
                  <div className="flex justify-between items-center text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    <span>{t("Scale Breakdown Preview")}</span>
                    <span className="font-mono text-primary">{t("Net")}{":"}{' '}{currency}{Number(selectedPayrollPreview.net_salary).toLocaleString()}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                    <div>{t("Basic")}{":"}{' '}{currency}{Number(selectedPayrollPreview.basic_salary).toLocaleString()}</div>
                    <div>{t("Gross")}{":"}{' '}{currency}{Number(selectedPayrollPreview.gross_salary).toLocaleString()}</div>
                    <div>{t("House Rent")}{":"}{' '}{currency}{Number(selectedPayrollPreview.house_rent).toLocaleString()}</div>
                    <div>{t("Deductions")}{": -"}{currency}{Number(selectedPayrollPreview.total_deductions).toLocaleString()}</div>
                  </div>
                </div>)}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Assignment Status")}</label>
                  <select value={assignmentStatus} onChange={(e: any) => setAssignmentStatus(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5">
                    <option value="active">{t("Active")}</option>
                    <option value="inactive">{t("Inactive")}</option>
                    <option value="on_leave">{t("On Leave")}</option>
                    <option value="suspended">{t("Suspended")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Effective Date")}</label>
                  <input type="date" value={effectiveDate} onChange={(e: any) => setEffectiveDate(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1.5 font-mono"/>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("Remarks / Notes")}</label>
                <textarea rows={2} value={remarks} onChange={(e: any) => setRemarks(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 focus:outline-none focus:border-slate-400"/>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setAssignModalOpen(false)} className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                  {t("Cancel")}</button>
                <button type="submit" disabled={saving || !selectedPayrollId} className="px-3.5 py-1.5 text-xs font-semibold text-white bg-primary hover:bg-primary-dark rounded transition-colors disabled:opacity-50 min-w-[140px] flex items-center justify-center">
                  {saving ? (<div className="loader loader-sm loader-white"/>) : ('Confirm Assignment')}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {unassignTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-2xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-xl max-w-sm w-full p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t("Remove Salary Assignment")}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t("Unassign salary structure for")}{' '}<strong>{isTeacher ? unassignTarget.teacher_name : unassignTarget.officer_name}</strong>?
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setUnassignTarget(null)} disabled={unassigning} className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                {t("Cancel")}</button>
              <button type="button" onClick={confirmUnassign} disabled={unassigning} className="px-3.5 py-1.5 text-xs font-semibold text-white bg-secondary hover:bg-secondary-dark rounded min-w-[100px] flex items-center justify-center disabled:opacity-50">
                {unassigning ? (<div className="loader loader-sm loader-white"/>) : ('Unassign')}
              </button>
            </div>
          </div>
        </div>)}
    </div>);
}

'use client';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { exportElementAsPdf } from 'src/lib/export/documentExporter';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { FiSave, FiList, FiTrash2, FiSearch, FiRefreshCw, FiExternalLink, FiPrinter } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function TransferCertificatePage() {
  const { t: __t } = useTranslation('common');
    const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [activeTab, setActiveTab] = useState<any>('issue');
    const [students, setStudents] = useState<any>([]);
    const [selectedStudent, setSelectedStudent] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [loading, setLoading] = useState<any>(false);
    const [isExporting, setIsExporting] = useState<any>(false);
    const [isSaving, setIsSaving] = useState<any>(false);
    const [confirmDeleteId, setConfirmDeleteId] = useState<any>(null);
    const [activeTemplate, setActiveTemplate] = useState<any>(null);
    const printDocRef = useRef<any>(null);
    const [tcSerial, setTcSerial] = useState<any>(`TC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
    const [admissionDate, setAdmissionDate] = useState<any>('');
    const [leavingDate, setLeavingDate] = useState<any>(new Date().toISOString().split('T')[0]);
    const [lastClass, setLastClass] = useState<any>('');
    const [promotedClass, setPromotedClass] = useState<any>('');
    const [loginPreset, setLoginPreset] = useState<any>('1_year');
    const [duesStatus, setDuesStatus] = useState<any>('All school dues paid up to current month');
    const [conduct, setConduct] = useState<any>('Exemplary and Satisfactory');
    const [reason, setReason] = useState<any>('Relocation of parents / Guardians request');
    const [destinationSchool, setDestinationSchool] = useState<any>('');
    const [fatherName, setFatherName] = useState<any>('');
    const [motherName, setMotherName] = useState<any>('');
    const [issuedTcs, setIssuedTcs] = useState<any>([]);
    const [loadingArchive, setLoadingArchive] = useState<any>(false);
    const [archiveSearch, setArchiveSearch] = useState<any>('');
    useEffect(() => {
        async function initData() {
            try {
                const tplRes = await fetch(getApiEndpoint('admin-panel/templates?category=tc'));
                const tplData = await tplRes.json();
                if (tplRes.ok && tplData.success && tplData.active_template) {
                    setActiveTemplate(tplData.active_template);
                }
                const stuRes = await fetch(getApiEndpoint('admin-panel/students?limit=50'));
                const stuData = await stuRes.json();
                if (stuRes.ok && stuData.success) {
                    const list = (stuData.payload?.students || []).filter((s: any) => !s.exit_type || s.exit_type === 'transferred');
                    setStudents(list);
                    if (list[0]) {
                        handleSelectStudent(list[0]);
                    }
                }
            }
            catch (e: any) {
                console.warn('Notice loading TC data:', e);
            }
        }
        initData();
    }, [getApiEndpoint]);
    useEffect(() => {
        const timer = setTimeout(async () => {
            try {
                const qs = new URLSearchParams({ limit: '50' });
                if (searchTerm.trim()) qs.set('search', searchTerm.trim());
                const stuRes = await fetch(getApiEndpoint(`admin-panel/students?${qs.toString()}`));
                const stuData = await stuRes.json();
                if (stuRes.ok && stuData.success) {
                    const list = (stuData.payload?.students || []).filter((s: any) => !s.exit_type || s.exit_type === 'transferred');
                    setStudents(list);
                }
            } catch {}
        }, 250);
        return () => clearTimeout(timer);
    }, [searchTerm, getApiEndpoint]);
    const fetchIssuedTcs = useCallback(async () => {
        setLoadingArchive(true);
        try {
            const params = new URLSearchParams();
            if (archiveSearch.trim())
                params.set('search', archiveSearch.trim());
            const res = await fetch(getApiEndpoint(`admin-panel/tc?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setIssuedTcs(data.payload?.tcs || []);
            }
            else {
                toast.error(data.error || 'Failed to fetch issued Transfer Certificates.');
            }
        }
        catch {
            toast.error('Network error loading issued TCs.');
        }
        finally {
            setLoadingArchive(false);
        }
    }, [archiveSearch, getApiEndpoint]);
    useEffect(() => {
        if (activeTab === 'archive') {
            fetchIssuedTcs();
        }
    }, [activeTab, fetchIssuedTcs]);
    const handleSelectStudent = (student: any) => {
        setSelectedStudent(student);
        setFatherName(student.guardian_name || student.father_name || '');
        setMotherName(student.mother_name || '');
        setLastClass(student.class_name || '');
        const rawAdm = student.admission_date || student.created_at;
        setAdmissionDate(rawAdm ? String(rawAdm).split('T')[0] : '');
    };
    const compileTcDocument = () => {
        if (!activeTemplate || !selectedStudent)
            return null;
        const replacements: Record<string, any> = {
            '{{tc_serial}}': tcSerial,
            '{{student_name}}': selectedStudent.name || 'Student Name',
            '{{father_name}}': fatherName,
            '{{mother_name}}': motherName,
            '{{registration_no}}': selectedStudent.registration_no || selectedStudent.student_unique_id || 'REG-0001',
            '{{admission_date}}': admissionDate,
            '{{leaving_date}}': leavingDate,
            '{{last_class_passed}}': lastClass,
            '{{promoted_class}}': promotedClass,
            '{{dues_cleared}}': duesStatus,
            '{{conduct}}': conduct,
            '{{reason_for_leaving}}': reason,
            '{{destination_school}}': destinationSchool || 'General Secondary School',
            '{{issue_date}}': new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
            '{{school_name}}': website?.name || 'Educational Institution',
            '{{institution_name}}': website?.name || 'Educational Institution',
            '{{school_address}}': website?.address || 'Main Campus Secretariat',
            '{{institution_address}}': website?.address || 'Main Campus Secretariat',
            '{{institution_logo}}': website?.logo_url || website?.logo || '',
        };
        return { replacements };
    };
    const handleIssueAndSaveTc = async () => {
        if (!selectedStudent) {
            toast.error('Please select a student.');
            return;
        }
        if (!reason.trim()) {
            toast.error('Please provide the reason for leaving.');
            return;
        }
        setIsSaving(true);
        toast.loading('Issuing and recording Transfer Certificate...', { id: 'save-tc' });
        try {
            const res = await fetch(getApiEndpoint('admin-panel/tc'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    student_id: selectedStudent.id,
                    tc_number: tcSerial,
                    template_id: activeTemplate?.id || null,
                    admission_date: admissionDate,
                    leaving_date: leavingDate,
                    last_class_id: selectedStudent.class_id || null,
                    last_class_passed: lastClass,
                    promoted_class: promotedClass,
                    reason_for_leaving: reason,
                    destination_school: destinationSchool,
                    dues_status: duesStatus,
                    conduct: conduct,
                    login_duration_preset: loginPreset,
                    is_login_allowed: loginPreset !== 'disabled',
                    remarks: `Issued by admin. Destination: ${destinationSchool || 'Not specified'}`,
                    status: 'issued',
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Transfer Certificate recorded & departure filed in Exit Registry!', { id: 'save-tc' });
                setTcSerial(`TC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
            }
            else {
                toast.error(data.error || 'Failed to record TC.', { id: 'save-tc' });
            }
        }
        catch {
            toast.error('Network error saving TC.', { id: 'save-tc' });
        }
        finally {
            setIsSaving(false);
        }
    };
    const handleExportPdf = async () => {
        if (!printDocRef.current)
            return;
        setIsExporting(true);
        toast.loading('Generating Official A4 PDF...', { id: 'tc-export' });
        try {
            await exportElementAsPdf(printDocRef.current, `Transfer_Certificate_${selectedStudent?.name || tcSerial}`, {
                widthMm: 210,
                heightMm: 297,
            });
            toast.success('Official TC PDF downloaded!', { id: 'tc-export' });
        }
        catch {
            toast.error('Failed to export PDF', { id: 'tc-export' });
        }
        finally {
            setIsExporting(false);
        }
    };
    const handleDeleteTc = async (tcId: any) => {
        try {
            const res = await fetch(getApiEndpoint(`admin-panel/tc?id=${tcId}`), {
                method: 'DELETE',
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Transfer Certificate record deleted.');
                setConfirmDeleteId(null);
                setIssuedTcs((prev: any) => prev.filter((t: any) => t.id !== tcId));
            }
            else {
                toast.error(data.error || 'Failed to delete TC.');
            }
        }
        catch {
            toast.error('Error deleting TC.');
        }
    };
    const compiled = compileTcDocument();
    return (<div className="w-full space-y-4">
      <div className="pb-3 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-fg">
            {__t("Transfer Certificate (TC) Issuance & Registry")}</h1>
          <p className="text-xs text-fg-subtle mt-0.5">
            {__t("Issue departure credentials, persist certified exit records in the database, and export formal seals.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded border border-border p-0.5 bg-bg-subtle bg-surface-hover text-xs">
            <button type="button" onClick={() => setActiveTab('issue')} className={`px-3 py-1 rounded font-medium transition cursor-pointer ${activeTab === 'issue'
            ? 'bg-surface text-fg'
            : 'text-fg-muted text-fg-subtle hover:text-fg'}`}>
              {__t("Issue Certificate")}</button>
            <button type="button" onClick={() => setActiveTab('archive')} className={`px-3 py-1 rounded font-medium transition cursor-pointer flex items-center gap-1.5 ${activeTab === 'archive'
            ? 'bg-surface text-fg'
            : 'text-fg-muted text-fg-subtle hover:text-fg'}`}>
              <FiList /> {__t("Issued TCs Archive")}</button>
          </div>

          <Link href={tenantUrl('/admin-panel/tc-templates')} className="px-3 py-1.5 rounded border border-border hover:bg-bg-subtle hover:bg-surface-hover text-xs font-medium text-fg-muted transition-colors">
            {__t("Change Template")}</Link>
        </div>
      </div>

      {activeTab === 'archive' ? (<div className="space-y-4">
          <div className="bg-surface border border-border rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <input type="text" value={archiveSearch} onChange={(e: any) => setArchiveSearch(e.target.value)} className="w-full text-xs pl-8 pr-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg"/>
              <FiSearch className="absolute left-2.5 top-2.5 text-fg-subtle text-xs"/>
            </div>

            <button type="button" onClick={fetchIssuedTcs} className="p-2 rounded border border-border hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted cursor-pointer" title={__t("Refresh Archive")}>
              <FiRefreshCw className={loadingArchive ? 'animate-spin' : ''}/>
            </button>
          </div>

          <div className="bg-surface border border-border rounded overflow-hidden">
            {loadingArchive ? (<div className="py-16 flex flex-col items-center justify-center gap-2">
                <div className="loader loader-sm"/>
                <span className="text-xs text-fg-subtle">{__t("Loading Transfer Certificates...")}</span>
              </div>) : issuedTcs.length === 0 ? (<div className="p-12 text-center text-xs text-fg-subtle">
                {__t("No issued Transfer Certificates found in the archive.")}</div>) : (<div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-fg-muted">
                  <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle tracking-wider border-b border-border">
                    <tr>
                      <th className="px-3.5 py-2.5">{__t("TC Number")}</th>
                      <th className="px-3.5 py-2.5">{__t("Student Details")}</th>
                      <th className="px-3.5 py-2.5">{__t("Leaving Date")}</th>
                      <th className="px-3.5 py-2.5">{__t("Destination & Reason")}</th>
                      <th className="px-3.5 py-2.5">{__t("Status")}</th>
                      <th className="px-3.5 py-2.5 text-right">{__t("Actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {issuedTcs.map((t: any) => (<tr key={t.id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                        <td className="px-3.5 py-2.5 font-mono font-medium text-fg">
                          {t.tc_number}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-medium text-fg">
                            {t.student_name}
                          </div>
                          <div className="text-[10px] text-fg-subtle font-mono">
                            {__t("Reg")}{":"}{' '}{t.registration_no} {"| "}{__t("Class")}{":"}{' '}{t.class_name}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px] text-fg-muted text-fg-subtle">
                          {t.leaving_date}
                        </td>
                        <td className="px-3.5 py-2.5 max-w-xs">
                          {t.destination_school && (<div className="font-semibold text-fg truncate">
                              {t.destination_school}
                            </div>)}
                          <div className="text-fg-subtle text-[11px] truncate">
                            {t.reason_for_leaving}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-secondary/10 text-secondary-dark dark:bg-secondary/15 dark:text-secondary-light">
                            {t.status}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          {confirmDeleteId === t.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button type="button" onClick={() => handleDeleteTc(t.id)} className="px-2 py-0.5 rounded bg-secondary text-light text-[10px] font-semibold cursor-pointer">
                                {__t("Confirm")}
                              </button>
                              <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-2 py-0.5 rounded border border-border text-[10px] cursor-pointer">
                                {__t("Cancel")}
                              </button>
                            </span>
                          ) : (
                            <button type="button" onClick={() => setConfirmDeleteId(t.id)} className="p-1 rounded text-fg-subtle hover:text-primary dark:hover:text-primary-light cursor-pointer" title={__t("Delete TC Record")}>
                              <FiTrash2 />
                            </button>
                          )}
                        </td>
                      </tr>))}
                  </tbody>
                </table>
              </div>)}
          </div>
        </div>) : (<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-surface border border-border rounded p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-fg">
                {__t("1. Select Departing Student")}</h3>
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg"/>
              <div className="max-h-40 overflow-y-auto divide-y divide-border border border-border rounded">
                {students.length === 0 ? (
                  <div className="p-3 text-center text-xs text-fg-subtle">
                    {__t("No eligible active or transferred students found.")}
                  </div>
                ) : (
                  students.map((s: any) => (<div key={s.id} onClick={() => handleSelectStudent(s)} className={`p-2 text-xs flex items-center justify-between cursor-pointer transition ${selectedStudent?.id === s.id
                      ? 'bg-surface-muted bg-surface-hover font-medium text-fg'
                      : 'hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted'}`}>
                        <div>
                          <p className="font-medium">{s.name}</p>
                          <p className="text-[10px] text-fg-subtle font-mono">{s.registration_no}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {s.exit_type === 'transferred' && <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[9px] font-semibold uppercase">{__t("Transferred")}</span>}
                          <span className="text-[10px] text-fg-subtle">{s.class_name}</span>
                        </div>
                      </div>))
                )}
              </div>
            </div>

            <div className="bg-surface border border-border rounded p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-fg">
                {__t("2. Certificate Particulars")}</h3>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-fg-subtle mb-1">{__t("Serial Number")}</label>
                  <input type="text" value={tcSerial} onChange={(e: any) => setTcSerial(e.target.value)} className="w-full font-mono text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-subtle mb-1">{__t("Date of Leaving")}</label>
                  <input type="date" value={leavingDate} onChange={(e: any) => setLeavingDate(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover"/>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-fg-subtle mb-1">
                  {__t("Destination School / Institution")}</label>
                <input type="text" value={destinationSchool} onChange={(e: any) => setDestinationSchool(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover"/>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-fg-subtle mb-1">{__t("Last Class Passed")}</label>
                  <input type="text" value={lastClass} onChange={(e: any) => setLastClass(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-subtle mb-1">{__t("Promotion Status")}</label>
                  <input type="text" value={promotedClass} onChange={(e: any) => setPromotedClass(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover"/>
                </div>
              </div>

              <div className="text-xs">
                <label className="block text-[11px] font-medium text-fg-subtle mb-1">{__t("Reason for Leaving")}</label>
                <input type="text" value={reason} onChange={(e: any) => setReason(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover"/>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-fg-subtle mb-1">{__t("Conduct & Character")}</label>
                  <input type="text" value={conduct} onChange={(e: any) => setConduct(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-subtle mb-1">{__t("Portal Login Allowance")}</label>
                  <select value={loginPreset} onChange={(e: any) => setLoginPreset(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover">
                    <option value="1_year">{__t("1 Year Portal Access")}</option>
                    <option value="6_months">{__t("6 Months Portal Access")}</option>
                    <option value="3_months">{__t("3 Months Portal Access")}</option>
                    <option value="1_month">{__t("1 Month Portal Access")}</option>
                    <option value="unlimited">{__t("Unlimited Access")}</option>
                    <option value="disabled">{__t("Disable Login Immediately")}</option>
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <button type="button" onClick={handleIssueAndSaveTc} disabled={isSaving || !selectedStudent} className="w-full py-2 px-3 rounded bg-secondary hover:bg-secondary-dark text-light font-medium text-xs cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50">
                  <FiSave /> {isSaving ? 'Issuing...' : 'Issue & Record TC in Database'}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col items-center space-y-3">
            <div className="w-full flex items-center justify-end gap-2">
              <button type="button" onClick={handleExportPdf} disabled={isExporting || !selectedStudent} className="px-3 py-1.5 bg-primary hover:bg-primary-dark text-light rounded text-xs font-medium cursor-pointer disabled:opacity-50">
                {__t("Download A4 PDF")}</button>
            </div>

            <div className="w-full bg-surface-muted bg-surface p-4 rounded border border-border overflow-auto flex justify-center">
              {compiled ? (<div ref={printDocRef} className="bg-surface text-fg" style={{
                    width: '595px',
                    minHeight: '842px',
                    boxSizing: 'border-box',
                }}>
                  <DocumentTemplateRenderer template={activeTemplate} replacements={compiled.replacements} />
                </div>) : (<div className="p-12 text-center text-xs text-fg-subtle">{__t("Select a student to generate TC preview")}</div>)}
            </div>
          </div>
        </div>)}
    </div>);
}

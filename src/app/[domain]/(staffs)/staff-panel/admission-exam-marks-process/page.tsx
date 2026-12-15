'use client';
import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
const DEFAULT_ACADEMIC_CONFIG = {
    use_department: false,
    use_session: true,
    use_class: true,
    labels: {
        department: 'Department',
        session: 'Academic Year',
        class: 'Class',
    },
};
function ExamMarksProcessContent() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const { tenantUrl } = useTenantWebsite();
    const domain = params?.domain || '';
    const apiBase = domain ? `/api/${domain}` : '/api';
    const initialAdmissionId = searchParams.get('admission_id') || '';
    const [circulars, setCirculars] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_ACADEMIC_CONFIG);
    const [permissions, setPermissions] = useState<any>({ canView: true, canCreate: true, canEdit: true, canDelete: true });
    const [selectedAdmissionId, setSelectedAdmissionId] = useState<any>(initialAdmissionId);
    const [loadingCirculars, setLoadingCirculars] = useState<any>(true);
    const [examData, setExamData] = useState<any>(null);
    const [loadingData, setLoadingData] = useState<any>(false);
    const [processing, setProcessing] = useState<any>(false);
    const [publishing, setPublishing] = useState<any>(false);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [unselectedPolicy, setUnselectedPolicy] = useState<any>('rejected');
    useEffect(() => {
        const fetchCirculars = async () => {
            try {
                setLoadingCirculars(true);
                const res = await fetch(`${apiBase}/staff/panel/admissions/exam-marks`);
                if (!res.ok)
                    throw new Error(`Server returned ${res.status}`);
                const data = await res.json();
                if (data.success) {
                    if (data.academic_config) {
                        setAcademicConfig({
                            ...DEFAULT_ACADEMIC_CONFIG,
                            ...data.academic_config,
                            labels: { ...DEFAULT_ACADEMIC_CONFIG.labels, ...(data.academic_config.labels || {}) },
                        });
                    }
                    if (data.permissions) {
                        setPermissions(data.permissions);
                    }
                    if (data.circulars) {
                        setCirculars(data.circulars);
                        setSelectedAdmissionId((prev: any) => prev || (data.circulars.length > 0 ? String(data.circulars[0].id) : ''));
                    }
                }
            }
            catch (err: any) {
                console.error('Error fetching circulars:', err);
                toast.error('Failed to load admission circulars.');
            }
            finally {
                setLoadingCirculars(false);
            }
        };
        fetchCirculars();
    }, [apiBase]);
    const fetchExamData = useCallback(async (silent: any = false) => {
        if (!selectedAdmissionId)
            return;
        if (!silent)
            setLoadingData(true);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/exam-marks?admission_id=${selectedAdmissionId}`);
            if (!res.ok)
                throw new Error(`Server returned ${res.status}`);
            const data = await res.json();
            if (data.success) {
                setExamData(data);
                if (data.academic_config) {
                    setAcademicConfig({
                        ...DEFAULT_ACADEMIC_CONFIG,
                        ...data.academic_config,
                        labels: { ...DEFAULT_ACADEMIC_CONFIG.labels, ...(data.academic_config.labels || {}) },
                    });
                }
                if (data.permissions) {
                    setPermissions(data.permissions);
                }
            }
            else {
                toast.error(data.error || 'Failed to load exam data.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error loading exam data.');
        }
        finally {
            setLoadingData(false);
        }
    }, [apiBase, selectedAdmissionId]);
    useEffect(() => {
        if (selectedAdmissionId) {
            fetchExamData();
        }
    }, [selectedAdmissionId, fetchExamData]);
    const handleAutoSelect = async () => {
        if (!selectedAdmissionId) {
            toast.error('Please select an admission circular.');
            return;
        }
        setProcessing(true);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/exam-marks/process`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    admission_id: parseInt(selectedAdmissionId, 10),
                    mark_unselected_as: unselectedPolicy
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Auto-selection completed!');
                fetchExamData(true);
            }
            else {
                toast.error(data.error || 'Failed to auto-select candidates.');
            }
        }
        catch {
            toast.error('Network error executing auto-selection.');
        }
        finally {
            setProcessing(false);
        }
    };
    const handlePublishResults = async () => {
        if (!selectedAdmissionId)
            return;
        setPublishing(true);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/results/publish`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    admission_id: parseInt(selectedAdmissionId, 10),
                    remarks_template: 'Selected in Official Merit Intake'
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Results published and rejected candidates removed!');
                fetchExamData(true);
            }
            else {
                toast.error(data.error || 'Failed to publish results.');
            }
        }
        catch {
            toast.error('Network error publishing results.');
        }
        finally {
            setPublishing(false);
        }
    };
    const handleManualStatus = async (applicantId: any, newStatus: any) => {
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/applicants`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    id: applicantId,
                    status: newStatus
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(`Applicant status updated to ${newStatus.toUpperCase()}`);
                fetchExamData(true);
            }
            else {
                toast.error(data.error || 'Failed to update applicant status.');
            }
        }
        catch {
            toast.error('Network error updating status.');
        }
    };
    const sortedApplicants = useMemo(() => {
        if (!examData?.applicants)
            return [];
        const completedOnly = examData.applicants.filter((a: any) => a.status === 'completed' || a.status === 'selected' || a.status === 'rejected');
        const list = [...completedOnly];
        list.sort((a: any, b: any) => (parseFloat(b.score) || 0) - (parseFloat(a.score) || 0));
        return list;
    }, [examData]);
    const filteredApplicants = useMemo(() => {
        const q = searchTerm.toLowerCase().trim();
        if (!q)
            return sortedApplicants;
        return sortedApplicants.filter((a: any) => a.applicant_name.toLowerCase().includes(q) || a.application_no.toLowerCase().includes(q) || a.roll_no && a.roll_no.toLowerCase().includes(q));
    }, [sortedApplicants, searchTerm]);
    const seatCapacity = useMemo(() => {
        if (!examData?.circular)
            return 50;
        const circCap = parseInt(examData.circular.capacity, 10) || 50;
        const classMax = examData.circular.class_max_seats ? parseInt(examData.circular.class_max_seats, 10) : circCap;
        return Math.min(circCap, classMax);
    }, [examData]);
    const selectedCount = useMemo(() => {
        return (examData?.applicants || []).filter((a: any) => a.status === 'selected' || a.status === 'accepted').length;
    }, [examData]);
    const labels = academicConfig.labels || DEFAULT_ACADEMIC_CONFIG.labels;
    const formatTargetSummary = (item: any) => {
        const parts: string[] = [];
        if (academicConfig.use_department && item?.department_name) parts.push(`${labels.department || 'Department'}: ${item.department_name}`);
        if (academicConfig.use_class && item?.class_name) parts.push(`${labels.class || 'Class'}: ${item.class_name}`);
        if (academicConfig.use_session && item?.session_name) parts.push(`${labels.session || 'Academic Year'}: ${item.session_name}`);
        return parts.join(' • ') || item?.class_name || item?.department_name || 'Circular';
    };
    if (loadingCirculars) {
        return <div className="py-20 flex justify-center items-center">
          <div className="loader loader-md"/>
        </div>;
    }
    return <div className="w-full space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-primary dark:text-primary-light bg-primary/10 dark:bg-primary/20 px-2.5 py-0.5 rounded uppercase tracking-wider">
                {t("Exam Workstation &bull; Step 2")}</span>
              <Link href={tenantUrl(`/staff-panel/admission-exam-marks-upload${selectedAdmissionId ? `?admission_id=${selectedAdmissionId}` : ''}`)} className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1">
                {t("Back to Marks Upload")}</Link>
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
              {t("Process Exam Calculations & Auto-Select by Seats")}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Rank candidates by total exam score, verify breakdown against class seat capacity ({seatCapacity} seats), and publish results.
            </p>
          </div>

          {permissions.canEdit && (<div className="flex flex-wrap items-center gap-2">
              <button onClick={handleAutoSelect} disabled={processing || !examData} className="px-4 py-2 bg-secondary hover:bg-secondary-dark text-white rounded text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition disabled:opacity-50 cursor-pointer">
                {processing ? <>
                    <div className="loader loader-xs loader-white"/>
                    <span>{t("Calculating & Selecting...")}</span>
                  </> : <>
                    <span>{t("Auto-Select Top")}{' '}{seatCapacity} {t("Seats")}</span>
                  </>}
              </button>

              <button onClick={handlePublishResults} disabled={publishing || selectedCount === 0} className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition disabled:opacity-50 cursor-pointer" title={t("Publishes accepted candidates to results and deletes rejected applicants")}>
                {publishing ? <>
                    <div className="loader loader-xs loader-white"/>
                    <span>{t("Publishing Results...")}</span>
                  </> : <>
                    <span>Publish Results Now ({selectedCount})</span>
                  </>}
              </button>
            </div>)}
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
              {t("Select Circular")}{":"}</label>
            <select value={selectedAdmissionId} onChange={(e: any) => setSelectedAdmissionId(e.target.value)} className="text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium cursor-pointer">
              {circulars.length === 0 && <option value="">{t("No Exam Circulars Found")}</option>}
              {circulars.map((c: any) => <option key={c.id} value={c.id}>
                  {c.title} ({formatTargetSummary(c)}) &bull; Seats: {c.capacity}
                </option>)}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-500">{t("Unselected Policy")}{":"}</span>
            <select disabled={!permissions.canEdit} value={unselectedPolicy} onChange={(e: any) => setUnselectedPolicy(e.target.value)} className="text-xs px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white cursor-pointer disabled:opacity-60">
              <option value="rejected">Mark as Rejected (will be deleted on publish)</option>
              <option value="waiting">Mark as Waiting List (pending)</option>
            </select>
          </div>
        </div>
      </div>

      {examData && <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
            <span className="text-[10px] uppercase font-semibold text-slate-400">{t("Class Seat Limit")}</span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{seatCapacity}</span>
              <span className="text-[10px] text-slate-500">{t("Max Capacity")}</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
            <span className="text-[10px] uppercase font-semibold text-slate-400">{t("Total Exam Candidates")}</span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-xl font-bold text-primary dark:text-primary-light font-mono">
                {examData.applicants?.length || 0}
              </span>
              <span className="text-[10px] text-primary dark:text-primary-light">{t("Submissions")}</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
            <span className="text-[10px] uppercase font-semibold text-slate-400">{t("Currently Selected")}</span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-xl font-bold text-primary dark:text-primary-light font-mono">
                {selectedCount}
              </span>
              <span className="text-[10px] text-primary dark:text-primary-light">/ {seatCapacity} {t("Seats")}</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
            <span className="text-[10px] uppercase font-semibold text-slate-400">{t("Predicted Cut-off Score")}</span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-xl font-bold text-secondary dark:text-secondary-light font-mono">
                {sortedApplicants[seatCapacity - 1]?.score !== undefined ? `${parseFloat(sortedApplicants[seatCapacity - 1].score).toFixed(1)} pts` : 'N/A'}
              </span>
              <span className="text-[10px] text-secondary dark:text-secondary-light">{t("Seat #")}{seatCapacity}</span>
            </div>
          </div>
        </div>}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-2.5 shadow-2xs flex items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <input type="text" placeholder={t("Search candidate name, app no, roll...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
        </div>

        <button onClick={() => fetchExamData(false)} title={t("Refresh merit list")} className="p-1.5 px-3 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer">
          {t("Refresh")}</button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50/75 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-2.5 px-3">{t("Merit Rank")}</th>
                <th className="py-2.5 px-3">{t("App No & Roll")}</th>
                <th className="py-2.5 px-3">{t("Candidate Name")}</th>
                <th className="py-2.5 px-3">{t("Photo")}</th>
                {examData?.subjects.map((sub: any) => <th key={sub.id} className="py-2.5 px-3 text-primary dark:text-primary-light bg-primary/5 dark:bg-primary/10">
                    {sub.title} ({sub.mark})
                  </th>)}
                <th className="py-2.5 px-3">{t("Total Exam Score")}</th>
                <th className="py-2.5 px-3">{t("Seat Quota Status")}</th>
                {permissions.canEdit && <th className="py-2.5 px-3 text-right">{t("Manual Override")}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loadingData ? <tr>
                  <td colSpan={4 + (examData?.subjects?.length || 0) + (permissions.canEdit ? 3 : 2)} className="py-12 text-center">
                    <div className="flex justify-center items-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr> : filteredApplicants.length === 0 ? <tr>
                  <td colSpan={4 + (examData?.subjects?.length || 0) + (permissions.canEdit ? 3 : 2)} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{t("No applicants found")}</span>
                    </div>
                  </td>
                </tr> : filteredApplicants.map((app: any, index: any) => {
            const rankNumber = index + 1;
            const isWithinSeats = rankNumber <= seatCapacity;
            const subjects = examData?.subjects || [];
            return <tr key={app.id} className={`transition-colors ${isWithinSeats ? 'bg-primary/5 dark:bg-primary/10 hover:bg-primary/10' : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'}`}>
                      <td className="py-2.5 px-3 font-mono font-bold">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] ${rankNumber === 1 ? 'bg-secondary text-white font-extrabold' : rankNumber <= 3 ? 'bg-secondary/15 text-secondary-dark dark:text-secondary-light border border-secondary/30 font-bold' : isWithinSeats ? 'bg-primary/15 text-primary dark:bg-primary/25 dark:text-primary-light' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
                          #{rankNumber}
                        </span>
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="flex flex-col">
                          <span className="font-mono font-bold text-primary dark:text-primary-light text-xs">
                            {app.application_no}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">{app.roll_no || 'No Roll'}</span>
                        </div>
                      </td>

                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                        {app.applicant_name}
                      </td>

                      <td className="py-2 px-3">
                        {app.photo_url ? <img src={app.photo_url} alt="Photo" className="w-7 h-7 rounded object-cover border border-slate-200 dark:border-slate-700"/> : <div className="w-7 h-7 rounded bg-slate-100 dark:bg-slate-800 text-[10px] flex items-center justify-center text-slate-400">
                            N/A
                          </div>}
                      </td>

                      {subjects.map((sub: any) => {
                    const breakdown = app.marks_breakdown?.find((b: any) => b.subject_id === sub.id);
                    const markVal = breakdown?.marks_obtained;
                    return <td key={sub.id} className="py-2 px-3 font-mono text-[11px] bg-primary/5 dark:bg-primary/5">
                            {markVal !== null && markVal !== undefined ? <span className="font-semibold text-slate-800 dark:text-slate-200">
                                {parseFloat(markVal).toFixed(1)}
                              </span> : <span className="text-slate-400 italic">0.0</span>}
                          </td>;
                })}

                      <td className="py-2.5 px-3 font-mono font-bold text-sm text-slate-900 dark:text-white">
                        {parseFloat(app.score || 0).toFixed(2)} {t("pts")}</td>

                      <td className="py-2.5 px-3">
                        {app.status === 'selected' || app.status === 'accepted' ? <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-primary text-white border border-primary">
                            Selected (Seat #{rankNumber})
                          </span> : isWithinSeats ? <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light border border-primary/30">
                            Eligible (Within Cutoff)
                          </span> : <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {t("Outside Cutoff")}</span>}
                      </td>

                      {permissions.canEdit && (<td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button onClick={() => handleManualStatus(app.id, 'selected')} disabled={app.status === 'selected'} className="px-2 py-1 rounded text-[10px] font-semibold bg-primary hover:bg-primary-dark text-white disabled:opacity-40 transition cursor-pointer" title={t("Force Accept Candidate")}>
                              {t("Accept")}</button>
                            <button onClick={() => handleManualStatus(app.id, 'rejected')} disabled={app.status === 'rejected'} className="px-2 py-1 rounded text-[10px] font-semibold bg-secondary hover:bg-secondary-dark text-white disabled:opacity-40 transition cursor-pointer" title={t("Reject Candidate")}>
                              {t("Reject")}</button>
                          </div>
                        </td>)}
                    </tr>;
        })}
            </tbody>
          </table>
        </div>
      </div>
    </div>;
}
export default function AdmissionExamMarksProcessPage() {
    return <Suspense fallback={<div className="p-12 flex justify-center items-center">
          <div className="loader loader-md"/>
        </div>}>
      <ExamMarksProcessContent />
    </Suspense>;
}

'use client';
import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useParams } from 'next/navigation';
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
function ResultsContent() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const { tenantUrl } = useTenantWebsite();
    const domain = params?.domain || '';
    const apiBase = domain ? `/api/${domain}` : '/api';
    const [results, setResults] = useState<any>([]);
    const [circulars, setCirculars] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_ACADEMIC_CONFIG);
    const [permissions, setPermissions] = useState<any>({ canView: true, canCreate: true, canEdit: true, canDelete: true });
    const [selectedCircularId, setSelectedCircularId] = useState<any>('');
    const [loading, setLoading] = useState<any>(true);
    const [publishing, setPublishing] = useState<any>(false);
    const [meta, setMeta] = useState<any>({
        total_published: 0,
        total_selected_available: 0
    });
    useEffect(() => {
        fetch(`${apiBase}/staff/panel/admissions`).then(async (res: any) => {
            if (!res.ok)
                return {
                    success: false
                };
            return res.json();
        }).then((data: any) => {
            if (data?.success) {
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
                if (data?.circulars) {
                    setCirculars(data.circulars);
                    if (data.circulars.length > 0 && !selectedCircularId) {
                        setSelectedCircularId(String(data.circulars[0].id));
                    }
                }
            }
        }).catch((err: any) => console.error(err));
    }, [apiBase]);
    const fetchResults = async () => {
        setLoading(true);
        try {
            const url = `${apiBase}/staff/panel/admissions/results/publish${selectedCircularId ? `?circular_id=${selectedCircularId}` : ''}`;
            const res = await fetch(url);
            if (!res.ok) {
                throw new Error(`Server error (${res.status})`);
            }
            const data = await res.json();
            if (data.success) {
                setResults(data.results || []);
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
                setMeta({
                    total_published: data.total_published ?? (data.results?.length || 0),
                    total_selected_available: data.total_selected_available ?? 0
                });
            }
            else {
                toast.error(data.error || 'Failed to fetch published results.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error loading results.');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchResults();
    }, [selectedCircularId, apiBase]);
    const labels = academicConfig.labels || DEFAULT_ACADEMIC_CONFIG.labels;
    const deptLabel = labels.department || 'Department';
    const sessionLabel = labels.session || 'Academic Year';
    const classLabel = labels.class || 'Class';
    const handleAutoPublish = async () => {
        if (!selectedCircularId) {
            toast.error('Please select an admission circular first.');
            return;
        }
        setPublishing(true);
        try {
            const res = await fetch(`${apiBase}/staff/panel/admissions/results/publish`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    circular_id: selectedCircularId
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Results published successfully!');
                fetchResults();
            }
            else {
                toast.error(data.error || 'Failed to publish results.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Error auto-publishing results.');
        }
        finally {
            setPublishing(false);
        }
    };
    return <div className="w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            
            {t("Merit Results Publication Workstation")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t("Automatically rank and publish merit lists strictly for")}{' '}<strong>{t("Selected")}</strong> {t("candidates.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={fetchResults} className="px-3 py-2 border border-slate-200 dark:border-slate-800 rounded text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer" title={t("Refresh List")}>
            {t("Refresh")}</button>

          <Link href={tenantUrl('/admission/results')} target="_blank" className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded transition">
            {t("Public View ↗")}</Link>

          {permissions.canEdit && (<button onClick={handleAutoPublish} disabled={publishing || loading} className="flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-dark text-white text-xs font-semibold rounded shadow-sm transition disabled:opacity-50 cursor-pointer">
            {publishing ? 'Publishing...' : 'Auto-Publish Selected Results'}
          </button>)}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">{t("Published Merit Records")}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {meta.total_published}
            </span>
            <span className="text-xs text-primary dark:text-primary-light">{t("Strictly Selected")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">{t("Eligible Selected Pool")}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
              {meta.total_selected_available}
            </span>
            <span className="text-xs text-secondary dark:text-secondary-light">{t("Approved by staff")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] uppercase font-bold tracking-wider">{t("Next Operational Step")}</span>
          </div>
          <Link href={tenantUrl('/staff-panel/admission-enrollment')} className="inline-flex items-center gap-1 text-xs font-semibold text-primary dark:text-primary-light hover:underline mt-1">
            {t("Register to Student Portal")}{" →"}</Link>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <span className="text-xs font-medium text-slate-500">{t("Target Intake")}{":"}</span>
          <select value={selectedCircularId} onChange={(e: any) => setSelectedCircularId(e.target.value)} className="flex-1 text-xs px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium focus:outline-hidden">
            <option value="">{t("All Admission Circulars")}</option>
            {circulars.map((c: any) => <option key={c.id} value={c.id}>
                {c.title} ({[academicConfig.use_department ? c.department_name : '', academicConfig.use_class ? c.class_name : '', academicConfig.use_session ? c.session_name : ''].filter(Boolean).join(' • ') || 'Circular'})
              </option>)}
          </select>
        </div>

        <div className="text-xs text-slate-500 italic">
          {"* "}{t("Unselected or rejected applicants are automatically excluded from public publication")}{"."}</div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase text-[10px] font-semibold tracking-wider">
              <tr>
                <th className="py-3 px-4">{t("Merit Rank")}</th>
                <th className="py-3 px-4">{t("Candidate Name")}</th>
                <th className="py-3 px-4">{t("Roll / Application No")}</th>
                <th className="py-3 px-4">{t("Target Hierarchy")}</th>
                <th className="py-3 px-4">{t("Merit Score")}</th>
                <th className="py-3 px-4">{t("Decision")}</th>
                <th className="py-3 px-4 text-right">{t("Published Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {loading ? <tr>
                  <td colSpan={7} className="text-center py-12">
                    <div className="flex justify-center items-center py-2">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr> : results.length === 0 ? <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400">
                    {t("No results published yet for this circular. Click \"Auto-Publish Selected Results\" above to publish all approved candidates.")}</td>
                </tr> : results.map((resItem: any, idx: any) => <tr key={resItem.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4 font-mono font-bold text-secondary dark:text-secondary-light text-sm">
                      #{resItem.merit_position || resItem.merit_rank || idx + 1}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        {resItem.photo_url && <img src={resItem.photo_url} alt={resItem.applicant_name} className="w-6 h-6 rounded-full object-cover border border-slate-200 dark:border-slate-700"/>}
                        {resItem.applicant_name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {resItem.phone} {resItem.email ? `• ${resItem.email}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {resItem.roll_no || 'Pending Roll'}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {t("App")}{":"}{' '}{resItem.application_no}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {academicConfig.use_department && resItem.department_name && <div className="font-medium text-slate-800 dark:text-slate-200">{deptLabel}: {resItem.department_name}</div>}
                      {academicConfig.use_class && resItem.class_name && <div className="font-medium text-slate-800 dark:text-slate-200">{classLabel}: {resItem.class_name}</div>}
                      {academicConfig.use_session && resItem.session_name && <div className="text-[10px] text-slate-400">{sessionLabel}: {resItem.session_name}</div>}
                      {(!academicConfig.use_department || !resItem.department_name) && (!academicConfig.use_class || !resItem.class_name) && (!academicConfig.use_session || !resItem.session_name) && <span className="text-slate-400">—</span>}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-primary dark:text-primary-light">
                      {resItem.score !== null && resItem.score !== undefined ? `${resItem.score} pts` : (resItem.merit_score !== null && resItem.merit_score !== undefined ? `${resItem.merit_score} pts` : 'Qualified')}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-block px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light ring-1 ring-primary/30">
                        {resItem.selection_status || resItem.status || 'SELECTED'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase bg-secondary/10 text-secondary dark:bg-secondary/20 dark:text-secondary-light">
                        {t("Published")}</span>
                    </td>
                  </tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>;
}
export default function AdmissionResultPage() {
    return <Suspense fallback={<div className="p-12 flex justify-center items-center">
          <div className="loader loader-md"/>
        </div>}>
      <ResultsContent />
    </Suspense>;
}

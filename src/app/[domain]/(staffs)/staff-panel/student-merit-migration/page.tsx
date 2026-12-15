'use client';
import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/staff/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';
export default function StudentMeritMigrationPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<any>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({ canEdit: true });
    const [loading, setLoading] = useState<any>(false);
    const [students, setStudents] = useState<any>([]);
    const [selectedIds, setSelectedIds] = useState<any>([]);
    const [targetDepartmentId, setTargetDepartmentId] = useState<any>('');
    const [targetSessionId, setTargetSessionId] = useState<any>('');
    const [targetSemesterId, setTargetSemesterId] = useState<any>('');
    const [targetClassId, setTargetClassId] = useState<any>('');
    const [targetSectionId, setTargetSectionId] = useState<any>('');
    const [migrating, setMigrating] = useState<any>(false);
    const [allDepartments, setAllDepartments] = useState<any>([]);
    const [allClasses, setAllClasses] = useState<any>([]);
    const [allSections, setAllSections] = useState<any>([]);
    const [allSessions, setAllSessions] = useState<any>([]);
    const [allSemesters, setAllSemesters] = useState<any>([]);
    useEffect(() => {
        let isMounted = true;
        fetch(getApiEndpoint('staff/panel/students?metadata=1'))
            .then((r: any) => r.json())
            .then((resJson: any) => {
                if (!isMounted) return;
                const cfg = resJson?.academicConfig || resJson?.payload?.academicConfig || null;
                if (cfg) setAcademicConfig(cfg);
                if (resJson?.permissions || resJson?.payload?.permissions) {
                    setPermissions(resJson.permissions || resJson.payload.permissions);
                }
                const payload = resJson?.payload || resJson || {};
                setAllDepartments(Array.isArray(payload.departments) ? payload.departments : []);
                setAllClasses(Array.isArray(payload.classes) ? payload.classes : []);
                setAllSections(Array.isArray(payload.sections) ? payload.sections : []);
                setAllSessions(Array.isArray(payload.sessions) ? payload.sessions : []);
                setAllSemesters(Array.isArray(payload.semesters) ? payload.semesters : []);
            })
            .catch(() => {});
        return () => { isMounted = false; };
    }, [getApiEndpoint]);
    const loadData = async ({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, semesterName, className, sectionName, academicConfig: barCfg }: any) => {
        if (barCfg) setAcademicConfig(barCfg);
        setLoading(true);
        setFilterInfo({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, semesterName, className, sectionName });
        setSelectedIds([]);
        try {
            const params = new URLSearchParams();
            if (departmentId) params.set('department_id', departmentId);
            if (sessionId) params.set('session_id', sessionId);
            if (semesterId) params.set('semester_id', semesterId);
            if (classId) params.set('class_id', classId);
            if (sectionId) params.set('section_id', sectionId);
            const res = await fetch(getApiEndpoint(`staff/panel/students?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                const sorted = (data.payload?.students || []).sort((a: any, b: any) => {
                    const rA = parseInt(a.roll_no, 10) || 99999;
                    const rB = parseInt(b.roll_no, 10) || 99999;
                    return rA - rB;
                });
                setStudents(sorted);
                if (data.academicConfig || data.payload?.academicConfig) {
                    setAcademicConfig(data.academicConfig || data.payload.academicConfig);
                }
                if (data.permissions || data.payload?.permissions) {
                    setPermissions(data.permissions || data.payload.permissions);
                }
                setHasFiltered(true);
                toast.success(`Loaded ${sorted.length} students ranked by merit.`);
            }
            else {
                toast.error(data.error || 'Failed to fetch students.');
            }
        }
        catch {
            toast.error('Network error loading merit roster.');
        }
        finally {
            setLoading(false);
        }
    };
    const handleReset = () => {
        setHasFiltered(false);
        setFilterInfo(null);
        setStudents([]);
        setSelectedIds([]);
    };
    const toggleSelect = (id: any) => {
        setSelectedIds((prev: any) => prev.includes(id) ? prev.filter((item: any) => item !== id) : [...prev, id]);
    };
    const labels = academicConfig?.labels || { department: 'Department', session: 'Academic Year', semester: 'Semester', class: 'Class', section: 'Section' };
    const handleMigrate = async (e: any) => {
        e.preventDefault();
        if (selectedIds.length === 0) {
            toast.error('Please select at least one merit-ranked student to promote.');
            return;
        }
        if (!targetDepartmentId && !targetSessionId && !targetSemesterId && !targetClassId && !targetSectionId) {
            toast.error('Please select at least one destination academic target.');
            return;
        }
        setMigrating(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/students'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'migrate',
                    promotion_type: 'merit',
                    student_ids: selectedIds,
                    target_department_id: targetDepartmentId || null,
                    target_session_id: targetSessionId || null,
                    target_semester_id: targetSemesterId || null,
                    target_class_id: targetClassId || null,
                    target_section_id: targetSectionId || null,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Merit migration failed.');
            }
            toast.success(data.message || `Promoted ${selectedIds.length} merit students!`);
            if (filterInfo)
                loadData(filterInfo);
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setMigrating(false);
        }
    };
    const formatScopeCell = (s: any) => {
        const parts: string[] = [];
        if (academicConfig?.use_department && s.department_name) parts.push(s.department_name);
        if (academicConfig?.use_semester && s.semester_name) parts.push(s.semester_name);
        if (academicConfig?.use_class && s.class_name) parts.push(`${s.class_name}${s.section_name ? ` (${s.section_name})` : ''}`);
        else if (academicConfig?.use_section && s.section_name) parts.push(s.section_name);
        if (academicConfig?.use_session && s.session_name) parts.push(s.session_name);
        return parts.length > 0 ? parts.join(' • ') : '—';
    };
    const activeRosterLabel = [
        academicConfig?.use_department ? filterInfo?.departmentName : null,
        academicConfig?.use_session ? filterInfo?.sessionName : null,
        academicConfig?.use_semester ? filterInfo?.semesterName : null,
        academicConfig?.use_class ? filterInfo?.className : null,
        academicConfig?.use_section ? filterInfo?.sectionName : null,
    ].filter(Boolean).join(' • ') || 'Current Filter';
    return (<div className="w-full space-y-4">
      <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
          {t("Merit-Based Student Migration")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("Filter by configured academic hierarchy to review merit ranking order and promote students.")}</p>
      </div>

      <StudentFilterBar onFilter={loadData} onReset={handleReset} onConfigLoaded={setAcademicConfig} loading={loading} title={t("Merit Roster Filter")} description="Select configured hierarchy filters to inspect academic merit standings"/>

      {!hasFiltered ? (<StudentFilterEmptyState title={t("Select Academic Filters to View Merit Roster")} description="Choose configured academic filters above and click 'View Data' to load the merit-ranked student roster."/>) : (<div className="space-y-4">
          {permissions?.canEdit !== false && (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-3">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                {t("Merit Placement Destination")}</h3>
              <p className="text-[11px] text-slate-500">
                {t("Choose the target promotion academic fields for selected students")}</p>
            </div>

            <form onSubmit={handleMigrate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              {academicConfig?.use_department && (<div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                  {t("Target")}{' '}{labels.department}
                </label>
                <select value={targetDepartmentId} onChange={(e: any) => setTargetDepartmentId(e.target.value)} className="w-full text-xs px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer">
                  <option value="">{t("Keep Current")}{' '}{labels.department}</option>
                  {allDepartments.map((d: any) => (<option key={d.id} value={d.id}>
                      {d.name} {d.code ? `(${d.code})` : ''}
                    </option>))}
                </select>
              </div>)}

              {academicConfig?.use_session && (<div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                  {t("Target")}{' '}{labels.session}
                </label>
                <select value={targetSessionId} onChange={(e: any) => setTargetSessionId(e.target.value)} className="w-full text-xs px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer">
                  <option value="">{t("Keep Current")}{' '}{labels.session}</option>
                  {allSessions.map((ses: any) => (<option key={ses.id} value={ses.id}>
                      {ses.name} {ses.status === 'active' ? '(Active)' : ''}
                    </option>))}
                </select>
              </div>)}

              {academicConfig?.use_semester && (<div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                  {t("Target")}{' '}{labels.semester || 'Semester'}
                </label>
                <select value={targetSemesterId} onChange={(e: any) => setTargetSemesterId(e.target.value)} className="w-full text-xs px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer">
                  <option value="">{t("Keep Current")}{' '}{labels.semester || 'Semester'}</option>
                  {allSemesters.map((sem: any) => (<option key={sem.id} value={sem.id}>
                      {sem.name} {sem.status === 'active' ? '(Active)' : ''}
                    </option>))}
                </select>
              </div>)}

              {academicConfig?.use_class && (<div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                  {t("Target")}{' '}{labels.class}
                </label>
                <select value={targetClassId} onChange={(e: any) => setTargetClassId(e.target.value)} className="w-full text-xs px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer">
                  <option value="">{t("Keep Current")}{' '}{labels.class}</option>
                  {allClasses.map((cls: any) => (<option key={cls.id} value={cls.id}>
                      {cls.name} {cls.code ? `(${cls.code})` : ''}
                    </option>))}
                </select>
              </div>)}

              {academicConfig?.use_section && (<div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                  {t("Target")}{' '}{labels.section}
                </label>
                <select value={targetSectionId} onChange={(e: any) => setTargetSectionId(e.target.value)} className="w-full text-xs px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer">
                  <option value="">{t("Keep / Unassigned")}{' '}{labels.section}</option>
                  {allSections.map((sec: any) => (<option key={sec.id} value={sec.id}>
                      {sec.name}
                    </option>))}
                </select>
              </div>)}

              <div>
                <button type="submit" disabled={migrating || selectedIds.length === 0} className="w-full py-2 px-3 bg-primary hover:bg-primary-dark text-white rounded text-xs font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5">
                  {migrating ? 'Processing...' : `Promote Merit (${selectedIds.length})`}
                </button>
              </div>
            </form>
          </div>)}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Merit Standing Table ({students.length} {t("students in")}{' '}{activeRosterLabel})
              </span>
              <span className="text-slate-500 text-[11px]">
                {selectedIds.length} students selected for merit promotion
              </span>
            </div>

            {students.length === 0 ? (<div className="p-8 text-center text-xs text-slate-400">
                {t("No students found in source roster.")}</div>) : (<div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                    <tr>
                      <th className="px-3 py-2.5 w-8">{t("Select")}</th>
                      <th className="px-3 py-2.5">{t("Merit Rank")}</th>
                      <th className="px-3 py-2.5">{t("Roll No")}</th>
                      <th className="px-3 py-2.5">{t("Reg No")}</th>
                      <th className="px-3 py-2.5">{t("Student Name")}</th>
                      <th className="px-3 py-2.5">{t("Academic Scope")}</th>
                      <th className="px-3 py-2.5">{t("Status")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {students.map((s: any, idx: any) => (<tr key={s.id} onClick={() => toggleSelect(s.id)} className={`cursor-pointer transition-colors ${selectedIds.includes(s.id)
                        ? 'bg-primary/5 dark:bg-primary/10'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}`}>
                        <td className="px-3 py-2" onClick={(e: any) => e.stopPropagation()}>
                          <input type="checkbox" checked={selectedIds.includes(s.id)} onChange={() => toggleSelect(s.id)} className="cursor-pointer"/>
                        </td>
                        <td className="px-3 py-2 font-mono font-bold text-primary dark:text-primary-light">
                          #{idx + 1}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                          {s.roll_no || '—'}
                        </td>
                        <td className="px-3 py-2 font-mono font-medium text-slate-900 dark:text-white">
                          {s.registration_no}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">
                          {s.name || <span className="text-slate-400 italic">{t("Unnamed")}</span>}
                        </td>
                        <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                          {formatScopeCell(s)}
                        </td>
                        <td className="px-3 py-2">
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20 font-medium">
                            {t("Eligible")}</span>
                        </td>
                      </tr>))}
                  </tbody>
                </table>
              </div>)}
          </div>
        </div>)}
    </div>);
}

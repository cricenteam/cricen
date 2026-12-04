'use client';
import React, { useState, useEffect, useMemo } from 'react';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

const DEFAULT_CONFIG = {
    use_department: false,
    use_session: true,
    use_class: true,
    use_section: true,
    labels: {
        department: 'Department',
        session: 'Academic Year',
        class: 'Class',
        section: 'Section',
    },
};

export default function StudentFilterBar({ onFilter, onReset, loading = false, extraFilters = null, title = 'Filter Student Records', description = 'Filter student records by configured academic hierarchy', submitLabel = 'View Data', }: any) {
    const { getApiEndpoint } = useTenantWebsite();
    const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_CONFIG);
    const [departments, setDepartments] = useState<any>([]);
    const [sessions, setSessions] = useState<any>([]);
    const [classes, setClasses] = useState<any>([]);
    const [sections, setSections] = useState<any>([]);
    const [loadingMetadata, setLoadingMetadata] = useState<any>(false);
    const [selectedDepartment, setSelectedDepartment] = useState<any>('');
    const [selectedSession, setSelectedSession] = useState<any>('');
    const [selectedClass, setSelectedClass] = useState<any>('');
    const [selectedSection, setSelectedSection] = useState<any>('');
    useEffect(() => {
        let isMounted = true;
        const loadAcademicMetadata = async () => {
            setLoadingMetadata(true);
            try {
                const [cfgRes, dRes, cRes, sRes, sesRes] = await Promise.all([
                    fetch(getApiEndpoint('staff/panel/academic-config')).then((r: any) => r.json()).catch(() => ({})),
                    fetch(getApiEndpoint('staff/panel/departments')).then((r: any) => r.json()).catch(() => ({})),
                    fetch(getApiEndpoint('staff/panel/classes')).then((r: any) => r.json()).catch(() => ({})),
                    fetch(getApiEndpoint('staff/panel/sections')).then((r: any) => r.json()).catch(() => ({})),
                    fetch(getApiEndpoint('staff/panel/sessions')).then((r: any) => r.json()).catch(() => ({})),
                ]);
                if (!isMounted)
                    return;
                if (cfgRes?.config) {
                    setAcademicConfig({
                        ...DEFAULT_CONFIG,
                        ...cfgRes.config,
                        labels: { ...DEFAULT_CONFIG.labels, ...(cfgRes.config.labels || {}) },
                    });
                }
                const depts = dRes?.payload?.departments || dRes?.payload || dRes?.departments || [];
                const cls = cRes?.payload?.classes || cRes?.payload || cRes?.classes || [];
                const secs = sRes?.payload?.sections || sRes?.payload || sRes?.sections || [];
                const sess = sesRes?.payload?.sessions || sesRes?.payload || sesRes?.sessions || [];
                setDepartments(depts);
                setClasses(cls);
                setSections(secs);
                setSessions(sess);
                const currentSes = sess.find((s: any) => s.is_current) || sess[0];
                if (currentSes) {
                    setSelectedSession(String(currentSes.id));
                }
            }
            catch (err: any) {
                console.error('Failed to load filter metadata:', err);
            }
            finally {
                if (isMounted)
                    setLoadingMetadata(false);
            }
        };
        loadAcademicMetadata();
        return () => {
            isMounted = false;
        };
    }, [getApiEndpoint]);
    const labels = academicConfig.labels || DEFAULT_CONFIG.labels;
    const deptLabel = labels.department || 'Department';
    const sessionLabel = labels.session || 'Academic Year';
    const classLabel = labels.class || 'Class';
    const sectionLabel = labels.section || 'Section';
    const availableClasses = useMemo(() => {
        return classes.filter((c: any) => {
            if (academicConfig.use_department && selectedDepartment && c.department_id && String(c.department_id) !== String(selectedDepartment)) {
                return false;
            }
            if (academicConfig.use_session && selectedSession && c.session_id && String(c.session_id) !== String(selectedSession)) {
                return false;
            }
            return true;
        });
    }, [classes, academicConfig.use_department, academicConfig.use_session, selectedDepartment, selectedSession]);
    const availableSections = useMemo(() => {
        return sections.filter((sec: any) => {
            if (academicConfig.use_class && selectedClass && sec.class_id && String(sec.class_id) !== String(selectedClass)) {
                return false;
            }
            return true;
        });
    }, [sections, academicConfig.use_class, selectedClass]);
    const handleSubmit = (e: any) => {
        e.preventDefault();
        const deptObj = departments.find((d: any) => String(d.id) === String(selectedDepartment));
        const sessionObj = sessions.find((s: any) => String(s.id) === String(selectedSession));
        const classObj = classes.find((c: any) => String(c.id) === String(selectedClass));
        const sectionObj = sections.find((s: any) => String(s.id) === String(selectedSection));
        onFilter?.({
            departmentId: academicConfig.use_department ? (selectedDepartment || '') : '',
            sessionId: academicConfig.use_session ? (selectedSession || '') : '',
            classId: academicConfig.use_class ? (selectedClass || '') : '',
            sectionId: academicConfig.use_section ? (selectedSection || '') : '',
            departmentName: deptObj?.name || `All ${deptLabel}s`,
            sessionName: sessionObj?.name || `All ${sessionLabel}s`,
            className: classObj?.name || `All ${classLabel}s`,
            sectionName: sectionObj?.name || `All ${sectionLabel}s`,
        });
    };
    const handleReset = () => {
        setSelectedDepartment('');
        setSelectedClass('');
        setSelectedSection('');
        onReset?.();
    };
    return (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            {title}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {description}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 items-end">
        {academicConfig.use_department && (<div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
              {deptLabel}
            </label>
            <select value={selectedDepartment} onChange={(e: any) => {
                setSelectedDepartment(e.target.value);
                setSelectedClass('');
                setSelectedSection('');
            }} disabled={loadingMetadata} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-slate-800 dark:focus:border-slate-400 cursor-pointer disabled:opacity-50">
              <option value="">All {deptLabel}s</option>
              {departments.map((d: any) => (<option key={d.id} value={d.id}>
                  {d.name} {d.code ? `(${d.code})` : ''}
                </option>))}
            </select>
          </div>)}

        {academicConfig.use_session && (<div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
              {sessionLabel}
            </label>
            <select value={selectedSession} onChange={(e: any) => {
                setSelectedSession(e.target.value);
                setSelectedClass('');
                setSelectedSection('');
            }} disabled={loadingMetadata} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-slate-800 dark:focus:border-slate-400 cursor-pointer disabled:opacity-50">
              <option value="">All {sessionLabel}s</option>
              {sessions.map((ses: any) => (<option key={ses.id} value={ses.id}>
                  {ses.name} {ses.is_current ? '(Current)' : ''}
                </option>))}
            </select>
          </div>)}

        {academicConfig.use_class && (<div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
              {classLabel}
            </label>
            <select value={selectedClass} onChange={(e: any) => {
                setSelectedClass(e.target.value);
                setSelectedSection('');
            }} disabled={loadingMetadata} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-slate-800 dark:focus:border-slate-400 cursor-pointer disabled:opacity-50">
              <option value="">All {classLabel}s</option>
              {availableClasses.map((cls: any) => (<option key={cls.id} value={cls.id}>
                  {cls.name} {cls.code ? `(${cls.code})` : ''}
                </option>))}
            </select>
          </div>)}

        {academicConfig.use_section && (<div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
              {sectionLabel}
            </label>
            <select value={selectedSection} onChange={(e: any) => setSelectedSection(e.target.value)} disabled={loadingMetadata || availableSections.length === 0} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-slate-800 dark:focus:border-slate-400 cursor-pointer disabled:opacity-50">
              <option value="">All {sectionLabel}s</option>
              {availableSections.map((sec: any) => (<option key={sec.id} value={sec.id}>
                  {sec.name}
                </option>))}
            </select>
          </div>)}

        {extraFilters && <div>{extraFilters}</div>}

        <div className="flex items-center gap-2">
          <button type="submit" disabled={loading || loadingMetadata} className="flex-1 py-1.5 px-3 bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 rounded text-xs font-medium shadow-2xs transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1">
            {loading ? 'Loading...' : submitLabel}
          </button>

          <button type="button" onClick={handleReset} className="py-1.5 px-2.5 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 rounded text-xs font-medium transition-colors cursor-pointer" title="Clear filters">
            Reset
          </button>
        </div>
      </form>
    </div>);
}

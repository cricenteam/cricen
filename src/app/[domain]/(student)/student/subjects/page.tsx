'use client';
import React, { useEffect, useState, useMemo } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
const SubjectsPage = () => {
  const { t } = useTranslation('common');
    const { getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [subjects, setSubjects] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [viewMode, setViewMode] = useState<any>('table');
    const [searchTerm, setSearchTerm] = useState<any>('');
    useEffect(() => {
        const fetchSubjects = async () => {
            try {
                const res = await fetch(getApiEndpoint('student/subjects'));
                if (res.ok) {
                    const data = await res.json();
                    const list = data.payload?.subjects || data.paylod?.subjects || data.subjects || [];
                    setSubjects(list);
                }
            }
            catch (error: any) {
                console.error('Error fetching subjects:', error);
            }
            finally {
                setLoading(false);
            }
        };
        fetchSubjects();
    }, [getApiEndpoint]);
    const filteredSubjects = useMemo(() => {
        return subjects.filter((sub: any) => {
            const match = searchTerm === '' ||
                (sub.subject_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (sub.subject_code || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                (sub.teacher_name || '').toLowerCase().includes(searchTerm.toLowerCase());
            return match;
        });
    }, [subjects, searchTerm]);
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    return (<div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div>

          <h1 className="text-base sm:text-lg font-semibold text-fg tracking-tight">
            {t("Enrolled Subjects & Syllabus")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Review curriculum subjects, download course syllabi, verify pass marks, and access LMS study materials.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="bg-surface-muted p-0.5 rounded-md flex items-center gap-0.5 border border-border">
            <button type="button" onClick={() => setViewMode('table')} className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${viewMode === 'table' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted hover:text-fg'}`}>
              {t("Table View")}</button>
            <button type="button" onClick={() => setViewMode('grid')} className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${viewMode === 'grid' ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted hover:text-fg'}`}>
              {t("Cards View")}</button>
          </div>

          <div className="magic-pill-primary text-xs font-semibold tabular-nums">
            {subjects.length} {t("Subjects")}</div>
        </div>
      </div>

      <div className="magic-card p-3">
        <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style py-1.5 text-xs bg-surface-muted"/>
      </div>

      {filteredSubjects.length === 0 ? (<div className="w-full magic-card p-10 text-center space-y-1.5">
          <h3 className="font-semibold text-fg text-xs uppercase tracking-wider">{t("No Matching Subjects Found")}</h3>
          <p className="text-fg-muted text-xs max-w-xs mx-auto">
            {searchTerm ? `No subjects match "${searchTerm}"` : 'There are no subjects assigned to your current class level.'}
          </p>
        </div>) : viewMode === 'table' ? (<div className="magic-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-surface-muted border-b border-border text-fg-muted uppercase text-[10px] font-semibold tracking-wider">
                <tr>
                  <th className="py-2.5 px-3">{t("Code")}</th>
                  <th className="py-2.5 px-3">{t("Subject Name")}</th>
                  <th className="py-2.5 px-3">{t("Instructor")}</th>
                  <th className="py-2.5 px-3 text-center">{t("Full Marks")}</th>
                  <th className="py-2.5 px-3 text-center">{t("Pass Marks")}</th>
                  <th className="py-2.5 px-3 text-center">{t("Official Syllabus")}</th>
                  <th className="py-2.5 px-3 text-right">{t("LMS Materials")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {filteredSubjects.map((sub: any, idx: any) => (<tr key={sub.id || idx} className="hover:bg-surface-hover transition-colors">
                    <td className="py-3 px-3 font-mono font-medium text-fg">
                      {sub.subject_code || `SUB-${idx + 1}`}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-fg">{sub.subject_name}</p>
                      {sub.description && (<p className="text-[11px] text-fg-subtle truncate max-w-xs">{sub.description}</p>)}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-fg">
                        {sub.teacher_name || 'Faculty Assigned'}
                      </p>
                      {sub.teacher_email && (<p className="text-fg-subtle text-[10px] truncate">{sub.teacher_email}</p>)}
                    </td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums font-medium text-fg">
                      {sub.full_marks || 100}
                    </td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums font-medium text-fg-muted">
                      {sub.pass_marks || 33}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {sub.syllabus_link ? (<a href={sub.syllabus_link} target="_blank" rel="noopener noreferrer" className="magic-pill-primary text-[11px] font-medium hover:opacity-90 transition-opacity inline-block">
                          {t("Syllabus PDF")}</a>) : (<span className="text-[11px] text-fg-subtle italic">{t("Pending Upload")}</span>)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Link href={tenantUrl(`/student/materials?class_subject_id=${sub.class_subject_id || sub.id}&subject_name=${encodeURIComponent(sub.subject_name)}`)} className="magic-btn-secondary py-1 px-2.5 text-xs font-medium inline-block">
                        {t("Study Resources")}{" →"}</Link>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>
        </div>) : (<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSubjects.map((sub: any, idx: any) => (<div key={sub.id || idx} className="magic-card p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">

                  {sub.subject_code && (<span className="magic-pill text-[10px] font-mono font-medium">
                      {sub.subject_code}
                    </span>)}
                </div>

                <h3 className="font-semibold text-fg text-sm">{sub.subject_name}</h3>
                {sub.description && (<p className="text-fg-muted text-xs line-clamp-2">{sub.description}</p>)}

                <div className="flex items-center gap-3 text-xs text-fg-muted pt-1">
                  <span>{t("Full")}{":"}{' '}<strong className="font-medium text-fg font-mono tabular-nums">{sub.full_marks || 100}</strong></span>
                  <span>•</span>
                  <span>{t("Pass")}{":"}{' '}<strong className="font-medium text-fg font-mono tabular-nums">{sub.pass_marks || 33}</strong></span>
                </div>
              </div>

              <div className="border-t border-border pt-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-fg-muted">{t("Instructor")}{":"}</span>
                  <span className="font-medium text-fg truncate">{sub.teacher_name || 'Assigned Faculty'}</span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {sub.syllabus_link ? (<a href={sub.syllabus_link} target="_blank" rel="noopener noreferrer" className="magic-btn-secondary flex-1 text-center py-1.5 text-xs font-medium">
                      {t("Syllabus PDF")}</a>) : null}
                  <Link href={tenantUrl(`/student/materials?class_subject_id=${sub.class_subject_id || sub.id}&subject_name=${encodeURIComponent(sub.subject_name)}`)} className="magic-btn-primary flex-1 text-center py-1.5 text-xs font-medium shadow-xs">
                    {t("Study Materials")}{" →"}</Link>
                </div>
              </div>
            </div>))}
        </div>)}
    </div>);
};
export default SubjectsPage;

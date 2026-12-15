'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/staff/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';
export default function SearchSingleStudentPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<any>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [loading, setLoading] = useState<any>(false);
    const [students, setStudents] = useState<any>([]);
    const [selectedStudent, setSelectedStudent] = useState<any>(null);
    const [fullDetail, setFullDetail] = useState<any>(null);
    const [detailLoading, setDetailLoading] = useState<any>(false);
    const loadData = async ({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, className, sectionName, academicConfig: barCfg }: any) => {
        if (barCfg) setAcademicConfig(barCfg);
        setLoading(true);
        setFilterInfo({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, className, sectionName });
        setSelectedStudent(null);
        setFullDetail(null);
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
                const list = data.payload?.students || [];
                setStudents(list);
                if (data.academicConfig || data.payload?.academicConfig) {
                    setAcademicConfig(data.academicConfig || data.payload.academicConfig);
                }
                setHasFiltered(true);
                if (list[0]) {
                    inspectStudent(list[0]);
                }
                toast.success(`Found ${list.length} students.`);
            }
            else {
                toast.error(data.error || 'Failed to search students.');
            }
        }
        catch {
            toast.error('Network error loading students.');
        }
        finally {
            setLoading(false);
        }
    };
    const inspectStudent = async (student: any) => {
        setSelectedStudent(student);
        setDetailLoading(true);
        try {
            const res = await fetch(getApiEndpoint(`staff/panel/students?id=${student.id}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setFullDetail(data.payload);
            }
        }
        catch {
        }
        finally {
            setDetailLoading(false);
        }
    };
    const handleReset = () => {
        setHasFiltered(false);
        setFilterInfo(null);
        setStudents([]);
        setSelectedStudent(null);
        setFullDetail(null);
    };
    const activeFilterLabel = [
        academicConfig?.use_department ? filterInfo?.departmentName : null,
        academicConfig?.use_session ? filterInfo?.sessionName : null,
        academicConfig?.use_class ? filterInfo?.className : null,
        academicConfig?.use_section ? filterInfo?.sectionName : null,
    ].filter(Boolean).join(' • ') || 'Filtered';
    const formatScopeCell = (s: any) => {
        const parts: string[] = [];
        if (academicConfig?.use_department && s.department_name) parts.push(s.department_name);
        if (academicConfig?.use_class && s.class_name) parts.push(`${s.class_name}${s.section_name ? ` (${s.section_name})` : ''}`);
        else if (academicConfig?.use_section && s.section_name) parts.push(s.section_name);
        if (academicConfig?.use_session && s.session_name) parts.push(s.session_name);
        return parts.length > 0 ? parts.join(' • ') : '—';
    };
    return (<div className="w-full space-y-4">
      <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
          {t("Single Student Inspection & Profile Lookup")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("Filter by configured academic hierarchy to locate and inspect complete student dossiers.")}</p>
      </div>

      <StudentFilterBar onFilter={loadData} onReset={handleReset} onConfigLoaded={setAcademicConfig} loading={loading} title={t("Filter Roster for Single Student Lookup")} description="Select configured hierarchy filters to inspect individual profiles"/>

      {!hasFiltered ? (<StudentFilterEmptyState title={t("Select Academic Filters to Inspect a Student")} description="Choose configured academic filters above and click 'View Data' to look up student profiles."/>) : (<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs space-y-2">
            <div className="pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 shrink-0">
                Students ({students.length})
              </span>
              <span className="text-[10px] text-slate-400 font-mono truncate">
                {activeFilterLabel}
              </span>
            </div>

            <div className="max-h-[600px] overflow-y-auto space-y-1">
              {students.map((s: any) => (<button key={s.id} type="button" onClick={() => inspectStudent(s)} className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors cursor-pointer flex items-center justify-between ${selectedStudent?.id === s.id
                    ? 'border-primary bg-primary/5 text-primary font-semibold'
                    : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'}`}>
                  <div className="min-w-0 pr-2">
                    <p className="font-medium text-slate-900 dark:text-white truncate">
                      {s.name || 'Unnamed Student'}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono">
                      {t("Reg")}{":"}{' '}{s.registration_no}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 shrink-0">
                    {t("Roll")}{":"}{' '}{s.roll_no || '—'}
                  </span>
                </button>))}
            </div>
          </div>

          <div className="md:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 shadow-2xs space-y-4">
            {!selectedStudent ? (<div className="py-20 text-center text-xs text-slate-400">
                {t("Select a student on the left to inspect their dossier.")}</div>) : detailLoading ? (<div className="py-20 text-center text-xs text-slate-400">
                {t("Loading student dossier...")}</div>) : (<div className="space-y-4 text-xs">
                <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="w-24 h-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden flex items-center justify-center shrink-0">
                    {selectedStudent.primary_photo_url ? (<img src={selectedStudent.primary_photo_url} alt="Student" className="w-full h-full object-cover"/>) : (<span className="text-3xl text-slate-400">👤</span>)}
                  </div>

                  <div className="space-y-1 text-center sm:text-left flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                        {selectedStudent.name || 'Unnamed Student'}
                      </h2>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${selectedStudent.is_active
                        ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20'
                        : 'bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/20'}`}>
                        {selectedStudent.is_active ? 'Active' : 'Dropped Out'}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 font-mono">
                      {t("Registration")}{":"}{' '}<strong className="text-slate-800 dark:text-slate-200">{selectedStudent.registration_no}</strong> {"• "}{t("Roll")}{":"}{' '}<strong className="text-slate-800 dark:text-slate-200">{selectedStudent.roll_no || '—'}</strong>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {t("Academic Scope")}{":"}{' '}<strong className="text-slate-800 dark:text-slate-200">{formatScopeCell(selectedStudent)}</strong>
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono">
                      {t("UID")}{":"}{' '}{selectedStudent.student_unique_id}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">{t("Email")}</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate block">{selectedStudent.email || '—'}</span>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">{t("Phone")}</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 block">{selectedStudent.number || '—'}</span>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">{t("Gender")}</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 block">{selectedStudent.gender || '—'}</span>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">{t("Blood Group")}</span>
                    <span className="font-mono font-medium text-slate-800 dark:text-slate-200 block">{selectedStudent.blood_group || '—'}</span>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">{t("Birth Date")}</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 block">{selectedStudent.date_of_birth ? new Date(selectedStudent.date_of_birth).toLocaleDateString() : '—'}</span>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">{t("Religion")}</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 block">{selectedStudent.religion || '—'}</span>
                  </div>
                </div>

                {fullDetail?.address && (<div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">{t("Residence Data")}</span>
                    <p><strong>{t("Present Address")}{":"}</strong> {fullDetail.address.present_address || '—'}</p>
                    <p><strong>{t("Permanent Address")}{":"}</strong> {fullDetail.address.permanent_address || '—'}</p>
                    <p className="text-[11px] text-slate-500">
                      {[fullDetail.address.upazila, fullDetail.address.district, fullDetail.address.city, fullDetail.address.postal_code].filter(Boolean).join(', ')}
                    </p>
                  </div>)}

                {fullDetail?.guardian && (<div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">{t("Guardians")}</span>
                    <p><strong>{t("Father")}{":"}</strong> {fullDetail.guardian.father_name || '—'} ({fullDetail.guardian.father_phone || 'No phone'})</p>
                    <p><strong>{t("Mother")}{":"}</strong> {fullDetail.guardian.mother_name || '—'} ({fullDetail.guardian.mother_phone || 'No phone'})</p>
                    <p><strong>{t("Guardian")}{":"}</strong> {fullDetail.guardian.guardian_name || '—'} ({fullDetail.guardian.guardian_relation || '—'}) • {fullDetail.guardian.guardian_phone || '—'}</p>
                  </div>)}
              </div>)}
          </div>
        </div>)}
    </div>);
}

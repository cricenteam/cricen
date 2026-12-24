'use client';
import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSafeHomeRouteParams as useParams } from 'src/component/themes/TenantRouteParamsContext';
import { motion } from 'framer-motion';
import TeacherCard from 'src/component/website/cards/TeacherCard';
import SubjectCard from 'src/component/website/cards/SubjectCard';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
const ClassDetailsPage = () => {
  const { t: __t } = useTranslation('common');
    const params: any = useParams();
    const router = useRouter();
    const rawSlug = params?.slug || params?.id;
    const { getApiEndpoint, tenantUrl, website } = useContext<any>(TenantWebsiteContext);
    const [teachers, setTeachers] = useState<any>([]);
    const [selectedClass, setSelectedClass] = useState<any>(null);
    const [classSubjects, setClassSubjects] = useState<any>([]);
    const [academicExpenses, setAcademicExpenses] = useState<any[]>([]);
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        const fetchData = async () => {
            if (!rawSlug) {
                setLoading(false);
                return;
            }
            try {
                const detailRes = await fetch(getApiEndpoint(`home/classes/${encodeURIComponent(rawSlug)}`)).catch(() => null);
                if (detailRes && detailRes.ok) {
                    const detailData = await detailRes.json();
                    const found = detailData.class || detailData.payload?.class || null;
                    if (found) {
                        setSelectedClass(found);
                        setClassSubjects(
                            (found.subjects || []).map((s: any) => ({
                                id: s.subject_id || s.id,
                                name: s.subject_name || s.name,
                                code: s.subject_code || s.code,
                            }))
                        );
                        setTeachers(found.teachers || []);
                        setAcademicExpenses(found.academic_expenses || []);
                        return;
                    }
                }
                const [classesRes, teachersRes, classSubjectsRes, classSubjectTeachersRes] = await Promise.all([
                    fetch(getApiEndpoint('home/classes')).catch(() => null),
                    fetch(getApiEndpoint('home/teachers')).catch(() => null),
                    fetch(getApiEndpoint('home/academic-subject')).catch(() => null),
                    fetch(getApiEndpoint('home/academic-subject-teachers')).catch(() => null)
                ]);
                let resolvedClass = null;
                if (classesRes && classesRes.ok) {
                    const classesData = await classesRes.json();
                    const list = classesData.classes || classesData.paylod?.classes || classesData.payload?.classes || [];
                    const found = list.find((c: any) =>
                        String(c.slug || '').toLowerCase() === String(rawSlug).toLowerCase() ||
                        String(c.code || '').toLowerCase() === String(rawSlug).toLowerCase() ||
                        String(c.id) === String(rawSlug)
                    );
                    setSelectedClass(found || null);
                    resolvedClass = found;
                }
                if (resolvedClass) {
                    if (classSubjectsRes && classSubjectsRes.ok) {
                        const assignmentsData = await classSubjectsRes.json();
                        const list = assignmentsData.paylod?.assignments || assignmentsData.payload?.assignments || [];
                        const uniqueSubjects: any[] = [];
                        const seenSubjectIds = new Set();
                        list.forEach((a: any) => {
                            if (String(a.class_id) === String(resolvedClass.id) && !seenSubjectIds.has(a.subject_id)) {
                                seenSubjectIds.add(a.subject_id);
                                uniqueSubjects.push({
                                    id: a.subject_id,
                                    name: a.subject_name,
                                    code: a.subject_code
                                });
                            }
                        });
                        setClassSubjects(uniqueSubjects);
                    }
                    const assignedTeacherIds = new Set();
                    if (classSubjectTeachersRes && classSubjectTeachersRes.ok) {
                        const cstData = await classSubjectTeachersRes.json();
                        const cstList = cstData.paylod?.assignments || cstData.payload?.assignments || [];
                        cstList.forEach((a: any) => {
                            if (String(a.class_id) === String(resolvedClass.id)) {
                                assignedTeacherIds.add(String(a.teacher_id));
                            }
                        });
                    }
                    if (teachersRes && teachersRes.ok) {
                        const teachersData = await teachersRes.json();
                        const allTeachers = teachersData.paylod?.teachers || teachersData.payload?.teachers || [];
                        const filteredTeachers = allTeachers.filter((t: any) => assignedTeacherIds.has(String(t.id)));
                        setTeachers(filteredTeachers);
                    }
                }
            }
            catch (err: any) {
                console.error('Error fetching class data:', err);
            }
            finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [rawSlug, getApiEndpoint]);
    return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface py-10 px-4 sm:px-6 lg:px-8 overflow-hidden">
      <div className="w-full max-w-6xl mx-auto space-y-8">

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="flex items-center justify-between border-b border-border pb-4">
          <button onClick={() => router.push(tenantUrl('/classes'))} className="text-xs font-semibold text-primary hover:underline cursor-pointer inline-flex items-center gap-1">
            {"← "}{__t("Back to All Classes")}</button>

        </motion.div>

        {loading ? (<div className="space-y-6">
            <div className="bg-surface border border-border rounded-2xl p-8 space-y-3">
            </div>
          </div>) : selectedClass ? (<motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="space-y-8">

            <div className="bg-surface border border-border rounded-2xl p-6 sm:p-8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                    {__t("Code")}{":"}{' '}{selectedClass.code || selectedClass.id}
                  </span>
                </div>
                {selectedClass.expected_cost && parseFloat(selectedClass.expected_cost) > 0 && (<div className="flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold">
                    <span>{__t("Expected Commitment")}{":"}</span>
                    <span className="font-bold">
                      ৳{parseFloat(selectedClass.expected_cost).toLocaleString()}
                    </span>
                    <span className="text-[10px] font-normal text-fg-subtle">{"/ "}{__t("academic year")}</span>
                  </div>)}
              </div>

              <div>
                <h1 className="font-serif text-3xl sm:text-4xl font-normal text-fg tracking-tight">
                  {selectedClass.name}
                </h1>
                {selectedClass.motto && (<p className="text-sm italic font-medium text-primary mt-1">
                    {__t("&ldquo")}{";"}{selectedClass.motto}{__t("&rdquo")}{";"}</p>)}
              </div>

              {selectedClass.summary && (<div className="p-4 rounded-xl bg-bg-subtle dark:bg-surface-muted border border-border text-xs sm:text-sm text-fg-muted leading-relaxed">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-fg-subtle block mb-1">
                    {__t("Overview Synopsis")}</span>
                  {selectedClass.summary}
                </div>)}

              {selectedClass.description && (<div className="prose dark:prose-invert max-w-none text-xs sm:text-sm text-fg-muted text-fg-subtle leading-relaxed pt-4 border-t border-border" dangerouslySetInnerHTML={{ __html: selectedClass.description }}/>)}
            </div>

            {selectedClass.class_head && (<div className="bg-surface border border-border rounded-2xl p-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  {selectedClass.class_head.image ? (<img src={selectedClass.class_head.image} alt={selectedClass.class_head.name} className="w-12 h-12 rounded-xl object-cover border border-border shrink-0"/>) : (<div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-semibold shrink-0">
                      {selectedClass.class_head.name?.charAt(0) || 'H'}
                    </div>)}
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-primary block">{__t("Class Head")}</span>
                    <Link href={tenantUrl(`/teachers/${selectedClass.class_head.username || selectedClass.class_head.teacher_id}`)} className="text-sm font-semibold text-fg hover:text-primary truncate block">
                      {selectedClass.class_head.name}
                    </Link>
                    <span className="text-xs text-fg-subtle block truncate">
                      {selectedClass.class_head.designation || 'Faculty Member'}
                    </span>
                  </div>
                </div>
              </div>)}

            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="font-serif text-xl sm:text-2xl font-normal text-fg tracking-tight">
                  Configured Subjects ({classSubjects.length})
                </h2>
                <span className="text-xs text-fg-subtle">{__t("Curriculum Syllabus")}</span>
              </div>

              {classSubjects.length === 0 ? (<div className="bg-surface border border-border rounded-2xl p-10 text-center text-xs sm:text-sm text-fg-subtle">
                  {__t("No academic subjects mapped to this class level yet.")}</div>) : (<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {classSubjects.map((sub: any) => (<SubjectCard key={sub.id} subject={sub}/>))}
                </div>)}
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="font-serif text-xl sm:text-2xl font-normal text-fg tracking-tight">
                  Instructional Faculty ({teachers.length})
                </h2>
                <span className="text-xs text-fg-subtle">{__t("Assigned Teachers")}</span>
              </div>

              {teachers.length === 0 ? (<div className="bg-surface border border-border rounded-2xl p-10 text-center text-xs sm:text-sm text-fg-subtle">
                  {__t("No faculty members are explicitly linked to this class curriculum.")}</div>) : (<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
                  {teachers.map((t: any) => (<TeacherCard key={t.id} teacher={t}/>))}
                </div>)}
            </div>

            {academicExpenses.length > 0 && (
              <div className="bg-surface border border-border rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <h2 className="font-serif text-xl sm:text-2xl font-normal text-fg tracking-tight">
                    {__t("Academic Expenses & Fee Schedule")}
                  </h2>
                  <span className="text-xs text-fg-subtle">{academicExpenses.length} {__t("Items")}</span>
                </div>
                <div className="divide-y divide-border">
                  {academicExpenses.map((exp: any) => (
                    <div key={exp.id} className="py-3 flex items-center justify-between gap-4 text-xs sm:text-sm">
                      <div>
                        <p className="font-semibold text-fg">{exp.title}</p>
                        <p className="text-[11px] text-fg-subtle capitalize">
                          {exp.expense_type} · {exp.frequency}
                          {exp.description ? ` — ${exp.description}` : ''}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-primary whitespace-nowrap">
                        {exp.currency || 'BDT'} {Number(exp.amount || 0).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </motion.div>) : (<div className="bg-surface rounded-2xl border border-border p-12 text-center max-w-md mx-auto space-y-3">
            <h3 className="font-serif text-base font-semibold text-fg">{__t("Class Record Not Found")}</h3>
            <p className="text-xs sm:text-sm text-fg-subtle">
              {__t("The class identifier")} &ldquo;{rawSlug}&rdquo; {__t("does not match any active curriculum on")} {website?.name || 'our platform'}.
            </p>
          </div>)}

      </div>
    </div>);
};
export default ClassDetailsPage;

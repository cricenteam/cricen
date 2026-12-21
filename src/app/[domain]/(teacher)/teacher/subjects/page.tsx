'use client';
import React, { useEffect, useState } from 'react';
import { FiBook, FiLayers } from 'react-icons/fi';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

const SubjectsPage = () => {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [subjects, setSubjects] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchSubjects = async () => {
            try {
                const res = await fetch(getApiEndpoint('teacher/subjects'));
                if (res.ok) {
                    const data = await res.json();
                    setSubjects(data.subjects || data.payload?.subjects || data.paylod?.subjects || []);
                }
            } catch (error) {
                console.error('Error fetching subjects:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchSubjects();
    }, [getApiEndpoint]);

    return (
        <div className="w-full space-y-5">
            <div className="pb-3 border-b border-border">
                <h1 className="text-lg font-semibold tracking-tight text-fg flex items-center gap-2">
                    <FiBook className="text-primary" /> {t("My Academic Assignments & Subjects")}</h1>
                <p className="text-xs text-fg-muted mt-0.5">
                    {t("Subjects and academic scopes assigned to you across departments, sessions, classes, and sections.")}</p>
            </div>

            {loading ? (
                <div className="w-full py-16 flex justify-center items-center">
                    <div className="loader loader-md" />
                </div>
            ) : subjects.length === 0 ? (
                <div className="magic-card py-12 text-center text-xs text-fg-muted">
                    {t("No academic assignments or subjects found.")}</div>
            ) : (
                <div className="magic-card overflow-hidden">
                    <table className="w-full border-collapse text-left text-xs">
                        <thead>
                            <tr className="bg-surface-muted border-b border-border text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">
                                <th className="px-4 py-2.5">#</th>
                                <th className="px-4 py-2.5">{t("Subject / Role")}</th>
                                <th className="px-4 py-2.5">{t("Code")}</th>
                                <th className="px-4 py-2.5">{t("Academic Scope")}</th>
                                <th className="px-4 py-2.5">{t("Links")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {subjects.map((sub: any, idx: number) => {
                                const scopeParts = [
                                    sub.department_name,
                                    sub.semester_name,
                                    sub.class_name,
                                    sub.section_name,
                                    sub.session_name,
                                ].filter(Boolean);
                                return (
                                    <tr key={sub.id} className="hover:bg-surface-hover transition-colors">
                                        <td className="px-4 py-2.5 text-fg-subtle font-medium tabular-nums">{idx + 1}</td>
                                        <td className="px-4 py-2.5">
                                            <div className="font-semibold text-fg">{sub.subject_name}</div>
                                            <div className="text-[11px] text-fg-muted">{sub.role || 'Subject Teacher'}</div>
                                        </td>
                                        <td className="px-4 py-2.5 font-mono text-[11px] text-fg-muted tabular-nums">{sub.subject_code || '—'}</td>
                                        <td className="px-4 py-2.5 text-fg-muted">
                                            <span className="flex items-center gap-1">
                                                <FiLayers className="text-fg-subtle text-[10px]" />
                                                {scopeParts.length > 0 ? scopeParts.join(' • ') : 'Institution Wide'}
                                            </span>
                                        </td>
                                        <td className="px-4 py-2.5">
                                            {sub.subject_id ? (
                                                <div className="flex gap-1.5">
                                                    <Link href={`/teacher/classrooms`} className="magic-pill-primary text-[10px] hover:opacity-85">{t("Classrooms")}</Link>
                                                    <Link href={`/teacher/materials?class_subject_id=${sub.id}&subject_name=${encodeURIComponent(sub.subject_name)}`} className="magic-pill-secondary text-[10px] hover:opacity-85">{t("Materials")}</Link>
                                                </div>
                                            ) : '—'}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default SubjectsPage;

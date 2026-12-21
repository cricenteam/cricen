'use client';
import React, { useEffect, useState, Suspense } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
const StudentMaterialsPageContent = () => {
  const { t } = useTranslation('common');
    const searchParams = useSearchParams();
    const { getApiEndpoint, tenantUrl } = useTenantWebsite();
    const classSubjectId = searchParams.get('class_subject_id');
    const subjectName = searchParams.get('subject_name') || 'Subject Study Materials';
    const [materials, setMaterials] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        const fetchMaterials = async () => {
            try {
                const url = classSubjectId
                    ? `${getApiEndpoint('student/materials')}?class_subject_id=${classSubjectId}`
                    : getApiEndpoint('student/materials');
                const res = await fetch(url);
                if (res.ok) {
                    const data = await res.json();
                    const list = data.payload?.materials || data.payload?.study_materials || data.materials || data.study_materials || [];
                    setMaterials(list);
                }
            }
            catch (error: any) {
                console.error('Error fetching study materials:', error);
            }
            finally {
                setLoading(false);
            }
        };
        fetchMaterials();
    }, [classSubjectId, getApiEndpoint]);
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    return (<div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link href={tenantUrl('/student/subjects')} className="text-xs font-medium text-primary hover:underline">
              {"← "}{t("Back to Subjects")}</Link>

          </div>
          <h1 className="text-base sm:text-lg font-semibold text-fg tracking-tight">{subjectName}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Download syllabus modules, notes, and study guides published for this curriculum course.")}</p>
        </div>

        <div className="magic-pill text-xs font-semibold self-start sm:self-auto font-mono tabular-nums">
          {materials.length} {t("resource")}{materials.length !== 1 ? 's' : ''}
        </div>
      </div>

      {materials.length === 0 ? (<div className="w-full magic-card p-10 text-center space-y-2">
          <h3 className="font-semibold text-fg text-sm">{t("No Materials Available Yet")}</h3>
          <p className="text-fg-muted text-xs max-w-xs mx-auto">
            {t("Your course instructor has not published downloadable learning files for this subject yet.")}</p>
          <div className="pt-2">
            <Link href={tenantUrl('/student/subjects')} className="magic-btn-secondary py-1.5 px-3 text-xs font-medium inline-block">
              {t("Return to Subjects List")}</Link>
          </div>
        </div>) : (<div className="space-y-3">
          {materials.map((mat: any) => (<div key={mat.id} className="w-full magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
              <div className="space-y-1 flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="magic-pill-primary text-[10px] font-semibold uppercase tracking-wider">
                    {mat.resource_type || 'Study Document'}
                  </span>
                  {mat.subject_name && (<span className="text-[11px] font-medium text-fg">
                      {mat.subject_name}
                    </span>)}
                  {mat.created_at && (<span className="text-[11px] text-fg-subtle font-mono tabular-nums">
                      • {new Date(mat.created_at).toLocaleDateString('en-GB')}
                    </span>)}
                </div>

                <p className="font-semibold text-fg text-xs sm:text-sm truncate">{mat.title}</p>
                {mat.description && (<p className="text-fg-muted text-xs truncate" dangerouslySetInnerHTML={{ __html: mat.description.replace(/<[^>]+>/g, ' ').trim() }}/>)}
              </div>

              {mat.file_url && (<div className="shrink-0 self-start sm:self-auto">
                  <a href={mat.file_url} target="_blank" rel="noopener noreferrer" className="magic-btn-primary py-1.5 px-3.5 text-xs font-medium shadow-xs inline-block">
                    {t("Download Resource")}</a>
                </div>)}
            </div>))}
        </div>)}
    </div>);
};
const StudentMaterialsPage = () => (<Suspense fallback={<TenantLoader fullScreen={false}/>}>
    <StudentMaterialsPageContent />
  </Suspense>);
export default StudentMaterialsPage;

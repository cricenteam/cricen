'use client';
import React, { useEffect, useState, useContext } from 'react';
import { useRouter } from 'next/navigation';
import { useSafeHomeRouteParams as useParams } from 'src/component/themes/TenantRouteParamsContext';
import Link from 'next/link';
import Image from 'next/image';
import { FiMail, FiPhone, FiCalendar, FiUser, FiAward, FiArrowLeft, FiMessageSquare, FiCheckCircle, FiBookOpen, FiLayers, } from 'react-icons/fi';
import { motion } from 'framer-motion';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
const DepartmentDetailPage = () => {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const router = useRouter();
    const rawIdentifier = params?.slug || params?.id;
    const { tenantUrl, getApiEndpoint, website } = useContext<any>(TenantWebsiteContext);
    const [department, setDepartment] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [imageError, setImageError] = useState<any>(false);
    useEffect(() => {
        let ignore = false;
        const fetchDeptData = async () => {
            if (!rawIdentifier)
                return;
            try {
                setLoading(true);
                const res = await fetch(getApiEndpoint(`home/departments/${encodeURIComponent(rawIdentifier)}`));
                if (res.ok) {
                    const data = await res.json();
                    const dept = data.payload?.department || data.paylod?.department || data.department || null;
                    if (!ignore && dept) {
                        setDepartment(dept);
                        setImageError(false);
                        if (dept.slug && String(rawIdentifier).toLowerCase() !== String(dept.slug).toLowerCase()) {
                            router.replace(tenantUrl(`/departments/${dept.slug}`));
                        }
                    }
                }
            }
            catch (err: any) {
                console.error('Error fetching department details:', err);
            }
            finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        };
        fetchDeptData();
        return () => {
            ignore = true;
        };
    }, [rawIdentifier, getApiEndpoint, router, tenantUrl]);
    const deptHead = department?.dept_head;
    const descriptionHtml = department?.description || department?.detailed_description || '';
    const headInitials = deptHead?.name
        ? deptHead.name
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map((n: any) => n[0])
            .join('')
            .toUpperCase()
        : 'DH';
    return (<div className="w-full min-h-[calc(100vh-120px)] bg-bg-subtle bg-surface py-10 px-4 sm:px-6 lg:px-8 transition-colors overflow-hidden">
      <div className="w-full max-w-5xl mx-auto space-y-6">

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="flex items-center justify-between">
          <Link href={tenantUrl('/departments')} className="text-xs font-semibold text-fg-muted hover:text-primary flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-surface/80 bg-surface backdrop-blur-sm hover:border-primary/40 transition-colors">
            <FiArrowLeft className="w-3.5 h-3.5"/> {t("Back to All Departments")}</Link>
        </motion.div>

        {loading ? (<div className="space-y-6">
            <div className="w-full h-56 bg-surface/80 bg-surface border border-border rounded-3xl p-6 animate-pulse"/>
            <div className="w-full h-80 bg-surface/80 bg-surface border border-border rounded-3xl p-6 animate-pulse"/>
          </div>) : department ? (<motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="space-y-6">

            {deptHead ? (<div className="w-full bg-linear-to-br from-primary via-secondary to-primary text-light rounded-3xl p-6 sm:p-8 border border-border shadow-2xl overflow-hidden relative">
                <div className="absolute top-0 right-0 -mt-12 -mr-12 w-80 h-80 rounded-full bg-primary/20 blur-3xl pointer-events-none"/>
                <div className="absolute bottom-0 left-0 -mb-12 -ml-12 w-64 h-64 rounded-full bg-secondary/15 blur-3xl pointer-events-none"/>

                <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start gap-6 sm:gap-8">
                  <div className="shrink-0 flex flex-col items-center">
                    <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-2xl overflow-hidden border-2 border-light/20 shadow-2xl bg-primary flex items-center justify-center ring-4 ring-white/5">
                      {deptHead.image && !imageError ? (<Image src={deptHead.image} alt={deptHead.name || 'Department Head'} fill className="object-cover" sizes="144px" onError={() => setImageError(true)}/>) : (<div className="w-full h-full flex flex-col items-center justify-center bg-linear-to-br from-primary to-primary text-light">
                          <span className="text-3xl font-extrabold tracking-wider font-mono">
                            {headInitials}
                          </span>
                          <span className="text-[10px] uppercase font-semibold text-primary-light mt-1">
                            {t("Leadership")}</span>
                        </div>)}
                    </div>

                    <div className="mt-3 flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/20 text-secondary-light border border-secondary/30 text-[11px] font-bold tracking-wide uppercase">
                      <FiAward className="w-3.5 h-3.5 text-secondary-light"/>
                      <span>{t("Department Head")}</span>
                    </div>
                  </div>

                  <div className="flex-1 text-center md:text-left space-y-3.5 min-w-0">
                    <div>
                      <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-1.5">
                        {deptHead.designation && (<span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/20 text-primary-light border border-primary/30">
                            {deptHead.designation}
                          </span>)}
                        {deptHead.title && (<span className="text-xs font-medium text-fg-muted">
                            {deptHead.title}
                          </span>)}
                      </div>

                      <h2 className="text-2xl sm:text-3xl font-serif font-normal tracking-tight text-light">
                        {deptHead.teacher_id ? (
                          <Link href={tenantUrl(`/teachers/${deptHead.username || deptHead.teacher_id}`)} className="hover:underline">
                            {deptHead.name}
                          </Link>
                        ) : deptHead.name}
                      </h2>
                    </div>

                    {deptHead.message ? (<div className="p-4 rounded-2xl bg-surface/5 border border-light/10 text-xs sm:text-sm text-fg-muted leading-relaxed italic relative">
                        <FiMessageSquare className="w-4 h-4 text-primary-light mb-1.5 opacity-80"/>
                        {t("&ldquo")}{";"}{deptHead.message}{t("&rdquo")}{";"}</div>) : deptHead.bio ? (<p className="text-xs sm:text-sm text-fg-muted leading-relaxed">
                        {deptHead.bio}
                      </p>) : (<p className="text-xs text-fg-subtle leading-relaxed">
                        {t("Leading academic faculty, pedagogical standards, and student research excellence within the")}{' '}
                        {department.name}.
                      </p>)}

                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 pt-1 text-xs text-fg-muted border-t border-light/10">
                      {deptHead.email && (<a href={`mailto:${deptHead.email}`} className="flex items-center gap-1.5 hover:text-light hover:underline transition-colors">
                          <FiMail className="w-4 h-4 text-primary-light shrink-0"/>
                          <span className="break-all">{deptHead.email}</span>
                        </a>)}
                      {deptHead.phone && (<a href={`tel:${deptHead.phone}`} className="flex items-center gap-1.5 hover:text-light hover:underline transition-colors">
                          <FiPhone className="w-4 h-4 text-secondary-light shrink-0"/>
                          <span>{deptHead.phone}</span>
                        </a>)}
                      {deptHead.joining_date && (<div className="flex items-center gap-1.5 text-fg-subtle">
                          <FiCalendar className="w-4 h-4 text-primary-light shrink-0"/>
                          <span>
                            {t("Appointed")}{":"}{' '}
                            {new Date(deptHead.joining_date).toLocaleDateString('en-US', {
                        month: 'short',
                        year: 'numeric',
                    })}
                          </span>
                        </div>)}
                    </div>
                  </div>
                </div>
              </div>) : (<div className="w-full bg-surface/80 bg-surface border border-border rounded-3xl p-6 sm:p-8 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
                  <FiUser className="w-6 h-6"/>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-fg">
                    {t("Department Leadership")}</h3>
                  <p className="text-xs text-fg-subtle">
                    {t("Faculty administration and department head appointment is managed under the institutional registrar office.")}</p>
                </div>
              </div>)}

            <div className="bg-surface/80 bg-surface backdrop-blur-sm border border-border rounded-3xl p-6 sm:p-8 space-y-6">

              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div className="flex items-center gap-2">
                  {department.code && (<span className="text-xs font-mono font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/20">
                      {t("Code")}{":"}{' '}{department.code}
                    </span>)}
                  {department.slug && (<span className="text-[11px] font-mono text-fg-subtle bg-surface-muted bg-surface-hover px-2.5 py-0.5 rounded-full">
                      {t("slug")}{":"}{' '}{department.slug}
                    </span>)}
                </div>

                {department.expected_cost && parseFloat(department.expected_cost) > 0 && (<div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary/10 dark:bg-primary/20 border border-primary/20 text-primary-dark dark:text-primary-light text-xs font-semibold">
                    <span>{t("Estimated Commitment")}{":"}</span>
                    <span className="font-bold text-primary-dark text-fg">
                      ৳{parseFloat(department.expected_cost).toLocaleString()}
                    </span>
                    <span className="text-[10px] font-normal text-fg-subtle">
                      {"/ "}{t("academic session")}</span>
                  </div>)}
              </div>

              <div>
                <h1 className="text-3xl sm:text-4xl font-serif font-normal text-fg tracking-tight">
                  {department.name}
                </h1>
                {department.motto && (<p className="text-sm italic font-medium text-primary dark:text-primary-light mt-2">
                    {t("&ldquo")}{";"}{department.motto}{t("&rdquo")}{";"}</p>)}
              </div>

              {department.summary && (<div className="p-5 rounded-2xl bg-bg-subtle bg-surface-hover border border-border text-xs sm:text-sm text-fg-muted leading-relaxed space-y-1">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-primary block">
                    {t("Discipline Scope & Focus")}</span>
                  <p>{department.summary}</p>
                </div>)}

              {descriptionHtml ? (<div className="pt-4 border-t border-border">
                  <div className="department-rendered-content prose prose-slate dark:prose-invert max-w-none text-xs sm:text-sm text-fg-muted leading-relaxed [&>h1]:text-xl [&>h1]:sm:text-2xl [&>h1]:font-serif [&>h1]:text-fg [&>h1]:dark:text-light [&>h1]:tracking-tight [&>h1]:mb-3 [&>h1]:mt-6 [&>h2]:text-base [&>h2]:sm:text-lg [&>h2]:font-serif [&>h2]:text-fg [&>h2]:dark:text-light [&>h2]:mt-6 [&>h2]:mb-2 [&>h2]:border-b [&>h2]:border-border [&>h2]:border-border [&>h2]:pb-1.5 [&>h3]:text-sm [&>h3]:sm:text-base [&>h3]:font-semibold [&>h3]:text-fg [&>h3]:text-fg-muted [&>h3]:mt-4 [&>h3]:mb-1.5 [&>p]:mb-3 [&>p]:leading-relaxed [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:mb-4 [&>ul]:space-y-1.5 [&>ol]:list-decimal [&>ol]:pl-5 [&>ol]:mb-4 [&>ol]:space-y-1.5 [&>li]:leading-relaxed [&>table]:w-full [&>table]:border-collapse [&>table]:my-4 [&_th]:bg-surface-muted [&_th]:dark:bg-surface-muted [&_th]:p-2 [&_th]:text-left [&_th]:font-semibold [&_th]:text-xs [&_td]:p-2 [&_td]:border-b [&_td]:border-border [&_td]:border-border [&_td]:text-xs" dangerouslySetInnerHTML={{ __html: descriptionHtml }}/>
                </div>) : (<div className="p-6 text-center text-xs text-fg-subtle border border-dashed border-border rounded-2xl">
                  {t("Detailed curriculum description for this department is currently being finalized.")}</div>)}
            </div>

            {department.teachers && department.teachers.length > 0 && (<div className="bg-surface/80 bg-surface border border-border rounded-3xl p-6 sm:p-8 space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <FiLayers className="w-4 h-4 text-primary"/>
                    <h2 className="text-sm sm:text-base font-semibold text-fg uppercase tracking-wider">
                      {t("Department Faculty & Instructors")}</h2>
                  </div>
                  <span className="text-xs text-fg-subtle">
                    {department.teachers.length} {t("Faculty Members")}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                  {department.teachers.map((teacher: any) => (<Link key={teacher.id} href={tenantUrl(`/teachers/${teacher.username || teacher.id}`)} className="p-3.5 rounded-2xl border border-border bg-bg-subtle bg-surface-hover hover:bg-surface hover:bg-surface-hover hover:border-primary/40 transition-all flex items-center gap-3 group">
                      <div className="w-10 h-10 rounded-full bg-surface-muted overflow-hidden shrink-0 relative">
                        {teacher.photo_url ? (<Image src={teacher.photo_url} alt={teacher.name} fill className="object-cover" sizes="40px"/>) : (<div className="w-full h-full flex items-center justify-center text-xs font-bold text-fg-muted">
                            {teacher.name?.[0] || 'T'}
                          </div>)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-fg truncate group-hover:text-primary transition-colors">
                          {teacher.name}
                        </h4>
                        <p className="text-[10px] text-fg-subtle truncate">
                          {teacher.designation_title || 'Faculty Member'}
                        </p>
                      </div>
                    </Link>))}
                </div>
              </div>)}

            {Array.isArray(department.academic_expenses) && department.academic_expenses.length > 0 && (
              <div className="bg-surface/80 bg-surface border border-border rounded-3xl p-6 sm:p-8 space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <h2 className="text-sm sm:text-base font-semibold text-fg uppercase tracking-wider">
                    {t("Academic Expenses & Fee Schedule")}
                  </h2>
                  <span className="text-xs text-fg-subtle">{department.academic_expenses.length} {t("Items")}</span>
                </div>
                <div className="divide-y divide-border">
                  {department.academic_expenses.map((exp: any) => (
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

            <div className="bg-linear-to-br from-primary via-secondary to-primary border border-border rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="space-y-1.5 text-center md:text-left">
                <h3 className="text-base sm:text-lg font-serif font-medium text-fg">
                  {t("Interested in Enrolling or Academic Collaboration?")}</h3>
                <p className="text-xs sm:text-sm text-fg-muted text-fg-subtle max-w-xl">
                  {t("Contact the department directly or review active admission circulars to submit your application online.")}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Link href={tenantUrl('/contact')} className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-fg hover:bg-surface hover:bg-surface-hover transition-colors">
                  {t("Contact Department")}</Link>
                <Link href={tenantUrl('/admission')} className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-light text-xs font-semibold transition-all hover:shadow-primary/20">
                  {t("Apply Online")}</Link>
              </div>
            </div>

          </motion.div>) : (<div className="bg-surface/80 bg-surface border border-border rounded-3xl p-12 text-center max-w-md mx-auto space-y-3">
            <h3 className="font-serif text-lg font-medium text-fg">
              {t("Department Not Found")}</h3>
            <p className="text-fg-subtle text-xs">
              {t("The academic discipline you are seeking could not be found or has been restructured.")}</p>
            <Link href={tenantUrl('/departments')} className="inline-block mt-2 px-5 py-2.5 bg-primary hover:bg-primary-dark text-light rounded-xl text-xs font-semibold transition-all">
              {t("Browse All Departments")}</Link>
          </div>)}

      </div>
    </div>);
};
export default DepartmentDetailPage;

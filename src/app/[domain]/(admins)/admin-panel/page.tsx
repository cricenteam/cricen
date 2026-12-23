'use client';
import React, { useEffect, useState } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import DashboardCalendar from 'src/component/website/dashboard/DashboardCalendar';
import useTranslation from 'next-translate/useTranslation';
const AdminHomePage = () => {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const { getApiEndpoint } = useTenantWebsite();
    const [data, setData] = useState<any>(null);
    const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
    const [instituteInfo, setInstituteInfo] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        let ignore = false;
        const fetchDashboard = async () => {
            try {
                const endpoint = getApiEndpoint
                    ? getApiEndpoint('admin-panel/dashboard')
                    : (domain ? `/api/${domain}/admin-panel/dashboard` : '/api/admin-panel/dashboard');
                const res = await fetch(endpoint);
                if (ignore)
                    return;
                if (res.ok) {
                    const json = await res.json();
                    const stats = json.payload?.stats || json.paylod?.stats || json.stats;
                    if (stats)
                        setData(stats);
                    setCalendarEvents(json.calendarEvents || stats?.calendarEvents || []);
                    setInstituteInfo(json.instituteInfo || stats?.instituteInfo || null);
                }
            }
            catch (err: any) {
                console.error('Failed to load admin dashboard statistics:', err);
            }
            finally {
                if (!ignore)
                    setLoading(false);
            }
        };
        fetchDashboard();
        return () => {
            ignore = true;
        };
    }, [getApiEndpoint, domain]);
    const stats = data || {};
    const admissions = stats.admissions || { total: 0, pending: 0, approved: 0 };
    const finance = stats.finance || { totalIncome: 0, totalExpenses: 0, netBalance: 0 };
    const todayDate = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    return (<div className="w-full flex flex-col gap-6 pb-12">
      <div className="w-full bg-primary text-light rounded p-6 md:p-7 relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-border">
        <div className="flex flex-col gap-1.5 z-10">
          <div className="flex items-center gap-2">
            <span className="text-xs text-fg-subtle">• {todayDate}</span>
          </div>
          <h1 className="text-xl md:text-2xl font-semibold tracking-tight text-light">
            {t("Admin Operations Control")}</h1>
          <p className="text-fg-subtle text-xs max-w-xl">
            {t("Monitor active campus metrics, admissions, financial ledgers, and operational activity.")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 z-10 w-full md:w-auto">
          <Link href="/admin-panel/student-data" className="flex-1 md:flex-none inline-flex items-center justify-center bg-primary hover:bg-primary-dark text-light px-3.5 py-2 rounded text-xs font-medium transition-colors">
            {t("Manage Students")}</Link>
          <Link href="/admin-panel/settings" className="flex-1 md:flex-none inline-flex items-center justify-center bg-surface-muted hover:bg-surface-muted text-light border border-border px-3.5 py-2 rounded text-xs font-medium transition-colors">
            {t("Settings")}</Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border p-4 rounded flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-medium text-fg-subtle uppercase tracking-wider">
              {t("Total Students")}</span>
            <span className="text-[10px] font-mono text-fg-subtle">{t("STUDENTS")}</span>
          </div>
          <div>
            <h2 className="text-2xl font-semibold text-fg tracking-tight">
              {stats.totalStudents ? stats.totalStudents.toLocaleString() : '0'}
            </h2>
            <p className="text-xs text-primary font-medium mt-0.5">
              {t("Enrolled Active Students")}</p>
          </div>
        </div>

        <div className="bg-surface border border-border p-4 rounded flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-medium text-fg-subtle uppercase tracking-wider">
              {t("Faculty Members")}</span>
            <span className="text-[10px] font-mono text-fg-subtle">{t("TEACHERS")}</span>
          </div>
          <div>
            <h2 className="text-2xl font-semibold text-fg tracking-tight">
              {stats.totalTeachers ? stats.totalTeachers.toLocaleString() : '0'}
            </h2>
            <p className="text-xs text-primary font-medium mt-0.5">
              {t("Verified Teachers")}</p>
          </div>
        </div>

        <div className="bg-surface border border-border p-4 rounded flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-medium text-fg-subtle uppercase tracking-wider">
              {t("Support Admin")}</span>
            <span className="text-[10px] font-mono text-fg-subtle">{t("ADMIN")}</span>
          </div>
          <div>
            <h2 className="text-2xl font-semibold text-fg tracking-tight">
              {stats.totalAdmin ? stats.totalAdmin.toLocaleString() : '0'}
            </h2>
            <p className="text-xs text-primary font-medium mt-0.5">
              {t("Operations & Desks")}</p>
          </div>
        </div>

        <div className="bg-surface border border-border p-4 rounded flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-medium text-fg-subtle uppercase tracking-wider">
              {t("Academic Classes")}</span>
            <span className="text-[10px] font-mono text-fg-subtle">{t("CLASSES")}</span>
          </div>
          <div>
            <h2 className="text-2xl font-semibold text-fg tracking-tight">
              {stats.totalClasses ? stats.totalClasses.toLocaleString() : '0'}
            </h2>
            <p className="text-xs text-primary font-medium mt-0.5">
              {t("Active Classes & Sections")}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 bg-surface border border-border p-4 rounded flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="font-semibold text-fg text-sm">{t("Admissions Overview")}</h3>
            <Link href="/admin-panel/admission-applicants" className="text-xs font-medium text-primary hover:text-primary-dark">
              {t("View Admissions")}{" →"}</Link>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-3 bg-surface rounded border border-border">
              <p className="text-[10px] text-fg-subtle font-medium uppercase tracking-wider">
                {t("Total Applications")}</p>
              <p className="text-xl font-semibold text-fg mt-1">{admissions.total}</p>
            </div>
            <div className="p-3 bg-secondary-soft rounded border border-secondary-border">
              <p className="text-[10px] text-secondary font-medium uppercase tracking-wider">
                {t("Pending Review")}</p>
              <p className="text-xl font-semibold text-secondary mt-1">{admissions.pending}</p>
            </div>
            <div className="p-3 bg-secondary-soft rounded border border-secondary-border">
              <p className="text-[10px] text-secondary font-medium uppercase tracking-wider">
                {t("Approved")}</p>
              <p className="text-xl font-semibold text-secondary mt-1">{admissions.approved}</p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-medium text-fg-muted text-fg-subtle">
              <span>{t("Admission Processing Rate")}</span>
              <span>
                {admissions.total > 0 ? Math.round((admissions.approved / admissions.total) * 100) : 0}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-surface-muted bg-surface-hover rounded overflow-hidden">
              <div className="h-full bg-primary rounded transition-all duration-500" style={{
            width: `${admissions.total > 0 ? Math.round((admissions.approved / admissions.total) * 100) : 0}%`
        }}/>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 bg-surface border border-border p-4 rounded flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="font-semibold text-fg text-sm">{t("Financial Overview")}</h3>
            <Link href="/admin-panel/payment-education-list" className="text-xs font-medium text-primary hover:text-primary-dark">
              {t("Fee Ledgers")}{" →"}</Link>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-3 bg-secondary-soft rounded border border-secondary-border">
              <p className="text-[10px] text-secondary font-medium uppercase tracking-wider">
                {t("Total Collections")}</p>
              <p className="text-base md:text-lg font-semibold text-secondary mt-1">
                ৳{finance.totalIncome.toLocaleString()}
              </p>
            </div>
            <div className="p-3 bg-primary-soft rounded border border-primary-border">
              <p className="text-[10px] text-primary font-medium uppercase tracking-wider">
                {t("Expenses")}</p>
              <p className="text-base md:text-lg font-semibold text-primary mt-1">
                ৳{finance.totalExpenses.toLocaleString()}
              </p>
            </div>
            <div className="p-3 bg-surface rounded border border-border">
              <p className="text-[10px] text-fg-muted font-medium uppercase tracking-wider">
                {t("Net Balance")}</p>
              <p className="text-base md:text-lg font-semibold text-fg mt-1">
                ৳{finance.netBalance.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-fg-subtle font-medium">
            <span>{t("Aggregated cashier records & fee transactions")}</span>
            <span className="font-medium text-fg-muted">{t("Audit Status: Verified")}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <h3 className="text-sm font-semibold text-fg">
          {t("Shortcuts & Operations")}</h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <Link href="/admin-panel/class-setup" className="p-3 bg-surface border border-border hover:border-border-hover rounded flex flex-col items-center justify-center text-center gap-1 transition-colors group cursor-pointer">
            <span className="text-xs font-medium text-fg-muted text-fg group-hover:text-fg">{t("Classes")}</span>
            <span className="text-[10px] text-fg-subtle">{t("Class Setup")}</span>
          </Link>

          <Link href="/admin-panel/teacher-list" className="p-3 bg-surface border border-border hover:border-border-hover rounded flex flex-col items-center justify-center text-center gap-1 transition-colors group cursor-pointer">
            <span className="text-xs font-medium text-fg-muted text-fg group-hover:text-fg">{t("Teachers")}</span>
            <span className="text-[10px] text-fg-subtle">{t("Faculty Registry")}</span>
          </Link>

          <Link href="/admin-panel/admission-applicants" className="p-3 bg-surface border border-border hover:border-border-hover rounded flex flex-col items-center justify-center text-center gap-1 transition-colors group cursor-pointer">
            <span className="text-xs font-medium text-fg-muted text-fg group-hover:text-fg">{t("Admissions")}</span>
            <span className="text-[10px] text-fg-subtle">{t("Applications")}</span>
          </Link>

          <Link href="/admin-panel/events" className="p-3 bg-surface border border-border hover:border-border-hover rounded flex flex-col items-center justify-center text-center gap-1 transition-colors group cursor-pointer">
            <span className="text-xs font-medium text-fg-muted text-fg group-hover:text-fg">{t("Events")}</span>
            <span className="text-[10px] text-fg-subtle">{t("Schedule")}</span>
          </Link>

          <Link href="/admin-panel/payment-education-list" className="p-3 bg-surface border border-border hover:border-border-hover rounded flex flex-col items-center justify-center text-center gap-1 transition-colors group cursor-pointer">
            <span className="text-xs font-medium text-fg-muted text-fg group-hover:text-fg">{t("Fees & Ledgers")}</span>
            <span className="text-[10px] text-fg-subtle">{t("Transactions")}</span>
          </Link>

          <Link href="/admin-panel/academic-expenses" className="p-3 bg-surface border border-border hover:border-border-hover rounded flex flex-col items-center justify-center text-center gap-1 transition-colors group cursor-pointer">
            <span className="text-xs font-medium text-fg-muted text-fg group-hover:text-fg">{t("Academic Expenses")}</span>
            <span className="text-[10px] text-fg-subtle">{t("Fee Schedules")}</span>
          </Link>
        </div>
      </div>

      {instituteInfo && (
        <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <h3 className="text-sm font-semibold text-fg">{t("Institute Information Overview")}</h3>
            <Link href="/admin-panel/settings" className="text-xs font-medium text-primary hover:underline">
              {t("Update Settings")} →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-2.5 rounded border border-border bg-surface-muted/40">
              <span className="text-[10px] uppercase tracking-wider text-fg-subtle block">{t("Institution Name")}</span>
              <span className="font-semibold text-fg mt-0.5 block truncate">{instituteInfo.name}</span>
            </div>
            <div className="p-2.5 rounded border border-border bg-surface-muted/40">
              <span className="text-[10px] uppercase tracking-wider text-fg-subtle block">{t("Portal Type / EIIN")}</span>
              <span className="font-semibold text-fg mt-0.5 block truncate">{instituteInfo.institution_type}{instituteInfo.eiin ? ` • ${instituteInfo.eiin}` : ''}</span>
            </div>
            <div className="p-2.5 rounded border border-border bg-surface-muted/40">
              <span className="text-[10px] uppercase tracking-wider text-fg-subtle block">{t("Contact Desk")}</span>
              <span className="font-medium text-fg-muted mt-0.5 block truncate">{instituteInfo.phone || instituteInfo.email || 'Not configured'}</span>
            </div>
            <div className="p-2.5 rounded border border-border bg-surface-muted/40">
              <span className="text-[10px] uppercase tracking-wider text-fg-subtle block">{t("Currency & Domain")}</span>
              <span className="font-mono font-medium text-fg-muted mt-0.5 block truncate">{instituteInfo.currency} • {instituteInfo.domain || '—'}</span>
            </div>
          </div>
        </div>
      )}

      <DashboardCalendar
        title={t("Institution Operations Calendar")}
        subtitle={t("Upcoming campus events, exam schedules, admission deadlines, and notices")}
        events={calendarEvents}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-surface border border-border p-4 rounded flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="font-semibold text-fg text-sm">
              {t("Recent Admission Applications")}</h3>
            <Link href="/admin-panel/admission-applicants" className="text-xs font-medium text-primary hover:text-primary-dark">
              {t("View All")}{" →"}</Link>
          </div>

          {stats.recentAdmissions && stats.recentAdmissions.length > 0 ? (<div className="w-full overflow-x-auto border border-border rounded">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-surface text-fg-subtle font-medium uppercase tracking-wider border-b border-border">
                    <th className="py-2.5 px-3">{t("Applicant")}</th>
                    <th className="py-2.5 px-3">{t("Contact")}</th>
                    <th className="py-2.5 px-3">{t("Date")}</th>
                    <th className="py-2.5 px-3 text-right">{t("Status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-fg-muted">
                  {stats.recentAdmissions.map((adm: any) => (<tr key={adm.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                      <td className="py-2 px-3 font-medium text-fg">
                        {adm.student_name || 'N/A'}
                      </td>
                      <td className="py-2 px-3 text-fg-subtle">
                        {adm.guardian_phone || '—'}
                      </td>
                      <td className="py-2 px-3 text-fg-subtle font-mono">
                        {adm.created_at ? new Date(adm.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium capitalize border ${adm.status === 'approved'
                    ? 'bg-secondary-soft text-secondary border-secondary-border'
                    : 'bg-secondary-soft text-secondary border-secondary-border'}`}>
                          {adm.status || 'Pending'}
                        </span>
                      </td>
                    </tr>))}
                </tbody>
              </table>
            </div>) : (<p className="text-fg-subtle text-xs italic text-center py-6">{t("No recent admissions found.")}</p>)}
        </div>

        <div className="lg:col-span-5 bg-surface border border-border p-4 rounded flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="font-semibold text-fg text-sm">
              {t("Security Login Logs")}</h3>

          </div>

          {stats.loginLogs && stats.loginLogs.length > 0 ? (<div className="flex flex-col gap-2">
              {stats.loginLogs.map((log: any) => (<div key={log.id} className="flex items-center justify-between p-2.5 bg-surface border border-border rounded text-xs">
                  <div className="flex flex-col">
                    <span className="font-medium text-fg truncate max-w-[200px]">
                      {log.user_email || 'User'}
                    </span>
                    <span className="text-[10px] text-fg-subtle capitalize">
                      {log.user_type || 'Portal'} • {log.ip_address || '127.0.0.1'}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-fg-subtle shrink-0">
                    {log.login_time ? new Date(log.login_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent'}
                  </span>
                </div>))}
            </div>) : (<p className="text-fg-subtle text-xs italic text-center py-6">{t("No login logs recorded yet.")}</p>)}
        </div>
      </div>
    </div>);
};
export default AdminHomePage;

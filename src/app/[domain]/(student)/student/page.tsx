'use client';
import React, { useEffect, useState } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import DashboardCalendar from 'src/component/website/dashboard/DashboardCalendar';
import useTranslation from 'next-translate/useTranslation';
import { studentFetch } from './api';
const StudentHomePage = () => {
  const { t } = useTranslation('common');
    const { getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [profile, setProfile] = useState<any>(null);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [stats, setStats] = useState<any>(null);
    const [todayRoutine, setTodayRoutine] = useState<any>([]);
    const [upcomingExams, setUpcomingExams] = useState<any>([]);
    const [upcomingEvents, setUpcomingEvents] = useState<any>([]);
    const [calendarEvents, setCalendarEvents] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        let isMounted = true;
        const fetchDashboardData = async () => {
            try {
                const [profileResult, statsResult] = await Promise.allSettled([
                    studentFetch(getApiEndpoint, 'student/me'),
                    studentFetch(getApiEndpoint, 'student/dashboard'),
                ]);
                let resolvedStudent = null;
                if (profileResult.status === 'fulfilled' && profileResult.value.ok) {
                    try {
                        const profileData = await profileResult.value.json();
                        const profilePayload = profileData.payload || profileData.paylod || profileData;
                        resolvedStudent = profilePayload?.student || profileData?.student || null;
                        if (isMounted && (profileData.academicConfig || profilePayload?.academicConfig)) {
                            setAcademicConfig(profileData.academicConfig || profilePayload?.academicConfig);
                        }
                    }
                    catch (e: any) {
                        console.warn('Failed to parse student profile JSON:', e);
                    }
                }
                if (statsResult.status === 'fulfilled' && statsResult.value.ok) {
                    try {
                        const statsData = await statsResult.value.json();
                        const statsPayload = statsData.payload || statsData.paylod || statsData;
                        if (!resolvedStudent) {
                            resolvedStudent = statsPayload?.student || statsData?.student || null;
                        }
                        else if (statsPayload?.student || statsData?.student) {
                            resolvedStudent = {
                                ...(statsPayload?.student || statsData?.student),
                                ...resolvedStudent,
                            };
                        }
                        if (isMounted) {
                            setStats(statsPayload?.stats || statsData?.stats || null);
                            setTodayRoutine(statsPayload?.todayRoutine || statsData?.todayRoutine || []);
                            setUpcomingExams(statsPayload?.upcomingExams || statsData?.upcomingExams || []);
                            setUpcomingEvents(statsPayload?.upcomingEvents || statsData?.upcomingEvents || []);
                            setCalendarEvents(statsPayload?.calendarEvents || statsData?.calendarEvents || []);
                            if (statsData?.academicConfig || statsPayload?.academicConfig) {
                                setAcademicConfig(statsData?.academicConfig || statsPayload?.academicConfig);
                            }
                        }
                    }
                    catch (e: any) {
                        console.warn('Failed to parse student dashboard stats JSON:', e);
                    }
                }
                if (isMounted && resolvedStudent) {
                    setProfile(resolvedStudent);
                }
            }
            catch (error: any) {
                console.error('Error fetching dashboard data:', error);
            }
            finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };
        fetchDashboardData();
        return () => {
            isMounted = false;
        };
    }, [getApiEndpoint]);
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    const pendingDues = (stats?.unpaidFeesCount || 0) + (stats?.unpaidFinesCount || 0);
    const kpis = [
        {
            title: 'Enrolled Subjects',
            value: stats?.subjectsCount || 0,
            subText: 'Active class courses',
            link: '/student/subjects',
        },
        {
            title: 'Attendance Rate',
            value: `${stats?.attendanceRate || 100}%`,
            subText: `${stats?.presentAttendanceDays || 0}/${stats?.totalAttendanceDays || 0} class sessions logged`,
            link: '/student/attendance',
        },
        {
            title: 'Outstanding Fees',
            value: pendingDues,
            subText: pendingDues > 0 ? 'Pending payment balance' : 'No outstanding fees',
            link: '/student/fees',
            isWarning: pendingDues > 0,
        },
        {
            title: 'Campus Clubs',
            value: stats?.clubsCount || 0,
            subText: 'Active club memberships',
            link: '/student/clubs',
        },
    ];
    const quickLinks = [
        { label: 'Class Routine', desc: 'Weekly schedule & room allocation', href: '/student/routine' },
        { label: 'Assignments', desc: 'View homework & coursework submissions', href: '/student/assignments' },
        { label: 'Academic Results', desc: 'Term GPAs, marks & transcripts', href: '/student/results' },
        { label: 'Exam Admit Cards', desc: 'Download examination entry passes', href: '/student/cards' },
        { label: 'Tuition Fees', desc: 'Pay fees, view invoices & ledgers', href: '/student/fees' },
        { label: 'Classrooms LMS', desc: 'Online lectures & class notes', href: '/student/classrooms' },
    ];
    return (<div className="w-full space-y-4">
      <div className="w-full magic-card magic-dot-bg p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-fg tracking-tight">
              {profile?.name || 'Student Portal'}
            </h1>
            <span className="magic-pill-secondary text-[10px]">
              {t("Enrolled Student")}</span>
          </div>
          <p className="text-xs text-fg-muted">
            {t("Welcome to your academic workstation. Manage course materials, attendance, exam permits, and tuition fees.")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-fg-muted">
          <span className="px-2.5 py-1 rounded-md bg-surface-muted border border-border tabular-nums">
            {t("Reg")}{":"}{' '}<strong className="text-fg">{profile?.registration_number || profile?.registration_no || profile?.student_unique_id || 'N/A'}</strong>
          </span>
          {(academicConfig?.use_department && profile?.department_name) && (
            <span className="px-2.5 py-1 rounded-md bg-surface-muted border border-border">
              {academicConfig?.labels?.department || 'Department'}: <strong className="text-fg">{profile.department_name}</strong>
            </span>
          )}
          {(academicConfig?.use_class !== false || profile?.class_name) && (
            <span className="px-2.5 py-1 rounded-md bg-surface-muted border border-border">
              {academicConfig?.labels?.class || 'Class'}: <strong className="text-fg">{profile?.class_name || 'General Enrollment'} {profile?.section_name ? `(${profile.section_name})` : ''}</strong>
            </span>
          )}
          {(academicConfig?.use_session && profile?.session_name) && (
            <span className="px-2.5 py-1 rounded-md bg-surface-muted border border-border tabular-nums">
              {academicConfig?.labels?.session || 'Session'}: <strong className="text-fg">{profile.session_name}</strong>
            </span>
          )}
          {(profile?.roll || profile?.roll_no) && (<span className="px-2.5 py-1 rounded-md bg-surface-muted border border-border tabular-nums">
              {t("Roll: #")}{profile.roll || profile.roll_no}
            </span>)}
        </div>
      </div>

      <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((kpi: any, idx: any) => (<Link key={idx} href={tenantUrl(kpi.link)} className="w-full magic-card p-4 transition flex flex-col justify-between space-y-2 hover:border-primary-border">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-fg-muted">
                {kpi.title}
              </span>
              <span className={`text-lg font-semibold font-mono tabular-nums ${kpi.isWarning ? 'text-primary' : 'text-fg'}`}>
                {kpi.value}
              </span>
            </div>
            <p className="text-[11px] text-fg-subtle">{kpi.subText}</p>
          </Link>))}
      </div>

      <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="w-full magic-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <div>
              <h2 className="text-sm font-semibold text-fg tracking-tight">
                {t("Today's Class Routine")}</h2>
              <p className="text-xs text-fg-subtle">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
              </p>
            </div>
            <Link href={tenantUrl('/student/routine')} className="px-2.5 py-1 text-xs font-medium text-primary hover:underline">
              {t("Full Routine")}</Link>
          </div>

          {todayRoutine.length === 0 ? (<div className="py-8 text-center text-xs text-fg-subtle border border-dashed border-border rounded-lg">
              {t("No classes scheduled for today.")}</div>) : (<div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border text-fg-muted bg-surface-muted">
                    <th className="py-2 px-3 font-medium">{t("Time")}</th>
                    <th className="py-2 px-3 font-medium">{t("Subject")}</th>
                    <th className="py-2 px-3 font-medium">{t("Teacher")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {todayRoutine.map((slot: any, idx: any) => (<tr key={idx} className="hover:bg-surface-hover/50">
                      <td className="py-2 px-3 font-mono tabular-nums text-fg-muted whitespace-nowrap">
                        {slot.start_time} - {slot.end_time}
                      </td>
                      <td className="py-2 px-3 font-medium text-fg">
                        {slot.subject_name}
                      </td>
                      <td className="py-2 px-3 text-fg-muted">
                        {slot.teacher_name || 'Faculty Member'}
                      </td>
                    </tr>))}
                </tbody>
              </table>
            </div>)}
        </div>

        <div className="w-full magic-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <div>
              <h2 className="text-sm font-semibold text-fg tracking-tight">
                {t("Upcoming Examination Schedules")}</h2>
              <p className="text-xs text-fg-subtle">{t("Published term assessments")}</p>
            </div>
            <Link href={tenantUrl('/student/exams')} className="px-2.5 py-1 text-xs font-medium text-primary hover:underline">
              {t("All Exams")}</Link>
          </div>

          {upcomingExams.length === 0 ? (<div className="py-8 text-center text-xs text-fg-subtle border border-dashed border-border rounded-lg">
              {t("No upcoming examinations scheduled.")}</div>) : (<div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border text-fg-muted bg-surface-muted">
                    <th className="py-2 px-3 font-medium">{t("Exam Name")}</th>
                    <th className="py-2 px-3 font-medium">{t("Term")}</th>
                    <th className="py-2 px-3 font-medium">{t("Date")}</th>
                    <th className="py-2 px-3 text-right font-medium">{t("Action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {upcomingExams.map((exam: any) => (<tr key={exam.id} className="hover:bg-surface-hover/50">
                      <td className="py-2 px-3 font-medium text-fg">
                        {exam.name}
                      </td>
                      <td className="py-2 px-3">
                        <span className="magic-pill-primary text-[10px]">
                          {exam.term || 'Term Final'}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-fg-muted tabular-nums whitespace-nowrap">
                        {exam.start_date ? new Date(exam.start_date).toLocaleDateString('en-GB') : 'TBA'}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <Link href={tenantUrl('/student/cards')} className="magic-btn-secondary px-2.5 py-1 text-xs">
                          {t("Admit Card")}</Link>
                      </td>
                    </tr>))}
                </tbody>
              </table>
            </div>)}
        </div>
      </div>

      <DashboardCalendar
        title={t("Student Academic Calendar")}
        subtitle={t("Daily classes, published exams, and campus events")}
        events={calendarEvents}
      />

      <div className="w-full magic-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <div>
            <h2 className="text-sm font-semibold text-fg tracking-tight">{t("Upcoming Events Feed")}</h2>
            <p className="text-xs text-fg-subtle">{t("Campus activities and institutional gatherings")}</p>
          </div>
          <Link href={tenantUrl('/events')} className="text-xs font-medium text-primary hover:underline">
            {t("All Events")}
          </Link>
        </div>
        {upcomingEvents.length === 0 ? (
          <p className="text-xs text-fg-subtle py-4 text-center">{t("No upcoming campus events listed.")}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {upcomingEvents.map((ev: any) => (
              <div key={ev.id} className="p-3 rounded-lg border border-border bg-surface-muted/40 space-y-1">
                <div className="text-xs font-semibold text-fg truncate">{ev.title}</div>
                <div className="text-[11px] font-mono text-fg-subtle tabular-nums">
                  {ev.event_date ? new Date(ev.event_date).toLocaleDateString('en-GB') : 'TBA'}
                  {ev.location ? ` • ${ev.location}` : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="w-full magic-card p-4 sm:p-5 space-y-3">
        <div className="pb-1 border-b border-border">
          <h2 className="text-sm font-semibold text-fg tracking-tight">
            {t("Workstation Quick Navigation")}</h2>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Direct access to core academic operations and records.")}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {quickLinks.map((ql: any, idx: any) => (<Link key={idx} href={tenantUrl(ql.href)} className="p-3 rounded-lg border border-border hover:border-primary-border bg-surface-muted/60 hover:bg-surface-hover transition space-y-1">
              <div className="text-xs font-medium text-fg">
                {ql.label}
              </div>
              <p className="text-[11px] text-fg-subtle">{ql.desc}</p>
            </Link>))}
        </div>
      </div>
    </div>);
};
export default StudentHomePage;

'use client';
import React, { useEffect, useState } from 'react';
import { FiUser, FiBookOpen, FiCalendar, FiDollarSign, FiClock, FiAward, FiActivity } from 'react-icons/fi';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import DashboardCalendar from 'src/component/website/dashboard/DashboardCalendar';
const TeacherHomePage = () => {
  const { t: __t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [profile, setProfile] = useState<any>(null);
    const [stats, setStats] = useState<any>(null);
    const [nextClass, setNextClass] = useState<any>(null);
    const [nextExam, setNextExam] = useState<any>(null);
    const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                const [profileRes, statsRes] = await Promise.all([
                    fetch(getApiEndpoint('teacher/me')).catch(() => null),
                    fetch(getApiEndpoint('teacher/dashboard')).catch(() => null),
                ]);
                if (profileRes && profileRes.ok) {
                    const profileData = await profileRes.json();
                    const t = profileData.payload?.teacher || profileData.paylod?.teacher || profileData.teacher;
                    setProfile(t);
                    const s = profileData.payload?.stats || profileData.paylod?.stats || profileData.stats;
                    if (s)
                        setStats(s);
                }
                if (statsRes && statsRes.ok) {
                    const statsData = await statsRes.json();
                    const s = statsData.payload?.stats || statsData.paylod?.stats || statsData.stats;
                    if (s)
                        setStats(s);
                    setNextClass(statsData.nextClass || statsData.payload?.nextClass || null);
                    setNextExam(statsData.nextExam || statsData.payload?.nextExam || null);
                    setCalendarEvents(statsData.calendarEvents || statsData.payload?.calendarEvents || []);
                }
            }
            catch (error: any) {
                console.error('Error fetching dashboard data:', error);
            }
            finally {
                setLoading(false);
            }
        };
        fetchDashboardData();
    }, []);
    if (loading) {
        return (<div className="w-full py-20 flex justify-center items-center">
        <div className="loader loader-md"/>
      </div>);
    }
    const welcomeMessage = () => {
        const hrs = new Date().getHours();
        if (hrs < 12)
            return 'Good Morning';
        if (hrs < 18)
            return 'Good Afternoon';
        return 'Good Evening';
    };
    const statCards = [
        { title: 'Assigned Subjects', value: stats?.subjectsCount || 0, icon: FiBookOpen, link: '/teacher/subjects' },
        { title: 'Students Taught', value: stats?.studentsCount || 0, icon: FiUser, link: '/teacher/subjects' },
        { title: 'Pending Leaves', value: stats?.pendingLeavesCount || 0, icon: FiCalendar, link: '/teacher/leaves' },
        { title: 'Salary Received', value: `৳${(stats?.salaryReceived || 0).toLocaleString()}`, icon: FiDollarSign, link: '/teacher/salary' },
    ];
    const shortcuts = [
        { label: 'Class Schedule', sub: 'Daily timetable', icon: FiClock, href: '/teacher/schedule' },
        { label: 'Attendance', sub: 'Student roll logs', icon: FiCalendar, href: '/teacher/attendance' },
        { label: 'Evaluate Marks', sub: 'Record exam marks', icon: FiAward, href: '/teacher/marks' },
    ];
    return (<div className="w-full space-y-5">
      <div className="magic-card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">
            {welcomeMessage()}, {profile?.name || 'Teacher'}!
          </h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {profile?.designation || 'Teacher'} · {profile?.email}
          </p>
        </div>
        <span className="text-xs text-fg-subtle tabular-nums">{profile?.number}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {statCards.map((card: any, idx: any) => {
            const Icon = card.icon;
            return (<Link key={idx} href={card.link} className="magic-card p-4 flex flex-col gap-2">
              <Icon className="text-primary text-sm"/>
              <span className="text-xl font-semibold tracking-tight text-fg tabular-nums">{card.value}</span>
              <span className="text-xs text-fg-muted font-medium">{card.title}</span>
            </Link>);
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="magic-card p-4 space-y-2">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">{__t("Next Scheduled Class")}</span>
            <Link href="/teacher/schedule" className="text-xs font-medium text-primary hover:underline">
              {__t("View Timetable")}
            </Link>
          </div>
          {nextClass ? (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-fg">{nextClass.subject_name}</p>
              <p className="text-xs text-fg-muted">
                {[nextClass.class_name, nextClass.section_name, nextClass.room_number].filter(Boolean).join(' • ')}
              </p>
              <p className="text-xs font-mono text-primary tabular-nums">
                {nextClass.day_name} • {nextClass.start_time} - {nextClass.end_time}
              </p>
            </div>
          ) : (
            <p className="text-xs text-fg-subtle py-2">{__t("No upcoming routine slot assigned today.")}</p>
          )}
        </div>

        <div className="magic-card p-4 space-y-2">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">{__t("Upcoming Examination")}</span>
            <Link href="/teacher/marks" className="text-xs font-medium text-primary hover:underline">
              {__t("Marks Desk")}
            </Link>
          </div>
          {nextExam ? (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-fg">{nextExam.name}</p>
              <p className="text-xs text-fg-muted">
                {nextExam.term || 'Assessment'}{nextExam.class_name ? ` • ${nextExam.class_name}` : ''}
              </p>
              <p className="text-xs font-mono text-secondary tabular-nums">
                {nextExam.start_date ? new Date(nextExam.start_date).toLocaleDateString('en-GB') : 'TBA'}
              </p>
            </div>
          ) : (
            <p className="text-xs text-fg-subtle py-2">{__t("No upcoming examination scheduled.")}</p>
          )}
        </div>
      </div>

      <DashboardCalendar
        title={__t("Teacher Schedule & Live Class Calendar")}
        subtitle={__t("Weekly routines, examination dates, and upcoming Zoom sessions")}
        events={calendarEvents}
      />

      <div className="magic-card p-4">
        <h2 className="text-xs font-semibold text-fg-subtle uppercase tracking-wider mb-3 flex items-center gap-1.5">
          <FiActivity className="text-primary"/> {__t("Quick Access")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {shortcuts.map((s: any, idx: any) => {
            const Icon = s.icon;
            return (<Link key={idx} href={s.href} className="flex items-center gap-3 p-3 border border-border rounded-lg hover:border-primary-border hover:bg-surface-hover transition-colors">
                <div className="p-2 bg-primary-soft rounded-lg text-primary">
                  <Icon className="text-sm"/>
                </div>
                <div>
                  <p className="text-xs font-semibold text-fg">{s.label}</p>
                  <p className="text-[10px] text-fg-subtle">{s.sub}</p>
                </div>
              </Link>);
        })}
        </div>
      </div>
    </div>);
};
export default TeacherHomePage;

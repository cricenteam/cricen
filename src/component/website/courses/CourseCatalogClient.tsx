'use client';

import React, { useEffect, useState, useContext, useMemo } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

interface CourseCatalogClientProps {
  scope: 'public' | 'student';
}

export default function CourseCatalogClient({ scope }: CourseCatalogClientProps) {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl, website } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<any[]>([]);
  const [myEnrollments, setMyEnrollments] = useState<any[]>([]);
  const [viewer, setViewer] = useState<any>({});
  const [search, setSearch] = useState('');
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await fetch(getApiEndpoint(`courses?scope=${scope}`));
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load courses');
        setCourses(data.courses || []);
        setMyEnrollments(data.myEnrollments || []);
        setViewer(data.viewer || {});
      } catch (err: any) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [getApiEndpoint, scope]);

  const enrollmentByCourse = useMemo(() => {
    const map: Record<number, any> = {};
    for (const e of myEnrollments) {
      map[Number(e.course_id)] = e;
    }
    return map;
  }, [myEnrollments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (priceFilter === 'free' && !c.is_free && Number(c.price || 0) > 0) return false;
      if (priceFilter === 'paid' && (c.is_free || Number(c.price || 0) <= 0)) return false;
      if (levelFilter !== 'all' && String(c.level || '').toLowerCase() !== levelFilter) return false;
      if (!q) return true;
      return (
        String(c.title || '').toLowerCase().includes(q) ||
        String(c.subject_name || '').toLowerCase().includes(q) ||
        String(c.primary_teacher_name || '').toLowerCase().includes(q) ||
        String(c.description || '').toLowerCase().includes(q)
      );
    });
  }, [courses, search, priceFilter, levelFilter]);

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            {website?.name || 'Academic Academy'} {"• "}{t("Courses")}</span>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {scope === 'student' ? 'Course Catalog & Student Programs' : 'Online & Campus Courses'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {scope === 'student'
              ? 'Access institutional student-only courses as well as open public courses with instant student portal enrollment.'
              : 'Browse open courses led by our faculty. Complete enrollment to receive your Learner Portal access credentials via email.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {scope === 'public' && (
            <Link
              href={tenantUrl('/auth/learner/login')}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {t("Learner Portal Login")}{" →"}</Link>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("Search courses by title, subject, or instructor...")}
          className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white"
        />
        <select
          value={priceFilter}
          onChange={(e) => setPriceFilter(e.target.value as any)}
          className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white"
        >
          <option value="all">{t("All Pricing")}</option>
          <option value="free">{t("Free Courses")}</option>
          <option value="paid">{t("Paid Courses")}</option>
        </select>
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white"
        >
          <option value="all">{t("All Levels")}</option>
          <option value="beginner">{t("Beginner")}</option>
          <option value="intermediate">{t("Intermediate")}</option>
          <option value="advanced">{t("Advanced")}</option>
        </select>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <div className="loader loader-md" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t("No matching courses found.")}</p>
          <p className="text-xs text-slate-500">{t("Check back soon as faculty publish new programs.")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((course) => {
            const enr = enrollmentByCourse[Number(course.id)];
            const unlocked = enr && ['active', 'completed'].includes(enr.status);
            const priceDisplay =
              course.is_free || Number(course.price || 0) <= 0
                ? 'Free'
                : `${course.currency_symbol || course.currency_code || ''} ${Number(course.price).toFixed(2)}`;

            const targetHref =
              unlocked && scope === 'student'
                ? tenantUrl(`/student/courses/${course.id}`)
                : unlocked && viewer.isLearner
                ? tenantUrl(`/learner/courses/${course.id}`)
                : tenantUrl(`/courses/${course.slug}`);

            return (
              <div
                key={course.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-sm transition-shadow"
              >
                <div>
                  {course.thumbnail_url ? (
                    <img src={course.thumbnail_url} alt={course.title} className="w-full h-44 object-cover" />
                  ) : (
                    <div className="w-full h-40 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 flex flex-col items-center justify-center p-4 text-center">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                        {course.subject_name || 'Course'}
                      </span>
                      <span className="text-sm font-bold text-white line-clamp-2">{course.title}</span>
                    </div>
                  )}

                  <div className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-semibold uppercase">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {course.audience === 'students' ? 'Students Only' : course.audience === 'both' ? 'Public & Students' : 'Public'}
                      </span>
                      <span className="text-primary font-bold text-xs">{priceDisplay}</span>
                    </div>

                    <h2 className="text-base font-bold text-slate-900 dark:text-white line-clamp-2">{course.title}</h2>
                    {course.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {course.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                      {course.primary_teacher_name && <span>{t("Instructor")}{":"}{' '}{course.primary_teacher_name}</span>}
                      <span>• {course.lessons_count || 0} {t("Lessons")}</span>
                      <span>
                        •{' '}
                        {course.seat_limit
                          ? `${course.seats_remaining ?? Math.max(0, Number(course.seat_limit) - Number(course.enrolled_count || 0))} / ${course.seat_limit} Seats Left`
                          : `${course.enrolled_count || 0} Enrolled`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 pt-0">
                  <Link
                    href={targetHref}
                    className={`block w-full py-2.5 rounded-lg text-center text-xs font-semibold transition-colors ${
                      unlocked
                        ? 'bg-secondary hover:bg-secondary-dark text-white'
                        : 'bg-primary hover:bg-primary-dark text-white'
                    }`}
                  >
                    {unlocked ? 'Continue Learning →' : 'View Syllabus & Enroll'}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

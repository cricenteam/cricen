'use client';

import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

const emptyCourseForm = {
  id: null as number | null,
  title: '',
  slug: '',
  description: '',
  syllabus: '',
  subject_id: '',
  academic_subject_id: '',
  class_id: '',
  currency_id: '',
  price: '0',
  is_free: false,
  seat_limit: '',
  payment_gateway_account_id: '',
  audience: 'both',
  level: 'all_levels',
  duration_label: '',
  thumbnail_url: '',
  is_published: true,
  instructor_ids: [] as number[],
  primary_teacher_id: '',
};

const emptyDiscountForm = {
  course_id: '',
  code: '',
  title: '',
  discount_type: 'percentage',
  discount_value: '10',
  max_discount_amount: '',
  audience: 'all',
  valid_from: '',
  valid_until: '',
  max_uses: '',
};

export default function StaffCoursesPage() {
  const { t: __t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [activeTab, setActiveTab] = useState<'courses' | 'discounts' | 'enrollments' | 'transactions'>('courses');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [options, setOptions] = useState<any>({
    currencies: [],
    subjects: [],
    academic_subjects: [],
    classes: [],
    teachers: [],
    gateway_accounts: [],
  });
  const [courses, setCourses] = useState<any[]>([]);
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);

  const [showCourseEditor, setShowCourseEditor] = useState(false);
  const [confirmDeleteCourseId, setConfirmDeleteCourseId] = useState<number | null>(null);
  const [confirmDeleteDiscountId, setConfirmDeleteDiscountId] = useState<number | null>(null);
  const [confirmCollectId, setConfirmCollectId] = useState<number | null>(null);
  const [courseForm, setCourseForm] = useState(emptyCourseForm);
  const [discountForm, setDiscountForm] = useState(emptyDiscountForm);

  const loadAll = async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint('staff/panel/courses'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load courses');
      setOptions(
        data.options || {
          currencies: [],
          subjects: [],
          academic_subjects: [],
          classes: [],
          teachers: [],
          gateway_accounts: [],
        }
      );
      setCourses(data.courses || []);
      setDiscounts(data.discounts || []);
      setEnrollments(data.enrollments || []);
      setTransactions(data.transactions || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [getApiEndpoint]);

  const openCreateEditor = () => {
    const baseCur = options.currencies?.find((c: any) => c.is_base_currency) || options.currencies?.[0];
    const defaultGw = options.gateway_accounts?.find((g: any) => g.is_default) || options.gateway_accounts?.[0];
    setCourseForm({
      ...emptyCourseForm,
      currency_id: baseCur ? String(baseCur.id) : '',
      payment_gateway_account_id: defaultGw ? String(defaultGw.id) : '',
    });
    setActiveTab('courses');
    setShowCourseEditor(true);
  };

  const openEditEditor = (c: any) => {
    const instSet = new Set<number>(
      Array.isArray(c.instructors) ? c.instructors.map((i: any) => Number(i.teacher_id)).filter(Boolean) : []
    );
    if (c.instructor_id) instSet.add(Number(c.instructor_id));
    setCourseForm({
      id: c.id,
      title: c.title || '',
      slug: c.slug || '',
      description: c.description || '',
      syllabus: c.syllabus || '',
      subject_id: c.subject_id ? String(c.subject_id) : '',
      academic_subject_id: c.academic_subject_id ? String(c.academic_subject_id) : '',
      class_id: c.class_id ? String(c.class_id) : '',
      currency_id: c.currency_id ? String(c.currency_id) : '',
      price: String(c.price ?? '0'),
      is_free: Boolean(c.is_free),
      seat_limit: c.seat_limit !== null && c.seat_limit !== undefined ? String(c.seat_limit) : '',
      payment_gateway_account_id: c.payment_gateway_account_id ? String(c.payment_gateway_account_id) : '',
      audience: c.audience || 'both',
      level: c.level || 'all_levels',
      duration_label: c.duration_label || '',
      thumbnail_url: c.thumbnail_url || '',
      is_published: Boolean(c.is_published),
      instructor_ids: Array.from(instSet),
      primary_teacher_id: c.instructor_id ? String(c.instructor_id) : String(Array.from(instSet)[0] || ''),
    });
    setActiveTab('courses');
    setShowCourseEditor(true);
  };

  const toggleTeacherSelection = (tid: number) => {
    setCourseForm((prev) => {
      const exists = prev.instructor_ids.includes(tid);
      const nextIds = exists ? prev.instructor_ids.filter((x) => x !== tid) : [...prev.instructor_ids, tid];
      const nextPrimary =
        !exists && !prev.primary_teacher_id
          ? String(tid)
          : exists && prev.primary_teacher_id === String(tid)
          ? String(nextIds[0] || '')
          : prev.primary_teacher_id;
      return { ...prev, instructor_ids: nextIds, primary_teacher_id: nextPrimary };
    });
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = Boolean(courseForm.id);
      const res = await fetch(getApiEndpoint('staff/panel/courses'), {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: isEdit ? 'update_course' : 'create_course',
          ...courseForm,
          subject_id: courseForm.subject_id || null,
          academic_subject_id: courseForm.academic_subject_id || null,
          class_id: courseForm.class_id || null,
          currency_id: courseForm.currency_id || null,
          seat_limit: courseForm.seat_limit.trim() ? Number(courseForm.seat_limit) : null,
          payment_gateway_account_id: courseForm.payment_gateway_account_id || null,
          primary_teacher_id: courseForm.primary_teacher_id || null,
          price: courseForm.is_free ? 0 : Math.max(0, Number(courseForm.price || 0)),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save course');
      toast.success(isEdit ? 'Course updated.' : 'Course created.');
      setShowCourseEditor(false);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCourse = async (id: number) => {
    setBusyId(`del-crs-${id}`);
    try {
      const res = await fetch(getApiEndpoint(`staff/panel/courses?type=course&id=${id}`), { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      toast.success('Course deleted.');
      setConfirmDeleteCourseId(null);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('staff/panel/courses'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_discount',
          ...discountForm,
          course_id: discountForm.course_id || null,
          max_discount_amount: discountForm.max_discount_amount || null,
          valid_from: discountForm.valid_from || null,
          valid_until: discountForm.valid_until || null,
          max_uses: discountForm.max_uses || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create discount');
      toast.success('Discount code created.');
      setDiscountForm(emptyDiscountForm);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDiscount = async (id: number, currentActive: boolean) => {
    setBusyId(`tgl-disc-${id}`);
    try {
      const res = await fetch(getApiEndpoint('staff/panel/courses'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_discount', id, is_active: !currentActive }),
      });
      if (!res.ok) throw new Error('Failed to update discount');
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteDiscount = async (id: number) => {
    setBusyId(`del-disc-${id}`);
    try {
      const res = await fetch(getApiEndpoint(`staff/panel/courses?type=discount&id=${id}`), { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      toast.success('Discount removed.');
      setConfirmDeleteDiscountId(null);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleCollectPayment = async (coursePaymentId: number) => {
    setBusyId(`collect-${coursePaymentId}`);
    try {
      const res = await fetch(getApiEndpoint('staff/panel/courses'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'collect_payment',
          course_payment_id: coursePaymentId,
          payment_method: 'cash_desk',
          notes: 'Collected by campus staff desk',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to collect payment');
      toast.success('Payment settled and enrollment activated!');
      setConfirmCollectId(null);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleEnrollmentStatus = async (enrollmentId: number, status: string) => {
    setBusyId(`enr-stat-${enrollmentId}`);
    try {
      const res = await fetch(getApiEndpoint('staff/panel/courses'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_enrollment_status', enrollment_id: enrollmentId, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Status update failed');
      toast.success('Enrollment status updated.');
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const inputCls =
    'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary';
  const labelCls = 'font-semibold block mb-1 text-slate-700 dark:text-slate-300';

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{__t("Courses & LMS Administration")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {__t("Configure courses by subject, allocate seat limits, assign teachers, set fees & payment gateways, and manage enrollments.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={tenantUrl('/staff-panel/course-contents')}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-primary/40"
          >
            {__t("Contents & Playlists")}</Link>
          <Link
            href={tenantUrl('/staff-panel/course-payments')}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-primary/40"
          >
            {__t("Payments")}</Link>
          <Link
            href={tenantUrl('/staff-panel/course-transactions')}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-primary/40"
          >
            {__t("Transactions")}</Link>
          <Link
            href={tenantUrl('/staff-panel/course-chat')}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-primary/40"
          >
            {__t("Discussions")}</Link>
          <Link
            href={tenantUrl('/staff-panel/configure-payments')}
            className="px-3 py-2 rounded-lg border border-primary/30 bg-primary/5 text-xs font-semibold text-primary hover:bg-primary/10"
          >
            {__t("Gateway Setup")}</Link>
          <button
            type="button"
            onClick={() => (showCourseEditor ? setShowCourseEditor(false) : openCreateEditor())}
            className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer"
          >
            {showCourseEditor ? 'Hide Editor' : '+ Create Course'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'courses', label: `Courses (${courses.length})` },
          { key: 'discounts', label: `Discounts (${discounts.length})` },
          { key: 'enrollments', label: `Enrollments & Invoices (${enrollments.length})` },
          { key: 'transactions', label: `Transactions (${transactions.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key as any)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              activeTab === t.key
                ? 'bg-primary text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 flex justify-center items-center">
          <div className="loader loader-md" />
        </div>
      ) : activeTab === 'courses' ? (
        <div className="space-y-5">
          {showCourseEditor && (
            <div className="bg-white dark:bg-slate-900 border border-primary/30 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {courseForm.id ? 'Edit Course Configuration' : 'Create New Course'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCourseEditor(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  {__t("Close ✕")}</button>
              </div>

              <form onSubmit={handleSaveCourse} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>{__t("Course Title")}{" *"}</label>
                    <input
                      type="text"
                      value={courseForm.title}
                      onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                      placeholder="e.g. Complete HSC Physics Mastery"
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelCls}>URL Slug (optional)</label>
                    <input
                      type="text"
                      value={courseForm.slug}
                      onChange={(e) => setCourseForm({ ...courseForm, slug: e.target.value })}
                      placeholder={__t("auto-generated-from-title")}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className={labelCls}>{__t("Audience Visibility")}</label>
                    <select
                      value={courseForm.audience}
                      onChange={(e) => setCourseForm({ ...courseForm, audience: e.target.value })}
                      className={inputCls}
                    >
                      <option value="both">{__t("Both Public & Students")}</option>
                      <option value="public">{__t("Public Only")}</option>
                      <option value="students">{__t("Institutional Students Only")}</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Academic Subject Mapping (Optional)</label>
                    <select
                      value={courseForm.academic_subject_id}
                      onChange={(e) => {
                        const val = e.target.value;
                        const found = options.academic_subjects?.find((a: any) => String(a.id) === val);
                        setCourseForm({
                          ...courseForm,
                          academic_subject_id: val,
                          subject_id: found ? String(found.subject_id) : courseForm.subject_id,
                          class_id: found?.class_id ? String(found.class_id) : courseForm.class_id,
                        });
                      }}
                      className={inputCls}
                    >
                      <option value="">{__t("Standalone / Custom")}</option>
                      {options.academic_subjects?.map((a: any) => (
                        <option key={a.id} value={a.id}>
                          {a.subject_name} {a.class_name ? `(${a.class_name})` : ''} {a.department_name ? `• ${a.department_name}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{__t("Subject")}</label>
                    <select
                      value={courseForm.subject_id}
                      onChange={(e) => setCourseForm({ ...courseForm, subject_id: e.target.value })}
                      className={inputCls}
                    >
                      <option value="">{__t("None / General")}</option>
                      {options.subjects?.map((s: any) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Class / Cohort (Optional)</label>
                    <select
                      value={courseForm.class_id}
                      onChange={(e) => setCourseForm({ ...courseForm, class_id: e.target.value })}
                      className={inputCls}
                    >
                      <option value="">{__t("All Classes / Open")}</option>
                      {options.classes?.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                  <div>
                    <label className={labelCls}>{__t("Currency")}</label>
                    <select
                      value={courseForm.currency_id}
                      onChange={(e) => setCourseForm({ ...courseForm, currency_id: e.target.value })}
                      className={inputCls}
                    >
                      {(!options.currencies || options.currencies.length === 0) && (
                        <option value="">Default Currency (BDT)</option>
                      )}
                      {options.currencies?.map((cur: any) => (
                        <option key={cur.id} value={cur.id}>
                          {cur.code} ({cur.symbol})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{__t("Course Fee / Price")}</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={courseForm.is_free}
                      placeholder="0.00"
                      value={courseForm.is_free ? '0' : courseForm.price}
                      onChange={(e) => setCourseForm({ ...courseForm, price: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Seat Capacity (Blank = Unlimited)</label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      placeholder="e.g. 50"
                      value={courseForm.seat_limit}
                      onChange={(e) => setCourseForm({ ...courseForm, seat_limit: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{__t("Allocated Payment Gateway")}</label>
                    {options.is_payment_gateway_allowed === false ? (
                      <div className="px-2.5 py-1.5 rounded border border-secondary/30 bg-secondary/10 text-[11px] text-secondary font-medium">
                        {__t("Gateways locked on current package. Counter only.")}
                      </div>
                    ) : (
                      <select
                        value={courseForm.payment_gateway_account_id}
                        onChange={(e) => setCourseForm({ ...courseForm, payment_gateway_account_id: e.target.value })}
                        className={inputCls}
                      >
                        <option value="">Default Purpose Routing (course_fees)</option>
                        {options.gateway_accounts?.map((ga: any) => (
                          <option key={ga.id} value={ga.id}>
                            {ga.account_name} ({ga.gateway_code.toUpperCase()} • {ga.currency})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <label className="flex items-center gap-2 py-2 cursor-pointer text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={courseForm.is_free}
                      onChange={(e) => setCourseForm({ ...courseForm, is_free: e.target.checked })}
                      className="accent-primary"
                    />
                    <span className="font-semibold">{__t("Free Course")}</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>{__t("Duration Label")}</label>
                    <input
                      type="text"
                      placeholder={__t("e.g. 8 Weeks")}
                      value={courseForm.duration_label}
                      onChange={(e) => setCourseForm({ ...courseForm, duration_label: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>{__t("Course Level")}</label>
                    <select
                      value={courseForm.level}
                      onChange={(e) => setCourseForm({ ...courseForm, level: e.target.value })}
                      className={inputCls}
                    >
                      <option value="all_levels">{__t("All Levels")}</option>
                      <option value="beginner">{__t("Beginner")}</option>
                      <option value="intermediate">{__t("Intermediate")}</option>
                      <option value="advanced">{__t("Advanced")}</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Thumbnail Image URL (optional)</label>
                    <input
                      type="url"
                      value={courseForm.thumbnail_url}
                      onChange={(e) => setCourseForm({ ...courseForm, thumbnail_url: e.target.value })}
                      placeholder={__t("https://...")}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>{__t("Description")}</label>
                  <textarea
                    rows={2}
                    placeholder={__t("Concise course summary and learning outcomes...")}
                    value={courseForm.description}
                    onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className={labelCls}>{__t("Syllabus Overview")}</label>
                  <textarea
                    rows={3}
                    value={courseForm.syllabus}
                    onChange={(e) => setCourseForm({ ...courseForm, syllabus: e.target.value })}
                    placeholder={__t("Module 1: ...&#10;Module 2: ...")}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className={labelCls}>Assign Course Instructors (Teachers)</label>
                  {(!options.teachers || options.teachers.length === 0) ? (
                    <div className="p-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-500">
                      {__t("No teachers available in the directory yet.")}</div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                      {options.teachers.map((t: any) => {
                        const checked = courseForm.instructor_ids.includes(Number(t.id));
                        return (
                          <div key={t.id} className="flex items-center justify-between gap-2 p-1.5 rounded bg-white dark:bg-slate-900">
                            <label className="flex items-center gap-2 cursor-pointer truncate text-slate-800 dark:text-slate-200">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleTeacherSelection(Number(t.id))}
                                className="accent-primary"
                              />
                              <span className="truncate font-medium">{t.name}</span>
                            </label>
                            {checked && (
                              <button
                                type="button"
                                onClick={() => setCourseForm({ ...courseForm, primary_teacher_id: String(t.id) })}
                                className={`text-[10px] px-1.5 py-0.5 rounded cursor-pointer ${
                                  courseForm.primary_teacher_id === String(t.id)
                                    ? 'bg-primary text-white font-bold'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                                }`}
                              >
                                {courseForm.primary_teacher_id === String(t.id) ? 'Lead' : 'Set Lead'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <label className="flex items-center gap-2 cursor-pointer text-slate-800 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={courseForm.is_published}
                    onChange={(e) => setCourseForm({ ...courseForm, is_published: e.target.checked })}
                    className="accent-primary"
                  />
                  <span className="font-semibold">{__t("Publish Course Immediately")}</span>
                </label>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowCourseEditor(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    {__t("Cancel")}</button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white font-semibold cursor-pointer disabled:opacity-50 min-w-[130px] flex items-center justify-center"
                  >
                    {saving ? <div className="loader loader-sm loader-white" /> : courseForm.id ? 'Update Course' : 'Create Course'}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {courses.map((c) => (
              <div
                key={c.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase">
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {c.audience}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded ${
                        c.is_published
                          ? 'bg-primary/10 text-primary border border-primary/20'
                          : 'bg-secondary/10 text-secondary border border-secondary/20'
                      }`}
                    >
                      {c.is_published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">{c.title}</h2>
                  <p className="text-xs font-semibold text-primary">
                    {c.is_free || Number(c.price || 0) <= 0
                      ? 'Free'
                      : `${c.currency_symbol || c.currency_code} ${Number(c.price).toFixed(2)}`}
                  </p>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                    {c.subject_name && <p>{__t("Subject")}{":"}{' '}{c.subject_name}</p>}
                    <p>
                      {__t("Instructors")}{":"}{' '}
                      {Array.isArray(c.instructors) && c.instructors.length > 0
                        ? c.instructors.map((i: any) => i.name).join(', ')
                        : c.primary_teacher_name || 'Unassigned'}
                    </p>
                    <p>
                      {c.contents_count || 0} {__t("Lessons")}{" •"}{' '}
                      {c.seat_limit ? `${c.active_enrollments || 0} / ${c.seat_limit} Seats` : `${c.active_enrollments || 0} Learners (Unlimited)`}
                    </p>
                    {!c.is_free && Number(c.price || 0) > 0 && (
                      <p>
                        {__t("Gateway")}{":"}{' '}
                        {c.gateway_account_name
                          ? `${c.gateway_account_name} (${c.gateway_code?.toUpperCase()})`
                          : 'Default (course_fees)'}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => openEditEditor(c)}
                    className="flex-1 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {__t("Edit & Assign")}</button>
                  {c.is_published && (
                    <Link
                      href={tenantUrl(`/courses/${c.slug}`)}
                      target="_blank"
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-primary hover:border-primary/40"
                    >
                      {__t("Preview ↗")}</Link>
                  )}
                  {confirmDeleteCourseId === c.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busyId === `del-crs-${c.id}`}
                        onClick={() => handleDeleteCourse(c.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50 min-w-[68px] flex items-center justify-center"
                      >
                        {busyId === `del-crs-${c.id}` ? <div className="loader loader-sm loader-white" /> : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCourseId(null)}
                        className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteCourseId(c.id)}
                      className="px-3 py-1.5 rounded-lg border border-secondary/30 text-xs font-semibold text-secondary hover:bg-secondary/10 cursor-pointer"
                    >
                      {__t("Delete")}</button>
                  )}
                </div>
              </div>
            ))}
            {courses.length === 0 && (
              <div className="col-span-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">
                {__t("No courses created yet. Click &ldquo;+ Create Course&rdquo; to publish your first course.")}</div>
            )}
          </div>
        </div>
      ) : activeTab === 'discounts' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreateDiscount}
            className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 h-fit text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{__t("Create Discount Code")}</h2>
            <input
              type="text"
              placeholder={__t("PROMO CODE (e.g. WELCOME25)")}
              value={discountForm.code}
              onChange={(e) => setDiscountForm({ ...discountForm, code: e.target.value.toUpperCase() })}
              className={`${inputCls} font-mono`}
              required
            />
            <input
              type="text"
              placeholder={__t("Campaign Title")}
              value={discountForm.title}
              onChange={(e) => setDiscountForm({ ...discountForm, title: e.target.value })}
              className={inputCls}
            />
            <select
              value={discountForm.course_id}
              onChange={(e) => setDiscountForm({ ...discountForm, course_id: e.target.value })}
              className={inputCls}
            >
              <option value="">All Courses (Global)</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={discountForm.discount_type}
                onChange={(e) => setDiscountForm({ ...discountForm, discount_type: e.target.value })}
                className={inputCls}
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">{__t("Fixed Amount")}</option>
              </select>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder={__t("Value *")}
                value={discountForm.discount_value}
                onChange={(e) => setDiscountForm({ ...discountForm, discount_value: e.target.value })}
                className={inputCls}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder={__t("Max Discount Cap")}
                value={discountForm.max_discount_amount}
                onChange={(e) => setDiscountForm({ ...discountForm, max_discount_amount: e.target.value })}
                className={inputCls}
              />
              <input
                type="number"
                min="1"
                placeholder={__t("Max Uses (optional)")}
                value={discountForm.max_uses}
                onChange={(e) => setDiscountForm({ ...discountForm, max_uses: e.target.value })}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">{__t("Valid From")}</label>
                <input
                  type="date"
                  value={discountForm.valid_from}
                  onChange={(e) => setDiscountForm({ ...discountForm, valid_from: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">{__t("Valid Until")}</label>
                <input
                  type="date"
                  value={discountForm.valid_until}
                  onChange={(e) => setDiscountForm({ ...discountForm, valid_until: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
            <select
              value={discountForm.audience}
              onChange={(e) => setDiscountForm({ ...discountForm, audience: e.target.value })}
              className={inputCls}
            >
              <option value="all">{__t("All Enrollees")}</option>
              <option value="students">{__t("Students Only")}</option>
              <option value="public">{__t("Public Only")}</option>
            </select>
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50 flex items-center justify-center"
            >
              {saving ? <div className="loader loader-sm loader-white" /> : 'Create Discount'}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3">{__t("Code")}</th>
                  <th className="py-2 pr-3">{__t("Course")}</th>
                  <th className="py-2 pr-3">{__t("Discount")}</th>
                  <th className="py-2 pr-3">{__t("Audience")}</th>
                  <th className="py-2 pr-3">{__t("Usage")}</th>
                  <th className="py-2 pr-3">{__t("Status")}</th>
                  <th className="py-2">{__t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {discounts.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-slate-900 dark:text-white">{d.code}</td>
                    <td className="py-2.5 pr-3">{d.course_title || 'All Courses'}</td>
                    <td className="py-2.5 pr-3">
                      {d.discount_type === 'percentage' ? `${d.discount_value}%` : d.discount_value}
                    </td>
                    <td className="py-2.5 pr-3 capitalize">{d.audience}</td>
                    <td className="py-2.5 pr-3">
                      {d.used_count} / {d.max_uses || '∞'}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          d.is_active ? 'bg-primary/10 text-primary' : 'bg-secondary/10 text-secondary'
                        }`}
                      >
                        {d.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === `tgl-disc-${d.id}`}
                        onClick={() => handleToggleDiscount(d.id, d.is_active)}
                        className="text-primary hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {d.is_active ? 'Disable' : 'Enable'}
                      </button>
                      {confirmDeleteDiscountId === d.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === `del-disc-${d.id}`}
                            onClick={() => handleDeleteDiscount(d.id)}
                            className="px-2 py-0.5 rounded bg-secondary text-white text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {__t("Confirm")}</button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDiscountId(null)}
                            className="text-[10px] text-slate-500 cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDiscountId(d.id)}
                          className="text-secondary hover:underline cursor-pointer"
                        >
                          {__t("Delete")}</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'enrollments' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">{__t("Enrollment ID")}</th>
                <th className="py-2 pr-3">{__t("Learner / Student")}</th>
                <th className="py-2 pr-3">{__t("Course")}</th>
                <th className="py-2 pr-3">{__t("Invoice / Fee")}</th>
                <th className="py-2 pr-3">{__t("Payment")}</th>
                <th className="py-2 pr-3">{__t("Status")}</th>
                <th className="py-2">{__t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {enrollments.map((e) => (
                <tr key={e.id}>
                  <td className="py-2.5 pr-3">
                    <p className="font-mono font-bold text-slate-900 dark:text-white">{e.enrollment_code}</p>
                    <p className="text-[10px] text-slate-400 font-mono">{e.enrollment_uid}</p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold text-slate-900 dark:text-white">{e.learner_name}</p>
                    <p className="text-[11px] text-slate-500">
                      {e.learner_email} {e.student_code ? `• Student (${e.student_code})` : '• External Learner'}
                    </p>
                  </td>
                  <td className="py-2.5 pr-3 font-medium">{e.course_title}</td>
                  <td className="py-2.5 pr-3">
                    <p className="font-mono text-[11px]">{e.invoice_no || '—'}</p>
                    <p>
                      {e.currency_code} {Number(e.net_amount ?? e.course_price ?? 0).toFixed(2)}
                    </p>
                  </td>
                  <td className="py-2.5 pr-3 capitalize">{e.invoice_status || e.payment_status}</td>
                  <td className="py-2.5 pr-3 capitalize">{e.status}</td>
                  <td className="py-2.5 flex flex-wrap gap-2">
                    {e.course_payment_id && e.invoice_status !== 'paid' && (
                      confirmCollectId === e.course_payment_id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === `collect-${e.course_payment_id}`}
                            onClick={() => handleCollectPayment(e.course_payment_id)}
                            className="px-2 py-1 rounded bg-primary text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {__t("Confirm Cash")}</button>
                          <button
                            type="button"
                            onClick={() => setConfirmCollectId(null)}
                            className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCollectId(e.course_payment_id)}
                          className="px-2 py-1 rounded bg-primary text-white text-[11px] font-semibold cursor-pointer"
                        >
                          {__t("Collect Fee")}</button>
                      )
                    )}
                    {e.status !== 'suspended' ? (
                      <button
                        type="button"
                        disabled={busyId === `enr-stat-${e.id}`}
                        onClick={() => handleEnrollmentStatus(e.id, 'suspended')}
                        className="text-secondary hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {__t("Suspend")}</button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === `enr-stat-${e.id}`}
                        onClick={() => handleEnrollmentStatus(e.id, 'active')}
                        className="text-primary hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {__t("Activate")}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">{__t("Txn ID")}</th>
                <th className="py-2 pr-3">{__t("Invoice")}</th>
                <th className="py-2 pr-3">{__t("Course")}</th>
                <th className="py-2 pr-3">{__t("Learner")}</th>
                <th className="py-2 pr-3">{__t("Gateway")}</th>
                <th className="py-2 pr-3">{__t("Amount")}</th>
                <th className="py-2">{__t("Paid At")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 pr-3 font-mono">{t.transaction_id}</td>
                  <td className="py-2.5 pr-3 font-mono">{t.invoice_no}</td>
                  <td className="py-2.5 pr-3">{t.course_title}</td>
                  <td className="py-2.5 pr-3">{t.learner_name}</td>
                  <td className="py-2.5 pr-3 uppercase">{t.gateway_code}</td>
                  <td className="py-2.5 pr-3 font-semibold text-primary">
                    {t.currency} {Number(t.amount || 0).toFixed(2)}
                  </td>
                  <td className="py-2.5">{new Date(t.paid_at || t.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

'use client';

import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';

const emptyCourseForm = {
  id: null as number | null,
  title: '',
  slug: '',
  description: '',
  syllabus: '',
  subject_id: '',
  class_id: '',
  currency_id: '',
  price: '0',
  is_free: false,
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
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [activeTab, setActiveTab] = useState<'courses' | 'discounts' | 'enrollments' | 'transactions'>('courses');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [options, setOptions] = useState<any>({ currencies: [], subjects: [], classes: [], teachers: [] });
  const [courses, setCourses] = useState<any[]>([]);
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);

  const [showCourseEditor, setShowCourseEditor] = useState(false);
  const [confirmDeleteCourseId, setConfirmDeleteCourseId] = useState<number | null>(null);
  const [confirmCollectId, setConfirmCollectId] = useState<number | null>(null);
  const [courseForm, setCourseForm] = useState(emptyCourseForm);
  const [discountForm, setDiscountForm] = useState(emptyDiscountForm);

  const loadAll = async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint('staff/panel/courses'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load courses');
      setOptions(data.options || { currencies: [], subjects: [], classes: [], teachers: [] });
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
    setCourseForm({
      ...emptyCourseForm,
      currency_id: baseCur ? String(baseCur.id) : '',
    });
    setActiveTab('courses');
    setShowCourseEditor(true);
  };

  const openEditEditor = (c: any) => {
    const instIds = Array.isArray(c.instructors) ? c.instructors.map((i: any) => Number(i.teacher_id)) : [];
    setCourseForm({
      id: c.id,
      title: c.title || '',
      slug: c.slug || '',
      description: c.description || '',
      syllabus: c.syllabus || '',
      subject_id: c.subject_id ? String(c.subject_id) : '',
      class_id: c.class_id ? String(c.class_id) : '',
      currency_id: c.currency_id ? String(c.currency_id) : '',
      price: String(c.price ?? '0'),
      is_free: Boolean(c.is_free),
      audience: c.audience || 'both',
      level: c.level || 'all_levels',
      duration_label: c.duration_label || '',
      thumbnail_url: c.thumbnail_url || '',
      is_published: Boolean(c.is_published),
      instructor_ids: instIds,
      primary_teacher_id: c.instructor_id ? String(c.instructor_id) : '',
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
          class_id: courseForm.class_id || null,
          currency_id: courseForm.currency_id || null,
          primary_teacher_id: courseForm.primary_teacher_id || null,
          price: courseForm.is_free ? 0 : Number(courseForm.price || 0),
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
    try {
      const res = await fetch(getApiEndpoint(`staff/panel/courses?type=course&id=${id}`), { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      toast.success('Course deleted.');
      setConfirmDeleteCourseId(null);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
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
    }
  };

  const handleDeleteDiscount = async (id: number) => {
    try {
      const res = await fetch(getApiEndpoint(`staff/panel/courses?type=discount&id=${id}`), { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      toast.success('Discount removed.');
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCollectPayment = async (coursePaymentId: number) => {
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
    }
  };

  const handleEnrollmentStatus = async (enrollmentId: number, status: string) => {
    try {
      const res = await fetch(getApiEndpoint('staff/panel/courses'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_enrollment_status', enrollment_id: enrollmentId, status }),
      });
      if (!res.ok) throw new Error('Status update failed');
      toast.success('Enrollment status updated.');
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Courses &amp; LMS Administration</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure courses, multi-currency fees, instructors, discount codes, enrollments, and transactions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={tenantUrl('/staff-panel/course-contents')}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Contents
          </Link>
          <Link
            href={tenantUrl('/staff-panel/course-payments')}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Payments
          </Link>
          <Link
            href={tenantUrl('/staff-panel/course-transactions')}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Transactions
          </Link>
          <Link
            href={tenantUrl('/staff-panel/course-chat')}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Discussions
          </Link>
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
        <div className="py-12 text-center text-xs text-slate-500">Loading course management data...</div>
      ) : activeTab === 'courses' ? (
        <div className="space-y-5">
          {showCourseEditor && (
            <div className="bg-white dark:bg-slate-900 border border-primary/30 dark:border-primary/40 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {courseForm.id ? 'Edit Course' : 'Create New Course'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCourseEditor(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Close ✕
                </button>
              </div>

              <form onSubmit={handleSaveCourse} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">Course Title *</label>
                    <input
                      type="text"
                      value={courseForm.title}
                      onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">URL Slug (optional)</label>
                    <input
                      type="text"
                      value={courseForm.slug}
                      onChange={(e) => setCourseForm({ ...courseForm, slug: e.target.value })}
                      placeholder="auto-generated-from-title"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">Audience Visibility</label>
                    <select
                      value={courseForm.audience}
                      onChange={(e) => setCourseForm({ ...courseForm, audience: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                      <option value="both">Both Public &amp; Students</option>
                      <option value="public">Public Only</option>
                      <option value="students">Institutional Students Only</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Subject</label>
                    <select
                      value={courseForm.subject_id}
                      onChange={(e) => setCourseForm({ ...courseForm, subject_id: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                      <option value="">None / General</option>
                      {options.subjects?.map((s: any) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Class / Cohort (Optional)</label>
                    <select
                      value={courseForm.class_id}
                      onChange={(e) => setCourseForm({ ...courseForm, class_id: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                      <option value="">All Classes / Open</option>
                      {options.classes?.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                  <div>
                    <label className="font-semibold block mb-1">Currency (website_currencies)</label>
                    <select
                      value={courseForm.currency_id}
                      onChange={(e) => setCourseForm({ ...courseForm, currency_id: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    >
                      {options.currencies?.map((cur: any) => (
                        <option key={cur.id} value={cur.id}>
                          {cur.code} ({cur.symbol})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Price</label>
                    <input
                      type="number"
                      step="0.01"
                      disabled={courseForm.is_free}
                      value={courseForm.is_free ? '0' : courseForm.price}
                      onChange={(e) => setCourseForm({ ...courseForm, price: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Duration</label>
                    <input
                      type="text"
                      placeholder="e.g. 8 Weeks"
                      value={courseForm.duration_label}
                      onChange={(e) => setCourseForm({ ...courseForm, duration_label: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <label className="flex items-center gap-2 py-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={courseForm.is_free}
                      onChange={(e) => setCourseForm({ ...courseForm, is_free: e.target.checked })}
                    />
                    <span className="font-semibold">Free Course</span>
                  </label>
                </div>

                <div>
                  <label className="font-semibold block mb-1">Thumbnail Image URL (optional)</label>
                  <input
                    type="url"
                    value={courseForm.thumbnail_url}
                    onChange={(e) => setCourseForm({ ...courseForm, thumbnail_url: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={courseForm.description}
                    onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">Syllabus Overview</label>
                  <textarea
                    rows={3}
                    value={courseForm.syllabus}
                    onChange={(e) => setCourseForm({ ...courseForm, syllabus: e.target.value })}
                    placeholder="Module 1: ...&#10;Module 2: ..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1.5">Assign Course Instructors (Teachers)</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                    {options.teachers?.map((t: any) => {
                      const checked = courseForm.instructor_ids.includes(Number(t.id));
                      return (
                        <div key={t.id} className="flex items-center justify-between gap-2 p-1.5 rounded bg-white dark:bg-slate-900">
                          <label className="flex items-center gap-2 cursor-pointer truncate">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTeacherSelection(Number(t.id))}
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
                </div>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={courseForm.is_published}
                    onChange={(e) => setCourseForm({ ...courseForm, is_published: e.target.checked })}
                  />
                  <span className="font-semibold">Publish Course Immediately</span>
                </label>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowCourseEditor(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-lg bg-primary text-white font-semibold cursor-pointer"
                  >
                    {saving ? 'Saving...' : courseForm.id ? 'Update Course' : 'Create Course'}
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
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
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
                <div className="text-[11px] text-slate-500 space-y-0.5">
                  {c.subject_name && <p>Subject: {c.subject_name}</p>}
                  <p>
                    Instructors:{' '}
                    {Array.isArray(c.instructors) && c.instructors.length > 0
                      ? c.instructors.map((i: any) => i.name).join(', ')
                      : c.primary_teacher_name || 'Unassigned'}
                  </p>
                  <p>
                    {c.contents_count || 0} Lessons • {c.active_enrollments || 0} Active Learners
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => openEditEditor(c)}
                  className="flex-1 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Edit &amp; Assign
                </button>
                <Link
                  href={tenantUrl(`/courses/${c.slug}`)}
                  target="_blank"
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-primary"
                >
                  Preview ↗
                </Link>
                {confirmDeleteCourseId === c.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDeleteCourse(c.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm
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
                    className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-600 cursor-pointer"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
          {courses.length === 0 && (
            <div className="col-span-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">
              No courses created yet. Click &ldquo;+ Create Course&rdquo; to publish your first course.
            </div>
          )}
          </div>
        </div>
      ) : activeTab === 'discounts' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreateDiscount}
            className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 h-fit"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Create Discount Code</h2>
            <input
              type="text"
              placeholder="PROMO CODE (e.g. WELCOME25)"
              value={discountForm.code}
              onChange={(e) => setDiscountForm({ ...discountForm, code: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
              required
            />
            <input
              type="text"
              placeholder="Campaign Title"
              value={discountForm.title}
              onChange={(e) => setDiscountForm({ ...discountForm, title: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
            <select
              value={discountForm.course_id}
              onChange={(e) => setDiscountForm({ ...discountForm, course_id: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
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
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount</option>
              </select>
              <input
                type="number"
                step="0.01"
                value={discountForm.discount_value}
                onChange={(e) => setDiscountForm({ ...discountForm, discount_value: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={discountForm.audience}
                onChange={(e) => setDiscountForm({ ...discountForm, audience: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              >
                <option value="all">All Enrollees</option>
                <option value="students">Students Only</option>
                <option value="public">Public Only</option>
              </select>
              <input
                type="number"
                placeholder="Max Uses (optional)"
                value={discountForm.max_uses}
                onChange={(e) => setDiscountForm({ ...discountForm, max_uses: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-lg bg-primary text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Create Discount'}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Course</th>
                  <th className="py-2 pr-3">Discount</th>
                  <th className="py-2 pr-3">Audience</th>
                  <th className="py-2 pr-3">Usage</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {discounts.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 pr-3 font-mono font-bold">{d.code}</td>
                    <td className="py-2.5 pr-3">{d.course_title || 'All Courses'}</td>
                    <td className="py-2.5 pr-3">
                      {d.discount_type === 'percentage' ? `${d.discount_value}%` : d.discount_value}
                    </td>
                    <td className="py-2.5 pr-3 capitalize">{d.audience}</td>
                    <td className="py-2.5 pr-3">
                      {d.used_count} / {d.max_uses || '∞'}
                    </td>
                    <td className="py-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleDiscount(d.id, d.is_active)}
                        className="text-primary hover:underline cursor-pointer"
                      >
                        {d.is_active ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDiscount(d.id)}
                        className="text-rose-600 hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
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
                <th className="py-2 pr-3">Enrollment ID</th>
                <th className="py-2 pr-3">Learner / Student</th>
                <th className="py-2 pr-3">Course</th>
                <th className="py-2 pr-3">Invoice / Fee</th>
                <th className="py-2 pr-3">Payment</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {enrollments.map((e) => (
                <tr key={e.id}>
                  <td className="py-2.5 pr-3">
                    <p className="font-mono font-bold">{e.enrollment_code}</p>
                    <p className="text-[10px] text-slate-400 font-mono">{e.enrollment_uid}</p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">{e.learner_name}</p>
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
                            onClick={() => handleCollectPayment(e.course_payment_id)}
                            className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Confirm Cash
                          </button>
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
                          className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Collect Fee
                        </button>
                      )
                    )}
                    {e.status !== 'suspended' ? (
                      <button
                        type="button"
                        onClick={() => handleEnrollmentStatus(e.id, 'suspended')}
                        className="text-amber-600 hover:underline cursor-pointer"
                      >
                        Suspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleEnrollmentStatus(e.id, 'active')}
                        className="text-emerald-600 hover:underline cursor-pointer"
                      >
                        Activate
                      </button>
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
                <th className="py-2 pr-3">Txn ID</th>
                <th className="py-2 pr-3">Invoice</th>
                <th className="py-2 pr-3">Course</th>
                <th className="py-2 pr-3">Learner</th>
                <th className="py-2 pr-3">Gateway</th>
                <th className="py-2 pr-3">Amount</th>
                <th className="py-2">Paid At</th>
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
                  <td className="py-2.5 pr-3 font-semibold">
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

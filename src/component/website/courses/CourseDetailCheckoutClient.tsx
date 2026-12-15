'use client';

import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function CourseDetailCheckoutClient({ slug }: { slug: string }) {
  const { t } = useTranslation('common');
  const searchParams = useSearchParams();
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);

  const [loading, setLoading] = useState(true);
  const [course, setCourse] = useState<any>(null);
  const [curriculum, setCurriculum] = useState<any[]>([]);
  const [existingEnrollment, setExistingEnrollment] = useState<any>(null);
  const [gateways, setGateways] = useState<any[]>([]);
  const [viewer, setViewer] = useState<any>({});

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [discountResult, setDiscountResult] = useState<any>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);
  const [selectedGateway, setSelectedGateway] = useState<string>('');
  const [selectedGatewayAccountId, setSelectedGatewayAccountId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [enrollConfirmation, setEnrollConfirmation] = useState<any>(null);

  const paymentStatusParam = searchParams.get('payment');
  const enrollmentParam = searchParams.get('enrollment');

  const loadCourse = async (promo?: string) => {
    try {
      setLoading(true);
      const qs = new URLSearchParams({ slug });
      if (promo) qs.set('promo', promo);
      const res = await fetch(getApiEndpoint(`courses?${qs.toString()}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Course not found');
      setCourse(data.course);
      setCurriculum(data.curriculum || []);
      setExistingEnrollment(data.existingEnrollment || null);
      setGateways(data.gateways || []);
      setViewer(data.viewer || {});
      if (data.discountPreview) setDiscountResult(data.discountPreview);
      if (data.viewer?.student) {
        setName(data.viewer.student.name || '');
        setEmail(data.viewer.student.email || '');
        setPhone(data.viewer.student.phone || '');
      } else if (data.viewer?.learner) {
        setName(data.viewer.learner.name || '');
        setEmail(data.viewer.learner.email || '');
      }
      if (data.gateways?.length > 0 && !selectedGateway) {
        setSelectedGateway(data.gateways[0].gateway_code);
        setSelectedGatewayAccountId(String(data.gateways[0].gateway_account_id || data.gateways[0].account_id || data.gateways[0].id || ''));
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (slug) loadCourse();
  }, [slug, getApiEndpoint]);

  const handleApplyPromo = async () => {
    if (!promoCode.trim() || !course) return;
    setCheckingPromo(true);
    try {
      const res = await fetch(getApiEndpoint(`courses?slug=${encodeURIComponent(slug)}&promo=${encodeURIComponent(promoCode.trim())}`));
      const data = await res.json();
      if (data.discountPreview?.valid) {
        setDiscountResult(data.discountPreview);
        toast.success(`Discount applied: ${data.discountPreview.code}`);
      } else {
        setDiscountResult(data.discountPreview || { valid: false, error: 'Invalid code' });
        toast.error(data.discountPreview?.error || 'Invalid promo code');
      }
    } catch {
      toast.error('Failed to validate discount code');
    } finally {
      setCheckingPromo(false);
    }
  };

  const handleEnroll = async (paymentMode: 'gateway' | 'free' | 'offline_invoice') => {
    if (!course) return;
    if (!viewer.isStudent && !viewer.isLearner) {
      if (!name.trim() || !email.trim()) {
        toast.error('Please enter your full name and email address.');
        return;
      }
    }
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('courses/enroll'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          course_id: course.id,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          promo_code: discountResult?.valid ? discountResult.code : promoCode.trim(),
          payment_mode: paymentMode,
          preferred_gateway: selectedGateway || null,
          gateway_account_id: selectedGatewayAccountId ? Number(selectedGatewayAccountId) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Enrollment failed');

      if (data.requiresPayment && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      if (data.requiresPayment && !data.offlineInvoice && !data.checkoutUrl) {
        throw new Error('Could not obtain checkout URL from payment gateway.');
      }

      setEnrollConfirmation(data);
      toast.success(data.message || 'Enrollment processed!');
      await loadCourse();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto p-10 flex justify-center items-center">
        <div className="loader loader-md" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="max-w-xl mx-auto p-10 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t("Course not found or restricted.")}</p>
        <Link href={tenantUrl('/courses')} className="inline-block px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold">
          {"← "}{t("Back to Courses")}</Link>
      </div>
    );
  }

  const grossPrice = course.is_free ? 0 : Number(course.price || 0);
  const netPrice = discountResult?.valid ? Number(discountResult.netAmount) : grossPrice;
  const currencyLabel = course.currency_symbol || course.currency_code || '';
  const alreadyActive = existingEnrollment && ['active', 'completed'].includes(existingEnrollment.status);
  const isSeatsFull = course.seat_limit !== null && course.seat_limit !== undefined && Number(course.seats_remaining ?? 0) <= 0;

  const portalCourseHref = viewer.isStudent
    ? `/student/courses/${course.id}`
    : viewer.isLearner
    ? `/learner/courses/${course.id}`
    : '/auth/learner/login';

  const inputCls =
    'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary';

  return (
    <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link href={tenantUrl('/courses')} className="text-xs font-semibold text-primary hover:underline inline-block">
        {"← "}{t("All Courses")}</Link>

      {paymentStatusParam === 'success' && (
        <div className="p-4 rounded-xl bg-primary/10 border border-primary/30 text-xs sm:text-sm text-slate-900 dark:text-white space-y-1">
          <p className="font-bold text-primary">{t("Payment Completed & Course Unlocked!")}</p>
          <p>
            {t("Enrollment ID")}{":"}{' '}<strong className="font-mono">{enrollmentParam || existingEnrollment?.enrollment_code}</strong>{". "}{t("Your learner portal login details have been emailed to your registered inbox")}{"."}</p>
          <div className="pt-1 flex gap-3">
            <Link href={tenantUrl(portalCourseHref)} className="font-semibold text-primary underline">
              {t("Open Course Classroom Now")}{" →"}</Link>
          </div>
        </div>
      )}

      {paymentStatusParam === 'cancelled' && (
        <div className="p-3 rounded-xl bg-secondary/10 border border-secondary/30 text-xs text-secondary-dark dark:text-secondary-light">
          {t("Payment was cancelled before completion. You can retry checkout below.")}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {course.thumbnail_url && (
              <img src={course.thumbnail_url} alt={course.title} className="w-full h-60 object-cover" />
            )}
            <div className="p-6 space-y-3">
              <div className="flex flex-wrap gap-2 text-[11px] font-semibold uppercase">
                <span className="px-2 py-0.5 rounded bg-primary/10 text-primary">
                  {course.audience === 'students' ? 'Students Only' : course.audience === 'both' ? 'Open + Students' : 'Public Course'}
                </span>
                {course.subject_name && (
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {course.subject_name}
                  </span>
                )}
                {course.duration_label && (
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {course.duration_label}
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{course.title}</h1>
              {course.description && (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {course.description}
                </p>
              )}
              {Array.isArray(course.instructors) && course.instructors.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] uppercase font-bold text-slate-400 mb-1.5">{t("Instructors")}</p>
                  <div className="flex flex-wrap gap-2">
                    {course.instructors.map((inst: any) => (
                      <div
                        key={inst.teacher_id}
                        className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                      >
                        <span className="font-semibold text-slate-900 dark:text-white">{inst.name}</span>
                        {inst.designation && <span className="text-slate-500 ml-1">({inst.designation})</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {course.syllabus && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{t("Course Syllabus")}</h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                {course.syllabus}
              </p>
            </div>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Curriculum Outline ({curriculum.length} {t("Lessons")}{")"}</h2>
            {curriculum.length === 0 ? (
              <p className="text-xs text-slate-500">{t("Lesson modules will appear here as instructors publish them.")}</p>
            ) : (
              <div className="space-y-2">
                {curriculum.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {idx + 1}. {item.title}
                        </p>
                        {item.is_preview && (
                          <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-semibold">
                            {t("Preview Topic")}</span>
                        )}
                      </div>
                      {item.syllabus_topic && (
                        <p className="text-[11px] text-slate-500">{item.syllabus_topic}</p>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 shrink-0">
                      {item.video_count || 0} {t("Videos")}{" •"}{' '}{item.file_count || 0} {t("Files")}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 sticky top-20">
            <div className="flex items-baseline justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <p className="text-[11px] uppercase font-bold text-slate-400">{t("Course Fee")}</p>
                {grossPrice <= 0 ? (
                  <p className="text-2xl font-extrabold text-primary">{t("Free")}</p>
                ) : (
                  <div className="flex items-baseline gap-2">
                    <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
                      {currencyLabel} {netPrice.toFixed(2)}
                    </p>
                    {discountResult?.valid && netPrice < grossPrice && (
                      <span className="text-xs line-through text-slate-400">
                        {currencyLabel} {grossPrice.toFixed(2)}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div className="text-right text-xs">
                <p className="text-slate-500">{course.enrolled_count || 0} {t("Learners")}</p>
                {course.seat_limit !== null && course.seat_limit !== undefined && (
                  <p className={`font-semibold ${isSeatsFull ? 'text-secondary' : 'text-primary'}`}>
                    {isSeatsFull ? 'Seats Full' : `${course.seats_remaining} of ${course.seat_limit} seats left`}
                  </p>
                )}
              </div>
            </div>

            {enrollConfirmation ? (
              <div className="p-4 rounded-xl bg-primary/10 border border-primary/25 space-y-2 text-xs text-slate-800 dark:text-slate-200">
                <p className="font-bold text-primary text-sm">
                  {enrollConfirmation.offlineInvoice ? 'Invoice Generated' : 'Enrollment Confirmed!'}
                </p>
                <p>{enrollConfirmation.message}</p>
                {enrollConfirmation.enrollment?.enrollment_code && (
                  <p>
                    {t("Enrollment ID")}{":"}{' '}
                    <strong className="font-mono">{enrollConfirmation.enrollment.enrollment_code}</strong>
                  </p>
                )}
                {enrollConfirmation.learner?.enrollment_uid && (
                  <p>
                    {t("Learner Account ID")}{":"}{' '}
                    <strong className="font-mono">{enrollConfirmation.learner.enrollment_uid}</strong>
                  </p>
                )}
                {enrollConfirmation.invoiceNo && (
                  <p>
                    {t("Invoice Reference")}{":"}{' '}<strong className="font-mono">{enrollConfirmation.invoiceNo}</strong>
                  </p>
                )}
                {!enrollConfirmation.offlineInvoice && (
                  <Link
                    href={tenantUrl(portalCourseHref)}
                    className="inline-block mt-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white font-semibold"
                  >
                    {viewer.isStudent ? 'Open in Student Portal →' : viewer.isLearner ? 'Open Course Classroom →' : 'Sign In to Learner Portal →'}
                  </Link>
                )}
              </div>
            ) : alreadyActive ? (
              <div className="p-4 rounded-xl bg-primary/10 border border-primary/25 space-y-3 text-xs">
                <p className="font-bold text-primary">
                  You are actively enrolled ({existingEnrollment.enrollment_code})
                </p>
                <Link
                  href={tenantUrl(viewer.isStudent ? `/student/courses/${course.id}` : `/learner/courses/${course.id}`)}
                  className="block w-full py-2.5 text-center rounded-lg bg-primary hover:bg-primary-dark text-white font-semibold"
                >
                  {t("Open Course Classroom")}{" →"}</Link>
              </div>
            ) : isSeatsFull ? (
              <div className="p-4 rounded-xl bg-secondary/10 border border-secondary/30 text-xs text-secondary-dark dark:text-secondary-light space-y-1">
                <p className="font-bold">{t("Enrollment Closed — Seats Full")}</p>
                <p>{t("All")}{' '}{course.seat_limit} allocated seats for this course have been filled.</p>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleEnroll(netPrice <= 0 ? 'free' : gateways.length > 0 ? 'gateway' : 'offline_invoice');
                }}
                className="space-y-3"
              >
                {viewer.isStudent ? (
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs text-slate-700 dark:text-slate-300">
                    {t("Enrolling as Student")}{":"}{' '}<strong>{viewer.student.name}</strong> ({viewer.student.email})
                  </div>
                ) : viewer.isLearner ? (
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs text-slate-700 dark:text-slate-300">
                    {t("Enrolling as Learner")}{":"}{' '}<strong>{viewer.learner.name}</strong> ({viewer.learner.enrollment_uid})
                  </div>
                ) : (
                  <>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        {t("Full Name")}{" *"}</label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={t("Your full name")}
                        className={inputCls}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        Email Address (Existing learner account reused or new account emailed) *
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t("you@example.com")}
                        className={inputCls}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        {t("Phone Number")}</label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+880..."
                        className={inputCls}
                      />
                    </div>
                  </>
                )}

                {grossPrice > 0 && (
                  <>
                    <div className="space-y-1 pt-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        {t("Discount / Promo Code")}</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={promoCode}
                          onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                          placeholder={t("PROMO2026")}
                          className={`${inputCls} flex-1 font-mono`}
                        />
                        <button
                          type="button"
                          onClick={handleApplyPromo}
                          disabled={checkingPromo || !promoCode.trim()}
                          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {checkingPromo ? '...' : 'Apply'}
                        </button>
                      </div>
                      {discountResult && !discountResult.valid && (
                        <p className="text-[11px] text-secondary">{discountResult.error}</p>
                      )}
                      {discountResult?.valid && (
                        <p className="text-[11px] text-primary">
                          {t("Saved")}{' '}{currencyLabel} {Number(discountResult.discountAmount).toFixed(2)}!
                        </p>
                      )}
                    </div>

                    {netPrice > 0 && gateways.length > 0 ? (
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                          {t("Payment Gateway")}</label>
                        <select
                          value={selectedGatewayAccountId || selectedGateway}
                          onChange={(e) => {
                            const val = e.target.value;
                            const chosen = gateways.find(
                              (gw: any) => String(gw.gateway_account_id || gw.account_id || gw.id || gw.gateway_code) === val
                            );
                            if (chosen) {
                              setSelectedGateway(chosen.gateway_code);
                              setSelectedGatewayAccountId(String(chosen.gateway_account_id || chosen.account_id || chosen.id || ''));
                            } else {
                              setSelectedGateway(val);
                              setSelectedGatewayAccountId('');
                            }
                          }}
                          className={inputCls}
                        >
                          {gateways.map((gw: any, idx: number) => {
                            const val = String(gw.gateway_account_id || gw.account_id || gw.id || gw.gateway_code);
                            return (
                              <option key={`${val}-${idx}`} value={val}>
                                {gw.account_name || gw.gateway_code.toUpperCase()} ({gw.gateway_code})
                                {gw.is_course_allocated ? ' • Course Gateway' : gw.is_primary ? ' • Primary' : ''}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    ) : netPrice > 0 ? (
                      <div className="p-2.5 rounded-lg bg-secondary/10 border border-secondary/20 text-[11px] text-secondary-dark dark:text-secondary-light font-semibold">
                        {t("No gateway found. Contact the counter. You can generate an office invoice below.")}</div>
                    ) : null}
                  </>
                )}

                <div className="pt-2 space-y-2">
                  {netPrice <= 0 ? (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-semibold cursor-pointer flex items-center justify-center"
                    >
                      {submitting ? <div className="loader loader-sm loader-white" /> : 'Complete Free Enrollment'}
                    </button>
                  ) : (
                    <>
                      {gateways.length > 0 && (
                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-semibold cursor-pointer flex items-center justify-center"
                        >
                          {submitting ? <div className="loader loader-sm loader-white" /> : `Pay ${currencyLabel} ${netPrice.toFixed(2)} & Enroll`}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleEnroll('offline_invoice')}
                        className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {t("Generate Office Payment Invoice")}</button>
                    </>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

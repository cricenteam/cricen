'use client';

import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';

export default function CourseDetailCheckoutClient({ slug }: { slug: string }) {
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
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('courses/enroll'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          course_id: course.id,
          name,
          email,
          phone,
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
    return <div className="max-w-5xl mx-auto p-8 text-center text-xs text-slate-500">Loading course details...</div>;
  }

  if (!course) {
    return (
      <div className="max-w-xl mx-auto p-10 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Course not found or restricted.</p>
        <Link href={tenantUrl('/courses')} className="inline-block px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold">
          ← Back to Courses
        </Link>
      </div>
    );
  }

  const grossPrice = course.is_free ? 0 : Number(course.price || 0);
  const netPrice = discountResult?.valid ? Number(discountResult.netAmount) : grossPrice;
  const currencyLabel = course.currency_symbol || course.currency_code || '';
  const alreadyActive = existingEnrollment && ['active', 'completed'].includes(existingEnrollment.status);

  return (
    <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link href={tenantUrl('/courses')} className="text-xs font-semibold text-primary hover:underline inline-block">
        ← All Courses
      </Link>

      {paymentStatusParam === 'success' && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 space-y-1">
          <p className="font-bold">Payment Completed &amp; Course Unlocked!</p>
          <p>
            Enrollment ID: <strong className="font-mono">{enrollmentParam || existingEnrollment?.enrollment_code}</strong>.
            Your portal login credentials have been emailed to your registered inbox.
          </p>
          <div className="pt-1 flex gap-3">
            <Link href={tenantUrl(viewer.isStudent ? '/student/courses' : '/auth/learner/login')} className="font-semibold underline">
              Open Portal Now →
            </Link>
          </div>
        </div>
      )}

      {paymentStatusParam === 'cancelled' && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
          Payment was cancelled before completion. You can retry checkout below.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Overview, Syllabus, Curriculum */}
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
                  <p className="text-[11px] uppercase font-bold text-slate-400 mb-1.5">Instructors</p>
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
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Course Syllabus</h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                {course.syllabus}
              </p>
            </div>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Curriculum Outline ({curriculum.length} Lessons)
            </h2>
            {curriculum.length === 0 ? (
              <p className="text-xs text-slate-500">Lesson modules will appear here as instructors publish them.</p>
            ) : (
              <div className="space-y-2">
                {curriculum.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {idx + 1}. {item.title}
                      </p>
                      {item.syllabus_topic && (
                        <p className="text-[11px] text-slate-500">{item.syllabus_topic}</p>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 shrink-0">
                      {item.video_count || 0} Videos • {item.file_count || 0} Files
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Enrollment & Checkout Card */}
        <div className="lg:col-span-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 sticky top-20">
            <div className="flex items-baseline justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <p className="text-[11px] uppercase font-bold text-slate-400">Course Fee</p>
                {grossPrice <= 0 ? (
                  <p className="text-2xl font-extrabold text-emerald-600">Free</p>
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
              <span className="text-xs text-slate-500">{course.enrolled_count || 0} Learners</span>
            </div>

            {enrollConfirmation ? (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2 text-xs">
                <p className="font-bold text-emerald-800 dark:text-emerald-200 text-sm">
                  {enrollConfirmation.offlineInvoice ? 'Invoice Generated' : 'Enrollment Confirmed!'}
                </p>
                <p className="text-emerald-700 dark:text-emerald-300">{enrollConfirmation.message}</p>
                {enrollConfirmation.enrollment?.enrollment_code && (
                  <p>
                    Enrollment ID:{' '}
                    <strong className="font-mono">{enrollConfirmation.enrollment.enrollment_code}</strong>
                  </p>
                )}
                {enrollConfirmation.learner?.enrollment_uid && (
                  <p>
                    Learner Account ID:{' '}
                    <strong className="font-mono">{enrollConfirmation.learner.enrollment_uid}</strong>
                  </p>
                )}
                {enrollConfirmation.invoiceNo && (
                  <p>
                    Invoice Reference: <strong className="font-mono">{enrollConfirmation.invoiceNo}</strong>
                  </p>
                )}
                {!enrollConfirmation.offlineInvoice && (
                  <Link
                    href={tenantUrl(viewer.isStudent ? `/student/courses/${course.id}` : '/auth/learner/login')}
                    className="inline-block mt-2 px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold"
                  >
                    {viewer.isStudent ? 'Start Learning in Student Portal →' : 'Sign In to Learner Portal →'}
                  </Link>
                )}
              </div>
            ) : alreadyActive ? (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-3 text-xs">
                <p className="font-bold text-emerald-800 dark:text-emerald-200">
                  You are actively enrolled ({existingEnrollment.enrollment_code})
                </p>
                <Link
                  href={tenantUrl(viewer.isStudent ? `/student/courses/${course.id}` : `/learner/courses/${course.id}`)}
                  className="block w-full py-2.5 text-center rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  Open Course Classroom →
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {viewer.isStudent ? (
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs text-slate-700 dark:text-slate-300">
                    Enrolling as Student: <strong>{viewer.student.name}</strong> ({viewer.student.email})
                  </div>
                ) : viewer.isLearner ? (
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs text-slate-700 dark:text-slate-300">
                    Enrolling as Learner: <strong>{viewer.learner.name}</strong> ({viewer.learner.enrollment_uid})
                  </div>
                ) : (
                  <>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        Email Address (Credentials sent here) *
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        Phone Number
                      </label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+880..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                      />
                    </div>
                  </>
                )}

                {grossPrice > 0 && (
                  <>
                    <div className="space-y-1 pt-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        Discount / Promo Code
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={promoCode}
                          onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                          placeholder="PROMO2026"
                          className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={handleApplyPromo}
                          disabled={checkingPromo || !promoCode.trim()}
                          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {checkingPromo ? '...' : 'Apply'}
                        </button>
                      </div>
                      {discountResult && !discountResult.valid && (
                        <p className="text-[11px] text-rose-500">{discountResult.error}</p>
                      )}
                      {discountResult?.valid && (
                        <p className="text-[11px] text-emerald-600">
                          Saved {currencyLabel} {Number(discountResult.discountAmount).toFixed(2)}!
                        </p>
                      )}
                    </div>

                    {netPrice > 0 && gateways.length > 0 && (
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                          Payment Gateway
                        </label>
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
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                        >
                          {gateways.map((gw: any, idx: number) => {
                            const val = String(gw.gateway_account_id || gw.account_id || gw.id || gw.gateway_code);
                            return (
                              <option key={`${val}-${idx}`} value={val}>
                                {gw.account_name || gw.gateway_code.toUpperCase()} ({gw.gateway_code})
                                {gw.is_primary ? ' • Primary' : ''}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    )}
                  </>
                )}

                <div className="pt-2 space-y-2">
                  {netPrice <= 0 ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleEnroll('free')}
                      className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                    >
                      {submitting ? 'Enrolling...' : 'Complete Free Enrollment'}
                    </button>
                  ) : (
                    <>
                      {gateways.length > 0 && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleEnroll('gateway')}
                          className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                        >
                          {submitting
                            ? 'Redirecting to Checkout...'
                            : `Pay ${currencyLabel} ${netPrice.toFixed(2)} & Enroll`}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleEnroll('offline_invoice')}
                        className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Generate Office Payment Invoice
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

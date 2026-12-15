'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerFeesCoursesPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [currencies, setCurrencies] = useState<any[]>([]);
  const [gateways, setGateways] = useState<any[]>([]);
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [editing, setEditing] = useState<Record<number, { price: string; is_free: boolean; seat_limit: string; payment_gateway_account_id: string; currency_id: string }>>({});
  const [discountForm, setDiscountForm] = useState({
    course_id: '',
    code: '',
    discount_type: 'percentage',
    discount_value: '10',
    max_discount_amount: '',
    audience: 'all',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint('staff/panel/courses'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load course pricing');
      const list = data.courses || [];
      setCourses(list);
      setCurrencies(data.options?.currencies || data.currencies || []);
      setGateways(data.options?.gateway_accounts || data.gateway_accounts || []);
      setDiscounts(data.discounts || []);
      const map: Record<number, any> = {};
      for (const c of list) {
        map[c.id] = {
          price: String(c.price ?? 0),
          is_free: Boolean(c.is_free),
          seat_limit: c.seat_limit ? String(c.seat_limit) : '',
          payment_gateway_account_id: c.payment_gateway_account_id ? String(c.payment_gateway_account_id) : '',
          currency_id: c.currency_id ? String(c.currency_id) : '',
        };
      }
      setEditing(map);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveCoursePrice = async (course: any) => {
    const draft = editing[course.id];
    if (!draft) return;
    setSavingId(course.id);
    try {
      const selectedCurrency = currencies.find((cu) => String(cu.id) === String(draft.currency_id));
      const res = await fetch(getApiEndpoint('staff/panel/courses'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_course',
          id: course.id,
          price: draft.is_free ? 0 : Number(draft.price || 0),
          is_free: draft.is_free,
          seat_limit: draft.seat_limit ? Number(draft.seat_limit) : null,
          payment_gateway_account_id: draft.payment_gateway_account_id ? Number(draft.payment_gateway_account_id) : null,
          currency_id: draft.currency_id ? Number(draft.currency_id) : course.currency_id,
          currency_code: selectedCurrency?.code || course.currency_code || 'BDT',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      toast.success(`Updated fee settings for ${course.title}`);
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!discountForm.course_id || !discountForm.code.trim()) {
      toast.error('Course and promo code are required.');
      return;
    }
    try {
      const res = await fetch(getApiEndpoint('staff/panel/courses'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_discount',
          course_id: Number(discountForm.course_id),
          code: discountForm.code.trim().toUpperCase(),
          discount_type: discountForm.discount_type,
          discount_value: Number(discountForm.discount_value || 0),
          max_discount_amount: discountForm.max_discount_amount ? Number(discountForm.max_discount_amount) : null,
          audience: discountForm.audience,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add discount');
      toast.success('Course promo discount created.');
      setDiscountForm({ course_id: '', code: '', discount_type: 'percentage', discount_value: '10', max_discount_amount: '', audience: 'all' });
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{t("Finance &bull; Fee Adjustments")}</span>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">{t("Course Fees & Promo Adjustments")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("Adjust course enrollment prices, currencies, seat caps, allocated payment gateways, and promo discount codes.")}</p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
        {loading ? (
          <div className="py-10 flex justify-center"><div className="loader loader-md" /></div>
        ) : courses.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">{t("No courses created yet.")}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">{t("Course")}</th>
                <th className="py-2 pr-3">{t("Currency")}</th>
                <th className="py-2 pr-3">{t("Price")}</th>
                <th className="py-2 pr-3">{t("Free")}</th>
                <th className="py-2 pr-3">{t("Seat Limit")}</th>
                <th className="py-2 pr-3">{t("Allocated Gateway")}</th>
                <th className="py-2">{t("Save")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {courses.map((c) => {
                const draft = editing[c.id] || { price: '0', is_free: false, seat_limit: '', payment_gateway_account_id: '', currency_id: '' };
                return (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">{c.title}</td>
                    <td className="py-2.5 pr-3">
                      <select value={draft.currency_id} onChange={(e) => setEditing((prev) => ({ ...prev, [c.id]: { ...draft, currency_id: e.target.value } }))} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white">
                        <option value="">{c.currency_code || 'BDT'}</option>
                        {currencies.map((cu) => (<option key={cu.id} value={cu.id}>{cu.code}</option>))}
                      </select>
                    </td>
                    <td className="py-2.5 pr-3">
                      <input type="number" min="0" step="0.01" disabled={draft.is_free} value={draft.is_free ? '0' : draft.price} onChange={(e) => setEditing((prev) => ({ ...prev, [c.id]: { ...draft, price: e.target.value } }))} className="w-24 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white disabled:opacity-50" />
                    </td>
                    <td className="py-2.5 pr-3">
                      <input type="checkbox" checked={draft.is_free} onChange={(e) => setEditing((prev) => ({ ...prev, [c.id]: { ...draft, is_free: e.target.checked } }))} />
                    </td>
                    <td className="py-2.5 pr-3">
                      <input type="number" min="1" placeholder={t("Unlimited")} value={draft.seat_limit} onChange={(e) => setEditing((prev) => ({ ...prev, [c.id]: { ...draft, seat_limit: e.target.value } }))} className="w-24 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" />
                    </td>
                    <td className="py-2.5 pr-3">
                      <select value={draft.payment_gateway_account_id} onChange={(e) => setEditing((prev) => ({ ...prev, [c.id]: { ...draft, payment_gateway_account_id: e.target.value } }))} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white">
                        <option value="">{t("Default Purpose Routing")}</option>
                        {gateways.map((g) => (<option key={g.id} value={g.id}>{g.account_name} ({g.gateway_code} {t("&bull")}{";"}{' '}{g.currency})</option>))}
                      </select>
                    </td>
                    <td className="py-2.5">
                      <button type="button" disabled={savingId === c.id} onClick={() => handleSaveCoursePrice(c)} className="px-3 py-1.5 min-w-[64px] flex items-center justify-center rounded bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
                        {savingId === c.id ? <div className="loader loader-sm loader-white" /> : 'Save'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <form onSubmit={handleCreateDiscount} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Create Course Promo Discount ({discounts.length} {t("active")}{")"}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <select value={discountForm.course_id} onChange={(e) => setDiscountForm({ ...discountForm, course_id: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required>
            <option value="">{t("Select Course")}</option>
            {courses.map((c) => (<option key={c.id} value={c.id}>{c.title}</option>))}
          </select>
          <input type="text" placeholder={t("PROMO CODE")} value={discountForm.code} onChange={(e) => setDiscountForm({ ...discountForm, code: e.target.value.toUpperCase() })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white font-mono" required />
          <select value={discountForm.discount_type} onChange={(e) => setDiscountForm({ ...discountForm, discount_type: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white">
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">{t("Fixed Amount")}</option>
          </select>
          <input type="number" min="0" step="0.01" placeholder={t("Value")} value={discountForm.discount_value} onChange={(e) => setDiscountForm({ ...discountForm, discount_value: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required />
          <button type="submit" className="px-4 py-2 rounded-lg bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold cursor-pointer">
            {t("Add Discount")}</button>
        </div>
      </form>
    </div>
  );
}


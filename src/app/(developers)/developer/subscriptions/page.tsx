'use client';
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import SubscriptionForm from 'src/component/marketing/developer/forms/SubscriptionForm';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function AdminSubscriptionsPage() {
  const { t } = useTranslation('common');
    const [subs, setSubs] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [showForm, setShowForm] = useState<any>(false);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('ALL');
    const [deletingId, setDeletingId] = useState<any>(null);
    const [feedback, setFeedback] = useState<any>(null);
    const fetchSubs = async (showLoading: any = true) => {
        try {
            if (showLoading)
                setLoading(true);
            const res = await fetch('/api/developer/subscriptions');
            const data = await res.json();
            if (data.success) {
                setSubs(data.records || data.subscriptions || []);
            }
        }
        catch (e: any) {
            console.error('Failed to load subscriptions:', e);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let ignore = false;
        fetch('/api/developer/subscriptions')
            .then((res: any) => res.json())
            .then((data: any) => {
            if (!ignore) {
                if (data.success) {
                    setSubs(data.records || data.subscriptions || []);
                }
                setLoading(false);
            }
        })
            .catch((e: any) => {
            if (!ignore) {
                console.error('Failed to load subscriptions:', e);
                setLoading(false);
            }
        });
        return () => {
            ignore = true;
        };
    }, []);
    const showNotification = (msg: any) => {
        setFeedback(msg);
        setTimeout(() => setFeedback(null), 4000);
    };
    const handleDelete = async (id: any, creatorEmail: any) => {
        
        setDeletingId(id);
        try {
            const res = await fetch(`/api/developer/subscriptions?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                showNotification(`Subscription #${id} deleted.`);
                fetchSubs();
            }
            else if (data.error) {
                console.warn(data.error);
            }
        }
        catch (e: any) {
            console.error(e);
        }
        finally {
            setDeletingId(null);
        }
    };
    const filtered = useMemo(() => {
        return subs.filter((s: any) => {
            const q = searchTerm.trim().toLowerCase();
            const matchesSearch = !q ||
                String(s.id).includes(q) ||
                String(s.creator_id).includes(q) ||
                s.creator_name?.toLowerCase().includes(q) ||
                s.creator_email?.toLowerCase().includes(q) ||
                s.package_name?.toLowerCase().includes(q) ||
                s.purchase_code?.toLowerCase().includes(q) ||
                s.transaction_id?.toLowerCase().includes(q);
            const isPaid = s.payment_status === 'successful' || s.purchase_status === 'completed' || s.subscription_status === 'active';
            const isUnpaid = s.payment_status === 'pending' || s.purchase_status === 'pending' || s.subscription_status === 'past_due';
            const isInactive = ['inactive', 'suspended', 'expired', 'cancelled'].includes(String(s.subscription_status || '').toLowerCase());
            const matchesStatus = statusFilter === 'ALL' ||
                (statusFilter === 'PAID' && isPaid && !isInactive) ||
                (statusFilter === 'UNPAID' && isUnpaid) ||
                (statusFilter === 'INACTIVE' && isInactive);
            return matchesSearch && matchesStatus;
        });
    }, [subs, searchTerm, statusFilter]);
    return (<div className="w-full space-y-4">
      <div className="magic-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-base font-semibold tracking-tight text-fg">
              {t("Creator Subscriptions & Billing Grants")}</h1>

          </div>
          <p className="text-xs text-fg-muted">
            {t("Create custom subscription tiers, assign packages by creator email, and manage paid grants or unpaid invoices.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchSubs} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
            {t("Refresh")}</button>
          <button type="button" onClick={() => setShowForm(!showForm)} className={showForm ? 'magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer' : 'magic-btn-primary px-3 py-1.5 text-xs cursor-pointer'}>
            {showForm ? 'Hide Form' : 'New Subscription'}
          </button>
        </div>
      </div>

      {feedback && (<div className="p-3 rounded-lg border border-secondary-border bg-secondary-soft text-secondary text-xs font-medium">
          {feedback}
        </div>)}

      {showForm && (<SubscriptionForm apiEndpoint="/api/developer/subscriptions" onSuccess={() => {
                setShowForm(false);
                fetchSubs();
            }} onCancel={() => setShowForm(false)}/>)}

      <div className="magic-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
            <div className="w-full sm:w-80">
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style px-3 py-1.5 text-xs"/>
            </div>

            <div className="flex items-center gap-1 w-full sm:w-auto flex-wrap">
              <button type="button" onClick={() => setStatusFilter('ALL')} className={`px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer transition-colors tabular-nums ${statusFilter === 'ALL'
            ? 'bg-primary text-light border-primary'
            : 'bg-surface text-fg-muted border-border hover:text-fg'}`}>
                All ({subs.length})
              </button>
              <button type="button" onClick={() => setStatusFilter('PAID')} className={`px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer transition-colors ${statusFilter === 'PAID'
            ? 'bg-primary text-light border-primary'
            : 'bg-surface text-fg-muted border-border hover:text-fg'}`}>
                {t("Paid / Active")}</button>
              <button type="button" onClick={() => setStatusFilter('UNPAID')} className={`px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer transition-colors ${statusFilter === 'UNPAID'
            ? 'bg-primary text-light border-primary'
            : 'bg-surface text-fg-muted border-border hover:text-fg'}`}>
                {t("Unpaid / Invoices")}</button>
              <button type="button" onClick={() => setStatusFilter('INACTIVE')} className={`px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer transition-colors ${statusFilter === 'INACTIVE'
            ? 'bg-primary text-light border-primary'
            : 'bg-surface text-fg-muted border-border hover:text-fg'}`}>
                {t("Inactive / Suspended")}</button>
            </div>
          </div>

          <div className="text-xs text-fg-muted font-medium tabular-nums">
            {t("Showing")}{' '}{filtered.length} {t("of")}{' '}{subs.length} {t("records")}</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border text-fg-subtle text-[10px] uppercase font-semibold">
                <th className="pb-2 whitespace-nowrap">{t("Order ID")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Creator")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Plan Tier")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Duration & Term")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Amount")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Payment State")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Subscription")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Active Range")}</th>
                <th className="pb-2 text-right whitespace-nowrap">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-fg-muted">
              {loading ? (<tr>
                  <td colSpan={9} className="py-12 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading subscriptions ledger..."/>
                  </td>
                </tr>) : filtered.length === 0 ? (<tr>
                  <td colSpan={9} className="py-12 text-center text-fg-subtle text-xs font-normal">
                    {t("No subscriptions found matching criteria.")}</td>
                </tr>) : (filtered.map((s: any) => {
            const isPaid = s.payment_status === 'successful' || s.purchase_status === 'completed';
            const isPending = s.payment_status === 'pending' || s.purchase_status === 'pending';
            const isSubActive = s.subscription_status === 'active';
            return (<tr key={s.id} className="hover:bg-surface-hover transition-colors">
                      <td className="py-2.5 font-mono font-medium tabular-nums">
                        <Link href={`/developer/subscriptions/${s.subscription_id || s.id}`} className="text-fg hover:underline font-semibold">
                          #{s.id}
                        </Link>
                        {s.purchase_code && (<div className="text-[10px] text-fg-subtle font-mono">{s.purchase_code}</div>)}
                      </td>

                      <td className="py-2.5">
                        <div className="font-medium text-fg">
                          {s.creator_name || `Creator #${s.creator_id}`}
                        </div>
                        <div className="text-[11px] text-fg-muted font-mono">
                          {s.creator_email || `ID: ${s.creator_id}`}
                        </div>
                        {s.creator_institution && (<div className="text-[10px] text-fg-subtle truncate max-w-xs">
                            {s.creator_institution}
                          </div>)}
                      </td>

                      <td className="py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-fg">
                            {s.package_name || `Package #${s.package_id}`}
                          </span>
                          {s.package_is_public === false ? (<span className="magic-pill magic-pill-primary text-[9px] font-medium">
                              {t("Custom")}</span>) : (<span className="magic-pill text-[9px] font-medium">
                              {t("Public")}</span>)}
                        </div>
                      </td>

                      <td className="py-2.5">
                        <span className="capitalize text-fg font-medium">
                          {s.billing_cycle || 'Monthly'}
                        </span>
                      </td>

                      <td className="py-2.5 font-mono font-medium text-fg tabular-nums">
                        {s.payment_currency === 'BDT' ? '৳' : '$'}
                        {Number(s.total_amount || s.payment_amount || 0).toFixed(2)}{' '}
                        <span className="text-[10px] text-fg-subtle font-normal">
                          {s.payment_currency || 'USD'}
                        </span>
                      </td>

                      <td className="py-2.5">
                        {isPaid ? (<span className="magic-pill magic-pill-secondary text-[9px] font-medium">
                            {t("Paid &bull")}{";"}{' '}{s.payment_method || 'Grant'}
                          </span>) : isPending ? (<span className="magic-pill magic-pill-primary text-[9px] font-medium">
                            Unpaid Invoice (In Panel)
                          </span>) : (<span className="magic-pill text-[9px] font-medium">
                            {s.payment_status || 'Pending'}
                          </span>)}
                        {s.transaction_id && (<div className="text-[9px] font-mono text-fg-subtle mt-0.5">
                            {t("Txn")}{":"}{' '}{s.transaction_id}
                          </div>)}
                      </td>

                      <td className="py-2.5">
                        <span className={`magic-pill text-[9px] font-medium ${isSubActive
                    ? 'magic-pill-secondary'
                    : s.subscription_status === 'past_due'
                        ? 'magic-pill-primary'
                        : ''}`}>
                          {s.subscription_status || 'active'}
                        </span>
                      </td>

                      <td className="py-2.5 text-fg-subtle text-[11px] font-mono tabular-nums">
                        <div>
                          {s.current_period_start ? new Date(s.current_period_start).toLocaleDateString() : '—'}
                          {' '}&rarr;{' '}
                          {s.current_period_end ? new Date(s.current_period_end).toLocaleDateString() : '—'}
                        </div>
                      </td>

                      <td className="py-2.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link href={`/developer/subscriptions/${s.subscription_id || s.id}`} className="magic-btn-secondary px-2 py-1 text-xs">
                            {t("Inspect")}</Link>
                          {confirmInlineDeleteKey === ("handleDelete:" + String(s.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDelete(s.id, s.creator_email); setConfirmInlineDeleteKey(null); }} className="magic-btn-primary px-2 py-0.5 text-[11px] cursor-pointer">{t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="magic-btn-secondary px-2 py-0.5 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDelete:" + String(s.id))} className="px-2 py-1 rounded-md border border-primary-border text-primary hover:bg-primary-soft text-xs font-medium transition-colors cursor-pointer">
                            {deletingId === s.id ? 'Deleting...' : 'Delete'}
                          </button>)}
                        </div>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}

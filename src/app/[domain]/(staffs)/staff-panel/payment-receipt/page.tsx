'use client';
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { exportElementAsJpeg, exportElementAsPdf } from 'src/lib/export/documentExporter';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import useTranslation from 'next-translate/useTranslation';
export default function PaymentReceiptPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [receiptNo, setReceiptNo] = useState<any>(`REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
    const [students, setStudents] = useState<any>([]);
    const [selectedStudentId, setSelectedStudentId] = useState<any>('');
    const [studentName, setStudentName] = useState<any>('');
    const [regNo, setRegNo] = useState<any>('');
    const [className, setClassName] = useState<any>('');
    const [feeMonth, setFeeMonth] = useState<any>(new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }));
    const [totalAmount, setTotalAmount] = useState<any>('');
    const [discount, setDiscount] = useState<any>('0.00');
    const [paidAmount, setPaidAmount] = useState<any>('');
    const [dueBalance, setDueBalance] = useState<any>('0.00');
    const [paymentMethod, setPaymentMethod] = useState<any>('Cash / Counter');
    const [paymentDate, setPaymentDate] = useState<any>(new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }));
    const [isExporting, setIsExporting] = useState<any>(false);
    const [activeTemplate, setActiveTemplate] = useState<any>(null);
    const [recentTransactions, setRecentTransactions] = useState<any>([]);
    const printDocRef = useRef<any>(null);
    useEffect(() => {
        async function initData() {
            try {
                const [tplRes, stuRes, payRes] = await Promise.all([
                    fetch(getApiEndpoint('staff/panel/templates?category=payment_receipt')),
                    fetch(getApiEndpoint('staff/panel/students?limit=50')),
                    fetch(getApiEndpoint('staff/panel/finance/payments?limit=30')).catch(() => null),
                ]);
                const tplData = await tplRes.json();
                if (tplRes.ok && tplData.success && tplData.active_template) {
                    setActiveTemplate(tplData.active_template);
                }
                const stuData = await stuRes.json();
                if (stuRes.ok && stuData.success) {
                    const list = stuData.payload?.students || [];
                    setStudents(list);
                    if (list[0]) {
                        setSelectedStudentId(String(list[0].id));
                        setStudentName(list[0].name || '');
                        setRegNo(list[0].registration_no || list[0].student_unique_id || '');
                        setClassName([list[0].class_name, list[0].section_name ? `(${list[0].section_name})` : ''].filter(Boolean).join(' '));
                    }
                }
                if (payRes && payRes.ok) {
                    const payData = await payRes.json();
                    const txList = payData.payments || payData.transactions || payData.records || payData.payload?.payments || [];
                    if (Array.isArray(txList)) setRecentTransactions(txList);
                }
            }
            catch (e: any) {
                console.warn('Notice loading receipt data:', e);
            }
        }
        initData();
    }, [getApiEndpoint]);
    const handleStudentChange = (sid: string) => {
        setSelectedStudentId(sid);
        const found = students.find((s: any) => String(s.id) === sid);
        if (found) {
            setStudentName(found.name || '');
            setRegNo(found.registration_no || found.student_unique_id || '');
            setClassName([found.class_name, found.section_name ? `(${found.section_name})` : ''].filter(Boolean).join(' '));
        }
    };
    const compileReceipt = () => {
        if (!activeTemplate)
            return null;
        const replacements: Record<string, any> = {
            '{{receipt_no}}': receiptNo,
            '{{payment_date}}': paymentDate,
            '{{student_name}}': studentName,
            '{{registration_no}}': regNo,
            '{{class_name}}': className,
            '{{fee_month}}': feeMonth,
            '{{total_amount}}': totalAmount,
            '{{discount}}': discount,
            '{{paid_amount}}': paidAmount,
            '{{due_balance}}': dueBalance,
            '{{payment_method}}': paymentMethod,
            '{{school_name}}': website?.name || 'Sky International Academy',
            '{{institution_name}}': website?.name || 'Sky International Academy',
            '{{school_address}}': website?.address || '',
            '{{institution_address}}': website?.address || '',
            '{{institution_logo}}': website?.logo_url || website?.logo || '',
        };
        return { replacements };
    };
    const handleExportJpeg = async () => {
        if (!printDocRef.current)
            return;
        setIsExporting(true);
        toast.loading('Exporting High-Res JPEG...', { id: 'rec-export' });
        try {
            await exportElementAsJpeg(printDocRef.current, `Receipt_${receiptNo}`);
            toast.success('Payment Receipt JPEG downloaded!', { id: 'rec-export' });
        }
        catch {
            toast.error('Failed to export JPEG', { id: 'rec-export' });
        }
        finally {
            setIsExporting(false);
        }
    };
    const handleExportPdf = async () => {
        if (!printDocRef.current)
            return;
        setIsExporting(true);
        toast.loading('Generating Official PDF...', { id: 'rec-export' });
        try {
            await exportElementAsPdf(printDocRef.current, `Receipt_${receiptNo}`, {
                widthMm: 210,
                heightMm: 148,
            });
            toast.success('Official Payment Receipt PDF downloaded!', { id: 'rec-export' });
        }
        catch {
            toast.error('Failed to export PDF', { id: 'rec-export' });
        }
        finally {
            setIsExporting(false);
        }
    };
    const compiled = compileReceipt();
    return (<div className="w-full space-y-4">
      <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {t("Payment Receipt Issuance")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Generate customized official fee payment receipts with instant high-resolution PDF and JPEG export.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <Link href={tenantUrl('/staff-panel/payment-receipt-templates')} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors">
            {t("Change Template")}</Link>
          <button type="button" onClick={handleExportJpeg} disabled={isExporting} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer disabled:opacity-50">
            {t("Export JPEG")}</button>
          <button type="button" onClick={handleExportPdf} disabled={isExporting} className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 rounded text-xs font-medium shadow-xs cursor-pointer disabled:opacity-50">
            {t("Download PDF")}</button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-3.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              {t("Receipt Particulars")}</h3>

            {recentTransactions.length > 0 && (
              <div className="text-xs">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">{t("Load From Fee Transaction Ledger")}</label>
                <select
                  value=""
                  onChange={(e: any) => {
                    const tx = recentTransactions.find((p: any) => String(p.id) === e.target.value);
                    if (tx) {
                      setReceiptNo(tx.receipt_no || tx.transaction_id || tx.invoice_no || `REC-${tx.id}`);
                      setStudentName(tx.student_name || tx.payer_name || studentName);
                      setRegNo(tx.registration_no || tx.student_unique_id || regNo);
                      setTotalAmount(String(tx.total_amount ?? tx.amount ?? ''));
                      setPaidAmount(String(tx.paid_amount ?? tx.amount ?? ''));
                      setDiscount(String(tx.discount_amount ?? '0.00'));
                      setPaymentMethod(tx.payment_method || tx.gateway_code || 'Online / Counter');
                      if (tx.paid_at || tx.payment_date || tx.created_at) {
                        setPaymentDate(new Date(tx.paid_at || tx.payment_date || tx.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }));
                      }
                    }
                  }}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="">-- Select Paid Ledger Record ({recentTransactions.length}) --</option>
                  {recentTransactions.map((tx: any) => (
                    <option key={tx.id} value={String(tx.id)}>
                      #{tx.transaction_id || tx.id} · {tx.student_name || tx.payer_name || 'Student'} · {tx.amount ?? tx.paid_amount ?? 0} ({tx.status})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {students.length > 0 && (
              <div className="text-xs">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">{t("Select Student")}</label>
                <select value={selectedStudentId} onChange={(e: any) => handleStudentChange(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="">{"-- "}{t("Custom / Manual Entry")}{" --"}</option>
                  {students.map((s: any) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.name} ({s.registration_no || s.student_unique_id || `#${s.id}`})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">{t("Receipt No")}</label>
                <input type="text" value={receiptNo} onChange={(e: any) => setReceiptNo(e.target.value)} className="w-full font-mono text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"/>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">{t("Payment Date")}</label>
                <input type="text" value={paymentDate} onChange={(e: any) => setPaymentDate(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"/>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">{t("Student Name")}</label>
                <input type="text" value={studentName} onChange={(e: any) => setStudentName(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"/>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">{t("Reg No")}</label>
                <input type="text" value={regNo} onChange={(e: any) => setRegNo(e.target.value)} className="w-full font-mono text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"/>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">{t("Class / Section")}</label>
                <input type="text" value={className} onChange={(e: any) => setClassName(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"/>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">{t("Fee Term / Month")}</label>
                <input type="text" value={feeMonth} onChange={(e: any) => setFeeMonth(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"/>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">{t("Total Payable")}</label>
                <input type="text" value={totalAmount} onChange={(e: any) => setTotalAmount(e.target.value)} className="w-full font-mono text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"/>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">{t("Amount Paid")}</label>
                <input type="text" value={paidAmount} placeholder="0.00" onChange={(e: any) => setPaidAmount(e.target.value)} className="w-full font-mono font-bold text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-secondary-dark dark:text-secondary-light"/>
              </div>
            </div>

            <div className="text-xs">
              <label className="block text-[11px] font-medium text-slate-500 mb-1">{t("Payment Method")}</label>
              <input type="text" value={paymentMethod} onChange={(e: any) => setPaymentMethod(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"/>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="w-full bg-slate-100 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800 overflow-auto flex justify-center">
            {compiled ? (<div ref={printDocRef} className="bg-white shadow-xl text-slate-900" style={{
                width: '595px',
                minHeight: '419px',
                boxSizing: 'border-box',
            }}>
                <DocumentTemplateRenderer template={activeTemplate} replacements={compiled.replacements} />
              </div>) : (<div className="p-16 flex justify-center items-center">
                <div className="loader loader-md"/>
              </div>)}
          </div>
        </div>
      </div>
    </div>);
}

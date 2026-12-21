'use client';
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function VerifyIDCardPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useTenantWebsite();
    const [queryStr, setQueryStr] = useState<any>('');
    const [loading, setLoading] = useState<any>(false);
    const [result, setResult] = useState<any>(null);
    const [errorMsg, setErrorMsg] = useState<any>('');
    const [searched, setSearched] = useState<any>(false);
    const handleVerify = async (e: any) => {
        e.preventDefault();
        if (!queryStr.trim())
            return;
        setLoading(true);
        setErrorMsg('');
        setResult(null);
        setSearched(true);
        try {
            const endpoint = getApiEndpoint(`home/public/verify/id-card?q=${encodeURIComponent(queryStr.trim())}`);
            const res = await fetch(endpoint);
            const data = await res.json();
            if (res.ok && data.success) {
                setResult(data.paylod?.idCard || data.idCard || data.payload?.idCard);
            }
            else {
                setErrorMsg(data.error || 'Verification failed. Please check the ID Card Number or Registration Number.');
            }
        }
        catch (err: any) {
            setErrorMsg('A network error occurred while verifying the student ID card.');
        }
        finally {
            setLoading(false);
        }
    };
    return (<div className="w-full min-h-[75vh] py-10 md:py-12 px-4 sm:px-6 lg:px-8 bg-bg-subtle bg-surface transition-colors overflow-hidden">
      <div className="max-w-3xl mx-auto space-y-8">

        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="border-b border-border pb-6">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] uppercase font-bold text-primary tracking-widest block">
              {t("Identity Services")}</span>
            <span className="text-xs text-fg-subtle">{t("&bull; Card Registry")}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-normal text-fg tracking-tight">
            {t("Student ID Card Verification")}</h1>
          <p className="text-xs sm:text-sm text-fg-muted text-fg-subtle mt-2 max-w-xl leading-relaxed">
            {t("Authenticate officially issued student identification credentials using the card reference number or student registration number.")}</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.1 }} className="bg-surface/80 bg-surface backdrop-blur-sm border border-border rounded-3xl p-6 sm:p-8">
          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label htmlFor="queryStr" className="block text-xs font-semibold text-fg-muted uppercase tracking-wider mb-2">
                {t("ID Card Number or Registration Number")}{" *"}</label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input id="queryStr" type="text" value={queryStr} onChange={(e: any) => setQueryStr(e.target.value)} className="input-style flex-1 px-4 py-2.5 text-xs sm:text-sm" required/>
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} type="submit" disabled={loading} className="px-6 py-2.5 bg-primary hover:bg-primary-dark text-light rounded-xl text-xs font-semibold hover:shadow-primary/20 transition-all cursor-pointer shrink-0 disabled:opacity-60">
                  {loading ? 'Verifying...' : 'Verify ID Card'}
                </motion.button>
              </div>
            </div>
            <p className="text-[11px] text-fg-subtle">
              {t("Validates credentials issued by")}{' '}{website?.name || 'the institution'} {t("registry authority.")}</p>
          </form>
        </motion.div>

        {searched && errorMsg && (<div className="bg-secondary/5 dark:bg-secondary/10 border border-secondary/20 text-secondary-dark dark:text-secondary-light p-4 rounded-2xl text-xs font-medium">
            <span className="font-semibold mr-1.5">{"["}{t("Notice")}{"]"}</span>
            {errorMsg}
          </div>)}

        {result && (<motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }} className="bg-surface/80 bg-surface backdrop-blur-sm border border-border rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
              <div>

                <h2 className="text-xl font-serif font-medium text-fg mt-1.5">
                  {result.id_card_no || 'Authenticated Card'}
                </h2>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle block">{t("Validity Expiration")}</span>
                <p className="text-xs font-medium text-fg-muted mt-0.5">
                  {result.expiry_date ? new Date(result.expiry_date).toLocaleDateString('en-GB') : 'Perpetual / Ongoing'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">{t("Student Name")}</span>
                <p className="text-sm font-serif font-medium text-fg">{result.student_name || 'N/A'}</p>
              </div>

              <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">{t("Class & Section")}</span>
                <p className="text-sm font-medium text-fg">
                  {result.class_name || 'N/A'} {result.section_name ? `(${result.section_name})` : ''}
                </p>
              </div>

              <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">{t("Roll Number")}</span>
                <p className="text-xs font-medium text-fg">{result.roll || 'N/A'}</p>
              </div>

              <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">{t("Registration Number")}</span>
                <p className="text-xs font-medium font-mono text-fg">{result.registration_number || 'N/A'}</p>
              </div>
            </div>

            <div className="text-[11px] text-fg-subtle text-center border-t border-border pt-4">
              {t("Official active identity credential authenticated by")}{' '}{website?.name || 'institution'} {t("registrar records.")}</div>
          </motion.div>)}
      </div>
    </div>);
}

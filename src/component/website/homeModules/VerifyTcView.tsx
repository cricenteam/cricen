'use client';
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function VerifyTCPage() {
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
            const endpoint = getApiEndpoint(`home/public/verify/tc?q=${encodeURIComponent(queryStr.trim())}`);
            const res = await fetch(endpoint);
            const data = await res.json();
            if (res.ok && data.success) {
                setResult(data.paylod?.certificate || data.certificate || data.payload?.certificate);
            }
            else {
                setErrorMsg(data.error || 'Verification failed. Please check the Transfer Certificate Number or Registration Number.');
            }
        }
        catch (err: any) {
            setErrorMsg('A network error occurred while verifying the Transfer Certificate.');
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
              {t("Registrar Archive")}</span>
            <span className="text-xs text-fg-subtle">{t("&bull; Transfer Records")}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-normal text-fg tracking-tight">
            {t("Transfer Certificate (TC) Verification")}</h1>
          <p className="text-xs sm:text-sm text-fg-muted text-fg-subtle mt-2 max-w-xl leading-relaxed">
            {t("Verify the authenticity of an officially issued Transfer Certificate by entering the TC Reference Number or Student Registration Number.")}</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }} className="bg-surface/80 bg-surface backdrop-blur-sm border border-border rounded-3xl p-6 sm:p-8">
          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label htmlFor="queryStr" className="block text-xs font-semibold text-fg-muted uppercase tracking-wider mb-2">
                {t("TC Reference Number or Registration Number")}{" *"}</label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input id="queryStr" type="text" value={queryStr} onChange={(e: any) => setQueryStr(e.target.value)} className="input-style flex-1 px-4 py-2.5 text-xs sm:text-sm" required/>
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} type="submit" disabled={loading} className="px-6 py-2.5 bg-primary hover:bg-primary-dark text-light rounded-xl text-xs font-semibold hover:shadow-primary/20 transition-all cursor-pointer shrink-0 disabled:opacity-60">
                  {loading ? 'Verifying...' : 'Verify Certificate'}
                </motion.button>
              </div>
            </div>
            <p className="text-[11px] text-fg-subtle">
              {t("Validates certificates authorized by")}{' '}{website?.name || 'the institution'} {t("administration.")}</p>
          </form>
        </motion.div>

        {searched && errorMsg && (<motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-secondary/5 dark:bg-secondary/10 border border-secondary/20 text-secondary-dark dark:text-secondary-light p-4 rounded-2xl text-xs font-medium">
            <span className="font-semibold mr-1.5">{"["}{t("Notice")}{"]"}</span>
            {errorMsg}
          </motion.div>)}

        {result && (<motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }} className="bg-surface/80 bg-surface backdrop-blur-sm border border-border rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
              <div>

                <h2 className="text-xl font-serif font-medium text-fg mt-1.5">
                  {result.tc_number || 'Transfer Certificate'}
                </h2>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle block">{t("Issue Date")}</span>
                <p className="text-xs font-medium text-fg-muted mt-0.5">
                  {result.issue_date ? new Date(result.issue_date).toLocaleDateString('en-GB') : 'N/A'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">{t("Student Name")}</span>
                <p className="text-sm font-serif font-medium text-fg">{result.student_name || 'N/A'}</p>
              </div>

              <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">{t("Registration Number")}</span>
                <p className="text-sm font-medium font-mono text-fg">{result.registration_number || 'N/A'}</p>
              </div>

              <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">{t("Last Class Attended")}</span>
                <p className="text-xs font-medium text-fg">{result.last_class_attended || 'N/A'}</p>
              </div>

              <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">{t("Promoted Status")}</span>
                <p className="text-xs font-medium text-fg">{result.promoted_to_class || 'Promoted'}</p>
              </div>

              <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">{t("Reason for Leaving")}</span>
                <p className="text-xs font-medium text-fg">{result.reason_for_leaving || 'Transfer / Personal'}</p>
              </div>

              <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">{t("Destination School")}</span>
                <p className="text-xs font-medium text-fg">{result.destination_school || 'Not Specified'}</p>
              </div>
            </div>

            <div className="text-[11px] text-fg-subtle text-center border-t border-border pt-4">
              {t("Official record authenticated by institutional administration archive.")}</div>
          </motion.div>)}
      </div>
    </div>);
}

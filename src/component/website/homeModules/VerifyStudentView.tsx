'use client';
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function VerifyStudentPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useTenantWebsite();
    const [regNumber, setRegNumber] = useState<any>('');
    const [student, setStudent] = useState<any>(null);
    const [searched, setSearched] = useState<any>(false);
    const [loading, setLoading] = useState<any>(false);
    const handleVerify = async (e: any) => {
        e.preventDefault();
        if (!regNumber.trim()) {
            toast.error('Please enter a student registration number.');
            return;
        }
        setLoading(true);
        setStudent(null);
        setSearched(false);
        try {
            const endpoint = getApiEndpoint(`home/verify-student?reg=${encodeURIComponent(regNumber.trim())}`);
            const res = await fetch(endpoint);
            const data = await res.json();
            if (res.ok && data.success) {
                setStudent(data.paylod || data.student || data.payload);
            }
            else {
                toast.error(data.error || 'Student verification failed.');
            }
        }
        catch (err: any) {
            toast.error('An error occurred while verifying student record.');
        }
        finally {
            setLoading(false);
            setSearched(true);
        }
    };
    return (<div className="w-full min-h-[75vh] py-10 md:py-12 px-4 sm:px-6 lg:px-8 bg-bg-subtle bg-surface transition-colors overflow-hidden">
      <div className="max-w-3xl mx-auto space-y-8">

        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="border-b border-border pb-6">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] uppercase font-bold text-primary tracking-widest block">
              {t("Registry Archive")}</span>
            <span className="text-xs text-fg-subtle">{t("&bull; Official Database")}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-normal text-fg tracking-tight">
            {t("Student Identity Verification")}</h1>
          <p className="text-xs sm:text-sm text-fg-muted text-fg-subtle mt-2 max-w-xl leading-relaxed">
            {t("Input the official student registration number to verify enrollment status, designated class, and authenticated profile records.")}</p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.1 }} className="bg-surface/80 bg-surface backdrop-blur-sm border border-border rounded-3xl p-6 sm:p-8">
          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label htmlFor="regNumber" className="block text-xs font-semibold text-fg-muted uppercase tracking-wider mb-2">
                {t("Registration / Student ID Number")}{" *"}</label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input id="regNumber" type="text" required value={regNumber} onChange={(e: any) => setRegNumber(e.target.value)} className="input-style flex-1 px-4 py-2.5 text-xs sm:text-sm"/>
                <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} type="submit" disabled={loading} className="px-6 py-2.5 bg-primary hover:bg-primary-dark text-light rounded-xl text-xs font-semibold hover:shadow-primary/20 transition-all cursor-pointer disabled:opacity-60 shrink-0">
                  {loading ? 'Verifying...' : 'Verify Student'}
                </motion.button>
              </div>
            </div>
            <p className="text-[11px] text-fg-subtle">
              {t("Matches active and archived student rosters registered under")}{' '}{website?.name || 'this institution'}.
            </p>
          </form>
        </motion.div>

        {searched && (<div className="bg-surface/80 bg-surface backdrop-blur-sm border border-border rounded-3xl p-6 sm:p-8">
            {student ? (<div className="space-y-6">
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <div className="flex items-center gap-2">

                    <span className="text-xs text-fg-muted font-mono">
                      {student.registration_number || student.reg_no || regNumber}
                    </span>
                  </div>
                  <span className="text-[11px] text-fg-subtle font-medium">{t("Status: Active Registry")}</span>
                </div>

                <div className="flex flex-col sm:flex-row gap-6 items-start">
                  {student.image ? (<img src={student.image} alt={student.name || 'Student photo'} className="w-24 h-24 rounded-2xl object-cover border border-border bg-bg-subtle bg-surface shrink-0"/>) : (<div className="w-24 h-24 rounded-2xl bg-surface-muted bg-surface-hover border border-border flex items-center justify-center text-fg-subtle text-[10px] font-medium text-center p-2 shrink-0">
                      {t("No Photo on File")}</div>)}

                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">
                        {t("Student Full Name")}</span>
                      <p className="text-sm font-serif font-medium text-fg">
                        {student.name || 'N/A'}
                      </p>
                    </div>

                    <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">
                        {t("Class / Grade")}</span>
                      <p className="text-sm font-medium text-fg">
                        {student.class_name || student.class || 'N/A'}
                      </p>
                    </div>

                    <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">
                        {t("Section / Batch")}</span>
                      <p className="text-xs font-medium text-fg-muted">
                        {student.section_name || student.section || 'General'}
                      </p>
                    </div>

                    <div className="p-4 bg-bg-subtle bg-surface-hover border border-border rounded-2xl space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">
                        {t("Enrollment Status")}</span>
                      <p className="text-xs font-medium text-fg-muted">
                        {student.status || 'Active Enrollment'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-border text-[11px] text-fg-subtle flex flex-col sm:flex-row items-center justify-between gap-2">
                  <span>{t("Official record authenticated by institutional administration.")}</span>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-surface-muted bg-surface-hover">{t("Institutional ID")}{":"}{' '}{student.id || 'N/A'}</span>
                </div>
              </div>) : (<div className="py-8 text-center space-y-2">

                <h3 className="font-serif text-base font-medium text-fg mt-2">
                  {t("No Matching Student Record")}</h3>
                <p className="text-xs text-fg-subtle max-w-sm mx-auto leading-relaxed">
                  {t("No verified student enrollment found matching registration credential &ldquo")}{";"}{regNumber}{t("&rdquo;. Please verify the input number with the registrar office.")}</p>
              </div>)}
          </div>)}

      </div>
    </div>);
}

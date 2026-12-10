'use client';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { FiDollarSign, FiSend, FiUsers, FiCalendar, FiAlertCircle, FiCheckCircle, FiLayers, FiClock, FiInfo, FiX, FiRefreshCw, FiCheck, } from 'react-icons/fi';
export default function FeesEducationMakePage() {
    const params: any = useParams();
    const domain = params?.domain || '';
    const [meta, setMeta] = useState<any>({ classes: [], sections: [], sessions: [] });
    const [classFees, setClassFees] = useState<any>([]);
    const [loadingMeta, setLoadingMeta] = useState<any>(true);
    const [loadingFees, setLoadingFees] = useState<any>(false);
    const [previewData, setPreviewData] = useState<any>(null);
    const [previewLoading, setPreviewLoading] = useState<any>(false);
    const [submitting, setSubmitting] = useState<any>(false);
    const [feedback, setFeedback] = useState<any>(null);
    const now = new Date();
    const currentMonthName = now.toLocaleString('en-US', { month: 'long', year: 'numeric' });
    const [formData, setFormData] = useState<any>({
        class_id: '',
        section_id: 'all',
        session_id: '',
        education_fee_id: '',
        month_name: currentMonthName,
        due_date: '',
        custom_amount: '',
        fine_amount: '0',
        notes: '',
    });
    const loadMeta = async () => {
        setLoadingMeta(true);
        try {
            const res = await fetch(`/api/${domain}/fees/education/meta`);
            if (res.ok) {
                const json = await res.json();
                if (json.success) {
                    setMeta({
                        classes: json.classes || [],
                        sections: json.sections || [],
                        sessions: json.sessions || [],
                    });
                    if (json.classes.length > 0) {
                        setFormData((prev: any) => ({
                            ...prev,
                            class_id: json.classes[0].id,
                            session_id: json.sessions[0]?.id || '',
                        }));
                    }
                }
            }
        }
        catch (err: any) {
            console.error('Error loading metadata:', err);
            showFeedback('error', 'Network error loading academic metadata.');
        }
        finally {
            setLoadingMeta(false);
        }
    };
    useEffect(() => {
        loadMeta();
    }, []);
    useEffect(() => {
        if (!formData.class_id) {
            setClassFees([]);
            return;
        }
        const fetchFees = async () => {
            setLoadingFees(true);
            try {
                const res = await fetch(`/api/${domain}/fees/education?class_id=${formData.class_id}&status=active`);
                if (res.ok) {
                    const json = await res.json();
                    if (json.success) {
                        const feesList = json.data || [];
                        setClassFees(feesList);
                        if (feesList.length > 0) {
                            const firstFee = feesList[0];
                            const dueDay = firstFee.due_day_of_month || 10;
                            const defaultDueDate = new Date(now.getFullYear(), now.getMonth(), dueDay).toISOString().split('T')[0];
                            setFormData((prev: any) => ({
                                ...prev,
                                education_fee_id: firstFee.id,
                                custom_amount: firstFee.amount || '',
                                due_date: defaultDueDate,
                            }));
                        }
                        else {
                            setFormData((prev: any) => ({
                                ...prev,
                                education_fee_id: '',
                                custom_amount: '',
                            }));
                        }
                    }
                }
            }
            catch (err: any) {
                console.error('Error loading class fees:', err);
            }
            finally {
                setLoadingFees(false);
            }
        };
        fetchFees();
    }, [formData.class_id]);
    const handleFeeSelect = (feeId: any) => {
        const selected = classFees.find((f: any) => String(f.id) === String(feeId));
        if (selected) {
            const dueDay = selected.due_day_of_month || 10;
            const defaultDueDate = new Date(now.getFullYear(), now.getMonth(), dueDay).toISOString().split('T')[0];
            setFormData((prev: any) => ({
                ...prev,
                education_fee_id: selected.id,
                custom_amount: selected.amount,
                due_date: defaultDueDate,
            }));
        }
        else {
            setFormData((prev: any) => ({
                ...prev,
                education_fee_id: feeId,
            }));
        }
    };
    useEffect(() => {
        if (!formData.class_id) {
            setPreviewData(null);
            return;
        }
        const timer = setTimeout(async () => {
            setPreviewLoading(true);
            try {
                const qParams = new URLSearchParams({
                    class_id: formData.class_id,
                    section_id: formData.section_id || 'all',
                    education_fee_id: formData.education_fee_id || '',
                    month_name: formData.month_name || '',
                });
                const res = await fetch(`/api/${domain}/fees/education/make-due?${qParams.toString()}`);
                if (res.ok) {
                    const json = await res.json();
                    if (json.success) {
                        setPreviewData(json);
                    }
                }
            }
            catch (err: any) {
                console.error('Error previewing students:', err);
            }
            finally {
                setPreviewLoading(false);
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [formData.class_id, formData.section_id, formData.education_fee_id, formData.month_name]);
    const showFeedback = (type: any, message: any) => {
        setFeedback({ type, message });
        setTimeout(() => setFeedback(null), 5000);
    };
    const handleMakeDueSubmit = async (e: any) => {
        e.preventDefault();
        if (!formData.class_id) {
            showFeedback('error', 'Please select an academic class.');
            return;
        }
        if (!formData.education_fee_id) {
            showFeedback('error', 'Please select a configured education fee structure.');
            return;
        }
        if (!formData.month_name.trim()) {
            showFeedback('error', 'Please specify a billing month / period name.');
            return;
        }
        const countToGenerate = previewData?.eligibleStudentsCount || 0;
        if (countToGenerate === 0 && previewData?.existingDuesCount > 0) {
            showFeedback('error', `All students in this class already have dues generated for "${formData.month_name}".`);
            return;
        }
        const confirmMsg = `Are you sure you want to generate due fee invoices for ${countToGenerate} eligible students of ${meta.classes.find((c: any) => String(c.id) === String(formData.class_id))?.class_name || 'this class'} for "${formData.month_name}"?`;
        if (!true)
            return;
        setSubmitting(true);
        try {
            const res = await fetch(`/api/${domain}/fees/education/make-due`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });
            const resJson = await res.json();
            if (res.ok && resJson.success) {
                showFeedback('success', resJson.message || `Successfully created ${resJson.createdCount} student fee invoices!`);
                setPreviewData((prev: any) => prev ? { ...prev, eligibleStudentsCount: 0, existingDuesCount: prev.totalStudents } : null);
            }
            else {
                showFeedback('error', resJson.error || 'Failed to generate fee dues.');
            }
        }
        catch (err: any) {
            console.error('Error making dues:', err);
            showFeedback('error', 'Network error occurred while generating student dues.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const filteredSections = meta.sections.filter((sec: any) => String(sec.class_id) === String(formData.class_id));
    return (<div className="w-full space-y-4">
      {feedback && (<div className={`px-3.5 py-2.5 rounded-lg border flex items-center justify-between text-xs font-semibold ${feedback.type === 'success'
                ? 'bg-primary/10 text-primary border-primary/30'
                : 'bg-secondary/10 text-secondary border-secondary/30'}`}>
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (<FiCheckCircle className="text-sm"/>) : (<FiAlertCircle className="text-sm"/>)}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <FiX />
          </button>
        </div>)}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <FiSend className="text-primary"/> Make Due Education Fees
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Dispatch monthly or term fee dues in batch for all enrolled students of a selected class.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <FiDollarSign className="text-primary"/> Due Billing Configuration
          </h2>

          <form onSubmit={handleMakeDueSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Academic Class <span className="text-secondary">*</span>
                </label>
                <select value={formData.class_id} onChange={(e: any) => setFormData({ ...formData, class_id: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary" required>
                  <option value="">Select Academic Class</option>
                  {meta.classes.map((c: any) => (<option key={c.id} value={c.id}>
                      {c.class_name}
                    </option>))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Class Section (Optional)
                </label>
                <select value={formData.section_id} onChange={(e: any) => setFormData({ ...formData, section_id: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary">
                  <option value="all">All Sections (Entire Class)</option>
                  {filteredSections.map((s: any) => (<option key={s.id} value={s.id}>
                      {s.section_name}
                    </option>))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Configured Education Fee <span className="text-secondary">*</span>
                </label>
                {loadingFees ? (<div className="py-2 flex items-center">
                    <div className="loader loader-sm"/>
                  </div>) : classFees.length === 0 ? (<div className="p-2.5 rounded-lg bg-secondary/10 border border-secondary/30 text-secondary text-xs flex items-center gap-2">
                    <FiAlertCircle className="shrink-0"/>
                    <span>No active fees configured for this class. Go to "Configure Fees" to create one.</span>
                  </div>) : (<select value={formData.education_fee_id} onChange={(e: any) => handleFeeSelect(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary" required>
                    {classFees.map((f: any) => (<option key={f.id} value={f.id}>
                        {f.fee_title} (৳{parseFloat(f.amount).toFixed(2)} - {f.frequency})
                      </option>))}
                  </select>)}
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Billing Month / Cycle <span className="text-secondary">*</span>
                </label>
                <input type="text" value={formData.month_name} onChange={(e: any) => setFormData({ ...formData, month_name: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary" required/>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Due Amount (৳)
                </label>
                <input type="number" step="0.01" min="0" value={formData.custom_amount} onChange={(e: any) => setFormData({ ...formData, custom_amount: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary" required/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Late Fine (৳)
                </label>
                <input type="number" step="0.01" min="0" value={formData.fine_amount} onChange={(e: any) => setFormData({ ...formData, fine_amount: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Payment Due Date
                </label>
                <input type="date" value={formData.due_date} onChange={(e: any) => setFormData({ ...formData, due_date: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"/>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Dispatch Remarks / Invoice Notes
              </label>
              <textarea rows={2} value={formData.notes} onChange={(e: any) => setFormData({ ...formData, notes: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary"></textarea>
            </div>

            <div className="pt-2">
              <button type="submit" disabled={submitting || classFees.length === 0 || (previewData?.eligibleStudentsCount || 0) === 0} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
                {submitting ? (<div className="loader loader-sm loader-white"/>) : (<>
                    <FiSend className="text-sm"/>
                    <span>Make Due Fees for {previewData?.eligibleStudentsCount || 0} Students</span>
                  </>)}
              </button>
            </div>
          </form>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <FiUsers className="text-primary"/> Eligibility Preview
            </h3>

            {previewLoading ? (<TenantLoader fullScreen={false} size="sm"/>) : previewData ? (<div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-primary/5 border border-primary/20">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                    Total Enrolled Students
                  </span>
                  <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
                    {previewData.totalStudents}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-secondary/10 border border-secondary/20">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block">
                    Already Due for This Month
                  </span>
                  <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
                    {previewData.existingDuesCount}
                  </span>
                  <span className="text-[11px] text-secondary block">
                    Will be skipped to prevent double-billing.
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-primary/10 border border-primary/25">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                    Ready to Generate
                  </span>
                  <span className="text-xl font-bold text-primary font-mono">
                    {previewData.eligibleStudentsCount}
                  </span>
                </div>

                {previewData.sampleStudents && previewData.sampleStudents.length > 0 && (<div className="pt-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Sample Candidates:</p>
                    <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                      {previewData.sampleStudents.map((st: any) => (<div key={st.id} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs flex items-center justify-between">
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                              {st.name || 'Student'}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">Reg: {st.registration_no}</span>
                          </div>
                          <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                            Roll {st.roll_no || '—'}
                          </span>
                        </div>))}
                    </div>
                  </div>)}
              </div>) : (<p className="text-xs text-slate-400 py-6 text-center">Select a class to preview student counts.</p>)}
          </div>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-[11px] flex items-start gap-2">
            <FiInfo className="text-primary mt-0.5 shrink-0"/>
            <span>
              Unique invoice numbers are automatically assigned. Students can immediately view dues and pay from their portal.
            </span>
          </div>
        </div>
      </div>
    </div>);
}

'use client';
import React, { useEffect, useState, useRef } from 'react';
import { toast } from 'react-hot-toast';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { exportElementAsJpeg, exportElementAsPdf } from 'src/lib/export/documentExporter';
import useTranslation from 'next-translate/useTranslation';
const StudentTestimonialPage = () => {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useTenantWebsite();
    const [student, setStudent] = useState<any>(null);
    const [testimonial, setTestimonial] = useState<any>(null);
    const [testimonials, setTestimonials] = useState<any>([]);
    const [template, setTemplate] = useState<any>(null);
    const [isProvided, setIsProvided] = useState<any>(false);
    const [loading, setLoading] = useState<any>(true);
    const [modalOpen, setModalOpen] = useState<any>(false);
    const [certificateType, setCertificateType] = useState<any>('Character Certificate');
    const [purpose, setPurpose] = useState<any>('');
    const [passingYear, setPassingYear] = useState<any>('');
    const [gpa, setGpa] = useState<any>('');
    const [submitting, setSubmitting] = useState<any>(false);
    const [isExporting, setIsExporting] = useState<any>(false);
    const [feedback, setFeedback] = useState<any>(null);
    const docRef = useRef<any>(null);
    const fetchTestimonials = async () => {
        try {
            const res = await fetch(getApiEndpoint('student/testimonial'));
            if (res.ok) {
                const data = await res.json();
                const payload = data.payload || data || {};
                setStudent(payload.student || data.student || null);
                setTestimonial(payload.testimonial || data.testimonial || null);
                setTestimonials(payload.testimonials || data.testimonials || []);
                setTemplate(payload.template || data.template || null);
                setIsProvided(Boolean(payload.isProvided ?? data.isProvided));
            }
        }
        catch (error: any) {
            console.error('Error fetching testimonials:', error);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchTestimonials();
    }, [getApiEndpoint]);
    const handleApplySubmit = async (e: any) => {
        e.preventDefault();
        if (!purpose.trim()) {
            setFeedback({ type: 'error', text: 'Please enter the purpose of certificate application.' });
            return;
        }
        setSubmitting(true);
        setFeedback(null);
        try {
            const res = await fetch(getApiEndpoint('student/testimonial'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    certificate_type: certificateType,
                    purpose,
                    passing_year: passingYear,
                    gpa
                })
            });
            const resData = await res.json();
            if (res.ok && resData.success) {
                setFeedback({ type: 'success', text: resData.message || 'Application submitted successfully!' });
                setPurpose('');
                setPassingYear('');
                setGpa('');
                setModalOpen(false);
                fetchTestimonials();
            }
            else {
                setFeedback({ type: 'error', text: resData.error || 'Failed to submit application.' });
            }
        }
        catch {
            setFeedback({ type: 'error', text: 'Network error submitting certificate application.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    const getStatusBadge = (status: any) => {
        const norm = (status || 'pending').toLowerCase();
        switch (norm) {
            case 'approved':
            case 'issued':
                return (<span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30 uppercase tracking-wider">
            {t("Approved & Issued")}</span>);
            case 'rejected':
                return (<span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/15 text-primary-dark dark:text-primary-light border border-primary/30 uppercase tracking-wider">
            {t("Rejected")}</span>);
            default:
                return (<span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 uppercase tracking-wider">
            {t("Pending Review")}</span>);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>

          <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
            {t("Institutional Certificates & Testimonials")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Apply online for official character testimonials, transfer certificates, or print approved credentials.")}</p>
        </div>

        <button type="button" onClick={() => {
            setFeedback(null);
            setModalOpen(true);
        }} className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium shadow-xs transition-colors cursor-pointer self-start sm:self-auto">
          {t("Apply for New Certificate")}</button>
      </div>

      {feedback && (<div className={`p-3 rounded-md text-xs font-medium flex items-center justify-between ${feedback.type === 'error'
                ? 'bg-primary/10 text-primary-dark border border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'
                : 'bg-secondary/10 text-secondary-dark border border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'}`}>
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer text-slate-500 hover:text-slate-800 text-xs font-semibold">
            {t("Dismiss")}</button>
        </div>)}

      {student && (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-md bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-semibold text-sm shrink-0">
              {student.name ? student.name.charAt(0).toUpperCase() : 'S'}
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">{student.name}</h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <span>{t("Reg")}{":"}{' '}<strong className="font-mono font-medium text-slate-700 dark:text-slate-300">{student.registration_number}</strong></span>
                <span>•</span>
                <span>{t("Class")}{":"}{' '}<strong className="font-medium text-slate-700 dark:text-slate-300">{student.class_name} {student.section_name ? `(${student.section_name})` : ''}</strong></span>
                <span>•</span>
                <span>{t("Roll")}{":"}{' '}<strong className="font-medium text-slate-700 dark:text-slate-300">{student.roll || 'N/A'}</strong></span>
              </div>
            </div>
          </div>

          <div>
            {isProvided ? (<span className="px-2.5 py-1 rounded bg-secondary/10 text-secondary-dark border border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30 text-[10px] font-semibold uppercase tracking-wider">
                {t("Testimonial Issued")}</span>) : (<span className="px-2.5 py-1 rounded bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/30 text-[10px] font-semibold uppercase tracking-wider">
                {t("Pending Approval")}</span>)}
          </div>
        </div>)}

      {isProvided && testimonial && (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{t("Official Certificate Number")}</span>
              <p className="text-sm font-semibold text-slate-900 dark:text-white font-mono mt-0.5">{testimonial.testimonial_no}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300 font-mono mr-2">
                {testimonial.issue_date ? new Date(testimonial.issue_date).toLocaleDateString('en-GB') : 'Official Issue'}
              </span>
              {template && (
                <>
                  <button type="button" disabled={isExporting} onClick={async () => {
                    if (!docRef.current) return;
                    setIsExporting(true);
                    toast.loading('Exporting JPEG...', { id: 'tm-exp' });
                    try {
                      await exportElementAsJpeg(docRef.current, `Testimonial_${testimonial.testimonial_no}`);
                      toast.success('Testimonial JPEG downloaded!', { id: 'tm-exp' });
                    } catch {
                      toast.error('Failed to export JPEG.', { id: 'tm-exp' });
                    } finally {
                      setIsExporting(false);
                    }
                  }} className="px-3 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                    {t("Download JPEG")}</button>
                  <button type="button" disabled={isExporting} onClick={async () => {
                    if (!docRef.current) return;
                    setIsExporting(true);
                    toast.loading('Generating PDF...', { id: 'tm-exp' });
                    try {
                      await exportElementAsPdf(docRef.current, `Testimonial_${testimonial.testimonial_no}`, { widthMm: 210, heightMm: 297 });
                      toast.success('Testimonial PDF downloaded!', { id: 'tm-exp' });
                    } catch {
                      toast.error('Failed to export PDF.', { id: 'tm-exp' });
                    } finally {
                      setIsExporting(false);
                    }
                  }} className="px-3 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                    {t("Download PDF")}</button>
                </>
              )}
              <button type="button" onClick={() => window.print()} className="px-3.5 py-1 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium shadow-xs transition-colors cursor-pointer">
                {t("Print Testimonial")}</button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 rounded-md space-y-0.5">
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{t("Academic Character Evaluation")}</span>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{testimonial.academic_character || 'Very Good'}</p>
            </div>
            <div className="p-3 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 rounded-md space-y-0.5">
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{t("General Campus Conduct")}</span>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{testimonial.conduct || 'Exemplary'}</p>
            </div>
          </div>

          {testimonial.remarks && (<div className="p-3 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 rounded-md space-y-0.5">
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{t("Registrar Remarks")}</span>
              <p className="text-xs text-slate-700 dark:text-slate-300 italic">{testimonial.remarks}</p>
            </div>)}

          {template && (
            <div className="w-full flex justify-center overflow-x-auto p-4 bg-slate-50 dark:bg-slate-950/60 rounded-md border border-slate-100 dark:border-slate-800">
              <div ref={docRef} className="bg-white text-slate-900 shadow-xs border border-slate-200 rounded p-4 max-w-3xl w-full">
                <DocumentTemplateRenderer
                  template={template}
                  replacements={{
                    '{{testimonial_no}}': testimonial.testimonial_no,
                    '{{student_name}}': student?.name || 'Student Name',
                    '{{father_name}}': testimonial.father_name || student?.father_name || 'N/A',
                    '{{mother_name}}': testimonial.mother_name || student?.mother_name || 'N/A',
                    '{{registration_no}}': student?.registration_no || student?.registration_number || 'REG-0001',
                    '{{examination_name}}': testimonial.examination_name || 'Secondary School Examination',
                    '{{passing_year}}': testimonial.passing_year || new Date().getFullYear().toString(),
                    '{{gpa}}': testimonial.gpa || 'Passed',
                    '{{session_name}}': testimonial.session_name || student?.session_name || '',
                    '{{conduct}}': testimonial.conduct || 'Exemplary',
                    '{{issue_date}}': testimonial.issue_date ? new Date(testimonial.issue_date).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB'),
                    '{{school_name}}': website?.name || 'Educational Institution',
                    '{{institution_name}}': website?.name || 'Educational Institution',
                    '{{school_address}}': website?.address || '',
                    '{{institution_address}}': website?.address || '',
                    '{{institution_logo}}': website?.logo_url || website?.logo || '',
                  }}
                  className="w-full"
                />
              </div>
            </div>
          )}
        </div>)}

      <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
        <div className="p-3 sm:p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">{t("Certificate Application History")}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t("Tracking status of submitted requests")}</p>
          </div>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
            {t("Total")}{":"}{' '}{testimonials.length}
          </span>
        </div>

        {testimonials.length === 0 ? (<div className="text-center py-10 text-slate-400 font-medium text-xs">
            {t("No certificate applications have been submitted yet. Click &ldquo;Apply for New Certificate&rdquo; above to begin.")}</div>) : (<div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
                <tr>
                  <th className="py-2.5 px-3">{t("Ref ID")}</th>
                  <th className="py-2.5 px-3">{t("Certificate Type")}</th>
                  <th className="py-2.5 px-3">{t("Purpose")}</th>
                  <th className="py-2.5 px-3">{t("Applied Date")}</th>
                  <th className="py-2.5 px-3 text-center">{t("Status")}</th>
                  <th className="py-2.5 px-3 text-right">{t("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {testimonials.map((item: any) => {
                const isApproved = item.status === 'approved' || item.status === 'issued';
                const appDate = item.created_at ? new Date(item.created_at).toLocaleDateString('en-GB') : 'N/A';
                return (<tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-medium text-slate-600 dark:text-slate-400">
                        #{item.id}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                        {item.certificate_type || 'Character Certificate'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                        {item.purpose}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap font-mono">
                        {appDate}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {getStatusBadge(item.status)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {isApproved ? (<button type="button" onClick={() => {
                            setTestimonial({
                              ...item,
                              testimonial_no: item.testimonial_no || item.certificate_number || `TEST-${String(item.id).padStart(6, '0')}`,
                            });
                            setIsProvided(true);
                          }} className="px-2.5 py-1 rounded bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 text-xs font-medium transition-colors cursor-pointer">
                            {t("Preview")}</button>) : (<span className="text-slate-400 text-[11px] italic">{t("Processing")}</span>)}
                      </td>
                    </tr>);
            })}
              </tbody>
            </table>
          </div>)}
      </div>

      {modalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-md max-w-lg w-full p-5 shadow-lg border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white">{t("Apply for Institutional Certificate")}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="px-2 py-0.5 rounded text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                {t("Close")}</button>
            </div>

            <form onSubmit={handleApplySubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  {t("Certificate Type")}{" *"}</label>
                <select value={certificateType} onChange={(e: any) => setCertificateType(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
                  <option value="Character Certificate">{t("Character Certificate")}</option>
                  <option value="Academic Testimonial">{t("Academic Testimonial")}</option>
                  <option value="Transfer Certificate (TC)">Transfer Certificate (TC)</option>
                  <option value="Bonafide Student Certificate">{t("Bonafide Student Certificate")}</option>
                  <option value="Course Completion Certificate">{t("Course Completion Certificate")}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  {t("Application Purpose")}{" *"}</label>
                <textarea rows={3} required value={purpose} onChange={(e: any) => setPurpose(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Passing Year (Optional)
                  </label>
                  <input type="text" value={passingYear} onChange={(e: any) => setPassingYear(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary font-mono"/>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    GPA / Score (Optional)
                  </label>
                  <input type="text" placeholder="e.g. 5.00 (A+)" value={gpa} onChange={(e: any) => setGpa(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary font-mono"/>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-4 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium transition-colors shadow-xs cursor-pointer disabled:opacity-50">
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>)}
    </div>);
};
export default StudentTestimonialPage;

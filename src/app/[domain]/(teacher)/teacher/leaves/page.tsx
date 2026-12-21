'use client';
import React, { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { FiCalendar, FiPlus, FiCheck, FiX, FiClock } from 'react-icons/fi';
import TiptapEditor from 'src/component/helper/TiptapEditor';
import RichTextDisplay from 'src/component/helper/RichTextDisplay';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
const LeavesPage = () => {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [applications, setApplications] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [reloadTrigger, setReloadTrigger] = useState<any>(0);
    const [type, setType] = useState<any>('');
    const [startDate, setStartDate] = useState<any>('');
    const [endDate, setEndDate] = useState<any>('');
    const [reason, setReason] = useState<any>('');
    const [submitting, setSubmitting] = useState<any>(false);
    const [showModal, setShowModal] = useState<any>(false);
    useEffect(() => {
        const fetchLeaves = async () => {
            try {
                const res = await fetch(getApiEndpoint('teacher/leaves'));
                if (res.ok) {
                    const data = await res.json();
                    setApplications(data.paylod.applications || []);
                }
            }
            catch (err: any) {
                console.error('Failed to load leave history:', err);
            }
            finally {
                setLoading(false);
            }
        };
        fetchLeaves();
    }, [reloadTrigger]);
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        const cleanReason = reason.replace(/<[^>]*>/g, '').trim();
        if (!type || !startDate || !endDate || !cleanReason) {
            toast.error('Please fill in all fields.');
            return;
        }
        setSubmitting(true);
        try {
            const res = await fetch(getApiEndpoint('teacher/leaves'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type, start_date: startDate, end_date: endDate, reason })
            });
            if (res.ok) {
                toast.success('Leave application submitted!');
                setType('');
                setStartDate('');
                setEndDate('');
                setReason('');
                setShowModal(false);
                setReloadTrigger((p: any) => p + 1);
            }
            else {
                const err = await res.json();
                toast.error(err.error || 'Failed to submit.');
            }
        }
        catch {
            toast.error('An error occurred.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const statusBadge = (status: any) => {
        if (status === 'Approved')
            return <span className="magic-pill-secondary text-[10px]"><FiCheck className="text-[9px]"/> {t("Approved")}</span>;
        if (status === 'Rejected')
            return <span className="magic-pill-primary text-[10px]"><FiX className="text-[9px]"/> {t("Rejected")}</span>;
        return <span className="magic-pill text-[10px]"><FiClock className="text-[9px]"/> {t("Pending")}</span>;
    };
    return (<div className="w-full space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg flex items-center gap-2">
            <FiCalendar className="text-primary"/> {t("Leave Applications")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">{t("Apply for leaves and monitor your application status.")}</p>
        </div>
        <button onClick={() => setShowModal(true)} className="magic-btn-primary text-xs">
          <FiPlus /> {t("Apply Leave")}</button>
      </div>

      <div className="magic-card overflow-hidden">
        {loading ? (<div className="py-12 flex justify-center items-center">
            <div className="loader loader-sm"/>
          </div>) : applications.length === 0 ? (<div className="py-10 text-center text-xs text-fg-muted">{t("No leave applications submitted yet.")}</div>) : (<div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-surface-muted border-b border-border text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">
                  <th className="px-4 py-2.5">{t("Applied")}</th>
                  <th className="px-4 py-2.5">{t("Type")}</th>
                  <th className="px-4 py-2.5">{t("Duration")}</th>
                  <th className="px-4 py-2.5">{t("Status")}</th>
                  <th className="px-4 py-2.5">{t("Reason")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {applications.map((app: any) => (<tr key={app.id} className="hover:bg-surface-hover transition-colors">
                    <td className="px-4 py-2.5 text-fg-subtle font-mono text-[11px] tabular-nums">
                      {new Date(app.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-fg">{app.type}</td>
                    <td className="px-4 py-2.5 text-fg-muted tabular-nums">
                      {new Date(app.start_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })} – {new Date(app.end_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-2.5">{statusBadge(app.status)}</td>
                    <td className="px-4 py-2.5 text-fg-muted max-w-xs">
                      <RichTextDisplay html={app.reason} className="line-clamp-2 text-xs"/>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
      </div>

      {showModal && (<div className="fixed inset-0 bg-dark/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="magic-card p-5 w-full max-w-lg flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-sm font-semibold tracking-tight text-fg">{t("New Leave Application")}</h2>
              <button onClick={() => setShowModal(false)} className="p-1 text-fg-subtle hover:text-fg rounded-md cursor-pointer">
                <FiX />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Leave Type")}</label>
                <select value={type} onChange={(e: any) => setType(e.target.value)} required className="input-style w-full text-xs font-medium">
                  <option value="">{"-- "}{t("Choose Type")}{" --"}</option>
                  <option>{t("Casual Leave")}</option>
                  <option>{t("Medical/Sick Leave")}</option>
                  <option>{t("Maternity/Paternity Leave")}</option>
                  <option>{t("Duty Leave")}</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Start Date")}</label>
                  <input type="date" value={startDate} onChange={(e: any) => setStartDate(e.target.value)} required className="input-style w-full text-xs font-medium"/>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{t("End Date")}</label>
                  <input type="date" value={endDate} onChange={(e: any) => setEndDate(e.target.value)} required className="input-style w-full text-xs font-medium"/>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">{t("Reason")}</label>
                <TiptapEditor value={reason} onChange={(val: any) => setReason(val)}/>
              </div>

              <button type="submit" disabled={submitting} className="magic-btn-primary w-full text-xs disabled:opacity-50">
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </form>
          </div>
        </div>)}
    </div>);
};
export default LeavesPage;

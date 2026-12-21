'use client';
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function StudentHostelsPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const searchParams = useSearchParams();
    const initialHallId = searchParams.get('hall_id') || '';
    const [hostels, setHostels] = useState<any>([]);
    const [applications, setApplications] = useState<any>([]);
    const [activeAllocation, setActiveAllocation] = useState<any>(null);
    const [isAllocated, setIsAllocated] = useState<any>(false);
    const [studentGender, setStudentGender] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [preferredHostelId, setPreferredHostelId] = useState<any>(initialHallId);
    const [reason, setReason] = useState<any>('');
    const [submitting, setSubmitting] = useState<any>(false);
    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await fetch(getApiEndpoint('student/residence'));
            if (res.ok) {
                const data = await res.json();
                const payload = data.payload || data.paylod || data || {};
                setHostels(payload.hostels || []);
                setApplications(payload.applications || []);
                setActiveAllocation(payload.activeAllocation || null);
                setIsAllocated(Boolean(payload.isAllocated));
                setStudentGender(payload.studentGender || null);
            }
        }
        catch {
            toast.error('Failed to load hostel data.');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchData();
    }, [getApiEndpoint]);
    const handleApplySubmit = async (e: any) => {
        e.preventDefault();
        if (isAllocated) {
            toast.error('You are already allocated to a hostel seat.');
            return;
        }
        setSubmitting(true);
        try {
            const res = await fetch(getApiEndpoint('student/residence'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    preferred_hostel_id: preferredHostelId || null,
                    reason
                })
            });
            const resData = await res.json();
            if (res.ok && resData.success) {
                toast.success(resData.message || 'Hostel application submitted!');
                setPreferredHostelId('');
                setReason('');
                fetchData();
            }
            else {
                toast.error(resData.error || 'Failed to submit application.');
            }
        }
        catch (err: any) {
            toast.error(err.message || 'Network error submitting application.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const hasPendingApp = applications.some((a: any) => a.status === 'pending');
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    return (<div className="w-full space-y-4">
      <div className="w-full pb-3 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>

          <h1 className="text-base sm:text-lg font-semibold text-fg tracking-tight">
            {t("Hostel & Hall Accommodation")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("View active hostel room allocations, room details, explore available halls, or submit seat assignment requests.")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="lg:col-span-1 magic-card p-4 sm:p-5 space-y-4">
          {isAllocated && activeAllocation ? (<div className="space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-xs font-semibold text-fg uppercase tracking-wider">
                  {t("Active Seat Allocation")}</span>
                <span className="magic-pill-secondary text-[10px] font-semibold uppercase">
                  {t("Allocated")}</span>
              </div>

              <div className="bg-surface-muted border border-border rounded-md p-3 space-y-2">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">{t("Hostel Hall")}</div>
                  <div className="text-sm font-semibold text-fg mt-0.5">{activeAllocation.hostel_name}</div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-border">
                  <div>
                    <span className="text-fg-muted text-[11px] block">{t("Seat Code")}{":"}</span>
                    <span className="font-semibold text-primary font-mono tabular-nums">{activeAllocation.seat_code || activeAllocation.seat_number}</span>
                  </div>
                  <div>
                    <span className="text-fg-muted text-[11px] block">{t("Location")}{":"}</span>
                    <span className="font-medium text-fg">{t("Floor")}{' '}{activeAllocation.floor_number || 1}{", "}{t("Room")}{' '}{activeAllocation.room_number}</span>
                  </div>
                </div>

                <div className="text-xs text-fg-muted pt-2 border-t border-border font-medium">
                  {t("Monthly Fee")}{":"}{' '}<strong className="font-mono tabular-nums text-fg font-semibold">৳{activeAllocation.monthly_fee || 0}</strong>{"/"}{t("month")}</div>
              </div>

              <p className="text-xs text-fg-muted leading-relaxed">
                {t("You currently hold an active seat assignment. New seat applications are restricted while holding an active seat.")}</p>
            </div>) : (<div className="space-y-3">
              <h2 className="text-xs font-semibold text-fg uppercase tracking-wider border-b border-border pb-2">
                {t("Apply for Hostel Allocation")}</h2>

              {hasPendingApp ? (<div className="bg-primary-soft border border-primary-border rounded-md p-3 text-xs text-primary space-y-1">
                  <p className="font-semibold">{t("Application Under Review")}</p>
                  <p className="text-[11px] leading-relaxed text-fg-muted">
                    {t("Your hostel application has been submitted and is currently being reviewed by hall administration. You will be notified once processed.")}</p>
                </div>) : (<form onSubmit={handleApplySubmit} className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-fg">{t("Preferred Hall")}</label>
                      {studentGender && (<span className="magic-pill-primary text-[10px] font-semibold">
                          {studentGender} {t("Halls")}</span>)}
                    </div>
                    <select value={preferredHostelId} onChange={(e: any) => setPreferredHostelId(e.target.value)} className="input-style py-1.5 bg-surface-muted text-xs font-medium cursor-pointer">
                      <option value="">{"-- "}{t("Any Eligible Hall")}{" --"}</option>
                      {hostels.map((h: any) => (<option key={h.id} value={h.id}>
                          {h.name} ({h.type || 'Hall'})
                        </option>))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-fg">{t("Reason for Request")}{" *"}</label>
                    <textarea required rows={3} value={reason} onChange={(e: any) => setReason(e.target.value)} className="input-style py-1.5 bg-surface-muted text-xs font-medium"/>
                  </div>

                  <button type="submit" disabled={submitting} className="magic-btn-primary w-full py-2 text-xs font-medium shadow-xs cursor-pointer disabled:opacity-50">
                    {submitting ? 'Submitting...' : 'Submit Application'}
                  </button>
                </form>)}
            </div>)}
        </div>

        <div className="lg:col-span-2 magic-card overflow-hidden">
          <div className="p-3 sm:p-4 border-b border-border flex items-center justify-between">
            <h2 className="text-xs font-semibold text-fg uppercase tracking-wider">
              Hostel Application History ({applications.length})
            </h2>
            <span className="text-xs text-fg-muted">{t("Record of accommodation requests")}</span>
          </div>

          {applications.length === 0 ? (<div className="py-10 text-center text-fg-subtle text-xs font-medium">
              {t("No previous hostel applications submitted.")}</div>) : (<div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-surface-muted border-b border-border text-fg-muted uppercase text-[10px] font-semibold tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">{t("Requested Hall")}</th>
                    <th className="py-2.5 px-3">{t("Reason")}</th>
                    <th className="py-2.5 px-3">{t("Applied Date")}</th>
                    <th className="py-2.5 px-3 text-right">{t("Status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {applications.map((app: any) => (<tr key={app.id} className="hover:bg-surface-hover">
                      <td className="py-2.5 px-3 font-semibold text-fg">
                        {app.preferred_hostel_name || 'General Hall Assignment'}
                      </td>
                      <td className="py-2.5 px-3 text-fg-muted max-w-xs truncate">
                        {app.reason || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-fg-muted whitespace-nowrap font-mono tabular-nums">
                        {new Date(app.applied_date || app.created_at || Date.now()).toLocaleDateString('en-GB')}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {app.status === 'pending' && (<span className="magic-pill-primary text-[10px] font-semibold uppercase tracking-wider">
                            {t("Pending")}</span>)}
                        {(app.status === 'approved' || app.status === 'allocated') && (<span className="magic-pill-secondary text-[10px] font-semibold uppercase tracking-wider">
                            {t("Allocated")}</span>)}
                        {app.status === 'rejected' && (<span className="magic-pill text-[10px] font-semibold uppercase tracking-wider">
                            {t("Rejected")}</span>)}
                      </td>
                    </tr>))}
                </tbody>
              </table>
            </div>)}
        </div>
      </div>

      {hostels.length > 0 && (<div className="w-full magic-card overflow-hidden">
          <div className="p-3 sm:p-4 border-b border-border flex items-center justify-between">
            <div>
              <h2 className="text-xs font-semibold text-fg uppercase tracking-wider">{t("Campus Residential Halls Directory")}</h2>
              <p className="text-xs text-fg-muted">{t("Overview of institutional dormitories and rates")}</p>
            </div>
            <span className="magic-pill text-xs font-medium tabular-nums">
              {t("Total Halls")}{":"}{' '}{hostels.length}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-surface-muted border-b border-border text-fg-muted uppercase text-[10px] font-semibold tracking-wider">
                <tr>
                  <th className="py-2.5 px-3">{t("Hall Name")}</th>
                  <th className="py-2.5 px-3">{t("Type")}</th>
                  <th className="py-2.5 px-3">{t("Warden In-Charge")}</th>
                  <th className="py-2.5 px-3 text-center">{t("Total Rooms")}</th>
                  <th className="py-2.5 px-3 text-center">{t("Available Seats")}</th>
                  <th className="py-2.5 px-3 text-right">{t("Monthly Fee")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {hostels.map((hostel: any) => (<tr key={hostel.id} className="hover:bg-surface-hover transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-fg">
                      {hostel.name}
                    </td>
                    <td className="py-2.5 px-3 capitalize">
                      <span className="magic-pill text-[10px] font-medium">
                        {hostel.type || 'co-ed'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-fg-muted">
                      {hostel.warden_name ? (<div>
                          <p className="font-medium text-fg">{hostel.warden_name}</p>
                          {hostel.warden_phone && <p className="text-[10px] text-fg-subtle font-mono tabular-nums">{hostel.warden_phone}</p>}
                        </div>) : (<span className="text-fg-subtle italic">{t("Hall Administration")}</span>)}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums font-medium text-fg">
                      {hostel.total_rooms ?? 0}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums font-semibold text-primary">
                      {hostel.available_seats ?? 0}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-fg font-mono tabular-nums">
                      ৳{parseFloat(hostel.monthly_fee || 0).toFixed(2)}
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>
        </div>)}
    </div>);
}

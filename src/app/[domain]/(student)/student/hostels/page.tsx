'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { FiHome, FiCheckCircle, FiClock, FiArrowRight, FiAlertCircle } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function StudentHostelsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [hostels, setHostels] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [activeAllocation, setActiveAllocation] = useState<any>(null);
  const [pendingAdmissionInvoice, setPendingAdmissionInvoice] = useState<any>(null);
  const [studentGender, setStudentGender] = useState('');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [preferredHostelId, setPreferredHostelId] = useState('');
  const [reason, setReason] = useState('');

  const fetchHostels = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(getApiEndpoint('student/hostels'), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Failed to load hostels information.');
        return;
      }
      const p = data.payload || data;
      setHostels(Array.isArray(p.hostels) ? p.hostels : []);
      setApplications(Array.isArray(p.applications) ? p.applications : []);
      setActiveAllocation(p.activeAllocation || null);
      setPendingAdmissionInvoice(p.pendingAdmissionInvoice || null);
      setStudentGender(p.studentGender || '');
    } catch {
      setError('A network error occurred while loading hostel details.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    fetchHostels();
  }, [fetchHostels]);

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Please enter your reason for hostel accommodation.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await fetch(getApiEndpoint('student/hostels'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          preferred_hostel_id: preferredHostelId ? Number(preferredHostelId) : null,
          reason: reason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Failed to submit accommodation request.');
        return;
      }
      setSuccessMsg(data.message || 'Hostel accommodation application submitted successfully!');
      setReason('');
      setPreferredHostelId('');
      await fetchHostels();
    } catch {
      setError('Error submitting hostel application.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full py-12 flex justify-center">
        <div className="loader loader-sm" />
      </div>
    );
  }

  const hasPendingApp = applications.some((app) => app.status === 'pending');

  return (
    <div className="w-full space-y-4 pb-8">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between border-b border-border pb-2 gap-2">
        <div>
          <h1 className="text-base font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiHome className="text-primary" /> {t('Hostels & Accommodation')}
          </h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t('View your hostel seat allocation status, admission fee requirements, and submit seat applications.')}
          </p>
        </div>
        <Link href="/student/fees" className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 self-start">
          {t('Hostel Fees & Payments')} <FiArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {error && (
        <div className="w-full bg-secondary-soft border border-secondary-border text-secondary px-3 py-2 rounded-md text-xs font-medium">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="w-full bg-primary-soft border border-primary-border text-primary px-3 py-2 rounded-md text-xs font-medium">
          {successMsg}
        </div>
      )}

      {activeAllocation && activeAllocation.status === 'pending' && (
        <div className="magic-card border-secondary-border bg-secondary-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-secondary flex items-center gap-1.5">
              <FiAlertCircle className="w-4 h-4" />
              {t('Hostel Seat Reserved (Pending Admission Fee Settlement)')}
            </div>
            <p className="text-xs text-fg-muted">
              {activeAllocation.hostel_name} &bull; {t('Room')} {activeAllocation.room_number} &bull; {t('Seat')} {activeAllocation.seat_code || activeAllocation.seat_number}.{' '}
              {pendingAdmissionInvoice
                ? `${t('Pay admission invoice')} ${pendingAdmissionInvoice.invoice_no} (${pendingAdmissionInvoice.currency || 'BDT'} ${Number(pendingAdmissionInvoice.amount || 0).toFixed(2)}) ${t('to confirm allocation.')}`
                : t('Complete hostel admission fee payment to finalize seat allocation.')}
            </p>
          </div>
          <Link href="/student/fees" className="magic-btn-primary text-xs py-1.5 px-3 whitespace-nowrap">
            {t('Pay Admission Fee')}
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="lg:col-span-1 magic-card p-4 space-y-3">
          {activeAllocation ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h2 className="text-xs font-semibold text-fg uppercase tracking-wider flex items-center gap-1.5">
                  {activeAllocation.status === 'allocated' ? <FiCheckCircle className="text-primary" /> : <FiClock className="text-secondary" />}
                  {t('Seat Allocation')}
                </h2>
                <span className={`text-[10px] font-semibold uppercase ${activeAllocation.status === 'allocated' ? 'magic-pill-primary' : 'magic-pill-secondary'}`}>
                  {activeAllocation.status}
                </span>
              </div>

              <div className="bg-surface-muted border border-border rounded-md p-3 space-y-2">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">{t('Hostel')}</div>
                  <div className="text-sm font-semibold text-fg mt-0.5">{activeAllocation.hostel_name}</div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-border">
                  <div>
                    <span className="text-fg-muted text-[11px] block">{t('Seat Code')}:</span>
                    <span className="font-semibold text-primary font-mono tabular-nums">{activeAllocation.seat_code || activeAllocation.seat_number}</span>
                  </div>
                  <div>
                    <span className="text-fg-muted text-[11px] block">{t('Location')}:</span>
                    <span className="font-medium text-fg">
                      {t('Floor')} {activeAllocation.floor_number || 1}, {t('Room')} {activeAllocation.room_number}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-fg-muted pt-2 border-t border-border font-medium">
                  {t('Monthly Fee')}:{' '}
                  <strong className="font-mono tabular-nums text-fg font-semibold">{Number(activeAllocation.monthly_fee || 0).toFixed(2)}</strong> / {t('month')}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="text-xs font-semibold text-fg uppercase tracking-wider border-b border-border pb-2">
                {t('Apply for Hostel Seat')}
              </h2>

              {hasPendingApp ? (
                <div className="bg-primary-soft border border-primary-border rounded-md p-3 text-xs text-primary space-y-1">
                  <p className="font-semibold">{t('Application Under Review')}</p>
                  <p className="text-[11px] leading-relaxed text-fg-muted">
                    {t('Your hostel application has been submitted and is currently being reviewed by hostel administration.')}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleApplySubmit} className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-fg">{t('Preferred Hostel')}</label>
                      {studentGender && <span className="magic-pill-primary text-[10px] font-semibold">{studentGender}</span>}
                    </div>
                    <select
                      value={preferredHostelId}
                      onChange={(e) => setPreferredHostelId(e.target.value)}
                      className="input-style py-1.5 bg-surface-muted text-xs font-medium cursor-pointer"
                    >
                      <option value="">-- {t('Any Eligible Hostel')} --</option>
                      {hostels.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} ({h.type || h.gender || 'Hostel'}) &bull; {h.vacant_seats ?? 0} {t('vacant')}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-fg">{t('Reason for Request')} *</label>
                    <textarea
                      required
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="input-style py-1.5 bg-surface-muted text-xs font-medium"
                    />
                  </div>

                  <button type="submit" disabled={submitting} className="magic-btn-primary w-full py-2 text-xs font-medium cursor-pointer disabled:opacity-50">
                    {submitting ? t('Submitting...') : t('Submit Application')}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="magic-card overflow-hidden">
            <div className="p-3 sm:p-4 border-b border-border flex items-center justify-between">
              <h2 className="text-xs font-semibold text-fg uppercase tracking-wider">
                {t('Hostel Application History')} ({applications.length})
              </h2>
              <span className="text-xs text-fg-muted">{t('Record of accommodation requests')}</span>
            </div>

            {applications.length === 0 ? (
              <div className="py-10 text-center text-fg-subtle text-xs font-medium">
                {t('No previous hostel applications submitted.')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-surface-muted border-b border-border text-fg-muted uppercase text-[10px] font-semibold tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">{t('Requested Hostel')}</th>
                      <th className="py-2.5 px-3">{t('Reason')}</th>
                      <th className="py-2.5 px-3">{t('Applied Date')}</th>
                      <th className="py-2.5 px-3 text-right">{t('Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {applications.map((app) => (
                      <tr key={app.id} className="hover:bg-surface-hover">
                        <td className="py-2.5 px-3 font-semibold text-fg">
                          {app.preferred_hostel_name || t('General Hostel Assignment')}
                        </td>
                        <td className="py-2.5 px-3 text-fg-muted max-w-xs truncate">{app.reason || '—'}</td>
                        <td className="py-2.5 px-3 text-fg-muted whitespace-nowrap font-mono tabular-nums">
                          {new Date(app.applied_date || app.created_at || Date.now()).toLocaleDateString('en-GB')}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <span className="magic-pill text-[10px] font-semibold uppercase tracking-wider">{app.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="magic-card overflow-hidden">
            <div className="p-3 sm:p-4 border-b border-border">
              <h2 className="text-xs font-semibold text-fg uppercase tracking-wider">
                {t('Available Hostels')} ({hostels.length})
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3">
              {hostels.map((h) => (
                <div key={h.id} className="border border-border rounded-md p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-fg">{h.name}</span>
                    <span className="magic-pill-primary text-[10px]">{h.vacant_seats ?? 0} {t('vacant')}</span>
                  </div>
                  <div className="text-[11px] text-fg-muted">
                    {h.type || h.gender} &bull; {t('Rooms')}: {h.total_rooms ?? 0} &bull; {t('Provost')}: {h.warden_name || '—'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

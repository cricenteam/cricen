'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { FiRefreshCw, FiFileText } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function HostelsApplicantsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (searchTerm.trim()) qs.set('search', searchTerm.trim());
      const res = await fetch(getApiEndpoint(`admin-panel/hostels/applications?${qs.toString()}`), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load applications.');
      const p = data.payload || data;
      setApplications(p.applications || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, statusFilter, searchTerm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusUpdate = async (id: number, status: string) => {
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/applications'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to update status.');
      toast.success(data.message || 'Application updated.');
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiFileText className="text-primary" /> {t('Hostel Seat Applications')}
          </h1>
          <p className="text-xs text-fg-muted">{t('Review student accommodation requests before reserving vacant seats.')}</p>
        </div>
        <button type="button" onClick={loadData} className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
          <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
        </button>
      </div>

      <div className="magic-card p-3 flex flex-wrap gap-2.5">
        <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder={t('Search applicant name or reg no...')} className="input-style py-1.5 text-xs flex-1 min-w-[200px]" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-style py-1.5 text-xs w-auto">
          <option value="all">{t('All Applications')}</option>
          <option value="pending">{t('Pending')}</option>
          <option value="approved">{t('Approved')}</option>
          <option value="allocated">{t('Allocated')}</option>
          <option value="rejected">{t('Rejected')}</option>
        </select>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center"><TenantLoader /></div>
      ) : (
        <div className="magic-card overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
              <tr>
                <th className="py-2.5 px-3">{t('Student')}</th>
                <th className="py-2.5 px-3">{t('Preferred Hostel')}</th>
                <th className="py-2.5 px-3">{t('Reason')}</th>
                <th className="py-2.5 px-3">{t('Status')}</th>
                <th className="py-2.5 px-3 text-right">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {applications.map((app) => (
                <tr key={app.id} className="hover:bg-surface-hover">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-fg">{app.student_name}</div>
                    <div className="text-[11px] text-fg-muted font-mono">{app.registration_no}</div>
                  </td>
                  <td className="py-2.5 px-3">{app.preferred_hostel_name || t('Any Hostel')}</td>
                  <td className="py-2.5 px-3 max-w-xs truncate text-fg-muted">{app.reason}</td>
                  <td className="py-2.5 px-3"><span className="magic-pill text-[10px] uppercase">{app.status}</span></td>
                  <td className="py-2.5 px-3 text-right space-x-2">
                    {app.status === 'pending' && (
                      <>
                        <button type="button" onClick={() => handleStatusUpdate(app.id, 'approved')} className="magic-btn-primary py-1 px-2.5 text-[11px] cursor-pointer">{t('Approve')}</button>
                        <button type="button" onClick={() => handleStatusUpdate(app.id, 'rejected')} className="magic-btn-secondary py-1 px-2.5 text-[11px] cursor-pointer">{t('Reject')}</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

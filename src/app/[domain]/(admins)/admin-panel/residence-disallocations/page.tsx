'use client';
import React, { useState, useEffect, useCallback } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import { FiRefreshCw, FiX } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ResidenceDisallocationsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('active');
  const [records, setRecords] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [halls, setHalls] = useState<any[]>([]);
  const [selectedHall, setSelectedHall] = useState('');
  const [permissions, setPermissions] = useState({ canView: true, canCreate: true, canEdit: true, canDelete: true });

  const [selectedAlloc, setSelectedAlloc] = useState<any>(null);
  const [vacateDate, setVacateDate] = useState(new Date().toISOString().split('T')[0]);
  const [vacateReason, setVacateReason] = useState('Course completed / departed hall');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchHalls = useCallback(async () => {
    try {
      const res = await fetch(getApiEndpoint('admin-panel/residence/halls'));
      const data = await res.json();
      if (res.ok && data.success) {
        setHalls(data.payload?.halls || []);
      }
    } catch (e) {
      console.error(e);
    }
  }, [getApiEndpoint]);

  const fetchRecords = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set('status', activeTab === 'active' ? 'active' : 'vacated');
      if (selectedHall) params.set('hall_id', selectedHall);
      if (appliedSearch.trim()) params.set('search', appliedSearch.trim());
      const res = await fetch(getApiEndpoint(`admin-panel/residence/allocations?${params.toString()}`));
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to fetch records.');
      }
      setRecords(data.payload?.allocations || []);
      if (data.permissions || data.payload?.permissions) {
        setPermissions(data.permissions || data.payload.permissions);
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, activeTab, selectedHall, appliedSearch]);

  useEffect(() => {
    fetchHalls();
  }, [fetchHalls]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const handleVacateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAlloc) return;
    try {
      setIsSubmitting(true);
      const res = await fetch(getApiEndpoint('admin-panel/residence/allocations'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedAlloc.id,
          action: 'vacate',
          vacated_date: vacateDate,
          vacate_reason: vacateReason,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to vacate resident.');
      }
      toast.success(data.message || 'Resident vacated successfully.');
      setSelectedAlloc(null);
      fetchRecords();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-fg tracking-tight">
            {t("Hall Clearance & Disallocation Desk")}</h1>
          <p className="text-xs text-fg-subtle">
            {t("Process student checkout, vacate assigned hall beds, release room seats, and audit historical disallocations.")}</p>
        </div>

        <button
          onClick={fetchRecords}
          disabled={loading}
          className="px-3 py-1.5 rounded border border-border hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted text-xs font-medium cursor-pointer transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <FiRefreshCw className="w-3.5 h-3.5" /> {t("Refresh")}</button>
      </div>

      <div className="bg-surface border border-border rounded-lg p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex items-center gap-1.5 text-xs">
            <button
              onClick={() => setActiveTab('active')}
              className={`px-3 py-1.5 rounded-full font-medium transition cursor-pointer text-xs ${
                activeTab === 'active'
                  ? 'bg-primary text-light font-bold'
                  : 'text-fg-muted hover:bg-surface-muted hover:bg-surface-hover'
              }`}
            >
              Active Residents (Ready for Clearance)
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`px-3 py-1.5 rounded-full font-medium transition cursor-pointer text-xs ${
                activeTab === 'history'
                  ? 'bg-primary text-light font-bold'
                  : 'text-fg-muted hover:bg-surface-muted hover:bg-surface-hover'
              }`}
            >
              {t("Vacated / Disallocated Archive")}</button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedSearch(searchTerm.trim());
            }}
            className="flex items-center gap-2"
          >
            <select
              value={selectedHall}
              onChange={(e) => setSelectedHall(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg-muted text-fg cursor-pointer outline-none"
            >
              <option value="">{t("All Halls")}</option>
              {halls.map((h: any) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>

            <div className="flex items-center gap-1.5 max-w-xs w-full">
              <input
                type="text"
                placeholder={t("Search student, reg no, seat...")}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  if (!e.target.value.trim() && appliedSearch) setAppliedSearch('');
                }}
                className="w-full text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg outline-none focus:border-primary"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-primary hover:bg-primary-dark text-light rounded text-xs font-medium cursor-pointer"
              >
                {t("Filter")}</button>
            </div>
          </form>
        </div>

        {selectedAlloc && (
          <div className="bg-surface border-2 border-secondary/40 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <div>
                <span className="text-[10px] uppercase font-bold text-secondary dark:text-secondary-light tracking-wider">
                  {t("Check-out & Disallocate Desk")}</span>
                <h2 className="text-sm font-bold text-fg">
                  {t("Vacate Student from Seat")}{":"}{' '}{selectedAlloc.student_name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAlloc(null)}
                className="text-xs px-2 py-0.5 rounded bg-surface-muted bg-surface-hover text-fg-muted hover:bg-surface-muted cursor-pointer flex items-center gap-1 font-medium"
              >
                <FiX className="w-3.5 h-3.5" /> {t("Close")}</button>
            </div>

            <form onSubmit={handleVacateSubmit} className="space-y-3 text-xs">
              <div className="p-3 rounded bg-bg-subtle bg-surface border border-border">
                <div className="font-semibold text-fg text-sm">{selectedAlloc.student_name}</div>
                <div className="text-[11px] text-fg-subtle font-mono mt-0.5">
                  {t("Reg No")}{":"}{' '}{selectedAlloc.registration_no} {"• "}{t("Roll")}{":"}{' '}{selectedAlloc.roll_no || '—'}
                </div>
                <div className="text-xs text-fg-muted font-medium mt-1">
                  {t("Assigned")}{":"}{' '}{selectedAlloc.hall_name} {"• "}{t("Room")}{' '}{selectedAlloc.room_number} • {selectedAlloc.seat_number}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Vacate / Departure Date")}{' '}<span className="text-secondary">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={vacateDate}
                    onChange={(e) => setVacateDate(e.target.value)}
                    className="w-full px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg outline-none focus:border-primary font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Clearance / Vacation Reason")}{' '}<span className="text-secondary">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={vacateReason}
                    onChange={(e) => setVacateReason(e.target.value)}
                    className="w-full px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setSelectedAlloc(null)}
                  className="px-3.5 py-1.5 rounded border border-border text-fg-muted text-xs font-medium cursor-pointer"
                >
                  {t("Cancel")}</button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 rounded bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold cursor-pointer disabled:opacity-60 transition"
                >
                  {isSubmitting ? 'Processing...' : 'Confirm Vacate & Release Seat'}
                </button>
              </div>
            </form>
          </div>
        )}

        {loading ? (
          <TenantLoader fullScreen={false} size="sm" />
        ) : records.length === 0 ? (
          <div className="text-center py-12 text-xs text-fg-subtle">
            {activeTab === 'active'
              ? 'No active residents pending clearance in selected filter.'
              : 'No historical disallocation records found.'}
          </div>
        ) : (
          <div className="overflow-x-auto border border-border rounded">
            <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
              <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle">
                <tr>
                  <th className="px-3 py-2.5">{t("Student Info")}</th>
                  <th className="px-3 py-2.5">{t("Registration & Roll")}</th>
                  <th className="px-3 py-2.5">{t("Hall & Room")}</th>
                  <th className="px-3 py-2.5">{t("Seat")}</th>
                  <th className="px-3 py-2.5">{t("Allocated Since")}</th>
                  {activeTab === 'history' && <th className="px-3 py-2.5">{t("Vacated On & Reason")}</th>}
                  <th className="px-3 py-2.5 text-right">{t("Clearance Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {records.map((r: any) => (
                  <tr key={r.id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-fg">{r.student_name || 'Resident Student'}</div>
                      <div className="text-[10px] text-fg-subtle">{r.student_number || r.student_email || '—'}</div>
                    </td>

                    <td className="px-3 py-2.5 font-mono text-[11px]">
                      <div className="font-bold text-fg">{r.registration_no}</div>
                      <div className="text-[10px] text-fg-subtle">{t("Roll")}{":"}{' '}{r.roll_no || '—'}</div>
                    </td>

                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-fg">{r.hall_name}</div>
                      <div className="text-[10px] text-fg-subtle font-mono">
                        {t("Room")}{' '}{r.room_number} {"("}{t("Floor")}{' '}{r.floor_number})
                      </div>
                    </td>

                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold font-mono bg-surface-muted bg-surface-hover text-fg border border-border">
                        {r.seat_number}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 text-[11px] text-fg-muted text-fg-subtle font-mono">
                      {r.allocated_date ? new Date(r.allocated_date).toLocaleDateString() : '—'}
                    </td>

                    {activeTab === 'history' && (
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-secondary dark:text-secondary-light font-mono text-[11px]">
                          {r.vacated_date ? new Date(r.vacated_date).toLocaleDateString() : '—'}
                        </div>
                        <div className="text-[10px] text-fg-subtle italic">
                          {r.vacate_reason || 'No remarks recorded'}
                        </div>
                      </td>
                    )}

                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      {r.status === 'active' ? (
                        permissions.canEdit ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (selectedAlloc?.id === r.id) {
                                setSelectedAlloc(null);
                              } else {
                                setSelectedAlloc(r);
                                setVacateDate(new Date().toISOString().split('T')[0]);
                                setVacateReason('Graduated / semester completed');
                              }
                            }}
                            className={`px-3 py-1 rounded text-[11px] font-semibold cursor-pointer transition ${
                              selectedAlloc?.id === r.id
                                ? 'bg-primary text-light'
                                : 'bg-secondary hover:bg-secondary-dark text-light'
                            }`}
                          >
                            {selectedAlloc?.id === r.id ? 'Cancel Clearance' : 'Clear & Vacate Seat'}
                          </button>
                        ) : (
                          <span className="text-[10px] text-fg-subtle">{t("Read-only")}</span>
                        )
                      ) : (
                        <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Clearance Complete")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

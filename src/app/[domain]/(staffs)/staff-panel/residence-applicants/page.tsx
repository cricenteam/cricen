'use client';
import React, { useCallback, useEffect, useState } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

export default function ResidenceApplicantsPage() {
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<'applications' | 'eligible'>('applications');
  const [applications, setApplications] = useState<any[]>([]);
  const [eligibleStudents, setEligibleStudents] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({});
  const [halls, setHalls] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [hallFilter, setHallFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [reviewTarget, setReviewTarget] = useState<any>(null);
  const [reviewAction, setReviewAction] = useState<'approved' | 'rejected'>('approved');
  const [adminRemarks, setAdminRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchHalls = useCallback(async () => {
    try {
      const res = await fetch(getApiEndpoint('/staff/panel/residence/halls'));
      const data = await res.json();
      if (res.ok && data.success) setHalls(data.payload?.halls || []);
    } catch {}
  }, [getApiEndpoint]);

  const fetchApplications = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (hallFilter) params.set('hall_id', hallFilter);
      if (searchTerm.trim()) params.set('search', searchTerm.trim());

      const res = await fetch(getApiEndpoint(`/staff/panel/residence/applications?${params.toString()}`));
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to fetch applications.');
      setApplications(data.payload?.applications || []);
      setStats(data.payload?.stats || {});
    } catch (err: any) {
      toast.error(err.message || 'Failed to load residence applications.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, statusFilter, hallFilter, searchTerm]);

  const fetchEligible = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set('status', 'verified');
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      params.set('limit', '50');
      const res = await fetch(getApiEndpoint(`/staff/panel/students?${params.toString()}`));
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to fetch students.');
      setEligibleStudents(data.payload?.roster || []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load verified students.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, searchTerm]);

  useEffect(() => {
    fetchHalls();
  }, [fetchHalls]);

  useEffect(() => {
    if (activeView === 'applications') fetchApplications();
    else fetchEligible();
  }, [activeView, fetchApplications, fetchEligible]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('/staff/panel/residence/applications'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: reviewTarget.id,
          status: reviewAction,
          admin_remarks: adminRemarks,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Update failed.');
      toast.success(json.message);
      setReviewTarget(null);
      setAdminRemarks('');
      fetchApplications();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 inline-block mb-1">
            Hall Applications &amp; Resident Queue
          </span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Residence Seat Applications Desk
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Review student accommodation requests, approve or reject applications, and route approved applicants to seat allocation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => (activeView === 'applications' ? fetchApplications() : fetchEligible())}
            disabled={loading}
            className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer"
          >
            Refresh
          </button>
          <Link
            href={tenantUrl('/staff-panel/residence-allocations')}
            className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 rounded text-xs font-semibold cursor-pointer shadow-2xs"
          >
            Allocation Desk →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-amber-600 tracking-wider">Pending Review</p>
          <div className="text-xl font-bold font-mono text-amber-600 mt-1">{stats.pending ?? 0}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-blue-600 tracking-wider">Approved</p>
          <div className="text-xl font-bold font-mono text-blue-600 mt-1">{stats.approved ?? 0}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-emerald-600 tracking-wider">Allocated</p>
          <div className="text-xl font-bold font-mono text-emerald-600 mt-1">{stats.allocated ?? 0}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Total Requests</p>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1">{stats.total ?? 0}</div>
        </div>
      </div>

      <div className="flex border-b border-slate-200 dark:border-slate-800 text-xs font-medium space-x-6">
        <button
          onClick={() => setActiveView('applications')}
          className={`pb-2.5 border-b-2 cursor-pointer ${
            activeView === 'applications'
              ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white font-semibold'
              : 'border-transparent text-slate-500'
          }`}
        >
          Submitted Applications ({stats.total ?? applications.length})
        </button>
        <button
          onClick={() => setActiveView('eligible')}
          className={`pb-2.5 border-b-2 cursor-pointer ${
            activeView === 'eligible'
              ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white font-semibold'
              : 'border-transparent text-slate-500'
          }`}
        >
          All Verified Students
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search student name, registration no..."
            className="w-full sm:max-w-xs text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
          />

          {activeView === 'applications' && (
            <div className="flex items-center gap-2">
              <select
                value={hallFilter}
                onChange={(e) => setHallFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="">All Preferred Halls</option>
                {halls.map((h: any) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="allocated">Allocated</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          )}
        </div>

        {loading ? (
          <TenantLoader fullScreen={false} size="sm" />
        ) : activeView === 'applications' ? (
          applications.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400">
              No student accommodation applications found matching filter.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
              <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Applicant Student</th>
                    <th className="px-3 py-2.5">Preferred Hall &amp; Gender</th>
                    <th className="px-3 py-2.5">Reason</th>
                    <th className="px-3 py-2.5">Applied Date</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {applications.map((app: any) => (
                    <tr key={app.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-white">{app.student_name}</div>
                        <div className="text-[10px] font-mono text-slate-400">
                          Reg: {app.registration_no} {app.class_name ? `• ${app.class_name}` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium">{app.preferred_hall_name || 'Any Eligible Hall'}</div>
                        <div className="text-[10px] capitalize text-slate-400">Student Gender: {app.student_gender || '—'}</div>
                      </td>
                      <td className="px-3 py-2.5 max-w-xs truncate">{app.reason || '—'}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">
                        {app.applied_date ? new Date(app.applied_date).toLocaleDateString('en-GB') : '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase border ${
                            app.status === 'allocated'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                              : app.status === 'approved'
                                ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800'
                                : app.status === 'rejected'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800'
                                  : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800'
                          }`}
                        >
                          {app.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                        {app.status === 'pending' && (
                          <>
                            <button
                              onClick={() => {
                                setReviewTarget(app);
                                setReviewAction('approved');
                                setAdminRemarks('');
                              }}
                              className="px-2 py-1 rounded text-[10px] font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => {
                                setReviewTarget(app);
                                setReviewAction('rejected');
                                setAdminRemarks('');
                              }}
                              className="px-2 py-1 rounded text-[10px] font-medium border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {(app.status === 'pending' || app.status === 'approved') && !app.has_active_allocation && (
                          <Link
                            href={tenantUrl(`/staff-panel/residence-allocations?search=${encodeURIComponent(app.registration_no)}`)}
                            className="inline-block px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-semibold"
                          >
                            Allocate Bed →
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : eligibleStudents.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-400">No students found matching search.</div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Student Name</th>
                  <th className="px-3 py-2.5">Registration No</th>
                  <th className="px-3 py-2.5">Class / Section</th>
                  <th className="px-3 py-2.5">Contact</th>
                  <th className="px-3 py-2.5">Gender</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {eligibleStudents.map((st: any) => (
                  <tr key={st.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{st.name || 'Student'}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px]">{st.registration_no}</td>
                    <td className="px-3 py-2.5">{st.class_name || '—'} {st.section_name ? `(${st.section_name})` : ''}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-500">{st.number || st.email || '—'}</td>
                    <td className="px-3 py-2.5 capitalize">{st.gender || '—'}</td>
                    <td className="px-3 py-2.5 text-right">
                      <Link
                        href={tenantUrl(`/staff-panel/residence-allocations?search=${encodeURIComponent(st.registration_no)}`)}
                        className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold"
                      >
                        Allocate Bed →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-md w-full p-4 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white capitalize">
                {reviewAction === 'approved' ? 'Approve Application' : 'Reject Application'}
              </h3>
              <button onClick={() => setReviewTarget(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Applicant: <strong className="text-slate-900 dark:text-white">{reviewTarget.student_name}</strong> ({reviewTarget.registration_no})
            </div>
            <form onSubmit={handleReviewSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Admin Remarks</label>
                <textarea
                  rows={3}
                  value={adminRemarks}
                  onChange={(e) => setAdminRemarks(e.target.value)}
                  placeholder="Optional remarks for the applicant..."
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setReviewTarget(null)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">Cancel</button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-3.5 py-1.5 rounded text-white text-xs font-semibold cursor-pointer ${
                    reviewAction === 'approved' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {submitting ? 'Saving...' : `Confirm ${reviewAction === 'approved' ? 'Approval' : 'Rejection'}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';
import React, { useCallback, useEffect, useState } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import Link from 'next/link';
import { FiRefreshCw, FiTrash2, FiX } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

const DEFAULT_ACADEMIC_CONFIG = {
  use_department: false,
  use_session: true,
  use_class: true,
  use_section: true,
  labels: {
    department: 'Department',
    session: 'Academic Year',
    class: 'Class',
    section: 'Section',
  },
};

export default function ResidenceApplicantsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<'applications' | 'eligible'>('applications');
  const [applications, setApplications] = useState<any[]>([]);
  const [eligibleStudents, setEligibleStudents] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({});
  const [halls, setHalls] = useState<any[]>([]);
  const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_ACADEMIC_CONFIG);
  const [permissions, setPermissions] = useState({ canView: true, canCreate: true, canEdit: true, canDelete: true });

  const [statusFilter, setStatusFilter] = useState('all');
  const [hallFilter, setHallFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  const [reviewTarget, setReviewTarget] = useState<any>(null);
  const [reviewAction, setReviewAction] = useState<'approved' | 'rejected'>('approved');
  const [adminRemarks, setAdminRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchHalls = useCallback(async () => {
    try {
      const res = await fetch(getApiEndpoint('/staff/panel/residence/halls'));
      const data = await res.json();
      if (res.ok && data.success) {
        setHalls(data.payload?.halls || []);
      }
    } catch {}
  }, [getApiEndpoint]);

  const fetchApplications = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (hallFilter) params.set('hall_id', hallFilter);
      if (appliedSearch.trim()) params.set('search', appliedSearch.trim());

      const res = await fetch(getApiEndpoint(`/staff/panel/residence/applications?${params.toString()}`));
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to fetch applications.');
      setApplications(data.payload?.applications || []);
      setStats(data.payload?.stats || {});
      if (data.academicConfig || data.payload?.academicConfig) {
        setAcademicConfig(data.academicConfig || data.payload.academicConfig);
      }
      if (data.permissions || data.payload?.permissions) {
        setPermissions(data.permissions || data.payload.permissions);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load residence applications.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, statusFilter, hallFilter, appliedSearch]);

  const fetchEligible = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set('status', 'verified');
      if (appliedSearch.trim()) params.set('search', appliedSearch.trim());
      params.set('limit', '50');
      const res = await fetch(getApiEndpoint(`/staff/panel/students?${params.toString()}`));
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to fetch students.');
      setEligibleStudents(data.students || data.payload?.students || data.payload?.roster || []);
      if (data.academicConfig || data.payload?.academicConfig) {
        setAcademicConfig(data.academicConfig || data.payload.academicConfig);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load verified students.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, appliedSearch]);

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

  const handleDeleteApp = async (app: any) => {
    try {
      const res = await fetch(getApiEndpoint(`/staff/panel/residence/applications?id=${app.id}`), {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Delete failed.');
      toast.success(json.message || 'Application deleted.');
      fetchApplications();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const formatHierarchy = (item: any) => {
    const parts: string[] = [];
    if (academicConfig?.use_department && item.department_name) parts.push(item.department_name);
    if (academicConfig?.use_class && item.class_name) parts.push(item.class_name);
    if (academicConfig?.use_section && item.section_name) parts.push(item.section_name);
    if (academicConfig?.use_session && item.session_name) parts.push(item.session_name);
    return parts.join(' • ') || '—';
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t("Residence Seat Applications Desk")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Review student accommodation requests, approve or reject applications, and route approved applicants to seat allocation.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => (activeView === 'applications' ? fetchApplications() : fetchEligible())}
            disabled={loading}
            className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer flex items-center gap-1.5"
          >
            <FiRefreshCw className="w-3.5 h-3.5" />
            <span>{t("Refresh")}</span>
          </button>
          <Link
            href={tenantUrl('/staff-panel/residence-allocations')}
            className="px-3.5 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-semibold cursor-pointer shadow-2xs"
          >
            {t("Allocation Desk")}{" →"}</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary-light tracking-wider">{t("Pending Review")}</p>
          <div className="text-xl font-bold font-mono text-secondary dark:text-secondary-light mt-1">{stats.pending ?? 0}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary-light tracking-wider">{t("Approved")}</p>
          <div className="text-xl font-bold font-mono text-primary dark:text-primary-light mt-1">{stats.approved ?? 0}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary-light tracking-wider">{t("Allocated")}</p>
          <div className="text-xl font-bold font-mono text-primary dark:text-primary-light mt-1">{stats.allocated ?? 0}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Total Requests")}</p>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1">{stats.total ?? 0}</div>
        </div>
      </div>

      <div className="flex border-b border-slate-200 dark:border-slate-800 text-xs font-medium space-x-6">
        <button
          onClick={() => setActiveView('applications')}
          className={`pb-2.5 border-b-2 cursor-pointer ${
            activeView === 'applications'
              ? 'border-primary text-primary dark:text-primary-light font-semibold'
              : 'border-transparent text-slate-500'
          }`}
        >
          Submitted Applications ({stats.total ?? applications.length})
        </button>
        <button
          onClick={() => setActiveView('eligible')}
          className={`pb-2.5 border-b-2 cursor-pointer ${
            activeView === 'eligible'
              ? 'border-primary text-primary dark:text-primary-light font-semibold'
              : 'border-transparent text-slate-500'
          }`}
        >
          {t("All Verified Students")}</button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 shadow-2xs space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchTerm.trim());
          }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800"
        >
          <div className="flex items-center gap-2 w-full sm:max-w-xs">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (!e.target.value.trim() && appliedSearch) setAppliedSearch('');
              }}
              placeholder={t("Search student name, registration no...")}
              className="flex-1 text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
            />
            <button
              type="submit"
              className="px-3 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-medium cursor-pointer"
            >
              {t("Search")}</button>
          </div>

          {activeView === 'applications' && (
            <div className="flex items-center gap-2">
              <select
                value={hallFilter}
                onChange={(e) => setHallFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="">{t("All Preferred Halls")}</option>
                {halls.map((h: any) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">{t("All Status")}</option>
                <option value="pending">{t("Pending")}</option>
                <option value="approved">{t("Approved")}</option>
                <option value="allocated">{t("Allocated")}</option>
                <option value="rejected">{t("Rejected")}</option>
              </select>
            </div>
          )}
        </form>

        {loading ? (
          <TenantLoader fullScreen={false} size="sm" />
        ) : activeView === 'applications' ? (
          applications.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400">
              {t("No student accommodation applications found matching filter.")}</div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
              <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">{t("Applicant Student")}</th>
                    <th className="px-3 py-2.5">{t("Preferred Hall & Gender")}</th>
                    <th className="px-3 py-2.5">{t("Reason")}</th>
                    <th className="px-3 py-2.5">{t("Applied Date")}</th>
                    <th className="px-3 py-2.5">{t("Status")}</th>
                    <th className="px-3 py-2.5 text-right">{t("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {applications.map((app: any) => (
                    <tr key={app.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-white">{app.student_name}</div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {t("Reg")}{":"}{' '}{app.registration_no}
                        </div>
                        <div className="text-[10px] text-slate-500">{formatHierarchy(app)}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium">{app.preferred_hall_name || 'Any Eligible Hall'}</div>
                        <div className="text-[10px] capitalize text-slate-400">{t("Student Gender")}{":"}{' '}{app.student_gender || '—'}</div>
                      </td>
                      <td className="px-3 py-2.5 max-w-xs truncate">{app.reason || '—'}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">
                        {app.applied_date ? new Date(app.applied_date).toLocaleDateString('en-GB') : '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase border ${
                            app.status === 'allocated'
                              ? 'bg-primary text-white border-primary'
                              : app.status === 'approved'
                                ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light border-primary/30'
                                : app.status === 'rejected'
                                  ? 'bg-secondary/10 text-secondary-dark dark:bg-secondary/20 dark:text-secondary-light border-secondary/30'
                                  : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                          }`}
                        >
                          {app.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                        {app.status === 'pending' && permissions.canEdit && (
                          <>
                            <button
                              onClick={() => {
                                setReviewTarget(app);
                                setReviewAction('approved');
                                setAdminRemarks('');
                              }}
                              className="px-2 py-1 rounded text-[10px] font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer"
                            >
                              {t("Approve")}</button>
                            <button
                              onClick={() => {
                                setReviewTarget(app);
                                setReviewAction('rejected');
                                setAdminRemarks('');
                              }}
                              className="px-2 py-1 rounded text-[10px] font-medium border border-secondary/30 text-secondary dark:text-secondary-light hover:bg-secondary/10 cursor-pointer"
                            >
                              {t("Reject")}</button>
                          </>
                        )}
                        {(app.status === 'pending' || app.status === 'approved') && !app.has_active_allocation && (
                          <Link
                            href={tenantUrl(`/staff-panel/residence-allocations?search=${encodeURIComponent(app.registration_no)}`)}
                            className="inline-block px-2 py-1 rounded bg-primary hover:bg-primary-dark text-white text-[10px] font-semibold"
                          >
                            {t("Allocate Bed")}{" →"}</Link>
                        )}
                        {permissions.canDelete && app.status !== 'allocated' && (
                          <button
                            onClick={() => handleDeleteApp(app)}
                            className="p-1 rounded text-slate-400 hover:text-secondary cursor-pointer align-middle"
                            title={t("Delete application")}
                          >
                            <FiTrash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : eligibleStudents.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-400">{t("No students found matching search.")}</div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">{t("Student Name")}</th>
                  <th className="px-3 py-2.5">{t("Registration No")}</th>
                  <th className="px-3 py-2.5">{t("Academic")}</th>
                  <th className="px-3 py-2.5">{t("Contact")}</th>
                  <th className="px-3 py-2.5">{t("Gender")}</th>
                  <th className="px-3 py-2.5 text-right">{t("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {eligibleStudents.map((st: any) => (
                  <tr key={st.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{st.name || 'Student'}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px]">{st.registration_no}</td>
                    <td className="px-3 py-2.5">{formatHierarchy(st)}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-500">{st.number || st.phone || st.email || '—'}</td>
                    <td className="px-3 py-2.5 capitalize">{st.gender || '—'}</td>
                    <td className="px-3 py-2.5 text-right">
                      <Link
                        href={tenantUrl(`/staff-panel/residence-allocations?search=${encodeURIComponent(st.registration_no)}`)}
                        className="px-2.5 py-1 rounded bg-primary hover:bg-primary-dark text-white text-[11px] font-semibold"
                      >
                        {t("Allocate Bed")}{" →"}</Link>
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
              <button onClick={() => setReviewTarget(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <FiX className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t("Applicant")}{":"}{' '}<strong className="text-slate-900 dark:text-white">{reviewTarget.student_name}</strong> ({reviewTarget.registration_no})
            </div>
            <form onSubmit={handleReviewSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Admin Remarks")}</label>
                <textarea
                  rows={3}
                  value={adminRemarks}
                  onChange={(e) => setAdminRemarks(e.target.value)}
                  placeholder={t("Optional remarks for the applicant...")}
                  className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setReviewTarget(null)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">
                  {t("Cancel")}</button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-3.5 py-1.5 rounded text-white text-xs font-semibold cursor-pointer ${
                    reviewAction === 'approved' ? 'bg-primary hover:bg-primary-dark' : 'bg-secondary hover:bg-secondary-dark'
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

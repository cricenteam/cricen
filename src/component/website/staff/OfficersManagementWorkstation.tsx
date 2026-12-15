'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function OfficersManagementWorkstation({ title = 'Officers Management', subtitle = 'Manage institutional administrative officers and assign package module permissions.' }: any) {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useTenantWebsite();
    const [officers, setOfficers] = useState<any>([]);
    const [packageModules, setPackageModules] = useState<any>([]);
    const [stats, setStats] = useState<any>({ total: 0, active: 0, pending: 0 });
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedDept, setSelectedDept] = useState<any>('all');
    const [selectedStatus, setSelectedStatus] = useState<any>('all');
    const [isCreateOpen, setIsCreateOpen] = useState<any>(false);
    const [createSubmitting, setCreateSubmitting] = useState<any>(false);
    const [createForm, setCreateForm] = useState<any>({
        name: '',
        email: '',
        phone: '',
        department: 'General',
        designation: 'Officer',
        salary: '0.00',
        joining_date: new Date().toISOString().split('T')[0],
        permissions: {},
    });
    const [isEditOpen, setIsEditOpen] = useState<any>(false);
    const [editSubmitting, setEditSubmitting] = useState<any>(false);
    const [editingOfficer, setEditingOfficer] = useState<any>(null);
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const [editForm, setEditForm] = useState<any>({
        id: '',
        name: '',
        phone: '',
        department: 'General',
        designation: 'Officer',
        salary: '0.00',
        is_active: true,
        permissions: {},
    });
    const [actionInProgressId, setActionInProgressId] = useState<any>(null);
    const fetchOfficers = useCallback(async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams();
            if (searchTerm.trim())
                params.set('search', searchTerm.trim());
            if (selectedDept !== 'all')
                params.set('department', selectedDept);
            if (selectedStatus !== 'all')
                params.set('status', selectedStatus);
            const endpoint = getApiEndpoint(`staff/panel/officers?${params.toString()}`);
            const res = await fetch(endpoint);
            const data = await res.json();
            if (res.ok && data.success) {
                setOfficers(data.officers || []);
                if (data.packageModules) {
                    setPackageModules(data.packageModules);
                }
                if (data.stats) {
                    setStats(data.stats);
                }
            }
            else {
                toast.error(data.error || 'Failed to fetch officers roster.');
            }
        }
        catch (err: any) {
            console.error('Error fetching officers:', err);
            toast.error('Network error loading officers roster.');
        }
        finally {
            setLoading(false);
        }
    }, [getApiEndpoint, searchTerm, selectedDept, selectedStatus]);
    useEffect(() => {
        fetchOfficers();
    }, [fetchOfficers]);
    const openCreateModal = () => {
        const initialPerms: any = {};
        packageModules.forEach((mod: any) => {
            initialPerms[mod.slug] = {
                website_module_id: mod.id,
                can_view: true,
                can_create: false,
                can_edit: false,
                can_delete: false,
            };
        });
        setCreateForm({
            name: '',
            email: '',
            phone: '',
            department: 'General',
            designation: 'Officer',
            salary: '0.00',
            joining_date: new Date().toISOString().split('T')[0],
            permissions: initialPerms,
        });
        setIsCreateOpen(true);
    };
    const handleCreateSubmit = async (e: any) => {
        e.preventDefault();
        if (!createForm.name.trim() || !createForm.email.trim() || !createForm.phone.trim()) {
            toast.error('Name, email, and phone number are required.');
            return;
        }
        setCreateSubmitting(true);
        try {
            const endpoint = getApiEndpoint('staff/panel/officers');
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(createForm),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to create officer.');
            }
            toast.success(data.message || 'Officer created and invitation email dispatched.');
            setIsCreateOpen(false);
            fetchOfficers();
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setCreateSubmitting(false);
        }
    };
    const openEditModal = (officer: any) => {
        setEditingOfficer(officer);
        const mergedPerms: any = {};
        packageModules.forEach((mod: any) => {
            const existing = officer.permissions?.[mod.slug];
            mergedPerms[mod.slug] = {
                website_module_id: mod.id,
                can_view: existing ? Boolean(existing.can_view) : false,
                can_create: existing ? Boolean(existing.can_create) : false,
                can_edit: existing ? Boolean(existing.can_edit) : false,
                can_delete: existing ? Boolean(existing.can_delete) : false,
            };
        });
        setEditForm({
            id: officer.id,
            name: officer.name || '',
            phone: officer.phone || '',
            department: officer.department || 'General',
            designation: officer.designation || 'Officer',
            salary: officer.salary !== undefined ? String(officer.salary) : '0.00',
            is_active: Boolean(officer.is_active),
            permissions: mergedPerms,
        });
        setIsEditOpen(true);
    };
    const handleEditSubmit = async (e: any) => {
        e.preventDefault();
        setEditSubmitting(true);
        try {
            const endpoint = getApiEndpoint('staff/panel/officers');
            const res = await fetch(endpoint, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(editForm),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to update officer.');
            }
            toast.success(data.message || 'Officer profile and permissions updated.');
            setIsEditOpen(false);
            fetchOfficers();
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setEditSubmitting(false);
        }
    };
    const handleResendInvite = async (officerId: any) => {
        setActionInProgressId(officerId);
        try {
            const endpoint = getApiEndpoint('staff/panel/officers/resend-invite');
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ officerId }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to resend invitation email.');
            }
            toast.success(data.message || 'Verification invitation email dispatched.');
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setActionInProgressId(null);
        }
    };
    const handleDeleteOfficer = (officer: any) => {
        setDeleteTarget(officer);
    };
    const confirmDeleteOfficer = async () => {
        if (!deleteTarget)
            return;
        setActionInProgressId(deleteTarget.id);
        try {
            const endpoint = getApiEndpoint(`staff/panel/officers?id=${deleteTarget.id}`);
            const res = await fetch(endpoint, { method: 'DELETE' });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to delete officer.');
            }
            toast.success(data.message || 'Officer removed successfully.');
            setDeleteTarget(null);
            fetchOfficers();
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setActionInProgressId(null);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {subtitle}
          </p>
        </div>
        <div>
          <button type="button" onClick={openCreateModal} className="px-3 py-1.5 rounded text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors cursor-pointer shadow-2xs">
            {"+ "}{t("Create New Officer")}</button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Total Officers")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">
              {stats.total}
            </span>
            <span className="text-[10px] font-medium text-slate-500">{t("Institution Roster")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Active & Verified")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary font-mono">
              {stats.active}
            </span>
            <span className="text-[10px] font-medium text-primary">{t("Ready on Desk")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Pending Setup")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary font-mono">
              {stats.pending}
            </span>
            <span className="text-[10px] font-medium text-secondary">{t("Awaiting Verification")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Package Modules")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">
              {packageModules.length}
            </span>
            <span className="text-[10px] font-medium text-slate-500">{t("Available to Assign")}</span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} placeholder={t("Search by name, email, or phone...")} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary transition"/>
          </div>

          <div className="flex items-center gap-2">
            <select value={selectedDept} onChange={(e: any) => setSelectedDept(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Departments")}</option>
              <option value="Hall">{t("Hall / Residence")}</option>
              <option value="Hostel">{t("Hostel")}</option>
              <option value="Library">{t("Library")}</option>
              <option value="Club">{t("Clubs & Activities")}</option>
              <option value="Inventory">{t("Inventory")}</option>
              <option value="Accounts">{t("Accounts & Cashier")}</option>
              <option value="Administration">{t("Administration")}</option>
              <option value="General">{t("General")}</option>
            </select>

            <select value={selectedStatus} onChange={(e: any) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Status")}</option>
              <option value="active">{t("Active & Registered")}</option>
              <option value="pending">{t("Pending Setup")}</option>
              <option value="inactive">{t("Deactivated")}</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">{t("Officer Identity")}</th>
                <th className="px-3 py-2">{t("Department / Role")}</th>
                <th className="px-3 py-2">{t("Assigned Package Modules")}</th>
                <th className="px-3 py-2">{t("Status")}</th>
                <th className="px-3 py-2">{t("Active Sessions")}</th>
                <th className="px-3 py-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
              {loading ? (<tr>
                  <td colSpan={6} className="px-3 py-12 text-center">
                    <div className="flex justify-center items-center py-2">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : officers.length === 0 ? (<tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-xs text-slate-400">
                    {t("No officers found matching the filter criteria.")}</td>
                </tr>) : (officers.map((officer: any) => {
            const permKeys = Object.keys(officer.permissions || {});
            const viewableCount = permKeys.filter((k: any) => officer.permissions[k]?.can_view).length;
            return (<tr key={officer.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {officer.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {officer.email} • {officer.phone}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="text-slate-800 dark:text-slate-200 font-medium">
                          {officer.designation || 'Officer'}
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-400">
                          {officer.department || 'General'}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {viewableCount === 0 ? (<span className="text-[10px] text-slate-400 italic">{t("No modules granted")}</span>) : (permKeys
                    .filter((k: any) => officer.permissions[k]?.can_view)
                    .slice(0, 3)
                    .map((k: any) => (<span key={k} className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                  {officer.permissions[k]?.module_name || k}
                                </span>)))}
                          {viewableCount > 3 && (<span className="px-1 py-0.5 text-[9px] text-slate-500">
                              +{viewableCount - 3} {t("more")}</span>)}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        {!officer.is_active ? (<span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border bg-secondary/10 text-secondary-dark dark:text-secondary-light border-secondary/30">
                            {t("Deactivated")}</span>) : !officer.is_registered ? (<span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border bg-secondary/10 text-secondary border-secondary/20">
                            {t("Pending Setup")}</span>) : (<span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border bg-primary/10 text-primary border-primary/20">
                            {t("Active")}</span>)}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {officer.activeSessions} {t("active")}</td>
                      <td className="px-3 py-2 text-right space-x-1.5 whitespace-nowrap">
                        {!officer.is_registered && (<button type="button" onClick={() => handleResendInvite(officer.id)} disabled={actionInProgressId === officer.id} className="px-2 py-1 rounded text-[11px] font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer disabled:opacity-50" title={t("Resend invitation link to officer's email")}>
                            {t("Resend Link")}</button>)}
                        <button type="button" onClick={() => openEditModal(officer)} className="px-2 py-1 rounded text-[11px] font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer">
                          {t("Edit & Perms")}</button>
                        <button type="button" onClick={() => handleDeleteOfficer(officer)} disabled={actionInProgressId === officer.id} className="px-2 py-1 rounded text-[11px] font-medium border border-secondary/30 text-secondary hover:bg-secondary/10 transition cursor-pointer disabled:opacity-50">
                          {t("Remove")}</button>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>
      </div>

      {isCreateOpen && (<div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 w-full max-w-2xl shadow-xl space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {t("Create New Officer & Grant Package Permissions")}</h2>
                <p className="text-[11px] text-slate-500">
                  {t("Verification invitation link will be dispatched automatically via the website mailer.")}</p>
              </div>
              <button type="button" onClick={() => setIsCreateOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-semibold px-2">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    {t("Officer Full Name")}{" *"}</label>
                  <input type="text" required value={createForm.name} onChange={(e: any) => setCreateForm({ ...createForm, name: e.target.value })} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    {t("Email Address")}{" *"}</label>
                  <input type="email" required value={createForm.email} onChange={(e: any) => setCreateForm({ ...createForm, email: e.target.value })} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    {t("Contact Phone")}{" *"}</label>
                  <input type="text" required value={createForm.phone} onChange={(e: any) => setCreateForm({ ...createForm, phone: e.target.value })} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    {t("Department")}</label>
                  <select value={createForm.department} onChange={(e: any) => setCreateForm({ ...createForm, department: e.target.value })} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="Hall">{t("Hall / Residence")}</option>
                    <option value="Hostel">{t("Hostel")}</option>
                    <option value="Library">{t("Library")}</option>
                    <option value="Club">{t("Clubs & Activities")}</option>
                    <option value="Inventory">{t("Inventory")}</option>
                    <option value="Accounts">{t("Accounts & Cashier")}</option>
                    <option value="Administration">{t("Administration")}</option>
                    <option value="General">{t("General")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    {t("Designation Title")}</label>
                  <input type="text" value={createForm.designation} onChange={(e: any) => setCreateForm({ ...createForm, designation: e.target.value })} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    {t("Monthly Salary")}</label>
                  <input type="number" step="0.01" value={createForm.salary} onChange={(e: any) => setCreateForm({ ...createForm, salary: e.target.value })} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {t("Package Module Access Rights")}</span>
                  <span className="text-[10px] text-slate-500">
                    {t("Granular permissions restricted to your subscription package")}</span>
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {packageModules.map((mod: any) => {
                const currentPerm = createForm.permissions[mod.slug] || {
                    can_view: false,
                    can_create: false,
                    can_edit: false,
                    can_delete: false,
                };
                const updateModPerm = (field: any, val: any) => {
                    setCreateForm({
                        ...createForm,
                        permissions: {
                            ...createForm.permissions,
                            [mod.slug]: {
                                ...currentPerm,
                                website_module_id: mod.id,
                                [field]: val,
                            },
                        },
                    });
                };
                return (<div key={mod.slug} className="p-2.5 flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <div>
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {mod.name}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {mod.slug}
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-[11px]">
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" checked={Boolean(currentPerm.can_view)} onChange={(e: any) => updateModPerm('can_view', e.target.checked)} className="rounded border-slate-300 text-slate-900 focus:ring-0"/>
                            <span>{t("View")}</span>
                          </label>

                          <label className="flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" checked={Boolean(currentPerm.can_create)} onChange={(e: any) => updateModPerm('can_create', e.target.checked)} className="rounded border-slate-300 text-slate-900 focus:ring-0"/>
                            <span>{t("Create")}</span>
                          </label>

                          <label className="flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" checked={Boolean(currentPerm.can_edit)} onChange={(e: any) => updateModPerm('can_edit', e.target.checked)} className="rounded border-slate-300 text-slate-900 focus:ring-0"/>
                            <span>{t("Edit")}</span>
                          </label>

                          <label className="flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" checked={Boolean(currentPerm.can_delete)} onChange={(e: any) => updateModPerm('can_delete', e.target.checked)} className="rounded border-slate-300 text-slate-900 focus:ring-0"/>
                            <span>{t("Delete")}</span>
                          </label>
                        </div>
                      </div>);
            })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setIsCreateOpen(false)} className="px-3 py-1.5 rounded text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                  {t("Cancel")}</button>
                <button type="submit" disabled={createSubmitting} className="px-4 py-1.5 rounded text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition disabled:opacity-50 min-w-[240px] flex items-center justify-center">
                  {createSubmitting ? (<div className="loader loader-sm loader-white"/>) : ('Create Officer & Send Verification Email')}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {isEditOpen && editingOfficer && (<div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 w-full max-w-2xl shadow-xl space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {t("Update Officer Profile & Permissions")}{":"}{' '}{editingOfficer.name}
                </h2>
                <p className="text-[11px] text-slate-500 font-mono">
                  {editingOfficer.email}
                </p>
              </div>
              <button type="button" onClick={() => setIsEditOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-semibold px-2">
                ✕
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    {t("Officer Full Name")}</label>
                  <input type="text" required value={editForm.name} onChange={(e: any) => setEditForm({ ...editForm, name: e.target.value })} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    {t("Phone Number")}</label>
                  <input type="text" value={editForm.phone} onChange={(e: any) => setEditForm({ ...editForm, phone: e.target.value })} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    {t("Department")}</label>
                  <select value={editForm.department} onChange={(e: any) => setEditForm({ ...editForm, department: e.target.value })} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="Hall">{t("Hall / Residence")}</option>
                    <option value="Hostel">{t("Hostel")}</option>
                    <option value="Library">{t("Library")}</option>
                    <option value="Club">{t("Clubs & Activities")}</option>
                    <option value="Inventory">{t("Inventory")}</option>
                    <option value="Accounts">{t("Accounts & Cashier")}</option>
                    <option value="Administration">{t("Administration")}</option>
                    <option value="General">{t("General")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    {t("Designation")}</label>
                  <input type="text" value={editForm.designation} onChange={(e: any) => setEditForm({ ...editForm, designation: e.target.value })} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    {t("Monthly Salary")}</label>
                  <input type="number" step="0.01" value={editForm.salary} onChange={(e: any) => setEditForm({ ...editForm, salary: e.target.value })} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    {t("Account Status")}</label>
                  <select value={editForm.is_active ? 'active' : 'inactive'} onChange={(e: any) => setEditForm({ ...editForm, is_active: e.target.value === 'active' })} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="active">{t("Active")}</option>
                    <option value="inactive">{t("Deactivated")}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {t("Package Module Access Rights")}</span>

                <div className="border border-slate-200 dark:border-slate-800 rounded max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {packageModules.map((mod: any) => {
                const currentPerm = editForm.permissions[mod.slug] || {
                    can_view: false,
                    can_create: false,
                    can_edit: false,
                    can_delete: false,
                };
                const updateModPerm = (field: any, val: any) => {
                    setEditForm({
                        ...editForm,
                        permissions: {
                            ...editForm.permissions,
                            [mod.slug]: {
                                ...currentPerm,
                                website_module_id: mod.id,
                                [field]: val,
                            },
                        },
                    });
                };
                return (<div key={mod.slug} className="p-2.5 flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <div>
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {mod.name}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {mod.slug}
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-[11px]">
                          <label className="flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" checked={Boolean(currentPerm.can_view)} onChange={(e: any) => updateModPerm('can_view', e.target.checked)} className="rounded border-slate-300 text-slate-900 focus:ring-0"/>
                            <span>{t("View")}</span>
                          </label>

                          <label className="flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" checked={Boolean(currentPerm.can_create)} onChange={(e: any) => updateModPerm('can_create', e.target.checked)} className="rounded border-slate-300 text-slate-900 focus:ring-0"/>
                            <span>{t("Create")}</span>
                          </label>

                          <label className="flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" checked={Boolean(currentPerm.can_edit)} onChange={(e: any) => updateModPerm('can_edit', e.target.checked)} className="rounded border-slate-300 text-slate-900 focus:ring-0"/>
                            <span>{t("Edit")}</span>
                          </label>

                          <label className="flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" checked={Boolean(currentPerm.can_delete)} onChange={(e: any) => updateModPerm('can_delete', e.target.checked)} className="rounded border-slate-300 text-slate-900 focus:ring-0"/>
                            <span>{t("Delete")}</span>
                          </label>
                        </div>
                      </div>);
            })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setIsEditOpen(false)} className="px-3 py-1.5 rounded text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                  {t("Cancel")}</button>
                <button type="submit" disabled={editSubmitting} className="px-4 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition disabled:opacity-50 min-w-[200px] flex items-center justify-center">
                  {editSubmitting ? (<div className="loader loader-sm loader-white"/>) : ('Save Officer Profile & Permissions')}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {deleteTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-2xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-xl max-w-sm w-full p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t("Remove Officer")}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t("Permanently remove officer")}{' '}<strong>{deleteTarget.name}</strong> ({deleteTarget.email})? This revokes all portal sessions immediately.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setDeleteTarget(null)} disabled={actionInProgressId === deleteTarget.id} className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">
                {t("Cancel")}</button>
              <button type="button" onClick={confirmDeleteOfficer} disabled={actionInProgressId === deleteTarget.id} className="px-3.5 py-1.5 text-xs font-semibold text-white bg-secondary hover:bg-secondary-dark rounded min-w-[100px] flex items-center justify-center disabled:opacity-50">
                {actionInProgressId === deleteTarget.id ? (<div className="loader loader-sm loader-white"/>) : ('Remove Officer')}
              </button>
            </div>
          </div>
        </div>)}
    </div>);
}

'use client';
import React, { useState, useEffect } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
export default function AdminProfilePage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [loading, setLoading] = useState<any>(true);
    const [admin, setAdmin] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({});
    const [allowedModules, setAllowedModules] = useState<any>([]);
    const [activeTab, setActiveTab] = useState<any>('overview');
    const fetchProfile = async () => {
        try {
            setLoading(true);
            const res = await fetch(getApiEndpoint('admin-panel/me'));
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || data.message || 'Failed to load admin profile.');
            }
            const s = data.payload?.admin || data.paylod?.admin || data.admin;
            setAdmin(s);
            setPermissions(data.payload?.permissions || data.paylod?.permissions || data.permissions || {});
            setAllowedModules(data.payload?.allowedModules || data.paylod?.allowedModules || data.allowedModules || []);
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchProfile();
    }, []);
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    if (!admin) {
        return (<div className="w-full p-8 text-center bg-surface border border-border rounded">
        <h2 className="text-sm font-semibold text-fg">{t("Admin Profile Unavailable")}</h2>
        <p className="text-xs text-fg-subtle mt-1">{t("Please ensure your session is active or log in again.")}</p>
        <div className="mt-4">
          <Link href={tenantUrl('/auth/access/admin/login')} className="px-3.5 py-1.5 rounded bg-primary text-light text-xs font-semibold">
            {t("Go to Admin Login")}</Link>
        </div>
      </div>);
    }
    const payGrade = admin.payGrade;
    const experiences = admin.experiences || [];
    const activeSessions = admin.activeSessions || [];
    const permissionKeys = Object.keys(permissions);
    const basicSalary = Number(payGrade?.basic_salary || 0);
    const allowance = Number(payGrade?.allowance || 0);
    const grossMonthly = basicSalary + allowance;
    return (<div className="w-full space-y-5">
      
      <div className="bg-surface border border-border rounded p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded bg-surface-muted bg-surface-hover border border-border flex items-center justify-center shrink-0 overflow-hidden text-fg-muted text-fg font-semibold text-xl uppercase font-mono shadow-inner">
              {admin.image ? (<img src={admin.image} alt={admin.name} className="w-full h-full object-cover"/>) : (admin.name?.slice(0, 2) || 'ST')}
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-fg tracking-tight">
                  {admin.name}
                </h1>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                  {admin.gradeName || admin.designation || 'Admin Member'}
                </span>
                <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${admin.isActive
            ? 'bg-secondary-soft text-secondary border-secondary-border'
            : 'bg-primary-soft text-primary border-primary-border'}`}>
                  {admin.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-subtle">
                <span>{t("Email")}{":"}{' '}<strong className="text-fg-muted text-fg font-medium">{admin.email}</strong></span>
                <span>{t("Phone")}{":"}{' '}<strong className="text-fg-muted text-fg font-medium">{admin.number || admin.phone || 'N/A'}</strong></span>
                {admin.username && (<span>{t("Username")}{":"}{' '}<strong className="text-fg-muted text-fg font-mono">@{admin.username}</strong></span>)}
                <span>{t("Campus")}{":"}{' '}<strong className="text-fg-muted text-fg font-medium">{website?.name || 'Main Campus'}</strong></span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link href="/admin-panel/admin-settings" className="px-3.5 py-2 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-light text-fg hover:bg-surface transition inline-flex items-center gap-1.5">
              <span>{t("Edit Admin Settings")}</span>
              <span>→</span>
            </Link>
          </div>
        </div>

        {admin.bio && (<div className="mt-4 pt-3 border-t border-border text-xs text-fg-muted text-fg-subtle italic">
            "{admin.bio}"
          </div>)}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded p-3.5">
          <span className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider block">{t("Pay Grade & Scale")}</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-base sm:text-lg font-semibold text-fg truncate">
              {payGrade?.name || 'Default Tier'}
            </span>
            <span className="text-[10px] font-mono text-secondary">
              ${grossMonthly.toFixed(2)}{"/"}{t("mo")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <span className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider block">{t("Authorized Modules")}</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-base sm:text-lg font-semibold text-fg font-mono">
              {allowedModules.length}
            </span>
            <span className="text-[10px] text-primary">{t("Modules Active")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <span className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider block">{t("Prior Experiences")}</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-base sm:text-lg font-semibold text-fg font-mono">
              {experiences.length}
            </span>
            <span className="text-[10px] text-fg-subtle">{t("Career Records")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <span className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider block">{t("Two-Factor Security")}</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-base sm:text-lg font-semibold text-fg">
              {admin.isTwoFactorEnabled ? 'Enabled' : 'Disabled'}
            </span>
            <span className={`text-[10px] font-semibold ${admin.isTwoFactorEnabled ? 'text-secondary' : 'text-secondary'}`}>
              {admin.isTwoFactorEnabled ? 'Protected' : 'Standard'}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 border-b border-border pb-0 overflow-x-auto text-xs font-medium">
        {[
            { key: 'overview', label: 'Personal Information' },
            { key: 'compensation', label: 'Pay Scale & Benefits' },
            { key: 'permissions', label: `Module Permissions (${allowedModules.length})` },
            { key: 'experiences', label: `Experience Log (${experiences.length})` },
            { key: 'sessions', label: `Active Sessions (${activeSessions.length})` },
        ].map((tab: any) => (<button key={tab.key} type="button" onClick={() => setActiveTab(tab.key)} className={`px-3.5 py-2.5 rounded-t text-xs font-medium transition cursor-pointer border-b-2 -mb-px whitespace-nowrap ${activeTab === tab.key
                ? 'border-border border-fg text-fg font-semibold bg-surface'
                : 'border-transparent text-fg-subtle hover:text-fg'}`}>
            {tab.label}
          </button>))}
      </div>

      <div className="bg-surface border border-border rounded p-5 sm:p-6 space-y-6">

        {activeTab === 'overview' && (<div className="space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg">
                {t("Personal Identification Dossier")}</h2>
              <span className="text-[11px] text-fg-subtle">{t("Institutional ID: #")}{admin.id}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
              <div className="p-3 bg-surface rounded border border-border space-y-0.5">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Legal Full Name")}</span>
                <p className="font-semibold text-fg">{admin.name || 'N/A'}</p>
              </div>

              <div className="p-3 bg-surface rounded border border-border space-y-0.5">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Official Admin Email")}</span>
                <p className="font-semibold text-fg">{admin.email || 'N/A'}</p>
              </div>

              <div className="p-3 bg-surface rounded border border-border space-y-0.5">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Contact Telephone")}</span>
                <p className="font-semibold text-fg">{admin.number || admin.phone || 'N/A'}</p>
              </div>

              <div className="p-3 bg-surface rounded border border-border space-y-0.5">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Username")}</span>
                <p className="font-semibold font-mono text-fg">
                  {admin.username ? `@${admin.username}` : 'Not assigned'}
                </p>
              </div>

              <div className="p-3 bg-surface rounded border border-border space-y-0.5">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Date of Birth")}</span>
                <p className="font-semibold text-fg">
                  {admin.date_of_birth ? new Date(admin.date_of_birth).toLocaleDateString() : 'Unspecified'}
                </p>
              </div>

              <div className="p-3 bg-surface rounded border border-border space-y-0.5">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Gender")}</span>
                <p className="font-semibold capitalize text-fg">{admin.gender || 'Unspecified'}</p>
              </div>

              <div className="p-3 bg-surface rounded border border-border space-y-0.5">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Blood Group")}</span>
                <p className="font-semibold text-fg">{admin.blood_group || 'Unspecified'}</p>
              </div>

              <div className="p-3 bg-surface rounded border border-border space-y-0.5">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Nationality")}</span>
                <p className="font-semibold text-fg">{admin.nationality || 'Unspecified'}</p>
              </div>

              <div className="p-3 bg-surface rounded border border-border space-y-0.5">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle">National ID (NID)</span>
                <p className="font-semibold font-mono text-fg">{admin.nid_number || 'Unspecified'}</p>
              </div>
            </div>

            <div className="p-3 bg-surface rounded border border-border space-y-1 text-xs">
              <span className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Residential Address")}</span>
              <p className="text-fg leading-relaxed">{admin.address || 'No residential address configured.'}</p>
            </div>
          </div>)}

        {activeTab === 'compensation' && (<div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg">
                {t("Institutional Pay Scale & Remuneration")}</h2>
              <span className="text-[10px] font-mono text-fg-subtle">{t("Scale Code: G")}{"-"}{payGrade?.id || 'N/A'}</span>
            </div>

            {payGrade ? (<div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-4 bg-surface rounded border border-border space-y-1">
                  <span className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Assigned Grade")}</span>
                  <p className="text-base font-bold text-fg">{payGrade.name}</p>
                  <p className="text-[10px] text-fg-subtle">{t("Official institutional pay band")}</p>
                </div>

                <div className="p-4 bg-surface rounded border border-border space-y-1">
                  <span className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Basic Monthly Base")}</span>
                  <p className="text-base font-mono font-bold text-fg">${basicSalary.toFixed(2)}</p>
                  <p className="text-[10px] text-fg-subtle">{t("Contractual monthly base salary")}</p>
                </div>

                <div className="p-4 bg-surface rounded border border-border space-y-1">
                  <span className="text-[10px] uppercase font-semibold text-fg-subtle">{t("Allowances & Benefits")}</span>
                  <p className="text-base font-mono font-bold text-fg">${allowance.toFixed(2)}</p>
                  <p className="text-[10px] text-fg-subtle">{t("Medical, transport & utility allowances")}</p>
                </div>
              </div>) : (<div className="p-4 bg-secondary-soft border border-secondary-border rounded text-xs text-secondary">
                {t("No formal pay grade has been associated with this admin member yet. Campus administration can assign an official pay grade from the operations roster.")}</div>)}
          </div>)}

        {activeTab === 'permissions' && (<div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-fg">
                  {t("Operational Module Authorization Matrix")}</h2>
                <p className="text-[11px] text-fg-subtle">
                  {t("Granular control over operational desks and campus facilities based on your subscription package.")}</p>
              </div>
            </div>

            {permissionKeys.length === 0 ? (<div className="p-4 bg-surface border border-border rounded text-xs text-fg-subtle text-center py-8">
                {t("No explicit module overrides found. This admin account operates with default administrative desk access.")}</div>) : (<div className="overflow-x-auto border border-border rounded">
                <table className="w-full text-left text-xs divide-y divide-border">
                  <thead className="bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle">
                    <tr>
                      <th className="px-3 py-2.5">{t("Module Name")}</th>
                      <th className="px-3 py-2.5">{t("Module Slug")}</th>
                      <th className="px-3 py-2.5 text-center">View (Read)</th>
                      <th className="px-3 py-2.5 text-center">{t("Create")}</th>
                      <th className="px-3 py-2.5 text-center">{t("Edit / Update")}</th>
                      <th className="px-3 py-2.5 text-center">{t("Delete")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {permissionKeys.map((slug: any) => {
                    const perm = permissions[slug];
                    return (<tr key={slug} className="hover:bg-bg-subtle hover:bg-surface-hover transition">
                          <td className="px-3 py-2 font-medium text-fg capitalize">
                            {perm.module_name || slug.replace(/-/g, ' ')}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px] text-fg-subtle">
                            {slug}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${perm.can_view ? 'bg-secondary-soft text-secondary' : 'bg-surface-muted text-fg-subtle bg-surface-hover'}`}>
                              {perm.can_view ? 'Allowed' : 'Denied'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-center">
                            <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${perm.can_create ? 'bg-secondary-soft text-secondary' : 'bg-surface-muted text-fg-subtle bg-surface-hover'}`}>
                              {perm.can_create ? 'Allowed' : 'Denied'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-center">
                            <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${perm.can_edit ? 'bg-secondary-soft text-secondary' : 'bg-surface-muted text-fg-subtle bg-surface-hover'}`}>
                              {perm.can_edit ? 'Allowed' : 'Denied'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-center">
                            <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${perm.can_delete ? 'bg-primary-soft text-primary' : 'bg-surface-muted text-fg-subtle bg-surface-hover'}`}>
                              {perm.can_delete ? 'Allowed' : 'Denied'}
                            </span>
                          </td>
                        </tr>);
                })}
                  </tbody>
                </table>
              </div>)}
          </div>)}

        {activeTab === 'experiences' && (<div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg">
                {t("Professional Experience Records")}</h2>
              <Link href="/admin-panel/admin-settings" className="text-xs font-semibold text-primary hover:underline">
                {"+ "}{t("Add or Update Records")}</Link>
            </div>

            {experiences.length === 0 ? (<div className="p-6 text-center bg-surface border border-border rounded text-xs text-fg-subtle">
                {t("No past professional employment records have been added to your profile.")}<div className="mt-2">
                  <Link href="/admin-panel/admin-settings" className="font-semibold text-primary hover:underline">
                    {t("Click here to add your employment history in Admin Settings")}{" →"}</Link>
                </div>
              </div>) : (<div className="space-y-3">
                {experiences.map((exp: any, idx: any) => (<div key={exp.id || idx} className="p-3.5 bg-surface border border-border rounded space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-fg text-sm">{exp.title}</span>
                        <span className="text-fg-subtle font-mono">@</span>
                        <span className="font-medium text-fg-muted">{exp.organization}</span>
                      </div>
                      <span className="text-[10px] font-mono text-fg-subtle bg-surface px-2 py-0.5 rounded border border-border">
                        {exp.start_date ? new Date(exp.start_date).toLocaleDateString() : 'N/A'} —{' '}
                        {exp.is_current ? 'Present' : exp.end_date ? new Date(exp.end_date).toLocaleDateString() : 'N/A'}
                      </span>
                    </div>
                    {exp.description && (<p className="text-fg-muted text-fg-subtle leading-relaxed text-[11px] pt-1 border-t border-border">
                        {exp.description}
                      </p>)}
                  </div>))}
              </div>)}
          </div>)}

        {activeTab === 'sessions' && (<div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg">
                {t("Active Admin Device Sessions")}</h2>
              <span className="text-[10px] text-fg-subtle">{t("Total Active")}{":"}{' '}{activeSessions.length}</span>
            </div>

            <div className="space-y-2">
              {activeSessions.map((sess: any, idx: any) => (<div key={sess.id || idx} className="p-3 bg-surface border border-border rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-fg">
                        {sess.ip_address || '127.0.0.1'}
                      </span>
                      {sess.is_current_session && (<span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-secondary-soft text-secondary border border-secondary-border">
                          {t("Current Device")}</span>)}
                    </div>
                    <p className="text-[11px] text-fg-subtle truncate max-w-md">{sess.user_agent || 'Standard Web Browser'}</p>
                  </div>

                  <div className="text-[10px] font-mono text-fg-subtle shrink-0 sm:text-right">
                    <span>{t("Last active")}{":"}{' '}{sess.last_active_at ? new Date(sess.last_active_at).toLocaleString() : 'Just now'}</span>
                  </div>
                </div>))}
            </div>
          </div>)}

      </div>

    </div>);
}

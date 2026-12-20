'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import AdminForm from 'src/component/marketing/developer/forms/AdminForm';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function DevelopersPage() {
  const { t } = useTranslation('common');
    const [developers, setDevelopers] = useState<any>([]);
    const [modules, setModules] = useState<any>([]);
    const [roles, setRoles] = useState<any>([]);
    const [currentUser, setCurrentUser] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [resendingEmail, setResendingEmail] = useState<any>(null);
    const [updatingStatusId, setUpdatingStatusId] = useState<any>(null);
    const [actionNotice, setActionNotice] = useState<any>({ text: '', type: 'info' });
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [showAddForm, setShowAddForm] = useState<any>(false);
    const [expandedDevIds, setExpandedDevIds] = useState<any>([]);
    const router = useRouter();
    const [editingDev, setEditingDev] = useState<any>(null);
    const [editFormData, setEditFormData] = useState<any>({
        name: '',
        phone: '',
        role_id: '',
        is_active: true,
        password: '',
    });
    const [editLoading, setEditLoading] = useState<any>(false);
    const [editError, setEditError] = useState<any>('');
    const [permsDev, setPermsDev] = useState<any>(null);
    const [permsMap, setPermsMap] = useState<any>({});
    const [permsLoading, setPermsLoading] = useState<any>(false);
    const [permsError, setPermsError] = useState<any>('');
    const [permSearch, setPermSearch] = useState<any>('');
    const fetchDevelopers = async (showLoading: any = false) => {
        try {
            if (showLoading)
                setLoading(true);
            const res = await fetch('/api/developer/devs/list');
            const data = await res.json();
            if (data.success) {
                setDevelopers(data.records || []);
                if (Array.isArray(data.modules)) {
                    setModules(data.modules);
                }
                if (Array.isArray(data.roles)) {
                    setRoles(data.roles);
                }
                if (data.currentUser) {
                    setCurrentUser(data.currentUser);
                }
            }
        }
        catch (e: any) {
            console.error(e);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let ignore = false;
        Promise.all([
            fetch('/api/developer/devs/list').then((r: any) => r.json()).catch(() => null),
            fetch('/api/developer/me').then((r: any) => r.json()).catch(() => null),
        ]).then(([adminData, meData]: any) => {
            if (ignore)
                return;
            if (adminData && adminData.success) {
                setDevelopers(adminData.records || []);
                if (Array.isArray(adminData.modules)) {
                    setModules(adminData.modules);
                }
                if (Array.isArray(adminData.roles)) {
                    setRoles(adminData.roles);
                }
                if (adminData.currentUser) {
                    setCurrentUser(adminData.currentUser);
                }
            }
            if (meData && meData.success && (meData.user || meData.developer)) {
                setCurrentUser(meData.user || meData.developer);
            }
            setLoading(false);
        });
        return () => {
            ignore = true;
        };
    }, []);
    const permissions = Array.isArray(currentUser?.permissions) ? currentUser.permissions : [];
    const isUserAdmin = Boolean(permissions.includes('developers') ||
        Number(currentUser?.id) === 1);
    const activeDevCount = developers.filter((d: any) => d.is_active).length;
    const handleToggleExpandDev = (id: any) => {
        setExpandedDevIds((prev: any) => prev.includes(id) ? prev.filter((item: any) => item !== id) : [...prev, id]);
    };
    const handleToggleExpandAll = () => {
        if (expandedDevIds.length === filteredDevelopers.length) {
            setExpandedDevIds([]);
        }
        else {
            setExpandedDevIds(filteredDevelopers.map((d: any) => d.id));
        }
    };
    const handleToggleStatus = async (dev: any) => {
        setUpdatingStatusId(dev.id);
        setActionNotice({ text: '', type: 'info' });
        try {
            const nextActive = !dev.is_active;
            const res = await fetch('/api/developer/devs', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'toggle_status',
                    id: dev.id,
                    is_active: nextActive,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setDevelopers((prev: any) => prev.map((d: any) => (d.id === dev.id ? { ...d, is_active: nextActive } : d)));
                setActionNotice({
                    text: `Developer ${dev.name} is now ${nextActive ? 'Active' : 'Inactive'}.`,
                    type: 'success',
                });
            }
            else {
                setActionNotice({ text: data.error || 'Failed to update status.', type: 'error' });
            }
        }
        catch (err: any) {
            setActionNotice({ text: err.message || 'Network error updating status.', type: 'error' });
        }
        finally {
            setUpdatingStatusId(null);
        }
    };
    const handleResendCode = async (email: any) => {
        setResendingEmail(email);
        setActionNotice({ text: '', type: 'info' });
        try {
            const res = await fetch('/api/developer/me/resend-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email }),
            });
            const data = await res.json();
            if (data.success) {
                setActionNotice({ text: `Activation link sent to ${email}.`, type: 'success' });
            }
            else {
                setActionNotice({ text: data.error || 'Failed to send activation code.', type: 'error' });
            }
        }
        catch (err: any) {
            setActionNotice({ text: err.message || 'Network error sending code.', type: 'error' });
        }
        finally {
            setResendingEmail(null);
        }
    };
    const [confirmDeleteDevId, setConfirmDeleteDevId] = useState<any>(null);
    const handleDeleteDeveloper = async (devId: any) => {
        try {
            const res = await fetch(`/api/developer/devs?id=${devId}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setConfirmDeleteDevId(null);
                setDevelopers((prev: any) => prev.filter((d: any) => d.id !== devId));
                setActionNotice({ text: 'Developer deleted successfully.', type: 'success' });
            }
            else {
                setActionNotice({ text: data.error || 'Failed to delete developer.', type: 'error' });
            }
        }
        catch (err: any) {
            setActionNotice({ text: err.message || 'Network error deleting developer.', type: 'error' });
        }
    };
    const handleOpenEdit = (dev: any) => {
        setEditingDev(dev);
        setEditFormData({
            name: dev.name || '',
            phone: dev.phone || '',
            role_id: dev.role_id || (roles[0]?.id || ''),
            is_active: dev.is_active !== false,
            password: '',
        });
        setEditError('');
    };
    const handleSaveEdit = async (e: any) => {
        e.preventDefault();
        if (!editingDev)
            return;
        setEditLoading(true);
        setEditError('');
        try {
            const payload: any = {
                id: editingDev.id,
                name: editFormData.name.trim(),
                phone: editFormData.phone.trim(),
                role_id: editFormData.role_id || null,
                is_active: editFormData.is_active,
            };
            if (editFormData.password && editFormData.password.trim()) {
                payload.password = editFormData.password.trim();
            }
            const res = await fetch('/api/developer/devs', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                const assignedRole = roles.find((r: any) => String(r.id) === String(payload.role_id));
                setDevelopers((prev: any) => prev.map((d: any) => d.id === editingDev.id
                    ? {
                        ...d,
                        name: payload.name,
                        phone: payload.phone,
                        role_id: payload.role_id,
                        role_name: assignedRole?.name || d.role_name,
                        role_slug: assignedRole?.slug || d.role_slug,
                        is_active: payload.is_active,
                    }
                    : d));
                setEditingDev(null);
                setActionNotice({ text: `Account for ${payload.name} updated successfully.`, type: 'success' });
            }
            else {
                setEditError(data.error || 'Failed to update account.');
            }
        }
        catch (err: any) {
            setEditError(err.message || 'Network error updating account.');
        }
        finally {
            setEditLoading(false);
        }
    };
    const handleOpenPermissions = (dev: any) => {
        setPermsDev(dev);
        setPermsError('');
        setPermSearch('');
        const initial: any = {};
        const existing = dev.permissions || {};
        for (const mod of modules) {
            const p = existing[mod.slug] || {};
            initial[mod.slug] = {
                can_view: Boolean(p.can_view ?? false),
                can_create: Boolean(p.can_create ?? false),
                can_edit: Boolean(p.can_edit ?? false),
                can_delete: Boolean(p.can_delete ?? false),
                module_id: mod.id,
                module_name: mod.name,
            };
        }
        setPermsMap(initial);
    };
    const handleSavePermissions = async (e: any) => {
        e.preventDefault();
        if (!permsDev)
            return;
        setPermsLoading(true);
        setPermsError('');
        try {
            const res = await fetch('/api/developer/devs', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'update_permissions',
                    id: permsDev.id,
                    permissions: permsMap,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setDevelopers((prev: any) => prev.map((d: any) => d.id === permsDev.id
                    ? {
                        ...d,
                        permissions: permsMap,
                        allowedModules: Object.keys(permsMap).filter((k: any) => permsMap[k]?.can_view),
                    }
                    : d));
                setPermsDev(null);
                setActionNotice({
                    text: `Module permissions updated for ${permsDev.name}.`,
                    type: 'success',
                });
            }
            else {
                setPermsError(data.error || 'Failed to update module permissions.');
            }
        }
        catch (err: any) {
            setPermsError(err.message || 'Network error saving permissions.');
        }
        finally {
            setPermsLoading(false);
        }
    };
    const handleSelectAllPerms = (grantAllActions: any = false) => {
        setPermsMap((prev: any) => {
            const next: any = { ...prev };
            for (const mod of modules) {
                next[mod.slug] = {
                    can_view: true,
                    can_create: grantAllActions,
                    can_edit: grantAllActions,
                    can_delete: grantAllActions,
                    module_id: mod.id,
                    module_name: mod.name,
                };
            }
            return next;
        });
    };
    const handleDeselectAllPerms = () => {
        setPermsMap((prev: any) => {
            const next: any = { ...prev };
            for (const mod of modules) {
                next[mod.slug] = {
                    can_view: false,
                    can_create: false,
                    can_edit: false,
                    can_delete: false,
                    module_id: mod.id,
                    module_name: mod.name,
                };
            }
            return next;
        });
    };
    const filteredDevelopers = developers.filter((d: any) => {
        if (!searchTerm)
            return true;
        const term = searchTerm.toLowerCase();
        return ((d.name || '').toLowerCase().includes(term) ||
            (d.email || '').toLowerCase().includes(term) ||
            (d.phone || '').toLowerCase().includes(term) ||
            (d.role_name || '').toLowerCase().includes(term));
    });
    const filteredModulesForModal = modules.filter((m: any) => {
        if (!permSearch)
            return true;
        const q = permSearch.toLowerCase();
        return ((m.name || '').toLowerCase().includes(q) ||
            (m.slug || '').toLowerCase().includes(q) ||
            (m.description || '').toLowerCase().includes(q));
    });
    return (<div className="w-full space-y-4">
      {actionNotice.text && (<div className={`p-3 rounded-lg border text-xs font-normal flex items-center justify-between ${actionNotice.type === 'error'
                ? 'bg-primary-soft border-primary-border text-primary'
                : actionNotice.type === 'success'
                    ? 'bg-secondary-soft border-secondary-border text-secondary'
                    : 'bg-surface-muted border-border text-fg'}`}>
          <span>{actionNotice.text}</span>
          <button type="button" onClick={() => setActionNotice({ text: '', type: 'info' })} className="text-fg-muted hover:text-fg ml-2 cursor-pointer font-medium">
            ✕
          </button>
        </div>)}

      {editingDev && (<div className="magic-card w-full p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-fg">{t("Edit Developer Account")}</h3>
                <p className="text-[11px] text-fg-muted">{t("Update account credentials and details")}</p>
              </div>
              <button type="button" onClick={() => setEditingDev(null)} className="text-fg-muted hover:text-fg text-sm cursor-pointer">
                ✕
              </button>
            </div>

            {editError && (<div className="p-2.5 rounded-lg bg-primary-soft border border-primary-border text-primary text-xs font-normal">
                {editError}
              </div>)}

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-fg mb-1">
                  {t("Full Name")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" required value={editFormData.name} onChange={(e: any) => setEditFormData({ ...editFormData, name: e.target.value })} className="input-style py-1.5 text-xs"/>
              </div>

              <div>
                <label className="block text-xs font-medium text-fg mb-1">
                  {t("Phone Number")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="tel" required value={editFormData.phone} onChange={(e: any) => setEditFormData({ ...editFormData, phone: e.target.value })} className="input-style py-1.5 text-xs"/>
              </div>

              <div>
                <label className="block text-xs font-medium text-fg mb-1">{t("Email Address")}</label>
                <input type="email" disabled value={editingDev.email} className="input-style py-1.5 text-xs bg-surface-muted text-fg-muted cursor-not-allowed font-mono"/>
              </div>

              <div>
                <label className="block text-xs font-medium text-fg mb-1">{t("Developer Role")}</label>
                <select value={editFormData.role_id} onChange={(e: any) => setEditFormData({ ...editFormData, role_id: e.target.value })} className="input-style py-1.5 text-xs">
                  {roles.map((r: any) => (<option key={r.id} value={r.id}>
                      {r.name}
                    </option>))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-fg mb-1">{t("Account Status")}</label>
                <select value={editFormData.is_active ? 'active' : 'inactive'} onChange={(e: any) => setEditFormData({ ...editFormData, is_active: e.target.value === 'active' })} className="input-style py-1.5 text-xs">
                  <option value="active">{t("Active")}</option>
                  <option value="inactive">{t("Inactive")}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-fg mb-1">
                  {t("Reset Password")}{' '}<span className="text-fg-subtle font-normal">{"("}{t("Leave blank to keep unchanged")}{")"}</span>
                </label>
                <input type="password" name="edit_dev_password" autoComplete="new-password" value={editFormData.password} onChange={(e: any) => setEditFormData({ ...editFormData, password: e.target.value })} className="input-style py-1.5 text-xs"/>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button type="button" onClick={() => setEditingDev(null)} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={editLoading} className="magic-btn-primary py-1.5 px-3.5 text-xs disabled:opacity-50 cursor-pointer">
                  {editLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
        </div>)}

      {permsDev && (<div className="magic-card w-full flex flex-col overflow-hidden">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-fg">
                  {t("Module Permissions")}{":"}{' '}{permsDev.name}
                </h3>
                <p className="text-xs text-fg-muted mt-0.5">
                  Combine platform modules directly with this developer ({permsDev.email})
                </p>
              </div>
              <button type="button" onClick={() => setPermsDev(null)} className="text-fg-muted hover:text-fg text-sm cursor-pointer">
                ✕
              </button>
            </div>

            {permsError && (<div className="m-4 p-3 rounded-lg bg-primary-soft border border-primary-border text-primary text-xs">
                {permsError}
              </div>)}

            <div className="px-4 py-2.5 bg-bg-subtle border-b border-border flex flex-col sm:flex-row items-center justify-between gap-2">
              <input type="text" value={permSearch} onChange={(e: any) => setPermSearch(e.target.value)} className="input-style w-full sm:w-64 py-1 text-xs"/>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => handleSelectAllPerms(false)} className="magic-btn-secondary py-1 px-2 text-[11px] cursor-pointer">
                  {t("View All")}</button>
                <button type="button" onClick={() => handleSelectAllPerms(true)} className="magic-btn-secondary py-1 px-2 text-[11px] cursor-pointer">
                  {t("Full Access All")}</button>
                <button type="button" onClick={handleDeselectAllPerms} className="magic-btn-secondary py-1 px-2 text-[11px] cursor-pointer">
                  {t("Deselect All")}</button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border text-fg-muted text-[10px] uppercase font-semibold">
                    <th className="pb-2">{t("SaaS Module")}</th>
                    <th className="pb-2 text-center w-16">{t("View")}</th>
                    <th className="pb-2 text-center w-16">{t("Create")}</th>
                    <th className="pb-2 text-center w-16">{t("Edit")}</th>
                    <th className="pb-2 text-center w-16">{t("Delete")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-fg">
                  {filteredModulesForModal.map((mod: any) => {
                const current = permsMap[mod.slug] || {
                    can_view: false,
                    can_create: false,
                    can_edit: false,
                    can_delete: false,
                };
                const handleToggle = (field: any) => {
                    setPermsMap((prev: any) => ({
                        ...prev,
                        [mod.slug]: {
                            ...current,
                            [field]: !current[field],
                        },
                    }));
                };
                return (<tr key={mod.slug} className="hover:bg-surface-hover transition-colors">
                        <td className="py-2">
                          <div className="font-semibold text-fg">
                            {mod.name}
                          </div>
                        </td>
                        <td className="py-2 text-center">
                          <input type="checkbox" checked={Boolean(current.can_view)} onChange={() => handleToggle('can_view')} className="rounded border-border accent-primary cursor-pointer"/>
                        </td>
                        <td className="py-2 text-center">
                          <input type="checkbox" checked={Boolean(current.can_create)} onChange={() => handleToggle('can_create')} className="rounded border-border accent-primary cursor-pointer"/>
                        </td>
                        <td className="py-2 text-center">
                          <input type="checkbox" checked={Boolean(current.can_edit)} onChange={() => handleToggle('can_edit')} className="rounded border-border accent-primary cursor-pointer"/>
                        </td>
                        <td className="py-2 text-center">
                          <input type="checkbox" checked={Boolean(current.can_delete)} onChange={() => handleToggle('can_delete')} className="rounded border-border accent-primary cursor-pointer"/>
                        </td>
                      </tr>);
            })}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-border flex items-center justify-end gap-2 bg-bg-subtle">
              <button type="button" onClick={() => setPermsDev(null)} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
                {t("Cancel")}</button>
              <button type="button" disabled={permsLoading} onClick={handleSavePermissions} className="magic-btn-primary py-1.5 px-4 text-xs disabled:opacity-50 cursor-pointer">
                {permsLoading ? 'Saving...' : 'Save Permissions'}
              </button>
            </div>
        </div>)}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 magic-card p-5">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">{t("Developers Team")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Manage platform engineers, assign roles, and audit access privileges.")}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={handleToggleExpandAll} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
            {expandedDevIds.length === filteredDevelopers.length && filteredDevelopers.length > 0
            ? 'Collapse All Details'
            : 'Expand All Details'}
          </button>
          <button type="button" onClick={() => fetchDevelopers(true)} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
            {t("Refresh")}</button>
          {isUserAdmin && (<button type="button" onClick={() => setShowAddForm(!showAddForm)} className="magic-btn-primary py-1.5 px-3 text-xs cursor-pointer">
              {showAddForm ? 'Hide Form' : 'Add Developer'}
            </button>)}
        </div>
      </div>

      {showAddForm && isUserAdmin && (<AdminForm apiEndpoint="/api/developer/devs" roles={roles} onSuccess={() => {
                setShowAddForm(false);
                fetchDevelopers();
            }} onCancel={() => setShowAddForm(false)}/>)}

      <div className="magic-card p-5 space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="w-full sm:w-72">
            <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
              {t("Search Developers")}</label>
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style py-1.5 text-xs"/>
          </div>
          <div className="text-xs text-fg-muted font-normal self-end sm:self-center tabular-nums">
            {t("Showing")}{' '}{filteredDevelopers.length} {t("of")}{' '}{developers.length} {t("developers")}</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border text-fg-muted text-[10px] uppercase font-semibold">
                <th className="pb-2 w-10">{t("ID")}</th>
                <th className="pb-2">{t("Developer")}</th>
                <th className="pb-2">{t("Phone Number")}</th>
                <th className="pb-2">{t("Role")}</th>
                <th className="pb-2">{t("Modules")}</th>
                <th className="pb-2">{t("Status")}</th>
                <th className="pb-2">{t("Verification")}</th>
                <th className="pb-2">{t("Last Login")}</th>
                <th className="pb-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-normal text-fg">
              {loading ? (<tr>
                  <td colSpan={9} className="py-8 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading developers..."/>
                  </td>
                </tr>) : filteredDevelopers.length === 0 ? (<tr>
                  <td colSpan={9} className="py-8 text-center text-fg-subtle font-normal">{t("No developer records found.")}</td>
                </tr>) : (filteredDevelopers.map((dev: any) => {
            const isVerified = dev.is_verified === true || dev.isVerified === true;
            const isActive = dev.is_active !== false && dev.isActive !== false;
            const allowedCount = dev.allowedModules?.length || Object.keys(dev.permissions || {}).length || 0;
            const totalMods = modules.length || 41;
            const isExpanded = expandedDevIds.includes(dev.id);
            return (<tr key={dev.id} className="group">
                      <td colSpan={9} className="p-0">
                        <div className="flex items-center px-2 py-2.5 hover:bg-surface-hover transition-colors">
                          <div className="w-10 font-mono text-fg-muted shrink-0 tabular-nums">#{dev.id}</div>
                          <div className="flex-1 min-w-[180px] pr-3">
                            <div className="font-semibold text-fg">{dev.name}</div>
                            <div className="font-mono text-[11px] text-fg-muted">{dev.email}</div>
                          </div>
                          <div className="w-32 min-w-[120px] font-mono text-[11px] text-fg-muted pr-3 shrink-0 tabular-nums">
                            {dev.phone || '—'}
                          </div>
                          <div className="w-36 min-w-[130px] pr-3 shrink-0">
                            <span className="magic-pill magic-pill-primary text-[11px]">
                              {dev.role_name || 'Software Engineer'}
                            </span>
                          </div>
                          <div className="w-28 min-w-[100px] pr-3 shrink-0">
                            <button type="button" onClick={() => handleOpenPermissions(dev)} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface-muted hover:bg-surface-hover text-fg text-[11px] font-medium border border-border transition-colors cursor-pointer tabular-nums">
                              <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                              <span>{allowedCount}/{totalMods}</span>
                            </button>
                          </div>
                          <div className="w-20 min-w-[70px] pr-3 shrink-0">
                            <button type="button" disabled={!isUserAdmin || updatingStatusId === dev.id || (isActive && activeDevCount <= 1)} onClick={() => handleToggleStatus(dev)} className={`magic-pill text-[10px] cursor-pointer ${isActive
                    ? 'magic-pill-secondary'
                    : 'bg-surface-muted text-fg-muted border-border'} disabled:opacity-50`}>
                              {updatingStatusId === dev.id ? 'Updating...' : isActive ? 'Active' : 'Inactive'}
                            </button>
                          </div>
                          <div className="w-28 min-w-[100px] pr-3 shrink-0">
                            {isVerified ? (<span className="magic-pill magic-pill-secondary text-[10px]">
                                {t("Verified")}</span>) : (<div className="flex items-center gap-1.5">
                                <span className="magic-pill magic-pill-primary text-[10px]">
                                  {t("Unverified")}</span>
                                <button type="button" disabled={resendingEmail === dev.email} onClick={() => handleResendCode(dev.email)} className="text-[10px] text-fg-muted hover:text-fg hover:underline font-medium cursor-pointer">
                                  {resendingEmail === dev.email ? 'Sending...' : 'Resend'}
                                </button>
                              </div>)}
                          </div>
                          <div className="w-24 min-w-[90px] font-mono text-fg-muted text-[11px] pr-3 shrink-0 tabular-nums">
                            {dev.last_login_at || dev.lastLoginAt
                    ? new Date(dev.last_login_at || dev.lastLoginAt).toLocaleDateString()
                    : 'Never'}
                          </div>
                          <div className="w-44 min-w-[160px] text-right shrink-0">
                            <div className="flex items-center justify-end gap-1.5">
                              <button type="button" onClick={() => handleToggleExpandDev(dev.id)} className={`px-2 py-1 rounded-md text-xs font-medium cursor-pointer border transition-colors ${isExpanded
                    ? 'bg-primary text-light border-primary'
                    : 'border-border bg-surface text-fg hover:bg-surface-hover'}`}>
                                {isExpanded ? 'Hide Info' : 'Show Info'}
                              </button>
                              {isUserAdmin && (<>
                                  <button type="button" onClick={() => handleOpenEdit(dev)} className="magic-btn-secondary py-1 px-2 text-xs cursor-pointer">
                                    {t("Edit")}</button>
                                  {confirmDeleteDevId === dev.id ? (<span className="inline-flex items-center gap-1">
                                      <button type="button" onClick={() => handleDeleteDeveloper(dev.id)} className="magic-btn-primary py-1 px-2 text-xs cursor-pointer">
                                        {t("Confirm")}</button>
                                      <button type="button" onClick={() => setConfirmDeleteDevId(null)} className="magic-btn-secondary py-1 px-2 text-xs cursor-pointer">
                                        {t("Cancel")}</button>
                                    </span>) : (<button type="button" onClick={() => setConfirmDeleteDevId(dev.id)} className="px-2 py-1 rounded-md border border-primary-border text-primary hover:bg-primary-soft text-xs font-medium cursor-pointer transition-colors">
                                      {t("Delete")}</button>)}
                                </>)}
                            </div>
                          </div>
                        </div>

                        {isExpanded && (<div className="px-6 py-4 bg-bg-subtle border-t border-b border-border space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                              <div className="p-3 bg-surface rounded-lg border border-border space-y-1">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
                                  {t("Role & Security")}</div>
                                <div className="font-semibold text-fg">
                                  {dev.role_name || 'Standard Developer'}
                                </div>
                                {dev.role_description && (<p className="text-[11px] text-fg-muted pt-1">
                                    {dev.role_description}
                                  </p>)}
                              </div>

                              <div className="p-3 bg-surface rounded-lg border border-border space-y-1">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
                                  {t("Direct Contact")}</div>
                                <div className="font-mono text-fg text-xs">
                                  {t("Phone")}{":"}{' '}{dev.phone}
                                </div>
                                <div className="font-mono text-fg text-xs">
                                  {t("Email")}{":"}{' '}{dev.email}
                                </div>
                              </div>

                              <div className="p-3 bg-surface rounded-lg border border-border space-y-1">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
                                  {t("Account Lifecycle")}</div>
                                <div className="text-[11px] text-fg-muted tabular-nums">
                                  {t("Created")}{":"}{' '}{dev.created_at ? new Date(dev.created_at).toLocaleString() : 'N/A'}
                                </div>
                                <div className="text-[11px] text-fg-muted tabular-nums">
                                  {t("Updated")}{":"}{' '}{dev.updated_at ? new Date(dev.updated_at).toLocaleString() : 'N/A'}
                                </div>
                                <div className="text-[11px] text-fg-muted tabular-nums">
                                  {t("Last Login")}{":"}{' '}{dev.last_login_at ? new Date(dev.last_login_at).toLocaleString() : 'Never'}
                                </div>
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                                Permitted Modules ({dev.allowedModules?.length || 0} {t("Allowed")}{")"}</div>
                              <div className="flex flex-wrap gap-1.5">
                                {Array.isArray(dev.allowedModules) && dev.allowedModules.length > 0 ? (dev.allowedModules.map((slug: any) => {
                        const p = dev.permissions?.[slug] || {};
                        const modObj = modules.find((m: any) => m.slug === slug);
                        return (<span key={slug} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-surface border border-border text-fg">
                                        <span>{modObj?.name || slug}</span>
                                        {p.can_create && <span className="text-[8px] px-1 rounded bg-secondary-soft text-secondary">C</span>}
                                        {p.can_edit && <span className="text-[8px] px-1 rounded bg-primary-soft text-primary">E</span>}
                                        {p.can_delete && <span className="text-[8px] px-1 rounded bg-primary-soft text-primary">D</span>}
                                      </span>);
                    })) : (<span className="text-xs text-fg-subtle">{t("No permitted modules assigned to this developer.")}</span>)}
                              </div>
                            </div>
                          </div>)}
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}

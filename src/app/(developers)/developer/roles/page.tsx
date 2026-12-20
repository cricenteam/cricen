'use client';
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function RolesPage() {
  const { t } = useTranslation('common');
    const [roles, setRoles] = useState<any>([]);
    const [modules, setModules] = useState<any>([]);
    const [permissions, setPermissions] = useState<any>({});
    const [developers, setDevelopers] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [actionNotice, setActionNotice] = useState<any>({ text: '', type: 'info' });
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [expandedRoleIds, setExpandedRoleIds] = useState<any>([]);
    const [showRoleModal, setShowRoleModal] = useState<any>(false);
    const [editingRole, setEditingRole] = useState<any>(null);
    const [roleForm, setRoleForm] = useState<any>({ name: '', description: '', is_active: true });
    const [roleLoading, setRoleLoading] = useState<any>(false);
    const [roleError, setRoleError] = useState<any>('');
    const [readOnly, setReadOnly] = useState<any>(true);
    const [activePermsRole, setActivePermsRole] = useState<any>(null);
    const [activePermsMap, setActivePermsMap] = useState<any>({});
    const [permsSearch, setPermsSearch] = useState<any>('');
    const [permsLoading, setPermsLoading] = useState<any>(false);
    const [permsError, setPermsError] = useState<any>('');
    const [activeDevsRole, setActiveDevsRole] = useState<any>(null);
    const [selectedDevIds, setSelectedDevIds] = useState<any>([]);
    const [devsAssignLoading, setDevsAssignLoading] = useState<any>(false);
    const fetchRoleData = async (showLoading: any = false) => {
        try {
            if (showLoading)
                setLoading(true);
            const res = await fetch('/api/developer/roles');
            const data = await res.json();
            if (data.success) {
                setRoles(data.roles || []);
                setModules(data.modules || []);
                setPermissions(data.permissions || {});
                setDevelopers(data.developers || []);
            }
            else {
                setActionNotice({ text: data.error || 'Failed to load roles data.', type: 'error' });
            }
        }
        catch (err: any) {
            setActionNotice({ text: err.message || 'Network error fetching roles.', type: 'error' });
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchRoleData(true);
    }, []);
    const handleToggleExpandRole = (id: any) => {
        setExpandedRoleIds((prev: any) => prev.includes(id) ? prev.filter((item: any) => item !== id) : [...prev, id]);
    };
    const handleToggleExpandAllRoles = () => {
        if (expandedRoleIds.length === filteredRoles.length && filteredRoles.length > 0) {
            setExpandedRoleIds([]);
        }
        else {
            setExpandedRoleIds(filteredRoles.map((r: any) => r.id));
        }
    };
    const handleOpenCreateRole = () => {
        setEditingRole(null);
        setRoleForm({ name: '', description: '', is_active: true });
        setRoleError('');
        setReadOnly(true);
        setShowRoleModal(true);
    };
    const handleOpenEditRole = (role: any) => {
        setEditingRole(role);
        setRoleForm({
            name: role.name || '',
            description: role.description || '',
            is_active: role.is_active !== false,
        });
        setRoleError('');
        setReadOnly(true);
        setShowRoleModal(true);
    };
    const handleSaveRole = async (e: any) => {
        e.preventDefault();
        setRoleLoading(true);
        setRoleError('');
        const generatedSlug = roleForm.name
            .toLowerCase()
            .trim()
            .replace(/\s+/g, '-')
            .replace(/[^\w\-]+/g, '');
        try {
            if (editingRole) {
                const res = await fetch('/api/developer/roles', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id: editingRole.id,
                        name: roleForm.name.trim(),
                        slug: editingRole.is_system ? undefined : generatedSlug,
                        description: roleForm.description.trim(),
                        is_active: roleForm.is_active,
                    }),
                });
                const data = await res.json();
                if (data.success) {
                    setShowRoleModal(false);
                    setActionNotice({ text: `Role "${roleForm.name}" updated successfully.`, type: 'success' });
                    fetchRoleData();
                }
                else {
                    setRoleError(data.error || 'Failed to update role.');
                }
            }
            else {
                const res = await fetch('/api/developer/roles', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'create_role',
                        name: roleForm.name.trim(),
                        slug: generatedSlug,
                        description: roleForm.description.trim(),
                        is_active: roleForm.is_active,
                    }),
                });
                const data = await res.json();
                if (data.success) {
                    setShowRoleModal(false);
                    setActionNotice({ text: `Role "${roleForm.name}" created successfully.`, type: 'success' });
                    fetchRoleData();
                }
                else {
                    setRoleError(data.error || 'Failed to create role.');
                }
            }
        }
        catch (err: any) {
            setRoleError(err.message || 'Error processing role request.');
        }
        finally {
            setRoleLoading(false);
        }
    };
    const handleDeleteRole = async (role: any) => {
        if (role.is_system) {
            setActionNotice({ text: 'System roles are protected and cannot be deleted.', type: 'error' });
            return;
        }
        
        try {
            const res = await fetch(`/api/developer/roles?id=${role.id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setActionNotice({ text: `Role "${role.name}" deleted successfully.`, type: 'success' });
                fetchRoleData();
            }
            else {
                setActionNotice({ text: data.error || 'Failed to delete role.', type: 'error' });
            }
        }
        catch (err: any) {
            setActionNotice({ text: err.message || 'Error deleting role.', type: 'error' });
        }
    };
    const handleOpenPermsModal = (role: any) => {
        setActivePermsRole(role);
        setPermsError('');
        setPermsSearch('');
        const rolePerms = permissions[role.id] || {};
        const initialMap: any = {};
        for (const mod of modules) {
            const existing = rolePerms[mod.slug] || {};
            initialMap[mod.slug] = {
                can_view: Boolean(existing.can_view),
                can_create: Boolean(existing.can_create),
                can_edit: Boolean(existing.can_edit),
                can_delete: Boolean(existing.can_delete),
                module_id: mod.id,
                module_name: mod.name,
            };
        }
        setActivePermsMap(initialMap);
    };
    const handleSavePerms = async (e: any) => {
        e.preventDefault();
        if (!activePermsRole)
            return;
        setPermsLoading(true);
        setPermsError('');
        try {
            const res = await fetch('/api/developer/roles', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'update_permissions',
                    role_id: activePermsRole.id,
                    permissions: activePermsMap,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setActivePermsRole(null);
                setActionNotice({ text: `Module permissions for role "${activePermsRole.name}" updated successfully.`, type: 'success' });
                fetchRoleData();
            }
            else {
                setPermsError(data.error || 'Failed to save permissions.');
            }
        }
        catch (err: any) {
            setPermsError(err.message || 'Error saving module permissions.');
        }
        finally {
            setPermsLoading(false);
        }
    };
    const handleSelectAllPerms = (grantAllActions: any = false) => {
        setActivePermsMap((prev: any) => {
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
    const handleRevokeAllPerms = () => {
        setActivePermsMap((prev: any) => {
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
    const handleOpenDevsModal = (role: any) => {
        setActiveDevsRole(role);
        const assignedIds = developers
            .filter((d: any) => String(d.role_id) === String(role.id))
            .map((d: any) => d.id);
        setSelectedDevIds(assignedIds);
    };
    const handleToggleDevSelection = (devId: any) => {
        setSelectedDevIds((prev: any) => {
            if (prev.includes(devId)) {
                return prev.filter((id: any) => id !== devId);
            }
            return [...prev, devId];
        });
    };
    const currentAssignedDevs = useMemo(() => {
        if (!activeDevsRole)
            return [];
        return developers.filter((d: any) => String(d.role_id) === String(activeDevsRole.id));
    }, [activeDevsRole, developers]);
    const unassignedDevs = useMemo(() => {
        return developers.filter((d: any) => !d.role_id);
    }, [developers]);
    const otherRoleDevsCount = useMemo(() => {
        if (!activeDevsRole)
            return 0;
        return developers.filter((d: any) => d.role_id && String(d.role_id) !== String(activeDevsRole.id)).length;
    }, [activeDevsRole, developers]);
    const handleSaveDevAssignments = async () => {
        if (!activeDevsRole)
            return;
        setDevsAssignLoading(true);
        try {
            const relevantDevs = developers.filter((d: any) => String(d.role_id) === String(activeDevsRole.id) || !d.role_id);
            for (const dev of relevantDevs) {
                const isCurrentlyAssigned = String(dev.role_id) === String(activeDevsRole.id);
                const shouldBeAssigned = selectedDevIds.includes(dev.id);
                if (isCurrentlyAssigned !== shouldBeAssigned) {
                    await fetch('/api/developer/roles', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            action: 'assign_developer',
                            developer_id: dev.id,
                            role_id: shouldBeAssigned ? activeDevsRole.id : null,
                        }),
                    });
                }
            }
            setActiveDevsRole(null);
            setActionNotice({ text: `Developer assignments for role "${activeDevsRole.name}" updated successfully.`, type: 'success' });
            fetchRoleData();
        }
        catch (err: any) {
            setActionNotice({ text: err.message || 'Failed to update developer assignments.', type: 'error' });
        }
        finally {
            setDevsAssignLoading(false);
        }
    };
    const filteredRoles = useMemo(() => {
        if (!searchTerm.trim())
            return roles;
        const q = searchTerm.toLowerCase().trim();
        return roles.filter((r: any) => (r.name || '').toLowerCase().includes(q) ||
            (r.description || '').toLowerCase().includes(q));
    }, [roles, searchTerm]);
    const filteredModulesInModal = useMemo(() => {
        if (!permsSearch.trim())
            return modules;
        const q = permsSearch.toLowerCase().trim();
        return modules.filter((m: any) => (m.name || '').toLowerCase().includes(q) ||
            (m.description || '').toLowerCase().includes(q));
    }, [modules, permsSearch]);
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

      <div className="magic-card p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold tracking-tight text-fg">
              {t("Roles & Permissions")}</h1>
            <span className="magic-pill text-[10px] font-mono tabular-nums">
              {roles.length} {t("Roles")}</span>
          </div>
          <p className="text-xs text-fg-muted font-normal mt-0.5">
            {t("Create roles, configure granular module permissions, and manage developer authority levels.")}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={handleToggleExpandAllRoles} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
            {expandedRoleIds.length === filteredRoles.length && filteredRoles.length > 0
            ? 'Collapse All Details'
            : 'Expand All Details'}
          </button>
          <button type="button" onClick={handleOpenCreateRole} className="magic-btn-primary py-1.5 px-3 text-xs cursor-pointer shrink-0">
            {"+ "}{t("Add New Role")}</button>
        </div>
      </div>

      <div className="magic-card p-5 space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="w-full sm:w-72">
            <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
              {t("Search Roles")}</label>
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style py-1.5 text-xs"/>
          </div>
          <div className="text-xs text-fg-muted font-normal self-end sm:self-center tabular-nums">
            {t("Showing")}{' '}{filteredRoles.length} {t("of")}{' '}{roles.length} {t("roles")}</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border text-fg-muted text-[10px] uppercase font-semibold">
                <th className="pb-2 w-10">{t("ID")}</th>
                <th className="pb-2">{t("Role Name")}</th>
                <th className="pb-2">{t("Type")}</th>
                <th className="pb-2">{t("Developers")}</th>
                <th className="pb-2">{t("Allowed Modules")}</th>
                <th className="pb-2">{t("Status")}</th>
                <th className="pb-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-normal text-fg">
              {loading ? (<tr>
                  <td colSpan={7} className="py-8 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading developer roles..."/>
                  </td>
                </tr>) : filteredRoles.length === 0 ? (<tr>
                  <td colSpan={7} className="py-8 text-center text-fg-subtle font-normal">
                    {t("No developer roles matching your search criteria.")}</td>
                </tr>) : (filteredRoles.map((role: any) => {
            const devCount = role.developer_count || 0;
            const allowedMods = role.allowed_modules_count || 0;
            const isActive = role.is_active !== false;
            const isExpanded = expandedRoleIds.includes(role.id);
            const rolePerms = permissions[role.id] || {};
            const assignedDevs = developers.filter((d: any) => String(d.role_id) === String(role.id));
            return (<tr key={role.id} className="group">
                      <td colSpan={7} className="p-0">
                        <div className="flex items-center px-2 py-2.5 hover:bg-surface-hover transition-colors">
                          <div className="w-10 font-mono text-fg-muted shrink-0 tabular-nums">#{role.id}</div>
                          <div className="flex-1 min-w-[200px] pr-3">
                            <div className="font-semibold text-fg">
                              {role.name}
                            </div>
                          </div>
                          <div className="w-28 min-w-[100px] pr-3 shrink-0">
                            <span className={`magic-pill text-[9px] uppercase tracking-wider ${role.is_system
                    ? 'magic-pill-primary'
                    : 'bg-surface-muted border-border text-fg-muted'}`}>
                              {role.is_system ? 'System' : 'Custom'}
                            </span>
                          </div>
                          <div className="w-32 min-w-[110px] pr-3 shrink-0">
                            <button type="button" onClick={() => handleOpenDevsModal(role)} className="text-fg hover:text-primary font-medium text-xs underline cursor-pointer tabular-nums transition-colors">
                              {devCount} {devCount === 1 ? 'Developer' : 'Developers'}
                            </button>
                          </div>
                          <div className="w-36 min-w-[120px] pr-3 shrink-0">
                            <button type="button" onClick={() => handleOpenPermsModal(role)} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface-muted hover:bg-surface-hover text-fg text-[11px] font-medium border border-border transition-colors cursor-pointer tabular-nums">
                              <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                              <span>{allowedMods} / {modules.length} {t("Modules")}</span>
                            </button>
                          </div>
                          <div className="w-24 min-w-[80px] pr-3 shrink-0">
                            <span className={`magic-pill text-[10px] ${isActive
                    ? 'magic-pill-secondary'
                    : 'bg-surface-muted text-fg-muted border-border'}`}>
                              {isActive ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                          <div className="w-56 min-w-[210px] text-right shrink-0">
                            <div className="flex items-center justify-end gap-1.5">
                              <button type="button" onClick={() => handleToggleExpandRole(role.id)} className={`px-2 py-1 rounded-md text-xs font-medium cursor-pointer border transition-colors ${isExpanded
                    ? 'bg-primary text-light border-primary'
                    : 'border-border bg-surface text-fg hover:bg-surface-hover'}`}>
                                {isExpanded ? 'Hide Info' : 'Show Info'}
                              </button>
                              <button type="button" onClick={() => handleOpenPermsModal(role)} className="magic-btn-primary py-1 px-2 text-xs cursor-pointer">
                                {t("Permissions")}</button>
                              <button type="button" onClick={() => handleOpenDevsModal(role)} className="magic-btn-secondary py-1 px-2 text-xs cursor-pointer">
                                {t("Assign")}</button>
                              <button type="button" onClick={() => handleOpenEditRole(role)} className="magic-btn-secondary py-1 px-2 text-xs cursor-pointer">
                                {t("Edit")}</button>
                              {!role.is_system && (confirmInlineDeleteKey === ("handleDeleteRole:" + String(role.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDeleteRole(role); setConfirmInlineDeleteKey(null); }} className="magic-btn-primary py-0.5 px-2 text-[11px] cursor-pointer">{t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="magic-btn-secondary py-0.5 px-2 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDeleteRole:" + String(role.id))} className="px-2 py-1 rounded-md border border-primary-border text-primary hover:bg-primary-soft text-xs cursor-pointer font-medium transition-colors">
                                  {t("Delete")}</button>))}
                            </div>
                          </div>
                        </div>

                        {isExpanded && (<div className="px-6 py-4 bg-bg-subtle border-t border-b border-border space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                              <div className="p-3 bg-surface rounded-lg border border-border space-y-1">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
                                  {t("Role Description")}</div>
                                <p className="text-fg leading-relaxed text-xs">
                                  {role.description || 'No description provided for this role.'}
                                </p>
                                <div className="text-[11px] text-fg-muted pt-1 font-mono tabular-nums">
                                  {t("Created")}{":"}{' '}{role.created_at ? new Date(role.created_at).toLocaleString() : 'N/A'}
                                </div>
                              </div>

                              <div className="p-3 bg-surface rounded-lg border border-border space-y-1">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
                                  Assigned Developers ({assignedDevs.length})
                                </div>
                                {assignedDevs.length > 0 ? (<div className="flex flex-wrap gap-1.5 pt-1">
                                    {assignedDevs.map((dev: any) => (<span key={dev.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-surface-muted text-fg border border-border font-medium">
                                        <span>{dev.name}</span>
                                        <span className="text-[10px] text-fg-muted">({dev.email})</span>
                                      </span>))}
                                  </div>) : (<div className="text-xs text-fg-subtle pt-1">
                                    {t("No developers currently assigned to this role.")}</div>)}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                                Allowed Modules for Role ({allowedMods} {t("of")}{' '}{modules.length} {t("Enabled")}{")"}</div>
                              <div className="flex flex-wrap gap-1.5">
                                {modules.filter((m: any) => rolePerms[m.slug]?.can_view).length > 0 ? (modules
                        .filter((m: any) => rolePerms[m.slug]?.can_view)
                        .map((m: any) => {
                        const p = rolePerms[m.slug] || {};
                        return (<span key={m.slug} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-surface border border-border text-fg">
                                          <span>{m.name}</span>
                                          {p.can_create && <span className="text-[8px] px-1 rounded bg-secondary-soft text-secondary">C</span>}
                                          {p.can_edit && <span className="text-[8px] px-1 rounded bg-primary-soft text-primary">E</span>}
                                          {p.can_delete && <span className="text-[8px] px-1 rounded bg-primary-soft text-primary">D</span>}
                                        </span>);
                    })) : (<span className="text-xs text-fg-subtle">{t("No modules permitted for this role.")}</span>)}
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

      {showRoleModal && (<div className="magic-card w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-fg">
                  {editingRole ? 'Edit Developer Role' : 'Create Developer Role'}
                </h3>
                <p className="text-[11px] text-fg-muted mt-0.5">
                  {t("Define authority title, operational scope, and status.")}</p>
              </div>
              <button type="button" onClick={() => setShowRoleModal(false)} className="text-fg-muted hover:text-fg text-sm cursor-pointer">
                ✕
              </button>
            </div>

            {roleError && (<div className="p-2.5 rounded-lg bg-primary-soft border border-primary-border text-primary text-xs">
                {roleError}
              </div>)}

            <form onSubmit={handleSaveRole} autoComplete="off" className="space-y-3">
              <input type="text" name="decoy_role_prevent_autofill" tabIndex={-1} aria-hidden="true" className="sr-only opacity-0 absolute -z-50 pointer-events-none h-0 w-0"/>

              <div>
                <label className="block text-xs font-medium text-fg mb-1">
                  {t("Role Name")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" name="role_name" required readOnly={readOnly} onFocus={() => setReadOnly(false)} onPointerDown={() => setReadOnly(false)} value={roleForm.name} onChange={(e: any) => setRoleForm({ ...roleForm, name: e.target.value })} className="input-style py-1.5 text-xs"/>
              </div>

              <div>
                <label className="block text-xs font-medium text-fg mb-1">
                  {t("Role Description")}</label>
                <textarea rows={3} value={roleForm.description} readOnly={readOnly} onFocus={() => setReadOnly(false)} onPointerDown={() => setReadOnly(false)} onChange={(e: any) => setRoleForm({ ...roleForm, description: e.target.value })} className="input-style py-1.5 text-xs resize-none"/>
              </div>

              <div>
                <label className="block text-xs font-medium text-fg mb-1">
                  {t("Role Status")}</label>
                <select value={roleForm.is_active ? 'active' : 'inactive'} onChange={(e: any) => setRoleForm({ ...roleForm, is_active: e.target.value === 'active' })} className="input-style py-1.5 text-xs">
                  <option value="active">{t("Active")}</option>
                  <option value="inactive">{t("Inactive")}</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button type="button" onClick={() => setShowRoleModal(false)} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={roleLoading} className="magic-btn-primary py-1.5 px-3.5 text-xs disabled:opacity-50 cursor-pointer">
                  {roleLoading ? 'Saving...' : editingRole ? 'Update Role' : 'Create Role'}
                </button>
              </div>
            </form>
        </div>)}

      {activePermsRole && (<div className="magic-card w-full flex flex-col overflow-hidden">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-fg">
                  {t("Module Permissions")}{":"}{' '}{activePermsRole.name}
                </h3>
                <p className="text-xs text-fg-muted mt-0.5">
                  {t("Configure granular View, Create, Edit, and Delete module capabilities for this role.")}</p>
              </div>
              <button type="button" onClick={() => setActivePermsRole(null)} className="text-fg-muted hover:text-fg text-sm cursor-pointer">
                ✕
              </button>
            </div>

            {permsError && (<div className="m-4 p-3 rounded-lg bg-primary-soft border border-primary-border text-primary text-xs">
                {permsError}
              </div>)}

            <div className="px-4 py-2.5 bg-bg-subtle border-b border-border flex flex-col sm:flex-row items-center justify-between gap-2">
              <input type="text" value={permsSearch} onChange={(e: any) => setPermsSearch(e.target.value)} className="input-style w-full sm:w-64 py-1 text-xs"/>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => handleSelectAllPerms(false)} className="magic-btn-secondary py-1 px-2.5 text-xs cursor-pointer">
                  {t("View Only All")}</button>
                <button type="button" onClick={() => handleSelectAllPerms(true)} className="magic-btn-secondary py-1 px-2.5 text-xs cursor-pointer">
                  {t("Full Access All")}</button>
                <button type="button" onClick={handleRevokeAllPerms} className="magic-btn-secondary py-1 px-2.5 text-xs cursor-pointer">
                  {t("Revoke All")}</button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border text-fg-muted text-[10px] uppercase font-semibold">
                    <th className="pb-2">{t("Platform Module")}</th>
                    <th className="pb-2 text-center w-20">{t("View")}</th>
                    <th className="pb-2 text-center w-20">{t("Create")}</th>
                    <th className="pb-2 text-center w-20">{t("Edit")}</th>
                    <th className="pb-2 text-center w-20">{t("Delete")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-fg">
                  {filteredModulesInModal.map((mod: any) => {
                const current = activePermsMap[mod.slug] || {
                    can_view: false,
                    can_create: false,
                    can_edit: false,
                    can_delete: false,
                };
                const handleToggleField = (field: any) => {
                    setActivePermsMap((prev: any) => {
                        const nextMod: any = {
                            ...current,
                            [field]: !current[field],
                        };
                        if (field !== 'can_view' && !current.can_view && !current[field]) {
                            nextMod.can_view = true;
                        }
                        return {
                            ...prev,
                            [mod.slug]: nextMod,
                        };
                    });
                };
                return (<tr key={mod.slug} className="hover:bg-surface-hover transition-colors">
                        <td className="py-2.5">
                          <div className="font-semibold text-fg">
                            {mod.name}
                          </div>
                        </td>
                        <td className="py-2.5 text-center">
                          <input type="checkbox" checked={Boolean(current.can_view)} onChange={() => handleToggleField('can_view')} className="rounded border-border accent-primary cursor-pointer"/>
                        </td>
                        <td className="py-2.5 text-center">
                          <input type="checkbox" checked={Boolean(current.can_create)} onChange={() => handleToggleField('can_create')} className="rounded border-border accent-primary cursor-pointer"/>
                        </td>
                        <td className="py-2.5 text-center">
                          <input type="checkbox" checked={Boolean(current.can_edit)} onChange={() => handleToggleField('can_edit')} className="rounded border-border accent-primary cursor-pointer"/>
                        </td>
                        <td className="py-2.5 text-center">
                          <input type="checkbox" checked={Boolean(current.can_delete)} onChange={() => handleToggleField('can_delete')} className="rounded border-border accent-primary cursor-pointer"/>
                        </td>
                      </tr>);
            })}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-border flex items-center justify-end gap-2 bg-bg-subtle">
              <button type="button" onClick={() => setActivePermsRole(null)} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
                {t("Cancel")}</button>
              <button type="button" disabled={permsLoading} onClick={handleSavePerms} className="magic-btn-primary py-1.5 px-4 text-xs disabled:opacity-50 cursor-pointer">
                {permsLoading ? 'Saving...' : 'Save Permissions'}
              </button>
            </div>
        </div>)}

      {activeDevsRole && (<div className="magic-card w-full flex flex-col overflow-hidden">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-fg">
                  {t("Assign Developers")}{":"}{' '}{activeDevsRole.name}
                </h3>
                <p className="text-xs text-fg-muted mt-0.5">
                  {t("Manage assigned members or select from unassigned developers.")}</p>
              </div>
              <button type="button" onClick={() => setActiveDevsRole(null)} className="text-fg-muted hover:text-fg text-sm cursor-pointer">
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div>
                <div className="flex items-center justify-between pb-1.5 border-b border-border">
                  <span className="text-xs font-semibold text-fg">
                    Currently Assigned ({currentAssignedDevs.length})
                  </span>
                  <span className="text-[10px] text-fg-subtle">
                    {t("Uncheck to remove developer from this role")}</span>
                </div>
                {currentAssignedDevs.length === 0 ? (<div className="text-xs text-fg-subtle py-3 text-center bg-bg-subtle rounded-lg mt-2">
                    {t("No developers currently assigned to this role.")}</div>) : (<div className="space-y-1.5 mt-2">
                    {currentAssignedDevs.map((dev: any) => {
                    const isChecked = selectedDevIds.includes(dev.id);
                    return (<label key={dev.id} className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer transition-colors ${isChecked
                            ? 'border-primary-border bg-primary-soft'
                            : 'border-border hover:bg-surface-hover opacity-60'}`}>
                          <div className="flex items-center gap-2.5">
                            <input type="checkbox" checked={isChecked} onChange={() => handleToggleDevSelection(dev.id)} className="rounded border-border accent-primary cursor-pointer"/>
                            <div>
                              <div className="text-xs font-semibold text-fg">
                                {dev.name}
                              </div>
                              <div className="text-[11px] font-mono text-fg-muted">
                                {dev.email} {dev.phone ? `• ${dev.phone}` : ''}
                              </div>
                            </div>
                          </div>
                        </label>);
                })}
                  </div>)}
              </div>

              <div>
                <div className="flex items-center justify-between pb-1.5 border-b border-border">
                  <span className="text-xs font-semibold text-fg">
                    Available Unassigned Developers ({unassignedDevs.length})
                  </span>
                  <span className="text-[10px] text-fg-subtle">
                    {t("Check to add unassigned developer to this role")}</span>
                </div>
                {unassignedDevs.length === 0 ? (<div className="text-xs text-fg-subtle py-3 text-center bg-bg-subtle rounded-lg mt-2">
                    {t("All registered developers already belong to their assigned roles.")}</div>) : (<div className="space-y-1.5 mt-2">
                    {unassignedDevs.map((dev: any) => {
                    const isChecked = selectedDevIds.includes(dev.id);
                    return (<label key={dev.id} className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer transition-colors ${isChecked
                            ? 'border-primary-border bg-primary-soft'
                            : 'border-border hover:bg-surface-hover'}`}>
                          <div className="flex items-center gap-2.5">
                            <input type="checkbox" checked={isChecked} onChange={() => handleToggleDevSelection(dev.id)} className="rounded border-border accent-primary cursor-pointer"/>
                            <div>
                              <div className="text-xs font-semibold text-fg">
                                {dev.name}
                              </div>
                              <div className="text-[11px] font-mono text-fg-muted">
                                {dev.email} {dev.phone ? `• ${dev.phone}` : ''}
                              </div>
                            </div>
                          </div>
                        </label>);
                })}
                  </div>)}
              </div>

              {otherRoleDevsCount > 0 && (<div className="p-2.5 rounded-lg bg-bg-subtle border border-border text-[11px] text-fg-muted">
                  {t("Notice")}{":"}{' '}{otherRoleDevsCount} {t("other")}{' '}{otherRoleDevsCount === 1 ? 'developer is' : 'developers are'} already assigned to other roles. Each developer can only hold one role. To switch a developer to this role, edit their account directly in Developers Team.
                </div>)}
            </div>

            <div className="p-4 border-t border-border flex items-center justify-between bg-bg-subtle">
              <span className="text-xs text-fg-muted tabular-nums">
                {selectedDevIds.length} {t("developers selected")}</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setActiveDevsRole(null)} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
                  {t("Cancel")}</button>
                <button type="button" disabled={devsAssignLoading} onClick={handleSaveDevAssignments} className="magic-btn-primary py-1.5 px-4 text-xs disabled:opacity-50 cursor-pointer">
                  {devsAssignLoading ? 'Saving...' : 'Save Assignments'}
                </button>
              </div>
            </div>
        </div>)}
    </div>);
}

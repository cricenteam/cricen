'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { FiRefreshCw, FiPlus, FiX, FiEdit2, FiTrash2, FiHome } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function HostelsListPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [hostels, setHostels] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({});
  const [currency, setCurrency] = useState('BDT');
  const [permissions, setPermissions] = useState({ canView: true, canCreate: true, canEdit: true, canDelete: true });

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGender, setSelectedGender] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Inline create/edit & delete confirm state (no popup modals)
  const [formOpen, setFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingHostel, setEditingHostel] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);

  const [formData, setFormData] = useState<any>({
    name: '',
    code: '',
    gender: 'male',
    provost_teacher_id: '',
    contact_number: '',
    email: '',
    location: '',
    description: '',
    total_floors: 1,
    capacity: 0,
    monthly_fee: 0,
    is_active: true,
  });

  const fetchHostels = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      if (selectedGender !== 'all') params.set('gender', selectedGender);
      if (selectedStatus !== 'all') params.set('status', selectedStatus);
      const res = await fetch(getApiEndpoint(`admin-panel/hostels?${params.toString()}`), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load hostels.');
      const p = data.payload || data;
      setHostels(p.hostels || []);
      setTeachers(p.teachers || []);
      setStats(p.stats || {});
      setCurrency(data.currency || p.currency || 'BDT');
      if (data.permissions || p.permissions) setPermissions(data.permissions || p.permissions);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load hostels.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, searchTerm, selectedGender, selectedStatus]);

  useEffect(() => {
    fetchHostels();
  }, [fetchHostels]);

  const openCreateForm = () => {
    setEditingHostel(null);
    setFormData({
      name: '',
      code: '',
      gender: 'male',
      provost_teacher_id: '',
      contact_number: '',
      email: '',
      location: '',
      description: '',
      total_floors: 1,
      capacity: 0,
      monthly_fee: 0,
      is_active: true,
    });
    setFormOpen(true);
  };

  const openEditForm = (h: any) => {
    setEditingHostel(h);
    setFormData({
      name: h.name || '',
      code: h.code || '',
      gender: h.gender || 'male',
      provost_teacher_id: h.provost_teacher_id ? String(h.provost_teacher_id) : '',
      contact_number: h.contact_number || '',
      email: h.email || '',
      location: h.location || '',
      description: h.description || '',
      total_floors: h.total_floors || 1,
      capacity: h.capacity || 0,
      monthly_fee: h.monthly_fee || 0,
      is_active: h.is_active !== false,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels'), {
        method: editingHostel ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(editingHostel ? { id: editingHostel.id, ...formData } : formData),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save hostel.');
      toast.success(data.message || 'Hostel saved.');
      setFormOpen(false);
      await fetchHostels();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(getApiEndpoint(`admin-panel/hostels?id=${deleteTarget.id}`), {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to delete hostel.');
      toast.success('Hostel deleted.');
      setDeleteTarget(null);
      await fetchHostels();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiHome className="text-primary" /> {t('Hostels Management')}
          </h1>
          <p className="text-xs text-fg-muted">
            {t('Configure campus hostels, assign Teacher Provosts, and inspect vacant, pending, and allocated seat totals.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchHostels} className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
            <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
          </button>
          {permissions.canCreate && (
            <button type="button" onClick={openCreateForm} className="magic-btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
              <FiPlus className="w-3.5 h-3.5" /> {t('Add Hostel')}
            </button>
          )}
        </div>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: t('Total Hostels'), value: stats.total_hostels ?? hostels.length },
          { label: t('Total Seats'), value: stats.total_seats ?? 0 },
          { label: t('Vacant Seats'), value: stats.vacant_seats ?? stats.total_available ?? 0, tone: 'primary' },
          { label: t('Pending Seats'), value: stats.pending_seats ?? 0, tone: 'secondary' },
          { label: t('Allocated Seats'), value: stats.allocated_seats ?? stats.total_allocated ?? 0 },
        ].map((k, i) => (
          <div key={i} className="magic-card p-3 space-y-1">
            <div className="text-[11px] text-fg-muted">{k.label}</div>
            <div className={`text-lg font-semibold font-mono ${k.tone === 'primary' ? 'text-primary' : k.tone === 'secondary' ? 'text-secondary' : 'text-fg'}`}>
              {k.value}
            </div>
          </div>
        ))}
      </div>

      {/* Inline Create / Edit Form */}
      {formOpen && (
        <form onSubmit={handleSubmit} className="magic-card border-primary-border p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-xs font-semibold text-fg uppercase tracking-wider">
              {editingHostel ? `${t('Edit Hostel')}: ${editingHostel.name}` : t('Create New Hostel')}
            </h2>
            <button type="button" onClick={() => setFormOpen(false)} className="text-fg-muted hover:text-fg cursor-pointer">
              <FiX className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Hostel Name')} *</label>
              <input required value={formData.name} onChange={(e) => setFormData((p: any) => ({ ...p, name: e.target.value }))} className="input-style py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Code')}</label>
              <input value={formData.code} onChange={(e) => setFormData((p: any) => ({ ...p, code: e.target.value }))} className="input-style py-1.5 text-xs" placeholder="HST-01" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Gender')}</label>
              <select value={formData.gender} onChange={(e) => setFormData((p: any) => ({ ...p, gender: e.target.value }))} className="input-style py-1.5 text-xs">
                <option value="male">{t('Male')}</option>
                <option value="female">{t('Female')}</option>
                <option value="co-ed">{t('Co-Ed')}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Assigned Provost (Teacher)')}</label>
              <select value={formData.provost_teacher_id} onChange={(e) => setFormData((p: any) => ({ ...p, provost_teacher_id: e.target.value }))} className="input-style py-1.5 text-xs">
                <option value="">-- {t('Unassigned')} --</option>
                {teachers.map((tch) => (
                  <option key={tch.id} value={tch.id}>
                    {tch.name} {tch.designation ? `(${tch.designation})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Default Monthly Fee')} ({currency})</label>
              <input type="number" min={0} step="0.01" value={formData.monthly_fee} onChange={(e) => setFormData((p: any) => ({ ...p, monthly_fee: e.target.value }))} className="input-style py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Total Floors')}</label>
              <input type="number" min={1} value={formData.total_floors} onChange={(e) => setFormData((p: any) => ({ ...p, total_floors: Number(e.target.value) }))} className="input-style py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Contact Phone')}</label>
              <input value={formData.contact_number} onChange={(e) => setFormData((p: any) => ({ ...p, contact_number: e.target.value }))} className="input-style py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Location')}</label>
              <input value={formData.location} onChange={(e) => setFormData((p: any) => ({ ...p, location: e.target.value }))} className="input-style py-1.5 text-xs" />
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 text-xs text-fg">
              <input type="checkbox" checked={formData.is_active} onChange={(e) => setFormData((p: any) => ({ ...p, is_active: e.target.checked }))} />
              {t('Active Hostel')}
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setFormOpen(false)} className="magic-btn-secondary text-xs py-1.5 px-3 cursor-pointer">{t('Cancel')}</button>
              <button type="submit" disabled={isSubmitting} className="magic-btn-primary text-xs py-1.5 px-4 cursor-pointer">
                {isSubmitting ? t('Saving...') : t('Save Hostel')}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Inline Delete Confirmation */}
      {deleteTarget && (
        <div className="magic-card border-secondary-border bg-secondary-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-secondary font-medium">
            {t('Confirm deletion of hostel')} <strong>{deleteTarget.name}</strong>? {t('Only hostels with no pending or allocated occupants can be deleted.')}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setDeleteTarget(null)} className="magic-btn-secondary text-xs py-1 px-3 cursor-pointer">{t('Cancel')}</button>
            <button type="button" disabled={deleting} onClick={handleDelete} className="px-3 py-1 rounded bg-secondary text-light text-xs font-medium cursor-pointer">
              {deleting ? t('Deleting...') : t('Confirm Delete')}
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="magic-card p-3 flex flex-wrap items-center gap-2.5">
        <input
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={t('Search hostel name, code, provost...')}
          className="input-style py-1.5 text-xs flex-1 min-w-[200px]"
        />
        <select value={selectedGender} onChange={(e) => setSelectedGender(e.target.value)} className="input-style py-1.5 text-xs w-auto">
          <option value="all">{t('All Genders')}</option>
          <option value="male">{t('Male')}</option>
          <option value="female">{t('Female')}</option>
          <option value="co-ed">{t('Co-Ed')}</option>
        </select>
        <select value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)} className="input-style py-1.5 text-xs w-auto">
          <option value="all">{t('All Status')}</option>
          <option value="active">{t('Active')}</option>
          <option value="inactive">{t('Inactive')}</option>
        </select>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center"><TenantLoader /></div>
      ) : (
        <div className="magic-card overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
              <tr>
                <th className="py-2.5 px-3">{t('Hostel')}</th>
                <th className="py-2.5 px-3">{t('Provost')}</th>
                <th className="py-2.5 px-3">{t('Rooms')}</th>
                <th className="py-2.5 px-3">{t('Vacant / Pending / Allocated')}</th>
                <th className="py-2.5 px-3">{t('Base Monthly')}</th>
                <th className="py-2.5 px-3 text-right">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {hostels.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-fg-subtle">{t('No hostels found.')}</td>
                </tr>
              ) : (
                hostels.map((h) => (
                  <tr key={h.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-fg">{h.name}</div>
                      <div className="text-[11px] text-fg-muted">{h.code || '—'} &bull; {h.gender}</div>
                    </td>
                    <td className="py-2.5 px-3 text-fg">{h.provost_name || t('Unassigned')}</td>
                    <td className="py-2.5 px-3 font-mono">{h.total_rooms ?? 0}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      <span className="text-primary font-semibold">{h.vacant_seats ?? h.available_seats ?? 0}</span> /{' '}
                      <span className="text-secondary font-semibold">{h.pending_seats ?? 0}</span> /{' '}
                      <span>{h.allocated_seats ?? 0}</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono">{currency} {Number(h.monthly_fee || 0).toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-right space-x-2">
                      <Link href={tenantUrl(`/admin-panel/hostels-room?hostel_id=${h.id}`)} className="text-primary hover:underline text-[11px]">
                        {t('Rooms')}
                      </Link>
                      {permissions.canEdit && (
                        <button type="button" onClick={() => openEditForm(h)} className="text-primary hover:underline cursor-pointer">
                          <FiEdit2 className="inline w-3.5 h-3.5" />
                        </button>
                      )}
                      {permissions.canDelete && (
                        <button type="button" onClick={() => setDeleteTarget(h)} className="text-secondary hover:underline cursor-pointer">
                          <FiTrash2 className="inline w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

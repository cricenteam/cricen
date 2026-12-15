'use client';
import React, { useState, useEffect, useCallback } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import Link from 'next/link';
import { FiRefreshCw, FiPlus, FiX, FiEdit2, FiTrash2 } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ResidenceListPage() {
  const { t: __t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [loading, setLoading] = useState(true);
  const [halls, setHalls] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({
    total_halls: 0,
    total_rooms: 0,
    total_seats: 0,
    total_allocated: 0,
    total_available: 0,
  });
  const [currency, setCurrency] = useState('BDT');
  const [permissions, setPermissions] = useState({ canView: true, canCreate: true, canEdit: true, canDelete: true });
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedGender, setSelectedGender] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingHall, setEditingHall] = useState<any>(null);
  const [deleteConfirmHall, setDeleteConfirmHall] = useState<any>(null);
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

  const fetchHalls = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (appliedSearch.trim()) params.set('search', appliedSearch.trim());
      if (selectedGender !== 'all') params.set('gender', selectedGender);
      if (selectedStatus !== 'all') params.set('status', selectedStatus);
      const url = getApiEndpoint(`/staff/panel/residence/halls?${params.toString()}`);
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load halls.');
      }
      setHalls(data.payload?.halls || []);
      setTeachers(data.payload?.teachers || []);
      setStats(data.payload?.stats || {});
      if (data.currency || data.payload?.currency) setCurrency(data.currency || data.payload.currency);
      if (data.permissions || data.payload?.permissions) setPermissions(data.permissions || data.payload.permissions);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, appliedSearch, selectedGender, selectedStatus]);

  useEffect(() => {
    fetchHalls();
  }, [fetchHalls]);

  const openCreateModal = () => {
    setEditingHall(null);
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
    setIsModalOpen(true);
  };

  const openEditModal = (hall: any) => {
    setEditingHall(hall);
    setFormData({
      name: hall.name || '',
      code: hall.code || '',
      gender: hall.gender || 'male',
      provost_teacher_id: hall.provost_teacher_id ? String(hall.provost_teacher_id) : '',
      contact_number: hall.contact_number || '',
      email: hall.email || '',
      location: hall.location || '',
      description: hall.description || '',
      total_floors: hall.total_floors || 1,
      capacity: hall.capacity || 0,
      monthly_fee: hall.monthly_fee || 0,
      is_active: hall.is_active ?? true,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Hall name is required.');
      return;
    }
    try {
      setIsSubmitting(true);
      const url = getApiEndpoint('/staff/panel/residence/halls');
      const method = editingHall ? 'PUT' : 'POST';
      const cleanFormData = {
        ...formData,
        provost_teacher_id: formData.provost_teacher_id ? parseInt(formData.provost_teacher_id, 10) : null,
      };
      const bodyData = editingHall ? { id: editingHall.id, ...cleanFormData } : cleanFormData;
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save hall.');
      }
      toast.success(data.message || (editingHall ? 'Hall updated!' : 'Hall created!'));
      setIsModalOpen(false);
      setEditingHall(null);
      fetchHalls();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmHall) return;
    try {
      setDeleting(true);
      const url = getApiEndpoint(`/staff/panel/residence/halls?id=${deleteConfirmHall.id}`);
      const res = await fetch(url, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to delete hall.');
      }
      toast.success(data.message || 'Hall deleted successfully.');
      setDeleteConfirmHall(null);
      fetchHalls();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const occupancyRate = stats.total_seats > 0
    ? Math.round((stats.total_allocated / stats.total_seats) * 100)
    : 0;

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {__t("Halls & Dormitory Management")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {__t("Configure student residence halls, provosts, floor plans, and monitor overall room and seat occupancy.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchHalls}
            disabled={loading}
            className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer transition flex items-center gap-1.5"
          >
            <FiRefreshCw className="w-3.5 h-3.5" />
            <span>{__t("Refresh")}</span>
          </button>

          {permissions.canCreate && (
            <button
              onClick={() => {
                if (isModalOpen) {
                  setIsModalOpen(false);
                  setEditingHall(null);
                } else {
                  openCreateModal();
                }
              }}
              className={`px-3.5 py-1.5 rounded text-xs font-semibold cursor-pointer transition flex items-center gap-1.5 shadow-2xs ${
                isModalOpen
                  ? 'bg-secondary hover:bg-secondary-dark text-white'
                  : 'bg-primary hover:bg-primary-dark text-white'
              }`}
            >
              {isModalOpen ? <FiX className="w-3.5 h-3.5" /> : <FiPlus className="w-3.5 h-3.5" />}
              <span>{isModalOpen ? 'Close Form' : 'Create Hall'}</span>
            </button>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="bg-white dark:bg-slate-900 border-2 border-primary/30 rounded-lg p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] uppercase font-bold text-primary dark:text-primary-light tracking-wider">
                {editingHall ? 'Edit Facility Record' : 'New Residence Facility'}
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingHall ? `Editing Hall: ${editingHall.name}` : 'Create New Residence Hall'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsModalOpen(false);
                setEditingHall(null);
              }}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
            >
              <FiX className="w-3.5 h-3.5" /> {__t("Close")}</button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              <div className="sm:col-span-2 md:col-span-1">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Hall Name")}{' '}<span className="text-secondary">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Code / Abbreviation")}</label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Gender Designation")}</label>
                <select
                  value={formData.gender}
                  onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer"
                >
                  <option value="male">Male (Boys)</option>
                  <option value="female">Female (Girls)</option>
                  <option value="co-ed">{__t("Co-ed")}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Hall Provost (Assign Teacher)
                </label>
                <select
                  value={formData.provost_teacher_id}
                  onChange={(e) => setFormData({ ...formData, provost_teacher_id: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer"
                >
                  <option value="">{__t("No Provost Assigned")}</option>
                  {teachers.map((t: any) => (
                    <option key={t.id} value={t.id}>
                      {t.name}{t.designation ? ` — ${t.designation}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Total Floors")}</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={formData.total_floors}
                  onChange={(e) => setFormData({ ...formData, total_floors: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Contact Phone Number")}</label>
                <input
                  type="text"
                  value={formData.contact_number}
                  onChange={(e) => setFormData({ ...formData, contact_number: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Monthly Fee Default ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={formData.monthly_fee}
                  onChange={(e) => setFormData({ ...formData, monthly_fee: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Target Bed Capacity")}</label>
                <input
                  type="number"
                  min={0}
                  value={formData.capacity}
                  onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Contact Email Address")}</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Campus Location / Address")}</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Description / Amenities")}</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>

              <div className="sm:col-span-3 flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="hall_active_check"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded border-slate-300 text-primary cursor-pointer"
                />
                <label htmlFor="hall_active_check" className="text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  {__t("Hall is Active & Open for Room Allocations")}</label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingHall(null);
                }}
                className="px-3.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {__t("Cancel")}</button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-60 transition"
              >
                {isSubmitting ? 'Saving...' : editingHall ? 'Update Hall' : 'Save Hall'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Total Halls")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{stats.total_halls || 0}</span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{__t("Facilities")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Total Rooms")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{stats.total_rooms || 0}</span>
            <span className="text-[10px] font-medium text-slate-500">{__t("Configured")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Total Seats")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{stats.total_seats || 0}</span>
            <span className="text-[10px] font-medium text-slate-500">{__t("Capacity")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary-light tracking-wider">{__t("Available Seats")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary dark:text-primary-light font-mono">{stats.total_available || 0}</span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{__t("Vacant")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary-light tracking-wider">{__t("Occupancy Rate")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary dark:text-secondary-light font-mono">{occupancyRate}%</span>
            <span className="text-[10px] font-medium text-slate-500">{stats.total_allocated || 0} {__t("Occupied")}</span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 shadow-2xs space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchTerm.trim());
          }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800"
        >
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <input
              type="text"
              placeholder={__t("Search hall name, code, provost...")}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (!e.target.value.trim() && appliedSearch) setAppliedSearch('');
              }}
              className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary transition"
            />
            <button
              type="submit"
              className="px-3 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-medium cursor-pointer"
            >
              {__t("Filter")}</button>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedGender}
              onChange={(e) => setSelectedGender(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer outline-none"
            >
              <option value="all">{__t("All Gender Halls")}</option>
              <option value="male">Male (Boys)</option>
              <option value="female">Female (Girls)</option>
              <option value="co-ed">{__t("Co-ed")}</option>
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer outline-none"
            >
              <option value="all">{__t("All Status")}</option>
              <option value="active">{__t("Active Only")}</option>
              <option value="inactive">{__t("Inactive Only")}</option>
            </select>
          </div>
        </form>

        {loading ? (
          <TenantLoader fullScreen={false} size="sm" />
        ) : halls.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-400">
            <p className="font-semibold text-slate-700 dark:text-slate-300">{__t("No residence halls found.")}</p>
            <p className="mt-1">{__t("Click \"Create Hall\" above to set up a dormitory or residence building.")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">{__t("Hall Name & Code")}</th>
                  <th className="px-3 py-2.5">{__t("Type / Gender")}</th>
                  <th className="px-3 py-2.5">{__t("Provost & Contact")}</th>
                  <th className="px-3 py-2.5">{__t("Monthly Fee")}</th>
                  <th className="px-3 py-2.5">{__t("Rooms")}</th>
                  <th className="px-3 py-2.5">{__t("Seats & Occupancy")}</th>
                  <th className="px-3 py-2.5">{__t("Status")}</th>
                  <th className="px-3 py-2.5 text-right">{__t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {halls.map((hall: any) => {
                  const hallOccPercent = hall.total_seats > 0
                    ? Math.round((hall.allocated_seats / hall.total_seats) * 100)
                    : 0;
                  return (
                    <tr key={hall.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-white">{hall.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {hall.code ? `Code: ${hall.code} • ` : ''}
                          {hall.total_floors} {hall.total_floors === 1 ? 'Floor' : 'Floors'}
                          {hall.location ? ` • ${hall.location}` : ''}
                        </div>
                      </td>

                      <td className="px-3 py-2.5 capitalize">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${
                            hall.gender === 'female'
                              ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border-secondary/30'
                              : hall.gender === 'male'
                                ? 'bg-primary/10 text-primary dark:text-primary-light border-primary/30'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {hall.gender === 'male' ? 'Boys' : hall.gender === 'female' ? 'Girls' : 'Co-ed'}
                        </span>
                      </td>

                      <td className="px-3 py-2.5">
                        <div className="text-slate-800 dark:text-slate-200 font-medium">
                          {hall.provost_name || 'Provost not assigned'}
                        </div>
                        {hall.provost_designation && (
                          <div className="text-[10px] text-primary dark:text-primary-light">
                            {hall.provost_designation}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-400 font-mono">
                          {hall.contact_number || hall.provost_phone || hall.email || hall.provost_email || '—'}
                        </div>
                      </td>

                      <td className="px-3 py-2.5 font-mono text-slate-800 dark:text-slate-200">
                        {currency} {parseFloat(hall.monthly_fee || 0).toLocaleString()}
                      </td>

                      <td className="px-3 py-2.5 font-mono">
                        <span className="font-bold text-slate-900 dark:text-white">{hall.total_rooms || 0}</span>
                        <span className="text-[10px] text-slate-400"> {__t("rooms")}</span>
                      </td>

                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-semibold text-slate-900 dark:text-white text-[11px]">
                            {hall.allocated_seats || 0} / {hall.total_seats || 0}
                          </span>
                          <span className="text-[10px] text-slate-400">({hallOccPercent}%)</span>
                          <span className="text-[10px] text-primary dark:text-primary-light font-medium ml-auto">
                            {hall.available_seats || 0} {__t("vacant")}</span>
                        </div>
                        <div className="w-32 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${hallOccPercent > 85 ? 'bg-secondary' : 'bg-primary'}`}
                            style={{ width: `${Math.min(100, hallOccPercent)}%` }}
                          />
                        </div>
                      </td>

                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${
                            hall.is_active
                              ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {hall.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td className="px-3 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                        <Link
                          href={tenantUrl(`/staff-panel/residence-room?hall_id=${hall.id}`)}
                          className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-medium transition"
                        >
                          {__t("Manage Rooms")}{" →"}</Link>
                        {permissions.canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isModalOpen && editingHall?.id === hall.id) {
                                setIsModalOpen(false);
                                setEditingHall(null);
                              } else {
                                openEditModal(hall);
                              }
                            }}
                            className={`px-2 py-1 rounded border text-[11px] font-medium cursor-pointer transition inline-flex items-center gap-1 ${
                              isModalOpen && editingHall?.id === hall.id
                                ? 'border-secondary bg-secondary/10 text-secondary-dark dark:text-secondary-light'
                                : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <FiEdit2 className="w-3 h-3" />
                            <span>{isModalOpen && editingHall?.id === hall.id ? 'Close' : 'Edit'}</span>
                          </button>
                        )}
                        {permissions.canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmHall(hall)}
                            className="px-2 py-1 rounded border border-secondary/30 text-secondary dark:text-secondary-light hover:bg-secondary/10 text-[11px] font-medium cursor-pointer inline-flex items-center gap-1"
                          >
                            <FiTrash2 className="w-3 h-3" />
                            <span>{__t("Delete")}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {deleteConfirmHall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-md w-full p-5 shadow-xl space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {__t("Delete Hall")}{" \""}{deleteConfirmHall.name}&quot;?
            </h3>
            <p className="text-slate-600 dark:text-slate-400">
              {__t("Deleting this hall removes all associated rooms and seats. This action is blocked if any student currently holds an active seat allocation in this hall.")}</p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteConfirmHall(null)}
                className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {__t("Cancel")}</button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteConfirm}
                className="px-3.5 py-1.5 rounded bg-secondary hover:bg-secondary-dark text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

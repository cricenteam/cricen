'use client';
import React, { useState, useEffect, useCallback, Suspense } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import { useSearchParams } from 'next/navigation';
import { FiRefreshCw, FiPlus, FiX, FiTrash2, FiEdit2 } from 'react-icons/fi';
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

function ResidenceRoomContent() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [halls, setHalls] = useState<any[]>([]);
  const [currency, setCurrency] = useState('BDT');
  const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_ACADEMIC_CONFIG);
  const [permissions, setPermissions] = useState({ canView: true, canCreate: true, canEdit: true, canDelete: true });

  const [selectedHallId, setSelectedHallId] = useState(searchParams.get('hall_id') || '');
  const [rooms, setRooms] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedFloor, setSelectedFloor] = useState('all');
  const [selectedType, setSelectedType] = useState('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingRoom, setEditingRoom] = useState<any>(null);
  const [deleteRoomTarget, setDeleteRoomTarget] = useState<any>(null);
  const [deletingRoom, setDeletingRoom] = useState(false);

  const [formData, setFormData] = useState<any>({
    hall_id: '',
    room_number: '',
    floor_number: 1,
    room_type: 'standard',
    capacity: 4,
    rent_monthly: 0,
    description: '',
    is_active: true,
    auto_generate_seats: true,
  });

  const [inspectingRoom, setInspectingRoom] = useState<any>(null);
  const [roomSeats, setRoomSeats] = useState<any[]>([]);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [newSeatNumber, setNewSeatNumber] = useState('');
  const [newSeatStatus, setNewSeatStatus] = useState('available');
  const [editingSeatId, setEditingSeatId] = useState<any>(null);
  const [editingSeatNumber, setEditingSeatNumber] = useState('');
  const [seatActionLoading, setSeatActionLoading] = useState<any>(null);

  const fetchHalls = useCallback(async () => {
    try {
      const url = getApiEndpoint('/staff/panel/residence/halls');
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok && data.success) {
        setHalls(data.payload?.halls || []);
        if (data.currency || data.payload?.currency) setCurrency(data.currency || data.payload.currency);
        if (data.academicConfig || data.payload?.academicConfig) {
          setAcademicConfig(data.academicConfig || data.payload.academicConfig);
        }
        if (data.permissions || data.payload?.permissions) {
          setPermissions(data.permissions || data.payload.permissions);
        }
      }
    } catch (err) {
      console.error('Error fetching halls:', err);
    }
  }, [getApiEndpoint]);

  const fetchRooms = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedHallId) params.set('hall_id', selectedHallId);
      if (selectedFloor !== 'all') params.set('floor', selectedFloor);
      if (selectedType !== 'all') params.set('room_type', selectedType);
      if (appliedSearch.trim()) params.set('search', appliedSearch.trim());
      const url = getApiEndpoint(`/staff/panel/residence/rooms?${params.toString()}`);
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load rooms.');
      }
      setRooms(data.payload?.rooms || []);
      if (data.currency || data.payload?.currency) setCurrency(data.currency || data.payload.currency);
      if (data.academicConfig || data.payload?.academicConfig) {
        setAcademicConfig(data.academicConfig || data.payload.academicConfig);
      }
      if (data.permissions || data.payload?.permissions) {
        setPermissions(data.permissions || data.payload.permissions);
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, selectedHallId, selectedFloor, selectedType, appliedSearch]);

  useEffect(() => {
    fetchHalls();
  }, [fetchHalls]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const openCreateModal = () => {
    setEditingRoom(null);
    const defaultHallId = selectedHallId || (halls[0]?.id ? String(halls[0].id) : '');
    const defaultHall = halls.find((h: any) => String(h.id) === String(defaultHallId));
    setFormData({
      hall_id: defaultHallId,
      room_number: '',
      floor_number: 1,
      room_type: 'standard',
      capacity: 4,
      rent_monthly: defaultHall?.monthly_fee ?? 0,
      description: '',
      is_active: true,
      auto_generate_seats: true,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (room: any) => {
    setEditingRoom(room);
    setFormData({
      hall_id: String(room.hall_id),
      room_number: room.room_number || '',
      floor_number: room.floor_number || 1,
      room_type: room.room_type || 'standard',
      capacity: room.capacity || 4,
      rent_monthly: room.rent_monthly || 0,
      description: room.description || '',
      is_active: room.is_active ?? true,
      auto_generate_seats: true,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.hall_id) {
      toast.error('Please select a hall.');
      return;
    }
    if (!formData.room_number.trim()) {
      toast.error('Room number is required.');
      return;
    }
    try {
      setIsSubmitting(true);
      const url = getApiEndpoint('/staff/panel/residence/rooms');
      const method = editingRoom ? 'PUT' : 'POST';
      const payload = editingRoom
        ? { id: editingRoom.id, ...formData, sync_seats: Boolean(formData.auto_generate_seats) }
        : formData;
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save room.');
      }
      toast.success(data.message || (editingRoom ? 'Room updated!' : 'Room created!'));
      setIsModalOpen(false);
      setEditingRoom(null);
      fetchRooms();
      if (editingRoom && inspectingRoom?.id === editingRoom.id) {
        inspectRoomSeats(editingRoom);
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteRoomTarget) return;
    try {
      setDeletingRoom(true);
      const url = getApiEndpoint(`/staff/panel/residence/rooms?id=${deleteRoomTarget.id}`);
      const res = await fetch(url, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to delete room.');
      }
      toast.success(data.message || 'Room deleted successfully.');
      if (inspectingRoom?.id === deleteRoomTarget.id) setInspectingRoom(null);
      setDeleteRoomTarget(null);
      fetchRooms();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setDeletingRoom(false);
    }
  };

  const inspectRoomSeats = async (room: any) => {
    setInspectingRoom(room);
    setLoadingSeats(true);
    setEditingSeatId(null);
    try {
      const url = getApiEndpoint(`/staff/panel/residence/rooms?id=${room.id}`);
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load seats.');
      setRoomSeats(data.payload?.seats || []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load seats.');
    } finally {
      setLoadingSeats(false);
    }
  };

  const handleAddSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSeatNumber.trim() || !inspectingRoom) return;
    try {
      const url = getApiEndpoint('/staff/panel/residence/seats');
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          room_id: inspectingRoom.id,
          seat_number: newSeatNumber.trim(),
          status: newSeatStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to add seat.');
      toast.success('Seat added successfully.');
      setNewSeatNumber('');
      inspectRoomSeats(inspectingRoom);
      fetchRooms();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleSetSeatStatus = async (seat: any, nextStatus: string) => {
    setSeatActionLoading(seat.id);
    try {
      const url = getApiEndpoint('/staff/panel/residence/seats');
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: seat.id, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to update seat.');
      toast.success(`Seat marked as ${nextStatus}.`);
      inspectRoomSeats(inspectingRoom);
      fetchRooms();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSeatActionLoading(null);
    }
  };

  const handleRenameSeat = async (seat: any) => {
    if (!editingSeatNumber.trim()) return;
    setSeatActionLoading(seat.id);
    try {
      const url = getApiEndpoint('/staff/panel/residence/seats');
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: seat.id, seat_number: editingSeatNumber.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to rename seat.');
      toast.success('Seat label updated.');
      setEditingSeatId(null);
      inspectRoomSeats(inspectingRoom);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSeatActionLoading(null);
    }
  };

  const handleDeleteSeat = async (seat: any) => {
    setSeatActionLoading(seat.id);
    try {
      const url = getApiEndpoint(`/staff/panel/residence/seats?id=${seat.id}`);
      const res = await fetch(url, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to delete seat.');
      toast.success(data.message || 'Seat deleted.');
      inspectRoomSeats(inspectingRoom);
      fetchRooms();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSeatActionLoading(null);
    }
  };

  const formatStudentHierarchy = (seat: any) => {
    const parts: string[] = [];
    if (academicConfig?.use_department && seat.department_name) parts.push(seat.department_name);
    if (academicConfig?.use_class && seat.class_name) parts.push(seat.class_name);
    if (academicConfig?.use_section && seat.section_name) parts.push(seat.section_name);
    if (academicConfig?.use_session && seat.session_name) parts.push(seat.session_name);
    return parts.join(' • ');
  };

  const maxFloors = Math.max(
    8,
    ...halls.map((h: any) => parseInt(h.total_floors, 10) || 1),
    ...rooms.map((r: any) => parseInt(r.floor_number, 10) || 1)
  );
  const floorOptions = Array.from({ length: maxFloors }, (_, idx) => idx + 1);

  const totalCapacity = rooms.reduce((acc, r) => acc + (r.total_seats || r.capacity || 0), 0);
  const totalAllocated = rooms.reduce((acc, r) => acc + (r.allocated_seats || 0), 0);
  const totalAvailable = rooms.reduce((acc, r) => acc + (r.available_seats || 0), 0);

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t("Hall Rooms & Bed Seats Setup")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Define hall rooms, floors, bed capacity, monthly rents, and manage individual seat availability.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchRooms}
            disabled={loading}
            className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer transition flex items-center gap-1.5"
          >
            <FiRefreshCw className="w-3.5 h-3.5" />
            <span>{t("Refresh")}</span>
          </button>

          {permissions.canCreate && (
            <button
              onClick={() => {
                if (isModalOpen) {
                  setIsModalOpen(false);
                  setEditingRoom(null);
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
              <span>{isModalOpen ? 'Close Form' : 'Add Room'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Rooms")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{rooms.length}</span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Listed")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Beds")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{totalCapacity}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Inventory")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary-light tracking-wider">{t("Vacant Beds")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary dark:text-primary-light font-mono">{totalAvailable}</span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Ready")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary-light tracking-wider">{t("Occupied Beds")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary dark:text-secondary-light font-mono">{totalAllocated}</span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("Active")}</span>
          </div>
        </div>
      </div>

      {isModalOpen && (
        <div className="bg-white dark:bg-slate-900 border-2 border-primary/30 rounded-lg p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] uppercase font-bold text-primary dark:text-primary-light tracking-wider">
                {editingRoom ? 'Edit Room Record' : 'Create Room Record'}
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingRoom ? `Editing Room: ${editingRoom.room_number}` : 'Add New Room'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsModalOpen(false);
                setEditingRoom(null);
              }}
              className="text-xs px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer flex items-center gap-1 font-medium"
            >
              <FiX className="w-3.5 h-3.5" /> {t("Close Form")}</button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Residence Hall")}{' '}<span className="text-secondary">*</span>
                </label>
                <select
                  required
                  disabled={Boolean(editingRoom)}
                  value={formData.hall_id}
                  onChange={(e) => {
                    const chosenHall = halls.find((h: any) => String(h.id) === String(e.target.value));
                    setFormData({
                      ...formData,
                      hall_id: e.target.value,
                      rent_monthly: chosenHall ? chosenHall.monthly_fee || 0 : formData.rent_monthly,
                    });
                  }}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer disabled:opacity-60"
                >
                  <option value="">{t("Select Hall")}</option>
                  {halls.map((h: any) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.gender})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Room Number")}{' '}<span className="text-secondary">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.room_number}
                  onChange={(e) => setFormData({ ...formData, room_number: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Floor Level")}</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={formData.floor_number}
                  onChange={(e) => setFormData({ ...formData, floor_number: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Room Type")}</label>
                <select
                  value={formData.room_type}
                  onChange={(e) => setFormData({ ...formData, room_type: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer"
                >
                  <option value="single">{t("Single Bed")}</option>
                  <option value="double">Double (2 Beds)</option>
                  <option value="triple">Triple (3 Beds)</option>
                  <option value="quad">Quad (4 Beds)</option>
                  <option value="dormitory">{t("Dormitory")}</option>
                  <option value="standard">{t("Standard")}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Bed Capacity")}{' '}<span className="text-secondary">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  max={40}
                  required
                  value={formData.capacity}
                  onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Monthly Rent ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={formData.rent_monthly}
                  onChange={(e) => setFormData({ ...formData, rent_monthly: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Description / Amenities")}</label>
              <textarea
                rows={2}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.auto_generate_seats}
                  onChange={(e) => setFormData({ ...formData, auto_generate_seats: e.target.checked })}
                  className="rounded border-slate-300 text-primary cursor-pointer"
                />
                <span>
                  {editingRoom
                    ? 'Auto-generate missing seats if capacity is increased'
                    : `Automatically generate ${formData.capacity} seats (Seat-1, Seat-2, etc.)`}
                </span>
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded border-slate-300 text-primary cursor-pointer"
                />
                <span>{t("Room Active")}</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingRoom(null);
                }}
                className="px-3.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {t("Cancel")}</button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-60 transition"
              >
                {isSubmitting ? 'Saving...' : editingRoom ? 'Update Room' : 'Create Room'}
              </button>
            </div>
          </form>
        </div>
      )}

      {inspectingRoom && (
        <div className="bg-white dark:bg-slate-900 border-2 border-secondary/30 rounded-lg p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] uppercase font-bold text-secondary dark:text-secondary-light tracking-wider">
                {t("Room Seats Inventory & Real-Time Roster")}</span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t("Room")}{' '}{inspectingRoom.room_number} • {inspectingRoom.hall_name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setInspectingRoom(null)}
              className="text-xs px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer flex items-center gap-1 font-medium"
            >
              <FiX className="w-3.5 h-3.5" /> {t("Close Seats")}</button>
          </div>

          {permissions.canCreate && (
            <form onSubmit={handleAddSeat} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder={t("New seat label (e.g. Seat-5 or A-1)")}
                value={newSeatNumber}
                onChange={(e) => setNewSeatNumber(e.target.value)}
                className="flex-1 min-w-[180px] text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
              />
              <select
                value={newSeatStatus}
                onChange={(e) => setNewSeatStatus(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white cursor-pointer"
              >
                <option value="available">{t("Available")}</option>
                <option value="reserved">{t("Reserved")}</option>
                <option value="maintenance">{t("Maintenance")}</option>
              </select>
              <button
                type="submit"
                className="px-3.5 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-semibold cursor-pointer shrink-0 flex items-center gap-1"
              >
                <FiPlus className="w-3.5 h-3.5" /> {t("Add Seat")}</button>
            </form>
          )}

          {loadingSeats ? (
            <TenantLoader fullScreen={false} size="sm" />
          ) : roomSeats.length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-400">
              {t("No seats generated for this room yet. Enter a seat identifier above to add one.")}</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1">
              {roomSeats.map((seat: any) => {
                const stuHier = formatStudentHierarchy(seat);
                const busy = seatActionLoading === seat.id;
                return (
                  <div
                    key={seat.id}
                    className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex flex-col justify-between text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      {editingSeatId === seat.id ? (
                        <div className="flex items-center gap-1 flex-1">
                          <input
                            type="text"
                            value={editingSeatNumber}
                            onChange={(e) => setEditingSeatNumber(e.target.value)}
                            className="w-24 px-1.5 py-0.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRenameSeat(seat)}
                            className="px-1.5 py-0.5 text-[10px] rounded bg-primary text-white cursor-pointer"
                          >
                            {t("Save")}</button>
                          <button
                            type="button"
                            onClick={() => setEditingSeatId(null)}
                            className="px-1 py-0.5 text-[10px] text-slate-500 cursor-pointer"
                          >
                            X
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 dark:text-white font-mono">
                            {seat.seat_number}
                          </span>
                          {permissions.canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSeatId(seat.id);
                                setEditingSeatNumber(seat.seat_number || '');
                              }}
                              className="text-slate-400 hover:text-primary cursor-pointer"
                              title={t("Rename seat")}
                            >
                              <FiEdit2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}

                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase border ${
                          seat.status === 'available'
                            ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light border-primary/30'
                            : seat.status === 'allocated'
                              ? 'bg-primary text-white border-primary'
                              : seat.status === 'reserved'
                                ? 'bg-secondary/15 text-secondary-dark dark:text-secondary-light border-secondary/30'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {seat.status}
                      </span>
                    </div>

                    {seat.status === 'allocated' && seat.student_name ? (
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 p-2 rounded border border-slate-100 dark:border-slate-800 space-y-0.5">
                        <div>
                          {t("Resident")}{":"}{' '}<strong className="text-slate-900 dark:text-white">{seat.student_name}</strong>
                        </div>
                        <div className="text-[10px] font-mono">{t("Reg")}{":"}{' '}{seat.student_reg || '—'}</div>
                        {stuHier && <div className="text-[10px] text-slate-400">{stuHier}</div>}
                      </div>
                    ) : null}

                    {seat.status !== 'allocated' && (permissions.canEdit || permissions.canDelete) && (
                      <div className="flex items-center gap-1.5 pt-1">
                        {permissions.canEdit && (
                          <select
                            disabled={busy}
                            value={seat.status}
                            onChange={(e) => handleSetSeatStatus(seat, e.target.value)}
                            className="flex-1 text-[10px] px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 cursor-pointer"
                          >
                            <option value="available">{t("Available")}</option>
                            <option value="reserved">{t("Reserved")}</option>
                            <option value="maintenance">{t("Maintenance")}</option>
                          </select>
                        )}
                        {permissions.canDelete && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteSeat(seat)}
                            className="p-1.5 rounded border border-secondary/30 text-secondary dark:text-secondary-light hover:bg-secondary/10 cursor-pointer disabled:opacity-50"
                            title={t("Delete unallocated seat")}
                          >
                            <FiTrash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 shadow-2xs space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(searchTerm.trim());
          }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800"
        >
          <div className="flex items-center gap-2 flex-1 max-w-sm">
            <input
              type="text"
              placeholder={t("Search room number or hall...")}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (!e.target.value.trim() && appliedSearch) setAppliedSearch('');
              }}
              className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
            />
            <button
              type="submit"
              className="px-3 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-medium cursor-pointer"
            >
              {t("Filter")}</button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedHallId}
              onChange={(e) => setSelectedHallId(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer outline-none font-medium"
            >
              <option value="">{t("All Residence Halls")}</option>
              {halls.map((h: any) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.gender === 'male' ? 'Boys' : h.gender === 'female' ? 'Girls' : 'Co-ed'})
                </option>
              ))}
            </select>

            <select
              value={selectedFloor}
              onChange={(e) => setSelectedFloor(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer outline-none"
            >
              <option value="all">{t("All Floors")}</option>
              {floorOptions.map((fl) => (
                <option key={fl} value={fl}>
                  {t("Floor")}{' '}{fl}
                </option>
              ))}
            </select>

            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer outline-none"
            >
              <option value="all">{t("All Room Types")}</option>
              <option value="single">{t("Single Bed")}</option>
              <option value="double">Double (2 Beds)</option>
              <option value="triple">Triple (3 Beds)</option>
              <option value="quad">Quad (4 Beds)</option>
              <option value="dormitory">{t("Dormitory")}</option>
              <option value="standard">{t("Standard")}</option>
            </select>
          </div>
        </form>

        {loading ? (
          <TenantLoader fullScreen={false} size="sm" />
        ) : rooms.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-400">
            <p className="font-semibold text-slate-700 dark:text-slate-300">{t("No rooms found.")}</p>
            <p className="mt-1">{t("Select a hall or click \"Add Room\" above to configure hall rooms.")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">{t("Room & Floor")}</th>
                  <th className="px-3 py-2.5">{t("Hall Name")}</th>
                  <th className="px-3 py-2.5">{t("Type")}</th>
                  <th className="px-3 py-2.5">{t("Capacity / Rent")}</th>
                  <th className="px-3 py-2.5">{t("Seats Inventory")}</th>
                  <th className="px-3 py-2.5">{t("Status")}</th>
                  <th className="px-3 py-2.5 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rooms.map((room: any) => (
                  <tr key={room.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5">
                      <div className="font-bold text-slate-900 dark:text-white font-mono text-sm">
                        {room.room_number}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {t("Floor")}{' '}{room.floor_number}
                        {room.description ? ` • ${room.description}` : ''}
                      </div>
                    </td>

                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">{room.hall_name}</div>
                      <span className="text-[10px] text-slate-400 capitalize">
                        {room.hall_gender === 'male' ? 'Boys Hall' : room.hall_gender === 'female' ? 'Girls Hall' : 'Co-ed Hall'}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 capitalize">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {room.room_type}
                      </span>
                    </td>

                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {room.capacity} {room.capacity === 1 ? 'Bed' : 'Beds'}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {currency} {parseFloat(room.rent_monthly || 0).toLocaleString()}{"/"}{t("mo")}</div>
                    </td>

                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light text-[10px] font-semibold border border-primary/30">
                          {room.available_seats || 0} {t("vacant")}</span>
                        <span className="px-1.5 py-0.5 rounded bg-secondary/10 text-secondary-dark dark:bg-secondary/20 dark:text-secondary-light text-[10px] font-semibold border border-secondary/30">
                          {room.allocated_seats || 0} {t("occupied")}</span>
                        {(room.maintenance_seats || 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold border border-slate-300 dark:border-slate-700">
                            {room.maintenance_seats} {t("maint.")}</span>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${
                          room.is_active
                            ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {room.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          if (inspectingRoom?.id === room.id) setInspectingRoom(null);
                          else inspectRoomSeats(room);
                        }}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition shadow-2xs ${
                          inspectingRoom?.id === room.id
                            ? 'bg-secondary hover:bg-secondary-dark text-white'
                            : 'bg-primary hover:bg-primary-dark text-white'
                        }`}
                      >
                        {inspectingRoom?.id === room.id ? 'Close Seats' : `Inspect Seats (${room.total_seats || 0})`}
                      </button>

                      {permissions.canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isModalOpen && editingRoom?.id === room.id) {
                              setIsModalOpen(false);
                              setEditingRoom(null);
                            } else {
                              openEditModal(room);
                            }
                          }}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium cursor-pointer"
                        >
                          {isModalOpen && editingRoom?.id === room.id ? 'Cancel' : 'Edit'}
                        </button>
                      )}

                      {permissions.canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeleteRoomTarget(room)}
                          className="px-2 py-1 rounded border border-secondary/30 text-secondary dark:text-secondary-light hover:bg-secondary/10 text-[11px] font-medium cursor-pointer"
                        >
                          {t("Delete")}</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {deleteRoomTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-md w-full p-5 shadow-xl space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t("Delete Room")}{" \""}{deleteRoomTarget.room_number}&quot;?
            </h3>
            <p className="text-slate-600 dark:text-slate-400">
              {t("This will delete the room and all its seats in")}{' '}{deleteRoomTarget.hall_name}{". "}{t("Rooms with active student allocations cannot be deleted")}{"."}</p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={deletingRoom}
                onClick={() => setDeleteRoomTarget(null)}
                className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {t("Cancel")}</button>
              <button
                type="button"
                disabled={deletingRoom}
                onClick={handleDeleteConfirm}
                className="px-3.5 py-1.5 rounded bg-secondary hover:bg-secondary-dark text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                {deletingRoom ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ResidenceRoomPage() {
  return (
    <Suspense fallback={<TenantLoader fullScreen={false} />}>
      <ResidenceRoomContent />
    </Suspense>
  );
}

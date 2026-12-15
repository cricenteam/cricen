'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import {
  FiHome,
  FiGrid,
  FiUsers,
  FiInbox,
  FiPlus,
  FiCheck,
  FiX,
  FiEdit,
  FiTrash2,
  FiRefreshCw,
  FiRepeat,
  FiUserCheck,
  FiAlertTriangle,
  FiSearch,
} from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function TeacherHallProvostPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState<boolean>(true);
  const [isProvost, setIsProvost] = useState<boolean>(false);
  const [accessError, setAccessError] = useState<string>('');

  const [currency, setCurrency] = useState<string>('BDT');
  const [halls, setHalls] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [seats, setSeats] = useState<any[]>([]);
  const [allocations, setAllocations] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [eligibleStudents, setEligibleStudents] = useState<any[]>([]);

  const [selectedHallId, setSelectedHallId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'applications' | 'allocations' | 'seats' | 'rooms'>('applications');
  const [search, setSearch] = useState<string>('');
  const [appStatusFilter, setAppStatusFilter] = useState<string>('all');
  const [allocStatusFilter, setAllocStatusFilter] = useState<string>('active');
  const [seatRoomFilter, setSeatRoomFilter] = useState<string>('');
  const [seatStatusFilter, setSeatStatusFilter] = useState<string>('all');

  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Room Modal
  const [roomModalOpen, setRoomModalOpen] = useState<boolean>(false);
  const [editingRoom, setEditingRoom] = useState<any>(null);
  const [roomForm, setRoomForm] = useState<any>({
    hall_id: '',
    room_number: '',
    floor_number: 1,
    room_type: 'standard',
    capacity: 4,
    rent_monthly: '',
    description: '',
    is_active: true,
    auto_generate_seats: true,
  });

  // Seat Modal
  const [seatModalOpen, setSeatModalOpen] = useState<boolean>(false);
  const [editingSeat, setEditingSeat] = useState<any>(null);
  const [seatForm, setSeatForm] = useState<any>({
    room_id: '',
    seat_number: '',
    status: 'available',
    is_active: true,
  });

  // Allocate Modal
  const [allocModalOpen, setAllocModalOpen] = useState<boolean>(false);
  const [allocForm, setAllocForm] = useState<any>({
    seat_id: '',
    student_id: '',
    allocated_date: new Date().toISOString().split('T')[0],
    fee_monthly: '',
    remarks: '',
  });

  // Transfer Modal
  const [transferTarget, setTransferTarget] = useState<any>(null);
  const [transferSeatId, setTransferSeatId] = useState<string>('');

  // Vacate Modal
  const [vacateTarget, setVacateTarget] = useState<any>(null);
  const [vacateReason, setVacateReason] = useState<string>('');

  // Reject / Review Modal
  const [reviewTarget, setReviewTarget] = useState<any>(null);
  const [reviewRemarks, setReviewRemarks] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setAccessError('');
    try {
      const params = new URLSearchParams();
      if (selectedHallId) params.append('hall_id', selectedHallId);
      const res = await fetch(getApiEndpoint(`teacher/residence${params.toString() ? `?${params.toString()}` : ''}`));
      const data = await res.json();
      if (!res.ok || !data.success) {
        setIsProvost(false);
        setAccessError(data.error || 'Access restricted to Hall Provosts.');
        return;
      }
      setIsProvost(true);
      setCurrency(data.currency || 'BDT');
      setHalls(data.halls || []);
      setRooms(data.rooms || []);
      setSeats(data.seats || []);
      setAllocations(data.allocations || []);
      setApplications(data.applications || []);
      setEligibleStudents(data.eligibleStudents || []);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load residence data.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, selectedHallId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const notifySuccess = (msg: string) => {
    setErrorMessage('');
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 4000);
  };

  const openCreateRoom = () => {
    setEditingRoom(null);
    setRoomForm({
      hall_id: selectedHallId || (halls[0] ? String(halls[0].id) : ''),
      room_number: '',
      floor_number: 1,
      room_type: 'standard',
      capacity: 4,
      rent_monthly: halls[0]?.monthly_fee || '',
      description: '',
      is_active: true,
      auto_generate_seats: true,
    });
    setRoomModalOpen(true);
  };

  const openEditRoom = (rm: any) => {
    setEditingRoom(rm);
    setRoomForm({
      hall_id: String(rm.hall_id),
      room_number: rm.room_number || '',
      floor_number: rm.floor_number || 1,
      room_type: rm.room_type || 'standard',
      capacity: rm.capacity || 4,
      rent_monthly: rm.rent_monthly ?? '',
      description: rm.description || '',
      is_active: Boolean(rm.is_active),
      auto_generate_seats: false,
    });
    setRoomModalOpen(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage('');
    try {
      const res = await fetch(getApiEndpoint('teacher/residence/rooms'), {
        method: editingRoom ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingRoom ? { id: editingRoom.id, ...roomForm } : roomForm),
      });
      const data = await res.json();
      if (!data.success) {
        setErrorMessage(data.error || 'Failed to save room.');
      } else {
        setRoomModalOpen(false);
        notifySuccess(data.message || 'Room saved.');
        await loadData();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error saving room.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRoom = async (rm: any) => {
    if (!confirm(`Delete Room ${rm.room_number} (${rm.hall_name})?`)) return;
    setErrorMessage('');
    try {
      const res = await fetch(getApiEndpoint(`teacher/residence/rooms?id=${rm.id}`), {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!data.success) {
        setErrorMessage(data.error || 'Failed to delete room.');
      } else {
        notifySuccess(data.message || 'Room deleted.');
        await loadData();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error deleting room.');
    }
  };

  const handleGenerateMissingSeats = async (roomId: number | string) => {
    setErrorMessage('');
    try {
      const res = await fetch(getApiEndpoint('teacher/residence/seats'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room_id: roomId, action: 'generate_missing' }),
      });
      const data = await res.json();
      if (!data.success) {
        setErrorMessage(data.error || 'Failed to generate seats.');
      } else {
        notifySuccess(data.message || 'Seats generated.');
        await loadData();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error generating seats.');
    }
  };

  const openCreateSeat = (defaultRoomId?: string) => {
    setEditingSeat(null);
    setSeatForm({
      room_id: defaultRoomId || seatRoomFilter || (rooms[0] ? String(rooms[0].id) : ''),
      seat_number: '',
      status: 'available',
      is_active: true,
    });
    setSeatModalOpen(true);
  };

  const openEditSeat = (st: any) => {
    setEditingSeat(st);
    setSeatForm({
      room_id: String(st.room_id),
      seat_number: st.seat_number || '',
      status: st.status || 'available',
      is_active: Boolean(st.is_active),
    });
    setSeatModalOpen(true);
  };

  const handleSaveSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage('');
    try {
      const res = await fetch(getApiEndpoint('teacher/residence/seats'), {
        method: editingSeat ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingSeat ? { id: editingSeat.id, ...seatForm } : seatForm),
      });
      const data = await res.json();
      if (!data.success) {
        setErrorMessage(data.error || 'Failed to save seat.');
      } else {
        setSeatModalOpen(false);
        notifySuccess(data.message || 'Seat saved.');
        await loadData();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error saving seat.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSeat = async (st: any) => {
    if (!confirm(`Delete Seat ${st.seat_number} in Room ${st.room_number}?`)) return;
    setErrorMessage('');
    try {
      const res = await fetch(getApiEndpoint(`teacher/residence/seats?id=${st.id}`), {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!data.success) {
        setErrorMessage(data.error || 'Failed to delete seat.');
      } else {
        notifySuccess(data.message || 'Seat deleted.');
        await loadData();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error deleting seat.');
    }
  };

  const availableSeats = seats.filter((s: any) => s.status === 'available' && s.is_active);

  const openAllocateModal = (prefillStudentId?: any, prefillSeatId?: any) => {
    setErrorMessage('');
    const chosenSeat =
      availableSeats.find((s: any) => String(s.id) === String(prefillSeatId || '')) || availableSeats[0] || null;
    setAllocForm({
      seat_id: chosenSeat ? String(chosenSeat.id) : '',
      student_id: prefillStudentId ? String(prefillStudentId) : '',
      allocated_date: new Date().toISOString().split('T')[0],
      fee_monthly: chosenSeat ? String(chosenSeat.rent_monthly || chosenSeat.hall_monthly_fee || '') : '',
      remarks: '',
    });
    setAllocModalOpen(true);
  };

  const handleAllocateSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage('');
    try {
      const res = await fetch(getApiEndpoint('teacher/residence/allocations'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(allocForm),
      });
      const data = await res.json();
      if (!data.success) {
        setErrorMessage(data.error || 'Failed to allocate seat.');
      } else {
        setAllocModalOpen(false);
        notifySuccess(data.message || 'Seat allocated.');
        await loadData();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error allocating seat.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVacateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vacateTarget) return;
    setSubmitting(true);
    setErrorMessage('');
    try {
      const res = await fetch(getApiEndpoint('teacher/residence/allocations'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: vacateTarget.id,
          action: 'vacate',
          vacate_reason: vacateReason,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setErrorMessage(data.error || 'Failed to vacate seat.');
      } else {
        setVacateTarget(null);
        setVacateReason('');
        notifySuccess(data.message || 'Seat vacated.');
        await loadData();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error vacating seat.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget || !transferSeatId) return;
    setSubmitting(true);
    setErrorMessage('');
    try {
      const res = await fetch(getApiEndpoint('teacher/residence/allocations'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: transferTarget.id,
          action: 'transfer',
          new_seat_id: transferSeatId,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setErrorMessage(data.error || 'Failed to transfer student.');
      } else {
        setTransferTarget(null);
        setTransferSeatId('');
        notifySuccess(data.message || 'Student transferred.');
        await loadData();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error transferring student.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplicationDecision = async (appId: any, status: string, remarks?: string) => {
    setSubmitting(true);
    setErrorMessage('');
    try {
      const res = await fetch(getApiEndpoint('teacher/residence/applications'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: appId, status, admin_remarks: remarks }),
      });
      const data = await res.json();
      if (!data.success) {
        setErrorMessage(data.error || 'Failed to update application.');
      } else {
        setReviewTarget(null);
        setReviewRemarks('');
        notifySuccess(data.message || 'Application updated.');
        await loadData();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error updating application.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && halls.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex items-center justify-center">
        <div className="loader loader-md" />
      </div>
    );
  }

  if (!isProvost) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-primary/10 text-primary dark:text-primary-light flex items-center justify-center text-2xl">
          <FiHome />
        </div>
        <h2 className="text-base font-bold text-slate-900 dark:text-white">{t("Hall Provost Desk Restricted")}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {accessError || 'You are not currently assigned as the Provost of any residence hall. Once staff assigns you as Provost of a hall, you can manage rooms, seats, allocations, and seat applications here.'}
        </p>
      </div>
    );
  }

  const q = search.trim().toLowerCase();

  const filteredApps = applications.filter((a: any) => {
    if (appStatusFilter !== 'all' && a.status !== appStatusFilter) return false;
    if (!q) return true;
    return (
      String(a.student_name || '').toLowerCase().includes(q) ||
      String(a.registration_no || '').toLowerCase().includes(q) ||
      String(a.preferred_hall_name || '').toLowerCase().includes(q)
    );
  });

  const filteredAllocations = allocations.filter((al: any) => {
    if (allocStatusFilter !== 'all' && al.status !== allocStatusFilter) return false;
    if (!q) return true;
    return (
      String(al.student_name || '').toLowerCase().includes(q) ||
      String(al.registration_no || '').toLowerCase().includes(q) ||
      String(al.room_number || '').toLowerCase().includes(q) ||
      String(al.seat_number || '').toLowerCase().includes(q)
    );
  });

  const filteredSeats = seats.filter((s: any) => {
    if (seatRoomFilter && String(s.room_id) !== String(seatRoomFilter)) return false;
    if (seatStatusFilter !== 'all' && s.status !== seatStatusFilter) return false;
    if (!q) return true;
    return (
      String(s.seat_number || '').toLowerCase().includes(q) ||
      String(s.room_number || '').toLowerCase().includes(q) ||
      String(s.student_name || '').toLowerCase().includes(q) ||
      String(s.registration_no || '').toLowerCase().includes(q)
    );
  });

  const filteredRooms = rooms.filter((r: any) => {
    if (!q) return true;
    return (
      String(r.room_number || '').toLowerCase().includes(q) ||
      String(r.hall_name || '').toLowerCase().includes(q) ||
      String(r.room_type || '').toLowerCase().includes(q)
    );
  });

  const totalRooms = halls.reduce((sum, h) => sum + Number(h.room_count || 0), 0);
  const totalSeats = halls.reduce((sum, h) => sum + Number(h.total_seats || 0), 0);
  const occupiedSeats = halls.reduce((sum, h) => sum + Number(h.occupied_seats || 0), 0);
  const freeSeats = halls.reduce((sum, h) => sum + Number(h.available_seats || 0), 0);
  const pendingApps = applications.filter((a: any) => a.status === 'pending').length;

  return (
    <div className="space-y-6 pb-16">
      <div className="bg-gradient-to-r from-primary-dark via-primary to-secondary-dark rounded-2xl p-6 text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-white text-[11px] font-bold mb-2">
            <FiHome className="text-xs" /> {t("Hall Provost Management")}</span>
          <h1 className="text-2xl font-bold tracking-tight">
            {halls.length === 1 ? halls[0].name : `Assigned Halls (${halls.length})`}
          </h1>
          <p className="text-xs text-white/80 mt-1">
            Review student seat applications, allocate or transfer seats, and manage rooms and seat availability in your residence hall(s).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {halls.length > 1 && (
            <select
              value={selectedHallId}
              onChange={(e) => setSelectedHallId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-semibold focus:outline-hidden cursor-pointer"
            >
              <option value="" className="text-slate-900">
                All My Halls ({halls.length})
              </option>
              {halls.map((h: any) => (
                <option key={h.id} value={h.id} className="text-slate-900">
                  {h.name} ({h.gender})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => openAllocateModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-primary-dark hover:bg-slate-100 text-xs font-bold shadow-sm cursor-pointer"
          >
            <FiUserCheck className="text-sm" /> {t("Allocate Seat")}</button>
          <button
            type="button"
            onClick={openCreateRoom}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-secondary hover:bg-secondary-dark text-white border border-white/20 text-xs font-bold shadow-sm cursor-pointer"
          >
            <FiPlus className="text-sm" /> {t("Add Room")}</button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">{t("My Halls")}</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{halls.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">{t("Total Rooms")}</p>
          <p className="text-2xl font-bold text-primary dark:text-primary-light mt-1">{totalRooms}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">{t("Occupied / Total Seats")}</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {occupiedSeats} <span className="text-sm font-medium text-slate-400">/ {totalSeats}</span>
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">{t("Available Seats")}</p>
          <p className="text-2xl font-bold text-secondary dark:text-secondary-light mt-1">{freeSeats}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500 uppercase">{t("Pending Applications")}</p>
          <p className="text-2xl font-bold text-primary dark:text-primary-light mt-1">{pendingApps}</p>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 bg-secondary/10 border border-secondary/30 rounded-xl text-xs text-secondary-dark dark:text-secondary-light flex items-center gap-2 font-medium">
          <FiCheck className="shrink-0 text-sm" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-primary/10 border border-primary/30 rounded-xl text-xs text-primary-dark dark:text-primary-light flex items-center gap-2 font-medium">
          <FiAlertTriangle className="shrink-0 text-sm" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('applications')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'applications'
                ? 'bg-primary text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FiInbox /> Applications ({applications.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('allocations')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'allocations'
                ? 'bg-primary text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FiUsers /> Allocations ({allocations.filter((a: any) => a.status === 'active').length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('seats')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'seats'
                ? 'bg-primary text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FiGrid /> Seats ({seats.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rooms')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'rooms'
                ? 'bg-primary text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FiHome /> Rooms ({rooms.length})
          </button>
        </div>

        <div className="flex items-center gap-2 px-1">
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Search student, room, seat...")}
              className="pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"
            />
          </div>
          <button
            type="button"
            onClick={loadData}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            title={t("Refresh")}
          >
            <FiRefreshCw className="text-xs" />
          </button>
        </div>
      </div>

      {activeTab === 'applications' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {['all', 'pending', 'approved', 'allocated', 'rejected'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setAppStatusFilter(st)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  appStatusFilter === st
                    ? 'bg-secondary text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {filteredApps.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-500">
              {t("No seat applications match the current filter.")}</div>
          ) : (
            <div className="space-y-3">
              {filteredApps.map((app: any) => (
                <div
                  key={app.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                          app.status === 'allocated' || app.status === 'approved'
                            ? 'bg-secondary/15 text-secondary-dark dark:text-secondary-light'
                            : app.status === 'rejected'
                            ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            : 'bg-primary/15 text-primary-dark dark:text-primary-light'
                        }`}
                      >
                        {app.status}
                      </span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {app.student_name} ({app.registration_no})
                      </span>
                      {app.student_gender && (
                        <span className="text-[11px] text-slate-500 capitalize">• {app.student_gender}</span>
                      )}
                      {app.preferred_hall_name && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                          {t("Hall")}{":"}{' '}{app.preferred_hall_name}
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-500">
                      {[app.department_name, app.class_name, app.section_name, app.session_name].filter(Boolean).join(' • ') ||
                        'Student'}
                      {app.student_number ? ` • ${app.student_number}` : ''}
                    </p>
                    {app.reason && <p className="text-xs text-slate-700 dark:text-slate-300">{app.reason}</p>}
                    {app.admin_remarks && (
                      <p className="text-[11px] text-primary dark:text-primary-light">{t("Remarks")}{":"}{' '}{app.admin_remarks}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!app.has_active_allocation && ['pending', 'approved'].includes(app.status) && (
                      <button
                        type="button"
                        onClick={() => openAllocateModal(app.student_id)}
                        className="px-3 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer"
                      >
                        {t("Allocate Seat")}</button>
                    )}
                    {app.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleApplicationDecision(app.id, 'approved')}
                        className="px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold cursor-pointer"
                      >
                        {t("Approve")}</button>
                    )}
                    {app.status !== 'rejected' && !app.has_active_allocation && (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewTarget(app);
                          setReviewRemarks(app.admin_remarks || '');
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                      >
                        {t("Reject")}</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'allocations' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {['active', 'vacated', 'cancelled', 'all'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setAllocStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                    allocStatusFilter === st
                      ? 'bg-secondary text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => openAllocateModal()}
              className="px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
            >
              <FiPlus /> {t("New Seat Allocation")}</button>
          </div>

          {filteredAllocations.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-500">
              {t("No seat allocations found.")}</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredAllocations.map((al: any) => (
                <div
                  key={al.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {al.student_name} ({al.registration_no})
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {[al.department_name, al.class_name, al.session_name].filter(Boolean).join(' • ') || 'Resident Student'}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        al.status === 'active'
                          ? 'bg-secondary/15 text-secondary-dark dark:text-secondary-light'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {al.status}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 text-xs flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong className="text-primary dark:text-primary-light">{al.hall_name}</strong> {"• "}{t("Room")}{' '}
                      <strong>{al.room_number}</strong> {"• "}{t("Seat")}{' '}<strong>{al.seat_number}</strong>
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {currency} {Number(al.fee_monthly || 0).toLocaleString()}{"/"}{t("mo")}</span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                    <span>{t("Allocated")}{":"}{' '}{al.allocated_date ? new Date(al.allocated_date).toLocaleDateString() : '-'}</span>
                    {al.status === 'active' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setTransferTarget(al);
                            setTransferSeatId('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary/10 text-secondary-dark dark:text-secondary-light hover:bg-secondary/20 font-semibold cursor-pointer"
                        >
                          <FiRepeat className="text-xs" /> {t("Transfer")}</button>
                        <button
                          type="button"
                          onClick={() => {
                            setVacateTarget(al);
                            setVacateReason('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 text-primary-dark dark:text-primary-light hover:bg-primary/20 font-semibold cursor-pointer"
                        >
                          {t("Vacate Seat")}</button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'seats' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={seatRoomFilter}
                onChange={(e) => setSeatRoomFilter(e.target.value)}
                className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="">{t("All Rooms")}</option>
                {rooms.map((rm: any) => (
                  <option key={rm.id} value={rm.id}>
                    {rm.hall_name} {"— "}{t("Room")}{' '}{rm.room_number}
                  </option>
                ))}
              </select>

              {['all', 'available', 'allocated', 'maintenance', 'reserved'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSeatStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                    seatStatusFilter === st
                      ? 'bg-secondary text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => openCreateSeat()}
              className="px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
            >
              <FiPlus /> {t("Add Seat")}</button>
          </div>

          {filteredSeats.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-500">
              {t("No seats match your filter. Create rooms or generate seats inside a room first.")}</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredSeats.map((st: any) => (
                <div
                  key={st.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {st.seat_number} {"• "}{t("Room")}{' '}{st.room_number}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          st.status === 'available'
                            ? 'bg-secondary/15 text-secondary-dark dark:text-secondary-light'
                            : st.status === 'allocated'
                            ? 'bg-primary/15 text-primary-dark dark:text-primary-light'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {st.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">{st.hall_name}</p>
                    {st.student_name && (
                      <div className="mt-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40 text-[11px] text-slate-700 dark:text-slate-300">
                        {t("Occupant")}{":"}{' '}<strong>{st.student_name}</strong> ({st.registration_no})
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    {st.status === 'available' && st.is_active ? (
                      <button
                        type="button"
                        onClick={() => openAllocateModal(undefined, st.id)}
                        className="px-2.5 py-1 rounded-lg bg-primary text-white text-[11px] font-semibold cursor-pointer"
                      >
                        {t("Allocate")}</button>
                    ) : (
                      <span className="text-[10px] text-slate-400">
                        {st.room_type} {"• "}{t("Fl")}{' '}{st.floor_number}
                      </span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditSeat(st)}
                        className="p-1.5 text-slate-400 hover:text-primary cursor-pointer"
                        title={t("Edit Seat")}
                      >
                        <FiEdit className="text-xs" />
                      </button>
                      {st.status !== 'allocated' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSeat(st)}
                          className="p-1.5 text-slate-400 hover:text-primary-dark cursor-pointer"
                          title={t("Delete Seat")}
                        >
                          <FiTrash2 className="text-xs" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'rooms' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openCreateRoom}
              className="px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
            >
              <FiPlus /> {t("Add Room")}</button>
          </div>

          {filteredRooms.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-500">
              No rooms found in your assigned hall(s).
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredRooms.map((rm: any) => (
                <div
                  key={rm.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {t("Room")}{' '}{rm.room_number} <span className="text-xs font-normal text-slate-500">({rm.room_type})</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {rm.hall_name} {"• "}{t("Floor")}{' '}{rm.floor_number} • {currency} {Number(rm.rent_monthly || 0).toLocaleString()}{"/"}{t("mo")}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        rm.is_active
                          ? 'bg-secondary/15 text-secondary-dark dark:text-secondary-light'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {rm.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                      <p className="text-[10px] text-slate-400">{t("Capacity")}</p>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{rm.capacity}</p>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                      <p className="text-[10px] text-slate-400">{t("Allocated")}</p>
                      <p className="text-xs font-bold text-primary dark:text-primary-light">{rm.allocated_seats || 0}</p>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                      <p className="text-[10px] text-slate-400">{t("Available")}</p>
                      <p className="text-xs font-bold text-secondary dark:text-secondary-light">{rm.available_seats || 0}</p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {(rm.total_seats || 0) < (rm.capacity || 0) && (
                        <button
                          type="button"
                          onClick={() => handleGenerateMissingSeats(rm.id)}
                          className="px-2.5 py-1 rounded-lg bg-secondary/10 text-secondary-dark dark:text-secondary-light text-[11px] font-semibold cursor-pointer"
                        >
                          {t("Generate Seats")}</button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSeatRoomFilter(String(rm.id));
                          setActiveTab('seats');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold cursor-pointer"
                      >
                        View Seats ({rm.total_seats || 0})
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditRoom(rm)}
                        className="p-1.5 text-slate-400 hover:text-primary cursor-pointer"
                        title={t("Edit Room")}
                      >
                        <FiEdit className="text-xs" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRoom(rm)}
                        className="p-1.5 text-slate-400 hover:text-primary-dark cursor-pointer"
                        title={t("Delete Room")}
                      >
                        <FiTrash2 className="text-xs" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Room Modal */}
      {roomModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingRoom ? 'Edit Room' : 'Add Hall Room'}
              </h3>
              <button type="button" onClick={() => setRoomModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <FiX />
              </button>
            </div>
            <form onSubmit={handleSaveRoom} className="p-5 space-y-3.5">
              {!editingRoom && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Hall")}{" *"}</label>
                  <select
                    value={roomForm.hall_id}
                    onChange={(e) => setRoomForm({ ...roomForm, hall_id: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  >
                    {halls.map((h: any) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Room Number")}{" *"}</label>
                  <input
                    type="text"
                    value={roomForm.room_number}
                    onChange={(e) => setRoomForm({ ...roomForm, room_number: e.target.value })}
                    required
                    placeholder="e.g. 201"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Floor")}</label>
                  <input
                    type="number"
                    min={1}
                    value={roomForm.floor_number}
                    onChange={(e) => setRoomForm({ ...roomForm, floor_number: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Type")}</label>
                  <select
                    value={roomForm.room_type}
                    onChange={(e) => setRoomForm({ ...roomForm, room_type: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  >
                    {['standard', 'single', 'double', 'triple', 'quad', 'dormitory'].map((rt) => (
                      <option key={rt} value={rt}>
                        {rt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Capacity")}</label>
                  <input
                    type="number"
                    min={1}
                    value={roomForm.capacity}
                    onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Monthly Rent")}</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={roomForm.rent_monthly}
                    onChange={(e) => setRoomForm({ ...roomForm, rent_monthly: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
              </div>

              {!editingRoom && (
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={roomForm.auto_generate_seats}
                    onChange={(e) => setRoomForm({ ...roomForm, auto_generate_seats: e.target.checked })}
                  />
                  Auto-generate seats (Seat-1 .. Seat-N)
                </label>
              )}

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={roomForm.is_active}
                  onChange={(e) => setRoomForm({ ...roomForm, is_active: e.target.checked })}
                />
                {t("Room is Active")}</label>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setRoomModalOpen(false)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold cursor-pointer">
                  {submitting ? 'Saving...' : 'Save Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Seat Modal */}
      {seatModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{editingSeat ? 'Edit Seat' : 'Add Seat'}</h3>
              <button type="button" onClick={() => setSeatModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <FiX />
              </button>
            </div>
            <form onSubmit={handleSaveSeat} className="p-5 space-y-3.5">
              {!editingSeat && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Room")}{" *"}</label>
                  <select
                    value={seatForm.room_id}
                    onChange={(e) => setSeatForm({ ...seatForm, room_id: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  >
                    {rooms.map((rm: any) => (
                      <option key={rm.id} value={rm.id}>
                        {rm.hall_name} {"— "}{t("Room")}{' '}{rm.room_number}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Seat Number")}{" *"}</label>
                <input
                  type="text"
                  value={seatForm.seat_number}
                  onChange={(e) => setSeatForm({ ...seatForm, seat_number: e.target.value })}
                  required
                  placeholder={t("e.g. Seat-5")}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                />
              </div>

              {editingSeat?.status !== 'allocated' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Status")}</label>
                  <select
                    value={seatForm.status}
                    onChange={(e) => setSeatForm({ ...seatForm, status: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  >
                    <option value="available">{t("Available")}</option>
                    <option value="maintenance">{t("Maintenance")}</option>
                    <option value="reserved">{t("Reserved")}</option>
                  </select>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seatForm.is_active}
                  onChange={(e) => setSeatForm({ ...seatForm, is_active: e.target.checked })}
                />
                {t("Seat is Active")}</label>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setSeatModalOpen(false)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold cursor-pointer">
                  {submitting ? 'Saving...' : 'Save Seat'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Allocate Modal */}
      {allocModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t("Allocate Seat to Student")}</h3>
              <button type="button" onClick={() => setAllocModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <FiX />
              </button>
            </div>
            <form onSubmit={handleAllocateSeat} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Student")}{" *"}</label>
                <select
                  value={allocForm.student_id}
                  onChange={(e) => setAllocForm({ ...allocForm, student_id: e.target.value })}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                >
                  <option value="">{t("Select Unallocated Student")}</option>
                  {eligibleStudents.map((stu: any) => (
                    <option key={stu.id} value={stu.id}>
                      {stu.name} ({stu.registration_no}){stu.gender ? ` — ${stu.gender}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Available Seat")}{" *"}</label>
                <select
                  value={allocForm.seat_id}
                  onChange={(e) => {
                    const matched = availableSeats.find((s: any) => String(s.id) === String(e.target.value));
                    setAllocForm({
                      ...allocForm,
                      seat_id: e.target.value,
                      fee_monthly: matched ? String(matched.rent_monthly || matched.hall_monthly_fee || '') : allocForm.fee_monthly,
                    });
                  }}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                >
                  <option value="">{t("Select Available Seat")}</option>
                  {availableSeats.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.hall_name} {"— "}{t("Room")}{' '}{s.room_number} — {s.seat_number}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Allocated Date")}</label>
                  <input
                    type="date"
                    value={allocForm.allocated_date}
                    onChange={(e) => setAllocForm({ ...allocForm, allocated_date: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Monthly Fee ({currency})</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={allocForm.fee_monthly}
                    onChange={(e) => setAllocForm({ ...allocForm, fee_monthly: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Remarks")}</label>
                <input
                  type="text"
                  value={allocForm.remarks}
                  onChange={(e) => setAllocForm({ ...allocForm, remarks: e.target.value })}
                  placeholder={t("Optional remarks...")}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setAllocModalOpen(false)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold cursor-pointer">
                  {submitting ? 'Allocating...' : 'Confirm Allocation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Vacate Modal */}
      {vacateTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-5 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t("Vacate")}{' '}{vacateTarget.seat_number} {"("}{t("Room")}{' '}{vacateTarget.room_number})
            </h3>
            <p className="text-xs text-slate-500">
              {t("Vacate")}{' '}<strong>{vacateTarget.student_name}</strong> and mark this seat as available?
            </p>
            <form onSubmit={handleVacateSubmit} className="space-y-3">
              <input
                type="text"
                value={vacateReason}
                onChange={(e) => setVacateReason(e.target.value)}
                placeholder={t("Reason for vacating...")}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setVacateTarget(null)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold cursor-pointer">
                  {submitting ? 'Processing...' : 'Confirm Vacate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transfer Modal */}
      {transferTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-5 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t("Transfer")}{' '}{transferTarget.student_name}
            </h3>
            <form onSubmit={handleTransferSubmit} className="space-y-3">
              <select
                value={transferSeatId}
                onChange={(e) => setTransferSeatId(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
              >
                <option value="">{t("Select Target Available Seat")}</option>
                {availableSeats.map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.hall_name} {"— "}{t("Room")}{' '}{s.room_number} — {s.seat_number}
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setTransferTarget(null)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 bg-secondary hover:bg-secondary-dark text-white rounded-xl text-xs font-semibold cursor-pointer">
                  {submitting ? 'Transferring...' : 'Transfer Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Application Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-5 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t("Reject Application")}{" —"}{' '}{reviewTarget.student_name}
            </h3>
            <textarea
              rows={3}
              value={reviewRemarks}
              onChange={(e) => setReviewRemarks(e.target.value)}
              placeholder={t("Optional remarks for the student...")}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewTarget(null)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">
                {t("Cancel")}</button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleApplicationDecision(reviewTarget.id, 'rejected', reviewRemarks)}
                className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold cursor-pointer"
              >
                {submitting ? 'Saving...' : 'Reject Application'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

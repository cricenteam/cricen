'use client';
import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import { FiRefreshCw, FiPlus, FiX, FiTrash2 } from 'react-icons/fi';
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

function ResidenceAllocationsContent() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const initialHall = searchParams.get('hall_id') || '';

  const [loading, setLoading] = useState(true);
  const [allocations, setAllocations] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [currency, setCurrency] = useState('BDT');
  const [academicConfig, setAcademicConfig] = useState<any>(DEFAULT_ACADEMIC_CONFIG);
  const [permissions, setPermissions] = useState({ canView: true, canCreate: true, canEdit: true, canDelete: true });
  const [stats, setStats] = useState<any>({
    active_allocations: 0,
    vacated_allocations: 0,
    total_students_served: 0,
  });
  const [halls, setHalls] = useState<any[]>([]);
  const [selectedHallFilter, setSelectedHallFilter] = useState(initialHall);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('active');
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);

  const [isAllocModalOpen, setIsAllocModalOpen] = useState(false);
  const [allocSubmitting, setAllocSubmitting] = useState(false);
  const [selectedModalHall, setSelectedModalHall] = useState('');
  const [modalRooms, setModalRooms] = useState<any[]>([]);
  const [selectedModalRoom, setSelectedModalRoom] = useState('');
  const [modalSeats, setModalSeats] = useState<any[]>([]);
  const [selectedModalSeat, setSelectedModalSeat] = useState('');
  const [studentSearchQuery, setStudentSearchQuery] = useState(initialSearch);
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [studentSearchResults, setStudentSearchResults] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [allocFormData, setAllocFormData] = useState<any>({
    session_id: '',
    allocated_date: new Date().toISOString().split('T')[0],
    end_date: '',
    fee_monthly: '',
    remarks: '',
  });

  const [vacateTarget, setVacateTarget] = useState<any>(null);
  const [vacateDate, setVacateDate] = useState(new Date().toISOString().split('T')[0]);
  const [vacateReason, setVacateReason] = useState('Completed semester / left hall.');
  const [vacateSubmitting, setVacateSubmitting] = useState(false);

  const [transferTarget, setTransferTarget] = useState<any>(null);
  const [transferHall, setTransferHall] = useState('');
  const [transferRooms, setTransferRooms] = useState<any[]>([]);
  const [transferRoom, setTransferRoom] = useState('');
  const [transferSeats, setTransferSeats] = useState<any[]>([]);
  const [transferSeat, setTransferSeat] = useState('');
  const [transferFee, setTransferFee] = useState('');
  const [transferSubmitting, setTransferSubmitting] = useState(false);

  const fetchHalls = useCallback(async () => {
    try {
      const url = getApiEndpoint('/staff/panel/residence/halls');
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok && data.success) {
        setHalls(data.payload?.halls || []);
      }
    } catch (err) {
      console.error('Error fetching halls:', err);
    }
  }, [getApiEndpoint]);

  const fetchAllocations = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedHallFilter) params.set('hall_id', selectedHallFilter);
      if (selectedStatusFilter !== 'all') params.set('status', selectedStatusFilter);
      if (appliedSearch.trim()) params.set('search', appliedSearch.trim());
      const url = getApiEndpoint(`/staff/panel/residence/allocations?${params.toString()}`);
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to fetch allocations.');
      }
      setAllocations(data.payload?.allocations || []);
      setStats(data.payload?.stats || {});
      setSessions(data.payload?.sessions || []);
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
  }, [getApiEndpoint, selectedHallFilter, selectedStatusFilter, appliedSearch]);

  useEffect(() => {
    fetchHalls();
  }, [fetchHalls]);

  useEffect(() => {
    fetchAllocations();
  }, [fetchAllocations]);

  useEffect(() => {
    if (!selectedModalHall) {
      setModalRooms([]);
      setSelectedModalRoom('');
      setModalSeats([]);
      setSelectedModalSeat('');
      return;
    }
    (async () => {
      try {
        const res = await fetch(getApiEndpoint(`/staff/panel/residence/rooms?hall_id=${selectedModalHall}`));
        const data = await res.json();
        if (res.ok && data.success) {
          setModalRooms((data.payload?.rooms || []).filter((r: any) => r.is_active !== false));
          setSelectedModalRoom('');
          setModalSeats([]);
          setSelectedModalSeat('');
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, [selectedModalHall, getApiEndpoint]);

  useEffect(() => {
    if (!selectedModalRoom) {
      setModalSeats([]);
      setSelectedModalSeat('');
      return;
    }
    (async () => {
      try {
        const res = await fetch(getApiEndpoint(`/staff/panel/residence/seats?room_id=${selectedModalRoom}&status=available`));
        const data = await res.json();
        if (res.ok && data.success) {
          const avail = (data.payload?.seats || []).filter((s: any) => s.is_active !== false);
          setModalSeats(avail);
          setSelectedModalSeat(avail.length > 0 ? String(avail[0].id) : '');
          const roomObj = modalRooms.find((r: any) => String(r.id) === String(selectedModalRoom));
          const hallObj = halls.find((h: any) => String(h.id) === String(selectedModalHall));
          const defaultRent =
            (roomObj && parseFloat(roomObj.rent_monthly || 0) > 0 ? roomObj.rent_monthly : '') ||
            (hallObj && parseFloat(hallObj.monthly_fee || 0) > 0 ? hallObj.monthly_fee : '');
          setAllocFormData((prev: any) => ({ ...prev, fee_monthly: defaultRent }));
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, [selectedModalRoom, modalRooms, halls, selectedModalHall, getApiEndpoint]);

  useEffect(() => {
    if (!transferHall) {
      setTransferRooms([]);
      setTransferRoom('');
      setTransferSeats([]);
      setTransferSeat('');
      return;
    }
    (async () => {
      try {
        const res = await fetch(getApiEndpoint(`/staff/panel/residence/rooms?hall_id=${transferHall}`));
        const data = await res.json();
        if (res.ok && data.success) {
          setTransferRooms((data.payload?.rooms || []).filter((r: any) => r.is_active !== false));
          setTransferRoom('');
          setTransferSeats([]);
          setTransferSeat('');
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, [transferHall, getApiEndpoint]);

  useEffect(() => {
    if (!transferRoom) {
      setTransferSeats([]);
      setTransferSeat('');
      return;
    }
    (async () => {
      try {
        const res = await fetch(getApiEndpoint(`/staff/panel/residence/seats?room_id=${transferRoom}&status=available`));
        const data = await res.json();
        if (res.ok && data.success) {
          const avail = (data.payload?.seats || []).filter((s: any) => s.is_active !== false);
          setTransferSeats(avail);
          setTransferSeat(avail.length > 0 ? String(avail[0].id) : '');
          const roomObj = transferRooms.find((r: any) => String(r.id) === String(transferRoom));
          if (roomObj && roomObj.rent_monthly !== undefined) {
            setTransferFee(String(roomObj.rent_monthly));
          }
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, [transferRoom, transferRooms, getApiEndpoint]);

  const handleStudentSearch = async () => {
    if (!studentSearchQuery.trim()) return;
    try {
      setSearchingStudents(true);
      const url = getApiEndpoint(`/staff/panel/students?search=${encodeURIComponent(studentSearchQuery.trim())}&limit=15`);
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok && data.success) {
        const list = data.students || data.payload?.students || data.payload?.roster || [];
        setStudentSearchResults(list);
        if (list.length === 0) toast.error('No matching students found.');
      } else {
        toast.error(data.error || 'Failed to search students.');
      }
    } catch {
      toast.error('Failed to search students.');
    } finally {
      setSearchingStudents(false);
    }
  };

  const openAllocateModal = () => {
    const activeHalls = halls.filter((h: any) => h.is_active !== false);
    setSelectedModalHall(activeHalls[0]?.id ? String(activeHalls[0].id) : '');
    setSelectedModalRoom('');
    setSelectedModalSeat('');
    setSelectedStudent(null);
    setStudentSearchQuery(initialSearch || '');
    setStudentSearchResults([]);
    const activeSession = sessions.find((s: any) => s.status === 'active') || sessions[0];
    setAllocFormData({
      session_id: academicConfig?.use_session && activeSession ? String(activeSession.id) : '',
      allocated_date: new Date().toISOString().split('T')[0],
      end_date: '',
      fee_monthly: '',
      remarks: '',
    });
    setIsAllocModalOpen(true);
    setVacateTarget(null);
    setTransferTarget(null);
  };

  const handleAllocateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModalSeat) {
      toast.error('Please select an available seat.');
      return;
    }
    if (!selectedStudent) {
      toast.error('Please select a student to allocate.');
      return;
    }
    try {
      setAllocSubmitting(true);
      const url = getApiEndpoint('/staff/panel/residence/allocations');
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seat_id: selectedModalSeat,
          student_id: selectedStudent.id,
          session_id: academicConfig?.use_session ? (allocFormData.session_id || selectedStudent.session_id || null) : null,
          allocated_date: allocFormData.allocated_date,
          end_date: allocFormData.end_date || null,
          fee_monthly: allocFormData.fee_monthly !== '' ? parseFloat(allocFormData.fee_monthly) : undefined,
          remarks: allocFormData.remarks,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to allocate seat.');
      }
      toast.success(data.message || 'Seat allocated successfully!');
      setIsAllocModalOpen(false);
      fetchAllocations();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setAllocSubmitting(false);
    }
  };

  const handleVacateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vacateTarget) return;
    try {
      setVacateSubmitting(true);
      const url = getApiEndpoint('/staff/panel/residence/allocations');
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: vacateTarget.id,
          action: 'vacate',
          vacated_date: vacateDate,
          vacate_reason: vacateReason,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to vacate seat.');
      }
      toast.success(data.message || 'Seat vacated successfully.');
      setVacateTarget(null);
      fetchAllocations();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setVacateSubmitting(false);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget || !transferSeat) {
      toast.error('Please choose a target available seat.');
      return;
    }
    try {
      setTransferSubmitting(true);
      const res = await fetch(getApiEndpoint('/staff/panel/residence/allocations'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: transferTarget.id,
          action: 'transfer',
          new_seat_id: transferSeat,
          fee_monthly: transferFee !== '' ? parseFloat(transferFee) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Transfer failed.');
      toast.success(data.message || 'Seat transferred successfully.');
      setTransferTarget(null);
      fetchAllocations();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setTransferSubmitting(false);
    }
  };

  const handleDeleteAllocation = async (alloc: any) => {
    try {
      const res = await fetch(getApiEndpoint(`/staff/panel/residence/allocations?id=${alloc.id}`), {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to delete allocation.');
      toast.success(data.message || 'Allocation record deleted.');
      fetchAllocations();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const labels = academicConfig?.labels || DEFAULT_ACADEMIC_CONFIG.labels;
  const formatHierarchy = (row: any) => {
    const parts: string[] = [];
    if (academicConfig?.use_department && row.department_name) parts.push(row.department_name);
    if (academicConfig?.use_class && row.class_name) parts.push(row.class_name);
    if (academicConfig?.use_section && row.section_name) parts.push(row.section_name);
    if (academicConfig?.use_session && row.session_name) parts.push(row.session_name);
    return parts.join(' • ') || '—';
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t("Student Seat Allocation Desk")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Allocate resident students to available hall beds, transfer seats, manage monthly fees, and track occupancy.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchAllocations}
            disabled={loading}
            className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer transition flex items-center gap-1.5"
          >
            <FiRefreshCw className="w-3.5 h-3.5" /> {t("Refresh")}</button>
          {permissions.canCreate && (
            <button
              onClick={() => {
                if (isAllocModalOpen) setIsAllocModalOpen(false);
                else openAllocateModal();
              }}
              className={`px-3.5 py-1.5 rounded text-xs font-semibold cursor-pointer transition flex items-center gap-1.5 shadow-2xs ${
                isAllocModalOpen
                  ? 'bg-secondary hover:bg-secondary-dark text-white'
                  : 'bg-primary hover:bg-primary-dark text-white'
              }`}
            >
              {isAllocModalOpen ? <FiX className="w-3.5 h-3.5" /> : <FiPlus className="w-3.5 h-3.5" />}
              <span>{isAllocModalOpen ? 'Close Form' : 'Allocate Seat to Student'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary-light tracking-wider">{t("Active Residents")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{stats.active_allocations || 0}</span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Occupied Beds")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Vacated Records")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{stats.vacated_allocations || 0}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("History")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary-light tracking-wider">{t("Students Served")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary dark:text-secondary-light font-mono">{stats.total_students_served || 0}</span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("All Time")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Halls")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{halls.length}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Configured")}</span>
          </div>
        </div>
      </div>

      {isAllocModalOpen && (
        <div className="bg-white dark:bg-slate-900 border-2 border-primary/30 rounded-lg p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] uppercase font-bold text-primary dark:text-primary-light tracking-wider">
                {t("Residence Assignment Desk")}</span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t("Allocate Hall Seat to Student")}</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsAllocModalOpen(false)}
              className="text-xs px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer flex items-center gap-1 font-medium"
            >
              <FiX className="w-3.5 h-3.5" /> {t("Close Form")}</button>
          </div>

          <form onSubmit={handleAllocateSubmit} className="space-y-4 text-xs">
            <div className="p-3.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                {t("1. Select Facility & Available Seat")}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("Hall")}{' '}<span className="text-secondary">*</span>
                  </label>
                  <select
                    required
                    value={selectedModalHall}
                    onChange={(e) => setSelectedModalHall(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer"
                  >
                    <option value="">{t("Select Hall")}</option>
                    {halls.filter((h: any) => h.is_active !== false).map((h: any) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.gender})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("Room")}{' '}<span className="text-secondary">*</span>
                  </label>
                  <select
                    required
                    disabled={!selectedModalHall || modalRooms.length === 0}
                    value={selectedModalRoom}
                    onChange={(e) => setSelectedModalRoom(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer disabled:opacity-50"
                  >
                    <option value="">
                      {!selectedModalHall ? 'Select Hall first' : modalRooms.length === 0 ? 'No active rooms' : 'Select Room'}
                    </option>
                    {modalRooms.map((r: any) => (
                      <option key={r.id} value={r.id}>
                        {t("Room")}{' '}{r.room_number} ({r.available_seats || 0} {t("vacant")}{")"}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("Available Seat")}{' '}<span className="text-secondary">*</span>
                  </label>
                  <select
                    required
                    disabled={!selectedModalRoom || modalSeats.length === 0}
                    value={selectedModalSeat}
                    onChange={(e) => setSelectedModalSeat(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer disabled:opacity-50 font-mono font-medium"
                  >
                    <option value="">
                      {!selectedModalRoom ? 'Select Room first' : modalSeats.length === 0 ? 'No vacant seats' : 'Select Vacant Seat'}
                    </option>
                    {modalSeats.map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {s.seat_number} {"("}{t("Available")}{")"}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                {t("2. Select Enrolled Student")}</p>

              {selectedStudent ? (
                <div className="p-2.5 rounded bg-primary/10 border border-primary/30 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {selectedStudent.name || 'Student'} {"("}{t("Reg")}{":"}{' '}{selectedStudent.registration_no})
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      {t("Roll")}{":"}{' '}{selectedStudent.roll_no || '—'} • {formatHierarchy(selectedStudent)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedStudent(null)}
                    className="text-xs text-secondary hover:underline cursor-pointer font-semibold"
                  >
                    {t("Change Student")}</button>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder={t("Search by student name, registration no, roll, phone...")}
                      value={studentSearchQuery}
                      onChange={(e) => setStudentSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleStudentSearch())}
                      className="flex-1 px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={handleStudentSearch}
                      disabled={searchingStudents}
                      className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-medium cursor-pointer"
                    >
                      {searchingStudents ? 'Searching...' : 'Search'}
                    </button>
                  </div>

                  {studentSearchResults.length > 0 && (
                    <div className="mt-2 max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900">
                      {studentSearchResults.map((st: any) => (
                        <div
                          key={st.id}
                          onClick={() => {
                            setSelectedStudent(st);
                            if (academicConfig?.use_session && st.session_id) {
                              setAllocFormData((prev: any) => ({ ...prev, session_id: String(st.session_id) }));
                            }
                          }}
                          className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex items-center justify-between"
                        >
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-white">{st.name || 'Student'}</span>
                            <span className="text-slate-400 ml-1 font-mono text-[10px]">({st.registration_no})</span>
                          </div>
                          <span className="text-[10px] text-slate-500">{formatHierarchy(st)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className={`grid grid-cols-1 ${academicConfig?.use_session ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-3`}>
              {academicConfig?.use_session && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {labels.session || 'Academic Year'}
                  </label>
                  <select
                    value={allocFormData.session_id}
                    onChange={(e) => setAllocFormData({ ...allocFormData, session_id: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer"
                  >
                    <option value="">{t("Auto / Student Default")}</option>
                    {sessions.map((ses: any) => (
                      <option key={ses.id} value={ses.id}>
                        {ses.name} {ses.status === 'active' ? '(Active)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Allocation Date")}{' '}<span className="text-secondary">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={allocFormData.allocated_date}
                  onChange={(e) => setAllocFormData({ ...allocFormData, allocated_date: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Monthly Rent Fee ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={allocFormData.fee_monthly}
                  onChange={(e) => setAllocFormData({ ...allocFormData, fee_monthly: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Expected End Date (Optional)
                </label>
                <input
                  type="date"
                  value={allocFormData.end_date}
                  onChange={(e) => setAllocFormData({ ...allocFormData, end_date: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary font-mono"
                />
              </div>

              <div className="sm:col-span-full">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Special Remarks / Allocation Notes")}</label>
                <input
                  type="text"
                  value={allocFormData.remarks}
                  onChange={(e) => setAllocFormData({ ...allocFormData, remarks: e.target.value })}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsAllocModalOpen(false)}
                className="px-3.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {t("Cancel")}</button>
              <button
                type="submit"
                disabled={allocSubmitting || !selectedModalSeat || !selectedStudent}
                className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-60 transition"
              >
                {allocSubmitting ? 'Allocating...' : 'Confirm Allocation'}
              </button>
            </div>
          </form>
        </div>
      )}

      {vacateTarget && (
        <div className="bg-white dark:bg-slate-900 border-2 border-secondary/40 rounded-lg p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] uppercase font-bold text-secondary dark:text-secondary-light tracking-wider">
                {t("Check-out & Disallocate Clearance")}</span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t("Vacate Resident")}{":"}{' '}{vacateTarget.student_name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setVacateTarget(null)}
              className="text-xs px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer flex items-center gap-1 font-medium"
            >
              <FiX className="w-3.5 h-3.5" /> {t("Close Clearance")}</button>
          </div>

          <form onSubmit={handleVacateSubmit} className="space-y-3 text-xs">
            <div className="p-3 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="font-semibold text-slate-900 dark:text-white text-sm">{vacateTarget.student_name}</div>
              <div className="text-[11px] text-slate-500 font-mono mt-0.5">{t("Reg No")}{":"}{' '}{vacateTarget.registration_no}</div>
              <div className="text-xs text-slate-700 dark:text-slate-300 font-medium mt-1">
                {t("Assigned")}{":"}{' '}{vacateTarget.hall_name} {"• "}{t("Room")}{' '}{vacateTarget.room_number} • {vacateTarget.seat_number}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Vacate / Departure Date")}{' '}<span className="text-secondary">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={vacateDate}
                  onChange={(e) => setVacateDate(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Departure Clearance Reason")}{' '}<span className="text-secondary">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={vacateReason}
                  onChange={(e) => setVacateReason(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setVacateTarget(null)}
                className="px-3.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer"
              >
                {t("Cancel")}</button>
              <button
                type="submit"
                disabled={vacateSubmitting}
                className="px-4 py-1.5 rounded bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-60 transition"
              >
                {vacateSubmitting ? 'Vacating...' : 'Confirm Vacate & Release Seat'}
              </button>
            </div>
          </form>
        </div>
      )}

      {transferTarget && (
        <div className="bg-white dark:bg-slate-900 border-2 border-primary/40 rounded-lg p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] uppercase font-bold text-primary dark:text-primary-light tracking-wider">
                {t("Room / Seat Transfer")}</span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t("Transfer Seat for")}{' '}{transferTarget.student_name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setTransferTarget(null)}
              className="text-xs px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer flex items-center gap-1"
            >
              <FiX className="w-3.5 h-3.5" /> {t("Cancel")}</button>
          </div>

          <form onSubmit={handleTransferSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Target Hall")}{' '}<span className="text-secondary">*</span>
                </label>
                <select
                  required
                  value={transferHall}
                  onChange={(e) => setTransferHall(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="">{t("Select Hall")}</option>
                  {halls.filter((h: any) => h.is_active !== false).map((h: any) => (
                    <option key={h.id} value={h.id}>{h.name} ({h.gender})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Target Room")}{' '}<span className="text-secondary">*</span>
                </label>
                <select
                  required
                  disabled={!transferHall || transferRooms.length === 0}
                  value={transferRoom}
                  onChange={(e) => setTransferRoom(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white cursor-pointer disabled:opacity-50"
                >
                  <option value="">{t("Select Room")}</option>
                  {transferRooms.map((r: any) => (
                    <option key={r.id} value={r.id}>{t("Room")}{' '}{r.room_number} ({r.available_seats || 0} {t("vacant")}{")"}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("New Seat")}{' '}<span className="text-secondary">*</span>
                </label>
                <select
                  required
                  disabled={!transferRoom || transferSeats.length === 0}
                  value={transferSeat}
                  onChange={(e) => setTransferSeat(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono cursor-pointer disabled:opacity-50"
                >
                  <option value="">{t("Select Seat")}</option>
                  {transferSeats.map((s: any) => (
                    <option key={s.id} value={s.id}>{s.seat_number}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Updated Rent ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={transferFee}
                  onChange={(e) => setTransferFee(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                disabled={transferSubmitting || !transferSeat}
                className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                {transferSubmitting ? 'Transferring...' : 'Confirm Seat Transfer'}
              </button>
            </div>
          </form>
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
              placeholder={t("Search student, reg no, hall, room...")}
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

          <div className="flex items-center gap-2">
            <select
              value={selectedHallFilter}
              onChange={(e) => setSelectedHallFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer outline-none"
            >
              <option value="">{t("All Halls")}</option>
              {halls.map((h: any) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>

            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer outline-none font-medium"
            >
              <option value="active">{t("Active Residents Only")}</option>
              <option value="vacated">{t("Vacated Only")}</option>
              <option value="cancelled">{t("Cancelled Only")}</option>
              <option value="all">{t("All Records")}</option>
            </select>
          </div>
        </form>

        {loading ? (
          <TenantLoader fullScreen={false} size="sm" />
        ) : allocations.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-400">
            <p className="font-semibold text-slate-700 dark:text-slate-300">{t("No seat allocations found.")}</p>
            <p className="mt-1">{t("Click \"Allocate Seat to Student\" above to assign a resident student to a hall bed.")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">{t("Resident Student")}</th>
                  <th className="px-3 py-2.5">{t("Reg & Roll")}</th>
                  <th className="px-3 py-2.5">{t("Academic")}</th>
                  <th className="px-3 py-2.5">{t("Hall & Room")}</th>
                  <th className="px-3 py-2.5">{t("Seat No")}</th>
                  <th className="px-3 py-2.5">{t("Monthly Fee")}</th>
                  <th className="px-3 py-2.5">{t("Allocated Date")}</th>
                  <th className="px-3 py-2.5">{t("Status")}</th>
                  <th className="px-3 py-2.5 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {allocations.map((alloc: any) => (
                  <tr key={alloc.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-primary/10 dark:bg-primary/20 overflow-hidden flex items-center justify-center shrink-0 border border-primary/20">
                          {alloc.student_photo_url ? (
                            <img src={alloc.student_photo_url} alt="Photo" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-[11px] font-bold text-primary dark:text-primary-light">
                              {alloc.student_name ? alloc.student_name.substring(0, 2).toUpperCase() : 'ST'}
                            </span>
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {alloc.student_name || 'Enrolled Student'}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {alloc.student_number || alloc.student_email || '—'}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-2.5 font-mono text-[11px]">
                      <div className="font-bold text-slate-800 dark:text-slate-200">{alloc.registration_no}</div>
                      <div className="text-[10px] text-slate-400">{t("Roll")}{":"}{' '}{alloc.roll_no || '—'}</div>
                    </td>

                    <td className="px-3 py-2.5 text-[11px] text-slate-700 dark:text-slate-300">
                      {formatHierarchy(alloc)}
                    </td>

                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-white">{alloc.hall_name}</div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {t("Room")}{' '}{alloc.room_number} {"("}{t("Floor")}{' '}{alloc.floor_number})
                      </div>
                    </td>

                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold font-mono bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                        {alloc.seat_number}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 font-mono">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {alloc.currency || currency} {parseFloat(alloc.fee_monthly || 0).toLocaleString()}
                      </div>
                      <span className="text-[9px] text-slate-400">{"/"}{t("month")}</span>
                    </td>

                    <td className="px-3 py-2.5 text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                      <div>{alloc.allocated_date ? new Date(alloc.allocated_date).toLocaleDateString() : '—'}</div>
                      {alloc.vacated_date && (
                        <div className="text-[10px] text-secondary dark:text-secondary-light">
                          {t("Vacated")}{":"}{' '}{new Date(alloc.vacated_date).toLocaleDateString()}
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          alloc.status === 'active'
                            ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-light border-primary/30'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {alloc.status === 'active' ? 'Active Resident' : alloc.status}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1.5">
                      {alloc.status === 'active' && permissions.canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setTransferTarget(alloc);
                              setTransferHall(String(alloc.hall_id));
                              setTransferFee(String(alloc.fee_monthly || 0));
                              setVacateTarget(null);
                              setIsAllocModalOpen(false);
                            }}
                            className="px-2 py-1 rounded text-[11px] font-medium border border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 cursor-pointer"
                          >
                            {t("Transfer")}</button>

                          <button
                            type="button"
                            onClick={() => {
                              if (vacateTarget?.id === alloc.id) {
                                setVacateTarget(null);
                              } else {
                                setVacateTarget(alloc);
                                setVacateDate(new Date().toISOString().split('T')[0]);
                                setVacateReason('Completed semester / vacated hall.');
                                setTransferTarget(null);
                                setIsAllocModalOpen(false);
                              }
                            }}
                            className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer transition border ${
                              vacateTarget?.id === alloc.id
                                ? 'bg-secondary text-white border-secondary font-semibold'
                                : 'border-secondary/30 text-secondary dark:text-secondary-light hover:bg-secondary/10'
                            }`}
                          >
                            {vacateTarget?.id === alloc.id ? 'Cancel Vacate' : 'Vacate Seat'}
                          </button>
                        </>
                      )}

                      {permissions.canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAllocation(alloc)}
                          className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-secondary hover:border-secondary/40 cursor-pointer align-middle"
                          title={t("Delete allocation record")}
                        >
                          <FiTrash2 className="w-3 h-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ResidenceAllocationsPage() {
  return (
    <Suspense fallback={<TenantLoader fullScreen={false} />}>
      <ResidenceAllocationsContent />
    </Suspense>
  );
}

'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  FiHome,
  FiGrid,
  FiUsers,
  FiCheckCircle,
  FiClock,
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiRefreshCw,
  FiDollarSign,
  FiArrowRight,
  FiX,
  FiSearch,
  FiZap,
} from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

type TabKey = 'overview' | 'rooms' | 'seats' | 'allocations' | 'applications' | 'fees';

export default function TeacherHostelsProvostPage() {
  const { getApiEndpoint } = useTenantWebsite();
  const { t } = useTranslation('common');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isProvost, setIsProvost] = useState(false);
  const [accessError, setAccessError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [currency, setCurrency] = useState('BDT');
  const [teacher, setTeacher] = useState<any>(null);
  const [hostels, setHostels] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [seats, setSeats] = useState<any[]>([]);
  const [allocations, setAllocations] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [eligibleStudents, setEligibleStudents] = useState<any[]>([]);
  const [admissionFees, setAdmissionFees] = useState<any[]>([]);
  const [recurringFees, setRecurringFees] = useState<any[]>([]);
  const [feePayments, setFeePayments] = useState<any[]>([]);
  const [triggerConfig, setTriggerConfig] = useState<any>({
    trigger_mode: 'manual',
    auto_notify_email: true,
    auto_notify_sms: true,
    default_due_day: 10,
  });

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [selectedHostelId, setSelectedHostelId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Inline collapsible panels (no popup modals)
  const [roomPanelOpen, setRoomPanelOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<any>(null);
  const [roomForm, setRoomForm] = useState({
    hostel_id: '',
    room_number: '',
    floor_number: 1,
    room_type: 'standard',
    capacity: 4,
    rent_monthly: '',
    description: '',
    is_active: true,
    auto_generate_seats: true,
  });

  const [seatPanelOpen, setSeatPanelOpen] = useState(false);
  const [editingSeat, setEditingSeat] = useState<any>(null);
  const [seatForm, setSeatForm] = useState({
    room_id: '',
    seat_number: '',
    status: 'vacant',
    is_active: true,
  });

  const [allocPanelOpen, setAllocPanelOpen] = useState(false);
  const [allocForm, setAllocForm] = useState({
    seat_id: '',
    student_id: '',
    allocated_date: new Date().toISOString().split('T')[0],
    fee_monthly: '',
    remarks: '',
  });

  const [unallocPanelTarget, setUnallocPanelTarget] = useState<any>(null);
  const [unallocReason, setUnallocReason] = useState('');

  const [admFeePanelOpen, setAdmFeePanelOpen] = useState(false);
  const [admFeeForm, setAdmFeeForm] = useState({
    hostel_id: '',
    room_type: 'all',
    title: 'Hostel Seat Admission Fee',
    amount: '0',
    description: '',
    is_active: true,
  });

  const [rulePanelOpen, setRulePanelOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);
  const [ruleForm, setRuleForm] = useState({
    hostel_id: '',
    room_type: 'all',
    title: 'Monthly Hostel Seat Fee',
    billing_cycle: 'monthly',
    amount: '0',
    due_day: 10,
    apply_mode: 'manual',
    apply_from: '',
    last_day: '',
    description: '',
    is_active: true,
  });

  const loadData = useCallback(async (syncAuto = false) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams();
      if (selectedHostelId) qs.set('hostel_id', selectedHostelId);
      if (syncAuto) qs.set('sync_auto', '1');
      const res = await fetch(getApiEndpoint(`teacher/hostels${qs.toString() ? `?${qs.toString()}` : ''}`), {
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setIsProvost(false);
        setAccessError(data.error || 'Access restricted to assigned Hostel Provosts.');
        return;
      }
      setIsProvost(true);
      setCurrency(data.currency || 'BDT');
      setTeacher(data.teacher || null);
      setHostels(Array.isArray(data.hostels) ? data.hostels : []);
      setRooms(Array.isArray(data.rooms) ? data.rooms : []);
      setSeats(Array.isArray(data.seats) ? data.seats : []);
      setAllocations(Array.isArray(data.allocations) ? data.allocations : []);
      setApplications(Array.isArray(data.applications) ? data.applications : []);
      setEligibleStudents(Array.isArray(data.eligibleStudents) ? data.eligibleStudents : []);
      setAdmissionFees(Array.isArray(data.admissionFees) ? data.admissionFees : []);
      setRecurringFees(Array.isArray(data.recurringFees) ? data.recurringFees : []);
      setFeePayments(Array.isArray(data.feePayments) ? data.feePayments : []);
      if (data.triggerConfig) setTriggerConfig(data.triggerConfig);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load provost hostel workspace.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, selectedHostelId]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const notify = (msg: string) => {
    setErrorMsg('');
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 4500);
  };

  const overviewTotals = useMemo(() => {
    const totalSeats = seats.filter((s) => s.is_active !== false).length;
    const vacantSeats = seats.filter((s) => s.status === 'vacant' && s.is_active !== false).length;
    const pendingSeats = seats.filter((s) => s.status === 'pending').length;
    const allocatedSeats = seats.filter((s) => s.status === 'allocated').length;
    const pendingApps = applications.filter((a) => a.status === 'pending').length;
    const unpaidInvoices = feePayments.filter((p) => p.payment_status !== 'paid').length;
    return { totalSeats, vacantSeats, pendingSeats, allocatedSeats, pendingApps, unpaidInvoices };
  }, [seats, applications, feePayments]);

  const vacantSeatList = useMemo(
    () => seats.filter((s) => s.status === 'vacant' && s.is_active !== false),
    [seats]
  );

  const filteredAllocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allocations;
    return allocations.filter((a) =>
      [a.student_name, a.registration_no, a.hostel_name, a.room_number, a.seat_number, a.status]
        .some((v) => String(v || '').toLowerCase().includes(q))
    );
  }, [allocations, searchQuery]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return feePayments;
    return feePayments.filter((p) =>
      [p.invoice_no, p.student_name, p.registration_no, p.title, p.hostel_name, p.payment_status]
        .some((v) => String(v || '').toLowerCase().includes(q))
    );
  }, [feePayments, searchQuery]);

  const openNewRoom = () => {
    setEditingRoom(null);
    setRoomForm({
      hostel_id: selectedHostelId || (hostels[0] ? String(hostels[0].id) : ''),
      room_number: '',
      floor_number: 1,
      room_type: 'standard',
      capacity: 4,
      rent_monthly: hostels[0]?.monthly_fee ?? '',
      description: '',
      is_active: true,
      auto_generate_seats: true,
    });
    setRoomPanelOpen(true);
  };

  const openEditRoom = (rm: any) => {
    setEditingRoom(rm);
    setRoomForm({
      hostel_id: String(rm.hostel_id),
      room_number: rm.room_number || '',
      floor_number: rm.floor_number || 1,
      room_type: rm.room_type || 'standard',
      capacity: rm.capacity || 4,
      rent_monthly: rm.rent_monthly ?? '',
      description: rm.description || '',
      is_active: Boolean(rm.is_active),
      auto_generate_seats: false,
    });
    setRoomPanelOpen(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(getApiEndpoint('teacher/hostels/rooms'), {
        method: editingRoom ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(editingRoom ? { id: editingRoom.id, ...roomForm } : roomForm),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Failed to save room.');
        return;
      }
      setRoomPanelOpen(false);
      notify(data.message || 'Room saved.');
      await loadData(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error saving room.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRoom = async (rm: any) => {
    if (!confirm(`Delete room ${rm.room_number} (${rm.hostel_name})?`)) return;
    setErrorMsg('');
    const res = await fetch(getApiEndpoint(`teacher/hostels/rooms?id=${rm.id}`), {
      method: 'DELETE',
      credentials: 'include',
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      setErrorMsg(data.error || 'Failed to delete room.');
      return;
    }
    notify('Room deleted.');
    await loadData(false);
  };

  const openNewSeat = () => {
    setEditingSeat(null);
    setSeatForm({
      room_id: rooms[0] ? String(rooms[0].id) : '',
      seat_number: '',
      status: 'vacant',
      is_active: true,
    });
    setSeatPanelOpen(true);
  };

  const openEditSeat = (s: any) => {
    setEditingSeat(s);
    setSeatForm({
      room_id: String(s.room_id),
      seat_number: s.seat_number || '',
      status: ['pending', 'allocated'].includes(s.status) ? 'vacant' : (s.status || 'vacant'),
      is_active: s.is_active !== false,
    });
    setSeatPanelOpen(true);
  };

  const handleSaveSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(getApiEndpoint('teacher/hostels/seats'), {
        method: editingSeat ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(editingSeat ? { id: editingSeat.id, ...seatForm } : seatForm),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Failed to save seat.');
        return;
      }
      setSeatPanelOpen(false);
      notify(data.message || 'Seat saved.');
      await loadData(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSeat = async (seat: any) => {
    if (!confirm(`Delete seat ${seat.seat_number}?`)) return;
    const res = await fetch(getApiEndpoint(`teacher/hostels/seats?id=${seat.id}`), {
      method: 'DELETE',
      credentials: 'include',
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      setErrorMsg(data.error || 'Failed to delete seat.');
      return;
    }
    notify('Seat deleted.');
    await loadData(false);
  };

  const handleAllocateSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(getApiEndpoint('teacher/hostels/allocations'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(allocForm),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Allocation failed.');
        return;
      }
      setAllocPanelOpen(false);
      setAllocForm({
        seat_id: '',
        student_id: '',
        allocated_date: new Date().toISOString().split('T')[0],
        fee_monthly: '',
        remarks: '',
      });
      notify(data.message || 'Seat allocated.');
      await loadData(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmAdmission = async (allocationId: number) => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(getApiEndpoint('teacher/hostels/allocations'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: allocationId, action: 'confirm_admission' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Failed to confirm admission.');
        return;
      }
      notify(data.message || 'Allocation confirmed as ALLOCATED.');
      await loadData(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnallocate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unallocPanelTarget) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(getApiEndpoint('teacher/hostels/allocations'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          id: unallocPanelTarget.id,
          action: 'unallocate',
          vacate_reason: unallocReason || 'Vacated by Provost',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Failed to unallocate seat.');
        return;
      }
      setUnallocPanelTarget(null);
      setUnallocReason('');
      notify(data.message || 'Student unallocated and seat returned to vacant.');
      await loadData(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateApplication = async (id: number, status: string) => {
    const res = await fetch(getApiEndpoint('teacher/hostels/applications'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ id, status }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      setErrorMsg(data.error || 'Application update failed.');
      return;
    }
    notify(data.message || 'Application updated.');
    await loadData(false);
  };

  const handleToggleTriggerMode = async () => {
    const nextMode = triggerConfig.trigger_mode === 'auto' ? 'manual' : 'auto';
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('teacher/hostels/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'toggle_trigger_mode',
          trigger_mode: nextMode,
          auto_notify_email: triggerConfig.auto_notify_email !== false,
          auto_notify_sms: triggerConfig.auto_notify_sms !== false,
          default_due_day: triggerConfig.default_due_day || 10,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Failed to toggle trigger mode.');
        return;
      }
      setTriggerConfig(data.triggerConfig);
      notify(data.message || `Trigger mode set to ${nextMode}.`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAdmissionFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(getApiEndpoint('teacher/hostels/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'save_admission_fee', ...admFeeForm }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Failed to save hostel admission fee.');
        return;
      }
      setAdmFeePanelOpen(false);
      notify(data.message || 'Admission fee saved.');
      await loadData(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveFeeRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(getApiEndpoint('teacher/hostels/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'save_fee_rule',
          id: editingRuleId || undefined,
          ...ruleForm,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Failed to save fee rule.');
        return;
      }
      setRulePanelOpen(false);
      setEditingRuleId(null);
      notify(data.message || 'Hostel recurring fee rule saved.');
      await loadData(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateBills = async (hostelFeeId?: number) => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(getApiEndpoint('teacher/hostels/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'trigger_generate',
          hostel_id: selectedHostelId || undefined,
          hostel_fee_id: hostelFeeId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Bill generation failed.');
        return;
      }
      notify(data.message || 'Hostel bills generated.');
      await loadData(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCollectCounter = async (invoice: any) => {
    const due = Number(invoice.net_due ?? Math.max(0, Number(invoice.amount || 0) - Number(invoice.paid_amount || 0)));
    if (!confirm(`Confirm cash/counter receipt of ${currency} ${due.toFixed(2)} for ${invoice.invoice_no}?`)) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(getApiEndpoint('teacher/hostels/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'collect',
          invoice_id: invoice.id,
          paid_amount: due,
          payment_method: 'cash',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Collection failed.');
        return;
      }
      notify(data.message || 'Payment recorded.');
      await loadData(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !isProvost) {
    return (
      <div className="w-full py-16 flex justify-center">
        <div className="loader loader-sm" />
      </div>
    );
  }

  if (!isProvost) {
    return (
      <div className="w-full magic-card p-6 space-y-3 border-secondary-border bg-secondary-soft">
        <h1 className="text-base font-semibold text-secondary">{t('Provost Access Required')}</h1>
        <p className="text-xs text-fg-muted">{accessError || t('Only teachers assigned as Hostel Provost can manage hostels.')}</p>
        <Link href="/teacher" className="magic-btn-secondary inline-flex items-center gap-1.5 text-xs">
          {t('Back to Teacher Home')}
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-base font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiHome className="text-primary" /> {t('Hostels Provost Management')}
          </h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t('Manage assigned hostel rooms, vacant/pending/allocated seats, admissions, and recurring fees.')}
            {teacher?.name ? ` (${teacher.name})` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedHostelId}
            onChange={(e) => setSelectedHostelId(e.target.value)}
            className="input-style py-1.5 px-2.5 text-xs w-auto min-w-[170px]"
          >
            <option value="">{t('All Assigned Hostels')} ({hostels.length})</option>
            {hostels.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => loadData(true)}
            className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FiRefreshCw className="w-3.5 h-3.5" /> {t('Sync')}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="w-full px-3 py-2 rounded-md border border-primary-border bg-primary-soft text-primary text-xs font-medium">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="w-full px-3 py-2 rounded-md border border-secondary-border bg-secondary-soft text-secondary text-xs font-medium">
          {errorMsg}
        </div>
      )}

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: t('Total Seats'), value: overviewTotals.totalSeats, icon: FiGrid },
          { label: t('Vacant Seats'), value: overviewTotals.vacantSeats, icon: FiCheckCircle, tone: 'primary' },
          { label: t('Pending Seats'), value: overviewTotals.pendingSeats, icon: FiClock, tone: 'secondary' },
          { label: t('Allocated Seats'), value: overviewTotals.allocatedSeats, icon: FiUsers },
          { label: t('Applications'), value: overviewTotals.pendingApps, icon: FiArrowRight },
          { label: t('Unpaid Bills'), value: overviewTotals.unpaidInvoices, icon: FiDollarSign, tone: 'secondary' },
        ].map((item, idx) => {
          const Icon = item.icon;
          return (
            <div key={idx} className="magic-card p-3 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-fg-muted">
                <span>{item.label}</span>
                <Icon className="w-3.5 h-3.5" />
              </div>
              <div
                className={`text-lg font-semibold font-mono tabular-nums ${
                  item.tone === 'primary' ? 'text-primary' : item.tone === 'secondary' ? 'text-secondary' : 'text-fg'
                }`}
              >
                {item.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-2">
        {(
          [
            ['overview', t('Overview')],
            ['rooms', `${t('Rooms')} (${rooms.length})`],
            ['seats', `${t('Seats')} (${seats.length})`],
            ['allocations', `${t('Allocations')} (${allocations.length})`],
            ['applications', `${t('Applications')} (${applications.length})`],
            ['fees', `${t('Admission & Recurring Fees')} (${feePayments.length})`],
          ] as [TabKey, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
              activeTab === key
                ? 'bg-primary-soft text-primary border-primary-border'
                : 'bg-surface border-border text-fg-muted hover:text-fg'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {hostels.map((h) => (
            <div key={h.id} className="magic-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2 border-b border-border pb-2.5">
                <div>
                  <h2 className="text-sm font-semibold text-fg">{h.name}</h2>
                  <p className="text-[11px] text-fg-muted">
                    {h.code || 'HOSTEL'} &bull; {h.gender || 'mixed'} &bull; {h.location || t('Campus')}
                  </p>
                </div>
                <span className="magic-pill-primary text-[10px] font-semibold uppercase">
                  {currency} {Number(h.monthly_fee || 0).toFixed(0)}/{t('mo')}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                <div className="bg-surface-muted border border-border rounded p-2">
                  <div className="text-[10px] text-fg-muted">{t('Total')}</div>
                  <div className="font-mono font-semibold text-fg">{h.total_seats ?? 0}</div>
                </div>
                <div className="bg-surface-muted border border-border rounded p-2">
                  <div className="text-[10px] text-fg-muted">{t('Vacant')}</div>
                  <div className="font-mono font-semibold text-primary">{h.vacant_seats ?? 0}</div>
                </div>
                <div className="bg-surface-muted border border-border rounded p-2">
                  <div className="text-[10px] text-fg-muted">{t('Pending')}</div>
                  <div className="font-mono font-semibold text-secondary">{h.pending_seats ?? 0}</div>
                </div>
                <div className="bg-surface-muted border border-border rounded p-2">
                  <div className="text-[10px] text-fg-muted">{t('Allocated')}</div>
                  <div className="font-mono font-semibold text-fg">{h.allocated_seats ?? 0}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB: ROOMS */}
      {activeTab === 'rooms' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">{t('Hostel Rooms')}</h2>
            <button type="button" onClick={openNewRoom} className="magic-btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
              <FiPlus className="w-3.5 h-3.5" /> {t('Add Room')}
            </button>
          </div>

          {roomPanelOpen && (
            <form onSubmit={handleSaveRoom} className="magic-card border-primary-border p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="text-xs font-semibold text-fg">
                  {editingRoom ? `${t('Edit Room')} ${editingRoom.room_number}` : t('Create Hostel Room')}
                </h3>
                <button type="button" onClick={() => setRoomPanelOpen(false)} className="text-fg-muted hover:text-fg cursor-pointer">
                  <FiX className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Hostel')} *</label>
                  <select
                    required
                    value={roomForm.hostel_id}
                    onChange={(e) => setRoomForm((p) => ({ ...p, hostel_id: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                  >
                    <option value="">{t('Select Hostel')}</option>
                    {hostels.map((h) => (
                      <option key={h.id} value={h.id}>{h.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Room Number')} *</label>
                  <input
                    required
                    value={roomForm.room_number}
                    onChange={(e) => setRoomForm((p) => ({ ...p, room_number: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                    placeholder="e.g. 101"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Floor')}</label>
                  <input
                    type="number"
                    min={0}
                    value={roomForm.floor_number}
                    onChange={(e) => setRoomForm((p) => ({ ...p, floor_number: Number(e.target.value) }))}
                    className="input-style py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Room Type')}</label>
                  <select
                    value={roomForm.room_type}
                    onChange={(e) => setRoomForm((p) => ({ ...p, room_type: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                  >
                    {['standard', 'single', 'double', 'triple', 'quad', 'dormitory'].map((rt) => (
                      <option key={rt} value={rt}>{rt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Capacity')}</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={roomForm.capacity}
                    onChange={(e) => setRoomForm((p) => ({ ...p, capacity: Number(e.target.value) }))}
                    className="input-style py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Monthly Rent')}</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={roomForm.rent_monthly}
                    onChange={(e) => setRoomForm((p) => ({ ...p, rent_monthly: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                  />
                </div>
              </div>
              {!editingRoom && (
                <label className="flex items-center gap-2 text-xs text-fg">
                  <input
                    type="checkbox"
                    checked={roomForm.auto_generate_seats}
                    onChange={(e) => setRoomForm((p) => ({ ...p, auto_generate_seats: e.target.checked }))}
                  />
                  {t('Auto-generate vacant seats up to room capacity')}
                </label>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRoomPanelOpen(false)} className="magic-btn-secondary text-xs py-1.5 px-3 cursor-pointer">
                  {t('Cancel')}
                </button>
                <button type="submit" disabled={submitting} className="magic-btn-primary text-xs py-1.5 px-4 cursor-pointer">
                  {submitting ? t('Saving...') : t('Save Room')}
                </button>
              </div>
            </form>
          )}

          <div className="magic-card overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
                <tr>
                  <th className="py-2.5 px-3">{t('Hostel')}</th>
                  <th className="py-2.5 px-3">{t('Room')}</th>
                  <th className="py-2.5 px-3">{t('Type')}</th>
                  <th className="py-2.5 px-3">{t('Vacant / Pending / Allocated')}</th>
                  <th className="py-2.5 px-3">{t('Rent')}</th>
                  <th className="py-2.5 px-3 text-right">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rooms.map((rm) => (
                  <tr key={rm.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 font-medium text-fg">{rm.hostel_name}</td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-primary">
                      {rm.room_number} (F{rm.floor_number})
                    </td>
                    <td className="py-2.5 px-3 capitalize text-fg-muted">{rm.room_type}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      <span className="text-primary">{rm.vacant_seats ?? 0}</span> /{' '}
                      <span className="text-secondary">{rm.pending_seats ?? 0}</span> /{' '}
                      <span className="text-fg">{rm.allocated_seats ?? 0}</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono">{currency} {Number(rm.rent_monthly || 0).toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-right space-x-2">
                      <button type="button" onClick={() => openEditRoom(rm)} className="text-primary hover:underline cursor-pointer">
                        <FiEdit2 className="inline w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => handleDeleteRoom(rm)} className="text-secondary hover:underline cursor-pointer">
                        <FiTrash2 className="inline w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: SEATS */}
      {activeTab === 'seats' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">{t('Seats Matrix')}</h2>
            <button type="button" onClick={openNewSeat} className="magic-btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
              <FiPlus className="w-3.5 h-3.5" /> {t('Add Seat')}
            </button>
          </div>

          {seatPanelOpen && (
            <form onSubmit={handleSaveSeat} className="magic-card border-primary-border p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="text-xs font-semibold text-fg">
                  {editingSeat ? `${t('Edit Seat')} ${editingSeat.seat_number}` : t('Create Seat')}
                </h3>
                <button type="button" onClick={() => setSeatPanelOpen(false)} className="text-fg-muted hover:text-fg cursor-pointer">
                  <FiX className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Room')} *</label>
                  <select
                    required
                    disabled={Boolean(editingSeat)}
                    value={seatForm.room_id}
                    onChange={(e) => setSeatForm((p) => ({ ...p, room_id: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                  >
                    <option value="">{t('Select Room')}</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>{r.hostel_name} — {r.room_number}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Seat Number')} *</label>
                  <input
                    required
                    value={seatForm.seat_number}
                    onChange={(e) => setSeatForm((p) => ({ ...p, seat_number: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                    placeholder="e.g. 101-S1"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Status')}</label>
                  <select
                    value={seatForm.status}
                    onChange={(e) => setSeatForm((p) => ({ ...p, status: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                  >
                    <option value="vacant">{t('Vacant')}</option>
                    <option value="maintenance">{t('Maintenance')}</option>
                    <option value="reserved">{t('Reserved')}</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setSeatPanelOpen(false)} className="magic-btn-secondary text-xs py-1.5 px-3 cursor-pointer">
                  {t('Cancel')}
                </button>
                <button type="submit" disabled={submitting} className="magic-btn-primary text-xs py-1.5 px-4 cursor-pointer">
                  {submitting ? t('Saving...') : t('Save Seat')}
                </button>
              </div>
            </form>
          )}

          <div className="magic-card overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
                <tr>
                  <th className="py-2.5 px-3">{t('Seat')}</th>
                  <th className="py-2.5 px-3">{t('Hostel / Room')}</th>
                  <th className="py-2.5 px-3">{t('Status')}</th>
                  <th className="py-2.5 px-3">{t('Occupant')}</th>
                  <th className="py-2.5 px-3 text-right">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {seats.map((s) => (
                  <tr key={s.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 font-mono font-semibold text-primary">{s.seat_number}</td>
                    <td className="py-2.5 px-3 text-fg">{s.hostel_name} &bull; {t('Room')} {s.room_number}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[10px] font-semibold uppercase ${
                          s.status === 'vacant'
                            ? 'magic-pill-primary'
                            : s.status === 'pending'
                              ? 'magic-pill-secondary'
                              : 'magic-pill'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-fg-muted">
                      {s.student_name ? `${s.student_name} (${s.registration_no || ''})` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-2">
                      <button type="button" onClick={() => openEditSeat(s)} className="text-primary hover:underline cursor-pointer">
                        <FiEdit2 className="inline w-3.5 h-3.5" />
                      </button>
                      {!['pending', 'allocated'].includes(s.status) && (
                        <button type="button" onClick={() => handleDeleteSeat(s)} className="text-secondary hover:underline cursor-pointer">
                          <FiTrash2 className="inline w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: ALLOCATIONS */}
      {activeTab === 'allocations' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="relative flex-1 max-w-xs">
              <FiSearch className="w-3.5 h-3.5 text-fg-muted absolute left-2.5 top-2.5" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('Filter allocations...')}
                className="input-style pl-8 py-1.5 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => setAllocPanelOpen((p) => !p)}
              className="magic-btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FiPlus className="w-3.5 h-3.5" /> {t('Allocate Vacant Seat')}
            </button>
          </div>

          {allocPanelOpen && (
            <form onSubmit={handleAllocateSeat} className="magic-card border-primary-border p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="text-xs font-semibold text-fg">
                  {t('Reserve Vacant Seat (Creates Pending Allocation & Admission Invoice)')}
                </h3>
                <button type="button" onClick={() => setAllocPanelOpen(false)} className="text-fg-muted hover:text-fg cursor-pointer">
                  <FiX className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Vacant Seat')} *</label>
                  <select
                    required
                    value={allocForm.seat_id}
                    onChange={(e) => setAllocForm((p) => ({ ...p, seat_id: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                  >
                    <option value="">{t('Select Vacant Seat')}</option>
                    {vacantSeatList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.hostel_name} &bull; {s.room_number} &bull; {s.seat_number}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Student')} *</label>
                  <select
                    required
                    value={allocForm.student_id}
                    onChange={(e) => setAllocForm((p) => ({ ...p, student_id: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                  >
                    <option value="">{t('Select Student')}</option>
                    {eligibleStudents.map((stu) => (
                      <option key={stu.id} value={stu.id}>
                        {stu.name} ({stu.registration_no || stu.roll_no || stu.id})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Allocated Date')}</label>
                  <input
                    type="date"
                    value={allocForm.allocated_date}
                    onChange={(e) => setAllocForm((p) => ({ ...p, allocated_date: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Monthly Fee Override')}</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={allocForm.fee_monthly}
                    onChange={(e) => setAllocForm((p) => ({ ...p, fee_monthly: e.target.value }))}
                    placeholder={t('Optional')}
                    className="input-style py-1.5 text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAllocPanelOpen(false)} className="magic-btn-secondary text-xs py-1.5 px-3 cursor-pointer">
                  {t('Cancel')}
                </button>
                <button type="submit" disabled={submitting} className="magic-btn-primary text-xs py-1.5 px-4 cursor-pointer">
                  {submitting ? t('Allocating...') : t('Allocate Seat')}
                </button>
              </div>
            </form>
          )}

          {unallocPanelTarget && (
            <form onSubmit={handleUnallocate} className="magic-card border-secondary-border bg-secondary-soft p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-secondary">
                  {t('Unallocate Student')}: {unallocPanelTarget.student_name} ({unallocPanelTarget.seat_number})
                </h3>
                <button type="button" onClick={() => setUnallocPanelTarget(null)} className="text-fg-muted hover:text-fg cursor-pointer">
                  <FiX className="w-4 h-4" />
                </button>
              </div>
              <input
                value={unallocReason}
                onChange={(e) => setUnallocReason(e.target.value)}
                placeholder={t('Reason for unallocation (optional)')}
                className="input-style py-1.5 text-xs bg-surface"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setUnallocPanelTarget(null)} className="magic-btn-secondary text-xs py-1.5 px-3 cursor-pointer">
                  {t('Cancel')}
                </button>
                <button type="submit" disabled={submitting} className="px-3 py-1.5 rounded bg-secondary text-light text-xs font-medium cursor-pointer">
                  {submitting ? t('Processing...') : t('Confirm Unallocation (Return to Vacant)')}
                </button>
              </div>
            </form>
          )}

          <div className="magic-card overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
                <tr>
                  <th className="py-2.5 px-3">{t('Student')}</th>
                  <th className="py-2.5 px-3">{t('Seat Location')}</th>
                  <th className="py-2.5 px-3">{t('Status')}</th>
                  <th className="py-2.5 px-3">{t('Admission Fee')}</th>
                  <th className="py-2.5 px-3 text-right">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredAllocations.map((a) => (
                  <tr key={a.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-fg">{a.student_name}</div>
                      <div className="text-[11px] text-fg-muted font-mono">{a.registration_no || '—'}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-fg">{a.hostel_name}</div>
                      <div className="text-[11px] text-fg-muted font-mono">Room {a.room_number} &bull; {a.seat_number}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[10px] font-semibold uppercase ${
                          a.status === 'allocated'
                            ? 'magic-pill-primary'
                            : a.status === 'pending'
                              ? 'magic-pill-secondary'
                              : 'magic-pill'
                        }`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-xs">
                      {a.admission_fee_paid ? (
                        <span className="text-primary font-medium">{t('Paid')}</span>
                      ) : (
                        <span className="text-secondary font-medium">
                          {t('Unpaid')} {a.admission_invoice_no ? `(${a.admission_invoice_no})` : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-2">
                      {a.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleConfirmAdmission(a.id)}
                          className="magic-btn-primary py-1 px-2.5 text-[11px] cursor-pointer"
                        >
                          {t('Confirm Allocated')}
                        </button>
                      )}
                      {['pending', 'allocated'].includes(a.status) && (
                        <button
                          type="button"
                          onClick={() => setUnallocPanelTarget(a)}
                          className="magic-btn-secondary py-1 px-2.5 text-[11px] cursor-pointer"
                        >
                          {t('Unallocate')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: APPLICATIONS */}
      {activeTab === 'applications' && (
        <div className="magic-card overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
              <tr>
                <th className="py-2.5 px-3">{t('Student')}</th>
                <th className="py-2.5 px-3">{t('Preferred Hostel')}</th>
                <th className="py-2.5 px-3">{t('Reason')}</th>
                <th className="py-2.5 px-3">{t('Status')}</th>
                <th className="py-2.5 px-3 text-right">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {applications.map((app) => (
                <tr key={app.id} className="hover:bg-surface-hover">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-fg">{app.student_name}</div>
                    <div className="text-[11px] text-fg-muted font-mono">{app.registration_no}</div>
                  </td>
                  <td className="py-2.5 px-3">{app.preferred_hostel_name || t('Any')}</td>
                  <td className="py-2.5 px-3 max-w-xs truncate text-fg-muted">{app.reason}</td>
                  <td className="py-2.5 px-3">
                    <span className="magic-pill text-[10px] font-semibold uppercase">{app.status}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-2">
                    {app.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleUpdateApplication(app.id, 'approved')}
                          className="magic-btn-primary py-1 px-2.5 text-[11px] cursor-pointer"
                        >
                          {t('Approve')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateApplication(app.id, 'rejected')}
                          className="magic-btn-secondary py-1 px-2.5 text-[11px] cursor-pointer"
                        >
                          {t('Reject')}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: FEES */}
      {activeTab === 'fees' && (
        <div className="space-y-4">
          {/* Trigger Mode Config Bar */}
          <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-fg flex items-center gap-1.5">
                <FiZap className="text-primary" /> {t('Hostel Fee Billing Trigger')}:{' '}
                <span className="uppercase text-primary">{triggerConfig.trigger_mode}</span>
              </h3>
              <p className="text-[11px] text-fg-muted">
                {t('Recurring fees only apply to seats in ALLOCATED status (after admission fee settlement).')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={handleToggleTriggerMode}
                className="magic-btn-secondary text-xs py-1.5 px-3 cursor-pointer"
              >
                {t('Switch to')} {triggerConfig.trigger_mode === 'auto' ? 'MANUAL' : 'AUTO'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleGenerateBills()}
                className="magic-btn-primary text-xs py-1.5 px-3 cursor-pointer"
              >
                {t('Run Manual Billing Now')}
              </button>
            </div>
          </div>

          {/* Admission Fees Section */}
          <div className="magic-card p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="text-xs font-semibold text-fg uppercase tracking-wider">{t('One-Time Hostel Admission Fees')}</h3>
              <button
                type="button"
                onClick={() => {
                  setAdmFeeForm({
                    hostel_id: hostels[0] ? String(hostels[0].id) : '',
                    room_type: 'all',
                    title: 'Hostel Seat Admission Fee',
                    amount: '0',
                    description: '',
                    is_active: true,
                  });
                  setAdmFeePanelOpen((p) => !p);
                }}
                className="magic-btn-secondary text-xs py-1 px-2.5 cursor-pointer"
              >
                {t('Set Admission Fee')}
              </button>
            </div>

            {admFeePanelOpen && (
              <form onSubmit={handleSaveAdmissionFee} className="bg-surface-muted border border-border rounded-md p-3 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <select
                    required
                    value={admFeeForm.hostel_id}
                    onChange={(e) => setAdmFeeForm((p) => ({ ...p, hostel_id: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                  >
                    <option value="">{t('Hostel')}</option>
                    {hostels.map((h) => (
                      <option key={h.id} value={h.id}>{h.name}</option>
                    ))}
                  </select>
                  <select
                    value={admFeeForm.room_type}
                    onChange={(e) => setAdmFeeForm((p) => ({ ...p, room_type: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                  >
                    {['all', 'standard', 'single', 'double', 'triple', 'quad', 'dormitory'].map((rt) => (
                      <option key={rt} value={rt}>{rt}</option>
                    ))}
                  </select>
                  <input
                    required
                    value={admFeeForm.title}
                    onChange={(e) => setAdmFeeForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder={t('Title')}
                    className="input-style py-1.5 text-xs"
                  />
                  <input
                    required
                    type="number"
                    min={0}
                    step="0.01"
                    value={admFeeForm.amount}
                    onChange={(e) => setAdmFeeForm((p) => ({ ...p, amount: e.target.value }))}
                    placeholder={t('Amount')}
                    className="input-style py-1.5 text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setAdmFeePanelOpen(false)} className="magic-btn-secondary py-1 px-3 text-xs cursor-pointer">
                    {t('Cancel')}
                  </button>
                  <button type="submit" disabled={submitting} className="magic-btn-primary py-1 px-3 text-xs cursor-pointer">
                    {t('Save')}
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {admissionFees.map((af) => (
                <div key={af.id} className="border border-border rounded-md p-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-fg">{af.hostel_name} ({af.room_type})</div>
                    <div className="text-[11px] text-fg-muted">{af.title}</div>
                  </div>
                  <div className="font-mono font-semibold text-primary">
                    {currency} {Number(af.amount || 0).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recurring Fee Rules */}
          <div className="magic-card p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="text-xs font-semibold text-fg uppercase tracking-wider">
                {t('Recurring Seat Fee Rules (Monthly / Quarterly / Yearly)')}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingRuleId(null);
                  setRuleForm({
                    hostel_id: hostels[0] ? String(hostels[0].id) : '',
                    room_type: 'all',
                    title: 'Monthly Hostel Seat Fee',
                    billing_cycle: 'monthly',
                    amount: '0',
                    due_day: 10,
                    apply_mode: 'manual',
                    apply_from: '',
                    last_day: '',
                    description: '',
                    is_active: true,
                  });
                  setRulePanelOpen((p) => !p);
                }}
                className="magic-btn-secondary text-xs py-1 px-2.5 cursor-pointer"
              >
                {t('Add Recurring Fee')}
              </button>
            </div>

            {rulePanelOpen && (
              <form onSubmit={handleSaveFeeRule} className="bg-surface-muted border border-border rounded-md p-3 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    required
                    value={ruleForm.hostel_id}
                    onChange={(e) => setRuleForm((p) => ({ ...p, hostel_id: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                  >
                    <option value="">{t('Hostel')}</option>
                    {hostels.map((h) => (
                      <option key={h.id} value={h.id}>{h.name}</option>
                    ))}
                  </select>
                  <select
                    value={ruleForm.billing_cycle}
                    onChange={(e) => setRuleForm((p) => ({ ...p, billing_cycle: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                  >
                    <option value="monthly">{t('Monthly')}</option>
                    <option value="quarterly">{t('Quarterly')}</option>
                    <option value="yearly">{t('Yearly')}</option>
                  </select>
                  <select
                    value={ruleForm.apply_mode}
                    onChange={(e) => setRuleForm((p) => ({ ...p, apply_mode: e.target.value }))}
                    className="input-style py-1.5 text-xs"
                  >
                    <option value="manual">{t('Manual')}</option>
                    <option value="auto">{t('Auto')}</option>
                  </select>
                  <input
                    required
                    value={ruleForm.title}
                    onChange={(e) => setRuleForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder={t('Title')}
                    className="input-style py-1.5 text-xs"
                  />
                  <input
                    required
                    type="number"
                    min={0}
                    step="0.01"
                    value={ruleForm.amount}
                    onChange={(e) => setRuleForm((p) => ({ ...p, amount: e.target.value }))}
                    placeholder={t('Amount')}
                    className="input-style py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={ruleForm.due_day}
                    onChange={(e) => setRuleForm((p) => ({ ...p, due_day: Number(e.target.value) }))}
                    placeholder={t('Due Day')}
                    className="input-style py-1.5 text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setRulePanelOpen(false)} className="magic-btn-secondary py-1 px-3 text-xs cursor-pointer">
                    {t('Cancel')}
                  </button>
                  <button type="submit" disabled={submitting} className="magic-btn-primary py-1 px-3 text-xs cursor-pointer">
                    {t('Save Rule')}
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {recurringFees.map((rf) => (
                <div key={rf.id} className="border border-border rounded-md p-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-fg">{rf.title}</div>
                    <div className="text-[11px] text-fg-muted">
                      {rf.hostel_name} &bull; {rf.billing_cycle} &bull; {rf.apply_mode}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-primary">{currency} {Number(rf.amount || 0).toFixed(2)}</span>
                    <button
                      type="button"
                      onClick={() => handleGenerateBills(rf.id)}
                      className="magic-btn-secondary py-1 px-2 text-[10px] cursor-pointer"
                    >
                      {t('Bill Now')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Invoices Table */}
          <div className="magic-card overflow-x-auto">
            <div className="p-3 border-b border-border flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-fg uppercase tracking-wider">{t('Hostel Invoices & Collections')}</h3>
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('Search invoice or student...')}
                className="input-style py-1 px-2.5 text-xs max-w-[220px]"
              />
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
                <tr>
                  <th className="py-2.5 px-3">{t('Invoice')}</th>
                  <th className="py-2.5 px-3">{t('Student')}</th>
                  <th className="py-2.5 px-3">{t('Category')}</th>
                  <th className="py-2.5 px-3">{t('Due / Amount')}</th>
                  <th className="py-2.5 px-3">{t('Status')}</th>
                  <th className="py-2.5 px-3 text-right">{t('Collect')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 font-mono text-fg">{p.invoice_no}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-fg">{p.student_name}</div>
                      <div className="text-[11px] text-fg-muted">{p.hostel_name} {p.seat_number ? `(${p.seat_number})` : ''}</div>
                    </td>
                    <td className="py-2.5 px-3 text-fg-muted">
                      {p.fee_category === 'admission_fee' ? t('Admission Fee') : p.billing_cycle || t('Recurring')}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {currency} {Number(p.net_due ?? p.amount ?? 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`text-[10px] font-semibold uppercase ${p.payment_status === 'paid' ? 'magic-pill-primary' : 'magic-pill-secondary'}`}>
                        {p.payment_status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {p.payment_status !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => handleCollectCounter(p)}
                          className="magic-btn-primary py-1 px-2.5 text-[11px] cursor-pointer"
                        >
                          {t('Mark Paid (Counter)')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

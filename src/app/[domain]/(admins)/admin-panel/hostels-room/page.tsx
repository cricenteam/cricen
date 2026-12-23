'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { FiRefreshCw, FiPlus, FiX, FiEdit2, FiTrash2, FiGrid } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function HostelsRoomAndSeatsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [hostels, setHostels] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [seats, setSeats] = useState<any[]>([]);
  const [currency, setCurrency] = useState('BDT');
  const [permissions, setPermissions] = useState({ canView: true, canCreate: true, canEdit: true, canDelete: true });

  const [hostelFilter, setHostelFilter] = useState(() => searchParams.get('hostel_id') || '');
  const [roomFilter, setRoomFilter] = useState('');
  const [seatStatusFilter, setSeatStatusFilter] = useState('all');

  const [roomFormOpen, setRoomFormOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<any>(null);
  const [roomForm, setRoomForm] = useState<any>({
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

  const [seatFormOpen, setSeatFormOpen] = useState(false);
  const [editingSeat, setEditingSeat] = useState<any>(null);
  const [seatForm, setSeatForm] = useState<any>({
    room_id: '',
    seat_number: '',
    status: 'vacant',
    is_active: true,
  });
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const rQs = new URLSearchParams();
      if (hostelFilter) rQs.set('hostel_id', hostelFilter);
      const sQs = new URLSearchParams();
      if (hostelFilter) sQs.set('hostel_id', hostelFilter);
      if (roomFilter) sQs.set('room_id', roomFilter);
      if (seatStatusFilter !== 'all') sQs.set('status', seatStatusFilter);

      const [hRes, rRes, sRes] = await Promise.all([
        fetch(getApiEndpoint('admin-panel/hostels'), { credentials: 'include' }),
        fetch(getApiEndpoint(`admin-panel/hostels/rooms?${rQs.toString()}`), { credentials: 'include' }),
        fetch(getApiEndpoint(`admin-panel/hostels/seats?${sQs.toString()}`), { credentials: 'include' }),
      ]);
      const [hJson, rJson, sJson] = await Promise.all([hRes.json(), rRes.json(), sRes.json()]);
      if (hJson.success) setHostels(hJson.payload?.hostels || hJson.hostels || []);
      if (rJson.success) {
        setRooms(rJson.payload?.rooms || rJson.rooms || []);
        setCurrency(rJson.currency || 'BDT');
        if (rJson.permissions || rJson.payload?.permissions) setPermissions(rJson.permissions || rJson.payload.permissions);
      }
      if (sJson.success) setSeats(sJson.payload?.seats || sJson.seats || []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load rooms and seats.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, hostelFilter, roomFilter, seatStatusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/rooms'), {
        method: editingRoom ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(editingRoom ? { id: editingRoom.id, ...roomForm } : roomForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to save room.');
      toast.success(json.message || 'Room saved.');
      setRoomFormOpen(false);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRoom = async (rm: any) => {
    if (!confirm(`Delete room ${rm.room_number} (${rm.hostel_name})?`)) return;
    try {
      const res = await fetch(getApiEndpoint(`admin-panel/hostels/rooms?id=${rm.id}`), { method: 'DELETE', credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to delete room.');
      toast.success('Room removed.');
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleSaveSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/seats'), {
        method: editingSeat ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(editingSeat ? { id: editingSeat.id, ...seatForm } : seatForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to save seat.');
      toast.success(json.message || 'Seat saved.');
      setSeatFormOpen(false);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSeat = async (s: any) => {
    if (!confirm(`Delete seat ${s.seat_number}?`)) return;
    try {
      const res = await fetch(getApiEndpoint(`admin-panel/hostels/seats?id=${s.id}`), { method: 'DELETE', credentials: 'include' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to delete seat.');
      toast.success('Seat deleted.');
      await loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiGrid className="text-primary" /> {t('Hostel Rooms & Seat Inventory')}
          </h1>
          <p className="text-xs text-fg-muted">
            {t('Configure rooms, auto-generate vacant seats, and inspect vacant, pending, and allocated statuses.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={loadAll} className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
            <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
          </button>
          {permissions.canCreate && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingRoom(null);
                  setRoomForm({
                    hostel_id: hostelFilter || (hostels[0] ? String(hostels[0].id) : ''),
                    room_number: '',
                    floor_number: 1,
                    room_type: 'standard',
                    capacity: 4,
                    rent_monthly: hostels[0]?.monthly_fee || '',
                    description: '',
                    is_active: true,
                    auto_generate_seats: true,
                  });
                  setRoomFormOpen(true);
                }}
                className="magic-btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FiPlus className="w-3.5 h-3.5" /> {t('Add Room')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingSeat(null);
                  setSeatForm({
                    room_id: roomFilter || (rooms[0] ? String(rooms[0].id) : ''),
                    seat_number: '',
                    status: 'vacant',
                    is_active: true,
                  });
                  setSeatFormOpen(true);
                }}
                className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FiPlus className="w-3.5 h-3.5" /> {t('Add Seat')}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="magic-card p-3 flex flex-wrap items-center gap-2.5">
        <select value={hostelFilter} onChange={(e) => { setHostelFilter(e.target.value); setRoomFilter(''); }} className="input-style py-1.5 text-xs w-auto min-w-[180px]">
          <option value="">{t('All Hostels')}</option>
          {hostels.map((h) => (
            <option key={h.id} value={h.id}>{h.name}</option>
          ))}
        </select>
        <select value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)} className="input-style py-1.5 text-xs w-auto min-w-[180px]">
          <option value="">{t('All Rooms')}</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>{r.hostel_name} — {r.room_number}</option>
          ))}
        </select>
        <select value={seatStatusFilter} onChange={(e) => setSeatStatusFilter(e.target.value)} className="input-style py-1.5 text-xs w-auto">
          <option value="all">{t('All Seat Statuses')}</option>
          <option value="vacant">{t('Vacant')}</option>
          <option value="pending">{t('Pending')}</option>
          <option value="allocated">{t('Allocated')}</option>
          <option value="maintenance">{t('Maintenance')}</option>
          <option value="reserved">{t('Reserved')}</option>
        </select>
      </div>

      {/* Inline Room Form */}
      {roomFormOpen && (
        <form onSubmit={handleSaveRoom} className="magic-card border-primary-border p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-fg">
              {editingRoom ? `${t('Edit Room')} ${editingRoom.room_number}` : t('Add Hostel Room')}
            </h2>
            <button type="button" onClick={() => setRoomFormOpen(false)} className="text-fg-muted hover:text-fg cursor-pointer"><FiX /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <select required value={roomForm.hostel_id} onChange={(e) => setRoomForm((p: any) => ({ ...p, hostel_id: e.target.value }))} className="input-style py-1.5 text-xs">
              <option value="">{t('Select Hostel')}</option>
              {hostels.map((h) => (<option key={h.id} value={h.id}>{h.name}</option>))}
            </select>
            <input required value={roomForm.room_number} onChange={(e) => setRoomForm((p: any) => ({ ...p, room_number: e.target.value }))} placeholder={t('Room Number')} className="input-style py-1.5 text-xs" />
            <input type="number" min={0} value={roomForm.floor_number} onChange={(e) => setRoomForm((p: any) => ({ ...p, floor_number: Number(e.target.value) }))} placeholder={t('Floor')} className="input-style py-1.5 text-xs" />
            <select value={roomForm.room_type} onChange={(e) => setRoomForm((p: any) => ({ ...p, room_type: e.target.value }))} className="input-style py-1.5 text-xs">
              {['standard', 'single', 'double', 'triple', 'quad', 'dormitory'].map((rt) => (<option key={rt} value={rt}>{rt}</option>))}
            </select>
            <input type="number" min={1} max={100} value={roomForm.capacity} onChange={(e) => setRoomForm((p: any) => ({ ...p, capacity: Number(e.target.value) }))} placeholder={t('Capacity')} className="input-style py-1.5 text-xs" />
            <input type="number" min={0} step="0.01" value={roomForm.rent_monthly} onChange={(e) => setRoomForm((p: any) => ({ ...p, rent_monthly: e.target.value }))} placeholder={t('Monthly Rent')} className="input-style py-1.5 text-xs" />
          </div>
          {!editingRoom && (
            <label className="flex items-center gap-2 text-xs text-fg">
              <input type="checkbox" checked={roomForm.auto_generate_seats} onChange={(e) => setRoomForm((p: any) => ({ ...p, auto_generate_seats: e.target.checked }))} />
              {t('Auto-generate vacant seats up to room capacity')}
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRoomFormOpen(false)} className="magic-btn-secondary text-xs py-1.5 px-3 cursor-pointer">{t('Cancel')}</button>
            <button type="submit" disabled={saving} className="magic-btn-primary text-xs py-1.5 px-4 cursor-pointer">{saving ? t('Saving...') : t('Save Room')}</button>
          </div>
        </form>
      )}

      {/* Inline Seat Form */}
      {seatFormOpen && (
        <form onSubmit={handleSaveSeat} className="magic-card border-primary-border p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-fg">
              {editingSeat ? `${t('Edit Seat')} ${editingSeat.seat_number}` : t('Add Hostel Seat')}
            </h2>
            <button type="button" onClick={() => setSeatFormOpen(false)} className="text-fg-muted hover:text-fg cursor-pointer"><FiX /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <select required disabled={Boolean(editingSeat)} value={seatForm.room_id} onChange={(e) => setSeatForm((p: any) => ({ ...p, room_id: e.target.value }))} className="input-style py-1.5 text-xs">
              <option value="">{t('Select Room')}</option>
              {rooms.map((r) => (<option key={r.id} value={r.id}>{r.hostel_name} — {r.room_number}</option>))}
            </select>
            <input required value={seatForm.seat_number} onChange={(e) => setSeatForm((p: any) => ({ ...p, seat_number: e.target.value }))} placeholder={t('Seat Number')} className="input-style py-1.5 text-xs" />
            <select value={seatForm.status} onChange={(e) => setSeatForm((p: any) => ({ ...p, status: e.target.value }))} className="input-style py-1.5 text-xs">
              <option value="vacant">{t('Vacant')}</option>
              <option value="maintenance">{t('Maintenance')}</option>
              <option value="reserved">{t('Reserved')}</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSeatFormOpen(false)} className="magic-btn-secondary text-xs py-1.5 px-3 cursor-pointer">{t('Cancel')}</button>
            <button type="submit" disabled={saving} className="magic-btn-primary text-xs py-1.5 px-4 cursor-pointer">{saving ? t('Saving...') : t('Save Seat')}</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-12 flex justify-center"><TenantLoader /></div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
          {/* Rooms Table */}
          <div className="magic-card overflow-x-auto">
            <div className="p-3 border-b border-border text-xs font-semibold uppercase tracking-wider text-fg-muted">
              {t('Rooms')} ({rooms.length})
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
                <tr>
                  <th className="py-2 px-3">{t('Room / Hostel')}</th>
                  <th className="py-2 px-3">{t('Vacant / Pending / Alloc')}</th>
                  <th className="py-2 px-3">{t('Rent')}</th>
                  <th className="py-2 px-3 text-right">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rooms.map((rm) => (
                  <tr key={rm.id} className="hover:bg-surface-hover">
                    <td className="py-2 px-3">
                      <div className="font-semibold text-fg">Rm {rm.room_number} ({rm.room_type})</div>
                      <div className="text-[11px] text-fg-muted">{rm.hostel_name} &bull; Floor {rm.floor_number}</div>
                    </td>
                    <td className="py-2 px-3 font-mono">
                      <span className="text-primary">{rm.vacant_seats ?? 0}</span> /{' '}
                      <span className="text-secondary">{rm.pending_seats ?? 0}</span> /{' '}
                      <span>{rm.allocated_seats ?? 0}</span>
                    </td>
                    <td className="py-2 px-3 font-mono">{currency} {Number(rm.rent_monthly || 0).toFixed(0)}</td>
                    <td className="py-2 px-3 text-right space-x-2">
                      {permissions.canEdit && (
                        <button
                          type="button"
                          onClick={() => {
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
                            setRoomFormOpen(true);
                          }}
                          className="text-primary cursor-pointer"
                        >
                          <FiEdit2 className="inline w-3.5 h-3.5" />
                        </button>
                      )}
                      {permissions.canDelete && (
                        <button type="button" onClick={() => handleDeleteRoom(rm)} className="text-secondary cursor-pointer">
                          <FiTrash2 className="inline w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Seats Table */}
          <div className="magic-card overflow-x-auto">
            <div className="p-3 border-b border-border text-xs font-semibold uppercase tracking-wider text-fg-muted">
              {t('Seats')} ({seats.length})
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
                <tr>
                  <th className="py-2 px-3">{t('Seat')}</th>
                  <th className="py-2 px-3">{t('Status')}</th>
                  <th className="py-2 px-3">{t('Occupant')}</th>
                  <th className="py-2 px-3 text-right">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {seats.map((s) => (
                  <tr key={s.id} className="hover:bg-surface-hover">
                    <td className="py-2 px-3">
                      <div className="font-mono font-semibold text-primary">{s.seat_number}</div>
                      <div className="text-[11px] text-fg-muted">{s.hostel_name} &bull; Rm {s.room_number}</div>
                    </td>
                    <td className="py-2 px-3">
                      <span className={`text-[10px] font-semibold uppercase ${s.status === 'vacant' ? 'magic-pill-primary' : s.status === 'pending' ? 'magic-pill-secondary' : 'magic-pill'}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-fg-muted">{s.student_name || '—'}</td>
                    <td className="py-2 px-3 text-right space-x-2">
                      {permissions.canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSeat(s);
                            setSeatForm({
                              room_id: String(s.room_id),
                              seat_number: s.seat_number || '',
                              status: ['pending', 'allocated'].includes(s.status) ? 'vacant' : s.status,
                              is_active: s.is_active !== false,
                            });
                            setSeatFormOpen(true);
                          }}
                          className="text-primary cursor-pointer"
                        >
                          <FiEdit2 className="inline w-3.5 h-3.5" />
                        </button>
                      )}
                      {permissions.canDelete && !['pending', 'allocated'].includes(s.status) && (
                        <button type="button" onClick={() => handleDeleteSeat(s)} className="text-secondary cursor-pointer">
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
    </div>
  );
}

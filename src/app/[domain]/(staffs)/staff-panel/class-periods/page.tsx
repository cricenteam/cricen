'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
export default function ClassPeriodsPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [days, setDays] = useState<any>([]);
    const [periods, setPeriods] = useState<any>([]);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState<boolean>(false);
    const [loading, setLoading] = useState<any>(true);
    const [selectedDayId, setSelectedDayId] = useState<any>('all');
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [isModalOpen, setIsModalOpen] = useState<any>(false);
    const [editingPeriod, setEditingPeriod] = useState<any>(null);
    const [formData, setFormData] = useState<any>({
        day_id: '',
        name: '',
        start_time: '08:00',
        end_time: '08:45',
        is_break: false
    });
    const [submitting, setSubmitting] = useState<any>(false);
    const [errorMsg, setErrorMsg] = useState<any>('');
    const [successMsg, setSuccessMsg] = useState<any>('');
    const [deleteId, setDeleteId] = useState<any>(null);
    const [deleting, setDeleting] = useState<any>(false);
    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const [dayRes, perRes] = await Promise.all([fetch(`/api/${domain}/staff/panel/days`), fetch(`/api/${domain}/staff/panel/periods${selectedDayId !== 'all' ? `?day_id=${selectedDayId}` : ''}`)]);
            const dayData = await dayRes.json();
            const perData = await perRes.json();
            if (dayData.success) {
                setDays(dayData.days || []);
            }
            if (perData.success) {
                setPeriods(perData.periods || []);
                if (perData.permissions) setPermissions(perData.permissions);
            }
            else if (!perData.success) {
                setErrorMsg(perData.error || 'Failed to load class periods.');
            }
        }
        catch (err: any) {
            setErrorMsg('Network error fetching periods.');
        }
        finally {
            setHasFetched(true);
            setLoading(false);
        }
    }, [domain, selectedDayId]);
    useEffect(() => {
        fetchData();
    }, [fetchData]);
    const filteredPeriods = useMemo(() => {
        return periods.filter((p: any) => {
            const q = searchTerm.toLowerCase();
            const matchesSearch = p.name.toLowerCase().includes(q) || p.day_name && p.day_name.toLowerCase().includes(q) || p.start_time.toLowerCase().includes(q) || p.end_time.toLowerCase().includes(q);
            const matchesDay = selectedDayId === 'all' || String(p.day_id) === String(selectedDayId);
            return matchesSearch && matchesDay;
        });
    }, [periods, searchTerm, selectedDayId]);
    const openCreateModal = () => {
        setEditingPeriod(null);
        setFormData({
            day_id: selectedDayId !== 'all' ? selectedDayId : days[0]?.id ? String(days[0].id) : '',
            name: '',
            start_time: '08:00',
            end_time: '08:45',
            is_break: false
        });
        setErrorMsg('');
        setIsModalOpen(true);
    };
    const openEditModal = (p: any) => {
        setEditingPeriod(p);
        setFormData({
            day_id: String(p.day_id),
            name: p.name,
            start_time: p.start_time,
            end_time: p.end_time,
            is_break: Boolean(p.is_break)
        });
        setErrorMsg('');
        setIsModalOpen(true);
    };
    const handleFormSubmit = async (e: any) => {
        e.preventDefault();
        if (!formData.day_id || !formData.name.trim() || !formData.start_time || !formData.end_time) {
            setErrorMsg('Day, period name, start time, and end time are required.');
            return;
        }
        try {
            setSubmitting(true);
            setErrorMsg('');
            const url = `/api/${domain}/staff/panel/periods`;
            const method = editingPeriod ? 'PUT' : 'POST';
            const body = editingPeriod ? {
                ...formData,
                id: editingPeriod.id
            } : formData;
            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(body)
            });
            const data = await res.json();
            if (data.success) {
                setSuccessMsg(data.message || 'Period saved successfully.');
                setTimeout(() => setSuccessMsg(''), 4000);
                setIsModalOpen(false);
                fetchData();
            }
            else {
                setErrorMsg(data.error || 'Failed to save period.');
            }
        }
        catch (err: any) {
            setErrorMsg('Network error saving period.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleDelete = async (id: any) => {
        try {
            setDeleting(true);
            const res = await fetch(`/api/${domain}/staff/panel/periods?id=${id}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (data.success) {
                setSuccessMsg('Period deleted successfully.');
                setTimeout(() => setSuccessMsg(''), 4000);
                setDeleteId(null);
                fetchData();
            }
            else {
                setErrorMsg(data.error || 'Failed to delete period.');
            }
        }
        catch (err: any) {
            setErrorMsg('Network error deleting period.');
        }
        finally {
            setDeleting(false);
        }
    };
    if (loading && !hasFetched) {
        return <div className="w-full min-h-[50vh] flex items-center justify-center">
          <div className="loader loader-sm" />
        </div>;
    }

    return <div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">{t("Class Periods & Bell Schedule")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Configure daily lecture periods, time slots, and recess intervals.")}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={fetchData} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer text-xs font-medium">
            {t("Refresh")}</button>
          {permissions.canCreate && <button type="button" onClick={openCreateModal} disabled={days.length === 0} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition cursor-pointer disabled:opacity-40">
            <span>{"+ "}{t("Add Period")}</span>
          </button>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Periods")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-slate-900 dark:text-white font-mono">{periods.length}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Configured Slots")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Lecture Slots")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-primary dark:text-primary-light font-mono">
              {periods.filter((p: any) => !p.is_break).length}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Active Lessons")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Recess & Breaks")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-secondary dark:text-secondary-light font-mono">
              {periods.filter((p: any) => p.is_break).length}
            </span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("Tiffin & Break")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Assigned Classes")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-slate-800 dark:text-slate-200 font-mono">
              {periods.reduce((sum: any, p: any) => sum + (p.routine_count || 0), 0)}
            </span>
            <span className="text-[10px] font-medium text-slate-400">{t("Timetable Slots")}</span>
          </div>
        </div>
      </div>

      {successMsg && <div className="p-3 rounded text-xs bg-secondary/10 border border-secondary/30 text-secondary-dark dark:text-secondary-light flex items-center justify-between">
          <span>{successMsg}</span>
          <span className="text-[10px] font-mono">{t("OK")}</span>
        </div>}
      {errorMsg && <div className="p-3 rounded text-xs bg-primary/5 border border-primary/25 text-primary-dark dark:text-primary-light flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="text-[10px] font-mono cursor-pointer hover:underline">{t("DISMISS")}</button>
        </div>}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-100 dark:border-slate-800">
          <button type="button" onClick={() => setSelectedDayId('all')} className={`px-3 py-1 rounded text-xs font-semibold shrink-0 transition-colors cursor-pointer ${selectedDayId === 'all' ? 'bg-primary text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}`}>
            {t("All Days")}</button>
          {days.map((d: any) => {
            const isActive = String(d.id) === String(selectedDayId);
            return <button type="button" key={d.id} onClick={() => setSelectedDayId(String(d.id))} className={`px-3 py-1 rounded text-xs font-semibold shrink-0 transition-colors cursor-pointer ${isActive ? 'bg-primary text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}`}>
                {d.name} {d.status === 'off' ? '(Off)' : ''}
              </button>;
        })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative w-full">
              <input type="text" aria-label={t("Search periods")} placeholder={t("Search period or weekday...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-primary"/>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? <div className="py-12 flex justify-center items-center">
              <div className="loader loader-sm"/>
            </div> : filteredPeriods.length === 0 ? <div className="py-12 text-center space-y-2">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">{t("No periods scheduled.")}</p>
              {permissions.canCreate && <button type="button" onClick={openCreateModal} className="text-xs text-primary dark:text-primary-light hover:underline cursor-pointer">
                {t("Create your first class period")}</button>}
            </div> : <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[10px] tracking-wider">
                  <th className="py-2.5 px-3">{t("Period Name")}</th>
                  <th className="py-2.5 px-3">{t("Weekday")}</th>
                  <th className="py-2.5 px-3">{t("Time Schedule")}</th>
                  <th className="py-2.5 px-3">{t("Slot Type")}</th>
                  <th className="py-2.5 px-3">{t("Assigned Routines")}</th>
                  <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
                {filteredPeriods.map((p: any) => <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{p.name}</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="inline-block px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                        {p.day_name}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {p.start_time} — {p.end_time}
                    </td>
                    <td className="py-3 px-3">
                      {p.is_break ? <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30">
                           {t("Recess / Break")}</span> : <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/30">
                          {t("Class Lecture")}</span>}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-400 text-[11px]">
                      {p.routine_count} {t("allocations")}</td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {permissions.canEdit && <button type="button" onClick={() => openEditModal(p)} className="px-2 py-0.5 rounded text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-primary-light hover:bg-primary/10 transition cursor-pointer" title={t("Edit")}>
                          {t("Edit")}</button>}
                        {permissions.canDelete && <button type="button" onClick={() => setDeleteId(p.id)} className="px-2 py-0.5 rounded text-primary dark:text-primary-light hover:bg-primary/10 transition cursor-pointer" title={t("Delete")}>
                          {t("Delete")}</button>}
                      </div>
                    </td>
                  </tr>)}
              </tbody>
            </table>}
        </div>
      </div>

      {isModalOpen && <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {editingPeriod ? 'Edit Class Period' : 'Add New Class Period'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white text-xs cursor-pointer">
                {t("Close")}</button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Weekday")}{" *"}</label>
                <select value={formData.day_id} onChange={(e: any) => setFormData({
                ...formData,
                day_id: e.target.value
            })} required className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
                  <option value="">{t("Select Day...")}</option>
                  {days.map((d: any) => <option key={d.id} value={d.id}>
                      {d.name} {d.status === 'off' ? '(Holiday/Off)' : ''}
                    </option>)}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Period Name")}{" *"}</label>
                <input type="text" value={formData.name} onChange={(e: any) => setFormData({
                ...formData,
                name: e.target.value
            })} required className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Start Time")}{" *"}</label>
                  <input type="time" value={formData.start_time} onChange={(e: any) => setFormData({
                ...formData,
                start_time: e.target.value
            })} required className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary font-mono"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("End Time")}{" *"}</label>
                  <input type="time" value={formData.end_time} onChange={(e: any) => setFormData({
                ...formData,
                end_time: e.target.value
            })} required className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary font-mono"/>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input type="checkbox" id="is_break" checked={formData.is_break} onChange={(e: any) => setFormData({
                ...formData,
                is_break: e.target.checked
            })} className="rounded accent-primary focus:ring-0 cursor-pointer"/>
                <label htmlFor="is_break" className="text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  Mark as recess / break period (no subject allocated)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3.5 py-1.5 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition cursor-pointer disabled:opacity-50 min-w-[100px] flex items-center justify-center">
                  {submitting ? <div className="loader loader-sm loader-white"/> : editingPeriod ? 'Update Period' : 'Add Period'}
                </button>
              </div>
            </form>
          </div>
        </div>}

      {deleteId && <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded max-w-sm w-full p-4 shadow-xl space-y-3">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t("Delete Period?")}</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {t("Are you sure you want to remove this time period? Any routine timetable slots mapped to this period will also be removed.")}</p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDeleteId(null)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer">
                {t("Cancel")}</button>
              <button type="button" onClick={() => handleDelete(deleteId)} disabled={deleting} className="px-3 py-1.5 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer disabled:opacity-50">
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>}
    </div>;
}

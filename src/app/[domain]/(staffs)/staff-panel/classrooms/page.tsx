'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
    ssr: false,
    loading: () => <div className="h-44 w-full bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 animate-pulse flex items-center justify-center text-xs text-slate-400">
      Loading rich text editor...
    </div>
});
export default function StaffClassroomsPage() {
    const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
    const [classrooms, setClassrooms] = useState<any>([]);
    const [metaClasses, setMetaClasses] = useState<any>([]);
    const [metaSessions, setMetaSessions] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [locked, setLocked] = useState<boolean>(false);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [metaLoaded, setMetaLoaded] = useState<boolean>(false);
    const [hasFetched, setHasFetched] = useState<boolean>(false);
    const [loading, setLoading] = useState<any>(true);
    const [search, setSearch] = useState<any>('');
    const [filterClass, setFilterClass] = useState<any>('');
    const [filterSession, setFilterSession] = useState<any>('');
    const [isModalOpen, setIsModalOpen] = useState<any>(false);
    const [modalMode, setModalMode] = useState<any>('create');
    const [editingId, setEditingId] = useState<any>(null);
    const [formData, setFormData] = useState<any>({
        class_id: '',
        session_id: '',
        name: '',
        room_number: '',
        description: '',
        is_active: true
    });
    const [saving, setSaving] = useState<any>(false);
    const [errorMessage, setErrorMessage] = useState<any>('');
    const [successMessage, setSuccessMessage] = useState<any>('');
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const [deleting, setDeleting] = useState<any>(false);
    const fetchMeta = useCallback(async () => {
        try {
            const res = await fetch(getApiEndpoint('staff/classrooms/meta'));
            const data = await res.json();
            if (data.success) {
                setMetaClasses(data.classes || []);
                setMetaSessions(data.sessions || []);
                if (data.academicConfig) setAcademicConfig(data.academicConfig);
                if (data.locked !== undefined) setLocked(Boolean(data.locked));
                if (data.permissions) setPermissions(data.permissions);
            }
        }
        catch (err: any) {
            console.error('Error fetching classroom meta:', err);
        }
        finally {
            setMetaLoaded(true);
        }
    }, [getApiEndpoint]);
    const fetchClassrooms = useCallback(async () => {
        setLoading(true);
        try {
            let url = getApiEndpoint('staff/classrooms');
            const params = new URLSearchParams();
            if (filterClass)
                params.set('class_id', filterClass);
            if (filterSession)
                params.set('session_id', filterSession);
            const queryStr = params.toString();
            if (queryStr)
                url += `?${queryStr}`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setClassrooms(data.classrooms || []);
                if (data.academicConfig) setAcademicConfig(data.academicConfig);
                if (data.locked !== undefined) setLocked(Boolean(data.locked));
                if (data.permissions) setPermissions(data.permissions);
            }
            else {
                setErrorMessage(data.error || 'Failed to load classrooms.');
            }
        }
        catch (err: any) {
            console.error('Error fetching classrooms:', err);
            setErrorMessage(err?.message || 'Error loading classrooms.');
        }
        finally {
            setHasFetched(true);
            setLoading(false);
        }
    }, [getApiEndpoint, filterClass, filterSession]);
    useEffect(() => {
        fetchMeta();
    }, [fetchMeta]);
    useEffect(() => {
        fetchClassrooms();
    }, [fetchClassrooms]);
    const openCreateModal = () => {
        setModalMode('create');
        setEditingId(null);
        setFormData({
            class_id: metaClasses[0]?.id || '',
            session_id: metaSessions.find((s: any) => s.is_current)?.id || metaSessions[0]?.id || '',
            name: '',
            room_number: '',
            description: '',
            is_active: true
        });
        setErrorMessage('');
        setIsModalOpen(true);
    };
    const openEditModal = (cr: any) => {
        setModalMode('edit');
        setEditingId(cr.id);
        setFormData({
            class_id: cr.class_id,
            session_id: cr.session_id,
            name: cr.name || '',
            room_number: cr.room_number || '',
            description: cr.description || '',
            is_active: Boolean(cr.is_active)
        });
        setErrorMessage('');
        setIsModalOpen(true);
    };
    const handleSave = async (e: any) => {
        e.preventDefault();
        setErrorMessage('');
        setSaving(true);
        try {
            if (!formData.name?.trim()) {
                setErrorMessage('Classroom name is required.');
                setSaving(false);
                return;
            }
            if (modalMode === 'create' && (!formData.class_id || !formData.session_id)) {
                setErrorMessage('Class and Session are required.');
                setSaving(false);
                return;
            }
            const method = modalMode === 'create' ? 'POST' : 'PUT';
            const payload = modalMode === 'create' ? formData : {
                id: editingId,
                ...formData
            };
            const res = await fetch(getApiEndpoint('staff/classrooms'), {
                method,
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!data.success) {
                setErrorMessage(data.error || 'Failed to save classroom.');
            }
            else {
                setSuccessMessage(modalMode === 'create' ? 'Classroom created successfully!' : 'Classroom updated successfully!');
                setIsModalOpen(false);
                fetchClassrooms();
                setTimeout(() => setSuccessMessage(''), 4000);
            }
        }
        catch (err: any) {
            setErrorMessage(err.message || 'Something went wrong.');
        }
        finally {
            setSaving(false);
        }
    };
    const handleDelete = async () => {
        if (!deleteTarget)
            return;
        setDeleting(true);
        try {
            const res = await fetch(`${getApiEndpoint('staff/classrooms')}?id=${deleteTarget.id}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (data.success) {
                setSuccessMessage('Classroom deleted successfully.');
                setDeleteTarget(null);
                fetchClassrooms();
                setTimeout(() => setSuccessMessage(''), 4000);
            }
            else {
                setErrorMessage(data.error || 'Failed to delete classroom.');
            }
        }
        catch (err: any) {
            setErrorMessage(err?.message || 'Error deleting classroom.');
        }
        finally {
            setDeleting(false);
        }
    };
    const filteredClassrooms = classrooms.filter((cr: any) => {
        if (!search.trim())
            return true;
        const q = search.toLowerCase();
        return cr.name?.toLowerCase().includes(q) || cr.class_name?.toLowerCase().includes(q) || cr.session_name?.toLowerCase().includes(q) || cr.room_number?.toLowerCase().includes(q);
    });
    const classLabel = academicConfig?.labels?.class || 'Class';
    const sessionLabel = academicConfig?.labels?.session || 'Session';
    const isLocked = locked || Boolean(academicConfig && (!academicConfig.use_class || !academicConfig.use_session));

    if ((!metaLoaded || loading) && !hasFetched) {
        return <div className="w-full min-h-[50vh] flex items-center justify-center">
          <div className="loader loader-sm" />
        </div>;
    }

    if (isLocked) {
        return <div className="w-full max-w-xl mx-auto my-8 p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-center space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Academic Classrooms Unavailable</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Academic Classrooms require both {classLabel} and {sessionLabel} dimensions to be enabled in Education System settings.
          </p>
          <Link href={tenantUrl('/staff-panel/system')} className="inline-flex items-center px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium transition">
            Configure Education System
          </Link>
        </div>;
    }

    return <div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            Classrooms &amp; Learning Management
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure unified academic classrooms for each {classLabel.toLowerCase()} and {sessionLabel.toLowerCase()}.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {permissions.canCreate && <button type="button" onClick={openCreateModal} className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-medium text-xs transition cursor-pointer">
            + New Classroom
          </button>}
        </div>
      </div>

      {errorMessage && !isModalOpen && <div className="bg-primary/5 border border-primary/25 text-primary-dark dark:text-primary-light px-3.5 py-2.5 rounded text-xs flex items-center justify-between gap-2">
          <span>{errorMessage}</span>
          <button type="button" onClick={() => setErrorMessage('')} className="text-[10px] font-mono cursor-pointer hover:underline">DISMISS</button>
        </div>}

      {successMessage && <div className="bg-secondary/10 border border-secondary/30 text-secondary-dark dark:text-secondary-light px-3.5 py-2.5 rounded text-xs flex items-center gap-2">
          <span>{successMessage}</span>
        </div>}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-3 min-w-[220px]">
          <div className="relative flex-1 max-w-md">
            <input type="text" placeholder="Search classrooms..." aria-label="Search classrooms" value={search} onChange={(e: any) => setSearch(e.target.value)} className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:border-primary"/>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 text-slate-500 text-xs font-medium">
             Filters:
          </div>

          <select value={filterClass} onChange={(e: any) => setFilterClass(e.target.value)} aria-label={`Filter by ${classLabel}`} className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary cursor-pointer">
            <option value="">All {classLabel}es</option>
            {metaClasses.map((c: any) => <option key={c.id} value={c.id}>
                {c.class_name}
              </option>)}
          </select>

          <select value={filterSession} onChange={(e: any) => setFilterSession(e.target.value)} aria-label={`Filter by ${sessionLabel}`} className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary cursor-pointer">
            <option value="">All {sessionLabel}s</option>
            {metaSessions.map((s: any) => <option key={s.id} value={s.id}>
                {s.session_name} {s.is_current ? '(Current)' : ''}
              </option>)}
          </select>
        </div>
      </div>

      {loading ? <div className="py-16 flex justify-center items-center">
          <div className="loader loader-sm"/>
        </div> : filteredClassrooms.length === 0 ? <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-10 text-center flex flex-col items-center justify-center space-y-2.5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">No Classrooms Found</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
            {search || filterClass || filterSession ? 'Try adjusting your search criteria or filter selection.' : `Get started by creating your first academic classroom for a ${classLabel.toLowerCase()} and ${sessionLabel.toLowerCase()}.`}
          </p>
          {!search && !filterClass && !filterSession && permissions.canCreate && <button type="button" onClick={openCreateModal} className="mt-1 px-3.5 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer">
               Create Classroom
            </button>}
        </div> : <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredClassrooms.map((cr: any) => <div key={cr.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 transition flex flex-col justify-between group">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    <span className="px-2 py-0.5 rounded bg-primary/10 text-primary-dark dark:text-primary-light text-[10px] font-semibold border border-primary/25">
                      {cr.class_name || classLabel}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-medium border border-slate-200 dark:border-slate-700">
                      {cr.session_name || sessionLabel}
                    </span>
                    {cr.room_number && <span className="px-2 py-0.5 rounded bg-secondary/10 text-secondary-dark dark:text-secondary-light text-[10px] font-medium border border-secondary/25">
                        Room {cr.room_number}
                      </span>}
                  </div>
                  <span className={`inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded ${cr.is_active ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700'}`}>
                    {cr.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-1 group-hover:text-primary dark:group-hover:text-primary-light transition-colors">
                  {cr.name}
                </h3>

                {cr.description && <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 prose prose-slate dark:prose-invert max-w-none" dangerouslySetInnerHTML={{
                        __html: cr.description
                    }}/>}

                <div className="grid grid-cols-4 gap-2 mt-3.5 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 text-center">
                  <div className="bg-slate-50 dark:bg-slate-800/50 p-2 rounded">
                    <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase">Syllabus</p>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 font-mono">
                       {cr.syllabus_count || 0}
                    </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/50 p-2 rounded">
                    <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase">Tasks</p>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 font-mono">
                       {cr.assignment_count || 0}
                    </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/50 p-2 rounded">
                    <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase">Lectures</p>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 font-mono">
                       {cr.lecture_count || 0}
                    </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/50 p-2 rounded">
                    <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase">Notes</p>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5 font-mono">
                       {cr.notes_count || 0}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-400 font-mono">
                  ID: #{cr.id}
                </span>

                <div className="flex items-center gap-1.5 text-xs">
                  {permissions.canEdit && <button type="button" onClick={() => openEditModal(cr)} className="px-2 py-1 rounded text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-primary-light hover:bg-primary/10 transition cursor-pointer" title="Edit Classroom">
                    Edit
                  </button>}
                  {permissions.canDelete && <button type="button" onClick={() => setDeleteTarget(cr)} className="px-2 py-1 rounded text-primary dark:text-primary-light hover:bg-primary/10 transition cursor-pointer" title="Delete Classroom">
                    Delete
                  </button>}
                </div>
              </div>
            </div>)}
        </div>}

      {isModalOpen && <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded w-full max-w-2xl shadow-xl overflow-hidden my-8">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {modalMode === 'create' ? 'Create New Classroom' : 'Edit Classroom'}
                </h3>
              </div>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-2 py-0.5 rounded transition cursor-pointer">
                Close
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {errorMessage && <div className="p-3 bg-primary/5 border border-primary/25 rounded text-xs text-primary-dark dark:text-primary-light flex items-center gap-2">
                  <span>{errorMessage}</span>
                </div>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {classLabel} <span className="text-primary">*</span>
                  </label>
                  <select value={formData.class_id} disabled={modalMode === 'edit'} onChange={(e: any) => setFormData({
                ...formData,
                class_id: e.target.value
            })} required className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary disabled:opacity-60 cursor-pointer">
                    <option value="">Select {classLabel}</option>
                    {metaClasses.map((c: any) => <option key={c.id} value={c.id}>
                        {c.class_name} ({c.code || `Class ${c.id}`})
                      </option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {sessionLabel} <span className="text-primary">*</span>
                  </label>
                  <select value={formData.session_id} disabled={modalMode === 'edit'} onChange={(e: any) => setFormData({
                ...formData,
                session_id: e.target.value
            })} required className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary disabled:opacity-60 cursor-pointer">
                    <option value="">Select {sessionLabel}</option>
                    {metaSessions.map((s: any) => <option key={s.id} value={s.id}>
                        {s.session_name} {s.is_current ? '(Active Session)' : ''}
                      </option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Classroom Title <span className="text-primary">*</span>
                  </label>
                  <input type="text" value={formData.name} onChange={(e: any) => setFormData({
                ...formData,
                name: e.target.value
            })} required className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Room / Campus Location
                  </label>
                  <input type="text" value={formData.room_number} onChange={(e: any) => setFormData({
                ...formData,
                room_number: e.target.value
            })} className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"/>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Classroom Overview &amp; Instructions
                </label>
                <TiptapEditor value={formData.description} onChange={(html: any) => setFormData({
                ...formData,
                description: html
            })} minHeight="140px"/>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" checked={formData.is_active} onChange={(e: any) => setFormData({
                ...formData,
                is_active: e.target.checked
            })} className="sr-only peer"/>
                  <div className="w-10 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-secondary"></div>
                </label>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {formData.is_active ? 'Classroom is Active & Visible to Students' : 'Classroom is Hidden / Inactive'}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-3.5 py-1.5 rounded text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-semibold transition disabled:opacity-60 cursor-pointer flex items-center justify-center min-w-[120px]">
                  {saving ? <div className="loader loader-sm loader-white"/> : modalMode === 'create' ? 'Create Classroom' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>}

      {deleteTarget && <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded w-full max-w-md p-5 shadow-xl space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Delete Classroom</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Are you sure you want to delete <strong className="text-slate-800 dark:text-slate-200">{deleteTarget.name}</strong>? This will permanently remove all associated syllabus, assignments, lectures, and notes.
              </p>
            </div>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3.5 py-1.5 rounded text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={handleDelete} disabled={deleting} className="px-3.5 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-semibold transition disabled:opacity-60 cursor-pointer">
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>}
    </div>;
}

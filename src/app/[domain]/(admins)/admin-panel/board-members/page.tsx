'use client';
import React, { useState, useEffect, useContext, useMemo, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import Loader from 'src/component/common/Loader';
import useTranslation from 'next-translate/useTranslation';
const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
    ssr: false,
    loading: () => (<div className="h-32 border border-border rounded-md animate-pulse bg-surface-hover flex items-center justify-center text-xs text-fg-subtle">
      Loading Editor...
    </div>),
});
export default function BoardMembersPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useContext<any>(TenantWebsiteContext);
    const [boardMembers, setBoardMembers] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [refreshing, setRefreshing] = useState<any>(false);
    const [submitting, setSubmitting] = useState<any>(false);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [isFormOpen, setIsFormOpen] = useState<any>(false);
    const [formMode, setFormMode] = useState<any>('create');
    const [editingMember, setEditingMember] = useState<any>(null);
    const [memberToDelete, setMemberToDelete] = useState<any>(null);
    const [deleting, setDeleting] = useState<any>(false);
    const [formName, setFormName] = useState<any>('');
    const [formTitle, setFormTitle] = useState<any>('');
    const [formDesignation, setFormDesignation] = useState<any>('');
    const [formBio, setFormBio] = useState<any>('');
    const [formOrderNo, setFormOrderNo] = useState<any>(0);
    const [formIsActive, setFormIsActive] = useState<any>(true);
    const [formImageUrl, setFormImageUrl] = useState<any>('');
    const [formImageId, setFormImageId] = useState<any>('');
    const [selectedImageFile, setSelectedImageFile] = useState<any>(null);
    const fileInputRef = useRef<any>(null);
    const apiEndpoint = useMemo(() => getApiEndpoint('admin-panel/board-members'), [getApiEndpoint]);
    const fetchBoardMembers = useCallback(async (showToast: any = false) => {
        if (!apiEndpoint)
            return;
        try {
            if (showToast)
                setRefreshing(true);
            const res = await axios.get(apiEndpoint);
            if (res.data?.success) {
                setBoardMembers(res.data.board_members || []);
                if (showToast)
                    toast.success('Board members updated.');
            }
            else {
                toast.error(res.data?.error || 'Failed to load board members.');
            }
        }
        catch (err: any) {
            console.error('Error fetching board members:', err);
            toast.error(err.response?.data?.error || 'Failed to connect to server.');
        }
        finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [apiEndpoint]);
    useEffect(() => {
        let ignore = false;
        if (!ignore) {
            fetchBoardMembers();
        }
        return () => {
            ignore = true;
        };
    }, [fetchBoardMembers]);
    const handleOpenCreate = () => {
        setFormMode('create');
        setEditingMember(null);
        setFormName('');
        setFormTitle('');
        setFormDesignation('');
        setFormBio('');
        setFormOrderNo(boardMembers.length > 0 ? boardMembers.length + 1 : 1);
        setFormIsActive(true);
        setFormImageUrl('');
        setFormImageId('');
        setSelectedImageFile(null);
        setMemberToDelete(null);
        if (fileInputRef.current)
            fileInputRef.current.value = '';
        setIsFormOpen(true);
    };
    const handleOpenEdit = (member: any) => {
        setFormMode('edit');
        setEditingMember(member);
        setFormName(member.name || '');
        setFormTitle(member.title || '');
        setFormDesignation(member.designation || '');
        setFormBio(member.bio || '');
        setFormOrderNo(member.order_no ?? 0);
        setFormIsActive(Boolean(member.is_active));
        setFormImageUrl(member.image || '');
        setFormImageId(member.image_id || '');
        setSelectedImageFile(null);
        setMemberToDelete(null);
        if (fileInputRef.current)
            fileInputRef.current.value = '';
        setIsFormOpen(true);
    };
    const handleCloseForm = () => {
        setIsFormOpen(false);
        setEditingMember(null);
    };
    const handleFileChange = (e: any) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                toast.error('Image size must be less than 5MB.');
                return;
            }
            if (formImageUrl && formImageUrl.startsWith('blob:')) {
                URL.revokeObjectURL(formImageUrl);
            }
            setSelectedImageFile(file);
            setFormImageUrl(URL.createObjectURL(file));
        }
    };
    const handleRemoveImage = () => {
        if (formImageUrl && formImageUrl.startsWith('blob:')) {
            URL.revokeObjectURL(formImageUrl);
        }
        setSelectedImageFile(null);
        setFormImageUrl('');
        setFormImageId('');
        if (fileInputRef.current)
            fileInputRef.current.value = '';
    };
    const handleFormSubmit = async (e: any) => {
        e.preventDefault();
        if (!formName.trim()) {
            toast.error('Member name is required.');
            return;
        }
        setSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('name', formName.trim() as any);
            formData.append('title', formTitle.trim() as any);
            formData.append('designation', formDesignation.trim() as any);
            formData.append('bio', formBio as any);
            formData.append('order_no', formOrderNo.toString() as any);
            formData.append('is_active', formIsActive ? 'true' : 'false' as any);
            if (selectedImageFile) {
                formData.append('file', selectedImageFile as any);
            }
            else {
                formData.append('image', formImageUrl as any);
                formData.append('image_id', formImageId as any);
            }
            let res;
            if (formMode === 'create') {
                res = await axios.post(apiEndpoint, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
            }
            else {
                formData.append('id', editingMember.id.toString() as any);
                res = await axios.put(apiEndpoint, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
            }
            if (res.data?.success) {
                toast.success(formMode === 'create' ? 'Board member created.' : 'Board member updated.');
                setIsFormOpen(false);
                setEditingMember(null);
                fetchBoardMembers();
            }
            else {
                toast.error(res.data?.error || 'Operation failed.');
            }
        }
        catch (err: any) {
            console.error('Error saving board member:', err);
            toast.error(err.response?.data?.error || 'Failed to save record.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleToggleStatus = async (member: any) => {
        try {
            const formData = new FormData();
            formData.append('id', member.id.toString() as any);
            formData.append('name', member.name as any);
            formData.append('title', member.title || '' as any);
            formData.append('designation', member.designation || '' as any);
            formData.append('bio', member.bio || '' as any);
            formData.append('order_no', (member.order_no ?? 0).toString() as any);
            formData.append('is_active', (!member.is_active).toString() as any);
            formData.append('image', member.image || '' as any);
            formData.append('image_id', member.image_id || '' as any);
            const res = await axios.put(apiEndpoint, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            if (res.data?.success) {
                toast.success(`Member ${!member.is_active ? 'activated' : 'deactivated'}.`);
                setBoardMembers((prev: any) => prev.map((m: any) => (m.id === member.id ? { ...m, is_active: !member.is_active } : m)));
            }
            else {
                toast.error(res.data?.error || 'Failed to update status.');
            }
        }
        catch (err: any) {
            console.error('Error toggling status:', err);
            toast.error('Failed to change status.');
        }
    };
    const handleConfirmDelete = async () => {
        if (!memberToDelete)
            return;
        setDeleting(true);
        try {
            const res = await axios.delete(`${apiEndpoint}?id=${memberToDelete.id}`);
            if (res.data?.success) {
                toast.success('Board member deleted.');
                setBoardMembers((prev: any) => prev.filter((m: any) => m.id !== memberToDelete.id));
                setMemberToDelete(null);
            }
            else {
                toast.error(res.data?.error || 'Failed to delete member.');
            }
        }
        catch (err: any) {
            console.error('Error deleting member:', err);
            toast.error('Failed to execute deletion.');
        }
        finally {
            setDeleting(false);
        }
    };
    const filteredMembers = useMemo(() => {
        return boardMembers.filter((item: any) => {
            const matchesSearch = !searchTerm.trim() ||
                item.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                item.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                item.designation?.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesStatus = statusFilter === 'all' ||
                (statusFilter === 'active' && item.is_active) ||
                (statusFilter === 'inactive' && !item.is_active);
            return matchesSearch && matchesStatus;
        });
    }, [boardMembers, searchTerm, statusFilter]);
    const totalCount = boardMembers.length;
    const activeCount = boardMembers.filter((m: any) => m.is_active).length;
    const inactiveCount = boardMembers.filter((m: any) => !m.is_active).length;
    return (<div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-border gap-3">
        <div>
          <h1 className="text-base font-semibold text-fg">
            {t("Governing Body & Board of Members")}</h1>
          <p className="text-xs text-fg-subtle mt-0.5">
            {t("Manage governing trustees, executive committee members, and leadership council records.")}</p>
        </div>

        <div className="flex items-center gap-2">
          {!isFormOpen && (<button type="button" onClick={handleOpenCreate} className="px-3.5 py-1.5 text-xs font-medium text-light bg-primary hover:bg-primary-dark rounded-md transition cursor-pointer">
              {"+ "}{t("New Board Member")}</button>)}

          <button type="button" onClick={() => fetchBoardMembers(true)} disabled={refreshing} className="px-3 py-1.5 text-xs font-medium text-fg-muted text-fg bg-surface bg-surface-hover border border-border rounded-md hover:bg-bg-subtle hover:bg-surface-muted transition cursor-pointer disabled:opacity-50">
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-surface p-3.5 rounded-md border border-border">
          <div className="text-[10px] font-semibold uppercase text-fg-subtle tracking-wider">
            {t("Total Members")}</div>
          <div className="text-xl font-semibold text-fg font-mono mt-1">
            {totalCount}
          </div>
        </div>

        <div className="bg-surface p-3.5 rounded-md border border-border">
          <div className="text-[10px] font-semibold uppercase text-fg-subtle tracking-wider">
            {t("Active Members")}</div>
          <div className="text-xl font-semibold text-primary font-mono mt-1">
            {activeCount}
          </div>
        </div>

        <div className="bg-surface p-3.5 rounded-md border border-border">
          <div className="text-[10px] font-semibold uppercase text-fg-subtle tracking-wider">
            {t("Inactive Members")}</div>
          <div className="text-xl font-semibold text-secondary font-mono mt-1">
            {inactiveCount}
          </div>
        </div>

        <div className="bg-surface p-3.5 rounded-md border border-border">
          <div className="text-[10px] font-semibold uppercase text-fg-subtle tracking-wider">
            {t("Display Status")}</div>
          <div className="text-xs font-medium text-fg mt-2">
            {t("Published at /about/board")}</div>
        </div>
      </div>

      {memberToDelete && (<div className="w-full bg-secondary/10 border border-secondary/30 rounded-md p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-secondary">
                {t("Confirm Deletion")}{": \""}{memberToDelete.name}"
              </p>
              <p className="text-[11px] text-secondary mt-0.5">
                {t("Are you sure you want to permanently delete this board member? This action cannot be reversed.")}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={() => setMemberToDelete(null)} disabled={deleting} className="px-3 py-1.5 rounded-md border border-border bg-surface text-fg-muted text-fg text-xs font-medium hover:bg-bg-subtle transition cursor-pointer">
                {t("Cancel")}</button>
              <button type="button" onClick={handleConfirmDelete} disabled={deleting} className="px-3.5 py-1.5 rounded-md bg-secondary hover:bg-secondary-dark text-light text-xs font-medium cursor-pointer transition disabled:opacity-50">
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>)}

      {isFormOpen && (<div className="w-full bg-surface border border-border rounded-md p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div>
              <h2 className="text-sm font-semibold text-fg">
                {formMode === 'create' ? 'Create Board Member' : `Edit Board Member: ${editingMember?.name}`}
              </h2>
              <p className="text-[11px] text-fg-subtle mt-0.5">
                {t("Fill in the details below. Photos are automatically uploaded to Cloudinary CDN.")}</p>
            </div>
            <button type="button" onClick={handleCloseForm} className="text-xs text-fg-subtle hover:text-fg px-2 py-1 rounded-md border border-border hover:bg-surface-muted hover:bg-surface-hover transition cursor-pointer">
              {t("Close")}</button>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-fg-muted">
                  {t("Member Name")}{" *"}</label>
                <input type="text" value={formName} onChange={(e: any) => setFormName(e.target.value)} required placeholder="e.g. Prof. Dr. Hasan Ali" className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-fg-muted">
                  {t("Designation / Role")}{" *"}</label>
                <input type="text" value={formDesignation} onChange={(e: any) => setFormDesignation(e.target.value)} required placeholder="e.g. Chairman, Board of Trustees" className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-fg-muted">
                  {t("Title / Honorific Prefix")}</label>
                <input type="text" value={formTitle} onChange={(e: any) => setFormTitle(e.target.value)} placeholder="e.g. Prof. / Dr." className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-fg-muted">
                  Order Index (Sorting)
                </label>
                <input type="number" value={formOrderNo} onChange={(e: any) => setFormOrderNo(parseInt(e.target.value, 10) || 0)} className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-fg-muted">
                {t("Biography / Profile Summary")}</label>
              <TiptapEditor value={formBio} onChange={(html: any) => setFormBio(html)} minHeight="140px"/>
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <label className="text-xs font-medium text-fg-muted block">
                {t("Official Portrait Photo")}</label>

              <div className="flex items-center gap-4">
                {formImageUrl ? (<div className="relative w-16 h-16 rounded border border-border overflow-hidden bg-surface-muted bg-surface-hover shrink-0">
                    <img src={formImageUrl} alt="Portrait preview" className="w-full h-full object-cover"/>
                  </div>) : (<div className="w-16 h-16 rounded border border-dashed border-border flex items-center justify-center text-[10px] text-fg-subtle shrink-0">
                    {t("No Photo")}</div>)}

                <div className="space-y-1.5">
                  <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="block w-full text-xs text-fg-subtle file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-medium file:bg-surface-muted file:text-fg hover:file:bg-surface-hover cursor-pointer"/>
                  {formImageUrl && (<button type="button" onClick={handleRemoveImage} className="text-[11px] text-secondary hover:underline cursor-pointer">
                      {t("Remove Photo")}</button>)}
                  <p className="text-[10px] text-fg-subtle">
                    {t("Max size: 5MB. Formats: JPG, PNG, WEBP.")}</p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-border">
              <input type="checkbox" id="formIsActiveBoard" checked={formIsActive} onChange={(e: any) => setFormIsActive(e.target.checked)} className="w-4 h-4 rounded-sm border-border text-primary focus:ring-primary cursor-pointer"/>
              <label htmlFor="formIsActiveBoard" className="text-xs font-medium text-fg-muted cursor-pointer">
                Publish as Active (Visible on public /about/board page)
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <button type="button" onClick={handleCloseForm} className="px-3.5 py-1.5 rounded-md border border-border hover:bg-surface-muted hover:bg-surface-hover text-fg-muted text-xs font-medium transition cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={submitting} className="px-4 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-light text-xs font-medium cursor-pointer transition disabled:opacity-50">
                {submitting ? 'Saving...' : formMode === 'create' ? 'Create Member' : 'Update Member'}
              </button>
            </div>
          </form>
        </div>)}

      <div className="w-full grid grid-cols-1 sm:grid-cols-12 gap-3 bg-surface p-3 sm:p-4 rounded-md border border-border">
        <div className="sm:col-span-8">
          <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} placeholder={t("Search members by name, title, or designation...")} className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
        </div>

        <div className="sm:col-span-4">
          <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-border bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary cursor-pointer">
            <option value="all">{t("Status: All Records")}</option>
            <option value="active">{t("Status: Active Only")}</option>
            <option value="inactive">{t("Status: Inactive Only")}</option>
          </select>
        </div>
      </div>

      {loading ? (<div className="w-full bg-surface border border-border rounded-md p-12 flex items-center justify-center">
          <Loader size="md" />
        </div>) : filteredMembers.length === 0 ? (<div className="w-full bg-surface border border-border rounded-md p-10 text-center space-y-2">
          <h3 className="text-sm font-semibold text-fg">
            {t("No board members found")}</h3>
          <p className="text-xs text-fg-subtle max-w-md mx-auto">
            {searchTerm || statusFilter !== 'all'
                ? 'No items match your active search filters.'
                : 'There are currently no board members published.'}
          </p>
          <button type="button" onClick={handleOpenCreate} className="px-3 py-1.5 text-xs font-medium text-light bg-primary hover:bg-primary-dark rounded-md transition cursor-pointer mt-2">
            {"+ "}{t("Create First Member")}</button>
        </div>) : (<div className="w-full bg-surface border border-border rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-fg-muted">
              <thead className="bg-surface-hover uppercase text-[10px] text-fg-subtle border-b border-border font-semibold tracking-wider">
                <tr>
                  <th scope="col" className="px-3 py-2.5 w-12 text-center">
                    #
                  </th>
                  <th scope="col" className="px-3 py-2.5 w-48">
                    {t("Member Name & Designation")}</th>
                  <th scope="col" className="px-3 py-2.5">
                    {t("Bio & Profile Summary")}</th>
                  <th scope="col" className="px-3 py-2.5 w-16 text-center">
                    {t("Photo")}</th>
                  <th scope="col" className="px-3 py-2.5 w-24 text-center">
                    {t("Status")}</th>
                  <th scope="col" className="px-3 py-2.5 w-20 text-right">
                    {t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredMembers.map((item: any, idx: any) => (<tr key={item.id || idx} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                    <td className="px-3 py-2.5 text-center font-mono text-[11px] text-fg-subtle">
                      {item.order_no ?? idx + 1}
                    </td>

                    <td className="px-3 py-2.5 space-y-0.5">
                      <div className="font-semibold text-fg text-xs">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-primary font-medium">
                        {item.designation}
                      </div>
                      {item.title && (<div className="text-[10px] text-fg-subtle">
                          {item.title}
                        </div>)}
                    </td>

                    <td className="px-3 py-2.5 max-w-md">
                      {item.bio ? (<div className="text-[11px] text-fg-subtle line-clamp-2 leading-relaxed" dangerouslySetInnerHTML={{ __html: item.bio }}/>) : (<span className="text-[10px] text-fg-subtle italic">{t("No bio provided")}</span>)}
                    </td>

                    <td className="px-3 py-2.5 text-center">
                      {item.image ? (<a href={item.image} target="_blank" rel="noreferrer" className="inline-block w-8 h-8 rounded border border-border overflow-hidden">
                          <img src={item.image} alt="" className="w-full h-full object-cover"/>
                        </a>) : (<span className="text-[10px] text-fg-subtle">—</span>)}
                    </td>

                    <td className="px-3 py-2.5 text-center">
                      <button type="button" onClick={() => handleToggleStatus(item)} className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium transition cursor-pointer ${item.is_active
                    ? 'bg-primary/10 text-primary border border-primary/20'
                    : 'bg-surface-muted text-fg-muted border border-border bg-surface-hover'}`} title={t("Click to toggle status")}>
                        {item.is_active ? 'Active' : 'Inactive'}
                      </button>
                    </td>

                    <td className="px-3 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" onClick={() => handleOpenEdit(item)} className="p-1.5 rounded border border-border hover:bg-surface-muted hover:bg-surface-hover text-fg-muted transition cursor-pointer" title={t("Edit")}>
                          <FiEdit2 className="w-3.5 h-3.5"/>
                        </button>
                        <button type="button" onClick={() => setMemberToDelete(item)} className="p-1.5 rounded border border-secondary/30 text-secondary hover:bg-secondary/10 transition cursor-pointer" title={t("Delete")}>
                          <FiTrash2 className="w-3.5 h-3.5"/>
                        </button>
                      </div>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>
        </div>)}
    </div>);
}

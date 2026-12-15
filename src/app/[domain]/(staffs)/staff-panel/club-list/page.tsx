'use client';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
    ssr: false,
    loading: () => (<div className="w-full h-36 bg-slate-50 dark:bg-slate-800/60 rounded border border-slate-200 dark:border-slate-700 animate-pulse flex items-center justify-center text-xs text-slate-400">
      Loading Editor...
    </div>),
});
export default function ClubListPage() {
  const { t: __t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [clubs, setClubs] = useState<any>([]);
    const [categories, setCategories] = useState<any>([]);
    const [teachers, setTeachers] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedCategory, setSelectedCategory] = useState<any>('all');
    const [selectedStatus, setSelectedStatus] = useState<any>('all');
    const [isEditing, setIsEditing] = useState<any>(false);
    const [editingClub, setEditingClub] = useState<any>(null);
    const [editName, setEditName] = useState<any>('');
    const [editCategoryId, setEditCategoryId] = useState<any>('');
    const [editCategoryName, setEditCategoryName] = useState<any>('');
    const [editModeratorId, setEditModeratorId] = useState<any>('');
    const [editDescription, setEditDescription] = useState<any>('');
    const [editLogoUrl, setEditLogoUrl] = useState<any>('');
    const [editIsActive, setEditIsActive] = useState<any>(true);
    const [editSubmitting, setEditSubmitting] = useState<any>(false);
    const [confirmDeleteId, setConfirmDeleteId] = useState<any>(null);
    const [deletingId, setDeletingId] = useState<any>(null);
    const [toastMessage, setToastMessage] = useState<any>(null);
    const [toastError, setToastError] = useState<any>(null);
    const showToast = (msg: any, isError: any = false) => {
        if (isError) {
            setToastError(msg);
            setTimeout(() => setToastError(null), 4000);
        }
        else {
            setToastMessage(msg);
            setTimeout(() => setToastMessage(null), 4000);
        }
    };
    const fetchClubs = async () => {
        setLoading(true);
        try {
            let url = `/api/${domain}/staff/panel/clubs?`;
            if (selectedStatus !== 'all')
                url += `status=${selectedStatus}&`;
            if (selectedCategory !== 'all')
                url += `category=${encodeURIComponent(selectedCategory)}&`;
            if (searchTerm.trim())
                url += `search=${encodeURIComponent(searchTerm.trim())}&`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setClubs(data.clubs || []);
                if (data.categories)
                    setCategories(data.categories);
                if (data.teachers)
                    setTeachers(data.teachers);
            }
            else {
                showToast(data.error || 'Failed to load clubs', true);
            }
        }
        catch (err: any) {
            console.error('Fetch clubs error:', err);
            showToast('Network error while loading club directory.', true);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchClubs();
    }, [domain, selectedStatus, selectedCategory]);
    const handleSearchSubmit = (e: any) => {
        e.preventDefault();
        fetchClubs();
    };
    const openInlineEdit = (club: any) => {
        setEditingClub(club);
        setEditName(club.name || '');
        setEditCategoryId(club.category_id ? String(club.category_id) : '');
        setEditCategoryName(club.category || '');
        setEditModeratorId(club.moderator_teacher_id ? String(club.moderator_teacher_id) : '');
        setEditDescription(club.description || '');
        setEditLogoUrl(club.logo_url || '');
        setEditIsActive(club.is_active);
        setIsEditing(true);
    };
    const closeInlineEdit = () => {
        setIsEditing(false);
        setEditingClub(null);
    };
    const handleUpdateClub = async (e: any) => {
        e.preventDefault();
        if (!editName.trim()) {
            showToast('Club name is required.', true);
            return;
        }
        setEditSubmitting(true);
        try {
            const selectedCat = categories.find((c: any) => String(c.id) === String(editCategoryId));
            const payload: any = {
                id: editingClub.id,
                name: editName.trim(),
                category_id: editCategoryId ? parseInt(editCategoryId, 10) : null,
                category: selectedCat ? selectedCat.name : editCategoryName.trim(),
                moderator_teacher_id: editModeratorId ? parseInt(editModeratorId, 10) : null,
                description: editDescription.trim(),
                logo_url: editLogoUrl.trim() || null,
                is_active: editIsActive,
            };
            const res = await fetch(`/api/${domain}/staff/panel/clubs`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                showToast('Club profile updated successfully.');
                closeInlineEdit();
                fetchClubs();
            }
            else {
                showToast(data.error || 'Update failed', true);
            }
        }
        catch (err: any) {
            console.error('Update error:', err);
            showToast('Network error while updating club.', true);
        }
        finally {
            setEditSubmitting(false);
        }
    };
    const handleDeleteClub = async (id: any) => {
        setDeletingId(id);
        try {
            const res = await fetch(`/api/${domain}/staff/panel/clubs?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                showToast('Club deleted successfully.');
                setConfirmDeleteId(null);
                fetchClubs();
            }
            else {
                showToast(data.error || 'Failed to delete club', true);
            }
        }
        catch (err: any) {
            console.error('Delete error:', err);
            showToast('Network error while deleting club.', true);
        }
        finally {
            setDeletingId(null);
        }
    };
    const totalClubs = clubs.length;
    const activeClubs = clubs.filter((c: any) => c.is_active).length;
    const totalMembers = clubs.reduce((acc: any, c: any) => acc + (parseInt(c.member_count, 10) || 0), 0);
    const clubsWithChat = clubs.filter((c: any) => c.has_chat_box || c.chat_box_id).length;
    return (<div className="w-full space-y-4">
      {toastMessage && (<div className="p-3 rounded text-xs bg-secondary/10 dark:bg-secondary/15 border border-secondary/30 dark:border-secondary/30 text-secondary-dark dark:text-secondary-light flex items-center justify-between shadow-2xs">
          <span>{toastMessage}</span>
          <span className="text-[10px] font-mono uppercase">{__t("OK")}</span>
        </div>)}
      {toastError && (<div className="p-3 rounded text-xs bg-primary/10 dark:bg-primary/15 border border-primary/30 dark:border-primary/30 text-primary-dark dark:text-primary-light flex items-center justify-between shadow-2xs">
          <span>{toastError}</span>
          <span className="text-[10px] font-mono uppercase">{__t("ERROR")}</span>
        </div>)}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Total Clubs")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">{totalClubs}</span>
            <span className="text-[10px] font-medium text-slate-500">{__t("Registered")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Active Clubs")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono">{activeClubs}</span>
            <span className="text-[10px] font-medium text-secondary">{__t("Operational")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Total Members")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">{totalMembers}</span>
            <span className="text-[10px] font-medium text-primary">{__t("Active Students")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Chat Rooms")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary font-mono">{clubsWithChat}</span>
            <span className="text-[10px] font-medium text-primary">{__t("Chat Channels")}</span>
          </div>
        </div>
      </div>

      {isEditing && editingClub && (<div className="bg-white dark:bg-slate-900 border border-primary/30 rounded p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
              {__t("Edit Club")}{":"}{' '}{editingClub.name}
            </h3>
            <button onClick={closeInlineEdit} className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
              {__t("Cancel")}</button>
          </div>

          <form onSubmit={handleUpdateClub} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Club Name")}{" *"}</label>
                <input type="text" required value={editName} onChange={(e: any) => setEditName(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Category")}</label>
                <select value={editCategoryId} onChange={(e: any) => setEditCategoryId(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer">
                  <option value="">{__t("Select Category...")}</option>
                  {categories.map((cat: any) => (<option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Faculty Moderator")}</label>
                <select value={editModeratorId} onChange={(e: any) => setEditModeratorId(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer">
                  <option value="">{__t("Unassigned")}</option>
                  {teachers.map((t: any) => (<option key={t.id} value={t.id}>
                      {t.name}
                    </option>))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                {__t("Logo URL")}</label>
              <input type="url" value={editLogoUrl} onChange={(e: any) => setEditLogoUrl(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"/>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300">
                  {__t("Mission & Description")}</label>
                <span className="text-[10px] text-slate-400">{__t("Tiptap Rich Editor")}</span>
              </div>
              <TiptapEditor value={editDescription} onChange={(val: any) => setEditDescription(val)} minHeight="160px"/>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <input type="checkbox" id="editIsActive" checked={editIsActive} onChange={(e: any) => setEditIsActive(e.target.checked)} className="rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"/>
                <label htmlFor="editIsActive" className="text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  {__t("Club is Active & Operational")}</label>
              </div>

              <div className="flex items-center gap-2">
                <button type="button" onClick={closeInlineEdit} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  {__t("Cancel")}</button>
                <button type="submit" disabled={editSubmitting} className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer transition disabled:opacity-50">
                  {editSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </form>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
            <input type="text" placeholder={__t("Search club name, code or description...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-slate-400 transition"/>
            <button type="submit" className="px-3 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer">
              {__t("Filter")}</button>
          </form>

          <div className="flex items-center gap-2">
            <select value={selectedCategory} onChange={(e: any) => setSelectedCategory(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">{__t("All Categories")}</option>
              {categories.map((cat: any) => (<option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>))}
            </select>

            <select value={selectedStatus} onChange={(e: any) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">{__t("All Status")}</option>
              <option value="active">{__t("Active Only")}</option>
              <option value="inactive">{__t("Inactive Only")}</option>
            </select>

            <Link href={`/${domain}/staff-panel/club-create`} className="px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white cursor-pointer transition whitespace-nowrap">
              {"+ "}{__t("Create Club")}</Link>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">{__t("Club Name")}</th>
                <th className="px-3 py-2">{__t("Category")}</th>
                <th className="px-3 py-2">{__t("Assigned Moderator")}</th>
                <th className="px-3 py-2 text-center">{__t("Members")}</th>
                <th className="px-3 py-2 text-center">{__t("Chat Box")}</th>
                <th className="px-3 py-2 text-center">{__t("Notices / News")}</th>
                <th className="px-3 py-2">{__t("Status")}</th>
                <th className="px-3 py-2 text-right">{__t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
              {loading ? (<tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-slate-400">
                    {__t("Loading clubs directory...")}</td>
                </tr>) : clubs.length === 0 ? (<tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-slate-400">
                    {__t("No clubs found matching your criteria. Click \"+ Create Club\" to establish a new club.")}</td>
                </tr>) : (clubs.map((club: any) => (<tr key={club.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        {club.logo_url ? (<img src={club.logo_url} alt={club.name} className="w-7 h-7 rounded object-cover border border-slate-200 shrink-0"/>) : (<div className="w-7 h-7 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-semibold text-[10px] text-slate-600 dark:text-slate-300 shrink-0">
                            {club.name?.slice(0, 2).toUpperCase()}
                          </div>)}
                        <div>
                          <p className="font-medium text-slate-900 dark:text-white leading-tight">{club.name}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{__t("ID: #")}{club.id}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-2">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                        {club.category_name || club.category || 'General'}
                      </span>
                    </td>

                    <td className="px-3 py-2">
                      {club.moderator_teacher_name ? (<div>
                          <p className="font-medium text-slate-900 dark:text-slate-100">{club.moderator_teacher_name}</p>
                          <p className="text-[10px] text-slate-400">{club.moderator_teacher_email || 'Faculty'}</p>
                        </div>) : (<Link href={`/${domain}/staff-panel/club-moderator?club_id=${club.id}`} className="text-[10px] text-primary hover:underline font-medium">
                          {"+ "}{__t("Assign Moderator")}</Link>)}
                    </td>

                    <td className="px-3 py-2 text-center">
                      <Link href={`/${domain}/staff-panel/club-members?club_id=${club.id}`} className="font-mono font-medium text-slate-900 dark:text-slate-200 hover:text-primary transition" title="View members">
                        {club.member_count || 0}
                      </Link>
                      <p className="text-[9px] text-slate-400">
                        {club.chat_member_count || 0} {__t("in chat")}</p>
                    </td>

                    <td className="px-3 py-2 text-center">
                      {club.has_chat_box || club.chat_box_id ? (<Link href={`/${domain}/staff-panel/club-moderator?club_id=${club.id}`} className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium bg-secondary/10 text-secondary-dark border border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30">
                          {__t("Chat Enabled")}</Link>) : (<Link href={`/${domain}/staff-panel/club-moderator?club_id=${club.id}`} className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium bg-slate-100 text-slate-500 border border-slate-200 hover:text-slate-800">
                          {"+ "}{__t("Enable Chat")}</Link>)}
                    </td>

                    <td className="px-3 py-2 text-center font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      <span>{club.notices_count || 0}</span> / <span>{club.news_count || 0}</span>
                    </td>

                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${club.is_active
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>
                        {club.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    <td className="px-3 py-2 text-right space-x-1 whitespace-nowrap">
                      {confirmDeleteId === club.id ? (<div className="inline-flex items-center gap-1.5 bg-primary/10 dark:bg-primary/15 border border-primary/30 dark:border-primary/30 p-1 rounded">
                          <span className="text-[10px] text-primary-dark dark:text-primary-light">{__t("Delete?")}</span>
                          <button onClick={() => handleDeleteClub(club.id)} disabled={deletingId === club.id} className="px-1.5 py-0.5 bg-primary text-white text-[10px] rounded cursor-pointer">
                            {__t("Yes")}</button>
                          <button onClick={() => setConfirmDeleteId(null)} className="px-1.5 py-0.5 border border-slate-300 text-slate-600 text-[10px] rounded cursor-pointer">
                            {__t("No")}</button>
                        </div>) : (<>
                          <Link href={`/${domain}/staff-panel/club-moderator?club_id=${club.id}`} className="px-2 py-0.5 rounded text-[10px] font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-block">
                            {__t("Moderator")}</Link>
                          <button onClick={() => openInlineEdit(club)} className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer inline-flex items-center" title={__t("Edit Club")}>
                            <FiEdit2 className="text-xs"/>
                          </button>
                          <button onClick={() => setConfirmDeleteId(club.id)} className="p-1 rounded text-primary hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer inline-flex items-center" title={__t("Delete Club")}>
                            <FiTrash2 className="text-xs"/>
                          </button>
                        </>)}
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}

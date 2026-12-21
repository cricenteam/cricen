'use client';
import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
    ssr: false,
    loading: () => (<div className="w-full h-36 bg-surface-hover rounded border border-border animate-pulse flex items-center justify-center text-xs text-fg-subtle">
      Loading Editor...
    </div>),
});
export default function ClubCreatePage() {
  const { t: __t } = useTranslation('common');
    const params: any = useParams();
    const router = useRouter();
    const domain = params?.domain || '';
    const [categories, setCategories] = useState<any>([]);
    const [teachers, setTeachers] = useState<any>([]);
    const [loadingInitial, setLoadingInitial] = useState<any>(true);
    const [name, setName] = useState<any>('');
    const [categoryId, setCategoryId] = useState<any>('');
    const [customCategory, setCustomCategory] = useState<any>('');
    const [moderatorTeacherId, setModeratorTeacherId] = useState<any>('');
    const [description, setDescription] = useState<any>('');
    const [logoUrl, setLogoUrl] = useState<any>('');
    const [logoFile, setLogoFile] = useState<any>(null);
    const [logoPreview, setLogoPreview] = useState<any>(null);
    const [isActive, setIsActive] = useState<any>(true);
    const [createChatBox, setCreateChatBox] = useState<any>(true);
    const [submitting, setSubmitting] = useState<any>(false);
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
    useEffect(() => {
        async function loadMeta() {
            try {
                const [catsRes, teachRes] = await Promise.all([
                    fetch(`/api/${domain}/admin-panel/clubs/category`),
                    fetch(`/api/${domain}/admin-panel/clubs/moderator`),
                ]);
                const catsData = await catsRes.json();
                const teachData = await teachRes.json();
                if (catsData.success) {
                    setCategories(catsData.categories || []);
                    if (catsData.categories?.length > 0) {
                        setCategoryId(String(catsData.categories[0].id));
                    }
                }
                if (teachData.success) {
                    setTeachers(teachData.teachers || []);
                }
            }
            catch (err: any) {
                console.error('Failed to load initial metadata:', err);
            }
            finally {
                setLoadingInitial(false);
            }
        }
        loadMeta();
    }, [domain]);
    const handleFileChange = (e: any) => {
        const file = e.target.files?.[0];
        if (file) {
            setLogoFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setLogoPreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!name.trim()) {
            showToast('Club name is required.', true);
            return;
        }
        setSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('name', name.trim() as any);
            formData.append('is_active', isActive as any);
            formData.append('create_chat_box', createChatBox as any);
            if (categoryId) {
                formData.append('category_id', categoryId as any);
                const selectedCat = categories.find((c: any) => String(c.id) === String(categoryId));
                if (selectedCat)
                    formData.append('category', selectedCat.name as any);
            }
            else if (customCategory.trim()) {
                formData.append('category', customCategory.trim() as any);
            }
            if (moderatorTeacherId) {
                formData.append('moderator_teacher_id', moderatorTeacherId as any);
            }
            if (description.trim()) {
                formData.append('description', description.trim() as any);
            }
            if (logoFile) {
                formData.append('logoFile', logoFile as any);
            }
            else if (logoUrl.trim()) {
                formData.append('logo_url', logoUrl.trim() as any);
            }
            const res = await fetch(`/api/${domain}/admin-panel/clubs`, {
                method: 'POST',
                body: formData,
            });
            const data = await res.json();
            if (data.success) {
                showToast('Club created successfully! Redirecting to Club Directory...');
                setTimeout(() => {
                    router.push(`/${domain}/admin-panel/club-list`);
                }, 1200);
            }
            else {
                showToast(data.error || 'Failed to create club', true);
            }
        }
        catch (err: any) {
            console.error('Club creation error:', err);
            showToast('Network error while creating club.', true);
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<div className="w-full space-y-4">
      {toastMessage && (<div className="p-3 rounded text-xs bg-secondary/10 dark:bg-secondary/15 border border-secondary/30 dark:border-secondary/30 text-secondary-dark dark:text-secondary-light flex items-center justify-between">
          <span>{toastMessage}</span>
          <span className="text-[10px] font-mono uppercase">{__t("SUCCESS")}</span>
        </div>)}
      {toastError && (<div className="p-3 rounded text-xs bg-primary/10 dark:bg-primary/15 border border-primary/30 dark:border-primary/30 text-primary-dark dark:text-primary-light flex items-center justify-between">
          <span>{toastError}</span>
          <span className="text-[10px] font-mono uppercase">{__t("ERROR")}</span>
        </div>)}

      <div className="w-full flex items-center justify-between pb-2 border-b border-border">
        <div>
          <h2 className="text-base font-semibold text-fg">{__t("Register New Club")}</h2>
          <p className="text-xs text-fg-subtle mt-0.5">
            {__t("Configure club identity, assign a faculty moderator, and establish communication channels.")}</p>
        </div>
        <Link href={`/${domain}/admin-panel/club-list`} className="px-3 py-1.5 rounded border border-border text-xs font-medium text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover transition">
          {__t("Back to Club List")}</Link>
      </div>

      <div className="w-full bg-surface border border-border rounded p-4 sm:p-5">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                {__t("Club Name")}{" *"}</label>
              <input type="text" required value={name} onChange={(e: any) => setName(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-primary"/>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                {__t("Category")}{" *"}</label>
              <div className="flex items-center gap-2">
                <select value={categoryId} onChange={(e: any) => setCategoryId(e.target.value)} className="flex-1 px-3 py-1.5 text-xs rounded border border-border bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer">
                  <option value="">{__t("Select Category...")}</option>
                  {categories.map((cat: any) => (<option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>))}
                  <option value="other">{__t("Other / Custom")}</option>
                </select>
                <Link href={`/${domain}/admin-panel/club-category`} className="px-2.5 py-1.5 rounded border border-border text-[11px] text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover whitespace-nowrap" title="Manage Categories">
                  {"+ "}{__t("Add Category")}</Link>
              </div>

              {categoryId === 'other' && (<input type="text" value={customCategory} onChange={(e: any) => setCustomCategory(e.target.value)} className="w-full mt-2 px-3 py-1.5 text-xs rounded border border-border bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-primary"/>)}
            </div>

            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                Assigned Moderator (Faculty)
              </label>
              <select value={moderatorTeacherId} onChange={(e: any) => setModeratorTeacherId(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer">
                <option value="">No Moderator Assigned (Assign later)</option>
                {teachers.map((t: any) => (<option key={t.id} value={t.id}>
                    {t.name} {t.designation ? `(${t.designation})` : ''} - {t.email}
                  </option>))}
              </select>
              <p className="text-[10px] text-fg-subtle mt-1">
                {__t("Assigned teachers can manage the club, oversee members, and moderate live chats.")}</p>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                {__t("Club Logo / Emblem")}</label>
              <div className="flex items-center gap-2">
                <input type="file" accept="image/*" onChange={handleFileChange} className="w-full text-xs text-fg-subtle file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-[11px] file:font-medium file:bg-surface-muted file:text-fg hover:file:bg-surface-hover cursor-pointer"/>
                {logoPreview && (<img src={logoPreview} alt="Logo Preview" className="w-8 h-8 rounded object-cover border border-border shrink-0"/>)}
              </div>
              <input type="url" value={logoUrl} onChange={(e: any) => setLogoUrl(e.target.value)} className="w-full mt-2 px-3 py-1.5 text-xs rounded border border-border bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-primary"/>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-medium text-fg-muted">
                {__t("Mission & Description")}</label>
              <span className="text-[10px] text-fg-subtle">{__t("Tiptap Rich Editor")}</span>
            </div>
            <TiptapEditor value={description} onChange={(val: any) => setDescription(val)} minHeight="180px"/>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-border">
            <div className="flex items-start gap-2.5 p-3 rounded border border-border bg-surface-hover">
              <input type="checkbox" id="createChatBox" checked={createChatBox} onChange={(e: any) => setCreateChatBox(e.target.checked)} className="mt-0.5 rounded border-border text-primary focus:ring-primary cursor-pointer"/>
              <div>
                <label htmlFor="createChatBox" className="text-xs font-medium text-fg cursor-pointer">
                  {__t("Initialize Official Club Chat Box")}</label>
                <p className="text-[11px] text-fg-subtle mt-0.5">
                  {__t("Automatically set up a live communication room accessible to the moderator and authorized members.")}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded border border-border bg-surface-hover">
              <input type="checkbox" id="isActive" checked={isActive} onChange={(e: any) => setIsActive(e.target.checked)} className="mt-0.5 rounded border-border text-primary focus:ring-primary cursor-pointer"/>
              <div>
                <label htmlFor="isActive" className="text-xs font-medium text-fg cursor-pointer">
                  {__t("Club Active Status")}</label>
                <p className="text-[11px] text-fg-subtle mt-0.5">
                  {__t("Active clubs are publicly discoverable on the portal and accept student membership enrollments.")}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <Link href={`/${domain}/admin-panel/club-list`} className="px-3.5 py-1.5 rounded border border-border text-xs font-medium text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
              {__t("Cancel")}</Link>
            <button type="submit" disabled={submitting} className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-light text-xs font-medium cursor-pointer transition disabled:opacity-50">
              {submitting ? 'Registering Club...' : 'Save & Publish Club'}
            </button>
          </div>
        </form>
      </div>
    </div>);
}

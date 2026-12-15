'use client';
import { useState, useEffect, useContext, useRef } from 'react';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
function getModulePermissions(user: any, moduleKey: any) {
    if (!user)
        return { canView: false, canCreate: false, canEdit: false, canDelete: false, canManage: false };
    const isOwner = Number(user.id) === 1 || String(user.email || '').toLowerCase() === 'tanvir004006@gmail.com';
    if (isOwner)
        return { canView: true, canCreate: true, canEdit: true, canDelete: true, canManage: true };
    const keys = Array.isArray(moduleKey) ? moduleKey : [moduleKey];
    for (const k of keys) {
        const p = user.permissionsMap?.[k];
        if (p) {
            return {
                canView: Boolean(p.can_view),
                canCreate: Boolean(p.can_create),
                canEdit: Boolean(p.can_edit),
                canDelete: Boolean(p.can_delete),
                canManage: Boolean(p.can_create && p.can_edit && p.can_delete),
            };
        }
    }
    const perms = (user.permissions || []).map((x: any) => String(x).toLowerCase().trim());
    const found = keys.some((k: any) => perms.includes(k.toLowerCase()));
    if (found) {
        return { canView: true, canCreate: true, canEdit: true, canDelete: true, canManage: true };
    }
    return { canView: false, canCreate: false, canEdit: false, canDelete: false, canManage: false };
}
export default function DeveloperFaqsPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const [faqs, setFaqs] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [showForm, setShowForm] = useState<any>(false);
    const [editingFaq, setEditingFaq] = useState<any>(null);
    const [formData, setFormData] = useState<any>({ question: '', answer: '' });
    const [submitting, setSubmitting] = useState<any>(false);
    const [deletingId, setDeletingId] = useState<any>(null);
    const [feedback, setFeedback] = useState<any>({ type: '', message: '' });
    const formRef = useRef<any>(null);
    const { canView, canCreate, canEdit, canDelete } = getModulePermissions(user, ['faqs', 'faq']);
    const fetchFaqs = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/marketing/developer/faqs');
            const data = await res.json();
            if (data.success) {
                setFaqs(data.records || data.faqs || []);
            }
        }
        catch (err: any) {
            console.error('Failed to fetch FAQs:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let active = true;
        fetch('/api/marketing/developer/faqs')
            .then((res: any) => res.json())
            .then((data: any) => {
            if (!active)
                return;
            if (data.success) {
                setFaqs(data.records || data.faqs || []);
            }
            setLoading(false);
        })
            .catch((err: any) => {
            if (!active)
                return;
            console.error('Failed to fetch FAQs:', err);
            setLoading(false);
        });
        return () => {
            active = false;
        };
    }, []);
    const openCreateForm = () => {
        if (!canCreate) {
            console.warn('Access denied: Create permission required for FAQs.');
            return;
        }
        setEditingFaq(null);
        setFormData({ question: '', answer: '' });
        setFeedback({ type: '', message: '' });
        setShowForm(true);
        setTimeout(() => {
            formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
    };
    const openEditForm = (faq: any) => {
        if (!canEdit) {
            console.warn('Access denied: Edit permission required for FAQs.');
            return;
        }
        setEditingFaq(faq);
        setFormData({ question: faq.question || '', answer: faq.answer || '' });
        setFeedback({ type: '', message: '' });
        setShowForm(true);
        setTimeout(() => {
            formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
    };
    const closeForm = () => {
        setShowForm(false);
        setEditingFaq(null);
        setFormData({ question: '', answer: '' });
        setFeedback({ type: '', message: '' });
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (editingFaq && !canEdit) {
            setFeedback({ type: 'error', message: 'Access denied: Edit permission required.' });
            return;
        }
        if (!editingFaq && !canCreate) {
            setFeedback({ type: 'error', message: 'Access denied: Create permission required.' });
            return;
        }
        if (!formData.question.trim() || !formData.answer.trim()) {
            setFeedback({ type: 'error', message: 'Please provide both question and answer.' });
            return;
        }
        setSubmitting(true);
        setFeedback({ type: '', message: '' });
        try {
            const method = editingFaq ? 'PUT' : 'POST';
            const payload = editingFaq ? { id: editingFaq.id, ...formData } : formData;
            const res = await fetch('/api/marketing/developer/faqs', {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                closeForm();
                fetchFaqs();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Operation failed.' });
            }
        }
        catch (err: any) {
            setFeedback({ type: 'error', message: err.message || 'Network error.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleDelete = async (id: any, question: any) => {
        if (!canDelete) {
            console.warn('Access denied: Delete permission required for FAQs.');
            return;
        }
        
        setDeletingId(id);
        try {
            const res = await fetch(`/api/marketing/developer/faqs?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setFaqs((prev: any) => prev.filter((f: any) => f.id !== id));
                if (editingFaq?.id === id) {
                    closeForm();
                }
            }
            else {
                console.warn(data.error || 'Failed to delete FAQ.');
            }
        }
        catch (err: any) {
            console.error(err);
            console.warn('Error occurred while deleting FAQ.');
        }
        finally {
            setDeletingId(null);
        }
    };
    const filteredFaqs = faqs.filter((faq: any) => {
        if (!searchTerm.trim())
            return true;
        const term = searchTerm.toLowerCase();
        return ((faq.question || '').toLowerCase().includes(term) ||
            (faq.answer || '').toLowerCase().includes(term));
    });
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">
              {t("Platform FAQs Management")}</h1>
            <span className="text-[9px] font-medium px-1.5 py-0.5 rounded border bg-slate-100 dark:bg-slate-800 text-slate-700 border-slate-200">
              {t("Support")}</span>
            {!canCreate && !canEdit && !canDelete && (<span className="text-[9px] font-medium px-1.5 py-0.5 rounded border bg-secondary/10 text-secondary border-secondary/25">
                {t("Read-Only")}</span>)}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {t("Create, update, and manage frequently asked questions displayed on the public /faqs portal.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchFaqs} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 font-medium text-xs transition-colors cursor-pointer">
            {t("Refresh")}</button>
          {canCreate && (<button type="button" onClick={showForm && !editingFaq ? closeForm : openCreateForm} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors cursor-pointer">
              {showForm && !editingFaq ? 'Close Form' : 'Add FAQ'}
            </button>)}
        </div>
      </div>

      {!canCreate && !canEdit && !canDelete && (<div className="bg-secondary/10 border border-secondary/25 text-secondary rounded p-3 text-xs">
          {t("You are currently viewing FAQs in read-only mode.")}</div>)}

      {showForm && (<div ref={formRef} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {editingFaq ? `Edit FAQ #${editingFaq.id}` : 'Create New FAQ Item'}
            </h2>
            <button type="button" onClick={closeForm} className="text-slate-400 hover:text-slate-600 text-sm cursor-pointer">
              ✕
            </button>
          </div>

          {feedback.message && (<div className={`p-3 rounded text-xs font-normal ${feedback.type === 'error'
                    ? 'bg-secondary/10 text-secondary border border-secondary/25'
                    : 'bg-primary/10 text-primary border border-primary/25'}`}>
              <span>{feedback.message}</span>
            </div>)}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Question")}{' '}<span className="text-secondary">*</span>
              </label>
              <input type="text" required value={formData.question} onChange={(e: any) => setFormData({ ...formData, question: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Answer")}{' '}<span className="text-secondary">*</span>
              </label>
              <textarea rows={4} required value={formData.answer} onChange={(e: any) => setFormData({ ...formData, answer: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={closeForm} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={submitting} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium disabled:opacity-50 cursor-pointer">
                {submitting ? 'Saving...' : editingFaq ? 'Update FAQ' : 'Create FAQ'}
              </button>
            </div>
          </form>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t("Search FAQs")}</label>
            <div className="relative">
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
              {searchTerm && (<button type="button" onClick={() => setSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer">
                  ✕
                </button>)}
            </div>
          </div>

          <div className="text-xs text-slate-500 font-medium shrink-0 self-end">
            {t("Showing")}{' '}<span className="font-semibold text-slate-800 dark:text-slate-100">{filteredFaqs.length}</span> {t("of")}{' '}{faqs.length} {t("FAQs")}</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] uppercase font-semibold">
                <th className="pb-2 w-12">#</th>
                <th className="pb-2">{t("Question & Answer Summary")}</th>
                <th className="pb-2 text-center w-28 hidden sm:table-cell">{t("Updated")}</th>
                <th className="pb-2 text-right w-24">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal text-slate-700 dark:text-slate-300">
              {loading ? (<tr>
                  <td colSpan={4} className="py-8 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading FAQs..."/>
                  </td>
                </tr>) : filteredFaqs.length === 0 ? (<tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400">
                    {t("No FAQs found.")}</td>
                </tr>) : (filteredFaqs.map((faq: any) => {
            const formattedDate = faq.updated_at || faq.created_at
                ? new Date(faq.updated_at || faq.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                })
                : '—';
            return (<tr key={faq.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 font-mono text-[11px] text-slate-400">
                        #{faq.id}
                      </td>

                      <td className="py-2.5">
                        <div className="space-y-0.5">
                          {canEdit ? (<button type="button" onClick={() => openEditForm(faq)} className="text-xs font-semibold text-slate-900 dark:text-white hover:underline text-left cursor-pointer">
                              {faq.question}
                            </button>) : (<span className="text-xs font-semibold text-slate-900 dark:text-white">
                              {faq.question}
                            </span>)}

                          {faq.answer ? (<p className="text-[11px] text-slate-500 line-clamp-2 max-w-xl">
                              {faq.answer}
                            </p>) : (<span className="text-[11px] text-slate-400 italic">{t("No answer provided")}</span>)}
                        </div>
                      </td>

                      <td className="py-2.5 text-center text-xs text-slate-500 hidden sm:table-cell font-mono">
                        {formattedDate}
                      </td>

                      <td className="py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {canEdit && (<button type="button" onClick={() => openEditForm(faq)} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer">
                              {t("Edit")}</button>)}
                          {canDelete && (confirmInlineDeleteKey === ("handleDelete:" + String(faq.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDelete(faq.id, faq.question); setConfirmInlineDeleteKey(null); }} className="px-2 py-0.5 rounded bg-secondary text-white text-[11px] font-medium cursor-pointer">{t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-600 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDelete:" + String(faq.id))} className="px-2 py-1 rounded border border-secondary/25 text-secondary hover:bg-secondary/10 text-xs font-medium cursor-pointer disabled:opacity-50">
                              {t("Delete")}</button>))}
                        </div>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}

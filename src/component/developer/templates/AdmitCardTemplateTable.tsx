'use client';
import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
export default function AdmitCardTemplateTable() {
  const { t } = useTranslation('common');
    const router = useRouter();
    const [templates, setTemplates] = useState<any>([]);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [loading, setLoading] = useState<any>(true);
    const [isNewModalOpen, setIsNewModalOpen] = useState<any>(false);
    const [confirmDeleteId, setConfirmDeleteId] = useState<any>(null);
    const [newName, setNewName] = useState<any>('');
    const [newDescription, setNewDescription] = useState<any>('');
    const [newWidth, setNewWidth] = useState<any>(210);
    const [newHeight, setNewHeight] = useState<any>(297);
    const [newUnit, setNewUnit] = useState<any>('mm');
    const [isCreating, setIsCreating] = useState<any>(false);
    const fetchTemplates = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ task: 'admit_card' });
            if (searchTerm.trim()) {
                params.set('search', searchTerm.trim());
            }
            const res = await fetch(`/api/marketing/developer/templates?${params.toString()}`);
            const data = await res.json();
            if (data.success) {
                setTemplates(data.records || []);
            }
            else {
                toast.error(data.error || 'Failed to fetch admit card templates');
            }
        }
        catch {
            toast.error('Network error loading admit card templates');
        }
        finally {
            setLoading(false);
        }
    }, [searchTerm]);
    useEffect(() => {
        let isMounted = true;
        const load = async () => {
            try {
                const params = new URLSearchParams({ task: 'admit_card' });
                if (searchTerm.trim()) {
                    params.set('search', searchTerm.trim());
                }
                const res = await fetch(`/api/marketing/developer/templates?${params.toString()}`);
                const data = await res.json();
                if (isMounted) {
                    if (data.success) {
                        setTemplates(data.records || []);
                    }
                    else {
                        toast.error(data.error || 'Failed to fetch admit card templates');
                    }
                }
            }
            catch {
                if (isMounted) {
                    toast.error('Network error loading admit card templates');
                }
            }
            finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };
        load();
        return () => {
            isMounted = false;
        };
    }, [searchTerm]);
    const handleClone = async (id: any, name: any) => {
        try {
            const res = await fetch(`/api/marketing/developer/templates/${id}?task=admit_card`, {
                method: 'POST',
            });
            const data = await res.json();
            if (data.success) {
                setConfirmDeleteId(null);
                toast.success(`Duplicated "${name}" successfully.`);
                fetchTemplates();
            }
            else {
                toast.error(data.error || 'Failed to duplicate');
            }
        }
        catch {
            toast.error('Error duplicating template');
        }
    };
    const handleDelete = async (id: any, name: any) => {
        
        try {
            const res = await fetch(`/api/marketing/developer/templates/${id}?task=admit_card`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setConfirmDeleteId(null);
                toast.success(`Deleted template "${name}".`);
                fetchTemplates();
            }
            else {
                toast.error(data.error || 'Failed to delete template');
            }
        }
        catch {
            toast.error('Error deleting template');
        }
    };
    const handleCreate = async (e: any) => {
        e.preventDefault();
        if (!newName.trim())
            return toast.error('Template name is required');
        setIsCreating(true);
        try {
            const res = await fetch('/api/marketing/developer/templates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    task: 'admit_card',
                    name: newName.trim(),
                    description: newDescription.trim(),
                    dimension_width: parseFloat(newWidth) || 210,
                    dimension_height: parseFloat(newHeight) || 297,
                    dimension_unit: newUnit,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setConfirmDeleteId(null);
                toast.success('Template created! Opening Studio...');
                setIsNewModalOpen(false);
                setNewName('');
                setNewDescription('');
                router.push(`/developer/templates/admit-card/builder/${data.record.id}`);
            }
            else {
                toast.error(data.error || 'Failed to create admit card template');
            }
        }
        catch {
            toast.error('Error creating template');
        }
        finally {
            setIsCreating(false);
        }
    };
    return (<div className="w-full space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight">
            {t("Admit Card & Hall Ticket Templates")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t("Design vector layouts for admission test credentials, competitive exam hall tickets, and roll seat tokens.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setIsNewModalOpen(true)} className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary text-white text-xs font-medium transition-colors cursor-pointer shadow-xs">
            {"+ "}{t("Create Admit Card Template")}</button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 rounded">
        <div className="w-full max-w-sm">
          <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full px-3 py-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-primary"/>
        </div>
        <span className="text-xs text-slate-500 font-mono">
          {templates.length} {t("template")}{templates.length !== 1 ? 's' : ''} {t("found")}</span>
      </div>

      {loading ? (<div className="p-8 text-center text-xs text-slate-500">
          {t("Loading admit card templates...")}</div>) : templates.length === 0 ? (<div className="p-8 border border-dashed border-slate-300 dark:border-slate-800 rounded text-center">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
            {t("No admit card templates found.")}</p>
          <button type="button" onClick={() => setIsNewModalOpen(true)} className="mt-3 px-3 py-1.5 rounded bg-primary hover:bg-primary text-white text-xs font-medium cursor-pointer">
            {t("Create First Template")}</button>
        </div>) : (<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl: any) => (<div key={tpl.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-all shadow-xs">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                    {t("ID #")}{tpl.id}
                  </span>
                  {tpl.is_system_default && (<span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-secondary text-secondary border border-secondary">
                      {t("Default")}</span>)}
                </div>

                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {tpl.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                  {tpl.description || 'Institutional admission test admit card and hall ticket layout.'}
                </p>

                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400 pt-1">
                  <span>{tpl.dimension_width}x{tpl.dimension_height} {tpl.dimension_unit}</span>
                  <span>•</span>
                  <span className="capitalize">{parseFloat(tpl.dimension_width) >= parseFloat(tpl.dimension_height) ? 'Landscape' : 'Portrait'}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 mt-4">
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => handleClone(tpl.id, tpl.name)} className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                    {t("Duplicate")}</button>
                  <button type="button" onClick={() => handleDelete(tpl.id, tpl.name)} className="px-2 py-1 text-[11px] rounded border border-secondary/25 dark:border-secondary text-secondary dark:text-secondary hover:bg-secondary/10 dark:hover:bg-secondary/90 cursor-pointer">
                    {t("Delete")}</button>
                </div>

                <Link href={`/developer/templates/admit-card/builder/${tpl.id}`} className="px-3 py-1 rounded bg-primary hover:bg-primary text-white text-xs font-medium cursor-pointer">
                  {t("Edit in Studio")}</Link>
              </div>
            </div>))}
        </div>)}

      {isNewModalOpen && (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded w-full p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t("Create Admit Card Template")}</h3>
              <button type="button" onClick={() => setIsNewModalOpen(false)} className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer">
                {t("Close")}</button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              <div>
                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  {t("Template Name")}{" *"}</label>
                <input type="text" required value={newName} onChange={(e: any) => setNewName(e.target.value)} className="w-full px-3 py-2 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-primary"/>
              </div>

              <div>
                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                  {t("Description")}</label>
                <textarea rows={2} value={newDescription} onChange={(e: any) => setNewDescription(e.target.value)} className="w-full px-3 py-2 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-primary"/>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="font-semibold text-slate-700 dark:text-slate-300 block">
                  {t("Dimensions & Layout")}</span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-500 block mb-1">{t("Width")}</label>
                    <input type="number" step="1" value={newWidth} onChange={(e: any) => setNewWidth(e.target.value)} className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">{t("Height")}</label>
                    <input type="number" step="1" value={newHeight} onChange={(e: any) => setNewHeight(e.target.value)} className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-500 block mb-1">{t("Unit")}</label>
                    <select value={newUnit} onChange={(e: any) => setNewUnit(e.target.value)} className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                      <option value="mm">mm (Standard A4: 210 x 297)</option>
                      <option value="px">{t("px")}</option>
                      <option value="in">{t("in")}</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-500 block mb-1">{t("Orientation")}</label>
                    <button type="button" onClick={() => {
                const tempW = newWidth;
                setNewWidth(newHeight);
                setNewHeight(tempW);
            }} className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer" title={t("Click to swap dimensions")}>
                      <span className="capitalize">{parseFloat(newWidth) >= parseFloat(newHeight) ? 'Landscape' : 'Portrait'}</span>
                      <span className="text-[10px] text-slate-400">{t("⇄ Swap")}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setIsNewModalOpen(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={isCreating} className="px-4 py-1.5 rounded bg-primary hover:bg-primary text-white font-medium cursor-pointer disabled:opacity-50">
                  {isCreating ? 'Creating...' : 'Create & Open Studio'}
                </button>
              </div>
            </form>
          </div>)}
    </div>);
}

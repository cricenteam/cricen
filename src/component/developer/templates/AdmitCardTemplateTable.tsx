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
            const res = await fetch(`/api/developer/templates?${params.toString()}`);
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
                const res = await fetch(`/api/developer/templates?${params.toString()}`);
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
            const res = await fetch(`/api/developer/templates/${id}?task=admit_card`, {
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
            const res = await fetch(`/api/developer/templates/${id}?task=admit_card`, {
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
            const res = await fetch('/api/developer/templates', {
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
      <div className="magic-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="magic-pill magic-pill-primary">{t("Template Registry")}</span>
            <span className="magic-pill tabular-nums">{templates.length} {t("template")}{templates.length !== 1 ? 's' : ''}</span>
          </div>
          <h1 className="text-xl font-semibold text-fg tracking-tight">
            {t("Admit Card & Hall Ticket Templates")}</h1>
          <p className="text-xs text-fg-muted mt-1">
            {t("Design vector layouts for admission test credentials, competitive exam hall tickets, and roll seat tokens.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setIsNewModalOpen(true)} className="magic-btn-primary text-xs cursor-pointer">
            {"+ "}{t("Create Admit Card Template")}</button>
        </div>
      </div>

      <div className="magic-card flex items-center justify-between gap-4 p-3">
        <div className="w-full max-w-sm">
          <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} placeholder={t("Search admit card templates...")} className="input-style text-xs py-1.5"/>
        </div>
        <span className="text-xs text-fg-muted font-mono tabular-nums">
          {templates.length} {t("template")}{templates.length !== 1 ? 's' : ''} {t("found")}</span>
      </div>

      {loading ? (<div className="magic-card p-8 text-center text-xs text-fg-muted">
          {t("Loading admit card templates...")}</div>) : templates.length === 0 ? (<div className="p-8 border border-dashed border-border rounded-xl bg-surface text-center">
          <p className="text-sm font-medium text-fg-muted">
            {t("No admit card templates found.")}</p>
          <button type="button" onClick={() => setIsNewModalOpen(true)} className="mt-3 magic-btn-primary text-xs cursor-pointer">
            {t("Create First Template")}</button>
        </div>) : (<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl: any) => (<div key={tpl.id} className="magic-card p-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="magic-pill font-mono text-[10px] tabular-nums">
                    {t("ID #")}{tpl.id}
                  </span>
                  {tpl.is_system_default && (<span className="magic-pill magic-pill-secondary text-[10px] uppercase font-semibold">
                      {t("Default")}</span>)}
                </div>

                <h3 className="text-sm font-semibold text-fg tracking-tight">
                  {tpl.name}
                </h3>
                <p className="text-xs text-fg-muted line-clamp-2">
                  {tpl.description || 'Institutional admission test admit card and hall ticket layout.'}
                </p>

                <div className="flex items-center gap-2 text-[11px] font-mono text-fg-subtle pt-1 tabular-nums">
                  <span>{tpl.dimension_width}x{tpl.dimension_height} {tpl.dimension_unit}</span>
                  <span>•</span>
                  <span className="capitalize">{parseFloat(tpl.dimension_width) >= parseFloat(tpl.dimension_height) ? 'Landscape' : 'Portrait'}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-between gap-2 mt-4">
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => handleClone(tpl.id, tpl.name)} className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer">
                    {t("Duplicate")}</button>
                  <button type="button" onClick={() => handleDelete(tpl.id, tpl.name)} className="px-2.5 py-1 text-[11px] rounded-md border border-primary-border bg-primary-soft text-primary hover:bg-primary hover:text-light transition-colors cursor-pointer">
                    {t("Delete")}</button>
                </div>

                <Link href={`/developer/templates/admit-card/builder/${tpl.id}`} className="magic-btn-primary px-3 py-1 text-xs cursor-pointer">
                  {t("Edit in Studio")}</Link>
              </div>
            </div>))}
        </div>)}

      {isNewModalOpen && (<div className="magic-card w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <h3 className="text-sm font-semibold text-fg tracking-tight">
                {t("Create Admit Card Template")}</h3>
              <button type="button" onClick={() => setIsNewModalOpen(false)} className="text-xs text-fg-muted hover:text-fg cursor-pointer">
                {t("Close")}</button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              <div>
                <label className="font-medium text-fg block mb-1">
                  {t("Template Name")}{" *"}</label>
                <input type="text" required value={newName} onChange={(e: any) => setNewName(e.target.value)} className="input-style text-xs"/>
              </div>

              <div>
                <label className="font-medium text-fg block mb-1">
                  {t("Description")}</label>
                <textarea rows={2} value={newDescription} onChange={(e: any) => setNewDescription(e.target.value)} className="input-style text-xs"/>
              </div>

              <div className="space-y-2 pt-2 border-t border-border">
                <span className="font-semibold text-fg block">
                  {t("Dimensions & Layout")}</span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-fg-muted block mb-1">{t("Width")}</label>
                    <input type="number" step="1" value={newWidth} onChange={(e: any) => setNewWidth(e.target.value)} className="input-style text-xs tabular-nums"/>
                  </div>
                  <div>
                    <label className="text-fg-muted block mb-1">{t("Height")}</label>
                    <input type="number" step="1" value={newHeight} onChange={(e: any) => setNewHeight(e.target.value)} className="input-style text-xs tabular-nums"/>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-fg-muted block mb-1">{t("Unit")}</label>
                    <select value={newUnit} onChange={(e: any) => setNewUnit(e.target.value)} className="input-style text-xs">
                      <option value="mm">mm (Standard A4: 210 x 297)</option>
                      <option value="px">{t("px")}</option>
                      <option value="in">{t("in")}</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-fg-muted block mb-1">{t("Orientation")}</label>
                    <button type="button" onClick={() => {
                const tempW = newWidth;
                setNewWidth(newHeight);
                setNewHeight(tempW);
            }} className="magic-btn-secondary w-full justify-between text-xs cursor-pointer" title={t("Click to swap dimensions")}>
                      <span className="capitalize">{parseFloat(newWidth) >= parseFloat(newHeight) ? 'Landscape' : 'Portrait'}</span>
                      <span className="text-[10px] text-fg-subtle">{t("⇄ Swap")}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-border">
                <button type="button" onClick={() => setIsNewModalOpen(false)} className="magic-btn-secondary text-xs cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={isCreating} className="magic-btn-primary text-xs cursor-pointer disabled:opacity-50">
                  {isCreating ? 'Creating...' : 'Create & Open Studio'}
                </button>
              </div>
            </form>
          </div>)}
    </div>);
}

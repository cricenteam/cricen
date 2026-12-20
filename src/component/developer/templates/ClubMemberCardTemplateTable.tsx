'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';

export default function ClubMemberCardTemplateTable() {
  const { t } = useTranslation('common');
    const router = useRouter();
    const [templates, setTemplates] = useState<any[]>([]);
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [loading, setLoading] = useState<boolean>(true);
    const [isNewModalOpen, setIsNewModalOpen] = useState<boolean>(false);
    const [newName, setNewName] = useState<string>('');
    const [newDescription, setNewDescription] = useState<string>('');
    const [newWidth, setNewWidth] = useState<any>(86);
    const [newHeight, setNewHeight] = useState<any>(54);
    const [newUnit, setNewUnit] = useState<string>('mm');
    const [isCreating, setIsCreating] = useState<boolean>(false);
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | number | null>(null);

    const fetchTemplates = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ task: 'club_member_card' });
            if (searchTerm.trim()) {
                params.set('search', searchTerm.trim());
            }
            const res = await fetch(`/api/developer/templates?${params.toString()}`);
            const data = await res.json();
            if (data.success) {
                setTemplates(data.records || []);
            } else {
                toast.error(data.error || 'Failed to fetch club member card templates');
            }
        } catch {
            toast.error('Network error loading club member card templates');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTemplates();
    }, [searchTerm]);

    const handleClone = async (id: any, name: string) => {
        try {
            const res = await fetch(`/api/developer/templates/${id}?task=club_member_card`, {
                method: 'POST',
            });
            const data = await res.json();
            if (data.success) {
                setConfirmDeleteId(null);
                toast.success(`Duplicated "${name}" successfully.`);
                fetchTemplates();
            } else {
                toast.error(data.error || 'Failed to duplicate');
            }
        } catch {
            toast.error('Error duplicating club member card template');
        }
    };

    const handleDelete = async (id: any, name: string) => {
        try {
            const res = await fetch(`/api/developer/templates/${id}?task=club_member_card`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setConfirmDeleteId(null);
                toast.success(`Deleted template "${name}".`);
                fetchTemplates();
            } else {
                toast.error(data.error || 'Failed to delete template');
            }
        } catch {
            toast.error('Error deleting club member card template');
        }
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newName.trim()) {
            toast.error('Template name is required.');
            return;
        }
        setIsCreating(true);
        try {
            const res = await fetch('/api/developer/templates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: newName.trim(),
                    task: 'club_member_card',
                    category: 'club_member_card',
                    description: newDescription.trim(),
                    dimension_width: parseFloat(newWidth) || 86,
                    dimension_height: parseFloat(newHeight) || 54,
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
                router.push(`/developer/templates/club-member-card/builder/${data.record.id}`);
            } else {
                toast.error(data.error || 'Failed to create club member card template');
            }
        } catch {
            toast.error('Error creating template');
        } finally {
            setIsCreating(false);
        }
    };

    return (
        <div className="w-full space-y-6">
            <div className="magic-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="magic-pill magic-pill-primary">{t("Dual-Sided Pass")}</span>
                        <span className="magic-pill tabular-nums">{templates.length} {t("template")}{templates.length !== 1 ? 's' : ''}</span>
                    </div>
                    <h1 className="text-xl font-semibold text-fg tracking-tight">
                        {t("Club Member ID Card Templates")}</h1>
                    <p className="text-xs text-fg-muted mt-1">
                        {t("Design and manage official campus club and society membership pass templates.")}</p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setIsNewModalOpen(true)}
                        className="magic-btn-primary text-xs cursor-pointer"
                    >
                        {"+ "}{t("Create Club Card Template")}</button>
                </div>
            </div>

            <div className="magic-card flex items-center justify-between gap-4 p-3">
                <div className="w-full max-w-sm">
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder={t("Search club card templates...")}
                        className="input-style text-xs py-1.5"
                    />
                </div>
                <span className="text-xs text-fg-muted font-mono tabular-nums">
                    {templates.length} {t("template")}{templates.length !== 1 ? 's' : ''} {t("found")}</span>
            </div>

            {loading ? (
                <div className="magic-card p-8 text-center text-xs text-fg-muted">
                    {t("Loading club member card templates...")}</div>
            ) : templates.length === 0 ? (
                <div className="p-8 border border-dashed border-border rounded-xl bg-surface text-center">
                    <p className="text-sm font-medium text-fg-muted">
                        {t("No club member card templates found.")}</p>
                    <button
                        type="button"
                        onClick={() => setIsNewModalOpen(true)}
                        className="mt-3 magic-btn-primary text-xs cursor-pointer"
                    >
                        {t("Create First Template")}</button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {templates.map((tpl: any) => (
                        <div
                            key={tpl.id}
                            className="magic-card p-4 flex flex-col justify-between"
                        >
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="magic-pill font-mono text-[10px] tabular-nums">
                                        {t("ID #")}{tpl.id}
                                    </span>
                                    {tpl.is_system_default && (
                                        <span className="magic-pill magic-pill-secondary text-[10px] uppercase font-semibold">
                                            {t("Default")}</span>
                                    )}
                                </div>

                                <h3 className="text-sm font-semibold text-fg tracking-tight">
                                    {tpl.name}
                                </h3>
                                <p className="text-xs text-fg-muted line-clamp-2">
                                    {tpl.description || 'Dual-sided campus club & society member pass layout.'}
                                </p>

                                <div className="flex items-center gap-2 text-[11px] font-mono text-fg-subtle pt-1 tabular-nums">
                                    <span>{tpl.dimension_width}x{tpl.dimension_height} {tpl.dimension_unit}</span>
                                    <span>•</span>
                                    <span className="capitalize">
                                        {parseFloat(tpl.dimension_width) >= parseFloat(tpl.dimension_height) ? 'Landscape' : 'Portrait'}
                                    </span>
                                    <span>•</span>
                                    <span className="text-primary">{t("Dual-Sided")}</span>
                                </div>
                            </div>

                            <div className="pt-3 border-t border-border flex items-center justify-between gap-2 mt-4">
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => handleClone(tpl.id, tpl.name)}
                                        className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
                                    >
                                        {t("Duplicate")}</button>
                                    {confirmDeleteId === tpl.id ? (
                                        <span className="inline-flex items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(tpl.id, tpl.name)}
                                                className="px-2.5 py-1 text-[11px] rounded-md bg-primary text-light font-medium cursor-pointer"
                                            >
                                                {t("Confirm")}</button>
                                            <button
                                                type="button"
                                                onClick={() => setConfirmDeleteId(null)}
                                                className="magic-btn-secondary px-2 py-1 text-[11px] cursor-pointer"
                                            >
                                                {t("Cancel")}</button>
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => setConfirmDeleteId(tpl.id)}
                                            className="px-2.5 py-1 text-[11px] rounded-md border border-primary-border bg-primary-soft text-primary hover:bg-primary hover:text-light transition-colors cursor-pointer"
                                        >
                                            {t("Delete")}</button>
                                    )}
                                </div>

                                <Link
                                    href={`/developer/templates/club-member-card/builder/${tpl.id}`}
                                    className="magic-btn-primary px-3 py-1 text-xs cursor-pointer"
                                >
                                    {t("Edit in Studio")}</Link>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {isNewModalOpen && (
                <div className="magic-card w-full p-5 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-border">
                            <h3 className="text-sm font-semibold text-fg tracking-tight">
                                {t("Create Club Member Card Template")}</h3>
                            <button
                                type="button"
                                onClick={() => setIsNewModalOpen(false)}
                                className="text-xs text-fg-muted hover:text-fg cursor-pointer"
                            >
                                {t("Close")}</button>
                        </div>

                        <form onSubmit={handleCreate} className="space-y-4 text-xs">
                            <div>
                                <label className="font-medium text-fg block mb-1">
                                    {t("Template Name")}{" *"}</label>
                                <input
                                    type="text"
                                    required
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    className="input-style text-xs"
                                />
                            </div>

                            <div>
                                <label className="font-medium text-fg block mb-1">
                                    {t("Description")}</label>
                                <textarea
                                    rows={2}
                                    value={newDescription}
                                    onChange={(e) => setNewDescription(e.target.value)}
                                    className="input-style text-xs resize-none"
                                />
                            </div>

                            <div className="space-y-2 pt-2 border-t border-border">
                                <span className="font-semibold text-fg block">
                                    {t("Manual Size & Orientation")}</span>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-fg-muted block mb-1">{t("Width")}</label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            value={newWidth}
                                            onChange={(e) => setNewWidth(e.target.value)}
                                            className="input-style text-xs tabular-nums"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-fg-muted block mb-1">{t("Height")}</label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            value={newHeight}
                                            onChange={(e) => setNewHeight(e.target.value)}
                                            className="input-style text-xs tabular-nums"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-fg-muted block mb-1">{t("Unit")}</label>
                                        <select
                                            value={newUnit}
                                            onChange={(e) => setNewUnit(e.target.value)}
                                            className="input-style text-xs"
                                        >
                                            <option value="mm">{t("mm")}</option>
                                            <option value="px">{t("px")}</option>
                                            <option value="in">{t("in")}</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-fg-muted block mb-1">{t("Orientation")}</label>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const tempW = newWidth;
                                                setNewWidth(newHeight);
                                                setNewHeight(tempW);
                                            }}
                                            className="magic-btn-secondary w-full justify-between text-xs cursor-pointer"
                                            title={t("Click to swap dimensions")}
                                        >
                                            <span className="capitalize">
                                                {parseFloat(newWidth) >= parseFloat(newHeight) ? 'Landscape' : 'Portrait'}
                                            </span>
                                            <span className="text-[10px] text-fg-subtle">{t("⇄ Swap")}</span>
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2 border-t border-border">
                                <button
                                    type="button"
                                    onClick={() => setIsNewModalOpen(false)}
                                    className="magic-btn-secondary text-xs cursor-pointer"
                                >
                                    {t("Cancel")}</button>
                                <button
                                    type="submit"
                                    disabled={isCreating}
                                    className="magic-btn-primary text-xs cursor-pointer disabled:opacity-50"
                                >
                                    {isCreating ? 'Creating...' : 'Create & Open Studio'}
                                </button>
                            </div>
                        </form>
                    </div>
            )}
        </div>
    );
}

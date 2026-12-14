'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';

export default function ClubMemberCardTemplateTable() {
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
            const res = await fetch(`/api/marketing/developer/templates?${params.toString()}`);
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
            const res = await fetch(`/api/marketing/developer/templates/${id}?task=club_member_card`, {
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
            const res = await fetch(`/api/marketing/developer/templates/${id}?task=club_member_card`, {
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
            const res = await fetch('/api/marketing/developer/templates', {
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
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight">
                        Club Member ID Card Templates
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Design and manage official campus club and society membership pass templates.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setIsNewModalOpen(true)}
                        className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium transition-colors cursor-pointer shadow-xs"
                    >
                        + Create Club Card Template
                    </button>
                </div>
            </div>

            <div className="flex items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 rounded">
                <div className="w-full max-w-sm">
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search club card templates..."
                        className="w-full px-3 py-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-primary"
                    />
                </div>
                <span className="text-xs text-slate-500 font-mono">
                    {templates.length} template{templates.length !== 1 ? 's' : ''} found
                </span>
            </div>

            {loading ? (
                <div className="p-8 text-center text-xs text-slate-500">
                    Loading club member card templates...
                </div>
            ) : templates.length === 0 ? (
                <div className="p-8 border border-dashed border-slate-300 dark:border-slate-800 rounded text-center">
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                        No club member card templates found.
                    </p>
                    <button
                        type="button"
                        onClick={() => setIsNewModalOpen(true)}
                        className="mt-3 px-3 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer"
                    >
                        Create First Template
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {templates.map((tpl: any) => (
                        <div
                            key={tpl.id}
                            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-all shadow-xs"
                        >
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                        ID #{tpl.id}
                                    </span>
                                    {tpl.is_system_default && (
                                        <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20">
                                            Default
                                        </span>
                                    )}
                                </div>

                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                    {tpl.name}
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                                    {tpl.description || 'Dual-sided campus club & society member pass layout.'}
                                </p>

                                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400 pt-1">
                                    <span>{tpl.dimension_width}x{tpl.dimension_height} {tpl.dimension_unit}</span>
                                    <span>•</span>
                                    <span className="capitalize">
                                        {parseFloat(tpl.dimension_width) >= parseFloat(tpl.dimension_height) ? 'Landscape' : 'Portrait'}
                                    </span>
                                    <span>•</span>
                                    <span className="text-primary dark:text-primary-light">Dual-Sided</span>
                                </div>
                            </div>

                            <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 mt-4">
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => handleClone(tpl.id, tpl.name)}
                                        className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                    >
                                        Duplicate
                                    </button>
                                    {confirmDeleteId === tpl.id ? (
                                        <span className="inline-flex items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(tpl.id, tpl.name)}
                                                className="px-2 py-1 text-[11px] rounded bg-secondary text-white font-medium cursor-pointer"
                                            >
                                                Confirm
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setConfirmDeleteId(null)}
                                                className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                                            >
                                                Cancel
                                            </button>
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => setConfirmDeleteId(tpl.id)}
                                            className="px-2 py-1 text-[11px] rounded border border-secondary/30 text-secondary hover:bg-secondary/10 cursor-pointer"
                                        >
                                            Delete
                                        </button>
                                    )}
                                </div>

                                <Link
                                    href={`/developer/templates/club-member-card/builder/${tpl.id}`}
                                    className="px-3 py-1 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer"
                                >
                                    Edit in Studio
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {isNewModalOpen && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded w-full p-5 space-y-4 shadow-xs">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                Create Club Member Card Template
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsNewModalOpen(false)}
                                className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                            >
                                Close
                            </button>
                        </div>

                        <form onSubmit={handleCreate} className="space-y-4 text-xs">
                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                                    Template Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                                />
                            </div>

                            <div>
                                <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">
                                    Description
                                </label>
                                <textarea
                                    rows={2}
                                    value={newDescription}
                                    onChange={(e) => setNewDescription(e.target.value)}
                                    className="w-full px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white resize-none"
                                />
                            </div>

                            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                                <span className="font-semibold text-slate-700 dark:text-slate-300 block">
                                    Manual Size &amp; Orientation
                                </span>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-slate-500 block mb-1">Width</label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            value={newWidth}
                                            onChange={(e) => setNewWidth(e.target.value)}
                                            className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-slate-500 block mb-1">Height</label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            value={newHeight}
                                            onChange={(e) => setNewHeight(e.target.value)}
                                            className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-slate-500 block mb-1">Unit</label>
                                        <select
                                            value={newUnit}
                                            onChange={(e) => setNewUnit(e.target.value)}
                                            className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                                        >
                                            <option value="mm">mm</option>
                                            <option value="px">px</option>
                                            <option value="in">in</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-slate-500 block mb-1">Orientation</label>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const tempW = newWidth;
                                                setNewWidth(newHeight);
                                                setNewHeight(tempW);
                                            }}
                                            className="w-full px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                                            title="Click to swap dimensions"
                                        >
                                            <span className="capitalize">
                                                {parseFloat(newWidth) >= parseFloat(newHeight) ? 'Landscape' : 'Portrait'}
                                            </span>
                                            <span className="text-[10px] text-slate-400">⇄ Swap</span>
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setIsNewModalOpen(false)}
                                    className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isCreating}
                                    className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-medium cursor-pointer disabled:opacity-50"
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

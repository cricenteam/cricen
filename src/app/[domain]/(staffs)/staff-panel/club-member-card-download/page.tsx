'use client';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { exportElementAsPdf, exportMultipleCardsAsPdf } from 'src/lib/export/documentExporter';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { FiSave, FiList, FiTrash2, FiSearch, FiRefreshCw, FiDownload, FiCheck, FiShare2, FiUser } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

export default function ClubMemberCardDownloadPage() {
  const { t: __t } = useTranslation('common');
    const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [activeTab, setActiveTab] = useState<'generate' | 'archive'>('generate');
    const [loading, setLoading] = useState<boolean>(false);
    const [members, setMembers] = useState<any[]>([]);
    const [clubs, setClubs] = useState<any[]>([]);
    const [selectedIds, setSelectedIds] = useState<any[]>([]);
    const [activeTemplate, setActiveTemplate] = useState<any>(null);
    const [availableTemplates, setAvailableTemplates] = useState<any[]>([]);
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [selectedClub, setSelectedClub] = useState<string>('all');
    const [validUpto, setValidUpto] = useState<string>('Dec 2027');

    const [issuedCards, setIssuedCards] = useState<any[]>([]);
    const [loadingArchive, setLoadingArchive] = useState<boolean>(false);
    const [archiveSearch, setArchiveSearch] = useState<string>('');
    const [archiveStatus, setArchiveStatus] = useState<string>('all');
    const [cardSideView, setCardSideView] = useState<'both' | 'front' | 'back'>('both');
    const cardFrontRefs = useRef<Record<string, any>>({});
    const cardBackRefs = useRef<Record<string, any>>({});

    useEffect(() => {
        async function initData() {
            setLoading(true);
            try {
                const [tplRes, memRes] = await Promise.all([
                    fetch(getApiEndpoint('staff/panel/templates?category=club_member_card')),
                    fetch(getApiEndpoint('staff/panel/clubs/members')),
                ]);
                const tplData = await tplRes.json();
                if (tplRes.ok && tplData.success) {
                    if (tplData.active_template) setActiveTemplate(tplData.active_template);
                    setAvailableTemplates(tplData.system_templates || []);
                }
                const memData = await memRes.json();
                if (memRes.ok && memData.success) {
                    const list = memData.members || [];
                    setMembers(list);
                    setClubs(memData.clubs || []);
                    setSelectedIds(list.map((m: any) => m.id));
                }
            } catch (e) {
                console.warn('Notice loading club member card data:', e);
            } finally {
                setLoading(false);
            }
        }
        initData();
    }, [getApiEndpoint]);

    const fetchIssuedArchive = useCallback(async () => {
        setLoadingArchive(true);
        try {
            const params = new URLSearchParams();
            if (archiveSearch.trim()) params.set('search', archiveSearch.trim());
            if (archiveStatus !== 'all') params.set('status', archiveStatus);
            const res = await fetch(getApiEndpoint(`staff/panel/club-member-ids?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setIssuedCards(data.payload?.id_cards || []);
            } else {
                toast.error(data.error || 'Failed to load issued club cards.');
            }
        } catch {
            toast.error('Network error loading issued club cards.');
        } finally {
            setLoadingArchive(false);
        }
    }, [archiveSearch, archiveStatus, getApiEndpoint]);

    useEffect(() => {
        if (activeTab === 'archive') {
            fetchIssuedArchive();
        }
    }, [activeTab, fetchIssuedArchive]);

    const filteredMembers = members.filter((m) => {
        const matchesClub = selectedClub === 'all' || String(m.club_id) === String(selectedClub);
        const q = searchTerm.toLowerCase().trim();
        const matchesSearch =
            !q ||
            (m.student_name || '').toLowerCase().includes(q) ||
            (m.club_name || '').toLowerCase().includes(q) ||
            (m.registration_no || '').toLowerCase().includes(q) ||
            (m.role || '').toLowerCase().includes(q);
        return matchesClub && matchesSearch;
    });

    const toggleSelectAll = () => {
        if (selectedIds.length === filteredMembers.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(filteredMembers.map((m) => m.id));
        }
    };

    const toggleSelect = (id: any) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
    };

    const handleIssueAndSave = async () => {
        if (selectedIds.length === 0) {
            toast.error('Please select at least one club member.');
            return;
        }
        setIsSaving(true);
        toast.loading(`Issuing ${selectedIds.length} Club Member Cards...`, { id: 'club-id-issue' });
        try {
            const res = await fetch(getApiEndpoint('staff/panel/club-member-ids'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    club_member_ids: selectedIds,
                    template_id: activeTemplate?.id || null,
                    template_source: activeTemplate?.system_template_id ? 'website' : 'system',
                    valid_upto: validUpto.trim() || 'Dec 2027',
                    card_status: 'active',
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Club member cards issued!', { id: 'club-id-issue' });
            } else {
                toast.error(data.error || 'Failed to issue cards.', { id: 'club-id-issue' });
            }
        } catch {
            toast.error('Network error issuing cards.', { id: 'club-id-issue' });
        } finally {
            setIsSaving(false);
        }
    };

    const handleUpdateStatus = async (id: any, status: string) => {
        try {
            const res = await fetch(getApiEndpoint('staff/panel/club-member-ids'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, card_status: status }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(`Card status updated to ${status}`);
                fetchIssuedArchive();
            } else {
                toast.error(data.error || 'Failed to update status');
            }
        } catch {
            toast.error('Network error updating status');
        }
    };

    const handleDeleteCard = async (id: any) => {
        try {
            const res = await fetch(getApiEndpoint(`staff/panel/club-member-ids?id=${id}`), { method: 'DELETE' });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Card deleted from registry.');
                setIssuedCards((prev) => prev.filter((c) => c.id !== id));
            } else {
                toast.error(data.error || 'Failed to delete card.');
            }
        } catch {
            toast.error('Error deleting card.');
        }
    };

    const buildReplacements = (m: any): Record<string, any> => ({
        '{{member_name}}': m.student_name || 'Club Member',
        '{{student_name}}': m.student_name || 'Club Member',
        '{{club_name}}': m.club_name || 'Campus Club',
        '{{club_category}}': m.club_category || 'General Society',
        '{{club_role}}': String(m.role || 'member').replace(/_/g, ' ').toUpperCase(),
        '{{card_number}}': `CLB-${m.club_id}-${m.registration_no || m.student_id}`,
        '{{member_id}}': `CLB-${m.id}`,
        '{{registration_no}}': m.registration_no || `STU-${m.student_id}`,
        '{{roll_no}}': m.roll_no || 'N/A',
        '{{class_name}}': m.class_name || 'Enrolled',
        '{{section_name}}': m.section_name || 'A',
        '{{session_name}}': m.session_name || '2026-2027',
        '{{blood_group}}': m.blood_group || 'O+',
        '{{phone}}': m.student_phone || '+880 1700-000000',
        '{{joined_date}}': m.joined_date ? new Date(m.joined_date).toLocaleDateString('en-GB') : 'Active',
        '{{valid_upto}}': validUpto || 'Dec 2027',
        '{{member_photo}}': m.student_photo_url || '/default-avatar.png',
        '{{institution_name}}': website?.name || 'Academic Institution',
        '{{school_name}}': website?.name || 'Academic Institution',
        '{{institution_logo}}': website?.logo_url || website?.logo || '',
        '{{institution_address}}': website?.address || 'Campus Secretariat',
        '{{emergency_contact}}': website?.phone || '+880 1700-000000',
        '{{barcode}}': `CLB-${m.club_id}-${m.registration_no || m.student_id}`,
        '{{qr_code}}': `CLB-${m.club_id}-${m.registration_no || m.student_id}`,
        '{{signatory_title}}': 'Club Moderator / Principal',
    });

    const selectedMembers = filteredMembers.filter((m) => selectedIds.includes(m.id));
    const isLandscape = activeTemplate
        ? parseFloat(activeTemplate.dimension_width || 86) >= parseFloat(activeTemplate.dimension_height || 54)
        : true;
    const widthMm = activeTemplate ? parseFloat(activeTemplate.dimension_width || 86) : 86;
    const heightMm = activeTemplate ? parseFloat(activeTemplate.dimension_height || 54) : 54;

    const handleDownloadSinglePdf = async (m: any) => {
        const frontEl = cardFrontRefs.current[m.id];
        const backEl = cardBackRefs.current[m.id];
        if (!frontEl && !backEl) return;
        setIsExporting(true);
        toast.loading('Exporting Club Card PDF...', { id: 'club-pdf' });
        try {
            const nameSlug = (m.student_name || m.id).toString().replace(/\s+/g, '_');
            const options = { widthMm, heightMm, unit: activeTemplate?.dimension_unit || 'mm' };
            if (cardSideView === 'both' && frontEl && backEl) {
                await exportMultipleCardsAsPdf([frontEl, backEl], `Club_Card_${nameSlug}_DualSided`, options);
            } else if (cardSideView === 'back' && backEl) {
                await exportElementAsPdf(backEl, `Club_Card_${nameSlug}_Back`, options);
            } else if (frontEl) {
                await exportElementAsPdf(frontEl, `Club_Card_${nameSlug}_Front`, options);
            }
            toast.success('PDF downloaded!', { id: 'club-pdf' });
        } catch {
            toast.error('Failed to export PDF', { id: 'club-pdf' });
        } finally {
            setIsExporting(false);
        }
    };

    const handleBatchExportPdf = async () => {
        const els: HTMLElement[] = [];
        selectedMembers.forEach((m) => {
            if (cardFrontRefs.current[m.id] && (cardSideView === 'front' || cardSideView === 'both')) {
                els.push(cardFrontRefs.current[m.id]);
            }
            if (cardBackRefs.current[m.id] && (cardSideView === 'back' || cardSideView === 'both')) {
                els.push(cardBackRefs.current[m.id]);
            }
        });
        if (els.length === 0) {
            toast.error('No rendered cards to export.');
            return;
        }
        setIsExporting(true);
        toast.loading(`Generating A4 print sheet for ${els.length} card sides...`, { id: 'club-batch' });
        try {
            await exportMultipleCardsAsPdf(els, `Club_Member_Cards_Batch_${new Date().toISOString().split('T')[0]}`, {
                widthMm,
                heightMm,
                unit: activeTemplate?.dimension_unit || 'mm',
            });
            toast.success('Batch PDF downloaded!', { id: 'club-batch' });
        } catch {
            toast.error('Failed to export batch PDF', { id: 'club-batch' });
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="w-full space-y-5">
            <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <FiShare2 className="text-primary dark:text-primary-light" />
                        <span>{__t("Club Member ID Card Issuance & Download")}</span>
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {__t("Issue official campus club and society membership cards to enrolled student members and export print-ready passes.")}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800 text-xs">
                        <button
                            type="button"
                            onClick={() => setActiveTab('generate')}
                            className={`px-3 py-1 rounded font-medium cursor-pointer ${
                                activeTab === 'generate'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                                    : 'text-slate-600 dark:text-slate-400'
                            }`}
                        >
                            {__t("Issue & Print")}</button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('archive')}
                            className={`px-3 py-1 rounded font-medium cursor-pointer flex items-center gap-1 ${
                                activeTab === 'archive'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                                    : 'text-slate-600 dark:text-slate-400'
                            }`}
                        >
                            <FiList /> {__t("Issued Registry")}</button>
                    </div>

                    <Link
                        href={tenantUrl('/staff-panel/club-member-card-templates')}
                        className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                        {__t("Select Template")}</Link>
                </div>
            </div>

            {activeTab === 'archive' ? (
                <div className="space-y-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <select
                                value={archiveStatus}
                                onChange={(e) => setArchiveStatus(e.target.value)}
                                className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                            >
                                <option value="all">{__t("All Statuses")}</option>
                                <option value="active">{__t("Active")}</option>
                                <option value="revoked">{__t("Revoked")}</option>
                                <option value="lost">{__t("Lost")}</option>
                            </select>
                        </div>

                        <div className="flex items-center gap-2">
                            <div className="relative w-64">
                                <input
                                    type="text"
                                    value={archiveSearch}
                                    onChange={(e) => setArchiveSearch(e.target.value)}
                                    placeholder={__t("Search card no, member, club...")}
                                    className="w-full text-xs pl-8 pr-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                />
                                <FiSearch className="absolute left-2.5 top-2.5 text-slate-400 text-xs" />
                            </div>
                            <button
                                type="button"
                                onClick={fetchIssuedArchive}
                                className="p-2 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                                <FiRefreshCw className={loadingArchive ? 'animate-spin' : ''} />
                            </button>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                        {loadingArchive ? (
                            <div className="py-16 flex justify-center">
                                <div className="loader loader-sm" />
                            </div>
                        ) : issuedCards.length === 0 ? (
                            <div className="p-12 text-center text-xs text-slate-400">
                                {__t("No issued Club Member Cards found in the registry.")}</div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs divide-y divide-slate-200 dark:divide-slate-800">
                                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500">
                                        <tr>
                                            <th className="px-3.5 py-2.5">{__t("Card #")}</th>
                                            <th className="px-3.5 py-2.5">{__t("Member")}</th>
                                            <th className="px-3.5 py-2.5">{__t("Club & Role")}</th>
                                            <th className="px-3.5 py-2.5">{__t("Validity")}</th>
                                            <th className="px-3.5 py-2.5">{__t("Status")}</th>
                                            <th className="px-3.5 py-2.5 text-right">{__t("Actions")}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {issuedCards.map((c) => (
                                            <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900 dark:text-white">
                                                    {c.card_number}
                                                </td>
                                                <td className="px-3.5 py-2.5">
                                                    <div className="font-semibold text-slate-900 dark:text-white">{c.student_name}</div>
                                                    <div className="text-[10px] text-slate-400 font-mono">
                                                        {c.registration_no} • {c.class_name || 'Student'}
                                                    </div>
                                                </td>
                                                <td className="px-3.5 py-2.5">
                                                    <div className="font-medium text-slate-800 dark:text-slate-200">{c.club_name}</div>
                                                    <div className="text-[10px] uppercase text-primary font-semibold">{c.role}</div>
                                                </td>
                                                <td className="px-3.5 py-2.5 text-[11px] font-mono text-slate-500">
                                                    {c.valid_upto || 'Dec 2027'}
                                                </td>
                                                <td className="px-3.5 py-2.5">
                                                    <span
                                                        className={`inline-flex px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                                            c.card_status === 'active'
                                                                ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light'
                                                                : 'bg-primary/10 text-primary dark:text-primary-light'
                                                        }`}
                                                    >
                                                        {c.card_status}
                                                    </span>
                                                </td>
                                                <td className="px-3.5 py-2.5 text-right space-x-1">
                                                    {c.card_status === 'active' ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleUpdateStatus(c.id, 'revoked')}
                                                            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[10px] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                                        >
                                                            {__t("Revoke")}</button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleUpdateStatus(c.id, 'active')}
                                                            className="px-2 py-1 rounded bg-secondary text-white text-[10px] cursor-pointer"
                                                        >
                                                            {__t("Reactivate")}</button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteCard(c.id)}
                                                        className="p-1.5 rounded text-slate-400 hover:text-primary cursor-pointer"
                                                        title={__t("Delete")}
                                                    >
                                                        <FiTrash2 />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-4 space-y-4">
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                                    {__t("1. Select Club Members")}</h2>
                                <button
                                    type="button"
                                    onClick={toggleSelectAll}
                                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                                >
                                    {selectedIds.length === filteredMembers.length ? 'Clear All' : 'Select All'}
                                </button>
                            </div>

                            <div className="space-y-2 text-xs">
                                <select
                                    value={selectedClub}
                                    onChange={(e) => setSelectedClub(e.target.value)}
                                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                >
                                    <option value="all">{__t("All Clubs")}</option>
                                    {clubs.map((cl) => (
                                        <option key={cl.id} value={cl.id}>
                                            {cl.name}
                                        </option>
                                    ))}
                                </select>

                                <input
                                    type="text"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    placeholder={__t("Search member name, reg no...")}
                                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                />

                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="text-[10px] text-slate-500 block mb-1">{__t("Valid Upto")}</label>
                                        <input
                                            type="text"
                                            value={validUpto}
                                            onChange={(e) => setValidUpto(e.target.value)}
                                            className="w-full px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-slate-500 block mb-1">Template (Read-Only)</label>
                                        <select
                                            value={activeTemplate?.id ? `${activeTemplate?.system_template_id ? 'web' : 'sys'}:${activeTemplate.id}` : ''}
                                            onChange={(e) => {
                                                const [src, rawId] = String(e.target.value || '').split(':');
                                                if (src === 'web' && activeTemplate && String(activeTemplate.id) === rawId) {
                                                    return;
                                                }
                                                const picked = availableTemplates.find((t) => String(t.id) === rawId);
                                                if (picked) setActiveTemplate(picked);
                                            }}
                                            className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                        >
                                            {activeTemplate && (
                                                <option value={`${activeTemplate?.system_template_id ? 'web' : 'sys'}:${activeTemplate.id}`}>
                                                    {activeTemplate.name}
                                                </option>
                                            )}
                                            {availableTemplates
                                                .filter((t) => String(t.id) !== String(activeTemplate?.id))
                                                .map((t) => (
                                                    <option key={`sys-${t.id}`} value={`sys:${t.id}`}>
                                                        {t.name}
                                                    </option>
                                                ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {loading ? (
                                <div className="py-8 flex justify-center">
                                    <div className="loader loader-sm" />
                                </div>
                            ) : filteredMembers.length === 0 ? (
                                <div className="p-4 text-center text-xs text-slate-400">
                                    {__t("No club members found.")}</div>
                            ) : (
                                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded">
                                    {filteredMembers.map((m) => {
                                        const isChecked = selectedIds.includes(m.id);
                                        return (
                                            <label
                                                key={m.id}
                                                className="flex items-center gap-2.5 p-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={() => toggleSelect(m.id)}
                                                    className="accent-primary"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <div className="font-semibold text-slate-900 dark:text-white truncate">
                                                        {m.student_name}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400 truncate">
                                                        {m.club_name} • {String(m.role || 'member').replace(/_/g, ' ')}
                                                    </div>
                                                </div>
                                            </label>
                                        );
                                    })}
                                </div>
                            )}

                            <div className="pt-2 space-y-2">
                                <button
                                    type="button"
                                    onClick={handleIssueAndSave}
                                    disabled={isSaving || selectedIds.length === 0}
                                    className="w-full py-2 px-3 rounded bg-secondary hover:bg-secondary-dark text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                    <FiSave /> {isSaving ? 'Issuing...' : `Issue & Save ${selectedIds.length} Club Card(s)`}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleBatchExportPdf}
                                    disabled={isExporting || selectedMembers.length === 0}
                                    className="w-full py-2 px-3 rounded bg-primary hover:bg-primary-dark text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                    <FiDownload /> {__t("Export Batch A4 Print PDF")}</button>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-8 space-y-4">
                        <div className="flex items-center justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 text-xs">
                            <span className="font-semibold text-slate-700 dark:text-slate-200">
                                {__t("Previewing")}{' '}{selectedMembers.length} Selected Card(s)
                            </span>
                            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded border border-slate-200 dark:border-slate-700">
                                {(['both', 'front', 'back'] as const).map((s) => (
                                    <button
                                        key={s}
                                        type="button"
                                        onClick={() => setCardSideView(s)}
                                        className={`px-2.5 py-1 rounded capitalize font-medium cursor-pointer ${
                                            cardSideView === s
                                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-2xs'
                                                : 'text-slate-500'
                                        }`}
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {selectedMembers.length === 0 ? (
                            <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-12 text-center text-xs text-slate-400">
                                <FiUser className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                {__t("Select club members on the left to preview and issue cards.")}</div>
                        ) : (
                            <div className="grid grid-cols-1 gap-4">
                                {selectedMembers.map((m) => {
                                    const repl = buildReplacements(m);
                                    const pxW = isLandscape ? 325 : 204;
                                    const pxH = isLandscape ? 204 : 325;
                                    return (
                                        <div
                                            key={m.id}
                                            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
                                        >
                                            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 text-xs">
                                                <div>
                                                    <span className="font-bold text-slate-900 dark:text-white">{m.student_name}</span>
                                                    <span className="text-slate-400 ml-2">
                                                        {m.club_name} • {m.role}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDownloadSinglePdf(m)}
                                                        disabled={isExporting}
                                                        className="px-2 py-1 rounded bg-primary hover:bg-primary-dark text-white text-[11px] font-semibold cursor-pointer"
                                                    >
                                                        {__t("PDF")}</button>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center justify-center gap-6 bg-slate-50 dark:bg-slate-950 p-4 rounded-lg">
                                                {(cardSideView === 'both' || cardSideView === 'front') && (
                                                    <div
                                                        ref={(el) => {
                                                            if (el) cardFrontRefs.current[m.id] = el;
                                                        }}
                                                        className="bg-white shadow border border-slate-200 overflow-hidden"
                                                        style={{ width: `${pxW}px`, height: `${pxH}px` }}
                                                    >
                                                        <DocumentTemplateRenderer
                                                            template={activeTemplate}
                                                            side="front"
                                                            replacements={repl}
                                                            className="w-full h-full"
                                                        />
                                                    </div>
                                                )}

                                                {(cardSideView === 'both' || cardSideView === 'back') && (
                                                    <div
                                                        ref={(el) => {
                                                            if (el) cardBackRefs.current[m.id] = el;
                                                        }}
                                                        className="bg-white shadow border border-slate-200 overflow-hidden"
                                                        style={{ width: `${pxW}px`, height: `${pxH}px` }}
                                                    >
                                                        <DocumentTemplateRenderer
                                                            template={activeTemplate}
                                                            side="back"
                                                            replacements={repl}
                                                            className="w-full h-full"
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

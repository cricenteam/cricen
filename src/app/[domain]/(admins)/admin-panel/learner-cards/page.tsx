'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { exportElementAsPdf, exportMultipleCardsAsPdf } from 'src/lib/export/documentExporter';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import IdCardPuckStudio from 'src/component/templates/IdCardPuckStudio';
import { FiSave, FiList, FiTrash2, FiSearch, FiRefreshCw, FiDownload, FiCheck, FiCreditCard, FiEdit3 } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

export default function AdminLearnerCardsPage() {
  const { t: __t } = useTranslation('common');
  const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [activeTab, setActiveTab] = useState<'generate' | 'archive' | 'design'>('generate');
  const [loading, setLoading] = useState<boolean>(true);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [issuedCards, setIssuedCards] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [activeTemplate, setActiveTemplate] = useState<any>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [validUpto, setValidUpto] = useState<string>('Dec 2027');
  const [archiveSearch, setArchiveSearch] = useState<string>('');
  const [archiveStatus, setArchiveStatus] = useState<string>('all');
  const [cardSideView, setCardSideView] = useState<'both' | 'front' | 'back'>('both');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const cardFrontRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const cardBackRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (archiveSearch.trim()) params.set('search', archiveSearch.trim());
      if (archiveStatus !== 'all') params.set('status', archiveStatus);
      const res = await fetch(getApiEndpoint(`admin-panel/learner-cards?${params.toString()}`), {
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const list = data.enrollments || [];
        setEnrollments(list);
        setIssuedCards(data.cards || []);
        setCourses(data.courses || []);
        if (data.active_template) setActiveTemplate(data.active_template);
        setSelectedIds((prev) => (prev.length > 0 ? prev : list.map((e: any) => Number(e.enrollment_id))));
      } else {
        toast.error(data.error || 'Failed to load learner cards.');
      }
    } catch {
      toast.error('Network error loading learner cards.');
    } finally {
      setLoading(false);
    }
  }, [archiveSearch, archiveStatus, getApiEndpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredEnrollments = enrollments.filter((e) => {
    const matchesCourse = selectedCourse === 'all' || String(e.course_id) === String(selectedCourse);
    const q = searchTerm.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (e.learner_name || '').toLowerCase().includes(q) ||
      (e.enrollment_uid || '').toLowerCase().includes(q) ||
      (e.enrollment_code || '').toLowerCase().includes(q) ||
      (e.course_title || '').toLowerCase().includes(q);
    return matchesCourse && matchesSearch;
  });

  const selectedEnrollments = filteredEnrollments.filter((e) => selectedIds.includes(Number(e.enrollment_id)));

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredEnrollments.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredEnrollments.map((e) => Number(e.enrollment_id)));
    }
  };

  const toggleSelect = (enrId: number) => {
    setSelectedIds((prev) => (prev.includes(enrId) ? prev.filter((id) => id !== enrId) : [...prev, enrId]));
  };

  const handleIssueCards = async () => {
    if (selectedEnrollments.length === 0) {
      toast.error('Select at least one enrolled learner.');
      return;
    }
    setIsSaving(true);
    toast.loading(`Issuing ${selectedEnrollments.length} Learner ID Card(s)...`, { id: 'learner-issue' });
    try {
      const res = await fetch(getApiEndpoint('admin-panel/learner-cards'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: selectedEnrollments.map((e) => ({
            learner_id: Number(e.learner_id),
            enrollment_id: Number(e.enrollment_id),
            course_id: e.course_id ? Number(e.course_id) : null,
          })),
          template_id: activeTemplate?.id || null,
          valid_upto: validUpto.trim() || 'Dec 2027',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || 'Learner ID cards issued!', { id: 'learner-issue' });
        await loadData();
      } else {
        toast.error(data.error || 'Failed to issue learner cards.', { id: 'learner-issue' });
      }
    } catch {
      toast.error('Network error issuing learner cards.', { id: 'learner-issue' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateStatus = async (cardId: number, cardStatus: string) => {
    try {
      const res = await fetch(getApiEndpoint('admin-panel/learner-cards'), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: cardId, card_status: cardStatus }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Card marked as ${cardStatus}.`);
        setIssuedCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, card_status: cardStatus } : c)));
      } else {
        toast.error(data.error || 'Failed to update status.');
      }
    } catch {
      toast.error('Error updating card status.');
    }
  };

  const handleDeleteCard = async (cardId: number) => {
    try {
      const res = await fetch(getApiEndpoint(`admin-panel/learner-cards?id=${cardId}`), { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success('Learner card deleted.');
        setConfirmDeleteId(null);
        setIssuedCards((prev) => prev.filter((c) => c.id !== cardId));
      } else {
        toast.error(data.error || 'Failed to delete learner card.');
      }
    } catch {
      toast.error('Error deleting learner card.');
    }
  };

  const widthMm = Number(activeTemplate?.dimension_width) || 85.6;
  const heightMm = Number(activeTemplate?.dimension_height) || 53.98;
  const dimUnit = activeTemplate?.dimension_unit || 'mm';

  const buildReplacements = (item: any) => {
    const cardNo = item.card_number || `LC-${new Date().getFullYear()}-${item.learner_id || item.id}`;
    return {
      '{{learner_name}}': item.learner_name || 'Learner Name',
      '{{enrollment_uid}}': item.enrollment_uid || 'LRN-0001',
      '{{enrollment_code}}': item.enrollment_code || 'ENR-0001',
      '{{course_title}}': item.course_title || 'Enrolled Course',
      '{{course_level}}': item.course_level || 'Learner',
      '{{card_number}}': cardNo,
      '{{issue_date}}': item.issue_date
        ? new Date(item.issue_date).toLocaleDateString('en-GB')
        : new Date().toLocaleDateString('en-GB'),
      '{{valid_upto}}': item.valid_upto || validUpto || 'Dec 2027',
      '{{learner_photo}}': item.learner_photo_url || '/default-avatar.png',
      '{{email}}': item.learner_email || '',
      '{{phone}}': item.learner_phone || website?.contact_phone || '',
      '{{barcode}}': item.barcode_data || `*${cardNo.replace(/[^A-Z0-9]/gi, '')}*`,
      '{{qr_code}}': `${typeof window !== 'undefined' ? window.location.origin : ''}${tenantUrl('/learner/card')}`,
      '{{institution_name}}': website?.name || 'Course Academy',
      '{{institution_logo}}': website?.logo_url || website?.logo || '/school-logo.png',
      '{{institution_address}}': website?.address || 'Main Campus',
      '{{website_url}}': website?.domain || '',
      '{{signatory_title}}': 'Course Director',
    };
  };

  const handleDownloadSinglePdf = async (item: any) => {
    const key = String(item.enrollment_id || item.id);
    const frontEl = cardFrontRefs.current[key];
    const backEl = cardBackRefs.current[key];
    if (!frontEl && !backEl) return;
    setIsExporting(true);
    toast.loading('Exporting Learner Card PDF...', { id: 'learner-pdf' });
    try {
      const slug = (item.learner_name || key).toString().replace(/\s+/g, '_');
      const opts = { widthMm, heightMm, unit: dimUnit };
      if (cardSideView === 'both' && frontEl && backEl) {
        await exportMultipleCardsAsPdf([frontEl, backEl], `Learner_Card_${slug}_Dual`, opts);
      } else if (cardSideView === 'back' && backEl) {
        await exportElementAsPdf(backEl, `Learner_Card_${slug}_Back`, opts);
      } else if (frontEl) {
        await exportElementAsPdf(frontEl, `Learner_Card_${slug}_Front`, opts);
      }
      toast.success('Learner Card PDF downloaded!', { id: 'learner-pdf' });
    } catch {
      toast.error('Failed to export PDF.', { id: 'learner-pdf' });
    } finally {
      setIsExporting(false);
    }
  };

  const handleBatchPdf = async () => {
    const els: HTMLElement[] = [];
    selectedEnrollments.forEach((item) => {
      const key = String(item.enrollment_id || item.id);
      if ((cardSideView === 'front' || cardSideView === 'both') && cardFrontRefs.current[key]) {
        els.push(cardFrontRefs.current[key]!);
      }
      if ((cardSideView === 'back' || cardSideView === 'both') && cardBackRefs.current[key]) {
        els.push(cardBackRefs.current[key]!);
      }
    });
    if (els.length === 0) {
      toast.error('No rendered learner cards to export.');
      return;
    }
    setIsExporting(true);
    toast.loading(`Exporting ${els.length} Learner Card page(s)...`, { id: 'learner-batch' });
    try {
      await exportMultipleCardsAsPdf(els, `Learner_Cards_${new Date().toISOString().split('T')[0]}`, {
        widthMm,
        heightMm,
        unit: dimUnit,
      });
      toast.success('Batch Learner Cards PDF downloaded!', { id: 'learner-batch' });
    } catch {
      toast.error('Failed to export batch PDF.', { id: 'learner-batch' });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      <div className="pb-3 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-fg flex items-center gap-2">
            <FiCreditCard className="text-primary" />
            <span>{__t('Learner ID Cards & Credential Designer')}</span>
          </h1>
          <p className="text-xs text-fg-subtle mt-0.5">
            {__t('Issue official CR80 course learner cards, manage card status, customize Puck layout, and download print-ready PDFs.')}
          </p>
        </div>

        <div className="inline-flex rounded border border-border p-0.5 bg-bg-subtle text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('generate')}
            className={`px-3 py-1 rounded font-medium cursor-pointer ${activeTab === 'generate' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'}`}
          >
            {__t('Issue & Print')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('archive')}
            className={`px-3 py-1 rounded font-medium cursor-pointer flex items-center gap-1 ${activeTab === 'archive' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'}`}
          >
            <FiList /> {__t('Issued Registry')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('design')}
            className={`px-3 py-1 rounded font-medium cursor-pointer flex items-center gap-1 ${activeTab === 'design' ? 'bg-primary text-light' : 'text-fg-muted hover:text-fg'}`}
          >
            <FiEdit3 /> {__t('Design Card')}
          </button>
        </div>
      </div>

      {activeTab === 'design' && activeTemplate ? (
        <IdCardPuckStudio
          mode="staff"
          initialTemplate={activeTemplate}
          taskKey="learner_card"
          onExitUrl={tenantUrl('/admin-panel/learner-cards')}
          onSave={async (payload) => {
            const res = await fetch(getApiEndpoint('admin-panel/learner-cards'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'save_template',
                template_id: activeTemplate?.id || null,
                ...payload,
              }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
              throw new Error(data.error || 'Failed to save learner card template.');
            }
            setActiveTemplate(data.template);
            toast.success('Learner Card template saved!');
            setActiveTab('generate');
          }}
        />
      ) : activeTab === 'archive' ? (
        <div className="space-y-4">
          <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <select
              value={archiveStatus}
              onChange={(e) => setArchiveStatus(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface text-fg"
            >
              <option value="all">{__t('All Statuses')}</option>
              <option value="active">{__t('Active')}</option>
              <option value="revoked">{__t('Revoked')}</option>
              <option value="expired">{__t('Expired')}</option>
              <option value="lost">{__t('Lost')}</option>
            </select>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative w-full sm:w-64">
                <input
                  type="text"
                  placeholder={__t('Search card or learner...')}
                  value={archiveSearch}
                  onChange={(e) => setArchiveSearch(e.target.value)}
                  className="w-full text-xs pl-8 pr-3 py-1.5 rounded border border-border bg-surface text-fg"
                />
                <FiSearch className="absolute left-2.5 top-2.5 text-fg-subtle text-xs" />
              </div>
              <button
                type="button"
                onClick={loadData}
                className="p-2 rounded border border-border hover:bg-surface-hover text-fg-muted cursor-pointer"
              >
                <FiRefreshCw className={loading ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          <div className="magic-card overflow-hidden">
            {loading ? (
              <div className="py-16 flex justify-center">
                <div className="loader loader-sm" />
              </div>
            ) : issuedCards.length === 0 ? (
              <div className="p-12 text-center text-xs text-fg-subtle">
                {__t('No issued learner ID cards yet.')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-fg-muted">
                  <thead className="bg-bg-subtle text-[10px] uppercase font-semibold text-fg-subtle border-b border-border">
                    <tr>
                      <th className="px-3.5 py-2.5">{__t('Card Number')}</th>
                      <th className="px-3.5 py-2.5">{__t('Learner')}</th>
                      <th className="px-3.5 py-2.5">{__t('Course')}</th>
                      <th className="px-3.5 py-2.5">{__t('Valid Upto')}</th>
                      <th className="px-3.5 py-2.5">{__t('Status')}</th>
                      <th className="px-3.5 py-2.5 text-right">{__t('Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {issuedCards.map((card) => (
                      <tr key={card.id} className="hover:bg-surface-hover">
                        <td className="px-3.5 py-2.5 font-mono font-medium text-fg tabular-nums">{card.card_number}</td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-medium text-fg">{card.learner_name}</div>
                          <div className="text-[11px] text-fg-subtle font-mono">{card.enrollment_uid}</div>
                        </td>
                        <td className="px-3.5 py-2.5">{card.course_title || 'General Enrollment'}</td>
                        <td className="px-3.5 py-2.5 font-mono">{card.valid_upto || '—'}</td>
                        <td className="px-3.5 py-2.5">
                          <select
                            value={card.card_status}
                            onChange={(e) => handleUpdateStatus(card.id, e.target.value)}
                            className="text-[11px] px-2 py-1 rounded border border-border bg-surface text-fg"
                          >
                            <option value="active">active</option>
                            <option value="revoked">revoked</option>
                            <option value="expired">expired</option>
                            <option value="lost">lost</option>
                          </select>
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          {confirmDeleteId === card.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteCard(card.id)}
                                className="px-2 py-0.5 rounded bg-secondary text-light text-[10px] font-semibold cursor-pointer"
                              >
                                {__t('Confirm')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-0.5 rounded border border-border text-[10px] cursor-pointer"
                              >
                                {__t('Cancel')}
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(card.id)}
                              className="p-1.5 rounded text-fg-subtle hover:text-primary cursor-pointer"
                              title={__t('Delete Card')}
                            >
                              <FiTrash2 />
                            </button>
                          )}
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
        <div className="space-y-4">
          <div className="magic-card p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-3">
              <label className="block text-[11px] font-medium text-fg-subtle mb-1">{__t('Course Filter')}</label>
              <select
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
                className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface text-fg"
              >
                <option value="all">{__t('All Courses')}</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-medium text-fg-subtle mb-1">{__t('Search Learner')}</label>
              <input
                type="text"
                placeholder={__t('Name, UID or code...')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface text-fg"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-medium text-fg-subtle mb-1">{__t('Valid Upto')}</label>
              <input
                type="text"
                value={validUpto}
                onChange={(e) => setValidUpto(e.target.value)}
                className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface text-fg"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-medium text-fg-subtle mb-1">{__t('Card Side')}</label>
              <select
                value={cardSideView}
                onChange={(e) => setCardSideView(e.target.value as any)}
                className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface text-fg"
              >
                <option value="both">{__t('Front & Back')}</option>
                <option value="front">{__t('Front Only')}</option>
                <option value="back">{__t('Back Only')}</option>
              </select>
            </div>

            <div className="md:col-span-2 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={handleIssueCards}
                disabled={isSaving || selectedEnrollments.length === 0}
                className="magic-btn-primary text-xs py-1.5 px-3 flex-1 justify-center cursor-pointer disabled:opacity-50"
              >
                <FiSave /> {isSaving ? 'Issuing...' : `Issue (${selectedEnrollments.length})`}
              </button>
              <button
                type="button"
                onClick={handleBatchPdf}
                disabled={isExporting || selectedEnrollments.length === 0}
                className="magic-btn-secondary text-xs py-1.5 px-2.5 cursor-pointer disabled:opacity-50"
                title={__t('Download Batch PDF')}
              >
                <FiDownload />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-4 magic-card p-3 space-y-2 max-h-[560px] overflow-y-auto">
              <div className="flex items-center justify-between pb-2 border-b border-border">
                <span className="text-xs font-semibold text-fg">
                  {__t('Enrolled Learners')} ({filteredEnrollments.length})
                </span>
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                >
                  {selectedIds.length === filteredEnrollments.length ? __t('Unselect All') : __t('Select All')}
                </button>
              </div>
              {loading ? (
                <div className="py-10 flex justify-center">
                  <div className="loader loader-sm" />
                </div>
              ) : filteredEnrollments.length === 0 ? (
                <p className="text-xs text-fg-subtle py-6 text-center">{__t('No enrolled learners found.')}</p>
              ) : (
                filteredEnrollments.map((item) => {
                  const eid = Number(item.enrollment_id);
                  const checked = selectedIds.includes(eid);
                  return (
                    <label
                      key={eid}
                      onClick={() => toggleSelect(eid)}
                      className={`flex items-center gap-2.5 p-2 rounded border cursor-pointer transition-colors ${
                        checked ? 'border-primary bg-primary-soft/50' : 'border-border hover:bg-surface-hover'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          checked ? 'bg-primary border-primary text-light' : 'border-border'
                        }`}
                      >
                        {checked && <FiCheck className="text-[10px]" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-fg truncate">{item.learner_name}</div>
                        <div className="text-[10px] text-fg-subtle truncate">
                          {item.enrollment_uid} • {item.course_title || 'Course'}
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>

            <div className="lg:col-span-8 space-y-4">
              {selectedEnrollments.length === 0 ? (
                <div className="magic-card p-10 text-center text-xs text-fg-subtle">
                  {__t('Select learners on the left to preview and export CR80 Learner Cards.')}
                </div>
              ) : (
                selectedEnrollments.slice(0, 20).map((item) => {
                  const key = String(item.enrollment_id || item.id);
                  const replacements = buildReplacements(item);
                  return (
                    <div key={key} className="magic-card p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
                        <div>
                          <div className="text-xs font-semibold text-fg">{item.learner_name}</div>
                          <div className="text-[11px] text-fg-subtle">
                            {item.enrollment_uid} • {item.course_title || 'Course'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDownloadSinglePdf(item)}
                          disabled={isExporting}
                          className="magic-btn-secondary text-xs py-1 px-2.5 cursor-pointer disabled:opacity-50"
                        >
                          <FiDownload /> {__t('Download PDF')}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-4 bg-bg-subtle p-3 rounded border border-border overflow-x-auto">
                        {(cardSideView === 'both' || cardSideView === 'front') && activeTemplate && (
                          <div
                            ref={(el) => {
                              cardFrontRefs.current[key] = el;
                            }}
                            className="bg-light text-dark rounded overflow-hidden border border-border"
                          >
                            <DocumentTemplateRenderer template={activeTemplate} side="front" replacements={replacements} />
                          </div>
                        )}
                        {(cardSideView === 'both' || cardSideView === 'back') && activeTemplate && (
                          <div
                            ref={(el) => {
                              cardBackRefs.current[key] = el;
                            }}
                            className="bg-light text-dark rounded overflow-hidden border border-border"
                          >
                            <DocumentTemplateRenderer template={activeTemplate} side="back" replacements={replacements} />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

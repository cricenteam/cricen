'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCreator } from '../layout';
import useTranslation from 'next-translate/useTranslation';
import { creatorFetch } from 'src/app/(creator)/creator/api';

export default function CreatorTicketsPage() {
  const { t: __t } = useTranslation('common');
  const { creatorId, tickets = [], refetch } = useCreator();
  const [showCreateForm, setShowCreateForm] = useState<any>(false);
  const [subject, setSubject] = useState<any>('');
  const [category, setCategory] = useState<any>('TECHNICAL');
  const [priority, setPriority] = useState<any>('MEDIUM');
  const [message, setMessage] = useState<any>('');
  const [selectedImage, setSelectedImage] = useState<any>(null);
  const [imagePreview, setImagePreview] = useState<any>(null);
  const [submitting, setSubmitting] = useState<any>(false);
  const [msg, setMsg] = useState<any>('');
  const [err, setErr] = useState<any>('');
  const [searchTerm, setSearchTerm] = useState<any>('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const initialSubject = sp.get('subject') || '';
      if (initialSubject) {
        setSubject(initialSubject);
        if (
          initialSubject.toLowerCase().includes('payment') ||
          initialSubject.toLowerCase().includes('invoice')
        ) {
          setCategory('BILLING');
        }
        setShowCreateForm(true);
      }
    }
  }, []);

  const handleImageSelect = (e: any) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErr('Please select a valid image file (PNG, JPG, WEBP, GIF).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErr('Image size exceeds 10MB limit.');
      return;
    }
    setErr('');
    setSelectedImage(file);
    const reader = new FileReader();
    reader.onload = (event: any) => {
      setImagePreview(event.target?.result);
    };
    reader.readAsDataURL(file);
  };

  const handlePaste = (e: any) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          setSelectedImage(file);
          const reader = new FileReader();
          reader.onload = (event: any) => {
            setImagePreview(event.target?.result);
          };
          reader.readAsDataURL(file);
          break;
        }
      }
    }
  };

  const removeSelectedImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg('');
    setErr('');
    try {
      const payload: any = {
        action: 'create_ticket',
        creatorId: Number(creatorId),
        subject,
        category,
        priority,
        message,
      };
      if (imagePreview) {
        payload.image = imagePreview;
        payload.fileName = selectedImage?.name;
        payload.fileSize = selectedImage?.size;
        payload.mimeType = selectedImage?.type;
      }
      const { data: json } = await creatorFetch('', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (json?.success) {
        setMsg(`Ticket ${json.ticket?.ticket_number || ''} submitted successfully.`);
        setSubject('');
        setMessage('');
        removeSelectedImage();
        setShowCreateForm(false);
        if (refetch) await refetch();
      } else {
        setErr(json?.error || 'Failed to submit ticket.');
      }
    } catch (e: any) {
      setErr('Network error while creating ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = tickets.filter((t: any) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      t.ticket_number?.toLowerCase().includes(q) ||
      t.subject?.toLowerCase().includes(q) ||
      t.category?.toLowerCase().includes(q) ||
      t.status?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">
            {__t('Support Tickets')}
          </h1>
          <p className="text-fg-muted text-xs mt-0.5">
            {__t(
              'Submit technical questions, domain setup assistance, or feature requests.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refetch && refetch()}
            className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
          >
            {__t('Refresh')}
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm((prev: any) => !prev)}
            className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer"
          >
            {showCreateForm ? 'Cancel Form' : 'New Ticket'}
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-secondary-soft border border-secondary-border text-secondary font-medium">
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary font-medium">
          {err}
        </div>
      )}

      {showCreateForm && (
        <div className="magic-card p-4 space-y-3">
          <div className="border-b border-border pb-2.5">
            <h2 className="text-sm font-semibold text-fg">
              {__t('Open New Support Ticket')}
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                {__t('Subject')}
                {' *'}
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e: any) => setSubject(e.target.value)}
                className="input-style text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {__t('Category')}
                </label>
                <select
                  value={category}
                  onChange={(e: any) => setCategory(e.target.value)}
                  className="input-style text-xs"
                >
                  <option value="TECHNICAL">{__t('Technical Issue')}</option>
                  <option value="BILLING">{__t('Billing & Plans')}</option>
                  <option value="DOMAINS">{__t('Domain & DNS')}</option>
                  <option value="FEATURE">{__t('Feature Request')}</option>
                  <option value="GENERAL">{__t('General Inquiry')}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {__t('Priority')}
                </label>
                <select
                  value={priority}
                  onChange={(e: any) => setPriority(e.target.value)}
                  className="input-style text-xs"
                >
                  <option value="LOW">{__t('Low')}</option>
                  <option value="MEDIUM">{__t('Medium')}</option>
                  <option value="HIGH">{__t('High')}</option>
                  <option value="URGENT">{__t('Urgent')}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                {__t('Message Description')}
                {' *'}
              </label>
              <textarea
                required
                rows={4}
                value={message}
                onPaste={handlePaste}
                onChange={(e: any) => setMessage(e.target.value)}
                className="input-style text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                Attachment (Optional)
              </label>
              {imagePreview ? (
                <div className="p-2.5 bg-bg-subtle border border-border rounded-lg flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <img
                      src={imagePreview}
                      alt="Attachment Preview"
                      className="w-12 h-12 object-cover rounded border border-border flex-shrink-0"
                    />
                    <div className="truncate text-left">
                      <p className="text-[11px] font-semibold text-fg truncate">
                        {selectedImage?.name || 'Pasted Screenshot'}
                      </p>
                      <p className="text-[10px] text-fg-muted font-mono tabular-nums">
                        {selectedImage
                          ? `${(selectedImage.size / 1024).toFixed(1)} KB`
                          : 'Image ready to upload'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={removeSelectedImage}
                    className="text-fg-muted hover:text-primary p-1.5 rounded hover:bg-surface-hover cursor-pointer"
                    title={__t('Remove attachment')}
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              ) : (
                <label className="border border-dashed border-border hover:border-border-hover rounded-lg p-3 flex items-center justify-center gap-2 cursor-pointer text-fg-muted hover:text-fg transition-colors bg-bg-subtle">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                  <span className="text-xs">
                    {__t('Click to select screenshot/image or paste with Ctrl+V')}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageSelect}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
              >
                {__t('Cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="magic-btn-primary px-3.5 py-1.5 text-xs cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Ticket'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="magic-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-2.5">
          <h2 className="text-sm font-semibold text-fg">Tickets ({filtered.length})</h2>
          <input
            type="text"
            value={searchTerm}
            onChange={(e: any) => setSearchTerm(e.target.value)}
            aria-label={__t('Search tickets')}
            placeholder={__t('Search tickets')}
            className="input-style w-full sm:w-56 py-1 px-2.5 text-xs"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="py-8 text-center text-fg-muted">
            {__t('No support tickets found.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-fg-subtle text-[10px] uppercase font-semibold">
                  <th className="pb-2">{__t('Ticket #')}</th>
                  <th className="pb-2">{__t('Subject')}</th>
                  <th className="pb-2">{__t('Category')}</th>
                  <th className="pb-2">{__t('Priority')}</th>
                  <th className="pb-2">{__t('Status')}</th>
                  <th className="pb-2">{__t('Date')}</th>
                  <th className="pb-2 text-right">{__t('Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-normal text-fg-muted">
                {filtered.map((t: any) => (
                  <tr key={t.id} className="hover:bg-surface-hover transition-colors">
                    <td className="py-2.5 font-mono text-fg font-medium tabular-nums">
                      {t.ticket_number || `TCK-${t.id}`}
                    </td>
                    <td className="py-2.5 font-medium text-fg">{t.subject}</td>
                    <td className="py-2.5 text-fg-muted capitalize">
                      {String(t.category || '').toLowerCase()}
                    </td>
                    <td className="py-2.5">
                      <span className="magic-pill text-[10px]">{t.priority}</span>
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`text-[10px] uppercase ${
                          ['resolved', 'closed'].includes(
                            String(t.status || '').toLowerCase()
                          )
                            ? 'magic-pill'
                            : 'magic-pill-secondary'
                        }`}
                      >
                        {t.status || 'open'}
                      </span>
                    </td>
                    <td className="py-2.5 text-fg-muted font-mono text-[11px] tabular-nums">
                      {t.created_at
                        ? new Date(t.created_at).toLocaleDateString()
                        : '—'}
                    </td>
                    <td className="py-2.5 text-right">
                      <Link
                        href={`/creator/${creatorId}/tickets/${t.id}`}
                        className="text-primary hover:underline font-medium"
                      >
                        {__t('Open Discussion')}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

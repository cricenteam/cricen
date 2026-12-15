'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import {
  FiArrowDown,
  FiArrowLeft,
  FiArrowUp,
  FiChevronsDown,
  FiChevronsUp,
  FiCopy,
  FiDatabase,
  FiEye,
  FiEyeOff,
  FiLayers,
  FiLock,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSliders,
  FiTrash2,
  FiUnlock,
  FiZoomIn,
  FiZoomOut,
} from 'react-icons/fi';
import {
  buildDefaultLayeredCanvas,
  buildSampleReplacementsForTask,
  isLayeredCanvasData,
  LayeredCanvasData,
  LayeredCanvasElement,
  LayeredElementType,
  normalizeLayeredCanvasData,
} from 'src/lib/templates/layeredCanvas';
import { isIdCardTaskKey, toCardPixels } from 'src/lib/templates/idCardPuckStarter';
import { TemplateMergeTag } from 'src/lib/templates/mergeTags';
import { renderLayeredElementContent } from './LayeredCanvasRenderer';
import useTranslation from 'next-translate/useTranslation';

const PRESET_DIMENSIONS = [
  { label: 'ID CR80 Landscape (86 × 54 mm)', w: 86, h: 54, u: 'mm' },
  { label: 'ID CR80 Portrait (54 × 86 mm)', w: 54, h: 86, u: 'mm' },
  { label: 'Staff Badge (70 × 100 mm)', w: 70, h: 100, u: 'mm' },
  { label: 'Certificate A4 Landscape (297 × 210 mm)', w: 297, h: 210, u: 'mm' },
  { label: 'Document A4 Portrait (210 × 297 mm)', w: 210, h: 297, u: 'mm' },
  { label: 'Receipt A5 Landscape (210 × 148 mm)', w: 210, h: 148, u: 'mm' },
];

export interface LayeredTemplateStudioProps {
  initialTemplate: any;
  taskKey: string;
  supportsBackSide?: boolean;
  onSave: (payload: any) => Promise<void>;
  onExitUrl: string;
  onSwitchLegacyPuck?: () => void;
}

export default function LayeredTemplateStudio({
  initialTemplate,
  taskKey,
  supportsBackSide,
  onSave,
  onExitUrl,
  onSwitchLegacyPuck,
}: LayeredTemplateStudioProps) {
  const { t } = useTranslation('common');
  const isIdCard = isIdCardTaskKey(taskKey);
  const showBackSide = supportsBackSide ?? isIdCard;

  const [name, setName] = useState<string>(initialTemplate?.name || 'Untitled Template');
  const [description, setDescription] = useState<string>(initialTemplate?.description || '');
  const [dimW, setDimW] = useState<number>(
    Number(initialTemplate?.dimension_width) || (isIdCard ? 86 : 297)
  );
  const [dimH, setDimH] = useState<number>(
    Number(initialTemplate?.dimension_height) || (isIdCard ? 54 : 210)
  );
  const [dimU, setDimU] = useState<string>(initialTemplate?.dimension_unit || 'mm');

  const [frontCanvas, setFrontCanvas] = useState<LayeredCanvasData>(() =>
    normalizeLayeredCanvasData(
      initialTemplate?.puck_data || initialTemplate?.custom_puck_data,
      taskKey,
      'front',
      Number(initialTemplate?.dimension_width) || (isIdCard ? 86 : 297),
      Number(initialTemplate?.dimension_height) || (isIdCard ? 54 : 210),
      initialTemplate?.dimension_unit || 'mm'
    )
  );

  const [backCanvas, setBackCanvas] = useState<LayeredCanvasData>(() =>
    normalizeLayeredCanvasData(
      initialTemplate?.puck_back_data || initialTemplate?.custom_puck_back_data,
      taskKey,
      'back',
      Number(initialTemplate?.dimension_width) || (isIdCard ? 86 : 297),
      Number(initialTemplate?.dimension_height) || (isIdCard ? 54 : 210),
      initialTemplate?.dimension_unit || 'mm'
    )
  );

  const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewSample, setPreviewSample] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(() => (isIdCard ? 1.45 : 0.72));
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  // DB Keywords fetched live from API
  const [keywords, setKeywords] = useState<TemplateMergeTag[]>([]);
  const [keywordCategories, setKeywordCategories] = useState<Array<{ id: string; label: string }>>([]);
  const [keywordCat, setKeywordCat] = useState<string>('all');
  const [keywordSearch, setKeywordSearch] = useState<string>('');
  const [leftTab, setLeftTab] = useState<'elements' | 'keywords' | 'background'>('elements');
  const [rightTab, setRightTab] = useState<'inspector' | 'layers'>('inspector');

  const dragRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/marketing/developer/templates/keywords?task=${encodeURIComponent(taskKey)}`, {
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((json) => {
        if (!active || !json?.success) return;
        setKeywords(json.keywords || []);
        setKeywordCategories(json.categories || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [taskKey]);

  const activeCanvas = activeSide === 'back' ? backCanvas : frontCanvas;
  const setActiveCanvas = useCallback(
    (updater: (prev: LayeredCanvasData) => LayeredCanvasData) => {
      if (activeSide === 'back') {
        setBackCanvas(updater);
      } else {
        setFrontCanvas(updater);
      }
    },
    [activeSide]
  );

  const selectedElement = useMemo(
    () => activeCanvas.elements.find((e) => e.id === selectedId) || null,
    [activeCanvas.elements, selectedId]
  );

  const sampleReplacements = useMemo(() => buildSampleReplacementsForTask(taskKey), [taskKey]);

  const sortedLayersDesc = useMemo(
    () => [...activeCanvas.elements].sort((a, b) => Number(b.zIndex || 0) - Number(a.zIndex || 0)),
    [activeCanvas.elements]
  );

  const applyDimensions = (w: number, h: number, u: string) => {
    const cleanW = Math.max(20, Number(w) || 86);
    const cleanH = Math.max(20, Number(h) || 54);
    const { pxW, pxH } = toCardPixels(cleanW, cleanH, u);
    setDimW(cleanW);
    setDimH(cleanH);
    setDimU(u);
    setFrontCanvas((prev) => ({ ...prev, widthPx: pxW, heightPx: pxH }));
    setBackCanvas((prev) => ({ ...prev, widthPx: pxW, heightPx: pxH }));
  };

  const updateSelectedElement = useCallback(
    (patch: Partial<LayeredCanvasElement>) => {
      if (!selectedId) return;
      setActiveCanvas((prev) => ({
        ...prev,
        elements: prev.elements.map((el) => (el.id === selectedId ? { ...el, ...patch } : el)),
      }));
    },
    [selectedId, setActiveCanvas]
  );

  const updateElementById = useCallback(
    (id: string, patch: Partial<LayeredCanvasElement>) => {
      setActiveCanvas((prev) => ({
        ...prev,
        elements: prev.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
      }));
    },
    [setActiveCanvas]
  );

  const addElement = (type: LayeredElementType, overrides: Partial<LayeredCanvasElement> = {}) => {
    const maxZ = activeCanvas.elements.reduce((m, e) => Math.max(m, Number(e.zIndex || 0)), 0);
    const id = `el-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`;
    const defaults: Record<LayeredElementType, Partial<LayeredCanvasElement>> = {
      text: { label: 'Text Block', width: 180, height: 26, text: 'Editable Text', fontSize: 12, fontWeight: '600', color: '#0f172a', textAlign: 'left' },
      badge: { label: 'Badge Pill', width: 130, height: 22, text: '{{class_name}}', fontSize: 10, fontWeight: '700', color: '#1e3a8a', backgroundColor: '#eff6ff', borderRadius: 99, textAlign: 'center' },
      photo: { label: 'Profile Photo', width: 72, height: 84, src: '{{student_photo}}', borderColor: '#1e3a8a', borderWidth: 2, borderRadius: 8 },
      logo: { label: 'Institution Logo', width: 42, height: 42, src: '{{institution_logo}}', borderRadius: 6 },
      qr: { label: 'Scannable QR', width: 56, height: 56, src: '{{qr_code}}', backgroundColor: '#ffffff', color: '#0f172a', borderRadius: 4 },
      barcode: { label: 'Barcode', width: 140, height: 30, text: '{{barcode}}', backgroundColor: '#ffffff', color: '#0f172a' },
      shape: { label: 'Shape Layer', width: 140, height: 44, backgroundColor: '#1e3a8a', borderRadius: 6 },
      divider: { label: 'Divider Line', width: 180, height: 3, backgroundColor: '#cbd5e1' },
      signature: { label: 'Signature Block', width: 140, height: 32, text: 'Authorized Signatory', fontSize: 9, color: '#334155' },
    };

    const base = defaults[type] || defaults.text;
    const newEl: LayeredCanvasElement = {
      id,
      type,
      label: overrides.label || base.label || 'Element',
      x: Math.round(activeCanvas.widthPx / 2 - (Number(overrides.width || base.width || 100) / 2)),
      y: Math.round(activeCanvas.heightPx / 2 - (Number(overrides.height || base.height || 26) / 2)),
      width: Number(overrides.width || base.width || 100),
      height: Number(overrides.height || base.height || 26),
      zIndex: maxZ + 1,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      ...base,
      ...overrides,
    };

    setActiveCanvas((prev) => ({ ...prev, elements: [...prev.elements, newEl] }));
    setSelectedId(id);
  };

  const handleInsertKeyword = (kw: TemplateMergeTag, mode: 'new' | 'append') => {
    if (mode === 'append' && selectedElement) {
      if (selectedElement.type === 'qr') {
        updateSelectedElement({ src: `${selectedElement.src || ''}${selectedElement.src ? ' ' : ''}${kw.tag}` });
      } else {
        updateSelectedElement({ text: `${selectedElement.text || ''}${selectedElement.text ? ' ' : ''}${kw.tag}` });
      }
      toast.success(`Inserted ${kw.tag} into "${selectedElement.label}"`);
      return;
    }

    const isPhoto = kw.tag.includes('photo') || kw.tag.includes('logo');
    const isQr = kw.tag === '{{qr_code}}';
    const isBarcode = kw.tag === '{{barcode}}';
    if (isQr) {
      addElement('qr', { label: kw.label, src: kw.tag });
    } else if (isBarcode) {
      addElement('barcode', { label: kw.label, text: kw.tag });
    } else if (isPhoto) {
      addElement(kw.tag.includes('logo') ? 'logo' : 'photo', { label: kw.label, src: kw.tag });
    } else {
      addElement('text', {
        label: kw.label,
        text: kw.tag,
        width: isIdCard ? 150 : 240,
        height: isIdCard ? 20 : 28,
        fontSize: isIdCard ? 10 : 14,
      });
    }
    toast.success(`Added ${kw.tag} layer to canvas`);
  };

  const reorderLayer = (id: string, dir: 'front' | 'forward' | 'backward' | 'back') => {
    setActiveCanvas((prev) => {
      const sorted = [...prev.elements].sort((a, b) => Number(a.zIndex || 0) - Number(b.zIndex || 0));
      const idx = sorted.findIndex((e) => e.id === id);
      if (idx === -1) return prev;
      const [item] = sorted.splice(idx, 1);
      if (dir === 'front') sorted.push(item);
      else if (dir === 'back') sorted.unshift(item);
      else if (dir === 'forward') sorted.splice(Math.min(sorted.length, idx + 1), 0, item);
      else if (dir === 'backward') sorted.splice(Math.max(0, idx - 1), 0, item);
      const reindexed = sorted.map((el, i) => ({ ...el, zIndex: i + 1 }));
      return { ...prev, elements: reindexed };
    });
  };

  const duplicateLayer = (id: string) => {
    const orig = activeCanvas.elements.find((e) => e.id === id);
    if (!orig) return;
    const maxZ = activeCanvas.elements.reduce((m, e) => Math.max(m, Number(e.zIndex || 0)), 0);
    const cloneId = `el-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`;
    const clone: LayeredCanvasElement = {
      ...orig,
      id: cloneId,
      label: `${orig.label} Copy`,
      x: orig.x + 10,
      y: orig.y + 10,
      zIndex: maxZ + 1,
      locked: false,
    };
    setActiveCanvas((prev) => ({ ...prev, elements: [...prev.elements, clone] }));
    setSelectedId(cloneId);
  };

  const deleteLayer = (id: string) => {
    setActiveCanvas((prev) => ({ ...prev, elements: prev.elements.filter((e) => e.id !== id) }));
    if (selectedId === id) setSelectedId(null);
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = Math.round((e.clientX - d.startX) / zoom);
      const dy = Math.round((e.clientY - d.startY) / zoom);
      if (d.mode === 'move') {
        updateElementById(d.id, { x: d.origX + dx, y: d.origY + dy });
      } else {
        updateElementById(d.id, {
          width: Math.max(12, d.origW + dx),
          height: Math.max(6, d.origH + dy),
        });
      }
    };
    const onPointerUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [zoom, updateElementById]);

  const handleSaveTemplate = async () => {
    setSaving(true);
    try {
      await onSave({
        name: name.trim() || 'Untitled Template',
        description: description.trim(),
        dimension_width: dimW,
        dimension_height: dimH,
        dimension_unit: dimU,
        puck_data: frontCanvas,
        puck_back_data: backCanvas,
        custom_puck_data: frontCanvas,
        custom_puck_back_data: backCanvas,
        available_merge_tags: keywords,
      });
      toast.success('Template saved successfully!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save template');
    } finally {
      setSaving(false);
    }
  };

  const filteredKeywords = useMemo(() => {
    const q = keywordSearch.trim().toLowerCase();
    return keywords.filter((kw) => {
      if (keywordCat !== 'all' && kw.category !== keywordCat) return false;
      if (q) {
        return kw.label.toLowerCase().includes(q) || kw.tag.toLowerCase().includes(q);
      }
      return true;
    });
  }, [keywords, keywordCat, keywordSearch]);

  const bg = activeCanvas.background;
  let canvasBgCss: string | undefined;
  let canvasBgColor: string | undefined = bg.color || '#ffffff';
  if (bg.type === 'gradient') {
    canvasBgCss = `linear-gradient(${bg.gradientAngle ?? 135}deg, ${bg.gradientFrom || '#1e3a8a'}, ${bg.gradientTo || '#0f172a'})`;
    canvasBgColor = undefined;
  } else if (bg.type === 'image' && bg.imageUrl) {
    canvasBgCss = `url("${bg.imageUrl}") center / cover no-repeat`;
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs overflow-hidden">
      {/* Top Studio Header */}
      <header className="h-13 shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={onExitUrl}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium text-xs shrink-0"
          >
            <FiArrowLeft className="w-3.5 h-3.5" />
            <span>{t("Back")}</span>
          </Link>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1 text-xs font-semibold w-48 sm:w-64 focus:outline-none focus:border-primary"
            placeholder={t("Template Name")}
          />
          <span className="hidden md:inline-block px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 font-mono text-[10px] uppercase">
            {taskKey}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {showBackSide && (
            <div className="inline-flex rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => { setActiveSide('front'); setSelectedId(null); }}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${activeSide === 'front' ? 'bg-primary text-white' : 'text-slate-600 dark:text-slate-300'}`}
              >
                {t("Front")}</button>
              <button
                type="button"
                onClick={() => { setActiveSide('back'); setSelectedId(null); }}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${activeSide === 'back' ? 'bg-primary text-white' : 'text-slate-600 dark:text-slate-300'}`}
              >
                {t("Back")}</button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setPreviewSample((v) => !v)}
            className={`px-2.5 py-1.5 rounded border text-xs font-semibold cursor-pointer ${previewSample ? 'bg-secondary text-white border-secondary' : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800'}`}
          >
            {previewSample ? 'Showing Live Samples' : 'Preview Samples'}
          </button>

          <button
            type="button"
            onClick={() => {
              const reset = buildDefaultLayeredCanvas(taskKey, activeSide, dimW, dimH, dimU);
              setActiveCanvas(() => reset);
              setSelectedId(null);
            }}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs cursor-pointer"
            title={t("Reset current side layout")}
          >
            <FiRefreshCw className="w-3.5 h-3.5" />
            <span>{t("Reset")}</span>
          </button>

          {onSwitchLegacyPuck && (
            <button
              type="button"
              onClick={onSwitchLegacyPuck}
              className="hidden lg:inline-flex px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t("Puck Mode")}</button>
          )}

          <button
            type="button"
            onClick={handleSaveTemplate}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-semibold text-xs cursor-pointer disabled:opacity-50"
          >
            <FiSave className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Design'}</span>
          </button>
        </div>
      </header>

      {/* Main 3-Column Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Left Dock: Elements, DB Keywords & Background */}
        <aside className="w-full lg:w-72 shrink-0 bg-white dark:bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col min-h-0 max-h-64 lg:max-h-none">
          <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setLeftTab('elements')}
              className={`py-2.5 cursor-pointer border-b-2 ${leftTab === 'elements' ? 'border-primary text-primary' : 'border-transparent text-slate-500'}`}
            >
              {"+ "}{t("Elements")}</button>
            <button
              type="button"
              onClick={() => setLeftTab('keywords')}
              className={`py-2.5 cursor-pointer border-b-2 ${leftTab === 'keywords' ? 'border-primary text-primary' : 'border-transparent text-slate-500'}`}
            >
              {t("DB Keywords")}</button>
            <button
              type="button"
              onClick={() => setLeftTab('background')}
              className={`py-2.5 cursor-pointer border-b-2 ${leftTab === 'background' ? 'border-primary text-primary' : 'border-transparent text-slate-500'}`}
            >
              {t("Background")}</button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
            {leftTab === 'elements' && (
              <div className="grid grid-cols-2 gap-2">
                {[
                  { type: 'text' as const, label: 'Text / Label' },
                  { type: 'badge' as const, label: 'Badge Pill' },
                  { type: 'photo' as const, label: 'Profile Photo' },
                  { type: 'logo' as const, label: 'School Logo' },
                  { type: 'qr' as const, label: 'Scannable QR' },
                  { type: 'barcode' as const, label: 'Barcode' },
                  { type: 'shape' as const, label: 'Color Box' },
                  { type: 'divider' as const, label: 'Divider Line' },
                  { type: 'signature' as const, label: 'Signature' },
                ].map((btn) => (
                  <button
                    key={btn.type}
                    type="button"
                    onClick={() => addElement(btn.type)}
                    className="flex items-center gap-1.5 p-2 rounded border border-slate-200 dark:border-slate-700 hover:border-primary hover:bg-primary/5 text-left font-medium cursor-pointer"
                  >
                    <FiPlus className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="truncate">{btn.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => addElement('shape', { label: 'Circle Shape', width: 64, height: 64, shapeKind: 'circle', borderRadius: 9999 })}
                  className="flex items-center gap-1.5 p-2 rounded border border-slate-200 dark:border-slate-700 hover:border-primary hover:bg-primary/5 text-left font-medium cursor-pointer"
                >
                  <FiPlus className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span className="truncate">{t("Circle Shape")}</span>
                </button>
              </div>
            )}

            {leftTab === 'keywords' && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <FiDatabase className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>{t("Loaded directly from DB tables & APIs")}</span>
                </div>
                <input
                  type="text"
                  value={keywordSearch}
                  onChange={(e) => setKeywordSearch(e.target.value)}
                  placeholder={t("Search DB keywords...")}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs focus:outline-none focus:border-primary"
                />
                <select
                  value={keywordCat}
                  onChange={(e) => setKeywordCat(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs"
                >
                  <option value="all">All Categories ({keywords.length})</option>
                  {keywordCategories.filter((c) => c.id !== 'all').map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>

                <div className="space-y-1.5">
                  {filteredKeywords.map((kw, idx) => (
                    <div
                      key={`${kw.tag}-${idx}`}
                      className="p-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold text-[11px] truncate">{kw.label}</span>
                      </div>
                      <div className="font-mono text-[10px] text-primary break-all">{kw.tag}</div>
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleInsertKeyword(kw, 'new')}
                          className="px-2 py-0.5 rounded bg-primary text-white text-[10px] font-semibold cursor-pointer"
                        >
                          {"+ "}{t("Add Layer")}</button>
                        {selectedElement && (selectedElement.type === 'text' || selectedElement.type === 'badge' || selectedElement.type === 'qr') && (
                          <button
                            type="button"
                            onClick={() => handleInsertKeyword(kw, 'append')}
                            className="px-2 py-0.5 rounded border border-secondary text-secondary text-[10px] font-semibold cursor-pointer"
                          >
                            {t("Insert Selected")}</button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {leftTab === 'background' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">{t("Preset Dimensions")}</label>
                  <select
                    value=""
                    onChange={(e) => {
                      const p = PRESET_DIMENSIONS[Number(e.target.value)];
                      if (p) applyDimensions(p.w, p.h, p.u);
                    }}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-2 py-1.5 text-xs"
                  >
                    <option value="">{t("Choose size preset...")}</option>
                    {PRESET_DIMENSIONS.map((p, idx) => (
                      <option key={p.label} value={idx}>{p.label}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <label className="block text-[10px] text-slate-500">{t("Width")}</label>
                    <input type="number" value={dimW} onChange={(e) => applyDimensions(Number(e.target.value), dimH, dimU)} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">{t("Height")}</label>
                    <input type="number" value={dimH} onChange={(e) => applyDimensions(dimW, Number(e.target.value), dimU)} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">{t("Unit")}</label>
                    <select value={dimU} onChange={(e) => applyDimensions(dimW, dimH, e.target.value)} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-1.5 py-1 text-xs">
                      <option value="mm">{t("mm")}</option>
                      <option value="px">{t("px")}</option>
                      <option value="in">{t("in")}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1">Background Mode ({activeSide})</label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['solid', 'gradient', 'image'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setActiveCanvas((p) => ({ ...p, background: { ...p.background, type: mode } }))}
                        className={`py-1 rounded border text-[11px] capitalize cursor-pointer ${bg.type === mode ? 'bg-primary text-white border-primary font-semibold' : 'border-slate-300 dark:border-slate-700'}`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                {bg.type === 'solid' && (
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Background Color (Any Color)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={bg.color || '#ffffff'}
                        onChange={(e) => setActiveCanvas((p) => ({ ...p, background: { ...p.background, color: e.target.value } }))}
                        className="w-9 h-8 p-0.5 rounded border border-slate-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={bg.color || '#ffffff'}
                        onChange={(e) => setActiveCanvas((p) => ({ ...p, background: { ...p.background, color: e.target.value } }))}
                        className="flex-1 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>
                )}

                {bg.type === 'gradient' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-500">{t("From")}</label>
                        <input
                          type="color"
                          value={bg.gradientFrom || '#1e3a8a'}
                          onChange={(e) => setActiveCanvas((p) => ({ ...p, background: { ...p.background, gradientFrom: e.target.value } }))}
                          className="w-full h-8 p-0.5 rounded border border-slate-300 cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500">{t("To")}</label>
                        <input
                          type="color"
                          value={bg.gradientTo || '#0f172a'}
                          onChange={(e) => setActiveCanvas((p) => ({ ...p, background: { ...p.background, gradientTo: e.target.value } }))}
                          className="w-full h-8 p-0.5 rounded border border-slate-300 cursor-pointer"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500">Angle ({bg.gradientAngle ?? 135}°)</label>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        value={bg.gradientAngle ?? 135}
                        onChange={(e) => setActiveCanvas((p) => ({ ...p, background: { ...p.background, gradientAngle: Number(e.target.value) } }))}
                        className="w-full"
                      />
                    </div>
                  </div>
                )}

                {bg.type === 'image' && (
                  <div>
                    <label className="block text-[11px] font-medium mb-1">{t("Background Image URL")}</label>
                    <input
                      type="text"
                      value={bg.imageUrl || ''}
                      onChange={(e) => setActiveCanvas((p) => ({ ...p, background: { ...p.background, imageUrl: e.target.value } }))}
                      placeholder={t("https://...")}
                      className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs"
                    />
                  </div>
                )}

                <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div>
                    <label className="block text-[10px] text-slate-500">{t("Border")}</label>
                    <input type="color" value={bg.borderColor || '#cbd5e1'} onChange={(e) => setActiveCanvas((p) => ({ ...p, background: { ...p.background, borderColor: e.target.value } }))} className="w-full h-7 rounded border border-slate-300 cursor-pointer" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">{t("Border px")}</label>
                    <input type="number" min={0} max={24} value={bg.borderWidth ?? 1} onChange={(e) => setActiveCanvas((p) => ({ ...p, background: { ...p.background, borderWidth: Number(e.target.value) } }))} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">{t("Radius px")}</label>
                    <input type="number" min={0} max={60} value={bg.borderRadius ?? 8} onChange={(e) => setActiveCanvas((p) => ({ ...p, background: { ...p.background, borderRadius: Number(e.target.value) } }))} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono" />
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Center Free-Position Canvas */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col bg-slate-200/70 dark:bg-slate-950">
          <div className="h-9 shrink-0 bg-white/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 px-3 flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-3">
              <span className="font-mono text-slate-600 dark:text-slate-300">
                {activeCanvas.widthPx} × {activeCanvas.heightPx} px ({dimW}×{dimH} {dimU})
              </span>
              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
                <span>{t("Grid")}</span>
              </label>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => setZoom((z) => Math.max(0.3, Number((z - 0.1).toFixed(2))))} className="p-1 rounded border border-slate-300 dark:border-slate-700 cursor-pointer"><FiZoomOut /></button>
              <span className="font-mono w-11 text-center">{Math.round(zoom * 100)}%</span>
              <button type="button" onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.1).toFixed(2))))} className="p-1 rounded border border-slate-300 dark:border-slate-700 cursor-pointer"><FiZoomIn /></button>
            </div>
          </div>

          <div
            className="flex-1 overflow-auto flex items-center justify-center p-8"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedId(null);
            }}
          >
            <div
              style={{
                width: `${activeCanvas.widthPx * zoom}px`,
                height: `${activeCanvas.heightPx * zoom}px`,
                position: 'relative',
              }}
            >
              <div
                style={{
                  width: `${activeCanvas.widthPx}px`,
                  height: `${activeCanvas.heightPx}px`,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                  backgroundColor: canvasBgColor,
                  background: canvasBgCss,
                  borderColor: bg.borderColor || '#cbd5e1',
                  borderWidth: bg.borderWidth ? `${bg.borderWidth}px` : undefined,
                  borderStyle: bg.borderWidth ? 'solid' : undefined,
                  borderRadius: `${bg.borderRadius ?? 8}px`,
                  position: 'relative',
                  overflow: 'hidden',
                  boxShadow: '0 20px 35px -12px rgba(15, 23, 42, 0.25)',
                }}
              >
                {showGrid && (
                  <div
                    className="pointer-events-none absolute inset-0 opacity-20"
                    style={{
                      backgroundImage: 'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
                      backgroundSize: '16px 16px',
                      zIndex: 0,
                    }}
                  />
                )}

                {[...activeCanvas.elements]
                  .filter((el) => el.visible !== false)
                  .sort((a, b) => Number(a.zIndex || 0) - Number(b.zIndex || 0))
                  .map((el) => {
                    const isSelected = el.id === selectedId;
                    return (
                      <div
                        key={el.id}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedId(el.id);
                          if (el.locked) return;
                          dragRef.current = {
                            id: el.id,
                            mode: 'move',
                            startX: e.clientX,
                            startY: e.clientY,
                            origX: el.x,
                            origY: el.y,
                            origW: el.width,
                            origH: el.height,
                          };
                        }}
                        style={{
                          position: 'absolute',
                          left: `${el.x}px`,
                          top: `${el.y}px`,
                          width: `${el.width}px`,
                          height: `${el.height}px`,
                          zIndex: Number(el.zIndex || 1),
                          opacity: el.opacity !== undefined ? el.opacity : 1,
                          transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                          cursor: el.locked ? 'not-allowed' : 'move',
                          outline: isSelected ? '2px solid #1e40af' : '1px dashed transparent',
                          outlineOffset: '1px',
                        }}
                      >
                        {renderLayeredElementContent(el, previewSample ? sampleReplacements : {})}

                        {isSelected && !el.locked && (
                          <div
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              dragRef.current = {
                                id: el.id,
                                mode: 'resize',
                                startX: e.clientX,
                                startY: e.clientY,
                                origX: el.x,
                                origY: el.y,
                                origW: el.width,
                                origH: el.height,
                              };
                            }}
                            style={{
                              position: 'absolute',
                              right: -5,
                              bottom: -5,
                              width: 10,
                              height: 10,
                              backgroundColor: '#1e40af',
                              border: '2px solid #ffffff',
                              borderRadius: '2px',
                              cursor: 'nwse-resize',
                              zIndex: 999,
                            }}
                          />
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </main>

        {/* Right Dock: Layers Order & Element Properties */}
        <aside className="w-full lg:w-80 shrink-0 bg-white dark:bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 flex flex-col min-h-0 max-h-72 lg:max-h-none">
          <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setRightTab('inspector')}
              className={`py-2.5 flex items-center justify-center gap-1.5 cursor-pointer border-b-2 ${rightTab === 'inspector' ? 'border-primary text-primary' : 'border-transparent text-slate-500'}`}
            >
              <FiSliders className="w-3.5 h-3.5" />
              <span>{t("Position & Style")}</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('layers')}
              className={`py-2.5 flex items-center justify-center gap-1.5 cursor-pointer border-b-2 ${rightTab === 'layers' ? 'border-primary text-primary' : 'border-transparent text-slate-500'}`}
            >
              <FiLayers className="w-3.5 h-3.5" />
              <span>Layers ({activeCanvas.elements.length})</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
            {rightTab === 'layers' ? (
              <div className="space-y-1.5">
                {sortedLayersDesc.length === 0 ? (
                  <p className="text-slate-400 text-center py-6">{t("No elements on this side yet.")}</p>
                ) : (
                  sortedLayersDesc.map((layer) => {
                    const active = layer.id === selectedId;
                    return (
                      <div
                        key={layer.id}
                        onClick={() => setSelectedId(layer.id)}
                        className={`p-2 rounded border flex items-center justify-between gap-2 cursor-pointer ${active ? 'border-primary bg-primary/5' : 'border-slate-200 dark:border-slate-700'}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold truncate">{layer.label}</div>
                          <div className="text-[10px] font-mono text-slate-500">
                            Z:{layer.zIndex} · ({layer.x},{layer.y}) · {layer.width}×{layer.height}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button type="button" onClick={() => reorderLayer(layer.id, 'front')} title={t("Bring to Front")} className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded cursor-pointer"><FiChevronsUp className="w-3 h-3" /></button>
                          <button type="button" onClick={() => reorderLayer(layer.id, 'forward')} title={t("Bring Forward")} className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded cursor-pointer"><FiArrowUp className="w-3 h-3" /></button>
                          <button type="button" onClick={() => reorderLayer(layer.id, 'backward')} title={t("Send Backward")} className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded cursor-pointer"><FiArrowDown className="w-3 h-3" /></button>
                          <button type="button" onClick={() => reorderLayer(layer.id, 'back')} title={t("Send to Back")} className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded cursor-pointer"><FiChevronsDown className="w-3 h-3" /></button>
                          <button type="button" onClick={() => updateElementById(layer.id, { visible: layer.visible === false })} title={t("Toggle Visibility")} className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded cursor-pointer">
                            {layer.visible === false ? <FiEyeOff className="w-3 h-3 text-slate-400" /> : <FiEye className="w-3 h-3" />}
                          </button>
                          <button type="button" onClick={() => updateElementById(layer.id, { locked: !layer.locked })} title={t("Lock/Unlock")} className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded cursor-pointer">
                            {layer.locked ? <FiLock className="w-3 h-3 text-secondary" /> : <FiUnlock className="w-3 h-3" />}
                          </button>
                          <button type="button" onClick={() => deleteLayer(layer.id)} title={t("Delete Layer")} className="p-1 hover:bg-secondary/10 text-secondary rounded cursor-pointer"><FiTrash2 className="w-3 h-3" /></button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : !selectedElement ? (
              <div className="p-4 text-center text-slate-500 space-y-2">
                <p>{t("Click any element on the canvas or switch to the Layers tab to edit its position, color, or stacking order.")}</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                  <input
                    type="text"
                    value={selectedElement.label}
                    onChange={(e) => updateSelectedElement({ label: e.target.value })}
                    className="font-semibold text-xs border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded px-2 py-1 flex-1 min-w-0"
                  />
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => duplicateLayer(selectedElement.id)} className="p-1.5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer" title={t("Duplicate")}><FiCopy className="w-3 h-3" /></button>
                    <button type="button" onClick={() => deleteLayer(selectedElement.id)} className="p-1.5 rounded border border-secondary/30 text-secondary cursor-pointer" title={t("Delete")}><FiTrash2 className="w-3 h-3" /></button>
                  </div>
                </div>

                {/* Layer Order Quick Buttons */}
                <div className="grid grid-cols-4 gap-1 text-[10px]">
                  <button type="button" onClick={() => reorderLayer(selectedElement.id, 'back')} className="py-1 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">{t("To Back")}</button>
                  <button type="button" onClick={() => reorderLayer(selectedElement.id, 'backward')} className="py-1 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">{t("Backward")}</button>
                  <button type="button" onClick={() => reorderLayer(selectedElement.id, 'forward')} className="py-1 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">{t("Forward")}</button>
                  <button type="button" onClick={() => reorderLayer(selectedElement.id, 'front')} className="py-1 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">{t("To Front")}</button>
                </div>

                {/* Independent Position & Geometry */}
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500">X (px)</label>
                    <input type="number" value={selectedElement.x} onChange={(e) => updateSelectedElement({ x: Number(e.target.value) })} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">Y (px)</label>
                    <input type="number" value={selectedElement.y} onChange={(e) => updateSelectedElement({ y: Number(e.target.value) })} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">{t("Z-Layer")}</label>
                    <input type="number" value={selectedElement.zIndex} onChange={(e) => updateSelectedElement({ zIndex: Number(e.target.value) })} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">{t("Width")}</label>
                    <input type="number" min={8} value={selectedElement.width} onChange={(e) => updateSelectedElement({ width: Number(e.target.value) })} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">{t("Height")}</label>
                    <input type="number" min={2} value={selectedElement.height} onChange={(e) => updateSelectedElement({ height: Number(e.target.value) })} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">Rotate (°)</label>
                    <input type="number" value={selectedElement.rotation ?? 0} onChange={(e) => updateSelectedElement({ rotation: Number(e.target.value) })} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono" />
                  </div>
                </div>

                {/* Text / Keyword Value */}
                {(selectedElement.type === 'text' || selectedElement.type === 'badge' || selectedElement.type === 'barcode' || selectedElement.type === 'signature') && (
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">{t("Content / DB Keywords")}</label>
                    <textarea
                      rows={3}
                      value={selectedElement.text || ''}
                      onChange={(e) => updateSelectedElement({ text: e.target.value })}
                      className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono"
                    />
                  </div>
                )}

                {(selectedElement.type === 'photo' || selectedElement.type === 'logo' || selectedElement.type === 'qr') && (
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">{t("Source URL / Keyword Tag")}</label>
                    <input
                      type="text"
                      value={selectedElement.src || ''}
                      onChange={(e) => updateSelectedElement({ src: e.target.value })}
                      className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono"
                    />
                  </div>
                )}

                {/* Typography */}
                {(selectedElement.type === 'text' || selectedElement.type === 'badge' || selectedElement.type === 'signature') && (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-500">{t("Font px")}</label>
                      <input type="number" min={6} max={96} value={selectedElement.fontSize ?? 12} onChange={(e) => updateSelectedElement({ fontSize: Number(e.target.value) })} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-1 text-xs font-mono" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500">{t("Weight")}</label>
                      <select value={selectedElement.fontWeight || '500'} onChange={(e) => updateSelectedElement({ fontWeight: e.target.value })} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-1.5 py-1 text-xs">
                        <option value="400">{t("Regular")}</option>
                        <option value="500">{t("Medium")}</option>
                        <option value="600">{t("Semi")}</option>
                        <option value="700">{t("Bold")}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500">{t("Align")}</label>
                      <select value={selectedElement.textAlign || 'left'} onChange={(e) => updateSelectedElement({ textAlign: e.target.value as any })} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-1.5 py-1 text-xs">
                        <option value="left">{t("Left")}</option>
                        <option value="center">{t("Center")}</option>
                        <option value="right">{t("Right")}</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Colors, Border & Opacity */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div>
                    <label className="block text-[10px] text-slate-500">{t("Foreground Color")}</label>
                    <input type="color" value={selectedElement.color || '#0f172a'} onChange={(e) => updateSelectedElement({ color: e.target.value })} className="w-full h-7 rounded border border-slate-300 cursor-pointer" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">{t("Fill / Background")}</label>
                    <div className="flex items-center gap-1">
                      <input type="color" value={selectedElement.backgroundColor && selectedElement.backgroundColor !== 'transparent' ? selectedElement.backgroundColor : '#ffffff'} onChange={(e) => updateSelectedElement({ backgroundColor: e.target.value })} className="w-full h-7 rounded border border-slate-300 cursor-pointer" />
                      <button type="button" onClick={() => updateSelectedElement({ backgroundColor: 'transparent' })} className="px-1.5 py-1 text-[10px] border border-slate-300 dark:border-slate-700 rounded cursor-pointer">{t("Clear")}</button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">{t("Border Color")}</label>
                    <input type="color" value={selectedElement.borderColor || '#cbd5e1'} onChange={(e) => updateSelectedElement({ borderColor: e.target.value })} className="w-full h-7 rounded border border-slate-300 cursor-pointer" />
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <div>
                      <label className="block text-[10px] text-slate-500">{t("Bdr px")}</label>
                      <input type="number" min={0} max={20} value={selectedElement.borderWidth ?? 0} onChange={(e) => updateSelectedElement({ borderWidth: Number(e.target.value) })} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-1.5 py-1 text-xs font-mono" />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500">{t("Rad px")}</label>
                      <input type="number" min={0} max={999} value={selectedElement.borderRadius ?? 0} onChange={(e) => updateSelectedElement({ borderRadius: Number(e.target.value) })} className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-1.5 py-1 text-xs font-mono" />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

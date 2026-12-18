'use client';
import React, { useContext, useEffect, useState } from 'react';
import { CustomField, useGetPuck } from '@puckeditor/core';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { useTenantTheme } from 'src/component/themes/TenantThemeContext';
import { calculateColorShades } from 'src/lib/utils/colors';
import { getApiSourceSpec, TENANT_API_DATA_SOURCES } from 'src/lib/themes/apiDataSources';
import { HOME_MODULE_LINK_CATALOG, HOME_MODULE_LINK_GROUPS } from 'src/lib/modules/homeModuleLinks';
import { isWebsiteDestinationAllowed } from 'src/lib/modules/homeModuleAccess';

export const API_ROUTE_OPTIONS = [
    { label: 'None (Static / Default)', value: '' },
    ...TENANT_API_DATA_SOURCES.map((s) => ({
        label: `${s.label} (/api/.../${s.endpoint})`,
        value: s.key,
    })),
    { label: 'Custom Endpoint Path', value: 'custom' },
];

function useSafeSelectedItemProps(): Record<string, any> | null {
    try {
        const getPuck = useGetPuck();
        const store = getPuck();
        return store?.selectedItem?.props || null;
    } catch {
        return null;
    }
}

function ColorPickerFieldInput({
    label,
    placeholder,
    value,
    onChange,
    readOnly,
}: {
    label: string;
    placeholder: string;
    value: any;
    onChange: (next: string) => void;
    readOnly?: boolean;
}) {
    const { designTokens } = useTenantTheme();
    const pShades = calculateColorShades(designTokens?.primaryColor, '#1e3a8a');
    const sShades = calculateColorShades(designTokens?.secondaryColor, '#0f172a');

    const safeVal = typeof value === 'string' ? value : '';
    const isHex = /^#[0-9a-fA-F]{6}$/.test(safeVal.trim());
    const pickerHex = isHex ? safeVal.trim() : pShades.base;

    const swatches: Array<{ label: string; token: string; preview: string }> = [
        { label: 'Default', token: '', preview: 'transparent' },
        { label: 'Primary', token: 'var(--primary)', preview: pShades.base },
        { label: 'Primary Light', token: 'var(--primary-light)', preview: pShades.light },
        { label: 'Primary Dark', token: 'var(--primary-dark)', preview: pShades.dark },
        { label: 'Secondary', token: 'var(--secondary)', preview: sShades.base },
        { label: 'Secondary Light', token: 'var(--secondary-light)', preview: sShades.light },
        { label: 'Secondary Dark', token: 'var(--secondary-dark)', preview: sShades.dark },
        {
            label: 'Primary Tint',
            token: 'color-mix(in srgb, var(--primary) 12%, transparent)',
            preview: `color-mix(in srgb, ${pShades.base} 18%, transparent)`,
        },
        {
            label: 'Secondary Tint',
            token: 'color-mix(in srgb, var(--secondary) 12%, transparent)',
            preview: `color-mix(in srgb, ${sShades.base} 18%, transparent)`,
        },
        { label: 'White', token: '#ffffff', preview: '#ffffff' },
        { label: 'Dark Slate', token: '#0f172a', preview: '#0f172a' },
    ];

    return (
        <div className="space-y-1.5">
            <span className="block text-[12px] font-medium text-slate-700">{label}</span>
            <div className="flex flex-wrap gap-1.5">
                {swatches.map((item) => {
                    const active = safeVal.trim() === item.token;
                    return (
                        <button
                            key={item.label}
                            type="button"
                            disabled={readOnly}
                            onClick={() => onChange(item.token)}
                            title={`${item.label} (${item.token || 'Inherit'})`}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium cursor-pointer transition-colors ${
                                active
                                    ? 'border-slate-900 bg-slate-900 text-white'
                                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                        >
                            <span
                                className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
                                style={{ background: item.preview }}
                            />
                            <span>{item.label}</span>
                        </button>
                    );
                })}
            </div>

            <div className="flex items-center gap-1.5">
                <input
                    type="color"
                    disabled={readOnly}
                    value={pickerHex}
                    onChange={(e) => onChange(e.target.value)}
                    className="w-7 h-7 rounded border border-slate-300 cursor-pointer bg-white p-0.5 shrink-0"
                    title="Custom color picker"
                />
                <input
                    type="text"
                    disabled={readOnly}
                    value={safeVal}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder}
                    className="flex-1 min-w-0 border border-slate-300 rounded px-2 py-1 text-[11px] font-mono bg-white text-slate-900"
                />
            </div>
        </div>
    );
}

export function createColorPickerField(label: string, placeholder = 'var(--primary)'): CustomField<string> {
    return {
        type: 'custom',
        label,
        render: ({ value, onChange, readOnly }: any) => (
            <ColorPickerFieldInput
                label={label}
                placeholder={placeholder}
                value={value}
                onChange={onChange}
                readOnly={readOnly}
            />
        ),
    };
}

function ThemeImagePickerFieldInput({
    label,
    placeholder,
    value,
    onChange,
    readOnly,
}: {
    label: string;
    placeholder: string;
    value: any;
    onChange: (next: string) => void;
    readOnly?: boolean;
}) {
    const { activeTheme, images = [] } = useTenantTheme();
    const [localAdded, setLocalAdded] = useState<any[]>([]);
    const [uploading, setUploading] = useState(false);
    const [uploadTitle, setUploadTitle] = useState('');
    const [uploadErr, setUploadErr] = useState('');

    useEffect(() => {
        setLocalAdded([]);
    }, [activeTheme?.id]);

    const combinedImages = React.useMemo(() => {
        const seen = new Set<string>();
        const merged: any[] = [];
        for (const item of [...localAdded, ...(Array.isArray(images) ? images : [])]) {
            const url = String(item?.image || '').trim();
            if (!url || seen.has(url)) continue;
            seen.add(url);
            merged.push(item);
        }
        return merged;
    }, [localAdded, images]);

    const safeVal = typeof value === 'string' ? value : '';
    const canUploadDeveloperAsset = Boolean(activeTheme?.id && Number(activeTheme?.creator_id || 0) === 0);

    const handleUpload = async (file: File) => {
        if (!activeTheme?.id) return;
        setUploading(true);
        setUploadErr('');
        try {
            const fd = new FormData();
            fd.append('file', file);
            fd.append('title', uploadTitle.trim() || file.name.replace(/\.[^.]+$/, ''));
            const res = await fetch(`/api/marketing/developer/themes/${activeTheme.id}/images`, {
                method: 'POST',
                body: fd,
            });
            const json = await res.json();
            if (!res.ok || !json?.success || !json.image?.image) {
                throw new Error(json?.error || 'Upload failed');
            }
            setLocalAdded((prev) => [json.image, ...prev]);
            setUploadTitle('');
            onChange(json.image.image);
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('theme-images-updated', { detail: json.image }));
            }
        } catch (err: any) {
            setUploadErr(err?.message || 'Image upload failed');
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-slate-700">{label}</span>
                {safeVal && !readOnly && (
                    <button
                        type="button"
                        onClick={() => onChange('')}
                        className="text-[10px] text-rose-600 hover:underline cursor-pointer"
                    >
                        Clear
                    </button>
                )}
            </div>

            {safeVal && (
                <div className="relative h-20 w-full rounded border border-slate-200 overflow-hidden bg-slate-100">
                    <img src={safeVal} alt={label} className="w-full h-full object-cover" />
                </div>
            )}

            <input
                type="text"
                disabled={readOnly}
                value={safeVal}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="w-full border border-slate-300 rounded px-2 py-1 text-[11px] font-mono bg-white text-slate-900"
            />

            {combinedImages.length > 0 && (
                <div className="space-y-1">
                    <span className="block text-[10px] uppercase tracking-wider font-semibold text-slate-500">
                        Theme Image Library ({combinedImages.length})
                    </span>
                    <div className="grid grid-cols-4 gap-1.5 max-h-28 overflow-y-auto p-1 rounded border border-slate-200 bg-slate-50">
                        {combinedImages.map((img: any) => {
                            const selected = safeVal.trim() === String(img.image || '').trim();
                            return (
                                <button
                                    key={img.id || img.image_id || img.image}
                                    type="button"
                                    disabled={readOnly}
                                    onClick={() => onChange(img.image)}
                                    title={img.title || 'Select theme image'}
                                    className={`relative aspect-square rounded overflow-hidden border cursor-pointer ${
                                        selected ? 'border-slate-900 ring-2 ring-slate-900' : 'border-slate-300 hover:border-slate-500'
                                    }`}
                                >
                                    <img src={img.image} alt={img.title || ''} className="w-full h-full object-cover" />
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {canUploadDeveloperAsset && !readOnly && (
                <div className="p-2 rounded border border-dashed border-slate-300 bg-slate-50 space-y-1.5">
                    <input
                        type="text"
                        value={uploadTitle}
                        onChange={(e) => setUploadTitle(e.target.value)}
                        placeholder="Optional image title..."
                        className="w-full border border-slate-300 rounded px-2 py-1 text-[11px] bg-white text-slate-900"
                    />
                    <label className="block w-full text-center py-1 px-2 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-medium cursor-pointer">
                        {uploading ? 'Uploading to Cloudinary...' : '+ Upload Theme Image'}
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                            className="hidden"
                            disabled={uploading}
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleUpload(file);
                                e.target.value = '';
                            }}
                        />
                    </label>
                    {uploadErr && <p className="text-[10px] text-rose-600">{uploadErr}</p>}
                </div>
            )}
        </div>
    );
}

export function createThemeImagePickerField(
    label: string,
    placeholder = 'https://... or pick from Theme Images'
): CustomField<string> {
    return {
        type: 'custom',
        label,
        render: ({ value, onChange, readOnly }: any) => (
            <ThemeImagePickerFieldInput
                label={label}
                placeholder={placeholder}
                value={value}
                onChange={onChange}
                readOnly={readOnly}
            />
        ),
    };
}

function ApiFieldPickerInput({
    label,
    sourcePropKey,
    placeholder,
    wrapAsToken,
    value,
    onChange,
    readOnly,
}: {
    label: string;
    sourcePropKey: string;
    placeholder: string;
    wrapAsToken?: boolean;
    value: any;
    onChange: (next: string) => void;
    readOnly?: boolean;
}) {
    const selectedProps = useSafeSelectedItemProps();
    const rawSourceKey = String(selectedProps?.[sourcePropKey] || '').trim();
    const spec = getApiSourceSpec(rawSourceKey);
    const availableFields = spec?.availableFields || [];
    const safeVal = typeof value === 'string' ? value : '';

    return (
        <div className="space-y-1.5">
            <span className="block text-[12px] font-medium text-slate-700">{label}</span>
            {availableFields.length > 0 && (
                <div className="space-y-1">
                    <select
                        disabled={readOnly}
                        value={availableFields.includes(safeVal) ? safeVal : ''}
                        onChange={(e) => {
                            if (e.target.value) {
                                onChange(wrapAsToken ? `{{${e.target.value}}}` : e.target.value);
                            }
                        }}
                        className="w-full border border-slate-300 rounded px-2 py-1 text-[11px] bg-white text-slate-900 font-mono"
                    >
                        <option value="">-- Pick field from {spec?.key} --</option>
                        {availableFields.map((f) => (
                            <option key={f} value={f}>{f}</option>
                        ))}
                    </select>
                    <div className="flex flex-wrap gap-1">
                        {availableFields.slice(0, 8).map((f) => (
                            <button
                                key={f}
                                type="button"
                                disabled={readOnly}
                                onClick={() => onChange(wrapAsToken ? `{{${f}}}` : f)}
                                className={`px-1.5 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                                    safeVal === f || safeVal === `{{${f}}}`
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                                }`}
                            >
                                {f}
                            </button>
                        ))}
                    </div>
                </div>
            )}
            <input
                type="text"
                disabled={readOnly}
                value={safeVal}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="w-full border border-slate-300 rounded px-2 py-1 text-[11px] font-mono bg-white text-slate-900"
            />
        </div>
    );
}

export function createApiFieldPickerField(
    label: string,
    sourcePropKey = 'sourceKey',
    placeholder = 'field_name or {{field}}',
    wrapAsToken = false
): CustomField<string> {
    return {
        type: 'custom',
        label,
        render: ({ value, onChange, readOnly }: any) => (
            <ApiFieldPickerInput
                label={label}
                sourcePropKey={sourcePropKey}
                placeholder={placeholder}
                wrapAsToken={wrapAsToken}
                value={value}
                onChange={onChange}
                readOnly={readOnly}
            />
        ),
    };
}

function HomeModulePathFieldInput({
    label,
    placeholder,
    value,
    onChange,
    readOnly,
}: {
    label: string;
    placeholder: string;
    value: any;
    onChange: (next: string) => void;
    readOnly?: boolean;
}) {
    const websiteCtx = useContext<any>(TenantWebsiteContext);
    const website = websiteCtx?.website || null;
    const tenantSlug = websiteCtx?.slug || website?.slug || website?.subdomain || '';
    const safeVal = typeof value === 'string' ? value : '';
    const matched = HOME_MODULE_LINK_CATALOG.find((item) => item.path === safeVal.trim());
    const isRestrictedInPkg = Boolean(
        website && safeVal.trim() && !isWebsiteDestinationAllowed(safeVal.trim(), website, tenantSlug)
    );

    return (
        <div className="space-y-1.5">
            <span className="block text-[12px] font-medium text-slate-700">{label}</span>
            <select
                disabled={readOnly}
                value={matched ? matched.path : ''}
                onChange={(e) => {
                    if (e.target.value) onChange(e.target.value);
                }}
                className="w-full border border-slate-300 rounded px-2 py-1 text-[11px] bg-white text-slate-900"
            >
                <option value="">-- Select Home Module / Portal Path --</option>
                {HOME_MODULE_LINK_GROUPS.map((grp) => (
                    <optgroup key={grp.category} label={grp.category}>
                        {grp.items.map((item) => {
                            const allowed = !website || isWebsiteDestinationAllowed(item.path, website, tenantSlug);
                            return (
                                <option key={item.path} value={item.path}>
                                    {item.label} ({item.path}){allowed ? '' : ' [Not in package]'}
                                </option>
                            );
                        })}
                    </optgroup>
                ))}
            </select>
            <input
                type="text"
                disabled={readOnly}
                value={safeVal}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="w-full border border-slate-300 rounded px-2 py-1 text-[11px] font-mono bg-white text-slate-900"
            />
            {isRestrictedInPkg && (
                <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                    Not included in this website&apos;s package — hidden automatically when rendered.
                </p>
            )}
        </div>
    );
}

export function createHomeModulePathField(
    label = 'Home Module / Path / URL',
    placeholder = '/notices or https://...'
): CustomField<string> {
    return {
        type: 'custom',
        label,
        render: ({ value, onChange, readOnly }: any) => (
            <HomeModulePathFieldInput
                label={label}
                placeholder={placeholder}
                value={value}
                onChange={onChange}
                readOnly={readOnly}
            />
        ),
    };
}

function HomeModuleMultiLinksFieldInput({
    label,
    value,
    onChange,
    readOnly,
}: {
    label: string;
    value: any;
    onChange: (next: string) => void;
    readOnly?: boolean;
}) {
    const websiteCtx = useContext<any>(TenantWebsiteContext);
    const website = websiteCtx?.website || null;
    const tenantSlug = websiteCtx?.slug || website?.slug || website?.subdomain || '';
    const safeVal = typeof value === 'string' ? value : '';
    const [selectedPath, setSelectedPath] = useState<string>('');

    const appendModuleLink = (pathToAdd: string) => {
        const mod = HOME_MODULE_LINK_CATALOG.find((m) => m.path === pathToAdd);
        if (!mod) return;
        const line = `${mod.label}|${mod.path}`;
        const existingLines = safeVal
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);
        if (existingLines.some((l) => l.split('|')[1]?.trim().toLowerCase() === mod.path.toLowerCase())) {
            return;
        }
        const nextVal = existingLines.length > 0 ? `${existingLines.join('\n')}\n${line}` : line;
        onChange(nextVal);
        setSelectedPath('');
    };

    return (
        <div className="space-y-1.5">
            <span className="block text-[12px] font-medium text-slate-700">{label}</span>
            <textarea
                rows={5}
                disabled={readOnly}
                value={safeVal}
                onChange={(e) => onChange(e.target.value)}
                placeholder={'Label|/path\nNotices|/notices\nAdmission|/admission'}
                className="w-full border border-slate-300 rounded px-2 py-1.5 text-[11px] font-mono bg-white text-slate-900"
            />
            {!readOnly && (
                <div className="flex items-center gap-1">
                    <select
                        value={selectedPath}
                        onChange={(e) => setSelectedPath(e.target.value)}
                        className="flex-1 min-w-0 border border-slate-300 rounded px-2 py-1 text-[11px] bg-white text-slate-900"
                    >
                        <option value="">+ Add Home Module Link...</option>
                        {HOME_MODULE_LINK_GROUPS.map((grp) => (
                            <optgroup key={grp.category} label={grp.category}>
                                {grp.items.map((item) => {
                                    const allowed = !website || isWebsiteDestinationAllowed(item.path, website, tenantSlug);
                                    return (
                                        <option key={item.path} value={item.path}>
                                            {item.label} ({item.path}){allowed ? '' : ' [Not in package]'}
                                        </option>
                                    );
                                })}
                            </optgroup>
                        ))}
                    </select>
                    <button
                        type="button"
                        disabled={!selectedPath}
                        onClick={() => appendModuleLink(selectedPath)}
                        className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-[10px] font-semibold cursor-pointer shrink-0"
                    >
                        Add
                    </button>
                </div>
            )}
            <p className="text-[10px] text-slate-500">
                Package-restricted module links are hidden automatically when rendered.
            </p>
        </div>
    );
}

export function createHomeModuleMultiLinksField(
    label = 'Links (one per line: Label|/path)'
): CustomField<string> {
    return {
        type: 'custom',
        label,
        render: ({ value, onChange, readOnly }: any) => (
            <HomeModuleMultiLinksFieldInput
                label={label}
                value={value}
                onChange={onChange}
                readOnly={readOnly}
            />
        ),
    };
}

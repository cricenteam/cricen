'use client';
import React from 'react';
import { CustomField } from '@puckeditor/core';
import { useTenantTheme } from 'src/component/themes/TenantThemeContext';
import { calculateColorShades } from 'src/lib/utils/colors';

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

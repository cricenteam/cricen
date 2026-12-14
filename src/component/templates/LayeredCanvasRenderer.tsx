'use client';
import React from 'react';
import {
  LayeredCanvasData,
  LayeredCanvasElement,
} from 'src/lib/templates/layeredCanvas';
import { generateQrMatrix } from 'src/lib/templates/qrGenerator';

export function interpolateLayeredText(text: any, replacements?: Record<string, any>): string {
  if (text === null || text === undefined) return '';
  let str = String(text);
  if (!replacements) return str;
  for (const [rawKey, rawVal] of Object.entries(replacements)) {
    const cleanVal = rawVal === null || rawVal === undefined ? '' : String(rawVal);
    const keyWithBraces = rawKey.startsWith('{{') ? rawKey : `{{${rawKey}}}`;
    const escaped = keyWithBraces.replace(/([{}])/g, '\\$1');
    str = str.replace(new RegExp(escaped, 'g'), cleanVal);
  }
  return str;
}

function isRenderableUrl(src?: string): boolean {
  if (!src) return false;
  const clean = String(src).trim();
  if (!clean || clean.includes('{{')) return false;
  return (
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.startsWith('/') ||
    clean.startsWith('data:image/')
  );
}

function buildBarcodeBars(seedText: string): Array<{ x: number; w: number }> {
  const str = String(seedText || '*ID2026*');
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 0;
  bars.push({ x: cursor, w: 2 });
  cursor += 3;
  bars.push({ x: cursor, w: 1 });
  cursor += 3;
  for (let i = 0; i < str.length && cursor < 180; i++) {
    const code = str.charCodeAt(i);
    const w1 = (code % 2) + 1;
    const g1 = ((code >> 1) % 2) + 1;
    const w2 = ((code >> 2) % 3) + 1;
    const g2 = ((code >> 4) % 2) + 1;
    bars.push({ x: cursor, w: w1 });
    cursor += w1 + g1;
    bars.push({ x: cursor, w: w2 });
    cursor += w2 + g2;
  }
  bars.push({ x: cursor, w: 1 });
  cursor += 2;
  bars.push({ x: cursor, w: 2 });
  return bars;
}

export function renderLayeredElementContent(
  el: LayeredCanvasElement,
  replacements: Record<string, any> = {}
) {
  const fontStack =
    el.fontFamily === 'serif'
      ? 'Georgia, Cambria, "Times New Roman", serif'
      : el.fontFamily === 'mono'
        ? 'ui-monospace, SFMono-Regular, Menlo, monospace'
        : 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  if (el.type === 'shape') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: el.backgroundColor || '#1e3a8a',
          borderColor: el.borderColor || 'transparent',
          borderWidth: el.borderWidth ? `${el.borderWidth}px` : undefined,
          borderStyle: el.borderWidth ? 'solid' : undefined,
          borderRadius: el.shapeKind === 'circle' ? '9999px' : `${el.borderRadius ?? 0}px`,
        }}
      />
    );
  }

  if (el.type === 'divider') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: el.backgroundColor || el.color || '#cbd5e1',
          borderRadius: '9999px',
        }}
      />
    );
  }

  if (el.type === 'photo' || el.type === 'logo') {
    const resolvedSrc = interpolateLayeredText(el.src || '', replacements);
    const ok = isRenderableUrl(resolvedSrc);
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: el.backgroundColor || '#f1f5f9',
          borderColor: el.borderColor || '#cbd5e1',
          borderWidth: el.borderWidth ? `${el.borderWidth}px` : '1px',
          borderStyle: 'solid',
          borderRadius: `${el.borderRadius ?? 6}px`,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {ok ? (
          <img
            src={resolvedSrc}
            alt={el.label}
            style={{
              width: '100%',
              height: '100%',
              objectFit: el.type === 'logo' ? 'contain' : 'cover',
              display: 'block',
            }}
          />
        ) : (
          <span
            style={{
              fontSize: Math.max(9, Math.round((el.width || 48) / 5)),
              fontWeight: 700,
              color: el.color || '#64748b',
            }}
          >
            {el.type === 'logo' ? 'LOGO' : 'PHOTO'}
          </span>
        )}
      </div>
    );
  }

  if (el.type === 'qr') {
    const val = interpolateLayeredText(el.src || el.text || 'VERIFY', replacements) || 'VERIFY';
    const matrix = generateQrMatrix(val);
    const size = matrix.length;
    const fg = el.color || '#0f172a';
    const bg = el.backgroundColor || '#ffffff';
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: bg,
          padding: '3px',
          borderRadius: `${el.borderRadius ?? 4}px`,
          border: el.borderWidth ? `${el.borderWidth}px solid ${el.borderColor || '#e2e8f0'}` : undefined,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <svg viewBox={`0 0 ${size} ${size}`} style={{ width: '100%', height: '100%' }} shapeRendering="crispEdges">
          <rect x={0} y={0} width={size} height={size} fill={bg} />
          {matrix.map((row, r) =>
            row.map((dark, c) => (dark ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill={fg} /> : null))
          )}
        </svg>
      </div>
    );
  }

  if (el.type === 'barcode') {
    const val = interpolateLayeredText(el.text || el.src || '*ID2026*', replacements) || '*ID2026*';
    const bars = buildBarcodeBars(val);
    const maxW = Math.max(120, (bars[bars.length - 1]?.x || 100) + 6);
    const fg = el.color || '#0f172a';
    const bg = el.backgroundColor || '#ffffff';
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: bg,
          padding: '2px 4px',
          borderRadius: `${el.borderRadius ?? 3}px`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <svg viewBox={`0 0 ${maxW} 24`} preserveAspectRatio="none" style={{ width: '100%', height: '72%' }}>
          {bars.map((b, i) => (
            <rect key={i} x={b.x} y={0} width={b.w} height={24} fill={fg} />
          ))}
        </svg>
        <span style={{ fontSize: '7px', fontFamily: 'monospace', color: fg, lineHeight: 1, marginTop: '1px' }}>
          {val}
        </span>
      </div>
    );
  }

  if (el.type === 'signature') {
    const title = interpolateLayeredText(el.text || 'Authorized Signatory', replacements);
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            width: '90%',
            borderBottom: `1.5px solid ${el.color || '#334155'}`,
            marginBottom: '3px',
          }}
        />
        <span
          style={{
            fontSize: `${el.fontSize || 9}px`,
            fontWeight: el.fontWeight || '600',
            color: el.color || '#334155',
            fontFamily: fontStack,
            textAlign: 'center',
          }}
        >
          {title}
        </span>
      </div>
    );
  }

  // 'text' or 'badge'
  const resolvedText = interpolateLayeredText(el.text || el.label || '', replacements);
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: el.backgroundColor || 'transparent',
        borderColor: el.borderColor || 'transparent',
        borderWidth: el.borderWidth ? `${el.borderWidth}px` : undefined,
        borderStyle: el.borderWidth ? 'solid' : undefined,
        borderRadius: `${el.borderRadius ?? 0}px`,
        color: el.color || '#0f172a',
        fontSize: `${el.fontSize || 12}px`,
        fontWeight: el.fontWeight || '500',
        fontFamily: fontStack,
        textAlign: el.textAlign || 'left',
        display: 'flex',
        alignItems: 'center',
        justifyContent:
          el.textAlign === 'center' ? 'center' : el.textAlign === 'right' ? 'flex-end' : 'flex-start',
        whiteSpace: 'pre-wrap',
        lineHeight: 1.25,
        padding: el.type === 'badge' ? '2px 8px' : '1px 2px',
        overflow: 'hidden',
      }}
    >
      {resolvedText}
    </div>
  );
}

export default function LayeredCanvasRenderer({
  canvasData,
  replacements = {},
  className = '',
  style,
}: {
  canvasData: LayeredCanvasData;
  replacements?: Record<string, any>;
  className?: string;
  style?: React.CSSProperties;
}) {
  const bg = canvasData.background || { type: 'solid', color: '#ffffff', gradientFrom: '#1e3a8a', gradientTo: '#0f172a', gradientAngle: 135 };
  let backgroundCss: string | undefined;
  let backgroundColor: string | undefined = bg.color || '#ffffff';

  if (bg.type === 'gradient') {
    backgroundCss = `linear-gradient(${bg.gradientAngle ?? 135}deg, ${bg.gradientFrom || '#1e3a8a'}, ${bg.gradientTo || '#0f172a'})`;
    backgroundColor = undefined;
  } else if (bg.type === 'image' && bg.imageUrl) {
    backgroundCss = `url("${bg.imageUrl}") center / cover no-repeat`;
  }

  const orderedElements = [...(canvasData.elements || [])]
    .filter((el) => el.visible !== false)
    .sort((a, b) => Number(a.zIndex || 0) - Number(b.zIndex || 0));

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      style={{
        width: `${canvasData.widthPx}px`,
        height: `${canvasData.heightPx}px`,
        backgroundColor,
        background: backgroundCss,
        borderColor: bg.borderColor || '#cbd5e1',
        borderWidth: bg.borderWidth ? `${bg.borderWidth}px` : undefined,
        borderStyle: bg.borderWidth ? 'solid' : undefined,
        borderRadius: `${bg.borderRadius ?? 8}px`,
        ...style,
      }}
    >
      {orderedElements.map((el) => (
        <div
          key={el.id}
          style={{
            position: 'absolute',
            left: `${el.x}px`,
            top: `${el.y}px`,
            width: `${el.width}px`,
            height: `${el.height}px`,
            zIndex: Number(el.zIndex || 1),
            opacity: el.opacity !== undefined ? el.opacity : 1,
            transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
          }}
        >
          {renderLayeredElementContent(el, replacements)}
        </div>
      ))}
    </div>
  );
}

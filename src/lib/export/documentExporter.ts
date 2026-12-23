import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

let colorResolverCtx: CanvasRenderingContext2D | null = null;

function resolveCssColorToRgb(value: string): string {
  if (!value || typeof window === 'undefined') return value;
  const lower = value.toLowerCase();
  if (
    !lower.includes('oklch') &&
    !lower.includes('oklab') &&
    !lower.includes('color-mix') &&
    !lower.includes('lab(') &&
    !lower.includes('lch(')
  ) {
    return value;
  }
  try {
    if (!colorResolverCtx) {
      const c = document.createElement('canvas');
      c.width = 1;
      c.height = 1;
      colorResolverCtx = c.getContext('2d', { willReadFrequently: true });
    }
    if (!colorResolverCtx) return value;
    colorResolverCtx.clearRect(0, 0, 1, 1);
    colorResolverCtx.fillStyle = '#000000';
    colorResolverCtx.fillStyle = value;
    const normalized = colorResolverCtx.fillStyle;
    if (normalized && !normalized.includes('oklch') && !normalized.includes('oklab')) {
      return normalized;
    }
    colorResolverCtx.fillRect(0, 0, 1, 1);
    const data = colorResolverCtx.getImageData(0, 0, 1, 1).data;
    const a = Number((data[3] / 255).toFixed(3));
    return `rgba(${data[0]}, ${data[1]}, ${data[2]}, ${a})`;
  } catch {
    return 'transparent';
  }
}

async function inlineExternalImages(root: HTMLElement): Promise<Array<{ img: HTMLImageElement; prevSrc: string }>> {
  const restored: Array<{ img: HTMLImageElement; prevSrc: string }> = [];
  if (typeof window === 'undefined') return restored;

  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (img) => {
      const src = img.getAttribute('src') || '';
      if (!src || src.startsWith('data:') || src.startsWith('blob:')) return;
      try {
        const resolved = new URL(src, window.location.origin);
        if (resolved.origin === window.location.origin) return;
        const res = await fetch(resolved.href, { mode: 'cors', credentials: 'omit' });
        if (!res.ok) return;
        const blob = await res.blob();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result || ''));
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (dataUrl) {
          restored.push({ img, prevSrc: src });
          img.src = dataUrl;
        }
      } catch {
        // Leave original src; html2canvas with allowTaint:false handles graceful skip without SecurityError
      }
    })
  );
  return restored;
}

function sanitizeClonedDocumentForCanvas(clonedDoc: Document) {
  const view = clonedDoc.defaultView || window;
  if (!view) return;
  const propsToFix = [
    'color',
    'background-color',
    'border-top-color',
    'border-right-color',
    'border-bottom-color',
    'border-left-color',
    'outline-color',
    'fill',
    'stroke',
  ];

  // Replace oklch/oklab rules inside stylesheets where possible or inline computed rgb colors
  const allEls = clonedDoc.querySelectorAll('*');
  allEls.forEach((node) => {
    const el = node as HTMLElement;
    if (!el.style) return;
    try {
      const cs = view.getComputedStyle(el);
      for (const prop of propsToFix) {
        const val = cs.getPropertyValue(prop);
        if (val && (val.includes('oklch') || val.includes('oklab') || val.includes('color-mix') || val.includes('lch(') || val.includes('lab('))) {
          el.style.setProperty(prop, resolveCssColorToRgb(val), 'important');
        }
      }
      const bgImg = cs.getPropertyValue('background-image');
      if (bgImg && (bgImg.includes('oklch') || bgImg.includes('oklab') || bgImg.includes('color-mix'))) {
        el.style.setProperty('background-image', 'none', 'important');
      }
      const boxShadow = cs.getPropertyValue('box-shadow');
      if (boxShadow && (boxShadow.includes('oklch') || boxShadow.includes('oklab') || boxShadow.includes('color-mix'))) {
        el.style.setProperty('box-shadow', 'none', 'important');
      }
    } catch {}
  });
}

function resolveDimensionsMm(el: HTMLElement, options: any = {}) {
  const unit = String(options.unit || options.dimensionUnit || 'mm').toLowerCase();
  const rawW = Number(options.widthMm ?? options.cardWidthMm ?? 0);
  const rawH = Number(options.heightMm ?? options.cardHeightMm ?? 0);
  const factor = unit === 'in' ? 25.4 : unit === 'px' ? 0.264583 : 1;

  const rect = el.getBoundingClientRect();
  const fallbackW = Math.max(40, (rect.width || 325) * 0.264583);
  const fallbackH = Math.max(30, (rect.height || 204) * 0.264583);

  const widthMm = rawW > 0 ? rawW * factor : fallbackW;
  const heightMm = rawH > 0 ? rawH * factor : fallbackH;
  return { widthMm, heightMm, isLandscape: widthMm >= heightMm };
}

async function captureElementCanvas(element: HTMLElement, scale = 3): Promise<HTMLCanvasElement> {
  const restored = await inlineExternalImages(element);
  try {
    return await html2canvas(element, {
      scale,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      logging: false,
      imageTimeout: 15000,
      onclone: (clonedDoc) => sanitizeClonedDocumentForCanvas(clonedDoc),
    });
  } finally {
    for (const item of restored) {
      item.img.src = item.prevSrc;
    }
  }
}

export async function exportElementAsJpeg(element: HTMLElement | null, filename = 'document', scale = 3): Promise<string> {
  if (!element) throw new Error('Target element is required for JPEG export.');

  const canvas = await captureElementCanvas(element, scale);
  const imgData = canvas.toDataURL('image/jpeg', 0.95);
  const link = document.createElement('a');
  link.download = `${filename}.jpeg`;
  link.href = imgData;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return imgData;
}

export async function exportElementAsPdf(element: HTMLElement | null, filename = 'document', options: any = {}): Promise<jsPDF> {
  if (!element) throw new Error('Target element is required for PDF export.');

  const scale = Math.max(2, Number(options.scale || 3));
  const canvas = await captureElementCanvas(element, scale);
  const imgData = canvas.toDataURL('image/png', 1.0);
  const { widthMm, heightMm, isLandscape } = resolveDimensionsMm(element, options);

  const canvasAspect = canvas.width / Math.max(1, canvas.height);
  const pageAspect = widthMm / Math.max(0.01, heightMm);
  let drawW = widthMm;
  let drawH = heightMm;
  let offsetX = 0;
  let offsetY = 0;
  if (Math.abs(canvasAspect - pageAspect) > 0.015) {
    if (canvasAspect > pageAspect) {
      drawH = widthMm / canvasAspect;
      offsetY = (heightMm - drawH) / 2;
    } else {
      drawW = heightMm * canvasAspect;
      offsetX = (widthMm - drawW) / 2;
    }
  }

  const pdf = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: [widthMm, heightMm],
    compress: true,
  });

  pdf.addImage(imgData, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');
  pdf.save(`${filename}.pdf`);
  return pdf;
}

export async function exportMultipleCardsAsPdf(elements: HTMLElement[] = [], filename = 'batch_id_cards', options: any = {}): Promise<void> {
  const validElements = (elements || []).filter(Boolean);
  if (validElements.length === 0) throw new Error('No elements provided for batch PDF export.');

  const scale = Math.max(2, Number(options.scale || 3));
  let pdf: jsPDF | null = null;

  for (let i = 0; i < validElements.length; i++) {
    const el = validElements[i];
    const canvas = await captureElementCanvas(el, scale);
    const imgData = canvas.toDataURL('image/png', 1.0);
    const { widthMm, heightMm, isLandscape } = resolveDimensionsMm(el, options);

    const canvasAspect = canvas.width / Math.max(1, canvas.height);
    const pageAspect = widthMm / Math.max(0.01, heightMm);
    let drawW = widthMm;
    let drawH = heightMm;
    let offsetX = 0;
    let offsetY = 0;
    if (Math.abs(canvasAspect - pageAspect) > 0.015) {
      if (canvasAspect > pageAspect) {
        drawH = widthMm / canvasAspect;
        offsetY = (heightMm - drawH) / 2;
      } else {
        drawW = heightMm * canvasAspect;
        offsetX = (widthMm - drawW) / 2;
      }
    }

    if (i === 0) {
      pdf = new jsPDF({
        orientation: isLandscape ? 'landscape' : 'portrait',
        unit: 'mm',
        format: [widthMm, heightMm],
        compress: true,
      });
      pdf.addImage(imgData, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');
    } else if (pdf) {
      pdf.addPage([widthMm, heightMm], isLandscape ? 'landscape' : 'portrait');
      pdf.addImage(imgData, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');
    }
  }

  if (pdf) {
    pdf.save(`${filename}.pdf`);
  }
}

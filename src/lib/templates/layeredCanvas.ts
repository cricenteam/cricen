import { getDefaultMergeTagsForTask } from './mergeTags';
import { isIdCardTaskKey, toCardPixels } from './idCardPuckStarter';

export type LayeredElementType =
  | 'text'
  | 'photo'
  | 'logo'
  | 'qr'
  | 'barcode'
  | 'badge'
  | 'shape'
  | 'divider'
  | 'signature';

export interface LayeredBackground {
  type: 'solid' | 'gradient' | 'image';
  color: string;
  gradientFrom: string;
  gradientTo: string;
  gradientAngle: number;
  imageUrl?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
}

export interface LayeredCanvasElement {
  id: string;
  type: LayeredElementType;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  opacity?: number;
  rotation?: number;
  visible?: boolean;
  locked?: boolean;
  text?: string;
  src?: string;
  fontSize?: number;
  fontWeight?: string;
  fontFamily?: string;
  textAlign?: 'left' | 'center' | 'right';
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  shapeKind?: 'rect' | 'circle';
}

export interface LayeredCanvasData {
  mode: 'layered';
  widthPx: number;
  heightPx: number;
  background: LayeredBackground;
  elements: LayeredCanvasElement[];
}

export function isLayeredCanvasData(raw: any): raw is LayeredCanvasData {
  if (!raw) return false;
  let obj = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return false;
    }
  }
  return Boolean(obj && typeof obj === 'object' && obj.mode === 'layered' && Array.isArray(obj.elements));
}

export function normalizeLayeredCanvasData(
  raw: any,
  taskKey: string = 'student_id_card',
  side: 'front' | 'back' = 'front',
  dimW?: number,
  dimH?: number,
  dimU?: string
): LayeredCanvasData {
  let obj = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      obj = null;
    }
  }
  if (obj && typeof obj === 'object' && obj.mode === 'layered' && Array.isArray(obj.elements)) {
    const fallbackPx = toCardPixels(dimW || 86, dimH || 54, dimU || 'mm');
    return {
      mode: 'layered',
      widthPx: Number(obj.widthPx) || fallbackPx.pxW,
      heightPx: Number(obj.heightPx) || fallbackPx.pxH,
      background: {
        type: obj.background?.type || 'solid',
        color: obj.background?.color || '#ffffff',
        gradientFrom: obj.background?.gradientFrom || '#0f172a',
        gradientTo: obj.background?.gradientTo || '#1e40af',
        gradientAngle: Number(obj.background?.gradientAngle ?? 135),
        imageUrl: obj.background?.imageUrl || '',
        borderColor: obj.background?.borderColor || '#cbd5e1',
        borderWidth: Number(obj.background?.borderWidth ?? 1),
        borderRadius: Number(obj.background?.borderRadius ?? 8),
      },
      elements: obj.elements.map((el: any, idx: number) => ({
        ...el,
        id: String(el.id || `el-${idx + 1}`),
        type: el.type || 'text',
        label: el.label || `Layer ${idx + 1}`,
        x: Number(el.x ?? 10),
        y: Number(el.y ?? 10),
        width: Math.max(8, Number(el.width ?? 100)),
        height: Math.max(4, Number(el.height ?? 24)),
        zIndex: Number(el.zIndex ?? idx + 1),
        opacity: el.opacity !== undefined ? Number(el.opacity) : 1,
        rotation: Number(el.rotation ?? 0),
        visible: el.visible !== false,
        locked: Boolean(el.locked),
      })),
    };
  }
  return buildDefaultLayeredCanvas(taskKey, side, dimW, dimH, dimU);
}

export function buildDefaultLayeredCanvas(
  taskKey: string = 'student_id_card',
  side: 'front' | 'back' = 'front',
  dimW?: number,
  dimH?: number,
  dimU?: string
): LayeredCanvasData {
  const isIdCard = isIdCardTaskKey(taskKey);
  const k = String(taskKey || '').toLowerCase();
  const isCert = k.includes('certificate') || k.includes('tc') || k.includes('testimonial');

  if (isIdCard) {
    const isPortrait = k.includes('student') && (!dimW || !dimH || dimH > dimW);
    const wMm = dimW || (isPortrait ? 54 : 86);
    const hMm = dimH || (isPortrait ? 86 : 54);
    const { pxW, pxH } = toCardPixels(wMm, hMm, dimU || 'mm');

    const nameTag = k.includes('teacher')
      ? '{{teacher_name}}'
      : k.includes('officer')
        ? '{{officer_name}}'
        : k.includes('club')
          ? '{{member_name}}'
          : k.includes('developer')
            ? '{{developer_name}}'
            : '{{student_name}}';
    const photoTag = k.includes('teacher')
      ? '{{teacher_photo}}'
      : k.includes('officer')
        ? '{{officer_photo}}'
        : k.includes('club')
          ? '{{member_photo}}'
          : k.includes('developer')
            ? '{{developer_photo}}'
            : '{{student_photo}}';
    const subTag = k.includes('teacher')
      ? '{{designation}} • {{department}}'
      : k.includes('officer')
        ? '{{designation}} • {{department}}'
        : k.includes('club')
          ? '{{club_name}} • {{club_role}}'
          : k.includes('developer')
            ? '{{role_name}} • {{designation}}'
            : 'Class: {{class_name}} | Roll: {{roll_no}}';

    if (side === 'back') {
      return {
        mode: 'layered',
        widthPx: pxW,
        heightPx: pxH,
        background: {
          type: 'solid',
          color: '#f8fafc',
          gradientFrom: '#1e3a8a',
          gradientTo: '#0f172a',
          gradientAngle: 135,
          borderColor: '#cbd5e1',
          borderWidth: 1,
          borderRadius: 10,
        },
        elements: [
          { id: 'bk-hdr', type: 'shape', label: 'Header Band', x: 0, y: 0, width: pxW, height: 34, zIndex: 1, backgroundColor: '#1e3a8a', borderRadius: 0 },
          { id: 'bk-title', type: 'text', label: 'Back Title', x: 12, y: 8, width: pxW - 24, height: 20, zIndex: 2, text: '{{institution_name}}', fontSize: 11, fontWeight: '700', color: '#ffffff', textAlign: 'center' },
          { id: 'bk-qr', type: 'qr', label: 'Verification QR', x: Math.round((pxW - 72) / 2), y: 46, width: 72, height: 72, zIndex: 3, src: '{{qr_code}}', backgroundColor: '#ffffff', color: '#0f172a', borderRadius: 6 },
          { id: 'bk-info', type: 'text', label: 'Instructions & Blood Group', x: 14, y: 126, width: pxW - 28, height: 48, zIndex: 4, text: 'Blood Group: {{blood_group}}\nEmergency: {{emergency_contact}}\nAddress: {{institution_address}}', fontSize: 8.5, fontWeight: '500', color: '#334155', textAlign: 'center' },
          { id: 'bk-barcode', type: 'barcode', label: 'Card Barcode', x: Math.round((pxW - 140) / 2), y: pxH - 38, width: 140, height: 28, zIndex: 5, text: '{{barcode}}', color: '#0f172a', backgroundColor: '#ffffff' },
        ],
      };
    }

    if (pxH > pxW) {
      // Portrait CR80 card
      return {
        mode: 'layered',
        widthPx: pxW,
        heightPx: pxH,
        background: {
          type: 'solid',
          color: '#ffffff',
          gradientFrom: '#1e3a8a',
          gradientTo: '#0f172a',
          gradientAngle: 135,
          borderColor: '#cbd5e1',
          borderWidth: 1,
          borderRadius: 10,
        },
        elements: [
          { id: 'el-top-band', type: 'shape', label: 'Top Header Band', x: 0, y: 0, width: pxW, height: 58, zIndex: 1, backgroundColor: '#1e3a8a' },
          { id: 'el-logo', type: 'logo', label: 'Institution Logo', x: 10, y: 10, width: 32, height: 32, zIndex: 2, src: '{{institution_logo}}', borderRadius: 6 },
          { id: 'el-inst', type: 'text', label: 'Institution Name', x: 48, y: 14, width: pxW - 56, height: 28, zIndex: 3, text: '{{institution_name}}', fontSize: 10.5, fontWeight: '700', color: '#ffffff', textAlign: 'left' },
          { id: 'el-photo', type: 'photo', label: 'Profile Photo', x: Math.round((pxW - 76) / 2), y: 66, width: 76, height: 86, zIndex: 4, src: photoTag, borderColor: '#1e3a8a', borderWidth: 2, borderRadius: 8 },
          { id: 'el-name', type: 'text', label: 'Full Name', x: 10, y: 158, width: pxW - 20, height: 22, zIndex: 5, text: nameTag, fontSize: 12, fontWeight: '700', color: '#0f172a', textAlign: 'center' },
          { id: 'el-sub', type: 'badge', label: 'Class / Role Pill', x: 14, y: 182, width: pxW - 28, height: 20, zIndex: 6, text: subTag, fontSize: 8.5, fontWeight: '600', color: '#1e3a8a', backgroundColor: '#eff6ff', borderRadius: 99, textAlign: 'center' },
          { id: 'el-meta', type: 'text', label: 'ID Details', x: 12, y: 208, width: pxW - 24, height: 48, zIndex: 7, text: 'ID: {{card_number}}\nBlood: {{blood_group}} • Valid: {{valid_upto}}\nPhone: {{phone}}', fontSize: 8.5, fontWeight: '500', color: '#475569', textAlign: 'center' },
          { id: 'el-sig', type: 'signature', label: 'Authorized Signature', x: 12, y: pxH - 38, width: 92, height: 28, zIndex: 8, text: '{{signatory_title}}', fontSize: 8, color: '#334155' },
          { id: 'el-qr', type: 'qr', label: 'Verification QR', x: pxW - 54, y: pxH - 52, width: 42, height: 42, zIndex: 9, src: '{{qr_code}}', backgroundColor: '#ffffff', color: '#0f172a' },
        ],
      };
    }

    // Landscape CR80 card
    return {
      mode: 'layered',
      widthPx: pxW,
      heightPx: pxH,
      background: {
        type: 'solid',
        color: '#ffffff',
        gradientFrom: '#0f172a',
        gradientTo: '#1e40af',
        gradientAngle: 135,
        borderColor: '#cbd5e1',
        borderWidth: 1,
        borderRadius: 10,
      },
      elements: [
        { id: 'el-hdr', type: 'shape', label: 'Header Banner', x: 0, y: 0, width: pxW, height: 42, zIndex: 1, backgroundColor: '#1e3a8a' },
        { id: 'el-logo', type: 'logo', label: 'Institution Logo', x: 10, y: 6, width: 30, height: 30, zIndex: 2, src: '{{institution_logo}}', borderRadius: 6 },
        { id: 'el-inst', type: 'text', label: 'Institution Name', x: 46, y: 10, width: pxW - 60, height: 22, zIndex: 3, text: '{{institution_name}}', fontSize: 11.5, fontWeight: '700', color: '#ffffff', textAlign: 'left' },
        { id: 'el-photo', type: 'photo', label: 'Profile Photo', x: 12, y: 52, width: 66, height: 78, zIndex: 4, src: photoTag, borderColor: '#1e3a8a', borderWidth: 2, borderRadius: 6 },
        { id: 'el-name', type: 'text', label: 'Holder Name', x: 88, y: 52, width: pxW - 148, height: 22, zIndex: 5, text: nameTag, fontSize: 12.5, fontWeight: '700', color: '#0f172a', textAlign: 'left' },
        { id: 'el-sub', type: 'badge', label: 'Role / Class Badge', x: 88, y: 76, width: pxW - 152, height: 18, zIndex: 6, text: subTag, fontSize: 8.5, fontWeight: '600', color: '#1e3a8a', backgroundColor: '#eff6ff', borderRadius: 6, textAlign: 'left' },
        { id: 'el-meta', type: 'text', label: 'Card Details', x: 88, y: 98, width: pxW - 152, height: 42, zIndex: 7, text: 'Card No: {{card_number}} | Blood: {{blood_group}}\nValid Upto: {{valid_upto}}', fontSize: 8.5, fontWeight: '500', color: '#475569', textAlign: 'left' },
        { id: 'el-qr', type: 'qr', label: 'Verification QR', x: pxW - 56, y: 54, width: 44, height: 44, zIndex: 8, src: '{{qr_code}}', backgroundColor: '#ffffff', color: '#0f172a' },
        { id: 'el-sig', type: 'signature', label: 'Signatory', x: 12, y: pxH - 36, width: 110, height: 26, zIndex: 9, text: '{{signatory_title}}', fontSize: 8, color: '#334155' },
        { id: 'el-barcode', type: 'barcode', label: 'Barcode', x: pxW - 144, y: pxH - 34, width: 132, height: 24, zIndex: 10, text: '{{barcode}}', color: '#0f172a', backgroundColor: '#ffffff' },
      ],
    };
  }

  // Document / Certificate default canvas (A4 Landscape or Portrait)
  const wMm = dimW || (isCert ? 297 : 210);
  const hMm = dimH || (isCert ? 210 : 297);
  const { pxW, pxH } = toCardPixels(wMm, hMm, dimU || 'mm');

  return {
    mode: 'layered',
    widthPx: pxW,
    heightPx: pxH,
    background: {
      type: 'solid',
      color: '#fffdf7',
      gradientFrom: '#f8fafc',
      gradientTo: '#eff6ff',
      gradientAngle: 135,
      borderColor: '#1e3a8a',
      borderWidth: 6,
      borderRadius: 4,
    },
    elements: [
      { id: 'cert-frame', type: 'shape', label: 'Inner Gold Frame', x: 18, y: 18, width: pxW - 36, height: pxH - 36, zIndex: 1, backgroundColor: 'transparent', borderColor: '#b45309', borderWidth: 2, borderRadius: 2 },
      { id: 'cert-logo', type: 'logo', label: 'Institution Crest', x: Math.round((pxW - 64) / 2), y: 40, width: 64, height: 64, zIndex: 2, src: '{{institution_logo}}', borderRadius: 8 },
      { id: 'cert-inst', type: 'text', label: 'Institution Heading', x: 60, y: 112, width: pxW - 120, height: 34, zIndex: 3, text: '{{school_name}}', fontSize: 24, fontWeight: '700', fontFamily: 'serif', color: '#1e3a8a', textAlign: 'center' },
      { id: 'cert-addr', type: 'text', label: 'Institution Address', x: 60, y: 148, width: pxW - 120, height: 20, zIndex: 4, text: '{{school_address}}', fontSize: 11, fontWeight: '500', color: '#475569', textAlign: 'center' },
      { id: 'cert-title', type: 'text', label: 'Document / Award Title', x: 60, y: 192, width: pxW - 120, height: 42, zIndex: 5, text: '{{award_title}}', fontSize: 30, fontWeight: '700', fontFamily: 'serif', color: '#0f172a', textAlign: 'center' },
      { id: 'cert-div', type: 'divider', label: 'Ornamental Divider', x: Math.round((pxW - 220) / 2), y: 242, width: 220, height: 3, zIndex: 6, backgroundColor: '#b45309' },
      { id: 'cert-intro', type: 'text', label: 'Certification Lead', x: 80, y: 266, width: pxW - 160, height: 24, zIndex: 7, text: 'THIS IS PROUDLY PRESENTED TO', fontSize: 12, fontWeight: '600', color: '#64748b', textAlign: 'center' },
      { id: 'cert-recipient', type: 'text', label: 'Recipient Name', x: 60, y: 298, width: pxW - 120, height: 46, zIndex: 8, text: '{{recipient_name}}', fontSize: 32, fontWeight: '700', fontFamily: 'serif', color: '#1e3a8a', textAlign: 'center' },
      { id: 'cert-desc', type: 'text', label: 'Citation Body', x: 90, y: 362, width: pxW - 180, height: 84, zIndex: 9, text: '{{achievement_description}}', fontSize: 14, fontWeight: '400', color: '#334155', textAlign: 'center' },
      { id: 'cert-meta', type: 'text', label: 'Serial & Date', x: 48, y: pxH - 120, width: 240, height: 48, zIndex: 10, text: 'Serial: {{certificate_no}}\nEvent Date: {{event_date}}\nIssued: {{issue_date}}', fontSize: 11, fontWeight: '500', color: '#475569', textAlign: 'left' },
      { id: 'cert-qr', type: 'qr', label: 'Verification QR', x: Math.round((pxW - 64) / 2), y: pxH - 124, width: 64, height: 64, zIndex: 11, src: '{{qr_code}}', backgroundColor: '#ffffff', color: '#0f172a' },
      { id: 'cert-sig', type: 'signature', label: 'Principal Signature', x: pxW - 240, y: pxH - 110, width: 180, height: 42, zIndex: 12, text: 'Principal / Head of Institution', fontSize: 11, color: '#0f172a' },
    ],
  };
}

export function buildSampleReplacementsForTask(taskKey: string): Record<string, string> {
  const tags = getDefaultMergeTagsForTask(taskKey);
  const map: Record<string, string> = {
    '{{school_name}}': 'Alpha International Academy',
    '{{school_address}}': 'Plot 18, Block B, Main Campus',
    '{{institution_name}}': 'Alpha International Academy',
    '{{institution_logo}}': '/icon.png',
    '{{award_title}}': 'Certificate of Academic Excellence',
    '{{certificate_no}}': 'CERT-2026-0842',
    '{{recipient_name}}': 'Tanvir Hossain',
    '{{achievement_description}}':
      'For securing First Rank with Outstanding Performance and exemplary dedication in the Annual Academic Honors.',
    '{{event_date}}': '14 Dec 2026',
    '{{issue_date}}': '14 Dec 2026',
  };
  for (const t of tags) {
    if (!map[t.tag]) map[t.tag] = t.sample;
  }
  return map;
}

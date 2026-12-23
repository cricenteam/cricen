import { v2 as cloudinary } from 'cloudinary';
import { CLOUDINARY_NAME, CLOUDINARY_API, CLOUDINARY_API_SECRET } from './secret';

cloudinary.config({
  cloud_name: CLOUDINARY_NAME,
  api_key: CLOUDINARY_API,
  api_secret: CLOUDINARY_API_SECRET,
});

export const uploadImage = async (fileInput: any, folder: string = 'school', options: Record<string, any> = {}): Promise<any> => {
  try {
    let fileToUpload = fileInput;
    let detectedMime = 'image/jpeg';
    let originalName = '';

    if (fileInput && typeof fileInput === 'object' && typeof fileInput.arrayBuffer === 'function') {
      const bytes = await fileInput.arrayBuffer();
      const buffer = Buffer.from(bytes);
      originalName = fileInput.name || '';
      detectedMime =
        fileInput.type ||
        (originalName.toLowerCase().endsWith('.pdf')
          ? 'application/pdf'
          : 'application/octet-stream');
      fileToUpload = `data:${detectedMime};base64,${buffer.toString('base64')}`;
    } else if (Buffer.isBuffer(fileInput)) {
      fileToUpload = `data:application/octet-stream;base64,${fileInput.toString('base64')}`;
    }

    const isPdf =
      detectedMime === 'application/pdf' ||
      originalName.toLowerCase().endsWith('.pdf') ||
      (typeof fileToUpload === 'string' && fileToUpload.startsWith('data:application/pdf'));

    const uploadOptions = {
      folder: folder,
      resource_type: options.resource_type || (isPdf ? 'auto' : 'auto'),
      ...options,
    };

    const uploadResponse = await cloudinary.uploader.upload(fileToUpload, uploadOptions);
    return {
      url: uploadResponse.secure_url || uploadResponse.url,
      publicId: uploadResponse.public_id,
      id: uploadResponse.public_id,
      secure_url: uploadResponse.secure_url || uploadResponse.url,
      format: uploadResponse.format || (isPdf ? 'pdf' : ''),
      bytes: uploadResponse.bytes || 0,
      resource_type: uploadResponse.resource_type,
      original_filename: uploadResponse.original_filename || originalName,
    };
  } catch (error) {
    console.error('Cloudinary upload error:', error);
    throw error;
  }
};

export const deleteImage = async (publicId: string, options: Record<string, any> = {}): Promise<any> => {
  if (!publicId) return null;
  try {
    const resourceType = options.resource_type || 'image';
    let deleteResponse = await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
      ...options,
    });
    if (deleteResponse?.result === 'not found' && resourceType !== 'raw') {
      deleteResponse = await cloudinary.uploader.destroy(publicId, {
        resource_type: 'raw',
        ...options,
      });
    }
    return deleteResponse;
  } catch (error) {
    console.error('Cloudinary delete error:', error);
    throw error;
  }
};

export const uploadFile = uploadImage;
export const deleteFile = deleteImage;
export const uploadPdf = (fileInput: any, folder: string = 'school/notices', options: Record<string, any> = {}) =>
  uploadImage(fileInput, folder, { resource_type: 'auto', ...options });
export const deletePdf = (publicId: string) =>
  deleteImage(publicId, { resource_type: 'image' });

export default cloudinary;

export const PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PROFILE_PHOTO_ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
export const PROFILE_PHOTO_TRANSFORMATION = [
  { width: 300, height: 300, crop: 'fill', gravity: 'auto:face', quality: 'auto', fetch_format: 'auto' },
];

export function validateProfilePhotoInput(
  fileInput: any,
  maxBytes: number = PROFILE_PHOTO_MAX_BYTES
): { valid: boolean; error?: string; mime?: string } {
  if (!fileInput) {
    return { valid: false, error: 'Image file is required.' };
  }

  if (typeof fileInput === 'string') {
    const trimmed = fileInput.trim();
    const dataMatch = trimmed.match(/^data:([^;]+);base64,(.+)$/i);
    if (!dataMatch) {
      return { valid: false, error: 'Expected an image file or valid base64 data URI.' };
    }
    const mime = dataMatch[1].toLowerCase();
    if (!PROFILE_PHOTO_ALLOWED_MIMES.has(mime)) {
      return { valid: false, error: 'Only JPEG, PNG, or WebP profile photos are allowed.' };
    }
    const approxBytes = Math.ceil((dataMatch[2].length * 3) / 4);
    if (approxBytes > maxBytes) {
      return { valid: false, error: `Profile photo exceeds maximum size of ${Math.round(maxBytes / (1024 * 1024))}MB.` };
    }
    return { valid: true, mime };
  }

  if (Buffer.isBuffer(fileInput)) {
    if (fileInput.byteLength > maxBytes) {
      return { valid: false, error: `Profile photo exceeds maximum size of ${Math.round(maxBytes / (1024 * 1024))}MB.` };
    }
    return { valid: true };
  }

  if (typeof fileInput === 'object' && typeof fileInput.arrayBuffer === 'function') {
    const size = Number(fileInput.size || 0);
    if (size > maxBytes) {
      return { valid: false, error: `Profile photo exceeds maximum size of ${Math.round(maxBytes / (1024 * 1024))}MB.` };
    }
    const rawType = String(fileInput.type || '').toLowerCase().trim();
    const rawName = String(fileInput.name || '').toLowerCase().trim();
    const extAllowed = /\.(jpe?g|png|webp)$/.test(rawName);
    if (rawType) {
      if (!PROFILE_PHOTO_ALLOWED_MIMES.has(rawType)) {
        return { valid: false, error: 'Only JPEG, PNG, or WebP profile photos are allowed.' };
      }
      return { valid: true, mime: rawType };
    }
    if (!extAllowed) {
      return { valid: false, error: 'Only JPEG, PNG, or WebP profile photos are allowed.' };
    }
    return { valid: true };
  }

  return { valid: false, error: 'Unsupported image upload payload.' };
}

export async function uploadProfilePhoto300x300(
  fileInput: any,
  folder: string,
  options: Record<string, any> = {}
): Promise<any> {
  const check = validateProfilePhotoInput(fileInput);
  if (!check.valid) {
    const err: any = new Error(check.error || 'Invalid profile photo.');
    err.statusCode = 400;
    throw err;
  }
  return uploadImage(fileInput, folder, {
    resource_type: 'image',
    transformation: PROFILE_PHOTO_TRANSFORMATION,
    ...options,
  });
}

export async function cleanupReplacedCloudinaryAsset(
  oldPublicId: string | null | undefined,
  newPublicId?: string | null | undefined
): Promise<void> {
  const oldId = String(oldPublicId || '').trim();
  const nextId = newPublicId ? String(newPublicId).trim() : '';
  if (!oldId || (nextId && oldId === nextId)) return;
  try {
    await deleteImage(oldId);
  } catch (err: any) {
    console.warn('Could not delete previous Cloudinary asset:', err?.message || err);
  }
}

export const uploadToCloudinary = uploadImage;
export const deleteFromCloudinary = deleteImage;

const normalizeWebsiteFolderSegment = (websiteId: string | number): string => {
  const clean = String(websiteId || 'shared').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return clean || 'shared';
};

export const CLOUDINARY_FOLDERS = {
  platform: {
    themeImages: 'cricen/platform/themes/images',
    themeCovers: 'cricen/platform/themes/images',
    creatorThemeImages: (creatorId: string | number) =>
      `cricen/platform/creator-themes/${normalizeWebsiteFolderSegment(creatorId)}`,
    support: 'cricen/platform/support',
  },
  website: (websiteId: string | number) => {
    const id = normalizeWebsiteFolderSegment(websiteId);
    return {
      images: {
        teachers: `cricen/${id}/images/teachers`,
        students: `cricen/${id}/images/students`,
        learners: `cricen/${id}/images/learners`,
        applicants: `cricen/${id}/images/applicants`,
        board: `cricen/${id}/images/board`,
        institutionHeads: `cricen/${id}/images/board`,
        branding: `cricen/${id}/images/branding`,
        announcements: `cricen/${id}/images/announcements`,
        gallery: `cricen/${id}/images/gallery`,
        clubs: `cricen/${id}/images/clubs`,
        officers: `cricen/${id}/images/officers`,
        admins: `cricen/${id}/images/admins`,
        awards: `cricen/${id}/images/awards`,
        events: `cricen/${id}/images/events`,
        news: `cricen/${id}/images/news`,
        courses: `cricen/${id}/images/courses`,
        about: `cricen/${id}/images/about`,
        facilities: `cricen/${id}/images/facilities`,
        infrastructure: `cricen/${id}/images/infrastructure`,
        cards: `cricen/${id}/images/cards`,
        library: `cricen/${id}/images/library`,
        verification: `cricen/${id}/images/verification`,
      },
      pdfs: {
        notices: `cricen/${id}/pdfs/notices`,
        admissions: `cricen/${id}/pdfs/admissions`,
        cards: `cricen/${id}/pdfs/cards`,
        certificates: `cricen/${id}/pdfs/certificates`,
        documents: `cricen/${id}/pdfs/documents`,
      },
    };
  },
} as const;

export function buildSignedCloudinaryDownloadUrl(
  publicId: string,
  options: { resourceType?: 'image' | 'raw' | 'video'; attachmentName?: string; format?: string } = {}
): string | null {
  const cleanId = String(publicId || '').trim();
  if (!cleanId) return null;
  const resourceType = options.resourceType || 'image';
  const flags = options.attachmentName
    ? `attachment:${String(options.attachmentName).replace(/[^a-zA-Z0-9._-]/g, '_')}`
    : 'attachment';
  try {
    return cloudinary.url(cleanId, {
      resource_type: resourceType,
      type: 'upload',
      secure: true,
      sign_url: true,
      flags,
      ...(options.format ? { format: options.format } : {}),
    });
  } catch {
    return null;
  }
}

import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getDriveDetails } from 'src/lib/utils/drive';
import { buildSignedCloudinaryDownloadUrl } from 'src/lib/database/cloudinary';
import { getAdminSession } from 'src/lib/middleware/admin';
import { getTeacherSession } from 'src/lib/middleware/teacher';
import { getStudentSession } from 'src/lib/middleware/students';
import { getOfficerSession } from 'src/lib/middleware/officer';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const hasAllowance = await hasTenantModuleAllowance(website, 'notices');
    if (!hasAllowance) {
      return NextResponse.json({ success: false, error: 'Notices module is not enabled.' }, { status: 404 });
    }

    const { slug } = await context.params;
    if (!slug) {
      return NextResponse.json({ success: false, error: 'Notice identifier required' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const isInline = searchParams.get('inline') === '1' || searchParams.get('view') === '1';

    const result = await queryDb(
      `SELECT id, title, slug, pdf_url, pdf_id, file_name, drive_url, is_active, expiry_date, target_audience
       FROM website_notices
       WHERE website_id = $1
         AND (slug = $2 OR id::text = $2)
         AND is_active = TRUE
         AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
       LIMIT 1`,
      [website.id, slug]
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Notice not found or expired.' }, { status: 404 });
    }

    const notice = result.rows[0];
    const audience = String(notice.target_audience || 'all').toLowerCase().trim();
    const isPublicAudience = ['all', 'public', 'parents', 'students', 'student'].includes(audience);
    if (!isPublicAudience) {
      const [adm, tea, stu, off] = await Promise.all([
        getAdminSession(request).catch(() => null),
        getTeacherSession(request).catch(() => null),
        getStudentSession(request).catch(() => null),
        getOfficerSession(request).catch(() => null),
      ]);
      const matchSite = (s: any) =>
        s && (!s.website_id || String(s.website_id) === String(website.id));
      if (!matchSite(adm) && !matchSite(tea) && !matchSite(stu) && !matchSite(off)) {
        return NextResponse.json({ success: false, error: 'Unauthorized to access this restricted notice.' }, { status: 403 });
      }
    }

    const fileUrl = notice.pdf_url || notice.drive_url;
    if (!fileUrl) {
      return NextResponse.json({ success: false, error: 'Notice does not have an attached document file.' }, { status: 404 });
    }

    const safeFileName = (notice.file_name || `${notice.slug || `notice-${notice.id}`}.pdf`)
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/(?!\.pdf$)(^.*$)/i, (m: string) => (m.toLowerCase().endsWith('.pdf') ? m : `${m}.pdf`));

    const candidates: string[] = [];
    if (notice.pdf_url) {
      candidates.push(notice.pdf_url);
      if (notice.pdf_id && String(notice.pdf_url).includes('cloudinary.com')) {
        const resType = String(notice.pdf_url).includes('/raw/upload/') ? 'raw' : 'image';
        const signed = buildSignedCloudinaryDownloadUrl(notice.pdf_id, {
          resourceType: resType,
          attachmentName: safeFileName,
        });
        if (signed) candidates.push(signed);
      }
    }

    for (const candidateUrl of candidates) {
      try {
        const upstream = await fetch(candidateUrl, { cache: 'no-store' });
        if (upstream.ok) {
          const buf = await upstream.arrayBuffer();
          const contentType = upstream.headers.get('content-type') || 'application/pdf';
          return new NextResponse(buf, {
            status: 200,
            headers: {
              'Content-Type': contentType.includes('pdf') ? 'application/pdf' : contentType,
              'Content-Disposition': `${isInline ? 'inline' : 'attachment'}; filename="${safeFileName}"`,
              'Cache-Control': 'private, max-age=300',
              'X-Content-Type-Options': 'nosniff',
            },
          });
        }
      } catch {
        // Try next candidate URL
      }
    }

    const details = getDriveDetails(fileUrl);
    const targetUrl = isInline
      ? details?.previewUrl || details?.viewUrl || fileUrl
      : details?.downloadUrl || fileUrl;
    return NextResponse.redirect(targetUrl, 302);
  } catch (error: any) {
    console.error('Error in notice download route:', error);
    return NextResponse.json({ success: false, error: 'Failed to serve notice attachment.' }, { status: 500 });
  }
}

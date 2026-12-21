import { NextResponse } from 'next/server';
import { hasAdminModulePermission, verifyAdminModuleAccess } from '@/lib/middleware/admin';
import { getMaskedZoomSettings, saveZoomSettings, verifyZoomConnection } from '@/lib/zoom/service';

const ZOOM_CONFIG_MODULES = ['system', 'settings', 'configure-meta', 'lms', 'courses', 'classrooms'];

async function verifyZoomConfigAccess(request: any, context: any, action: 'view' | 'edit' = 'view') {
  if (action === 'view') {
    return verifyAdminModuleAccess(request, context, ZOOM_CONFIG_MODULES, 'view');
  }
  const editAuth = await verifyAdminModuleAccess(request, context, ZOOM_CONFIG_MODULES, 'edit');
  if (!editAuth.error || editAuth.code !== 'PERMISSION_DENIED') {
    return editAuth;
  }
  return verifyAdminModuleAccess(request, context, ZOOM_CONFIG_MODULES, 'create');
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyZoomConfigAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error, code: auth.code }, { status: auth.status || 401 });
    }

    const website = auth.website;
    const settings = await getMaskedZoomSettings(website.id);
    const canWrite = Boolean(
      auth.isCreator ||
        hasAdminModulePermission(auth.adminSession, ZOOM_CONFIG_MODULES, 'edit') ||
        hasAdminModulePermission(auth.adminSession, ZOOM_CONFIG_MODULES, 'create')
    );

    return NextResponse.json({
      success: true,
      settings,
      canWrite,
      institution: { id: website.id, name: website.name },
    });
  } catch (err: any) {
    console.error('Zoom settings GET error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load Zoom settings.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyZoomConfigAccess(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error, code: auth.code }, { status: auth.status || 401 });
    }

    const body = await request.json().catch(() => ({}));
    const adminId = auth.adminSession?.id && !auth.isCreator ? Number(auth.adminSession.id) : null;

    const saved = await saveZoomSettings(auth.website.id, {
      account_name: body.account_name,
      account_email: body.account_email,
      zoom_account_id: body.zoom_account_id,
      client_id: body.client_id,
      client_secret: body.client_secret,
      sdk_key: body.sdk_key,
      sdk_secret: body.sdk_secret,
      default_host_email: body.default_host_email,
      is_active: body.is_active,
      admin_id: adminId,
    });

    return NextResponse.json({
      success: true,
      settings: saved,
      message: 'Institutional Zoom credentials saved securely. Click Verify Connection to test OAuth.',
    });
  } catch (err: any) {
    console.error('Zoom settings PUT error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save Zoom credentials.' },
      { status: 400 }
    );
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyZoomConfigAccess(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error, code: auth.code }, { status: auth.status || 401 });
    }

    const body = await request.json().catch(() => ({}));
    if (body.action === 'verify') {
      const verification = await verifyZoomConnection(auth.website.id);
      const settings = await getMaskedZoomSettings(auth.website.id);
      return NextResponse.json({
        success: true,
        verification,
        settings,
        message: `Zoom connection verified for ${verification.hostEmail}.`,
      });
    }

    const adminId = auth.adminSession?.id && !auth.isCreator ? Number(auth.adminSession.id) : null;
    const saved = await saveZoomSettings(auth.website.id, {
      account_name: body.account_name,
      account_email: body.account_email,
      zoom_account_id: body.zoom_account_id,
      client_id: body.client_id,
      client_secret: body.client_secret,
      sdk_key: body.sdk_key,
      sdk_secret: body.sdk_secret,
      default_host_email: body.default_host_email,
      is_active: body.is_active,
      admin_id: adminId,
    });

    return NextResponse.json({
      success: true,
      settings: saved,
      message: 'Zoom credentials saved.',
    });
  } catch (err: any) {
    console.error('Zoom settings POST/verify error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Zoom operation failed.' },
      { status: 400 }
    );
  }
}

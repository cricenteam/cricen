import { NextRequest, NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { runAllSeeds } from 'seed/index';
import { getDeveloperSession } from 'src/lib/middleware/developer';

async function isAuthorizedSeedRequest(request: NextRequest, allowEmptyBootstrap = false): Promise<boolean> {
  const seedSecret = (process.env.SEED_SECRET || '').trim();
  const headerSecret = (request.headers.get('x-seed-secret') || '').trim();
  if (seedSecret && headerSecret && seedSecret === headerSecret) {
    return true;
  }

  const session = await getDeveloperSession(request).catch(() => null);
  if (session?.isActive && (Number(session.id) === 1 || String(session.role || '').toLowerCase() === 'super-admin')) {
    return true;
  }

  if (process.env.NODE_ENV !== 'production') {
    return true;
  }

  if (allowEmptyBootstrap) {
    const devRes = await queryDb('SELECT count(*)::int AS count FROM developers').catch(() => ({ rows: [{ count: 1 }] }));
    if (Number(devRes.rows[0]?.count || 0) === 0 && seedSecret && headerSecret === seedSecret) {
      return true;
    }
  }

  return false;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const allowed = await isAuthorizedSeedRequest(request);
    if (!allowed) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Seed diagnostics restricted.' }, { status: 401 });
    }
    const [tablesRes, devsRes, modsRes, hmodsRes, cmodsRes] = await Promise.all([
      queryDb("SELECT count(*)::int as count FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'").catch(() => ({ rows: [{ count: 0 }] })),
      queryDb('SELECT count(*)::int as count FROM developers').catch(() => ({ rows: [{ count: 0 }] })),
      queryDb('SELECT count(*)::int as count FROM modules').catch(() => ({ rows: [{ count: 0 }] })),
      queryDb('SELECT count(*)::int as count FROM website_home_modules').catch(() => ({ rows: [{ count: 0 }] })),
      queryDb('SELECT count(*)::int as count FROM website_control_modules').catch(() => ({ rows: [{ count: 0 }] })),
    ]);

    const totalTables = tablesRes.rows[0]?.count || 0;
    const developersCount = devsRes.rows[0]?.count || 0;
    const platformModulesCount = modsRes.rows[0]?.count || 0;
    const homeModulesCount = hmodsRes.rows[0]?.count || 0;
    const controlModulesCount = cmodsRes.rows[0]?.count || 0;

    const isFullySeeded =
      totalTables >= 200 &&
      developersCount >= 1 &&
      platformModulesCount >= 30 &&
      homeModulesCount >= 20 &&
      controlModulesCount >= 150;

    return NextResponse.json({
      success: true,
      status: isFullySeeded ? 'ready' : 'incomplete',
      counts: {
        total_tables: totalTables,
        developers: developersCount,
        platform_modules: platformModulesCount,
        home_modules: homeModulesCount,
        control_modules: controlModulesCount,
      },
      message: isFullySeeded
        ? 'All tables, developer accounts, home modules, and control modules are fully seeded.'
        : 'Database setup is incomplete. Run POST /api/seed or "node seed/index.js" to complete full setup.',
    });
  } catch (error: any) {
    console.error('Error checking seed status:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const allowed = await isAuthorizedSeedRequest(request, true);
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Super Admin session or valid x-seed-secret required.' },
        { status: 403 }
      );
    }

    let body = {};
    try {
      body = await request.json();
    } catch (_) {}

    const setupResult = await runAllSeeds(body);

    return NextResponse.json({
      success: true,
      message: 'Full database, developer, home modules, and control modules setup completed successfully!',
      setup: setupResult,
    });
  } catch (error: any) {
    console.error('Error during automated seed setup:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Automated setup failed.',
      },
      { status: 500 }
    );
  }
}

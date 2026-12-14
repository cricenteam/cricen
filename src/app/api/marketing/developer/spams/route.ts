import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';

function formatAttackLog(row: any) {
    const isBlocked = Boolean(row.blocked_until && new Date(row.blocked_until) > new Date());
    return {
        id: row.id,
        targetType: row.attack_type || 'SECURITY',
        reporterIp: row.ip_address || 'Unknown',
        reason: row.endpoint ? `${row.attack_type || 'Threat'} on ${row.endpoint}` : (row.attack_type || 'Suspicious Activity'),
        contentSnippet: row.payload_sample || row.user_agent || 'Automated threat detection event',
        severity: row.severity || 'MEDIUM',
        status: isBlocked ? 'BLOCKED' : 'RESOLVED',
        blockedUntil: row.blocked_until || null,
        createdAt: row.created_at,
    };
}

export async function GET(request: any) {
    try {
        const auth = await hasModulePermission(request, 'spams', 'view');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });
        }
        const res = await queryDb('SELECT * FROM security_attack_logs ORDER BY id DESC LIMIT 200').catch(() => ({ rows: [] }));
        const mapped = (res.rows || []).map(formatAttackLog);
        return NextResponse.json({ success: true, spams: mapped, records: mapped });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function POST(request: any) {
    try {
        const auth = await hasModulePermission(request, 'spams', 'create');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });
        }
        const body = await request.json();
        const data = body.data || body;
        const ipAddress = String(data.ip_address || data.reporterIp || '127.0.0.1').slice(0, 100);
        const attackType = String(data.attack_type || data.targetType || 'SPAM').slice(0, 100);
        const endpoint = data.endpoint ? String(data.endpoint).slice(0, 255) : null;
        const severity = String(data.severity || 'MEDIUM').slice(0, 50);
        const payloadSample = data.payload_sample || data.contentSnippet || data.reason || null;
        const block = Boolean(data.block);
        const res = await queryDb(
            `INSERT INTO security_attack_logs (ip_address, user_agent, endpoint, attack_type, severity, payload_sample, blocked_until)
             VALUES ($1, $2, $3, $4, $5, $6, ${block ? "CURRENT_TIMESTAMP + INTERVAL '7 days'" : 'NULL'})
             RETURNING *`,
            [ipAddress, data.user_agent || null, endpoint, attackType, severity, payloadSample]
        );
        const mapped = formatAttackLog(res.rows[0]);
        return NextResponse.json({ success: true, spam: mapped, record: mapped });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}

export async function PUT(request: any) {
    try {
        const auth = await hasModulePermission(request, 'spams', 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });
        }
        const body = await request.json();
        const targetId = body.spamId || body.id || body.data?.id;
        if (!targetId) {
            return NextResponse.json({ success: false, error: 'Log ID is required' }, { status: 400 });
        }
        const status = String(body.status || (body.action === 'block_spam' ? 'BLOCKED' : 'RESOLVED')).toUpperCase();
        const isBlock = status === 'BLOCKED';
        const res = await queryDb(
            `UPDATE security_attack_logs
             SET blocked_until = ${isBlock ? "CURRENT_TIMESTAMP + INTERVAL '7 days'" : 'NULL'}
             WHERE id = $1
             RETURNING *`,
            [Number(targetId)]
        );
        if (res.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Log entry not found.' }, { status: 404 });
        }
        const mapped = formatAttackLog(res.rows[0]);
        return NextResponse.json({ success: true, spam: mapped, record: mapped });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}

export async function DELETE(request: any) {
    try {
        const auth = await hasModulePermission(request, 'spams', 'delete');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        let id = searchParams.get('id') || searchParams.get('spamId');
        if (!id) {
            const body = await request.json().catch(() => ({}));
            id = body.spamId || body.id;
        }
        if (!id) {
            return NextResponse.json({ success: false, error: 'Log ID is required' }, { status: 400 });
        }
        await queryDb('DELETE FROM security_attack_logs WHERE id = $1', [Number(id)]);
        return NextResponse.json({ success: true });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

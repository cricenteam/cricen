import { NextResponse } from 'next/server';
import { getAuthenticatedUser, hashPassword, comparePassword } from 'src/lib/middleware/developer';
import { queryDb } from 'src/lib/database/db';
import { invalidateDeveloperCache } from 'src/lib/redis/redisClient';
export async function GET(request: any) {
    try {
        const authUser = await getAuthenticatedUser(request);
        if (!authUser) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Please log in to view developer profile.' }, { status: 401 });
        }
        const devRes = await queryDb(`SELECT d.id, d.name, d.email, d.phone, d.bio,
              d.github_profile, d.linkedin_profile, d.is_active, d.last_login_at, d.created_at, d.updated_at
       FROM developers d
       WHERE d.id = $1
       LIMIT 1`, [authUser.id]);
        if (devRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Developer account not found.' }, { status: 404 });
        }
        const developer = devRes.rows[0];
        const sessionRes = await queryDb(`SELECT COUNT(*)::int AS active_count
       FROM developer_login_sessions
       WHERE developer_id = $1 AND is_active = TRUE AND expires_at > CURRENT_TIMESTAMP`, [developer.id]).catch(() => ({ rows: [{ active_count: 1 }] }));
        const activeSessions = sessionRes.rows[0]?.active_count || 1;
        const loginRes = await queryDb(`SELECT id, status, ip_address, user_agent, failure_reason, login_time, created_at
       FROM developer_login_activities
       WHERE developer_id = $1
       ORDER BY id DESC
       LIMIT 10`, [developer.id]).catch(() => ({ rows: [] }));
        return NextResponse.json({
            success: true,
            developer: {
                ...developer,
                isVerified: true,
                permissions: authUser.permissions || [],
            },
            activeSessions,
            recentLogins: loginRes.rows,
        });
    }
    catch (error: any) {
        console.error('Error fetching developer profile:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any) {
    try {
        const authUser = await getAuthenticatedUser(request);
        if (!authUser) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Please log in to update developer profile.' }, { status: 401 });
        }
        const body = await request.json();
        const data = body.data || body;
        const currentRes = await queryDb(`SELECT d.id, d.name, d.email, d.phone, d.bio, d.github_profile, d.linkedin_profile, d.password,
              d.role_id, r.name AS role_name, r.slug AS role_slug,
              d.is_active
       FROM developers d
       LEFT JOIN developer_roles r ON d.role_id = r.id
       WHERE d.id = $1 LIMIT 1`, [authUser.id]);
        if (currentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Developer not found.' }, { status: 404 });
        }
        const currentDev = currentRes.rows[0];
        const newName = data.name !== undefined ? data.name.trim() : currentDev.name;
        if (!newName) {
            return NextResponse.json({ success: false, error: 'Full name cannot be empty.' }, { status: 400 });
        }
        if (data.email !== undefined && String(data.email).trim().toLowerCase() !== String(currentDev.email || '').toLowerCase()) {
            return NextResponse.json(
                { success: false, error: 'Changing email requires OTP verification via /developer/profile.' },
                { status: 400 }
            );
        }
        if (data.phone !== undefined && String(data.phone || '').trim() !== String(currentDev.phone || '').trim()) {
            return NextResponse.json(
                { success: false, error: 'Changing phone number requires OTP verification via /developer/profile.' },
                { status: 400 }
            );
        }
        const newBio = data.bio !== undefined ? data.bio.trim() : currentDev.bio;
        const newGithub = data.github_profile !== undefined ? data.github_profile.trim() : currentDev.github_profile;
        const newLinkedin = data.linkedin_profile !== undefined ? data.linkedin_profile.trim() : currentDev.linkedin_profile;
        let newPasswordHash = currentDev.password;
        if (data.newPassword && data.newPassword.trim()) {
            const currentPassword = data.currentPassword?.trim();
            if (!currentPassword) {
                return NextResponse.json({ success: false, error: 'Current password is required to set a new password.' }, { status: 400 });
            }
            const isMatch = await comparePassword(currentPassword, currentDev.password);
            if (!isMatch) {
                return NextResponse.json({ success: false, error: 'Current password is incorrect. Please try again.' }, { status: 400 });
            }
            if (data.newPassword.length < 6) {
                return NextResponse.json({ success: false, error: 'New password must be at least 6 characters long.' }, { status: 400 });
            }
            newPasswordHash = await hashPassword(data.newPassword.trim());
        }
        const updateRes = await queryDb(`UPDATE developers
       SET name = $1,
           bio = $2,
           github_profile = $3,
           linkedin_profile = $4,
           password = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING id, name, email, phone, bio, github_profile, linkedin_profile, is_active, last_login_at, created_at, updated_at`, [newName, newBio, newGithub, newLinkedin, newPasswordHash, authUser.id]);
        await invalidateDeveloperCache(authUser.id, currentDev.email);
        const updatedDev: any = {
            ...updateRes.rows[0],
            role: currentDev.role_slug || 'developer',
            role_name: currentDev.role_name || 'Developer',
        };
        return NextResponse.json({
            success: true,
            message: 'Developer profile updated successfully.',
            developer: {
                ...updatedDev,
                isVerified: true,
                permissions: authUser.permissions || [],
                isAdmin: Boolean(authUser.isAdmin),
            },
            user: {
                id: updatedDev.id,
                name: updatedDev.name,
                email: updatedDev.email,
                phone: updatedDev.phone,
                bio: updatedDev.bio,
                githubProfile: updatedDev.github_profile,
                linkedinProfile: updatedDev.linkedin_profile,
                role: updatedDev.role,
                roleName: updatedDev.role_name,
                permissions: authUser.permissions || [],
                isAdmin: Boolean(authUser.isAdmin),
                isActive: updatedDev.is_active !== false,
                isVerified: true,
            },
        });
    }
    catch (error: any) {
        console.error('Error updating developer profile:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any) {
    return PUT(request);
}

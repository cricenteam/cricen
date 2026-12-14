import { NextResponse } from 'next/server';
import { getAuthenticatedUser, hashPassword, comparePassword } from 'src/lib/middleware/developer';
import { query } from 'src/lib/database/db';
import { invalidateDeveloperCache } from 'src/lib/redis/redisClient';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export async function GET(request: any) {
    try {
        const user = await getAuthenticatedUser(request);
        if (!user) {
            return NextResponse.json({ success: false, user: null, message: 'Not logged in.' }, { status: 401 });
        }
        return NextResponse.json({
            success: true,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                phone: user.phone || '',
                bio: user.bio || '',
                githubProfile: user.githubProfile || '',
                linkedinProfile: user.linkedinProfile || '',
                role: user.role,
                roleName: user.roleName || 'Developer',
                permissions: user.permissions || [],
                isActive: user.isActive !== false,
                isVerified: true,
            },
        });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any) {
    try {
        const authUser = await getAuthenticatedUser(request);
        if (!authUser) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Please log in to update profile.' }, { status: 401 });
        }
        const body = await request.json().catch(() => ({}));
        const data = body.data || body;
        const currentRes = await query(`SELECT d.id, d.name, d.email, d.phone, d.bio,
              d.github_profile, d.linkedin_profile, d.password,
              d.role_id, r.name AS role_name, r.slug AS role_slug,
              d.is_active
       FROM developers d
       LEFT JOIN developer_roles r ON d.role_id = r.id
       WHERE d.id = $1 LIMIT 1`, [authUser.id]);
        if (currentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Developer not found.' }, { status: 404 });
        }
        const currentDev = currentRes.rows[0];
        let newName = currentDev.name;
        if (data.name !== undefined) {
            newName = data.name.trim();
            if (!newName) {
                return NextResponse.json({ success: false, error: 'Full name cannot be empty.' }, { status: 400 });
            }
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
        const updateRes = await query(`UPDATE developers
       SET name = $1, bio = $2, github_profile = $3, linkedin_profile = $4, password = $5, updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING id, name, email, phone, bio, github_profile, linkedin_profile, is_active, last_login_at, created_at, updated_at`, [newName, newBio, newGithub, newLinkedin, newPasswordHash, authUser.id]);
        await invalidateDeveloperCache(authUser.id, currentDev.email);
        const updated: any = {
            ...updateRes.rows[0],
            role_name: currentDev.role_name,
        };
        return NextResponse.json({
            success: true,
            message: 'Profile updated successfully.',
            user: {
                id: updated.id,
                name: updated.name,
                email: updated.email,
                phone: updated.phone || '',
                bio: updated.bio || '',
                githubProfile: updated.github_profile || '',
                linkedinProfile: updated.linkedin_profile || '',
                role: updated.role_slug || 'developer',
                roleName: updated.role_name || 'Developer',
                permissions: authUser.permissions || [],
                isAdmin: Boolean(authUser.isAdmin),
                isActive: updated.is_active !== false,
                isVerified: true,
            },
        });
    }
    catch (error: any) {
        console.error('Error updating /api/developer/me:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PATCH(request: any) {
    return PUT(request);
}
export async function POST(request: any) {
    return PUT(request);
}

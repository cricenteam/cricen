import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { getStaffSession, hasStaffModulePermission } from 'src/lib/middleware/staff';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { getWebsiteUrl } from 'src/lib/database/secret';

function buildOfficerVerificationUrl(website: any, token: any, request: any) {
    const origin = getWebsiteUrl(website, request);
    return `${origin}/auth/access/officer/verify?token=${encodeURIComponent(token)}`;
}

export async function POST(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }

        const creator = await getCreatorSession(request);
        if (!creator) {
            const hasAllowance = await hasTenantModuleAllowance(website, 'officers');
            if (!hasAllowance) {
                return NextResponse.json(
                    { success: false, error: "The 'officers' module is not included in this institution's subscription plan." },
                    { status: 403 }
                );
            }
            const staffSession = await getStaffSession(request);
            if (!staffSession) {
                return NextResponse.json({ success: false, error: 'Unauthorized: Staff credentials required.' }, { status: 401 });
            }
            const staffWebsiteId =
                staffSession?.website_id ||
                staffSession?.websiteId ||
                staffSession?.staff?.websiteId ||
                staffSession?.staff?.website_id;
            if (staffWebsiteId && String(staffWebsiteId) !== String(website.id)) {
                return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
            }
            if (!hasStaffModulePermission(staffSession, 'officers', 'edit')) {
                return NextResponse.json(
                    { success: false, error: 'Forbidden: Insufficient privileges to resend officer invitations.' },
                    { status: 403 }
                );
            }
        }

        const body = await request.json().catch(() => ({}));
        const officerId = Number.parseInt(String(body.officerId ?? ''), 10);
        if (!Number.isInteger(officerId) || officerId <= 0) {
            return NextResponse.json({ success: false, error: 'Valid officerId is required.' }, { status: 400 });
        }

        const officerRes = await queryDb(
            `SELECT id, name, email, phone, department, designation, is_registered, is_active
             FROM website_officers
             WHERE website_id = $1 AND id = $2
             LIMIT 1`,
            [website.id, officerId]
        );
        if (officerRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Officer not found.' }, { status: 404 });
        }
        const officer = officerRes.rows[0];
        if (!officer.is_active) {
            return NextResponse.json({ success: false, error: 'Cannot send an invitation to an inactive officer.' }, { status: 400 });
        }
        if (officer.is_registered) {
            return NextResponse.json(
                { success: false, error: 'Officer account has already completed setup and is registered.' },
                { status: 400 }
            );
        }

        const verificationToken = crypto.randomBytes(32).toString('hex');
        await queryDb(
            `UPDATE website_officers
             SET verification_token = $1, verification_token_expires = CURRENT_TIMESTAMP + INTERVAL '7 days'
             WHERE website_id = $2 AND id = $3`,
            [verificationToken, website.id, officer.id]
        );

        const verificationUrl = buildOfficerVerificationUrl(website, verificationToken, request);
        const emailHtml = buildStyledEmail({
            title: 'Officer Account Verification',
            institutionName: website.name,
            bodyHtml: `
              <p style="margin: 0 0 14px 0;">Dear ${officer.name},</p>
              <p style="margin: 0 0 14px 0;">A new verification link has been issued for your officer account at ${website.name}.</p>
              <p style="margin: 0;">Click the verification button below to confirm your account and configure your portal password.</p>
            `,
            actionUrl: verificationUrl,
            actionText: 'Verify Your Account',
            footerNote: 'This verification link is valid for 7 days.',
        });

        await sendEmail({
            to: officer.email,
            toName: officer.name,
            fromName: website.name || undefined,
            subject: `${website.name} - Verify Your Officer Account`,
            html: emailHtml,
            text: `Dear ${officer.name},\n\nA new verification link has been issued for your officer account at ${website.name}.\n\nClick the link below to verify your account and configure your portal password:\n${verificationUrl}\n\nThis verification link is valid for 7 days.`,
            websiteId: website.id,
            recipientType: 'officer',
            recipientId: officer.id,
            purpose: 'officer_verification',
        });

        return NextResponse.json({
            success: true,
            message: 'A fresh verification invitation has been sent to the officer’s email.',
            verificationUrl,
        });
    } catch (error: any) {
        console.error('Error resending officer invite:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to resend invitation.' }, { status: 500 });
    }
}

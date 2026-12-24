import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { fetchCreatorWishlist, invalidateWishlistCache } from 'src/lib/redis/redisClient';
import { getCreatorTrialState, isTrialPackage } from 'src/lib/packages/trialService';

export async function GET(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        if (!sessionCreator?.id) {
            return NextResponse.json({ success: false, error: 'Unauthorized or missing creator session', package_ids: [], wishlists: [] }, { status: 401 });
        }
        const creatorId = Number(sessionCreator.id);
        const data = await fetchCreatorWishlist(creatorId, async () => {
            const res = await queryDb(
                `SELECT w.id AS wishlist_id,
                        w.package_id,
                        w.created_at AS wishlisted_at,
                        p.*,
                        COALESCE(p.monthly_sms_limit, 200) AS sms_credits_per_month,
                        COALESCE(p.monthly_mail_limit, 1000) AS email_credits_per_month,
                        1 AS max_websites,
                        COALESCE(
                          (SELECT json_agg(json_build_object('id', pf.id, 'title', pf.title, 'slug', pf.slug) ORDER BY pf.display_order ASC, pf.id ASC)
                           FROM package_features pf WHERE pf.package_id = p.id AND pf.is_active = TRUE),
                          '[]'::json
                        ) AS package_features
                 FROM wishlists w
                 JOIN packages p ON w.package_id = p.id
                 WHERE w.creator_id = $1
                 ORDER BY w.id DESC
                 LIMIT 1`,
                [creatorId]
            ).catch(() => ({ rows: [] }));
            const packageIds = res.rows.map((row: any) => Number(row.package_id));
            return {
                wishlists: res.rows,
                wishlist: res.rows[0] || null,
                package_ids: packageIds,
                count: res.rows.length,
            };
        });
        return NextResponse.json({ success: true, ...data });
    } catch (error: any) {
        console.error('Home wishlist GET API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function POST(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        if (!sessionCreator?.id) {
            return NextResponse.json({ success: false, error: 'Please log in as a creator to save packages to your wishlist.' }, { status: 401 });
        }
        const body = await request.json();
        const creatorId = Number(sessionCreator.id);
        const packageId = Number(body.packageId || body.id);
        const action = body.action || 'toggle';
        if (!packageId) {
            return NextResponse.json({ success: false, error: 'Package ID is required.' }, { status: 400 });
        }
        const pkgCheck = await queryDb('SELECT id, name, is_trial, trial_days, bdt_per_month FROM packages WHERE id = $1', [packageId]);
        if (pkgCheck.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Package not found.' }, { status: 404 });
        }
        const pkgRow = pkgCheck.rows[0];
        const pkgName = pkgRow.name;
        const existing = await queryDb('SELECT id, package_id FROM wishlists WHERE creator_id = $1 LIMIT 1', [creatorId]);
        const isCurrentPackageWishlisted = existing.rows.length > 0 && Number(existing.rows[0].package_id) === packageId;
        if (action === 'toggle' && isCurrentPackageWishlisted) {
            await queryDb('DELETE FROM wishlists WHERE creator_id = $1', [creatorId]);
            await invalidateWishlistCache(creatorId);
            return NextResponse.json({
                success: true,
                isWishlisted: false,
                package_ids: [],
                packageId,
                message: `Removed "${pkgName}" from your wishlist.`,
            });
        }
        if (isTrialPackage(pkgRow)) {
            const trialState = await getCreatorTrialState(creatorId);
            if (!trialState.isEligibleForTrial) {
                return NextResponse.json({
                    success: false,
                    code: 'TRIAL_ALREADY_USED',
                    error: 'Your one-time free trial has already been used. Please upgrade or choose a paid plan instead.',
                }, { status: 403 });
            }
        }
        await queryDb('DELETE FROM wishlists WHERE creator_id = $1', [creatorId]);
        await queryDb(`INSERT INTO wishlists (creator_id, package_id) VALUES ($1, $2)`, [creatorId, packageId]);
        await invalidateWishlistCache(creatorId);
        return NextResponse.json({
            success: true,
            isWishlisted: true,
            package_ids: [packageId],
            packageId,
            message: `Saved "${pkgName}" to your wishlist!`,
        });
    } catch (error: any) {
        console.error('Home wishlist POST API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

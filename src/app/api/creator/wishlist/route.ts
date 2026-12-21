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
        const { searchParams } = new URL(request.url);
        const creatorIdParam = searchParams.get('creatorId');
        const creatorId = Number(sessionCreator.id);
        if (creatorIdParam && Number(creatorIdParam) !== creatorId) {
            return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const data = await fetchCreatorWishlist(creatorId, async () => {
            const res = await queryDb(`SELECT w.id AS wishlist_id, 
                  w.package_id, 
                  w.created_at AS wishlisted_at,
                  p.name, 
                  p.slug, 
                  p.tagline, 
                  p.description,
                  p.bdt_per_month,
                  p.usd_per_month,
                  p.eur_per_month,
                  p.gbp_per_month,
                  p.aud_per_month,
                  p.cad_per_month,
                  p.max_students,
                  p.max_teachers,
                  p.max_admins,
                  COALESCE(p.max_officers, 10) AS max_officers,
                  p.max_storage_mb,
                  1 AS max_websites,
                  p.is_popular,
                  p.is_trial,
                  p.trial_days,
                  p.is_active,
                  p.features
           FROM wishlists w
           JOIN packages p ON w.package_id = p.id
           WHERE w.creator_id = $1
           ORDER BY w.id DESC
           LIMIT 1`, [creatorId]).catch(() => ({ rows: [] }));
            const packageIds = res.rows.map((row: any) => Number(row.package_id));
            const wishlistedPackage = res.rows[0] || null;
            return {
                wishlists: res.rows,
                wishlist: wishlistedPackage,
                package_ids: packageIds,
                count: res.rows.length,
            };
        });
        return NextResponse.json({
            success: true,
            ...data,
        });
    }
    catch (error: any) {
        console.error('Wishlist GET API error:', error);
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
        if (body.creatorId && Number(body.creatorId) !== creatorId) {
            return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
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
        await queryDb(`INSERT INTO wishlists (creator_id, package_id)
       VALUES ($1, $2)`, [creatorId, packageId]);
        await invalidateWishlistCache(creatorId);
        return NextResponse.json({
            success: true,
            isWishlisted: true,
            package_ids: [packageId],
            packageId,
            message: `Saved "${pkgName}" to your wishlist! (Only one package can be wishlisted at a time)`,
        });
    }
    catch (error: any) {
        console.error('Wishlist POST API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function DELETE(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        if (!sessionCreator?.id) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        const { searchParams } = new URL(request.url);
        const creatorIdParam = searchParams.get('creatorId');
        const creatorId = Number(sessionCreator.id);
        let packageId = searchParams.get('packageId') ? Number(searchParams.get('packageId')) : null;
        let clearAll = searchParams.get('clear') === 'true' || searchParams.get('all') === 'true';
        if (!packageId && !clearAll) {
            const body = await request.json().catch(() => ({}));
            if (body.packageId || body.id)
                packageId = Number(body.packageId || body.id);
            if (body.creatorId && Number(body.creatorId) !== creatorId) {
                return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
            }
            if (body.clear || body.all)
                clearAll = true;
        }
        if (creatorIdParam && Number(creatorIdParam) !== creatorId) {
            return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        if (clearAll || !packageId) {
            await queryDb('DELETE FROM wishlists WHERE creator_id = $1', [creatorId]);
            await invalidateWishlistCache(creatorId);
            return NextResponse.json({
                success: true,
                isWishlisted: false,
                package_ids: [],
                message: 'Wishlist cleared successfully.',
            });
        }
        await queryDb('DELETE FROM wishlists WHERE creator_id = $1 AND package_id = $2', [creatorId, packageId]);
        await invalidateWishlistCache(creatorId);
        return NextResponse.json({
            success: true,
            isWishlisted: false,
            package_ids: [],
            message: 'Package removed from wishlist successfully.',
            packageId,
        });
    }
    catch (error: any) {
        console.error('Wishlist DELETE API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

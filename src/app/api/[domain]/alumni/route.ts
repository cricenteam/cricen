import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchAlumniCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const { searchParams } = new URL(request.url);
        const limitParam = searchParams.get('limit');
        const yearParam = searchParams.get('year')?.trim() || '';
        const parsedLimit = limitParam ? parseInt(limitParam, 10) : NaN;
        const clampedLimit = !isNaN(parsedLimit) && parsedLimit > 0 ? Math.min(100, parsedLimit) : 0;

        const data = await fetchAlumniCache(website.id, `public:${yearParam}:${clampedLimit}`, async () => {
            const conditions = ['website_id = $1'];
            const params: any[] = [website.id];
            if (yearParam && yearParam !== 'all' && !isNaN(parseInt(yearParam, 10))) {
                params.push(parseInt(yearParam, 10));
                conditions.push(`graduation_year = $${params.length}`);
            }
            const limitClause = clampedLimit > 0 ? ` LIMIT $${params.length + 1}` : '';
            if (clampedLimit > 0) params.push(clampedLimit);
            const res = await queryDb(
                `SELECT id, name, graduation_year, passing_class, current_profession, company_name, higher_study_institute, achievements, photo_url
                 FROM website_alumni_records
                 WHERE ${conditions.join(' AND ')}
                 ORDER BY graduation_year DESC NULLS LAST, id DESC
                 ${limitClause}`,
                params
            );
            return { alumni: res.rows, total: res.rowCount };
        }, 120);

        return NextResponse.json({
            success: true,
            alumni: data.alumni,
            payload: { alumni: data.alumni },
            total: data.total,
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Server error' }, { status: 500 });
    }
}

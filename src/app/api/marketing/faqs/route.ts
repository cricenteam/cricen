import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
export async function GET() {
    try {
        const res = await queryDb(`
      SELECT id, question, answer, created_at, updated_at 
      FROM faq 
      ORDER BY id ASC
    `);
        return NextResponse.json({ success: true, faqs: res.rows || [] });
    }
    catch (error: any) {
        console.error('Public faqs GET error:', error);
        return NextResponse.json({ success: false, error: 'Failed to load FAQs.', faqs: [] }, { status: 500 });
    }
}

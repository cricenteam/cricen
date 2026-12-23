import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { uploadImage, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { emitSupportTicketCreated, emitSupportMessage } from 'src/lib/realtime/socketServer';
import { notifyDeveloperAllowed } from 'src/lib/notifications/service';
export async function GET(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        if (!sessionCreator?.id) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
        }
        const { searchParams } = new URL(request.url);
        const creatorIdParam = searchParams.get('creatorId');
        const creatorId = Number(sessionCreator.id);
        if (creatorIdParam && Number(creatorIdParam) !== creatorId) {
            return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        const res = await queryDb(`SELECT s.id, s.ticket_number, s.creator_id, s.subject, s.priority, s.status,
              s.last_message_at, s.created_at, s.updated_at,
              c.name AS creator_name,
              c.email AS creator_email
       FROM supports s
       LEFT JOIN creators c ON s.creator_id = c.id
       WHERE s.creator_id = $1 
       ORDER BY s.id DESC LIMIT 50`, [creatorId]).catch(() => ({ rows: [] }));
        return NextResponse.json({ success: true, tickets: res.rows });
    }
    catch (error: any) {
        console.error('Support Tickets GET API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function handleSupportAction(body: any, sessionCreator: any) {
    if (!sessionCreator?.id) {
        return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
    }
    const { action } = body;
    const creatorId = Number(sessionCreator.id);
    if (body.creatorId && Number(body.creatorId) !== creatorId) {
        return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }
    if (action === 'create_ticket' || !action) {
        const { subject, priority = 'medium', message, image, imageUrl: providedImageUrl, fileName, fileSize, mimeType } = body;
        if (!subject || !message) {
            return NextResponse.json({ success: false, error: 'Subject and message are required.' }, { status: 400 });
        }
        const c = await queryDb('SELECT name, email FROM creators WHERE id = $1', [creatorId]);
        if (c.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Creator not found.' }, { status: 404 });
        }
        const ticketNumber = 'TKT-' + Math.floor(100000 + Math.random() * 900000);
        const validPriorities = ['low', 'medium', 'high', 'urgent'];
        const cleanPriority = validPriorities.includes(String(priority).toLowerCase()) ? String(priority).toLowerCase() : 'medium';
        const ticketRes = await queryDb(`INSERT INTO supports (ticket_number, creator_id, subject, priority, status)
       VALUES ($1, $2, $3, $4, 'open')
       RETURNING id, ticket_number, creator_id, subject, priority, status, last_message_at, created_at, updated_at`, [ticketNumber, creatorId, subject.trim(), cleanPriority]);
        const ticket = ticketRes.rows[0];
        const msgRes = await queryDb(`INSERT INTO support_messages (support_id, sender_type, sender_id, message)
       VALUES ($1, 'creator', $2, $3)
       RETURNING id, support_id, sender_type, sender_id, message, created_at`, [ticket.id, creatorId, message.trim()]);
        const initialMsg = msgRes.rows[0];
        let finalImageUrl = providedImageUrl || null;
        let imageId = null;
        if (image && typeof image === 'string' && (image.startsWith('data:image') || image.startsWith('http'))) {
            try {
                const uploadRes = await uploadImage(image, CLOUDINARY_FOLDERS.platform.support);
                finalImageUrl = uploadRes.secure_url;
                imageId = uploadRes.publicId;
            }
            catch (uploadErr: any) {
                console.error('Failed to upload image on ticket creation:', uploadErr);
            }
        }
        if (finalImageUrl && initialMsg) {
            await queryDb(`INSERT INTO support_images (message_id, image_url, image_id, file_name, file_size, mime_type)
         VALUES ($1, $2, $3, $4, $5, $6)`, [initialMsg.id, finalImageUrl, imageId || null, fileName || null, fileSize || null, mimeType || null]).catch((err: any) => {
                console.error('Error inserting initial ticket support image:', err);
            });
        }
        emitSupportTicketCreated({ ticket, creatorId });
        await notifyDeveloperAllowed({
            moduleSlug: 'support',
            type: 'support_ticket',
            title: `New Support Ticket #${ticketNumber}`,
            message: `${c.rows[0]?.name || 'Creator'}: ${subject.trim()}`,
            link: `/developer/support/${ticket.id}`,
            referenceType: 'support',
            referenceId: ticket.id,
        });
        return NextResponse.json({ success: true, ticket });
    }
    if (action === 'add_message') {
        const { ticketId, message } = body;
        if (!ticketId || !message) {
            return NextResponse.json({ success: false, error: 'Ticket ID and message are required.' }, { status: 400 });
        }
        const ownTicket = await queryDb(`SELECT id FROM supports WHERE id = $1 AND creator_id = $2 LIMIT 1`, [Number(ticketId), creatorId]);
        if (ownTicket.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Support ticket not found or unauthorized.' }, { status: 404 });
        }
        const msgRes = await queryDb(`INSERT INTO support_messages (support_id, sender_type, sender_id, message)
       VALUES ($1, 'creator', $2, $3)
       RETURNING id, support_id, sender_type, sender_id, message, created_at`, [Number(ticketId), creatorId, message.trim()]);
        await queryDb(`UPDATE supports SET last_message_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [Number(ticketId)]);
        emitSupportMessage({
            ticketId: Number(ticketId),
            message: msgRes.rows[0],
        });
        await notifyDeveloperAllowed({
            moduleSlug: 'support',
            type: 'support_message',
            title: `New Support Reply (Ticket #${ticketId})`,
            message: String(message).trim().slice(0, 220),
            link: `/developer/support/${ticketId}`,
            referenceType: 'support',
            referenceId: ticketId,
        });
        return NextResponse.json({ success: true, message: msgRes.rows[0] });
    }
    return NextResponse.json({ success: false, error: `Unknown support action: ${action}` }, { status: 400 });
}
export async function POST(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        const body = await request.json();
        return await handleSupportAction(body, sessionCreator);
    }
    catch (error: any) {
        console.error('Support Tickets POST API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

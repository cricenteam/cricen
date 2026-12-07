import { NextResponse } from 'next/server';
import { pool } from 'src/lib/database/db';
import { META_WEBHOOK_VERIFY_TOKEN, META_APP_SECRET } from 'src/lib/database/secret';
import { parseIncomingMetaWebhook, verifyMetaWebhookSignature } from 'src/lib/meta/graph';
import { emitMetaMessage, emitWebsiteMetaMessage } from 'src/lib/realtime/socketServer';
import { notifyDeveloperAllowed, notifyStaffAllowed } from 'src/lib/notifications/service';
const MAX_PAYLOAD_BYTES = 1024 * 1024;
export async function GET(request: any) {
    try {
        const { searchParams } = new URL(request.url);
        const mode = searchParams.get('hub.mode');
        const token = searchParams.get('hub.verify_token');
        const challenge = searchParams.get('hub.challenge');
        if (mode !== 'subscribe' || !token) {
            return new Response('Bad Request: Invalid hub parameters', { status: 400 });
        }
        const cleanToken = String(token).trim();
        let isTokenMatch = Boolean(META_WEBHOOK_VERIFY_TOKEN &&
            typeof META_WEBHOOK_VERIFY_TOKEN === 'string' &&
            META_WEBHOOK_VERIFY_TOKEN.trim() &&
            cleanToken === META_WEBHOOK_VERIFY_TOKEN.trim());
        if (!isTokenMatch) {
            try {
                const webCheck = await pool.query(`SELECT website_id FROM website_meta WHERE meta_webhook_verify_token = $1 AND is_active = TRUE LIMIT 1`, [cleanToken]);
                if (webCheck.rows.length > 0) {
                    isTokenMatch = true;
                }
            }
            catch { }
        }
        if (!isTokenMatch) {
            console.warn('Meta Webhook Handshake: Token mismatch attempt rejected.');
            return new Response('Forbidden: Verification token mismatch', { status: 403 });
        }
        if (!challenge || !/^[a-zA-Z0-9_\-\.\=\+]+$/.test(challenge) || challenge.length > 255) {
            return new Response('Bad Request: Invalid challenge parameter', { status: 400 });
        }
        return new Response(challenge, {
            status: 200,
            headers: {
                'Content-Type': 'text/plain; charset=utf-8',
                'X-Content-Type-Options': 'nosniff',
            },
        });
    }
    catch (err: any) {
        console.error('Meta webhook GET verification error:', err.message);
        return new Response('Internal server error', { status: 500 });
    }
}
export async function POST(request: any) {
    try {
        const rawBody = await request.text();
        if (rawBody.length > MAX_PAYLOAD_BYTES) {
            return new Response('Payload Too Large', { status: 413 });
        }
        const signature = request.headers.get('x-hub-signature-256');
        let body: any = {};
        try {
            body = JSON.parse(rawBody);
        }
        catch {
            return new Response('Bad Request: Invalid JSON body', { status: 400 });
        }
        let isSignatureValid = Boolean(META_APP_SECRET && signature && verifyMetaWebhookSignature(rawBody, signature, META_APP_SECRET));
        if (!isSignatureValid && signature) {
            try {
                const entryId = String(body?.entry?.[0]?.id || '').trim();
                const phoneId = String(body?.entry?.[0]?.changes?.[0]?.value?.metadata?.phone_number_id || '').trim();
                const tenantSecretsRes = await pool.query(
                    `SELECT meta_app_secret FROM website_meta
                     WHERE is_active = TRUE AND meta_app_secret IS NOT NULL AND meta_app_secret <> ''
                       AND ($1 = '' OR meta_app_id = $1 OR whatsapp_phone_number_id = $2)`,
                    [entryId, phoneId]
                );
                for (const row of tenantSecretsRes.rows) {
                    if (verifyMetaWebhookSignature(rawBody, signature, row.meta_app_secret)) {
                        isSignatureValid = true;
                        break;
                    }
                }
            }
            catch { }
        }
        if (META_APP_SECRET || signature) {
            if (!signature) {
                console.warn('Meta webhook POST rejected: Missing X-Hub-Signature-256 header.');
                return new Response('Forbidden: Signature required', { status: 403 });
            }
            if (!isSignatureValid) {
                console.warn('Meta webhook POST rejected: Invalid signature.');
                return new Response('Forbidden: Invalid signature', { status: 403 });
            }
        }
        const events = parseIncomingMetaWebhook(body);
        if (events.length === 0) {
            return NextResponse.json({ success: true, message: 'No actionable message events found' });
        }
        for (const evt of events) {
            try {
                const safePlatform = ['facebook', 'instagram', 'whatsapp'].includes(evt.platform) ? evt.platform : null;
                if (!safePlatform)
                    continue;
                const safeConvId = String(evt.externalConversationId).slice(0, 255);
                const safeRecipientId = String(evt.recipientId).slice(0, 255);
                const safeName = String(evt.recipientName || 'Customer').slice(0, 255);
                const safePhone = evt.recipientPhone ? String(evt.recipientPhone).replace(/\D/g, '').slice(0, 50) : null;
                const safeText = String(evt.messageText || '').replace(/\0/g, '').slice(0, 4000);
                const safeMsgId = evt.externalMessageId ? String(evt.externalMessageId).slice(0, 255) : null;
                const convUpsert = await pool.query(`INSERT INTO meta_conversations (
             platform, external_conversation_id, recipient_id, recipient_name,
             recipient_phone, last_message, last_message_at, status, unread_count, updated_at
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'OPEN', 1, CURRENT_TIMESTAMP)
           ON CONFLICT (platform, external_conversation_id)
           DO UPDATE SET
             last_message = EXCLUDED.last_message,
             last_message_at = EXCLUDED.last_message_at,
             unread_count = meta_conversations.unread_count + 1,
             updated_at = CURRENT_TIMESTAMP,
             recipient_name = COALESCE(NULLIF(EXCLUDED.recipient_name, 'Customer'), meta_conversations.recipient_name)
           RETURNING *`, [
                    safePlatform,
                    safeConvId,
                    safeRecipientId,
                    safeName,
                    safePhone,
                    safeText,
                    evt.timestamp || new Date(),
                ]);
                const convRow = convUpsert.rows[0];
                const convId = convRow?.id;
                if (convId) {
                    const insertedMsg = await pool.query(`INSERT INTO meta_messages (
               conversation_id, platform, sender_type, sender_id, sender_name,
               message_text, external_message_id, delivery_status, created_at
             )
             VALUES ($1, $2, 'CUSTOMER', $3, $4, $5, $6, 'DELIVERED', $7)
             RETURNING *`, [
                        convId,
                        safePlatform,
                        safeRecipientId,
                        safeName,
                        safeText,
                        safeMsgId,
                        evt.timestamp || new Date(),
                    ]);
                    emitMetaMessage({
                        platform: safePlatform,
                        conversationId: convId,
                        record: insertedMsg.rows[0],
                        conversation: convRow,
                    });
                    await notifyDeveloperAllowed({
                        moduleSlug: `${safePlatform}-messages`,
                        type: 'meta_message',
                        title: `New ${safePlatform.charAt(0).toUpperCase() + safePlatform.slice(1)} Message`,
                        message: `${safeName}: ${safeText.slice(0, 180)}`,
                        link: `/developer/${safePlatform}-messages`,
                        referenceType: 'meta_conversation',
                        referenceId: convId,
                    });
                }
                try {
                    const webMetaRes = await pool.query(`SELECT website_id FROM website_meta
             WHERE is_active = TRUE
               AND (
                 whatsapp_phone_number_id = $1
                 OR meta_app_id = $2
               )
             ORDER BY (whatsapp_phone_number_id = $1) DESC
             LIMIT 1`, [safeRecipientId, body.entry?.[0]?.id || '']);
                    if (webMetaRes.rows.length > 0) {
                        const webId = webMetaRes.rows[0].website_id;
                        const wConvUpsert = await pool.query(`INSERT INTO website_meta_conversations (
                 website_id, platform, external_conversation_id, recipient_id, recipient_name,
                 recipient_phone, last_message, last_message_at, status, unread_count, updated_at
               )
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'OPEN', 1, CURRENT_TIMESTAMP)
               ON CONFLICT (website_id, platform, external_conversation_id)
               DO UPDATE SET
                 last_message = EXCLUDED.last_message,
                 last_message_at = EXCLUDED.last_message_at,
                 unread_count = website_meta_conversations.unread_count + 1,
                 updated_at = CURRENT_TIMESTAMP,
                 recipient_name = COALESCE(NULLIF(EXCLUDED.recipient_name, 'Customer'), website_meta_conversations.recipient_name)
               RETURNING *`, [
                            webId,
                            safePlatform,
                            safeConvId,
                            safeRecipientId,
                            safeName,
                            safePhone,
                            safeText,
                            evt.timestamp || new Date(),
                        ]);
                        const wConvRow = wConvUpsert.rows[0];
                        const wConvId = wConvRow?.id;
                        if (wConvId) {
                            const insertedWMsg = await pool.query(`INSERT INTO website_meta_messages (
                   website_id, conversation_id, platform, sender_type, sender_id, sender_name,
                   message_text, external_message_id, delivery_status, created_at
                 )
                 VALUES ($1, $2, $3, 'CUSTOMER', $4, $5, $6, $7, 'DELIVERED', $8)
                 RETURNING *`, [
                                webId,
                                wConvId,
                                safePlatform,
                                safeRecipientId,
                                safeName,
                                safeText,
                                safeMsgId,
                                evt.timestamp || new Date(),
                            ]);
                            emitWebsiteMetaMessage({
                                websiteId: webId,
                                platform: safePlatform,
                                conversationId: wConvId,
                                record: insertedWMsg.rows[0],
                                conversation: wConvRow,
                            });
                            await notifyStaffAllowed({
                                websiteId: webId,
                                moduleSlugs: [`message-${safePlatform}`, 'communications'],
                                type: 'meta_message',
                                title: `New ${safePlatform.charAt(0).toUpperCase() + safePlatform.slice(1)} Message`,
                                message: `${safeName}: ${safeText.slice(0, 180)}`,
                                link: `/staff-panel/message-${safePlatform}`,
                                referenceType: 'website_meta_conversation',
                                referenceId: wConvId,
                            });
                        }
                    }
                }
                catch (tenantErr: any) {
                    console.warn('Notice syncing to website_meta_conversations:', tenantErr.message);
                }
            }
            catch (evtErr: any) {
                console.error('Error processing single Meta webhook event:', evtErr.message);
            }
        }
        return NextResponse.json({ success: true, processed: events.length });
    }
    catch (error: any) {
        console.error('Meta webhook processing error:', error.message);
        return new Response('Internal server error', { status: 500 });
    }
}

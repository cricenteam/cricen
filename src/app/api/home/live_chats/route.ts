import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { generateToken } from 'src/lib/utils/random';
import { cookies } from 'next/headers';
import { queryDb } from 'src/lib/database/db';
import { LIVE_CHAT_TOKEN, SITE_NAME, JWT_SECRET } from 'src/lib/database/secret';
import { emitLiveChatStarted, emitLiveChatMessage, emitLiveChatUpdated } from 'src/lib/realtime/socketServer';
import { notifyDeveloperAllowed } from 'src/lib/notifications/service';
import { checkRateLimit, getClientIp } from 'src/lib/security/shield';

const COOKIE_NAME = LIVE_CHAT_TOKEN || 'cricen-live';
const COOKIE_MAX_AGE = 60 * 60 * 24;

function getLiveChatSignKey(): string {
    if (JWT_SECRET) return JWT_SECRET;
    if (process.env.NODE_ENV === 'production') {
        throw new Error('JWT_SECRET must be configured in production.');
    }
    return 'live_chat_signing_secret_2026';
}

function signLiveCookiePayload(payloadObj: { sessionId: string; chatId: number; expiresAt: number }): string {
    const dataToSign = `${payloadObj.chatId}:${payloadObj.sessionId}:${payloadObj.expiresAt}`;
    return crypto.createHmac('sha256', getLiveChatSignKey()).update(dataToSign).digest('hex');
}

function parseVerifiedCookieData(cookieVal: any): { sessionId: string; chatId: number; expiresAt: number; visitorName?: string; visitorEmail?: string } | null {
    if (!cookieVal) return null;
    const tryVerify = (parsed: any) => {
        if (!parsed || !parsed.sessionId || !parsed.chatId || !parsed.sig || !parsed.expiresAt) return null;
        if (Date.now() > Number(parsed.expiresAt)) return null;
        if (parsed.createdAt && Date.now() - Number(parsed.createdAt) > COOKIE_MAX_AGE * 1000) return null;
        const expectedSig = signLiveCookiePayload({
            sessionId: String(parsed.sessionId),
            chatId: Number(parsed.chatId),
            expiresAt: Number(parsed.expiresAt),
        });
        const sigBuf = Buffer.from(String(parsed.sig));
        const expBuf = Buffer.from(expectedSig);
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
            return null;
        }
        return parsed;
    };
    try {
        return tryVerify(JSON.parse(cookieVal));
    } catch {
        try {
            const decoded = Buffer.from(String(cookieVal), 'base64').toString('utf8');
            return tryVerify(JSON.parse(decoded));
        } catch {
            return null;
        }
    }
}

const PUBLIC_CHAT_COLUMNS = `id, visitor_name, visitor_email, session_id, status, started_at, ended_at, created_at, updated_at`;

export async function GET(request: any) {
    try {
        const cookieStore = await cookies();
        const rawCookie = request.cookies.get(COOKIE_NAME)?.value || cookieStore.get(COOKIE_NAME)?.value;
        const verifiedCookie = parseVerifiedCookieData(rawCookie);
        if (!verifiedCookie?.sessionId || !verifiedCookie?.chatId) {
            return NextResponse.json({ success: true, chat: null, messages: [], device: null });
        }
        const res = await queryDb(
            `SELECT ${PUBLIC_CHAT_COLUMNS} FROM live_chats WHERE id = $1 AND session_id = $2 LIMIT 1`,
            [Number(verifiedCookie.chatId), String(verifiedCookie.sessionId)]
        );
        const chat = res.rows[0] || null;
        if (!chat || String(chat.status || '').toUpperCase() === 'CLOSED') {
            const response = NextResponse.json({ success: true, chat: null, messages: [], device: null });
            try { cookieStore.delete(COOKIE_NAME); } catch {}
            response.cookies.delete(COOKIE_NAME);
            return response;
        }
        const msgRes = await queryDb(
            'SELECT id, chat_id, sender_type, sender_name, message, created_at FROM live_chat_messages WHERE chat_id = $1 ORDER BY created_at ASC',
            [chat.id]
        );
        const sanitizedMessages = msgRes.rows.map((msg: any) => ({
            ...msg,
            sender_name: msg.sender_type === 'ADMIN' ? 'Support' : msg.sender_name,
        }));
        return NextResponse.json({
            success: true,
            chat,
            messages: sanitizedMessages,
            device: null,
            sessionId: chat.session_id,
            chatId: chat.id,
        });
    } catch (error: any) {
        console.error('Error fetching home live chat:', error);
        return NextResponse.json({ success: false, error: 'Failed to load live chat session.' }, { status: 500 });
    }
}

export async function POST(request: any) {
    try {
        const body = await request.json();
        const { action } = body;
        const cookieStore = await cookies();
        const ip = getClientIp(request);
        const rateCheck = await checkRateLimit({
            ip,
            identifier: String(ip),
            action: 'live_chat_post',
            maxAttempts: 40,
            windowSeconds: 60,
            blockDurationSeconds: 120,
        });
        if (!rateCheck.isAllowed) {
            return NextResponse.json({ success: false, error: rateCheck.error || 'Too many requests.' }, { status: 429 });
        }
        if (action === 'start_chat' || (!action && body.visitor_name)) {
            const visitorName = (body.visitor_name || '').trim().slice(0, 120);
            const visitorEmail = (body.visitor_email || '').trim().toLowerCase().slice(0, 180) || null;
            if (!visitorName) {
                return NextResponse.json({ success: false, error: 'Visitor name is required to start a chat.' }, { status: 400 });
            }
            const userAgent = request.headers.get('user-agent') || 'Unknown';
            const sessionId = generateToken(16);
            const chatRes = await queryDb(
                `INSERT INTO live_chats (visitor_name, visitor_email, session_id, status, ip_address, user_agent, started_at)
                 VALUES ($1, $2, $3, 'OPEN', $4, $5, CURRENT_TIMESTAMP)
                 RETURNING ${PUBLIC_CHAT_COLUMNS}`,
                [visitorName, visitorEmail, sessionId, ip, userAgent]
            );
            const chat = chatRes.rows[0];
            const welcomeText = `Hello ${visitorName}! Welcome to ${SITE_NAME || 'our platform'}. A support specialist will be with you shortly.`;
            const welcomeRes = await queryDb(
                `INSERT INTO live_chat_messages (chat_id, sender_type, sender_name, message)
                 VALUES ($1, 'ADMIN', $2, $3)
                 RETURNING id, chat_id, sender_type, sender_name, message, created_at`,
                [chat.id, 'Support', welcomeText]
            );
            const welcomeMsg = { ...welcomeRes.rows[0], sender_name: 'Support' };
            const now = Date.now();
            const expiresAt = now + COOKIE_MAX_AGE * 1000;
            const sig = signLiveCookiePayload({ sessionId, chatId: Number(chat.id), expiresAt });
            const signedCookiePayload = { sessionId, chatId: Number(chat.id), createdAt: now, expiresAt, sig };
            const clientCookieData = {
                chatId: Number(chat.id),
                visitorName: chat.visitor_name,
                visitorEmail: chat.visitor_email,
                createdAt: now,
                expiresAt,
            };
            const cookieVal = Buffer.from(JSON.stringify(signedCookiePayload)).toString('base64');
            const cookieOpts = {
                maxAge: COOKIE_MAX_AGE,
                expires: new Date(expiresAt),
                path: '/',
                sameSite: 'lax' as const,
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
            };
            try { cookieStore.set(COOKIE_NAME, cookieVal, cookieOpts); } catch {}
            emitLiveChatStarted({ chat, messages: [welcomeMsg] });
            await notifyDeveloperAllowed({
                moduleSlug: 'live-chats',
                type: 'live_chat_started',
                title: `New Live Chat: ${visitorName}`,
                message: visitorEmail ? `Visitor (${visitorEmail}) started a live support chat.` : 'A visitor started a live support chat.',
                link: `/developer/live-chats/${chat.id}`,
                referenceType: 'live_chat',
                referenceId: chat.id,
            });
            const response = NextResponse.json({
                success: true,
                chat,
                messages: [welcomeMsg],
                cookieData: clientCookieData,
            });
            response.cookies.set(COOKIE_NAME, cookieVal, cookieOpts);
            return response;
        }
        const rawCookie = request.cookies.get(COOKIE_NAME)?.value || cookieStore.get(COOKIE_NAME)?.value;
        const verifiedCookie = parseVerifiedCookieData(rawCookie);
        if (action === 'send_message') {
            const chatId = Number(body.chat_id || verifiedCookie?.chatId);
            const message = (body.message || '').trim();
            const senderName = (body.sender_name || 'Visitor').trim().slice(0, 120);
            if (!chatId || !message) {
                return NextResponse.json({ success: false, error: 'Chat ID and message are required.' }, { status: 400 });
            }
            if (!verifiedCookie || Number(verifiedCookie.chatId) !== chatId) {
                return NextResponse.json({ success: false, error: 'Unauthorized live chat session.' }, { status: 401 });
            }
            const chatCheck = await queryDb(
                'SELECT id, status FROM live_chats WHERE id = $1 AND session_id = $2 LIMIT 1',
                [chatId, verifiedCookie.sessionId]
            );
            if (chatCheck.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Chat session not found or expired.' }, { status: 404 });
            }
            if (String(chatCheck.rows[0]?.status || '').toUpperCase() === 'CLOSED') {
                return NextResponse.json({ success: false, error: 'This live chat session has ended. Please start a new chat.' }, { status: 400 });
            }
            const msgRes = await queryDb(
                `INSERT INTO live_chat_messages (chat_id, sender_type, sender_name, message)
                 VALUES ($1, 'VISITOR', $2, $3)
                 RETURNING id, chat_id, sender_type, sender_name, message, created_at`,
                [chatId, senderName, message]
            );
            const updatedChatRes = await queryDb(
                `UPDATE live_chats SET updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING ${PUBLIC_CHAT_COLUMNS}`,
                [chatId]
            );
            emitLiveChatMessage({ chatId, message: msgRes.rows[0], chat: updatedChatRes.rows[0] });
            await notifyDeveloperAllowed({
                moduleSlug: 'live-chats',
                type: 'live_chat_message',
                title: `Live Chat Message from ${senderName}`,
                message: message.slice(0, 220),
                link: `/developer/live-chats/${chatId}`,
                referenceType: 'live_chat',
                referenceId: chatId,
            });
            return NextResponse.json({ success: true, message: msgRes.rows[0] });
        }
        if (action === 'end_chat' || action === 'clear') {
            const chatId = verifiedCookie?.chatId ? Number(verifiedCookie.chatId) : null;
            if (chatId && verifiedCookie?.sessionId) {
                const closedRes = await queryDb(
                    `UPDATE live_chats SET status = 'CLOSED', ended_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND session_id = $2 RETURNING ${PUBLIC_CHAT_COLUMNS}`,
                    [chatId, verifiedCookie.sessionId]
                );
                if (closedRes.rows[0]) {
                    emitLiveChatUpdated({ chatId, chat: closedRes.rows[0] });
                }
            }
            try { cookieStore.delete(COOKIE_NAME); } catch {}
            const response = NextResponse.json({ success: true, message: 'Chat session ended and cookies cleared.' });
            response.cookies.delete(COOKIE_NAME);
            return response;
        }
        return NextResponse.json({ success: false, error: `Unknown action: ${action}` }, { status: 400 });
    } catch (error: any) {
        console.error('Error in home live chat POST:', error);
        return NextResponse.json({ success: false, error: 'Failed to process live chat action.' }, { status: 500 });
    }
}

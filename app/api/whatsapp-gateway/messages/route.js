import { NextResponse } from 'next/server';
import { gatewayFetch, getGatewayConfig } from '@/lib/whatsappGateway';

function normalizeJid(phoneOrJid) {
  const s = String(phoneOrJid || '').trim();
  if (!s) return '';
  if (s.includes('@')) return s;
  return `${s.replace(/[^0-9]/g, '')}@s.whatsapp.net`;
}

function mapGatewayMessage(row) {
  let raw = row.raw_json;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = null;
    }
  }

  const msgObj = raw?.message || {};
  const ctxInfo =
    msgObj.extendedTextMessage?.contextInfo ||
    msgObj.imageMessage?.contextInfo ||
    msgObj.videoMessage?.contextInfo ||
    msgObj.documentMessage?.contextInfo ||
    null;

  let quotedMsg = null;
  if (ctxInfo?.quotedMessage) {
    const q = ctxInfo.quotedMessage;
    const participant = String(ctxInfo.participant || '').split('@')[0].split(':')[0];
    const chatUser = String(row.chat_jid || '').split('@')[0].split(':')[0];
    const quotedFromMe = participant ? participant !== chatUser : Boolean(raw?.key?.fromMe);
    quotedMsg = {
      id: ctxInfo.stanzaId || null,
      body:
        q.conversation ||
        q.extendedTextMessage?.text ||
        q.imageMessage?.caption ||
        q.documentMessage?.fileName ||
        'Media',
      fromMe: quotedFromMe,
      type: q.imageMessage ? 'image' : q.documentMessage ? 'document' : 'chat',
      hasMedia: Boolean(q.imageMessage || q.videoMessage || q.documentMessage),
    };
  }

  const ts = row.message_timestamp
    ? Math.floor(new Date(row.message_timestamp).getTime() / 1000)
    : row.created_at
    ? Math.floor(new Date(row.created_at).getTime() / 1000)
    : Math.floor(Date.now() / 1000);

  const isDeleted = row.status === 'revoked';
  const typeMap = {
    text: 'chat',
    conversation: 'chat',
    extendedtext: 'chat',
    image: 'image',
    video: 'video',
    document: 'document',
    audio: 'ptt',
    sticker: 'sticker',
  };
  const normType = isDeleted
    ? 'revoked'
    : typeMap[String(row.message_type || '').toLowerCase()] || row.message_type || 'chat';

  const innerMsg =
    msgObj.ephemeralMessage?.message ||
    msgObj.viewOnceMessage?.message ||
    msgObj.viewOnceMessageV2?.message ||
    msgObj;

  const fallbackText =
    innerMsg.conversation ||
    innerMsg.extendedTextMessage?.text ||
    innerMsg.imageMessage?.caption ||
    innerMsg.videoMessage?.caption ||
    innerMsg.documentMessage?.caption ||
    innerMsg.documentMessage?.fileName ||
    '';

  const ackMap = { received: 0, sent: 1, delivered: 2, read: 3, played: 3 };

  const reactions = Array.isArray(raw?._reactions)
    ? raw._reactions.map((r) => ({
        emoji: r.emoji,
        senderId: r.sender,
        fromMe: r.sender === 'me',
      }))
    : [];

  const senderJid = raw?.key?.participant || raw?.participant || '';
  const senderPhone = String(senderJid).split('@')[0].split(':')[0];
  const senderName = raw?.pushName || senderPhone || null;

  return {
    dbId: row.id,
    id: row.message_id || String(row.id),
    _serialized: row.message_id || String(row.id),
    body: isDeleted ? '' : (row.message_text || fallbackText || ''),
    fromMe: row.direction === 'out',
    senderName,
    senderPhone: senderPhone || null,
    timestamp: ts,
    type: normType,
    hasMedia: ['image', 'video', 'document', 'ptt', 'sticker'].includes(normType),
    isDeleted,
    ack: ackMap[row.status] ?? 1,
    quotedMsg,
    reactions,
    filename:
      msgObj.documentMessage?.fileName ||
      (normType === 'document' ? row.message_text || 'Document' : null),
    mimetype:
      msgObj.imageMessage?.mimetype ||
      msgObj.videoMessage?.mimetype ||
      msgObj.documentMessage?.mimetype ||
      null,
  };
}

export async function GET(req) {
  const { accountId } = await getGatewayConfig();
  const phoneOrJid = req.nextUrl.searchParams.get('jid') || req.nextUrl.searchParams.get('phone') || '';
  const jid = normalizeJid(phoneOrJid);
  if (!jid) {
    return NextResponse.json(
      { success: false, error: { code: 'JID_REQUIRED', message: 'jid or phone is required' } },
      { status: 400 }
    );
  }

  const limit = req.nextUrl.searchParams.get('limit') || '50';
  const beforeId = req.nextUrl.searchParams.get('before_id') || '';
  const params = new URLSearchParams({ limit });
  if (beforeId) params.set('before_id', beforeId);
  if (accountId) params.set('account_id', accountId);

  const result = await gatewayFetch(
    `/api/v1/public/chats/${encodeURIComponent(jid)}/messages?${params.toString()}`
  );

  if (!result.ok) {
    return NextResponse.json(result.payload, { status: result.status });
  }

  const rawRows = result.payload.data || [];
  const extraReactions = new Map();
  const nonReactionRows = [];

  for (const row of rawRows) {
    if (String(row.message_type || '').toLowerCase() === 'reaction') {
      let raw = row.raw_json;
      if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch { raw = null; } }
      const rx = raw?.message?.reactionMessage;
      const targetId = rx?.key?.id;
      if (targetId && (rx?.text || row.message_text)) {
        const list = extraReactions.get(targetId) || [];
        list.push({ emoji: rx?.text || row.message_text, senderId: row.direction === 'out' ? 'me' : row.chat_jid, fromMe: row.direction === 'out' });
        extraReactions.set(targetId, list);
      }
      continue;
    }
    nonReactionRows.push(row);
  }

  const mapped = nonReactionRows.map((row) => {
    const m = mapGatewayMessage(row);
    const extra = extraReactions.get(m.id);
    if (extra && extra.length > 0 && m.reactions.length === 0) {
      m.reactions = extra;
    }
    return m;
  });
  return NextResponse.json({ success: true, data: mapped, jid });
}

export async function POST(req) {
  const { accountId } = await getGatewayConfig();
  const body = await req.json().catch(() => ({}));
  const jid = normalizeJid(body.jid || body.phone);
  if (!jid) {
    return NextResponse.json(
      { success: false, error: { code: 'JID_REQUIRED', message: 'jid or phone is required' } },
      { status: 400 }
    );
  }

  const result = await gatewayFetch(
    `/api/v1/public/chats/${encodeURIComponent(jid)}/read`,
    {
      method: 'POST',
      body: JSON.stringify({ ...(accountId ? { account_id: accountId } : {}) }),
    }
  );
  return NextResponse.json(result.payload, { status: result.status });
}


import { NextResponse } from 'next/server';
import { gatewayFetch, getGatewayConfig } from '@/lib/whatsappGateway';

export async function POST(req) {
  const { accountId } = await getGatewayConfig();
  const body = await req.json().catch(() => ({}));
  const action = body.action || 'text';
  const basePayload = accountId ? { account_id: accountId } : {};

  if (action === 'text') {
    const result = await gatewayFetch('/api/v1/public/messages/text', {
      method: 'POST',
      body: JSON.stringify({ ...basePayload, to: body.to, text: body.text }),
    });
    return NextResponse.json(result.payload, { status: result.status });
  }

  if (action === 'reply') {
    const result = await gatewayFetch('/api/v1/public/messages/reply', {
      method: 'POST',
      body: JSON.stringify({
        ...basePayload,
        message_id: body.messageId,
        text: body.text,
      }),
    });
    return NextResponse.json(result.payload, { status: result.status });
  }

  if (action === 'react') {
    const result = await gatewayFetch('/api/v1/public/messages/react', {
      method: 'POST',
      body: JSON.stringify({
        ...basePayload,
        message_id: body.messageId,
        reaction: body.reaction,
      }),
    });
    return NextResponse.json(result.payload, { status: result.status });
  }

  if (action === 'delete') {
    const params = new URLSearchParams();
    if (accountId) params.set('account_id', accountId);
    if (body.everyone === false) params.set('everyone', 'false');
    const qs = params.toString() ? `?${params.toString()}` : '';
    const result = await gatewayFetch(
      `/api/v1/public/messages/${encodeURIComponent(body.messageId)}${qs}`,
      { method: 'DELETE' }
    );
    return NextResponse.json(result.payload, { status: result.status });
  }

  if (action === 'media') {
    const mime = String(body.mimetype || '').toLowerCase();
    let kind = 'document';
    if (mime.startsWith('image/')) kind = 'image';
    else if (mime.startsWith('video/')) kind = 'video';
    else if (mime.startsWith('audio/')) kind = 'audio';

    const mediaObj = body.url
      ? { url: body.url, mimetype: body.mimetype, filename: body.filename }
      : { base64: body.mediaData, mimetype: body.mimetype, filename: body.filename };

    const result = await gatewayFetch(`/api/v1/public/messages/${kind}`, {
      method: 'POST',
      body: JSON.stringify({
        ...basePayload,
        to: body.to,
        caption: body.caption || '',
        [kind]: mediaObj,
      }),
    });
    return NextResponse.json(result.payload, { status: result.status });
  }

  if (action === 'template') {
    const result = await gatewayFetch('/api/v1/public/messages/template', {
      method: 'POST',
      body: JSON.stringify({
        ...basePayload,
        to: body.to,
        template_id: body.templateId,
        template_name: body.templateName,
        variables: body.variables || {},
      }),
    });
    return NextResponse.json(result.payload, { status: result.status });
  }

  return NextResponse.json(
    { success: false, error: { code: 'INVALID_ACTION', message: `Unsupported action: ${action}` } },
    { status: 400 }
  );
}


import { NextResponse } from 'next/server';
import { getGatewayConfig } from '@/lib/whatsappGateway';

export async function GET(req, { params }) {
  const { messageId } = await params;
  const { baseUrl, apiKey, userId, accountId } = await getGatewayConfig();

  if (!baseUrl || !apiKey) {
    return NextResponse.json(
      { success: false, error: { code: 'GATEWAY_NOT_CONFIGURED', message: 'Gateway not configured' } },
      { status: 400 }
    );
  }

  const query = accountId ? `?account_id=${encodeURIComponent(accountId)}` : '';
  const url = `${baseUrl}/api/v1/public/messages/${encodeURIComponent(messageId)}/media${query}`;

  try {
    const res = await fetch(url, {
      headers: {
        'x-api-key': apiKey,
        ...(userId ? { 'x-user-id': userId } : {}),
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: { code: 'MEDIA_NOT_FOUND', message: 'Media unavailable' } },
        { status: res.status }
      );
    }

    const contentType = res.headers.get('content-type') || 'application/octet-stream';
    const contentDisposition = res.headers.get('content-disposition') || 'inline';
    const arrayBuffer = await res.arrayBuffer();

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': contentDisposition,
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: { code: 'MEDIA_FETCH_ERROR', message: err.message } },
      { status: 502 }
    );
  }
}


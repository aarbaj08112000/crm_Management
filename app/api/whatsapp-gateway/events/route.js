import { getGatewayConfig } from '@/lib/whatsappGateway';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req) {
  const { baseUrl, apiKey, userId, accountId } = await getGatewayConfig();

  if (!baseUrl || !apiKey) {
    return new Response('Gateway not configured', { status: 400 });
  }

  const query = accountId ? `?account_id=${encodeURIComponent(accountId)}` : '';
  const url = `${baseUrl}/api/v1/public/events${query}`;

  const upstream = await fetch(url, {
    headers: {
      'x-api-key': apiKey,
      ...(userId ? { 'x-user-id': userId } : {}),
      Accept: 'text/event-stream',
    },
    signal: req.signal,
    cache: 'no-store',
  }).catch(() => null);

  if (!upstream || !upstream.ok || !upstream.body) {
    return new Response('Unable to connect to gateway event stream', { status: 502 });
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}


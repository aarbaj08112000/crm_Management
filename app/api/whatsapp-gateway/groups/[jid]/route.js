import { NextResponse } from 'next/server';
import { gatewayFetch, getGatewayConfig } from '@/lib/whatsappGateway';

export async function POST(req, context) {
  try {
    const { jid } = await context.params;
    const body = await req.json();
    const { accountId } = await getGatewayConfig();
    const action = body?.action;

    if (!jid) {
      return NextResponse.json({ error: 'Group JID is required' }, { status: 400 });
    }

    if (action === 'picture') {
      const result = await gatewayFetch(
        `/api/v1/public/groups/${encodeURIComponent(jid)}/picture`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            account_id: accountId || undefined,
            image: body?.image,
          }),
        }
      );
      return NextResponse.json(result.payload, { status: result.status });
    }

    if (action === 'description') {
      const result = await gatewayFetch(
        `/api/v1/public/groups/${encodeURIComponent(jid)}/description`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            account_id: accountId || undefined,
            description: body?.description || '',
          }),
        }
      );
      return NextResponse.json(result.payload, { status: result.status });
    }

    return NextResponse.json({ error: 'Unsupported group action' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || 'Group update failed' },
      { status: 500 }
    );
  }
}


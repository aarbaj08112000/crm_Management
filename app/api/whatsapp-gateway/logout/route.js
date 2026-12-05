import { NextResponse } from 'next/server';
import { gatewayFetch, getGatewayConfig, updateGatewayRuntime } from '@/lib/whatsappGateway';

export async function POST(req) {
  const { accountId } = await getGatewayConfig();
  const body = await req.json().catch(() => ({}));

  const result = await gatewayFetch('/api/v1/public/account/logout', {
    method: 'POST',
    body: JSON.stringify({
      ...(accountId ? { account_id: accountId } : {}),
      reset: body.reset !== false,
    }),
  });

  if (result.ok) {
    await updateGatewayRuntime({
      phoneNumber: null,
      status: 'disconnected',
    });
  }

  return NextResponse.json(result.payload, { status: result.status });
}

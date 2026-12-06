import { NextResponse } from 'next/server';
import {
  gatewayFetch,
  getGatewayConfig,
  provisionGatewayAccount,
  updateGatewayRuntime,
} from '@/lib/whatsappGateway';

export async function POST(req) {
  const cfg = await getGatewayConfig();
  const body = await req.json().catch(() => ({}));

  if (!cfg.apiKey) {
    const prov = await provisionGatewayAccount(body.name);
    return NextResponse.json(prov.payload, { status: prov.status });
  }

  let result = await gatewayFetch('/api/v1/public/account/connect', {
    method: 'POST',
    body: JSON.stringify({
      ...(cfg.accountId ? { account_id: cfg.accountId } : {}),
      name: body.name || process.env.NEXT_PUBLIC_SYSTEM_NAME || 'CRM WhatsApp',
      reset: Boolean(body.reset),
    }),
  });

  // If the stored API key was revoked/invalidated, re-provision automatically
  if (!result.ok && ['INVALID_API_KEY', 'API_KEY_REQUIRED'].includes(result.payload?.error?.code)) {
    const prov = await provisionGatewayAccount(body.name, true);
    return NextResponse.json(prov.payload, { status: prov.status });
  }

  if (result.ok && result.payload?.data) {
    const d = result.payload.data;
    await updateGatewayRuntime({
      userId: d.user_id ? String(d.user_id) : undefined,
      accountId: d.account_id || undefined,
      phoneNumber: d.phone || null,
      status: d.status || 'connecting',
    });
  }

  return NextResponse.json(result.payload, { status: result.status });
}

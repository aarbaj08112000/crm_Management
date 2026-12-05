import { NextResponse } from 'next/server';
import {
  gatewayFetch,
  getGatewayConfig,
  provisionGatewayAccount,
  updateGatewayRuntime,
} from '@/lib/whatsappGateway';

export async function GET(req) {
  const cfg = await getGatewayConfig();
  const autoConnect = req.nextUrl.searchParams.get('autoConnect') === '1';

  // If no API key is configured yet, auto-provision user + account + API key on whatsapp-multitenant
  if (!cfg.apiKey) {
    if (!autoConnect) {
      return NextResponse.json({
        success: true,
        data: { status: 'disconnected', qr: null, phone: null, needs_provision: true },
      });
    }
    const prov = await provisionGatewayAccount();
    return NextResponse.json(prov.payload, { status: prov.status });
  }

  const query = cfg.accountId ? `?account_id=${encodeURIComponent(cfg.accountId)}` : '';
  let result = await gatewayFetch(`/api/v1/public/status${query}`);

  if (!result.ok && result.payload?.error?.code === 'ACCOUNT_NOT_FOUND' && autoConnect) {
    result = await gatewayFetch('/api/v1/public/account/connect', {
      method: 'POST',
      body: JSON.stringify({
        ...(cfg.accountId ? { account_id: cfg.accountId } : {}),
        name: process.env.NEXT_PUBLIC_SYSTEM_NAME || 'CRM WhatsApp',
      }),
    });
  }

  if (result.ok && result.payload?.data) {
    const d = result.payload.data;
    await updateGatewayRuntime({
      userId: d.user_id ? String(d.user_id) : undefined,
      accountId: d.account_id || undefined,
      phoneNumber: d.phone || null,
      status: d.status || 'disconnected',
    });
  }

  return NextResponse.json(result.payload, { status: result.status });
}

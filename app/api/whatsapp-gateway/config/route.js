import { NextResponse } from 'next/server';
import { getGatewayConfig, saveGatewayConfig } from '@/lib/whatsappGateway';

export async function GET() {
  const cfg = await getGatewayConfig();
  const masked = cfg.apiKey
    ? `${cfg.apiKey.slice(0, 10)}••••${cfg.apiKey.slice(-4)}`
    : '';

  return NextResponse.json({
    success: true,
    data: {
      configured: Boolean(cfg.baseUrl && cfg.apiKey),
      gateway_url: cfg.baseUrl,
      has_api_key: Boolean(cfg.apiKey),
      api_key_masked: masked,
      user_id: cfg.userId,
      account_id: cfg.accountId,
      phone_number: cfg.phoneNumber,
      status: cfg.status,
    },
  });
}

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  if (!body.gateway_url && !body.api_key) {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: 'gateway_url or api_key is required' } },
      { status: 400 }
    );
  }

  const saved = await saveGatewayConfig({
    gatewayUrl: body.gateway_url,
    apiKey: body.api_key,
    userId: body.user_id,
    accountId: body.account_id,
  });

  return NextResponse.json({
    success: true,
    data: {
      configured: Boolean(saved.baseUrl && saved.apiKey),
      gateway_url: saved.baseUrl,
      has_api_key: Boolean(saved.apiKey),
      user_id: saved.userId,
      account_id: saved.accountId,
    },
  });
}


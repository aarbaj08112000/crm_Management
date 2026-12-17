import { NextResponse } from 'next/server';
import { gatewayFetch, getGatewayConfig } from '@/lib/whatsappGateway';

export async function POST(req) {
  try {
    const body = await req.json();
    const { accountId } = await getGatewayConfig();
    const phones = Array.isArray(body?.phones) ? body.phones : [];

    if (phones.length === 0) {
      return NextResponse.json({ success: true, data: {} });
    }

    const result = await gatewayFetch('/api/v1/public/profile-pictures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        account_id: accountId || undefined,
        phones,
      }),
    });

    return NextResponse.json(result.payload, { status: result.status });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch profile pictures' },
      { status: 500 }
    );
  }
}


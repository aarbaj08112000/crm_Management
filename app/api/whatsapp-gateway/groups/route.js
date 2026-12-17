import { NextResponse } from 'next/server';
import { gatewayFetch, getGatewayConfig } from '@/lib/whatsappGateway';

export async function POST(req) {
  try {
    const body = await req.json();
    const { accountId } = await getGatewayConfig();
    const subject = String(body?.subject || '').trim();
    const participants = Array.isArray(body?.participants) ? body.participants : [];

    if (!subject) {
      return NextResponse.json(
        { error: 'Group name is required' },
        { status: 400 }
      );
    }

    if (participants.length === 0) {
      return NextResponse.json(
        { error: 'Select at least one participant' },
        { status: 400 }
      );
    }

    const result = await gatewayFetch('/api/v1/public/groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        account_id: accountId || undefined,
        subject,
        participants,
      }),
    });

    return NextResponse.json(result.payload, { status: result.status });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || 'Failed to create group' },
      { status: 500 }
    );
  }
}


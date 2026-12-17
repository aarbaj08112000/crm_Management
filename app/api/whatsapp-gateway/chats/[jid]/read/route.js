import { NextResponse } from 'next/server';
import { gatewayRequest } from '@/lib/whatsappGateway';

export const dynamic = 'force-dynamic';

export async function POST(req, { params }) {
  try {
    const { jid } = await params;
    const data = await gatewayRequest(
      `/api/v1/public/chats/${encodeURIComponent(jid)}/read`,
      { method: 'POST' }
    );
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: error.status || 500 }
    );
  }
}


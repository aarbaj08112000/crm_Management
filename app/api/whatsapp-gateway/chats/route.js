import { NextResponse } from 'next/server';
import { gatewayFetch, getGatewayConfig } from '@/lib/whatsappGateway';

export async function GET() {
  const { accountId } = await getGatewayConfig();
  const query = accountId ? `?account_id=${encodeURIComponent(accountId)}` : '';
  const result = await gatewayFetch(`/api/v1/public/chats${query}`);
  return NextResponse.json(result.payload, { status: result.status });
}

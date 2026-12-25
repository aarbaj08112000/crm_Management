import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');

export async function middleware(request) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith('/login') ||
    pathname.startsWith('/about') ||
    pathname.startsWith('/privacy-policy') ||
    pathname.startsWith('/terms') ||
    pathname.startsWith('/api/auth') ||
    (pathname === '/api/settings' && request.method === 'GET') ||
    pathname.startsWith('/api/webhook') ||
    pathname.startsWith('/api/whatsapp-rp/webhook') ||
    pathname.startsWith('/api/cron') ||
    pathname.startsWith('/api/debug-emails') ||
    pathname.startsWith('/api/smartoperator/voice') ||
    pathname.startsWith('/api/smartoperator/status') ||
    pathname.startsWith('/api/smartoperator/recording') ||
    pathname.startsWith('/api/smartoperator/play') ||
    pathname.startsWith('/api/mobile-bridge/logs') ||
    pathname.startsWith('/api/vonage/voice') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/uploads/templates/') ||
    pathname.startsWith('/uploads/mobile-app/') ||
    pathname.startsWith('/downloads/') ||
    pathname.startsWith('/socket.io') ||
    pathname.startsWith('/api/socket') ||
    pathname === '/favicon.ico' ||
    pathname.match(/\.(png|jpe?g|gif|svg|webp|ico|apk)$/i)
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get('token')?.value;

  if (!token) {
    // Return JSON 401 for API calls instead of redirecting to login page
    if (pathname.startsWith('/api')) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  try {
    await jwtVerify(token, JWT_SECRET);
    return NextResponse.next();
  } catch (error) {
    if (pathname.startsWith('/api')) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }
}

export const config = {
  matcher: ['/((?!api/auth|_next/static|_next/image|favicon.ico).*)'],
};

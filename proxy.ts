import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken, dashboardPathForRole } from '@/lib/auth';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/login') || pathname.startsWith('/api/auth')) {
    return NextResponse.next();
  }

  const token = request.cookies.get('ds_session')?.value;
  const session = token ? await verifyToken(token) : null;

  if (!session) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (pathname.startsWith('/dashboard/admin') && session.role !== 'admin') {
    return NextResponse.redirect(new URL(dashboardPathForRole(session.role), request.url));
  }
  if (pathname.startsWith('/dashboard/user') && session.role !== 'user') {
    return NextResponse.redirect(new URL(dashboardPathForRole(session.role), request.url));
  }
  if (pathname.startsWith('/dashboard/sub-dsa') && session.role !== 'sub_dsa') {
    return NextResponse.redirect(new URL(dashboardPathForRole(session.role), request.url));
  }
  if (pathname.startsWith('/dashboard/cp') && session.role !== 'channel_partner') {
    return NextResponse.redirect(new URL(dashboardPathForRole(session.role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*'],
};

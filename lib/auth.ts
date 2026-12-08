import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET ?? 'fallback-secret-change-me');
const COOKIE = 'ds_session';

export type UserRole = 'admin' | 'user' | 'sub_dsa' | 'channel_partner';

export interface SessionPayload {
  userId: string;
  role: UserRole;
  name: string;
  avatarVersion?: number | null;
}

export function dashboardPathForRole(role: UserRole): string {
  if (role === 'admin') return '/dashboard/admin';
  if (role === 'user') return '/dashboard/user';
  if (role === 'sub_dsa') return '/dashboard/sub-dsa';
  return '/dashboard/cp';
}

export async function signToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(SECRET);
}

export async function verifyToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    const rawRole = String(payload.role ?? '');
    const role: UserRole =
      rawRole === 'admin'
        ? 'admin'
        : rawRole === 'user' || rawRole === 'platform_admin'
          ? 'user'
          : rawRole === 'sub_dsa'
            ? 'sub_dsa'
            : 'channel_partner';
    return {
      userId: String(payload.userId),
      role,
      name: String(payload.name ?? ''),
      avatarVersion: typeof payload.avatarVersion === 'number' ? payload.avatarVersion : null,
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  return verifyToken(token);
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 8,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}

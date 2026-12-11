import { cookies } from 'next/headers';
import { ADMIN_COOKIE, verifySessionToken } from '@/lib/admin-session';

/**
 * Whether the current request carries a valid admin session. For public pages that show extra
 * detail to the admin — /admin itself is gated by the proxy and never needs this.
 */
export async function isAdmin(): Promise<boolean> {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return false;
  const store = await cookies();
  return verifySessionToken(store.get(ADMIN_COOKIE)?.value, secret);
}

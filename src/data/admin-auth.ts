/**
 * Shared server-only authentication, CSRF and private-response helpers for
 * `/moderar` and `/moderar/editar/[id]` (spec 005: RF-12; spec 011: RF-1, RF-3).
 */
import { MODERATION_PASSWORD, MODERATION_USER } from 'astro:env/server';
import { isValidBasicCredentials, parseBasicAuthHeader } from '../lib/submissions';

export const PRIVATE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
} as const;

/**
 * Verifies HTTP Basic Auth against `MODERATION_USER` / `MODERATION_PASSWORD` in constant time.
 * - Returns 503 (fail closed) if moderation credentials are not configured.
 * - Returns 401 with `WWW-Authenticate` and empty body if credentials are missing or invalid.
 * - Returns `null` when authorized.
 */
export function requireAdminAuth(request: Request): Response | null {
  const expectedUser = MODERATION_USER;
  const expectedPassword = MODERATION_PASSWORD;

  if (
    typeof expectedUser !== 'string' ||
    expectedUser.trim() === '' ||
    typeof expectedPassword !== 'string' ||
    expectedPassword.trim() === ''
  ) {
    return new Response(null, { status: 503, headers: PRIVATE_HEADERS });
  }

  const providedCredentials = parseBasicAuthHeader(request.headers.get('authorization'));
  if (
    !isValidBasicCredentials(providedCredentials, {
      user: expectedUser,
      password: expectedPassword,
    })
  ) {
    return new Response(null, {
      status: 401,
      headers: {
        ...PRIVATE_HEADERS,
        'WWW-Authenticate': 'Basic realm="Moderacion Peca Sano"',
      },
    });
  }

  return null;
}

/**
 * Same-origin CSRF check for admin `POST` actions using `Origin` or `Referer`.
 */
export function isSameOrigin(request: Request, expectedOrigin: string): boolean {
  const originHeader = request.headers.get('origin');
  if (originHeader) {
    return originHeader === expectedOrigin;
  }
  const refererHeader = request.headers.get('referer');
  if (refererHeader) {
    try {
      return new URL(refererHeader).origin === expectedOrigin;
    } catch {
      return false;
    }
  }
  return false;
}

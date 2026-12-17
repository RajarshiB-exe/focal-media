const AUTH_PATHS = new Set(['/login', '/register', '/verify', '/forgot-password', '/reset-password']);

/** Keep auth flows reachable while sending signed-out deep links to the public landing page. */
export function signedOutRedirect(pathname: string): string | null {
  return pathname === '/' || AUTH_PATHS.has(pathname) ? null : '/';
}

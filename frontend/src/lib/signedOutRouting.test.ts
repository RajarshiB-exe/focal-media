import { describe, expect, it } from 'vitest';
import { signedOutRedirect } from './signedOutRouting';

describe('signed-out route handling', () => {
  it('keeps the public landing and account flows reachable', () => {
    for (const path of ['/', '/login', '/register', '/verify', '/forgot-password', '/reset-password']) {
      expect(signedOutRedirect(path)).toBeNull();
    }
  });

  it('redirects signed-out protected and unknown paths to the public landing', () => {
    for (const path of ['/chat', '/messages', '/snaps', '/profile', '/games', '/anything']) {
      expect(signedOutRedirect(path)).toBe('/');
    }
  });
});

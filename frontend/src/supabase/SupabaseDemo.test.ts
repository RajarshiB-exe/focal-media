import { describe, expect, it } from 'vitest';
import { isExpectedLoggedOutSession } from './SupabaseDemo';

describe('creative Spring session restore', () => {
  it('treats unauthenticated and forbidden session checks as logged out', () => {
    expect(isExpectedLoggedOutSession(new Error('Request failed (401)'))).toBe(true);
    expect(isExpectedLoggedOutSession(new Error('Request failed (403)'))).toBe(true);
  });

  it('keeps unexpected session restore failures visible', () => {
    expect(isExpectedLoggedOutSession(new Error('Could not reach Focal Media.'))).toBe(false);
    expect(isExpectedLoggedOutSession(new Error('Request failed (500)'))).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { verificationNotice } from './verificationNotice';

describe('verification signup notice', () => {
  it('confirms when the verification email was sent', () => {
    expect(verificationNotice(true)).toMatch(/email sent/i);
    expect(verificationNotice(true)).toMatch(/check your inbox/i);
  });

  it('clearly reports when the account exists but email delivery failed', () => {
    expect(verificationNotice(false)).toMatch(/account was created/i);
    expect(verificationNotice(false)).toMatch(/couldn't send/i);
    expect(verificationNotice(false)).toMatch(/resend verification email/i);
  });
});

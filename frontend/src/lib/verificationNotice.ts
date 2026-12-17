export function verificationNotice(emailSent: boolean): string {
  return emailSent
    ? 'Verification email sent. Check your inbox for the verification link.'
    : "Your account was created, but we couldn't send the verification email. Use Resend verification email to try again.";
}

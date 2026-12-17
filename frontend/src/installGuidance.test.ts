import { describe, expect, it } from 'vitest';
import { installGuidance } from './InstallHelpButton';

describe('install instructions', () => {
  it('offers Safari Home Screen steps for iPhone browsers', () => {
    expect(installGuidance('Mozilla/5.0 (iPhone) AppleWebKit Safari', 'iPhone', 5).steps[1])
      .toContain('Add to Home Screen');
  });

  it('offers the browser install menu for Android and desktop Chromium', () => {
    expect(installGuidance('Mozilla/5.0 Android Chrome/131', 'Linux armv8l', 5).steps[1]).toContain('Install app');
    expect(installGuidance('Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36', 'MacIntel', 0).steps[0]).toContain('address bar');
  });
});

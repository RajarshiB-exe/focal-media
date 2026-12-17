import { describe, expect, it } from 'vitest';
import { describeHttpFailure, safeResponseDetail } from './httpDiagnostics';

describe('safe HTTP diagnostics', () => {
  it('identifies the failing request and reports a safe server error', () => {
    expect(describeHttpFailure('POST', '/api/v1/snaps/upload', 400, '{"error":"Use a JPEG or PNG image"}'))
      .toBe('POST /api/v1/snaps/upload returned HTTP 400: Use a JPEG or PNG image');
  });

  it('redacts sensitive values and omits non-JSON response bodies', () => {
    expect(safeResponseDetail('{"error":"bad request","token":"secret-value"}')).toBe('bad request');
    expect(safeResponseDetail('{"error":"token=abc123 is invalid"}')).toBe('token=[redacted] is invalid');
    expect(safeResponseDetail('<html>internal proxy diagnostic</html>')).toBe('non-JSON response body omitted');
    expect(safeResponseDetail('')).toBe('empty response body');
  });
});

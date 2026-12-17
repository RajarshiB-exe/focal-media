const SENSITIVE = /\b(token|password|secret|authorization|cookie|session|api[_ -]?key)\b\s*[:=]\s*[^\s,;]+/gi;

export function safeResponseDetail(body: string): string {
  if (!body.trim()) return 'empty response body';
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === 'object' && 'error' in parsed && typeof parsed.error === 'string') {
      return parsed.error.replace(SENSITIVE, '$1=[redacted]').slice(0, 240);
    }
  } catch { /* Non-JSON bodies may contain proxy or framework details; do not display them. */ }
  return 'non-JSON response body omitted';
}

export function describeHttpFailure(method: string, path: string, status: number, body: string): string {
  return `${method} ${path} returned HTTP ${status}: ${safeResponseDetail(body)}`;
}

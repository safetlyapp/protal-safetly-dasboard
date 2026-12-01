type ExternalRequest = {
  method?: 'GET' | 'POST' | 'PATCH';
  headers?: Record<string, string>;
  body?: unknown;
};

export async function requestParentChildApi(
  path: string,
  request: ExternalRequest = {}
) {
  const baseUrl = (
    process.env.PARENT_CHILD_API_URL?.trim() ||
    process.env.BACKEND_API_URL?.trim() ||
    process.env.NEXT_PUBLIC_BACKEND_URL?.trim() ||
    'http://localhost:4000'
  ).replace(/\/$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const target = baseUrl.endsWith('/v1/api')
    ? `${baseUrl}${normalizedPath.replace(/^\/api/, '')}`
    : baseUrl.endsWith('/v1')
      ? `${baseUrl}${normalizedPath}`
      : `${baseUrl}/v1${normalizedPath}`;

  try {
    const response = await fetch(target, {
      method: request.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(request.body ? { 'Content-Type': 'application/json' } : {}),
        ...(request.headers ?? {}),
      },
      body: request.body ? JSON.stringify(request.body) : undefined,
      cache: 'no-store',
    });
    const payload = await response
      .json()
      .catch(() => ({ error: 'External API returned invalid JSON.' }));
    return { status: response.status, payload };
  } catch {
    return {
      status: 503,
      payload: { error: 'Parent/child API is unavailable.' },
    };
  }
}

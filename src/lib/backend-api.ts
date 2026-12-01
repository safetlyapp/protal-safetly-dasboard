type BackendJsonInit = Omit<RequestInit, 'cache'> & {
  cache?: RequestCache;
};

function getBackendBaseUrl() {
  return (
    process.env.BACKEND_API_URL?.trim() ||
    process.env.NEXT_PUBLIC_BACKEND_URL?.trim() ||
    'http://localhost:4000'
  ).replace(/\/$/, '');
}

function getBackendUrl(path: string) {
  const base = getBackendBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (base.endsWith('/v1/api')) {
    return `${base}${normalizedPath.replace(/^\/api/, '')}`;
  }
  if (base.endsWith('/v1')) {
    return `${base}${normalizedPath}`;
  }
  return `${base}/v1${normalizedPath}`;
}

export async function fetchBackendJson<T>(
  path: string,
  init?: BackendJsonInit
): Promise<T> {
  const response = await fetch(getBackendUrl(path), {
    ...init,
    cache: init?.cache ?? 'no-store',
    headers: {
      accept: 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(
      `Backend request failed for ${path} with status ${response.status}`
    );
  }

  return (await response.json()) as T;
}

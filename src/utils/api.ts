/**
 * Resilient fetch utility that automatically retries on transient network disconnects,
 * includes same-origin cookies for HttpOnly session auth, and sends X-Requested-With
 * for CSRF protection on state-changing requests.
 */
export async function apiFetch(
  url: string,
  options: RequestInit = {},
  retries = 2,
  delayMs = 400
): Promise<Response> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'XMLHttpRequest');
  }

  const fetchOptions: RequestInit = {
    credentials: 'same-origin',
    ...options,
    headers,
  };

  let attempt = 0;
  while (true) {
    try {
      const response = await fetch(url, fetchOptions);
      return response;
    } catch (err: any) {
      attempt++;
      if (attempt > retries) {
        if (err?.message === 'Failed to fetch' || err?.name === 'TypeError') {
          throw new Error('Connection to the server failed. Please ensure the server is running and try again.');
        }
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
    }
  }
}

export async function parseApiError(res: Response, fallbackMessage: string): Promise<string> {
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json().catch(() => null);
    if (data && typeof data.error === 'string' && data.error.trim()) {
      return data.error;
    }
  }
  if (res.status === 404) {
    return 'API route not found (404). Make sure vercel.json and api/index.ts are deployed on Vercel.';
  }
  if (res.status >= 500) {
    return `Server error (${res.status}). Check your Vercel Function logs and DATABASE_URL environment variable.`;
  }
  return fallbackMessage;
}

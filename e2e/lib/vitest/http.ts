export type JsonRequestOptions = {
  body?: unknown;
  headers?: Record<string, string>;
  method?: string;
};

export type JsonResult<T> = { body: T; status: number };

/**
 * Decoded JSON plus the HTTP status, for specs that assert a non-2xx answer
 * (a 202 dispatch receipt, a 403 origin refusal) instead of success.
 */
export async function requestJsonResult<T>(
  baseUrl: string,
  path: string,
  options: JsonRequestOptions = {},
): Promise<JsonResult<T>> {
  const { status, text } = await fetchText(baseUrl, path, options);
  return { body: (text ? JSON.parse(text) : null) as T, status };
}

export async function requestJson<T>(baseUrl: string, path: string, options: JsonRequestOptions = {}): Promise<T> {
  const { status, text } = await fetchText(baseUrl, path, options);
  if (status < 200 || status >= 300) {
    throw new Error(`HTTP ${status} ${path}: ${text.slice(0, 500)}`);
  }
  return (text ? JSON.parse(text) : null) as T;
}

async function fetchText(
  baseUrl: string,
  path: string,
  options: JsonRequestOptions = {},
): Promise<{ status: number; text: string }> {
  const response = await fetch(new URL(path, ensureTrailingSlash(baseUrl)), {
    headers: {
      ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
      ...options.headers,
    },
    method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });
  return { status: response.status, text: await response.text() };
}

export async function requestText(
  baseUrl: string,
  path: string,
  options: Pick<JsonRequestOptions, 'headers'> = {},
): Promise<string> {
  const response = await fetch(
    new URL(path, ensureTrailingSlash(baseUrl)),
    options.headers ? { headers: options.headers } : {},
  );
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${path}: ${text.slice(0, 500)}`);
  }
  return text;
}

function ensureTrailingSlash(value: string): string {
  return value.endsWith('/') ? value : `${value}/`;
}

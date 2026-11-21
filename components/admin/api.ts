export interface ApiReply<T = unknown> {
  status: number;
  data: T;
}

/** Small fetch helper for the admin API. Never throws on HTTP errors; check `status`. */
export async function api<T = unknown>(url: string, init?: { method?: string; body?: unknown }): Promise<ApiReply<T>> {
  const res = await fetch(url, {
    method: init?.method ?? 'GET',
    headers: init?.body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: 'same-origin',
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, data };
}

/** Saves text as a file on this device only. Nothing is uploaded. */
export function downloadText(filename: string, text: string, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

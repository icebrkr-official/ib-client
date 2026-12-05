"use client";

export class ClientApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

/** JSON fetch helper for the portal API. Redirects to /login when the session has expired. */
export async function api<T = Record<string, unknown>>(
  url: string,
  init: { method?: string; json?: unknown; body?: BodyInit } = {},
): Promise<T> {
  const res = await fetch(url, {
    method: init.method ?? (init.json !== undefined || init.body ? "POST" : "GET"),
    headers: init.json !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
    credentials: "same-origin",
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string };
  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined") {
      // Full reload on purpose: drops all client state from the expired session.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = `/login?next=${encodeURIComponent(location.pathname)}`;
    }
    throw new ClientApiError(data.error || `Request failed (${res.status})`, res.status, data.code);
  }
  return data;
}

/** Requests a short-lived link and starts the download / opens the preview. */
export async function fileLink(documentId: string, opts: { version?: number; disposition: "inline" | "attachment" }) {
  const { url } = await api<{ url: string }>(`/api/documents/${documentId}/link`, { json: opts });
  return url;
}

export async function downloadDocument(documentId: string, version?: number) {
  const url = await fileLink(documentId, { version, disposition: "attachment" });
  const a = document.createElement("a");
  a.href = url;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

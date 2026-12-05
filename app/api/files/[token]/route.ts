import { resolveSession } from "@/lib/server/session";
import { verifyFileToken } from "@/lib/server/tokens";
import { canReadDocument } from "@/lib/server/access";
import { getDocument, getVersionRecord } from "@/lib/server/data";
import { streamBlob } from "@/lib/server/storage";
import { audit } from "@/lib/server/audit";

function deny(status: number, message: string) {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/** Sandbox for HTML deliverables: scripts run, but in an opaque origin with no
 * access to portal cookies, storage or APIs. */
const HTML_CSP = [
  "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals",
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com data:",
  "img-src data: blob: https:",
  "media-src data: blob: https:",
  "connect-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
  "frame-ancestors 'self'",
].join("; ");

/**
 * GET /api/files/:token — stream a document version. Requires BOTH a valid,
 * unexpired token AND a live session belonging to the same user; permissions
 * are re-checked on every request.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/files/[token]">) {
  const { token } = await ctx.params;
  const payload = verifyFileToken(token);
  if (!payload) return deny(410, "This link has expired. Return to the portal and try again.");

  const session = await resolveSession();
  if (!session.ok || session.user.uid !== payload.u) return deny(401, "Please sign in to the portal to access this file.");
  const user = session.user;

  const doc = await getDocument(payload.d);
  if (!doc || !(await canReadDocument(user, doc))) return deny(404, "File not found.");
  const version = await getVersionRecord(doc.id, payload.v);
  if (!version?.blobId) return deny(404, "File not found.");

  // Clients may only *view* interactive HTML deliverables, inside the portal's
  // viewer: never as a download, and never opened directly in a browser tab
  // (where "Save page as…" would be one click away).
  if (user.role === "client" && (doc.interactive || version.mimeType === "text/html")) {
    if (payload.m !== "inline") return deny(403, "This deliverable can be viewed in the portal but not downloaded.");
    const dest = request.headers.get("sec-fetch-dest");
    if (dest && dest !== "iframe") return deny(403, "Open this deliverable from the icebrkr Client Portal.");
  }

  const blob = await streamBlob(version.blobId);
  if (!blob) return deny(404, "File not found.");

  const inline = payload.m === "inline";
  const isHtml = version.mimeType === "text/html";
  const encoded = encodeURIComponent(version.fileName);
  const ascii = version.fileName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");

  const headers = new Headers({
    "Content-Type": version.mimeType.startsWith("text/") ? `${version.mimeType}; charset=utf-8` : version.mimeType,
    "Content-Length": String(blob.size),
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encoded}`,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  if (isHtml) headers.set("Content-Security-Policy", HTML_CSP);
  else headers.set("Content-Security-Policy", "frame-ancestors 'self'");

  await audit({
    action: inline ? "document.previewed" : "document.downloaded",
    actor: user,
    clientId: doc.clientId,
    targetType: "document",
    targetId: doc.id,
    summary: `${inline ? "Viewed" : "Downloaded"} "${doc.title}" v${version.version} (${version.fileName})`,
    meta: { version: version.version },
    request,
  });

  return new Response(blob.stream, { status: 200, headers });
}

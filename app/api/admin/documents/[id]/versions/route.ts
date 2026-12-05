import { NextResponse } from "next/server";
import { authorize, fail, handler } from "@/lib/server/api";
import { canManageClient } from "@/lib/server/access";
import { validateUpload } from "@/lib/server/files";
import { addVersion } from "@/lib/server/documents";
import { getDocument } from "@/lib/server/data";
import { sendUpdate } from "@/lib/server/updates";
import { audit } from "@/lib/server/audit";

/**
 * POST /api/admin/documents/:id/versions — replace a document with a new
 * version (multipart: file, note, notify, expectedVersion). Earlier versions
 * are retained and remain downloadable.
 */
export const POST = handler(async (request: Request, ctx: RouteContext<"/api/admin/documents/[id]/versions">) => {
  const actor = await authorize(request, "admin");
  const { id } = await ctx.params;
  const doc = await getDocument(id);
  const client = doc ? await canManageClient(actor, doc.clientId) : null;
  if (!doc || !client) throw fail(404, "Document not found.");

  const form = await request.formData().catch(() => {
    throw fail(400, "Expected a multipart form upload.");
  });
  const note = String(form.get("note") ?? "").trim().slice(0, 500);
  const notify = form.get("notify") === "true";
  const expected = Number(form.get("expectedVersion"));
  const file = await validateUpload(form.get("file"));
  if (doc.interactive !== file.isHtml) {
    throw fail(400, doc.interactive ? "Interactive deliverables must be replaced with an HTML file." : "HTML files can only replace interactive deliverables.");
  }

  let version: number;
  try {
    version = await addVersion({
      docId: id,
      file,
      note,
      actor,
      expectedVersion: Number.isFinite(expected) && expected > 0 ? expected : undefined,
    });
  } catch (e) {
    if ((e as { status?: number }).status === 409) throw fail(409, (e as Error).message, "conflict");
    throw e;
  }

  await audit({
    action: "document.version_added",
    actor,
    clientId: doc.clientId,
    targetType: "document",
    targetId: id,
    summary: `Replaced "${doc.title}" with version ${version} (${file.fileName})${note ? ` — ${note}` : ""}`,
    meta: { fileName: file.fileName, size: file.buffer.length, version },
    request,
  });

  let update = null;
  if (notify) {
    update = await sendUpdate({
      client,
      title: `Updated document: ${doc.title} (v${version})`,
      message: note,
      document: await getDocument(id),
      sendEmail: true,
      actor,
      request,
    });
  }
  return NextResponse.json({ ok: true, version, update }, { status: 201 });
});

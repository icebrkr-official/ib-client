import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, db } from "@/lib/server/firebase-admin";
import { authorize, fail, handler, parseJson } from "@/lib/server/api";
import { documentUpdateSchema } from "@/lib/server/schemas";
import { canManageClient } from "@/lib/server/access";
import { getDocument, listUsersByClient } from "@/lib/server/data";
import { audit } from "@/lib/server/audit";

/** PATCH /api/admin/documents/:id — edit details, change access, archive or restore. */
export const PATCH = handler(async (request: Request, ctx: RouteContext<"/api/admin/documents/[id]">) => {
  const actor = await authorize(request, "admin");
  const { id } = await ctx.params;
  const doc = await getDocument(id);
  if (!doc || !(await canManageClient(actor, doc.clientId))) throw fail(404, "Document not found.");
  const body = await parseJson(request, documentUpdateSchema);

  if (body.access) {
    if (body.access.mode === "restricted") {
      const members = new Set((await listUsersByClient(doc.clientId)).map((u) => u.uid));
      if (!body.access.userIds.length) throw fail(400, "Select at least one user for restricted access.");
      if (body.access.userIds.some((u) => !members.has(u))) throw fail(400, "Restricted access can only include this client's users.");
    } else {
      body.access.userIds = [];
    }
  }

  await db()
    .collection(COLLECTIONS.documents)
    .doc(id)
    .update({ ...body, updatedAt: FieldValue.serverTimestamp() });

  const base = { actor, clientId: doc.clientId, targetType: "document", targetId: id, request } as const;
  if (body.status && body.status !== doc.status) {
    await audit({
      ...base,
      action: body.status === "archived" ? "document.archived" : "document.restored",
      summary: `${body.status === "archived" ? "Archived" : "Restored"} "${doc.title}"`,
    });
  }
  if (body.access) {
    await audit({
      ...base,
      action: "document.access_changed",
      summary: `Access for "${doc.title}" set to ${body.access.mode === "all" ? "all client users" : `${body.access.userIds.length} selected user(s)`}`,
      meta: { access: body.access },
    });
  }
  if (body.title !== undefined || body.description !== undefined || body.category !== undefined) {
    await audit({ ...base, action: "document.updated", summary: `Updated details of "${body.title ?? doc.title}"` });
  }
  return NextResponse.json({ ok: true });
});

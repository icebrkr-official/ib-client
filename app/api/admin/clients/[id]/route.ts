import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, db } from "@/lib/server/firebase-admin";
import { authorize, fail, handler, parseJson } from "@/lib/server/api";
import { clientUpdateSchema } from "@/lib/server/schemas";
import { canManageClient } from "@/lib/server/access";
import { getUser } from "@/lib/server/data";
import { audit } from "@/lib/server/audit";

/**
 * PATCH /api/admin/clients/:id — update a client. Any admin may edit
 * details and project information; only super admins may change status or
 * account-manager assignments.
 */
export const PATCH = handler(async (request: Request, ctx: RouteContext<"/api/admin/clients/[id]">) => {
  const actor = await authorize(request, "admin");
  const { id } = await ctx.params;
  const client = await canManageClient(actor, id);
  if (!client) throw fail(404, "Client not found.");
  const body = await parseJson(request, clientUpdateSchema);

  if ((body.status !== undefined || body.adminIds !== undefined) && actor.role !== "super_admin") {
    throw fail(403, "Only a super admin can change client status or account managers.");
  }
  if (body.adminIds) {
    for (const uid of body.adminIds) {
      const u = await getUser(uid);
      if (!u || u.role === "client") throw fail(400, "Only administrators can be assigned to a client.");
    }
  }

  await db()
    .collection(COLLECTIONS.clients)
    .doc(id)
    .update({ ...body, updatedAt: FieldValue.serverTimestamp() });

  if (body.status && body.status !== client.status) {
    await audit({
      action: body.status === "active" ? "client.activated" : "client.deactivated",
      actor,
      clientId: id,
      targetType: "client",
      targetId: id,
      summary: `${body.status === "active" ? "Activated" : "Deactivated"} client "${client.name}"`,
      request,
    });
  }
  const changed = Object.keys(body).filter((k) => k !== "status");
  if (changed.length) {
    await audit({
      action: "client.updated",
      actor,
      clientId: id,
      targetType: "client",
      targetId: id,
      summary: `Updated client "${body.name ?? client.name}" (${changed.join(", ")})`,
      meta: body.adminIds ? { adminIds: body.adminIds } : undefined,
      request,
    });
  }
  return NextResponse.json({ ok: true });
});

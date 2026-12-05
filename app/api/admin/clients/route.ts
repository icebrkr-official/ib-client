import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, db } from "@/lib/server/firebase-admin";
import { authorize, fail, handler, parseJson } from "@/lib/server/api";
import { clientCreateSchema } from "@/lib/server/schemas";
import { getUser } from "@/lib/server/data";
import { audit } from "@/lib/server/audit";

/** POST /api/admin/clients — create a client organisation (super admin). */
export const POST = handler(async (request: Request) => {
  const actor = await authorize(request, "super_admin");
  const body = await parseJson(request, clientCreateSchema);

  for (const id of body.adminIds) {
    const u = await getUser(id);
    if (!u || u.role === "client") throw fail(400, "Only administrators can be assigned to a client.");
  }

  const ref = db().collection(COLLECTIONS.clients).doc();
  await ref.set({
    ...body,
    status: "active",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
    createdBy: actor.uid,
  });
  await audit({
    action: "client.created",
    actor,
    clientId: ref.id,
    targetType: "client",
    targetId: ref.id,
    summary: `Created client "${body.name}"`,
    request,
  });
  return NextResponse.json({ ok: true, id: ref.id }, { status: 201 });
});

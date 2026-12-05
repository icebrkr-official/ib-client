import { NextResponse } from "next/server";
import { authorize, fail, handler, parseJson } from "@/lib/server/api";
import { updateSchema } from "@/lib/server/schemas";
import { canManageClient } from "@/lib/server/access";
import { getDocument } from "@/lib/server/data";
import { sendUpdate } from "@/lib/server/updates";

/**
 * POST /api/admin/updates — "Send Update": notify every authorised user of one
 * client organisation (portal notification + individual emails with a secure
 * portal link) and record it in the audit log.
 */
export const POST = handler(async (request: Request) => {
  const actor = await authorize(request, "admin");
  const body = await parseJson(request, updateSchema);

  const client = await canManageClient(actor, body.clientId);
  if (!client) throw fail(403, "You cannot send updates to this client.");
  if (client.status !== "active") throw fail(400, "This client is inactive. Activate it before sending updates.");

  let document = null;
  if (body.documentId) {
    document = await getDocument(body.documentId);
    if (!document || document.clientId !== client.id) throw fail(400, "The selected document does not belong to this client.");
    if (document.status !== "active") throw fail(400, "The selected document is archived.");
  }

  const result = await sendUpdate({
    client,
    title: body.title,
    message: body.message,
    document,
    sendEmail: body.sendEmail,
    actor,
    request,
  });
  return NextResponse.json({ ok: true, ...result }, { status: 201 });
});

import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize, fail, handler, parseJson } from "@/lib/server/api";
import { canReadDocument } from "@/lib/server/access";
import { getDocument, getVersionRecord } from "@/lib/server/data";
import { createFileToken, fileUrl } from "@/lib/server/tokens";
import { env } from "@/lib/server/env";

const schema = z.object({
  version: z.number().int().positive().optional(),
  disposition: z.enum(["inline", "attachment"]).default("attachment"),
});

/**
 * POST /api/documents/:id/link — issue a short-lived download/preview URL for a
 * document version the caller is allowed to read. The URL is bound to the
 * caller's user id and expires after FILE_LINK_TTL_SECONDS.
 */
export const POST = handler(async (request: Request, ctx: RouteContext<"/api/documents/[id]/link">) => {
  const user = await authorize(request, "any");
  const { id } = await ctx.params;
  const doc = await getDocument(id);
  if (!doc || !(await canReadDocument(user, doc))) throw fail(404, "Document not found.");

  const body = await parseJson(request, schema);
  // Interactive HTML deliverables are view-only for clients: no download links.
  if (user.role === "client" && doc.interactive && body.disposition === "attachment") {
    throw fail(403, "This deliverable can be viewed in the portal but not downloaded.", "view_only");
  }
  const version = body.version ?? doc.currentVersion;
  if (!(await getVersionRecord(id, version))) throw fail(404, "Version not found.");

  const token = createFileToken({ d: id, v: version, u: user.uid, m: body.disposition });
  return NextResponse.json({ url: fileUrl(token), expiresIn: env.fileLinkSeconds });
});

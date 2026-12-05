import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { COLLECTIONS, db } from "@/lib/server/firebase-admin";
import { authorize, handler, parseJson } from "@/lib/server/api";

const schema = z.object({
  ids: z.array(z.string().min(1).max(128)).max(200).optional(),
  all: z.boolean().optional(),
});

/** POST /api/notifications/read — mark notifications read for the signed-in client user. */
export const POST = handler(async (request: Request) => {
  const user = await authorize(request, "client");
  const body = await parseJson(request, schema);

  const snap = await db()
    .collection(COLLECTIONS.notifications)
    .where("recipientIds", "array-contains", user.uid)
    .get();
  const wanted = body.all ? null : new Set(body.ids ?? []);
  const batch = db().batch();
  let count = 0;
  for (const d of snap.docs) {
    if (wanted && !wanted.has(d.id)) continue;
    if ((d.get("readBy") as string[] | undefined)?.includes(user.uid)) continue;
    batch.update(d.ref, { readBy: FieldValue.arrayUnion(user.uid) });
    count++;
  }
  if (count) await batch.commit();
  return NextResponse.json({ ok: true, updated: count });
});

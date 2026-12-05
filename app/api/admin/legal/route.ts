import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, db } from "@/lib/server/firebase-admin";
import { authorize, handler, parseJson } from "@/lib/server/api";
import { legalSchema } from "@/lib/server/schemas";
import { getLegalSettings } from "@/lib/server/data";
import { audit } from "@/lib/server/audit";

/**
 * PUT /api/admin/legal — update the NDA or Terms (super admin). When
 * `requireReacceptance` is true the version is bumped, and every client user
 * must accept the new text before they can use the portal again.
 */
export const PUT = handler(async (request: Request) => {
  const actor = await authorize(request, "super_admin");
  const body = await parseJson(request, legalSchema);
  const current = await getLegalSettings();
  const prev = current[body.kind];
  const version = body.requireReacceptance ? prev.version + 1 : prev.version;

  const batch = db().batch();
  batch.set(
    db().collection(COLLECTIONS.settings).doc("legal"),
    {
      [body.kind]: {
        title: body.title,
        body: body.body,
        version,
        updatedAt: FieldValue.serverTimestamp(),
        updatedByEmail: actor.email,
      },
    },
    { merge: true },
  );
  // Immutable history of every published text.
  batch.set(db().collection(COLLECTIONS.legalVersions).doc(), {
    kind: body.kind,
    title: body.title,
    body: body.body,
    version,
    createdAt: FieldValue.serverTimestamp(),
    createdByEmail: actor.email,
  });
  await batch.commit();

  await audit({
    action: "legal.updated",
    actor,
    targetType: "legal",
    targetId: body.kind,
    summary: `Updated ${body.kind === "nda" ? "NDA" : "Terms and Conditions"} → v${version}${body.requireReacceptance ? " (re-acceptance required)" : " (minor edit)"}`,
    request,
  });
  return NextResponse.json({ ok: true, version });
});

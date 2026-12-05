import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { COLLECTIONS, db } from "@/lib/server/firebase-admin";
import { authorize, fail, handler, parseJson } from "@/lib/server/api";
import { getLegalSettings } from "@/lib/server/data";
import { audit, requestMeta } from "@/lib/server/audit";

const schema = z.object({
  acceptNda: z.literal(true, { message: "You must accept the Non-Disclosure Agreement." }),
  acceptTerms: z.literal(true, { message: "You must accept the Terms and Conditions." }),
  ndaVersion: z.number().int().positive(),
  termsVersion: z.number().int().positive(),
});

/** POST /api/auth/accept — record NDA + Terms acceptance for the signed-in client user. */
export const POST = handler(async (request: Request) => {
  const user = await authorize(request, "any");
  if (user.role !== "client") throw fail(400, "Only client users need to accept the agreements.");
  const body = await parseJson(request, schema);

  const legal = await getLegalSettings();
  if (body.ndaVersion !== legal.nda.version || body.termsVersion !== legal.terms.version) {
    throw fail(409, "The agreements were updated while you were reading. Please review the latest version.", "stale_version");
  }

  const { ip, userAgent } = requestMeta(request);
  const batch = db().batch();
  const acceptanceRef = db().collection(COLLECTIONS.acceptances).doc();
  batch.set(acceptanceRef, {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    clientId: user.clientId,
    ndaAccepted: true,
    termsAccepted: true,
    ndaVersion: legal.nda.version,
    termsVersion: legal.terms.version,
    ndaTitle: legal.nda.title,
    termsTitle: legal.terms.title,
    acceptedAt: FieldValue.serverTimestamp(),
    ip,
    userAgent,
  });
  batch.update(db().collection(COLLECTIONS.users).doc(user.uid), {
    ndaAcceptedVersion: legal.nda.version,
    termsAcceptedVersion: legal.terms.version,
    acceptedAt: FieldValue.serverTimestamp(),
  });
  await batch.commit();

  await audit({
    action: "legal.accepted",
    actor: user,
    clientId: user.clientId,
    targetType: "acceptance",
    targetId: acceptanceRef.id,
    summary: `${user.email} accepted NDA v${legal.nda.version} and Terms v${legal.terms.version}`,
    request,
  });
  return NextResponse.json({ ok: true, redirect: "/portal" });
});

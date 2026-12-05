import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { COLLECTIONS, db } from "@/lib/server/firebase-admin";
import { authorize, fail, handler } from "@/lib/server/api";
import { accessSchema, categorySchema } from "@/lib/server/schemas";
import { canManageClient } from "@/lib/server/access";
import { validateUpload } from "@/lib/server/files";
import { addVersion } from "@/lib/server/documents";
import { getDocument, listUsersByClient } from "@/lib/server/data";
import { sendUpdate } from "@/lib/server/updates";
import { audit } from "@/lib/server/audit";
import { CATEGORY_LABELS } from "@/lib/constants";
import type { DocumentCategory } from "@/lib/types";

const fields = z.object({
  clientId: z.string().min(1).max(128),
  title: z.string().trim().min(2, "Title is required").max(200),
  description: z.string().trim().max(4000).default(""),
  category: categorySchema,
  access: accessSchema,
  notify: z.boolean().default(false),
  versionNote: z.string().trim().max(500).default(""),
});

function parseIds(raw: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(raw ?? "[]"));
  } catch {
    return [];
  }
}

/**
 * POST /api/admin/documents — multipart upload of a new document for a client.
 * Form fields: file, clientId, title, description, category, accessMode,
 * userIds (JSON array), notify ("true"|"false").
 */
export const POST = handler(async (request: Request) => {
  const actor = await authorize(request, "admin");
  const form = await request.formData().catch(() => {
    throw fail(400, "Expected a multipart form upload.");
  });

  const input = fields.parse({
    clientId: form.get("clientId"),
    title: form.get("title"),
    description: form.get("description") ?? "",
    category: form.get("category"),
    access: {
      mode: form.get("accessMode") ?? "all",
      userIds: parseIds(form.get("userIds")),
    },
    notify: form.get("notify") === "true",
    versionNote: form.get("versionNote") ?? "",
  });

  const client = await canManageClient(actor, input.clientId);
  if (!client) throw fail(403, "You cannot upload documents for this client.");

  if (input.access.mode === "restricted") {
    const members = new Set((await listUsersByClient(client.id)).map((u) => u.uid));
    if (!input.access.userIds.length) throw fail(400, "Select at least one user for restricted access.");
    if (input.access.userIds.some((id) => !members.has(id))) throw fail(400, "Restricted access can only include this client's users.");
  } else {
    input.access.userIds = [];
  }

  const file = await validateUpload(form.get("file"));

  const ref = db().collection(COLLECTIONS.documents).doc();
  await ref.set({
    clientId: client.id,
    title: input.title,
    description: input.description,
    category: input.category,
    status: "active",
    interactive: file.isHtml,
    currentVersion: 0,
    latest: null,
    access: input.access,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
    createdBy: actor.uid,
  });
  let version: number;
  try {
    version = await addVersion({ docId: ref.id, file, note: input.versionNote || "Initial upload", actor });
  } catch (err) {
    await ref.delete().catch(() => undefined); // don't leave an empty document behind
    throw err;
  }

  await audit({
    action: "document.uploaded",
    actor,
    clientId: client.id,
    targetType: "document",
    targetId: ref.id,
    summary: `Uploaded "${input.title}" (${file.fileName}, ${CATEGORY_LABELS[input.category as DocumentCategory]}) for ${client.name}`,
    meta: { fileName: file.fileName, size: file.buffer.length, access: input.access.mode },
    request,
  });

  let update = null;
  if (input.notify) {
    const doc = await getDocument(ref.id);
    update = await sendUpdate({
      client,
      title: `New document: ${input.title}`,
      message: input.description,
      document: doc,
      sendEmail: true,
      actor,
      request,
    });
  }
  return NextResponse.json({ ok: true, id: ref.id, version, update }, { status: 201 });
});

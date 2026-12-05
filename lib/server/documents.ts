import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, db } from "./firebase-admin";
import { putBlob } from "./storage";
import type { ValidatedFile } from "./files";
import type { SessionUser } from "@/lib/types";

/** Creates a new version record + blob and points the document at it. */
export async function addVersion(opts: {
  docId: string;
  file: ValidatedFile;
  note: string;
  actor: SessionUser;
  expectedVersion?: number; // optimistic concurrency guard
}): Promise<number> {
  const { docId, file, actor } = opts;
  const blob = await putBlob(file.buffer, { mimeType: file.mimeType, fileName: file.fileName });
  const docRef = db().collection(COLLECTIONS.documents).doc(docId);

  return db().runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    const current = snap.exists ? Number(snap.get("currentVersion")) || 0 : 0;
    if (opts.expectedVersion !== undefined && current !== opts.expectedVersion) {
      throw Object.assign(new Error("A newer version was uploaded meanwhile. Refresh and try again."), { status: 409 });
    }
    const version = current + 1;
    const uploadedAt = FieldValue.serverTimestamp();
    tx.set(docRef.collection("versions").doc(String(version)), {
      version,
      blobId: blob.blobId,
      fileName: file.fileName,
      mimeType: file.mimeType,
      size: blob.size,
      sha256: blob.sha256,
      note: opts.note,
      uploadedAt,
      uploadedBy: actor.uid,
      uploadedByEmail: actor.email,
    });
    tx.update(docRef, {
      currentVersion: version,
      interactive: file.isHtml,
      latest: {
        version,
        fileName: file.fileName,
        mimeType: file.mimeType,
        size: blob.size,
        uploadedAt,
        uploadedBy: actor.email,
      },
      updatedAt: uploadedAt,
    });
    return version;
  });
}

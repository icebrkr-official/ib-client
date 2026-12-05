import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, db } from "./firebase-admin";

/**
 * Private document storage inside Cloud Firestore.
 *
 * Firebase Cloud Storage is not available on the free Spark plan, so file bytes
 * are split into ≤900 KB chunks stored as Firestore `Bytes` under
 * `blobs/{blobId}/chunks/{n}`. Firestore security rules deny all client access,
 * so files are only ever served by the authenticated download route — there is
 * no public URL for any document.
 */
const CHUNK_SIZE = 900 * 1024; // keep each Firestore document below the 1 MiB limit
const CHUNKS_PER_BATCH = 8; // keep each batch commit below the 10 MiB request limit

export interface StoredBlob {
  blobId: string;
  size: number;
  sha256: string;
  chunkCount: number;
}

export async function putBlob(data: Buffer, meta: { mimeType: string; fileName: string }): Promise<StoredBlob> {
  const blobId = randomUUID();
  const sha256 = createHash("sha256").update(data).digest("hex");
  const chunkCount = Math.max(1, Math.ceil(data.length / CHUNK_SIZE));
  const blobRef = db().collection(COLLECTIONS.blobs).doc(blobId);

  for (let start = 0; start < chunkCount; start += CHUNKS_PER_BATCH) {
    const batch = db().batch();
    for (let i = start; i < Math.min(start + CHUNKS_PER_BATCH, chunkCount); i++) {
      const slice = data.subarray(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      batch.set(blobRef.collection("chunks").doc(String(i).padStart(5, "0")), { i, data: Buffer.from(slice) });
    }
    await batch.commit();
  }
  // Written last: a blob record only exists once every chunk is stored.
  await blobRef.set({
    size: data.length,
    sha256,
    chunkCount,
    mimeType: meta.mimeType,
    fileName: meta.fileName,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { blobId, size: data.length, sha256, chunkCount };
}

/** Streams a stored blob chunk-by-chunk to keep memory use flat. */
export async function streamBlob(blobId: string): Promise<{ size: number; stream: ReadableStream<Uint8Array> } | null> {
  const blobRef = db().collection(COLLECTIONS.blobs).doc(blobId);
  const meta = await blobRef.get();
  if (!meta.exists) return null;
  const chunkCount = Number(meta.get("chunkCount")) || 0;
  const size = Number(meta.get("size")) || 0;
  let i = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (i >= chunkCount) {
        controller.close();
        return;
      }
      const snap = await blobRef.collection("chunks").doc(String(i).padStart(5, "0")).get();
      const bytes = snap.get("data") as Buffer | Uint8Array | undefined;
      if (!bytes) {
        controller.error(new Error(`Missing chunk ${i} of blob ${blobId}`));
        return;
      }
      controller.enqueue(new Uint8Array(bytes));
      i++;
    },
  });
  return { size, stream };
}

export async function readBlob(blobId: string): Promise<Buffer | null> {
  const res = await streamBlob(blobId);
  if (!res) return null;
  const parts: Uint8Array[] = [];
  const reader = res.stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
  }
  return Buffer.concat(parts);
}

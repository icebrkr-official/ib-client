import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/**
 * Short-lived, user-bound file access tokens. A token is only honoured when the
 * request also carries a valid session for the same user, so a leaked URL is
 * useless to anyone else and expires within minutes.
 */
export interface FileTokenPayload {
  d: string; // document id
  v: number; // version
  u: string; // user id
  m: "inline" | "attachment";
  e: number; // expiry (unix seconds)
}

const b64url = (buf: Buffer) => buf.toString("base64url");

function sign(data: string) {
  return createHmac("sha256", env.fileTokenSecret).update(data).digest();
}

export function createFileToken(p: Omit<FileTokenPayload, "e">, ttlSeconds = env.fileLinkSeconds): string {
  const payload: FileTokenPayload = { ...p, e: Math.floor(Date.now() / 1000) + ttlSeconds };
  const body = b64url(Buffer.from(JSON.stringify(payload)));
  return `${body}.${b64url(sign(body))}`;
}

export function verifyFileToken(token: string): FileTokenPayload | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as FileTokenPayload;
    if (typeof p.e !== "number" || p.e < Math.floor(Date.now() / 1000)) return null;
    if (typeof p.d !== "string" || typeof p.u !== "string" || typeof p.v !== "number") return null;
    return p;
  } catch {
    return null;
  }
}

export function fileUrl(token: string) {
  return `/api/files/${token}`;
}

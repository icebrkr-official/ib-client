import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, db } from "./firebase-admin";
import type { Role } from "@/lib/types";

export interface AuditInput {
  action: string;
  actor?: { uid: string; email: string; role: Role } | null;
  clientId?: string | null;
  targetType?: string;
  targetId?: string;
  summary: string;
  meta?: Record<string, unknown>;
  request?: Request;
}

export function requestMeta(request?: Request) {
  if (!request) return { ip: null, userAgent: null };
  const fwd = request.headers.get("x-forwarded-for");
  const ip = fwd ? fwd.split(",")[0]!.trim() : request.headers.get("x-real-ip");
  return { ip: ip || null, userAgent: request.headers.get("user-agent")?.slice(0, 300) || null };
}

/** Append-only audit trail. Failures are logged but never break the user action. */
export async function audit(input: AuditInput): Promise<void> {
  try {
    const { ip, userAgent } = requestMeta(input.request);
    await db()
      .collection(COLLECTIONS.auditLogs)
      .add({
        action: input.action,
        actorUid: input.actor?.uid ?? null,
        actorEmail: input.actor?.email ?? null,
        actorRole: input.actor?.role ?? null,
        clientId: input.clientId ?? null,
        targetType: input.targetType ?? null,
        targetId: input.targetId ?? null,
        summary: input.summary.slice(0, 500),
        meta: input.meta ?? {},
        ip,
        userAgent,
        createdAt: FieldValue.serverTimestamp(),
      });
  } catch (err) {
    console.error("[audit] failed to write audit entry", input.action, err);
  }
}

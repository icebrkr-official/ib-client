import "server-only";
import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { ZodError, type ZodType } from "zod";
import { resolveSession } from "./session";
import type { SessionUser } from "@/lib/types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = "error",
  ) {
    super(message);
  }
}

export const fail = (status: number, message: string, code?: string) => new ApiError(status, message, code);

type Access = "any" | "client" | "admin" | "super_admin";

/**
 * Same-origin check for state-changing requests (defence in depth on top of
 * the SameSite=Lax session cookie).
 */
function assertSameOrigin(request: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
  const origin = request.headers.get("origin");
  if (!origin) return; // non-browser clients; the session cookie is still required
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    if (new URL(origin).host !== host) throw fail(403, "Cross-origin request rejected.", "csrf");
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw fail(403, "Invalid origin.", "csrf");
  }
}

export async function authorize(request: Request, access: Access): Promise<SessionUser> {
  assertSameOrigin(request);
  const s = await resolveSession();
  if (!s.ok) throw fail(401, "Your session has expired. Please sign in again.", "unauthenticated");
  const u = s.user;
  if (access === "client" && (u.role !== "client" || u.needsAcceptance)) throw fail(403, "Not permitted.", "forbidden");
  if (access === "admin" && u.role === "client") throw fail(403, "Administrator access required.", "forbidden");
  if (access === "super_admin" && u.role !== "super_admin") throw fail(403, "Super admin access required.", "forbidden");
  return u;
}

export async function parseJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw fail(400, "Request body must be valid JSON.", "bad_json");
  }
  return schema.parse(body);
}

/** Wraps a route handler with uniform JSON error handling. */
export function handler<Ctx>(fn: (request: Request, ctx: Ctx) => Promise<Response>) {
  return async (request: Request, ctx: Ctx): Promise<Response> => {
    try {
      return await fn(request, ctx);
    } catch (err) {
      unstable_rethrow(err); // let Next.js handle its own control-flow signals (prerender bailout, redirect…)
      if (err instanceof ApiError) {
        return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
      }
      if (err instanceof ZodError) {
        const first = err.issues[0];
        const msg = first ? `${first.path.join(".") || "input"}: ${first.message}` : "Invalid input.";
        return NextResponse.json({ error: msg, code: "validation" }, { status: 400 });
      }
      console.error("[api] unhandled error", err);
      return NextResponse.json({ error: "Something went wrong. Please try again.", code: "internal" }, { status: 500 });
    }
  };
}

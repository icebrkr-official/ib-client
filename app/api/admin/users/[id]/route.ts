import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, db } from "@/lib/server/firebase-admin";
import { revokeSessions } from "@/lib/server/auth";
import { authorize, fail, handler, parseJson } from "@/lib/server/api";
import { userUpdateSchema } from "@/lib/server/schemas";
import { canManageClient } from "@/lib/server/access";
import { getUser } from "@/lib/server/data";
import { env } from "@/lib/server/env";
import { audit } from "@/lib/server/audit";
import { ROLE_LABELS } from "@/lib/constants";

/**
 * PATCH /api/admin/users/:id — edit profile, (de)activate, change role or
 * organisation. Admins can manage client users of any client (not admin accounts);
 * role and organisation changes are reserved for super admins.
 */
export const PATCH = handler(async (request: Request, ctx: RouteContext<"/api/admin/users/[id]">) => {
  const actor = await authorize(request, "admin");
  const { id } = await ctx.params;
  const target = await getUser(id);
  if (!target) throw fail(404, "User not found.");
  const body = await parseJson(request, userUpdateSchema);

  const isSuper = actor.role === "super_admin";
  if (!isSuper) {
    if (target.role !== "client" || !target.clientId || !(await canManageClient(actor, target.clientId))) {
      throw fail(403, "You cannot manage this user.");
    }
    if (body.role !== undefined || body.clientId !== undefined) {
      throw fail(403, "Only a super admin can change roles or organisations.");
    }
  }
  const protectedAccount = target.email.toLowerCase() === env.superAdminEmail;
  if (protectedAccount && ((body.role && body.role !== "super_admin") || body.status === "disabled")) {
    throw fail(400, "The primary super admin account cannot be demoted or deactivated.");
  }
  if (id === actor.uid && (body.status === "disabled" || (body.role && body.role !== actor.role))) {
    throw fail(400, "You cannot deactivate or change the role of your own account.");
  }

  const nextRole = body.role ?? target.role;
  let nextClientId = body.clientId !== undefined ? body.clientId : target.clientId;
  if (nextRole === "client") {
    if (!nextClientId) throw fail(400, "Client users must belong to a client organisation.");
    if (!(await canManageClient(actor, nextClientId))) throw fail(400, "Unknown client organisation.");
  } else {
    nextClientId = null;
  }

  const update: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
  if (body.displayName !== undefined) update.displayName = body.displayName;
  if (body.title !== undefined) update.title = body.title;
  if (body.status !== undefined) update.status = body.status;
  if (body.role !== undefined) update.role = nextRole;
  if (body.role !== undefined || body.clientId !== undefined) update.clientId = nextClientId;

  await db().collection(COLLECTIONS.users).doc(id).update(update);

  // Terminate active sessions when access changes.
  const roleChanged = body.role !== undefined && body.role !== target.role;
  const orgChanged = nextClientId !== target.clientId;
  if (body.status === "disabled" || roleChanged || orgChanged) {
    await revokeSessions(id);
  }

  const auditClient = nextClientId ?? target.clientId;
  if (body.status && body.status !== target.status) {
    await audit({
      action: body.status === "disabled" ? "user.deactivated" : "user.reactivated",
      actor,
      clientId: auditClient,
      targetType: "user",
      targetId: id,
      summary: `${body.status === "disabled" ? "Deactivated" : "Reactivated"} ${target.email}`,
      request,
    });
  }
  if (roleChanged || orgChanged) {
    await audit({
      action: "user.role_changed",
      actor,
      clientId: auditClient,
      targetType: "user",
      targetId: id,
      summary: `Changed ${target.email} from ${ROLE_LABELS[target.role]} to ${ROLE_LABELS[nextRole]}${orgChanged ? " (organisation changed)" : ""}`,
      request,
    });
  }
  if (body.displayName !== undefined || body.title !== undefined) {
    await audit({
      action: "user.updated",
      actor,
      clientId: auditClient,
      targetType: "user",
      targetId: id,
      summary: `Updated profile of ${target.email}`,
      request,
    });
  }
  return NextResponse.json({ ok: true });
});

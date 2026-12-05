import { NextResponse } from "next/server";
import { authorize, fail, handler } from "@/lib/server/api";
import { canManageClient } from "@/lib/server/access";
import { getUser } from "@/lib/server/data";
import { issuePasswordLink } from "@/lib/server/auth";
import { resetEmail, sendEmail } from "@/lib/server/email";
import { audit } from "@/lib/server/audit";

/**
 * POST /api/admin/users/:id/reset-password — issue a single-use password reset
 * link and email it to the user. The link is also returned so the admin can
 * deliver it through another secure channel if email is unavailable.
 */
export const POST = handler(async (request: Request, ctx: RouteContext<"/api/admin/users/[id]/reset-password">) => {
  const actor = await authorize(request, "admin");
  const { id } = await ctx.params;
  const target = await getUser(id);
  if (!target) throw fail(404, "User not found.");
  if (actor.role !== "super_admin") {
    if (target.role !== "client" || !target.clientId || !(await canManageClient(actor, target.clientId))) {
      throw fail(403, "You cannot manage this user.");
    }
  }
  if (target.status !== "active") throw fail(400, "Reactivate the account before resetting its password.");

  const link = await issuePasswordLink(target.uid, "reset");
  const mail = resetEmail({ name: target.displayName, link });
  const res = await sendEmail(target.email, mail.subject, mail.html, mail.text);

  await audit({
    action: "user.password_reset",
    actor,
    clientId: target.clientId,
    targetType: "user",
    targetId: id,
    summary: `Issued password reset for ${target.email}${res.ok ? " (emailed)" : ""}`,
    request,
  });
  return NextResponse.json({ ok: true, link, emailSent: res.ok, emailError: res.error });
});

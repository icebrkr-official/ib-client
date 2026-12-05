import { NextResponse } from "next/server";
import { authorize, fail, handler, parseJson } from "@/lib/server/api";
import { userCreateSchema } from "@/lib/server/schemas";
import { canManageClient } from "@/lib/server/access";
import { EmailTakenError, createAccount, issuePasswordLink } from "@/lib/server/auth";
import { inviteEmail, sendEmail } from "@/lib/server/email";
import { env } from "@/lib/server/env";
import { audit } from "@/lib/server/audit";
import { ROLE_LABELS } from "@/lib/constants";

/**
 * POST /api/admin/users — create an account (no public sign-up exists).
 * Admins may create client users for any client; super admins may
 * create any role. The user receives a single-use link to choose a password.
 */
export const POST = handler(async (request: Request) => {
  const actor = await authorize(request, "admin");
  const body = await parseJson(request, userCreateSchema);

  if (body.role !== "client" && actor.role !== "super_admin") {
    throw fail(403, "Only a super admin can create administrator accounts.");
  }
  let organisation = "";
  if (body.role === "client") {
    if (!body.clientId) throw fail(400, "Select the client organisation for this user.");
    const client = await canManageClient(actor, body.clientId);
    if (!client) throw fail(403, "You cannot add users to this client.");
    organisation = client.name;
  }

  let uid: string;
  try {
    // No password yet: the user chooses one through the single-use setup link.
    uid = await createAccount({
      email: body.email,
      displayName: body.displayName,
      title: body.title,
      role: body.role,
      clientId: body.role === "client" ? body.clientId : null,
      status: "active",
      ndaAcceptedVersion: null,
      termsAcceptedVersion: null,
      createdBy: actor.uid,
    });
  } catch (e) {
    if (e instanceof EmailTakenError) throw fail(409, e.message, "email_exists");
    throw e;
  }

  const setupLink = await issuePasswordLink(uid, "setup");
  let emailSent = false;
  let emailError: string | undefined;
  if (body.sendInvite) {
    const mail = inviteEmail({
      name: body.displayName,
      email: body.email,
      setPasswordLink: setupLink,
      loginUrl: `${env.appUrl}/login`,
      organisation,
    });
    const res = await sendEmail(body.email, mail.subject, mail.html, mail.text);
    emailSent = res.ok;
    emailError = res.error;
  }

  await audit({
    action: "user.created",
    actor,
    clientId: body.role === "client" ? body.clientId : null,
    targetType: "user",
    targetId: uid,
    summary: `Created ${ROLE_LABELS[body.role]} ${body.email}${organisation ? ` for ${organisation}` : ""}${emailSent ? " (invite emailed)" : ""}`,
    request,
  });

  return NextResponse.json({ ok: true, uid: uid, setupLink, emailSent, emailError }, { status: 201 });
});

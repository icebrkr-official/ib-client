import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, handler, parseJson } from "@/lib/server/api";
import { issuePasswordLink, lastPasswordLinkAt, uidForEmail } from "@/lib/server/auth";
import { getUser } from "@/lib/server/data";
import { resetEmail, sendEmail } from "@/lib/server/email";
import { audit } from "@/lib/server/audit";

/**
 * POST /api/auth/password/forgot — self-service reset. Always answers the same
 * way so it cannot be used to discover which emails have accounts. At most one
 * link per account every 2 minutes.
 */
export const POST = handler(async (request: Request) => {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && new URL(origin).host !== host) throw fail(403, "Cross-origin request rejected.", "csrf");
  const { email } = await parseJson(request, z.object({ email: z.string().trim().min(3).max(200) }));

  const uid = await uidForEmail(email);
  const user = uid ? await getUser(uid) : null;
  if (user && user.status === "active") {
    const last = await lastPasswordLinkAt(user.uid);
    if (!last || Date.now() - last > 2 * 60_000) {
      const link = await issuePasswordLink(user.uid, "reset");
      const mail = resetEmail({ name: user.displayName, link, selfService: true });
      const res = await sendEmail(user.email, mail.subject, mail.html, mail.text);
      await audit({
        action: "user.password_reset",
        actor: user,
        clientId: user.clientId,
        targetType: "user",
        targetId: user.uid,
        summary: `Password reset requested by ${user.email}${res.ok ? " (emailed)" : " (email failed)"}`,
        request,
      });
    }
  }
  return NextResponse.json({ ok: true });
});

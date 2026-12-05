import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, handler, parseJson } from "@/lib/server/api";
import { consumePasswordToken, revokeSessions, setPassword } from "@/lib/server/auth";
import { passwordProblem } from "@/lib/server/password";
import { getUser } from "@/lib/server/data";
import { audit } from "@/lib/server/audit";

/**
 * POST /api/auth/password/reset — choose a password using a single-use link
 * (account setup or reset). Signs the user out of every existing session.
 */
export const POST = handler(async (request: Request) => {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && new URL(origin).host !== host) throw fail(403, "Cross-origin request rejected.", "csrf");
  const { token, password } = await parseJson(request, z.object({ token: z.string().min(10).max(100), password: z.string().max(200) }));

  const problem = passwordProblem(password);
  if (problem) throw fail(400, problem, "weak_password");

  const claim = await consumePasswordToken(token);
  if (!claim) throw fail(410, "This link is invalid, has expired or was already used. Request a new one.", "invalid_token");
  const user = await getUser(claim.uid);
  if (!user || user.status !== "active") throw fail(403, "This account is not active. Contact your icebrkr administrator.", "disabled");

  await setPassword(user.uid, password);
  await revokeSessions(user.uid);
  await audit({
    action: "user.password_set",
    actor: user,
    clientId: user.clientId,
    targetType: "user",
    targetId: user.uid,
    summary: `${user.email} ${claim.purpose === "setup" ? "set their initial password" : "reset their password"}`,
    request,
  });
  return NextResponse.json({ ok: true });
});

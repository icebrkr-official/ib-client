"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button, Field, Input } from "@/components/ui/primitives";

const SESSION_ERRORS: Record<string, string> = {
  invalid: "Your session has expired. Please sign in again.",
  disabled: "This account has been deactivated. Contact your icebrkr administrator.",
  client_disabled: "Portal access for your organisation is currently inactive.",
  no_profile: "This account is not authorised for the portal.",
};

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(SESSION_ERRORS[params.get("error") ?? ""] ?? null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; redirect?: string };
      if (!res.ok) throw new Error(data.error || "Sign-in failed.");

      const next = params.get("next");
      const target = next && next.startsWith("/") && !next.startsWith("//") && data.redirect !== "/accept" && isAllowed(next, data.redirect)
        ? next
        : data.redirect || "/";
      router.replace(target);
      router.refresh();
    } catch (err) {
      setError(err instanceof TypeError ? "Network error. Check your connection and try again." : (err as Error).message);
      setLoading(false);
    }
  }

  const passwordSet = params.get("password") === "set";
  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
      {passwordSet && !error && (
        <div role="status" className="flex gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> Your password has been saved. Sign in with your new password.
        </div>
      )}
      {error && (
        <div role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {error}
        </div>
      )}
      <Field label="Email" htmlFor="email">
        <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
      </Field>
      <Field label="Password" htmlFor="password">
        <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm font-medium text-slate-700 underline-offset-4 hover:text-black hover:underline">
          Forgot password?
        </Link>
      </div>
      <Button type="submit" className="w-full" loading={loading} disabled={!email || !password}>
        Sign in
      </Button>
      <p className="text-center text-xs text-slate-500">There is no public registration. Contact icebrkr to request access.</p>
    </form>
  );
}

/** Only honour ?next= when it belongs to the area the user is allowed into. */
function isAllowed(next: string, home: string | undefined) {
  if (home === "/admin") return next.startsWith("/admin");
  if (home === "/portal") return next.startsWith("/portal");
  return false;
}

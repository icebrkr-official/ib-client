"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Check, X } from "lucide-react";
import { Button, Field, Input, cx } from "@/components/ui/primitives";

const RULES: [string, (p: string) => boolean][] = [
  ["At least 10 characters", (p) => p.length >= 10],
  ["Contains a letter", (p) => /[A-Za-z]/.test(p)],
  ["Contains a number", (p) => /[0-9]/.test(p)],
];

export function SetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(token ? null : "This link is incomplete. Open the link from your email again.");

  const valid = RULES.every(([, ok]) => ok(password)) && password === confirm;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not save your password.");
      router.replace("/login?password=set");
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-5">
      {error && (
        <div role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            {error}{" "}
            <Link href="/forgot-password" className="font-medium underline">
              Request a new link
            </Link>
          </span>
        </div>
      )}
      <Field label="New password" htmlFor="pw">
        <Input id="pw" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
      </Field>
      <ul className="space-y-1 text-xs">
        {RULES.map(([label, ok]) => (
          <li key={label} className={cx("flex items-center gap-1.5", ok(password) ? "text-emerald-700" : "text-slate-500")}>
            {ok(password) ? <Check className="size-3.5" /> : <X className="size-3.5" />} {label}
          </li>
        ))}
      </ul>
      <Field label="Confirm password" htmlFor="pw2" hint={confirm && confirm !== password ? "Passwords don't match." : undefined}>
        <Input id="pw2" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </Field>
      <Button type="submit" className="w-full" loading={loading} disabled={!valid || !token}>
        Save password
      </Button>
    </form>
  );
}

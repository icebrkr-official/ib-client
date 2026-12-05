"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, MailCheck } from "lucide-react";
import { AuthLayout } from "@/components/auth-layout";
import { Button, Field, Input } from "@/components/ui/primitives";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    // The server always answers the same way, so this can't reveal which emails have accounts.
    await fetch("/api/auth/password/forgot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim() }),
    }).catch(() => undefined);
    setSent(true);
    setLoading(false);
  }

  return (
    <AuthLayout>
      <Link href="/login" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Back to sign in
      </Link>
      <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Reset your password</h2>
      {sent ? (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <MailCheck className="mb-2 size-5" />
          If an active account exists for <b>{email}</b>, a password reset link has been emailed. It is valid for 60 minutes and can be used once.
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-6 space-y-5">
          <p className="text-sm text-slate-500">Enter your account email and we&apos;ll send you a secure link to choose a new password.</p>
          <Field label="Email" htmlFor="email">
            <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Button type="submit" className="w-full" loading={loading} disabled={!email}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

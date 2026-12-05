import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthLayout } from "@/components/auth-layout";
import { SetPasswordForm } from "./set-password-form";

export const metadata: Metadata = { title: "Choose your password" };

export default function SetPasswordPage() {
  return (
    <AuthLayout>
      <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Choose your password</h2>
      <p className="mt-1 text-sm text-slate-500">This link is single-use. After saving, you&apos;ll sign in with your email and new password.</p>
      <Suspense>
        <SetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}

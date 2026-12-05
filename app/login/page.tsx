import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthLayout } from "@/components/auth-layout";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthLayout>
      <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in</h2>
      <p className="mt-1 text-sm text-slate-500">Access is by invitation only. Use the email your icebrkr contact registered for you.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}

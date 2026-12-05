import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/server/session";
import { getLegalSettings } from "@/lib/server/data";
import { Logo } from "@/components/logo";
import { PageSkeleton } from "@/components/ui/primitives";
import { AcceptForm } from "./accept-form";

export const metadata: Metadata = { title: "Review agreements" };

export default function AcceptPage() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center px-4 sm:px-6">
          <Logo />
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Suspense fallback={<PageSkeleton />}>
          <Acceptance />
        </Suspense>
      </main>
    </div>
  );
}

async function Acceptance() {
  const user = await requireUser();
  if (user.role !== "client") redirect("/admin");
  if (!user.needsAcceptance) redirect("/portal");
  const legal = await getLegalSettings();

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Before you continue</h1>
      <p className="mt-1 text-sm text-slate-500">
        Welcome, {user.displayName}. To access the {user.clientName} workspace, please read and accept both agreements below.
      </p>
      <AcceptForm user={{ name: user.displayName, email: user.email }} nda={legal.nda} terms={legal.terms} />
    </>
  );
}

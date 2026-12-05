import { Suspense } from "react";
import { redirect } from "next/navigation";
import { resolveSession } from "@/lib/server/session";
import { LogoMark } from "@/components/logo";

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <LogoMark className="size-10 animate-pulse" />
        </div>
      }
    >
      <RouteByRole />
    </Suspense>
  );
}

/** Sends each visitor to the right place: login, NDA acceptance, client portal or admin console. */
async function RouteByRole(): Promise<null> {
  const s = await resolveSession();
  if (!s.ok) redirect("/login");
  if (s.user.role !== "client") redirect("/admin");
  redirect(s.user.needsAcceptance ? "/accept" : "/portal");
}

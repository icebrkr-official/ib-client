import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { Logo } from "./logo";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-brand-950 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle at 18% 18%, rgba(253,165,32,.30), transparent 40%), radial-gradient(circle at 82% 72%, rgba(252,57,51,.18), transparent 42%), radial-gradient(circle at 60% 100%, rgba(76,170,42,.16), transparent 40%)",
          }}
        />
        <div className="signal-bar absolute inset-x-0 top-0 h-1" />
        <Logo inverted className="relative" />
        <div className="relative max-w-md">
          <h1 className="text-3xl font-semibold leading-tight text-white">Your private workspace with icebrkr.</h1>
          <p className="mt-4 text-base leading-relaxed text-brand-200">
            Proposals, project plans, deliverables and updates — shared securely with your organisation only.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-brand-100">
            {["Invite-only access managed by icebrkr", "Organisation-level data isolation", "Every view and download is audited"].map((t) => (
              <li key={t} className="flex items-center gap-2.5">
                <span className="flex size-5 items-center justify-center rounded-full bg-accent-400/20 text-accent-300">
                  <Lock className="size-3" />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-brand-300">© {"icebrkr AG"} · Confidential</p>
      </div>
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

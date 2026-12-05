"use client";

import { useRef } from "react";
import { Expand, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "./ui/primitives";

/**
 * Hosts an interactive HTML deliverable exactly as delivered. The document runs
 * inside a sandboxed iframe (opaque origin: no access to portal cookies, storage
 * or APIs), so all of its own tabs, charts and scripts keep working unchanged.
 * The frame fills the remaining screen height on every device (dynamic viewport
 * units handle mobile browser toolbars).
 */
export function DeliverableViewer({ src, title, sandbox }: { src: string; title: string; sandbox: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  return (
    <div ref={wrap} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm [&:fullscreen]:rounded-none">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-3 py-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-xs text-slate-500">
          <ShieldCheck className="size-3.5 shrink-0 text-signal-green" /> Secure viewer · confidential
        </span>
        <Button size="sm" variant="secondary" onClick={() => wrap.current?.requestFullscreen?.()} title="Full screen">
          <Expand className="size-3.5" /> <span className="hidden sm:inline">Full screen</span>
        </Button>
      </div>
      <div className="relative">
        {/* Sits behind the transparent iframe until the deliverable paints over it. */}
        <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">
          <Loader2 className="mr-2 size-4 animate-spin" /> Loading {title}…
        </div>
        <iframe
          src={src}
          title={title}
          sandbox={sandbox}
          referrerPolicy="no-referrer"
          className="relative block h-[calc(100dvh-10rem)] min-h-[440px] w-full border-0 bg-transparent sm:h-[calc(100dvh-11rem)] [:fullscreen_&]:h-[calc(100dvh-2.75rem)]"
        />
      </div>
    </div>
  );
}

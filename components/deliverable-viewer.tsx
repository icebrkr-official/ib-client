"use client";

import { useRef } from "react";
import { Expand, Loader2 } from "lucide-react";
import { Button } from "./ui/primitives";

/**
 * Hosts an interactive HTML deliverable exactly as delivered. The document runs
 * inside a sandboxed iframe (opaque origin: no access to portal cookies, storage
 * or APIs), so all of its own tabs, charts and scripts keep working unchanged.
 */
export function DeliverableViewer({ src, title, sandbox }: { src: string; title: string; sandbox: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  return (
    <div ref={wrap} className="relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="absolute right-3 top-3 z-10">
        <Button size="sm" variant="secondary" onClick={() => wrap.current?.requestFullscreen?.()} title="Full screen">
          <Expand className="size-3.5" /> Full screen
        </Button>
      </div>
      {/* Sits behind the transparent iframe until the deliverable paints over it. */}
      <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">
        <Loader2 className="mr-2 size-4 animate-spin" /> Loading {title}…
      </div>
      <iframe
        src={src}
        title={title}
        sandbox={sandbox}
        referrerPolicy="no-referrer"
        className="relative block bg-transparent h-[calc(100vh-11rem)] min-h-[560px] w-full border-0 [:fullscreen_&]:h-screen"
      />
    </div>
  );
}

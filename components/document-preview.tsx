import "server-only";
import { EyeOff } from "lucide-react";
import { createFileToken, fileUrl } from "@/lib/server/tokens";
import { isPreviewable } from "@/lib/filetypes";
import { EmptyState, cx } from "./ui/primitives";
import { DownloadButton } from "./documents";
import type { PortalDocument } from "@/lib/types";

export const SANDBOX = "allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals";

/** Inline preview using a short-lived, user-bound link generated at render time. */
export function DocumentPreview({ doc, uid, className }: { doc: PortalDocument; uid: string; className?: string }) {
  const mime = doc.latest?.mimeType ?? "";
  if (!doc.latest || !isPreviewable(mime)) {
    return (
      <EmptyState
        icon={<EyeOff className="size-6" />}
        title="Preview not available for this file type"
        description="Download the file to open it in its native application."
        action={<DownloadButton documentId={doc.id} size="md" variant="primary" />}
      />
    );
  }
  const src = fileUrl(createFileToken({ d: doc.id, v: doc.currentVersion, u: uid, m: "inline" }));

  if (mime.startsWith("image/")) {
    return (
      <div className={cx("flex items-center justify-center bg-slate-50 p-4", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- private, short-lived URL; not optimisable */}
        <img src={src} alt={doc.title} className="max-h-[70vh] max-w-full rounded-md shadow-sm" />
      </div>
    );
  }
  return (
    <iframe
      src={src}
      title={`Preview of ${doc.title}`}
      className={cx("h-[75vh] w-full border-0 bg-white", className)}
      // HTML is additionally sandboxed by the response's CSP; PDFs need the browser viewer.
      sandbox={mime === "text/html" ? SANDBOX : undefined}
      referrerPolicy="no-referrer"
    />
  );
}

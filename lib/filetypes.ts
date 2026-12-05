// File-type helpers shared by server and client code.

export const ALLOWED_EXTENSIONS = [
  "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "csv", "txt", "md",
  "png", "jpg", "jpeg", "gif", "webp", "zip", "html", "htm",
] as const;

export const ACCEPT_ATTR = ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(",");

/** MIME types the browser can safely render inline in the preview pane. */
export function isPreviewable(mime: string) {
  return (
    mime === "application/pdf" ||
    mime.startsWith("image/") ||
    mime === "text/plain" ||
    mime === "text/csv" ||
    mime === "text/markdown" ||
    mime === "text/html"
  );
}

import "server-only";
import { env } from "./env";
import { fail } from "./api";

/**
 * Upload allow-list: extension → canonical MIME type. The MIME type is derived
 * from the extension (never trusted from the browser) and the leading bytes are
 * checked against the expected file signature where one exists.
 */
const TYPES: Record<string, { mime: string; magic?: "pdf" | "zip" | "ole" | "png" | "jpg" | "gif" | "webp" | "text" }> = {
  pdf: { mime: "application/pdf", magic: "pdf" },
  doc: { mime: "application/msword", magic: "ole" },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", magic: "zip" },
  xls: { mime: "application/vnd.ms-excel", magic: "ole" },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", magic: "zip" },
  ppt: { mime: "application/vnd.ms-powerpoint", magic: "ole" },
  pptx: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", magic: "zip" },
  csv: { mime: "text/csv", magic: "text" },
  txt: { mime: "text/plain", magic: "text" },
  md: { mime: "text/markdown", magic: "text" },
  png: { mime: "image/png", magic: "png" },
  jpg: { mime: "image/jpeg", magic: "jpg" },
  jpeg: { mime: "image/jpeg", magic: "jpg" },
  gif: { mime: "image/gif", magic: "gif" },
  webp: { mime: "image/webp", magic: "webp" },
  zip: { mime: "application/zip", magic: "zip" },
  html: { mime: "text/html", magic: "text" },
  htm: { mime: "text/html", magic: "text" },
};

function startsWith(buf: Buffer, bytes: number[], offset = 0) {
  return bytes.every((b, i) => buf[offset + i] === b);
}

function magicOk(buf: Buffer, kind: NonNullable<(typeof TYPES)[string]["magic"]>): boolean {
  switch (kind) {
    case "pdf":
      return startsWith(buf, [0x25, 0x50, 0x44, 0x46]); // %PDF
    case "zip":
      return startsWith(buf, [0x50, 0x4b]); // PK
    case "ole":
      return startsWith(buf, [0xd0, 0xcf, 0x11, 0xe0]);
    case "png":
      return startsWith(buf, [0x89, 0x50, 0x4e, 0x47]);
    case "jpg":
      return startsWith(buf, [0xff, 0xd8, 0xff]);
    case "gif":
      return startsWith(buf, [0x47, 0x49, 0x46, 0x38]);
    case "webp":
      return startsWith(buf, [0x52, 0x49, 0x46, 0x46]) && startsWith(buf, [0x57, 0x45, 0x42, 0x50], 8);
    case "text":
      return !buf.subarray(0, 8192).includes(0); // no NUL bytes → plausibly text
  }
}

export interface ValidatedFile {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  extension: string;
  isHtml: boolean;
}

export async function validateUpload(file: unknown): Promise<ValidatedFile> {
  if (!(file instanceof File)) throw fail(400, "Please choose a file to upload.", "no_file");
  if (file.size === 0) throw fail(400, "The selected file is empty.", "empty_file");
  const max = env.maxUploadMb * 1024 * 1024;
  if (file.size > max) throw fail(413, `Files must be ${env.maxUploadMb} MB or smaller.`, "too_large");

  const fileName = sanitizeFileName(file.name);
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  const type = TYPES[extension];
  if (!type) {
    throw fail(415, `.${extension || "?"} files are not allowed. Allowed: ${Object.keys(TYPES).join(", ")}.`, "bad_type");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  if (type.magic && !magicOk(buffer, type.magic)) {
    throw fail(415, `The file content does not match its .${extension} extension.`, "bad_signature");
  }
  return { buffer, fileName, mimeType: type.mime, extension, isHtml: type.mime === "text/html" };
}

export function sanitizeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "file";
  const cleaned = base.replace(/[^\w.\- ()&]+/g, "_").replace(/\s+/g, " ").trim();
  return (cleaned || "file").slice(0, 150);
}

export { isPreviewable } from "@/lib/filetypes";

import "server-only";

export const SESSION_COOKIE = "__session"; // the only cookie name Firebase Hosting forwards

export const env = {
  appUrl: (process.env.APP_URL || "https://clients.icebrkr.space").replace(/\/$/, ""),
  superAdminEmail: (process.env.SUPER_ADMIN_EMAIL || "bennet@icebrkr.one").toLowerCase(),
  sessionHours: clamp(Number(process.env.SESSION_HOURS || 8), 1, 336),
  maxUploadMb: clamp(Number(process.env.MAX_UPLOAD_MB || 15), 1, 50),
  fileLinkSeconds: clamp(Number(process.env.FILE_LINK_TTL_SECONDS || 120), 30, 900),
  get fileTokenSecret(): string {
    const s = process.env.FILE_TOKEN_SECRET;
    if (!s || s.length < 32) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("FILE_TOKEN_SECRET must be set (at least 32 characters).");
      }
      return "dev-only-insecure-file-token-secret-change-me!!";
    }
    return s;
  },
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.EMAIL_FROM || "icebrkr Client Portal <no-reply@icebrkr.one>",
  },
};

function clamp(n: number, min: number, max: number) {
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : min;
}

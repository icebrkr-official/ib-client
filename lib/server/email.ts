import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "./env";

let transporter: Transporter | null = null;

export function emailConfigured() {
  return Boolean(env.smtp.host);
}

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
  }
  return transporter;
}

/**
 * The logo is embedded in every email as an inline (CID) attachment rather than
 * linked by URL, so it displays even when the portal URL isn't publicly
 * reachable (e.g. localhost) and isn't affected by remote-image blocking.
 */
const LOGO_CID = "logo@icebrkr";
let logo: Buffer | null | undefined;
function logoAttachment() {
  if (logo === undefined) {
    try {
      logo = readFileSync(join(process.cwd(), "public", "icon.jpeg"));
    } catch {
      console.warn("[email] public/icon.jpeg not found — emails will be sent without the logo");
      logo = null;
    }
  }
  return logo ? [{ filename: "icebrkr.jpeg", content: logo, contentType: "image/jpeg", cid: LOGO_CID, contentDisposition: "inline" as const }] : [];
}

export interface SendResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
}

export async function sendEmail(to: string, subject: string, html: string, text: string): Promise<SendResult> {
  if (!emailConfigured()) {
    console.warn(`[email] SMTP not configured — email to ${to} not sent: "${subject}"`);
    return { ok: false, skipped: true, error: "SMTP is not configured" };
  }
  try {
    await getTransporter().sendMail({ from: env.smtp.from, to, subject, html, text, attachments: logoAttachment() });
    return { ok: true };
  } catch (err) {
    console.error("[email] send failed", to, err);
    return { ok: false, error: (err as Error).message };
  }
}

/* ---------------------------------------------------------------- templates */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function layout(opts: { preheader: string; heading: string; bodyHtml: string; cta?: { label: string; url: string } }) {
  const cta = opts.cta
    ? `<tr><td style="padding:8px 32px 28px"><a href="${esc(opts.cta.url)}" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px;font-size:14px">${esc(opts.cta.label)}</a></td></tr>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f4f4f2;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111111">
<span style="display:none;max-height:0;overflow:hidden">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e6e6e3">
<tr><td style="padding:22px 32px 18px;border-bottom:1px solid #ececec"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td><img src="cid:${LOGO_CID}" width="40" height="40" alt="icebrkr" style="display:block;border:0;border-radius:8px"></td><td style="padding-left:12px;font-size:17px;font-weight:700;color:#111111">icebrkr <span style="font-weight:400;color:#6b6b6b;font-size:13px">Secure Client Portal</span></td></tr></table><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px"><tr><td height="3" style="height:3px;line-height:3px;font-size:0;background:#fc3933">&nbsp;</td><td height="3" style="height:3px;line-height:3px;font-size:0;background:#fda520">&nbsp;</td><td height="3" style="height:3px;line-height:3px;font-size:0;background:#4caa2a">&nbsp;</td></tr></table></td></tr>
<tr><td style="padding:28px 32px 8px"><h1 style="margin:0 0 12px;font-size:20px;line-height:1.3">${esc(opts.heading)}</h1>${opts.bodyHtml}</td></tr>
${cta}
<tr><td style="padding:16px 32px 24px;border-top:1px solid #ececec;font-size:12px;color:#64748b;line-height:1.5">This message was sent by icebrkr to authorised users of the Secure Client Portal. Content is confidential and subject to the NDA you accepted. For security, documents are never attached — sign in to view them.</td></tr>
</table></td></tr></table></body></html>`;
}

const para = (s: string) =>
  s
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#3a3a3a">${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");

export function updateEmail(p: { clientName: string; title: string; message: string; documentTitle?: string | null; link: string; recipientName: string }) {
  const body =
    `<p style="margin:0 0 12px;font-size:14px;color:#3a3a3a">Hello ${esc(p.recipientName)},</p>` +
    `<p style="margin:0 0 12px;font-size:14px;color:#3a3a3a">There is a new update for <b>${esc(p.clientName)}</b> on the icebrkr Client Portal.</p>` +
    (p.message ? `<div style="border-left:3px solid #fda520;padding:4px 0 4px 14px;margin:0 0 14px">${para(p.message)}</div>` : "") +
    (p.documentTitle ? `<p style="margin:0 0 12px;font-size:14px;color:#3a3a3a">Related document: <b>${esc(p.documentTitle)}</b></p>` : "");
  return {
    subject: `[icebrkr] ${p.title}`,
    html: layout({ preheader: p.title, heading: p.title, bodyHtml: body, cta: { label: "Open in the secure portal", url: p.link } }),
    text: `Hello ${p.recipientName},\n\nThere is a new update for ${p.clientName} on the icebrkr Client Portal.\n\n${p.title}\n\n${p.message}\n${p.documentTitle ? `\nRelated document: ${p.documentTitle}\n` : ""}\nOpen the secure portal: ${p.link}\n`,
  };
}

export function inviteEmail(p: { name: string; email: string; setPasswordLink: string; loginUrl: string; organisation: string }) {
  const body =
    `<p style="margin:0 0 12px;font-size:14px;color:#3a3a3a">Hello ${esc(p.name)},</p>` +
    `<p style="margin:0 0 12px;font-size:14px;color:#3a3a3a">An account has been created for you on the icebrkr Secure Client Portal${p.organisation ? ` for <b>${esc(p.organisation)}</b>` : ""}.</p>` +
    `<p style="margin:0 0 12px;font-size:14px;color:#3a3a3a">Your sign-in email is <b>${esc(p.email)}</b>. Use the button below to choose your password. The link is single-use and expires in 7 days.</p>`;
  return {
    subject: "Your icebrkr Client Portal account",
    html: layout({ preheader: "Set your password to access the portal", heading: "Welcome to the icebrkr Client Portal", bodyHtml: body, cta: { label: "Set your password", url: p.setPasswordLink } }) +
      "",
    text: `Hello ${p.name},\n\nAn account has been created for you on the icebrkr Secure Client Portal.\nSign-in email: ${p.email}\n\nSet your password: ${p.setPasswordLink}\n\nAfterwards sign in at ${p.loginUrl}\n`,
  };
}

export function resetEmail(p: { name: string; link: string; selfService?: boolean }) {
  const why = p.selfService
    ? "We received a request to reset the password of your icebrkr Client Portal account."
    : "An administrator has issued a password reset for your icebrkr Client Portal account.";
  const body =
    `<p style="margin:0 0 12px;font-size:14px;color:#3a3a3a">Hello ${esc(p.name)},</p>` +
    `<p style="margin:0 0 12px;font-size:14px;color:#3a3a3a">${why} Use the button below to choose a new password — the link is single-use and expires in 60 minutes. If you did not expect this, you can ignore this email; your password stays unchanged.</p>`;
  return {
    subject: "Reset your icebrkr Client Portal password",
    html: layout({ preheader: "Choose a new password", heading: "Password reset", bodyHtml: body, cta: { label: "Choose a new password", url: p.link } }),
    text: `Hello ${p.name},\n\nChoose a new password for the icebrkr Client Portal: ${p.link}\n`,
  };
}

/**
 * Normalises FIREBASE_PRIVATE_KEY into a valid PEM string, whatever way it was
 * pasted into .env.local or a hosting dashboard (Vercel, Netlify, Render, …):
 *
 *  - wrapped in double or single quotes (dashboards store quotes literally)
 *  - line breaks written as literal "\n" (or double-escaped "\\n")
 *  - real line breaks, Windows "\r\n", or line breaks collapsed into spaces
 *  - the whole key base64-encoded (no "BEGIN" header)
 *  - the entire service-account JSON pasted instead of just the key
 *
 * The PEM body is rebuilt from its base64 content, so any whitespace damage is
 * repaired. Returns null if nothing usable was found.
 */
export function normalizePrivateKey(raw: string | undefined | null): string | null {
  if (!raw) return null;
  let s = raw.trim();

  // Whole service-account JSON pasted by mistake → take its private_key.
  if (s.startsWith("{")) {
    try {
      const parsed = JSON.parse(s) as { private_key?: string };
      if (parsed.private_key) s = parsed.private_key.trim();
    } catch {
      /* not JSON — continue */
    }
  }

  // Strip matching surrounding quotes, possibly more than one layer.
  for (let i = 0; i < 3 && s.length > 1; i++) {
    const q = s[0];
    if ((q === '"' || q === "'") && s.endsWith(q)) s = s.slice(1, -1).trim();
    else break;
  }

  // Literal escape sequences → real characters.
  s = s.replace(/\\\\n/g, "\n").replace(/\\n/g, "\n").replace(/\\r/g, "").replace(/\r/g, "");

  // No PEM header: maybe the whole key was base64-encoded.
  if (!s.includes("-----BEGIN")) {
    try {
      const decoded = Buffer.from(s.replace(/\s+/g, ""), "base64").toString("utf8");
      if (decoded.includes("-----BEGIN")) s = decoded.replace(/\r/g, "");
      else return null;
    } catch {
      return null;
    }
  }

  const m = s.match(/-----BEGIN ([A-Z ]+)-----([\s\S]*?)-----END \1-----/);
  if (!m) return null;
  const label = m[1]!;
  const body = m[2]!.replace(/[^A-Za-z0-9+/=]/g, ""); // drop spaces, newlines, stray quotes
  if (!body) return null;
  const lines = body.match(/.{1,64}/g)!.join("\n");
  return `-----BEGIN ${label}-----\n${lines}\n-----END ${label}-----\n`;
}

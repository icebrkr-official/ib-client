import { authorize, handler } from "@/lib/server/api";
import { managedClientIds } from "@/lib/server/access";
import { listAudit } from "@/lib/server/data";

const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Neutralise spreadsheet formula injection and quote every cell.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** GET /api/admin/audit/export?action=&clientId= — CSV of up to 2,000 recent audit entries in scope. */
export const GET = handler(async (request: Request) => {
  const actor = await authorize(request, "admin");
  const url = new URL(request.url);
  const clientIds = await managedClientIds(actor);
  const rows: string[] = [["Timestamp (UTC)", "Action", "Summary", "Actor", "Role", "Client ID", "Target", "IP"].map(csvCell).join(",")];

  let before: string | undefined;
  for (let page = 0; page < 10; page++) {
    const { entries, next } = await listAudit({
      clientIds,
      action: url.searchParams.get("action") || undefined,
      clientId: url.searchParams.get("clientId") || undefined,
      before,
      limit: 200,
    });
    for (const e of entries) {
      rows.push(
        [e.createdAt, e.action, e.summary, e.actorEmail, e.actorRole, e.clientId, e.targetType ? `${e.targetType}:${e.targetId}` : "", e.ip]
          .map(csvCell)
          .join(","),
      );
    }
    if (!next) break;
    before = next;
  }
  return new Response(rows.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="icebrkr-audit-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});

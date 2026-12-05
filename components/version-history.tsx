import { History } from "lucide-react";
import { Badge, Card, CardHeader, Table, Td, Th } from "./ui/primitives";
import { DownloadButton } from "./documents";
import { formatBytes, formatDateTime } from "@/lib/format";
import type { DocumentVersion } from "@/lib/types";

export function VersionHistory({ docId, versions, current, showUploader }: { docId: string; versions: DocumentVersion[]; current: number; showUploader?: boolean }) {
  return (
    <Card>
      <CardHeader title={<span className="inline-flex items-center gap-2"><History className="size-4 text-slate-400" /> Version history</span>} description={`${versions.length} version${versions.length === 1 ? "" : "s"} retained`} />
      <Table>
        <thead>
          <tr>
            <Th>Version</Th>
            <Th>File</Th>
            <Th>Uploaded</Th>
            {showUploader && <Th>By</Th>}
            <Th>Note</Th>
            <Th className="text-right">
              <span className="sr-only">Actions</span>
            </Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {versions.map((v) => (
            <tr key={v.version}>
              <Td label="Version">
                <span className="font-medium text-slate-900">v{v.version}</span> {v.version === current && <Badge tone="green">Latest</Badge>}
              </Td>
              <Td label="File">
                <span className="block max-w-[16rem] truncate" title={v.fileName}>
                  {v.fileName}
                </span>
                <span className="text-xs text-slate-400">{formatBytes(v.size)}</span>
              </Td>
              <Td label="Uploaded" className="whitespace-nowrap">{formatDateTime(v.uploadedAt)}</Td>
              {showUploader && <Td label="By" className="text-xs">{v.uploadedByEmail}</Td>}
              <Td label="Note" className="max-w-xs text-xs text-slate-500">{v.note || "—"}</Td>
              <Td label="Actions" className="text-right">
                <DownloadButton documentId={docId} version={v.version} label={`v${v.version}`} />
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

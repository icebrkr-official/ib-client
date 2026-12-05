"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { Button, Card, CardHeader, Field, Input, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/format";
import type { LegalDoc } from "@/lib/types";

export function LegalEditor({ kind, doc }: { kind: "nda" | "terms"; doc: LegalDoc }) {
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState(doc.title);
  const [body, setBody] = useState(doc.body);
  const [reaccept, setReaccept] = useState(true);
  const [loading, setLoading] = useState(false);
  const dirty = title !== doc.title || body !== doc.body;

  async function save() {
    setLoading(true);
    try {
      const res = await api<{ version: number }>("/api/admin/legal", { method: "PUT", json: { kind, title, body, requireReacceptance: reaccept } });
      toast.success(reaccept ? `Published v${res.version}. Client users will be asked to accept it at their next visit.` : "Saved as a minor edit.");
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader title={kind === "nda" ? "Non-Disclosure Agreement" : "Terms and Conditions"} description={`Version ${doc.version} · last updated ${formatDateTime(doc.updatedAt)}${doc.updatedByEmail ? ` by ${doc.updatedByEmail}` : ""}`} />
      <div className="space-y-4 p-5">
        <Field label="Title" htmlFor={`${kind}-title`}>
          <Input id={`${kind}-title`} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Text" htmlFor={`${kind}-body`} hint="Plain text. Line breaks are preserved.">
          <Textarea id={`${kind}-body`} rows={18} value={body} onChange={(e) => setBody(e.target.value)} className="font-mono text-xs" />
        </Field>
        <label className="flex items-start gap-2.5 text-sm text-slate-700">
          <input type="checkbox" className="mt-0.5 size-4 accent-brand-900" checked={reaccept} onChange={(e) => setReaccept(e.target.checked)} />
          <span>
            Publish as a new version and require all client users to accept it again
            <span className="block text-xs text-slate-500">Untick only for typo fixes that don&apos;t change meaning.</span>
          </span>
        </label>
        <div className="flex justify-end">
          <Button onClick={save} loading={loading} disabled={!dirty}>
            {reaccept ? `Publish v${doc.version + 1}` : "Save minor edit"}
          </Button>
        </div>
      </div>
    </Card>
  );
}

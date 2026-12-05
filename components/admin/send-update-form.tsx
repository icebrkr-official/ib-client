"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Mail, Send, Users } from "lucide-react";
import { api } from "@/lib/client/api";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

type ClientOption = { id: string; name: string; active: boolean; recipients: number };
type DocOption = { id: string; title: string; clientId: string; restricted: number | null };

export function SendUpdateForm({ clients, documents, defaultClientId, defaultDocumentId, emailConfigured }: {
  clients: ClientOption[];
  documents: DocOption[];
  defaultClientId?: string;
  defaultDocumentId?: string;
  emailConfigured: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    clientId: defaultClientId ?? clients.find((c) => c.active)?.id ?? "",
    title: "",
    message: "",
    documentId: defaultDocumentId ?? "",
    sendEmail: true,
  });

  const client = clients.find((c) => c.id === form.clientId);
  const clientDocs = useMemo(() => documents.filter((d) => d.clientId === form.clientId), [documents, form.clientId]);
  const doc = clientDocs.find((d) => d.id === form.documentId);
  const recipients = doc?.restricted ?? client?.recipients ?? 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api<{ recipients: number; emailSent: number; emailFailed: number; emailSkipped: boolean }>("/api/admin/updates", {
        json: { ...form, documentId: form.documentId || null },
      });
      const emailPart = !form.sendEmail ? "portal only" : res.emailSkipped ? "email not configured" : `${res.emailSent} email(s) sent${res.emailFailed ? `, ${res.emailFailed} failed` : ""}`;
      toast.success(`Update sent to ${res.recipients} user(s) of ${client?.name} — ${emailPart}.`);
      setForm((f) => ({ ...f, title: "", message: "", documentId: "" }));
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="p-5">
      <form onSubmit={submit} className="space-y-4">
        <Field label="1. Client organisation" htmlFor="su-client">
          <Select id="su-client" required value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value, documentId: "" })}>
            <option value="" disabled>
              Select a client…
            </option>
            {clients.map((c) => (
              <option key={c.id} value={c.id} disabled={!c.active}>
                {c.name}
                {!c.active ? " (inactive)" : ""}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="2. Update title" htmlFor="su-title">
          <Input id="su-title" required minLength={3} maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Phase 1 proposal ready for review" />
        </Field>
        <Field label="3. Message (optional)" htmlFor="su-msg">
          <Textarea id="su-msg" rows={5} maxLength={5000} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
        </Field>
        <Field label="4. Related document (optional)" htmlFor="su-doc" hint={doc?.restricted != null ? "This document is restricted — only its permitted users will be notified." : undefined}>
          <Select id="su-doc" value={form.documentId} onChange={(e) => setForm({ ...form, documentId: e.target.value })} disabled={!clientDocs.length}>
            <option value="">{clientDocs.length ? "No document" : "No active documents for this client"}</option>
            {clientDocs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </Select>
        </Field>
        <label className="flex items-center gap-2.5 text-sm text-slate-700">
          <input type="checkbox" className="size-4 accent-brand-900" checked={form.sendEmail} onChange={(e) => setForm({ ...form, sendEmail: e.target.checked })} />
          5. Email each recipient a secure portal link
        </label>
        {!emailConfigured && form.sendEmail && (
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 ring-1 ring-amber-200">SMTP is not configured on the server — the update will be recorded in the portal but emails will not be delivered.</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="flex items-center gap-3 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4" /> {recipients} recipient{recipients === 1 ? "" : "s"}
            </span>
            {form.sendEmail && (
              <span className="inline-flex items-center gap-1.5">
                <Mail className="size-4" /> individual emails
              </span>
            )}
          </p>
          <Button type="submit" loading={loading} disabled={!form.clientId || !recipients}>
            <Send className="size-4" /> Send update
          </Button>
        </div>
      </form>
    </Card>
  );
}

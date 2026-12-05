"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileSignature, LogOut } from "lucide-react";
import { api } from "@/lib/client/api";
import { Button, Card } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/format";
import type { LegalDoc } from "@/lib/types";

function LegalPanel({ doc, label, checked, onChange }: { doc: LegalDoc; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const [readToEnd, setReadToEnd] = useState(false);
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <FileSignature className="size-4 text-brand-600" />
          <h2 className="text-sm font-semibold text-slate-900">{doc.title}</h2>
        </div>
        <span className="text-xs text-slate-500">
          Version {doc.version} · {formatDate(doc.updatedAt)}
        </span>
      </div>
      <div
        className="max-h-72 overflow-y-auto whitespace-pre-wrap bg-slate-50/60 px-5 py-4 text-sm leading-relaxed text-slate-700"
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setReadToEnd(true);
        }}
      >
        {doc.body}
      </div>
      <label className="flex cursor-pointer items-start gap-3 border-t border-slate-100 px-5 py-4">
        <input
          type="checkbox"
          className="mt-0.5 size-4 rounded border-slate-300 accent-brand-900"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="text-sm text-slate-700">
          {label}
          {!readToEnd && !checked && <span className="mt-0.5 block text-xs text-slate-400">Scroll through the document to review it in full.</span>}
        </span>
      </label>
    </Card>
  );
}

export function AcceptForm({ user, nda, terms }: { user: { name: string; email: string }; nda: LegalDoc; terms: LegalDoc }) {
  const router = useRouter();
  const toast = useToast();
  const [acceptNda, setAcceptNda] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setLoading(true);
    try {
      await api("/api/auth/accept", {
        json: { acceptNda, acceptTerms, ndaVersion: nda.version, termsVersion: terms.version },
      });
      toast.success("Thank you — your acceptance has been recorded.");
      router.replace("/portal");
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
      setLoading(false);
      if ((e as { status?: number }).status === 409) router.refresh();
    }
  }

  async function decline() {
    await fetch("/api/auth/session", { method: "DELETE" });
    router.replace("/login");
  }

  return (
    <div className="mt-6 space-y-5">
      <LegalPanel doc={nda} label={`I, ${user.name} (${user.email}), have read and accept the ${nda.title}.`} checked={acceptNda} onChange={setAcceptNda} />
      <LegalPanel doc={terms} label={`I have read and accept the ${terms.title}.`} checked={acceptTerms} onChange={setAcceptTerms} />
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="ghost" onClick={decline}>
          <LogOut className="size-4" /> Decline and sign out
        </Button>
        <Button onClick={submit} loading={loading} disabled={!acceptNda || !acceptTerms}>
          Accept and continue
        </Button>
      </div>
      <p className="text-xs text-slate-500">
        Your name, email address, the agreement versions and the time of acceptance are recorded for audit purposes.
      </p>
    </div>
  );
}

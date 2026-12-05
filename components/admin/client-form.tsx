"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { api } from "@/lib/client/api";
import { Button, Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { PROJECT_STATUSES, PROJECT_STATUS_LABELS } from "@/lib/constants";
import type { Client } from "@/lib/types";

type AdminOption = { uid: string; name: string; email: string };

const emptyProject: Client["project"] = { name: "", status: "planning", phase: "", progress: 0, startDate: null, targetDate: null, summary: "" };

export function ClientFormButton({ client, admins, canAssign }: { client?: Client; admins: AdminOption[]; canAssign: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={client ? "secondary" : "primary"} onClick={() => setOpen(true)}>
        {client ? <Pencil className="size-4" /> : <Plus className="size-4" />} {client ? "Edit client" : "New client"}
      </Button>
      {open && <ClientFormModal client={client} admins={admins} canAssign={canAssign} onClose={() => setOpen(false)} />}
    </>
  );
}

function ClientFormModal({ client, admins, canAssign, onClose }: { client?: Client; admins: AdminOption[]; canAssign: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: client?.name ?? "",
    industry: client?.industry ?? "",
    contactName: client?.contactName ?? "",
    contactEmail: client?.contactEmail ?? "",
    welcomeMessage: client?.welcomeMessage ?? "",
    adminIds: client?.adminIds ?? [],
    project: { ...emptyProject, ...client?.project },
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setP = <K extends keyof Client["project"]>(k: K, v: Client["project"][K]) => setForm((f) => ({ ...f, project: { ...f.project, [k]: v } }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, project: { ...form.project, startDate: form.project.startDate || null, targetDate: form.project.targetDate || null } };
      if (!canAssign) delete (payload as Partial<typeof payload>).adminIds;
      if (client) {
        await api(`/api/admin/clients/${client.id}`, { method: "PATCH", json: payload });
        toast.success("Client updated.");
      } else {
        const res = await api<{ id: string }>("/api/admin/clients", { json: payload });
        toast.success("Client created.");
        router.push(`/admin/clients/${res.id}`);
      }
      onClose();
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={client ? `Edit ${client.name}` : "Create client organisation"}
      description="Client details, welcome message and project information shown on the client's dashboard."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="client-form" loading={loading}>
            {client ? "Save changes" : "Create client"}
          </Button>
        </>
      }
    >
      <form id="client-form" onSubmit={submit} className="space-y-6">
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <Field label="Client / company name" htmlFor="c-name" className="sm:col-span-2">
            <Input id="c-name" required minLength={2} value={form.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Sector / industry" htmlFor="c-ind">
            <Input id="c-ind" value={form.industry} onChange={(e) => set("industry", e.target.value)} />
          </Field>
          <Field label="Primary contact name" htmlFor="c-cn">
            <Input id="c-cn" value={form.contactName} onChange={(e) => set("contactName", e.target.value)} />
          </Field>
          <Field label="Primary contact email" htmlFor="c-ce" className="sm:col-span-2">
            <Input id="c-ce" type="email" value={form.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} />
          </Field>
          <Field label="Welcome message" htmlFor="c-wm" className="sm:col-span-2" hint="Shown at the top of the client's dashboard.">
            <Textarea id="c-wm" rows={3} value={form.welcomeMessage} onChange={(e) => set("welcomeMessage", e.target.value)} />
          </Field>
        </fieldset>

        <fieldset className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <legend className="mb-3 text-sm font-semibold text-slate-900">Project</legend>
          <Field label="Project name" htmlFor="p-name">
            <Input id="p-name" value={form.project.name} onChange={(e) => setP("name", e.target.value)} />
          </Field>
          <Field label="Status" htmlFor="p-status">
            <Select id="p-status" value={form.project.status} onChange={(e) => setP("status", e.target.value as Client["project"]["status"])}>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {PROJECT_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Current phase" htmlFor="p-phase">
            <Input id="p-phase" value={form.project.phase} onChange={(e) => setP("phase", e.target.value)} />
          </Field>
          <Field label={`Progress (${form.project.progress}%)`} htmlFor="p-prog">
            <input id="p-prog" type="range" min={0} max={100} step={5} value={form.project.progress} onChange={(e) => setP("progress", Number(e.target.value))} className="mt-3 w-full accent-brand-900" />
          </Field>
          <Field label="Start date" htmlFor="p-start">
            <Input id="p-start" type="date" value={form.project.startDate ?? ""} onChange={(e) => setP("startDate", e.target.value || null)} />
          </Field>
          <Field label="Target date" htmlFor="p-target">
            <Input id="p-target" type="date" value={form.project.targetDate ?? ""} onChange={(e) => setP("targetDate", e.target.value || null)} />
          </Field>
          <Field label="Project summary" htmlFor="p-sum" className="sm:col-span-2">
            <Textarea id="p-sum" rows={4} value={form.project.summary} onChange={(e) => setP("summary", e.target.value)} />
          </Field>
        </fieldset>

        {canAssign && (
          <fieldset className="border-t border-slate-100 pt-5">
            <legend className="mb-1 text-sm font-semibold text-slate-900">Account managers</legend>
            <p className="mb-3 text-xs text-slate-500">The icebrkr admins responsible for this client, for reference. Every admin can access all clients.</p>
            {admins.length === 0 ? (
              <p className="text-sm text-slate-500">No admin accounts yet — create one under Users.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {admins.map((a) => (
                  <label key={a.uid} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50">
                    <input
                      type="checkbox"
                      className="size-4 accent-brand-900"
                      checked={form.adminIds.includes(a.uid)}
                      onChange={(e) => set("adminIds", e.target.checked ? [...form.adminIds, a.uid] : form.adminIds.filter((x) => x !== a.uid))}
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-slate-800">{a.name}</span>
                      <span className="block truncate text-xs text-slate-500">{a.email}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        )}
      </form>
    </Modal>
  );
}

export function ClientStatusButton({ client }: { client: Client }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const deactivate = client.status === "active";
  async function run() {
    setLoading(true);
    try {
      await api(`/api/admin/clients/${client.id}`, { method: "PATCH", json: { status: deactivate ? "disabled" : "active" } });
      toast.success(deactivate ? "Client deactivated — its users can no longer sign in." : "Client activated.");
      setConfirm(false);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <>
      <Button variant={deactivate ? "secondary" : "accent"} onClick={() => (deactivate ? setConfirm(true) : run())} loading={loading && !confirm}>
        {deactivate ? "Deactivate" : "Activate client"}
      </Button>
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Deactivate ${client.name}?`}
        description="All users of this organisation will immediately lose access to the portal. Documents and history are kept."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={run} loading={loading}>
              Deactivate client
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">You can reactivate the client at any time.</p>
      </Modal>
    </>
  );
}

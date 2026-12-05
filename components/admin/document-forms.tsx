"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, FileUp, Pencil, Upload } from "lucide-react";
import { api } from "@/lib/client/api";
import { Button, Field, Input, Select, Textarea, cx } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/constants";
import { ACCEPT_ATTR } from "@/lib/filetypes";
import { formatBytes } from "@/lib/format";
import type { DocumentCategory, PortalDocument } from "@/lib/types";

export type ClientUsers = Record<string, { uid: string; name: string; email: string; status: string }[]>;
type ClientOption = { id: string; name: string };
type Access = { mode: "all" | "restricted"; userIds: string[] };

type UploadSummary = { recipients: number; emailSent: number; emailFailed: number; emailSkipped: boolean } | null;

function updateMessage(u: UploadSummary) {
  if (!u) return "";
  if (u.emailSkipped) return ` Portal notification sent to ${u.recipients} user(s); email is not configured.`;
  return ` Notified ${u.recipients} user(s) — ${u.emailSent} email(s) sent${u.emailFailed ? `, ${u.emailFailed} failed` : ""}.`;
}

/** Choose "all users of the client" or a specific subset. */
export function AccessPicker({ users, value, onChange }: { users: ClientUsers[string]; value: Access; onChange: (v: Access) => void }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        {(["all", "restricted"] as const).map((m) => (
          <label key={m} className={cx("flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm", value.mode === m ? "border-brand-500 bg-brand-50/60" : "border-slate-200 hover:bg-slate-50")}>
            <input type="radio" className="mt-0.5 accent-brand-900" checked={value.mode === m} onChange={() => onChange({ mode: m, userIds: value.userIds })} />
            <span>
              <span className="block font-medium text-slate-800">{m === "all" ? "All client users" : "Selected users only"}</span>
              <span className="block text-xs text-slate-500">{m === "all" ? "Everyone in this organisation, including future users." : "Only the people you tick below."}</span>
            </span>
          </label>
        ))}
      </div>
      {value.mode === "restricted" && (
        <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
          {users.length === 0 && <p className="p-2 text-sm text-slate-500">This client has no users yet.</p>}
          {users.map((u) => (
            <label key={u.uid} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50">
              <input
                type="checkbox"
                className="size-4 accent-brand-900"
                checked={value.userIds.includes(u.uid)}
                onChange={(e) => onChange({ mode: "restricted", userIds: e.target.checked ? [...value.userIds, u.uid] : value.userIds.filter((x) => x !== u.uid) })}
              />
              <span className="min-w-0 flex-1 truncate">
                {u.name} <span className="text-slate-400">· {u.email}</span>
              </span>
              {u.status !== "active" && <span className="text-xs text-red-500">inactive</span>}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function FileInput({ file, onChange, maxMb, htmlOnly }: { file: File | null; onChange: (f: File | null) => void; maxMb: number; htmlOnly?: boolean }) {
  return (
    <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-4 py-6 text-center hover:border-brand-400 hover:bg-brand-50/40">
      <FileUp className="size-6 text-slate-400" />
      {file ? (
        <span className="text-sm font-medium text-slate-800">
          {file.name} <span className="font-normal text-slate-500">({formatBytes(file.size)})</span>
        </span>
      ) : (
        <span className="text-sm text-slate-600">Click to choose a file</span>
      )}
      <span className="text-xs text-slate-400">{htmlOnly ? "HTML file (.html / .htm)" : "PDF, Office, images, CSV/TXT, ZIP or HTML deliverables"} · max {maxMb} MB</span>
      <input type="file" className="sr-only" accept={htmlOnly ? ".html,.htm" : ACCEPT_ATTR} onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
    </label>
  );
}

export function UploadDocumentButton({ clients, users, defaultClientId, maxMb, label = "Upload document" }: { clients: ClientOption[]; users: ClientUsers; defaultClientId?: string; maxMb: number; label?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({ clientId: defaultClientId ?? clients[0]?.id ?? "", title: "", description: "", category: "proposal" as DocumentCategory, notify: false });
  const [access, setAccess] = useState<Access>({ mode: "all", userIds: [] });

  function close() {
    setOpen(false);
    setFile(null);
    setForm((f) => ({ ...f, title: "", description: "", notify: false }));
    setAccess({ mode: "all", userIds: [] });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) return toast.error("Choose a file to upload.");
    if (file.size > maxMb * 1024 * 1024) return toast.error(`Files must be ${maxMb} MB or smaller.`);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("clientId", form.clientId);
      fd.set("title", form.title);
      fd.set("description", form.description);
      fd.set("category", form.category);
      fd.set("accessMode", access.mode);
      fd.set("userIds", JSON.stringify(access.userIds));
      fd.set("notify", String(form.notify));
      const res = await api<{ id: string; update: UploadSummary }>("/api/admin/documents", { body: fd });
      toast.success(`"${form.title}" uploaded.${updateMessage(res.update)}`);
      close();
      router.push(`/admin/documents/${res.id}`);
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={!clients.length}>
        <Upload className="size-4" /> {label}
      </Button>
      <Modal
        open={open}
        onClose={close}
        size="lg"
        title="Upload document"
        description="Files are stored privately and can only be opened by signed-in, authorised users."
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" form="upload-form" loading={loading}>
              Upload
            </Button>
          </>
        }
      >
        <form id="upload-form" onSubmit={submit} className="space-y-4">
          <FileInput
            file={file}
            maxMb={maxMb}
            onChange={(f) => {
              setFile(f);
              if (f && !form.title) setForm((x) => ({ ...x, title: f.name.replace(/\.[^.]+$/, "") }));
              if (f && /\.html?$/i.test(f.name)) setForm((x) => ({ ...x, category: "deliverable" }));
            }}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Client" htmlFor="d-client">
              <Select id="d-client" value={form.clientId} onChange={(e) => { setForm({ ...form, clientId: e.target.value }); setAccess({ mode: "all", userIds: [] }); }} required>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Category" htmlFor="d-cat">
              <Select id="d-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as DocumentCategory })}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Title" htmlFor="d-title" className="sm:col-span-2">
              <Input id="d-title" required minLength={2} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label="Description" htmlFor="d-desc" className="sm:col-span-2">
              <Textarea id="d-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
          </div>
          {file && /\.html?$/i.test(file.name) && (
            <p className="rounded-lg bg-accent-50 p-3 text-xs text-accent-700 ring-1 ring-accent-200">
              HTML files are published as <b>interactive deliverables</b>: they open inside a secure sandboxed viewer in the client&apos;s portal with all their own tabs and scripts intact.
            </p>
          )}
          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">Who can access this document?</p>
            <AccessPicker users={users[form.clientId] ?? []} value={access} onChange={setAccess} />
          </div>
          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input type="checkbox" className="size-4 accent-brand-900" checked={form.notify} onChange={(e) => setForm({ ...form, notify: e.target.checked })} />
            Send an update to authorised users (portal notification + email)
          </label>
        </form>
      </Modal>
    </>
  );
}

type ReplaceTarget = Pick<PortalDocument, "id" | "title" | "currentVersion" | "interactive" | "status">;

/**
 * Upload a new version of a document. For interactive HTML deliverables this is
 * the "Update HTML" action: the new HTML replaces what clients see in the viewer,
 * and every earlier version is kept in the version history.
 */
export function ReplaceFileButton({ doc, maxMb, size = "md", variant = "primary", className }: {
  doc: ReplaceTarget;
  maxMb: number;
  size?: "sm" | "md";
  variant?: "primary" | "secondary";
  className?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [notify, setNotify] = useState(true);
  const html = doc.interactive;
  const close = () => {
    setOpen(false);
    setFile(null);
    setNote("");
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) return toast.error(html ? "Choose the new HTML file." : "Choose a file.");
    if (html && !/.html?$/i.test(file.name)) return toast.error("Interactive deliverables must be replaced with an .html file.");
    if (file.size > maxMb * 1024 * 1024) return toast.error(`Files must be ${maxMb} MB or smaller.`);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("note", note);
      fd.set("notify", String(notify));
      fd.set("expectedVersion", String(doc.currentVersion));
      const res = await api<{ version: number; update: UploadSummary }>(`/api/admin/documents/${doc.id}/versions`, { body: fd });
      toast.success(`${html ? "HTML updated" : "New version uploaded"} — "${doc.title}" is now v${res.version}.${updateMessage(res.update)}`);
      close();
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const formId = `replace-${doc.id}`;
  return (
    <>
      <Button size={size} variant={variant} className={className} onClick={() => setOpen(true)} disabled={doc.status === "archived"} title={doc.status === "archived" ? "Restore the document first" : undefined}>
        <FileUp className={size === "sm" ? "size-3.5" : "size-4"} /> {html ? "Update HTML" : "Replace / new version"}
      </Button>
      <Modal
        open={open}
        onClose={close}
        title={html ? `Update HTML — ${doc.title}` : `New version — ${doc.title}`}
        description={`Currently v${doc.currentVersion}. ${html ? "Clients will see the new HTML immediately; " : ""}earlier versions are kept in the version history.`}
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" form={formId} loading={loading}>
              {html ? "Publish" : "Upload"} v{doc.currentVersion + 1}
            </Button>
          </>
        }
      >
        <form id={formId} onSubmit={submit} className="space-y-4">
          <FileInput file={file} onChange={setFile} maxMb={maxMb} htmlOnly={html} />
          <Field label="What changed? (optional)" htmlFor={`${formId}-note`}>
            <Input id={`${formId}-note`} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={html ? "e.g. Updated pricing tab" : "e.g. Updated pricing in section 4"} />
          </Field>
          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input type="checkbox" className="size-4 accent-brand-900" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
            Notify authorised users about the update
          </label>
        </form>
      </Modal>
    </>
  );
}

/** Admin controls on the document detail page. */
export function DocumentManager({ doc, users, maxMb }: { doc: PortalDocument; users: ClientUsers[string]; maxMb: number }) {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<null | "edit" | "access" | "archive">(null);
  const [loading, setLoading] = useState(false);
  const [details, setDetails] = useState({ title: doc.title, description: doc.description, category: doc.category });
  const [access, setAccess] = useState<Access>(doc.access);
  const close = () => setMode(null);

  async function patch(body: Record<string, unknown>, message: string) {
    setLoading(true);
    try {
      await api(`/api/admin/documents/${doc.id}`, { method: "PATCH", json: body });
      toast.success(message);
      close();
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const archived = doc.status === "archived";
  return (
    <div className="flex flex-wrap gap-2">
      <ReplaceFileButton doc={doc} maxMb={maxMb} />
      <Button variant="secondary" onClick={() => setMode("edit")}>
        <Pencil className="size-4" /> Edit details
      </Button>
      <Button variant="secondary" onClick={() => setMode("access")}>
        Access
      </Button>
      <Button variant="secondary" onClick={() => (archived ? patch({ status: "active" }, "Document restored.") : setMode("archive"))} loading={loading && mode === null}>
        {archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />} {archived ? "Restore" : "Archive"}
      </Button>

      <Modal open={mode === "edit"} onClose={close} title="Edit document details"
        footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button onClick={() => patch(details, "Details saved.")} loading={loading}>Save</Button></>}>
        <div className="space-y-4">
          <Field label="Title" htmlFor="e-title">
            <Input id="e-title" value={details.title} onChange={(e) => setDetails({ ...details, title: e.target.value })} />
          </Field>
          <Field label="Category" htmlFor="e-cat">
            <Select id="e-cat" value={details.category} onChange={(e) => setDetails({ ...details, category: e.target.value as DocumentCategory })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Description" htmlFor="e-desc">
            <Textarea id="e-desc" rows={4} value={details.description} onChange={(e) => setDetails({ ...details, description: e.target.value })} />
          </Field>
        </div>
      </Modal>

      <Modal open={mode === "access"} onClose={close} title="Document access" description="Only users of this document's client organisation can ever be given access."
        footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button onClick={() => patch({ access }, "Access updated.")} loading={loading}>Save access</Button></>}>
        <AccessPicker users={users} value={access} onChange={setAccess} />
      </Modal>

      <Modal open={mode === "archive"} onClose={close} title="Archive this document?" description="Client users will no longer see it. Versions and history are kept and it can be restored at any time."
        footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button variant="danger" onClick={() => patch({ status: "archived" }, "Document archived.")} loading={loading}>Archive</Button></>}>
        <p className="text-sm text-slate-600">{doc.title}</p>
      </Modal>
    </div>
  );
}

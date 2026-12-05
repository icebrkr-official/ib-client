"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, Pencil, UserPlus, Power } from "lucide-react";
import { api } from "@/lib/client/api";
import { Button, Field, Input, Select } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { ROLE_LABELS } from "@/lib/constants";
import type { PortalUser, Role } from "@/lib/types";

type ClientOption = { id: string; name: string };

function LinkResult({ link, emailSent, emailError, onDone, intro }: { link: string; emailSent: boolean; emailError?: string; onDone: () => void; intro: string }) {
  const toast = useToast();
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-700">{intro}</p>
      {emailSent ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">The secure link was emailed to the user.</div>
      ) : (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          The email could not be sent{emailError ? ` (${emailError})` : ""}. Deliver the single-use link below to the user through a secure channel.
        </div>
      )}
      <div className="flex gap-2">
        <Input readOnly value={link} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-label="Password setup link" />
        <Button
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(link);
            toast.success("Link copied.");
          }}
        >
          <Copy className="size-4" />
        </Button>
      </div>
      <div className="flex justify-end">
        <Button onClick={onDone}>Done</Button>
      </div>
    </div>
  );
}

export function CreateUserButton({ clients, isSuper, defaultClientId, defaultRole = "client" }: { clients: ClientOption[]; isSuper: boolean; defaultClientId?: string; defaultRole?: Role }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ setupLink: string; emailSent: boolean; emailError?: string } | null>(null);
  const initial = { email: "", displayName: "", title: "", role: defaultRole, clientId: defaultClientId ?? clients[0]?.id ?? "", sendInvite: true };
  const [form, setForm] = useState(initial);

  function close() {
    setOpen(false);
    setResult(null);
    setForm(initial);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api<{ setupLink: string; emailSent: boolean; emailError?: string }>("/api/admin/users", {
        json: { ...form, clientId: form.role === "client" ? form.clientId : null },
      });
      toast.success(`Account created for ${form.email}.`);
      setResult(res);
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={!isSuper && clients.length === 0}>
        <UserPlus className="size-4" /> New user
      </Button>
      <Modal
        open={open}
        onClose={close}
        title={result ? "Account created" : "Create user account"}
        description={result ? undefined : "Users receive a single-use link to set their own password. No password is ever sent by email."}
        footer={
          result ? undefined : (
            <>
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" form="user-form" loading={loading}>
                Create account
              </Button>
            </>
          )
        }
      >
        {result ? (
          <LinkResult link={result.setupLink} emailSent={result.emailSent} emailError={result.emailError} onDone={close} intro={`${form.displayName} can now set a password and sign in.`} />
        ) : (
          <form id="user-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="u-name">
              <Input id="u-name" required minLength={2} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
            </Field>
            <Field label="Email" htmlFor="u-email">
              <Input id="u-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="Job title" htmlFor="u-title">
              <Input id="u-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label="Role" htmlFor="u-role">
              <Select id="u-role" value={form.role} disabled={!isSuper} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                <option value="client">{ROLE_LABELS.client}</option>
                {isSuper && <option value="admin">{ROLE_LABELS.admin}</option>}
                {isSuper && <option value="super_admin">{ROLE_LABELS.super_admin}</option>}
              </Select>
            </Field>
            {form.role === "client" && (
              <Field label="Client organisation" htmlFor="u-client" className="sm:col-span-2">
                <Select id="u-client" required value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })}>
                  <option value="" disabled>
                    Select a client…
                  </option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <label className="flex items-center gap-2.5 text-sm text-slate-700 sm:col-span-2">
              <input type="checkbox" className="size-4 accent-brand-900" checked={form.sendInvite} onChange={(e) => setForm({ ...form, sendInvite: e.target.checked })} />
              Email the user an invitation with their password setup link
            </label>
          </form>
        )}
      </Modal>
    </>
  );
}

export function UserActions({ user, clients, isSuper, isSelf, protectedAccount }: { user: PortalUser; clients: ClientOption[]; isSuper: boolean; isSelf: boolean; protectedAccount: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<null | "edit" | "status" | "reset">(null);
  const [loading, setLoading] = useState(false);
  const [resetResult, setResetResult] = useState<{ link: string; emailSent: boolean; emailError?: string } | null>(null);
  const [form, setForm] = useState({ displayName: user.displayName, title: user.title, role: user.role, clientId: user.clientId ?? clients[0]?.id ?? "" });

  const close = () => {
    setMode(null);
    setResetResult(null);
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const payload: Record<string, unknown> = { displayName: form.displayName, title: form.title };
      if (isSuper && !isSelf && !protectedAccount) {
        payload.role = form.role;
        payload.clientId = form.role === "client" ? form.clientId : null;
      }
      await api(`/api/admin/users/${user.uid}`, { method: "PATCH", json: payload });
      toast.success("User updated.");
      close();
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleStatus() {
    setLoading(true);
    try {
      const next = user.status === "active" ? "disabled" : "active";
      await api(`/api/admin/users/${user.uid}`, { method: "PATCH", json: { status: next } });
      toast.success(next === "disabled" ? `${user.email} deactivated and signed out.` : `${user.email} reactivated.`);
      close();
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function reset() {
    setLoading(true);
    try {
      const res = await api<{ link: string; emailSent: boolean; emailError?: string }>(`/api/admin/users/${user.uid}/reset-password`, { json: {} });
      setResetResult(res);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const canToggle = !isSelf && !protectedAccount;
  return (
    <div className="flex justify-end gap-1">
      <Button size="sm" variant="ghost" onClick={() => setMode("edit")} title="Edit user" aria-label={`Edit ${user.email}`}>
        <Pencil className="size-3.5" />
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setMode("reset")} disabled={user.status !== "active"} title="Reset password" aria-label={`Reset password for ${user.email}`}>
        <KeyRound className="size-3.5" />
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setMode("status")}
        disabled={!canToggle}
        title={user.status === "active" ? "Deactivate" : "Reactivate"}
        aria-label={`${user.status === "active" ? "Deactivate" : "Reactivate"} ${user.email}`}
        className={user.status === "active" ? "hover:text-red-600" : "hover:text-emerald-600"}
      >
        <Power className="size-3.5" />
      </Button>

      <Modal
        open={mode === "edit"}
        onClose={close}
        title={`Edit ${user.email}`}
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" form={`edit-${user.uid}`} loading={loading}>
              Save
            </Button>
          </>
        }
      >
        <form id={`edit-${user.uid}`} onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor={`n-${user.uid}`}>
            <Input id={`n-${user.uid}`} required minLength={2} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
          </Field>
          <Field label="Job title" htmlFor={`t-${user.uid}`}>
            <Input id={`t-${user.uid}`} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label="Role" htmlFor={`r-${user.uid}`} hint={!isSuper ? "Only super admins can change roles." : isSelf || protectedAccount ? "This account's role is locked." : "Changing role or organisation signs the user out."}>
            <Select id={`r-${user.uid}`} value={form.role} disabled={!isSuper || isSelf || protectedAccount} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
          </Field>
          {form.role === "client" && (
            <Field label="Client organisation" htmlFor={`c-${user.uid}`}>
              <Select id={`c-${user.uid}`} value={form.clientId} disabled={!isSuper || isSelf} onChange={(e) => setForm({ ...form, clientId: e.target.value })}>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </form>
      </Modal>

      <Modal
        open={mode === "status"}
        onClose={close}
        title={user.status === "active" ? `Deactivate ${user.displayName}?` : `Reactivate ${user.displayName}?`}
        description={user.status === "active" ? "The user is signed out everywhere immediately and can no longer sign in." : "The user will be able to sign in again with their existing password."}
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button variant={user.status === "active" ? "danger" : "accent"} onClick={toggleStatus} loading={loading}>
              {user.status === "active" ? "Deactivate" : "Reactivate"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">{user.email}</p>
      </Modal>

      <Modal
        open={mode === "reset"}
        onClose={close}
        title="Reset password"
        description={resetResult ? undefined : "Generates a single-use link that lets the user choose a new password. Their current password keeps working until they use it."}
        footer={
          resetResult ? undefined : (
            <>
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button onClick={reset} loading={loading}>
                Send reset link
              </Button>
            </>
          )
        }
      >
        {resetResult ? (
          <LinkResult link={resetResult.link} emailSent={resetResult.emailSent} emailError={resetResult.emailError} onDone={close} intro={`A password reset link was issued for ${user.email}.`} />
        ) : (
          <p className="text-sm text-slate-600">{user.email}</p>
        )}
      </Modal>
    </div>
  );
}

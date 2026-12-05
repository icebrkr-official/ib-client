import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, db } from "./firebase-admin";
import { listUsersByClient } from "./data";
import { sendEmail, updateEmail } from "./email";
import { env } from "./env";
import { audit } from "./audit";
import type { Client, PortalDocument, SessionUser } from "@/lib/types";

export interface SendUpdateInput {
  client: Client;
  title: string;
  message: string;
  document: PortalDocument | null;
  sendEmail: boolean;
  actor: SessionUser;
  request?: Request;
}

export interface SendUpdateResult {
  notificationId: string;
  recipients: number;
  emailSent: number;
  emailFailed: number;
  emailSkipped: boolean;
}

/**
 * "Send Update": records a portal notification for the selected client's
 * authorised users and emails each of them individually (no shared recipient
 * list). Only active client users of that organisation are eligible, and when
 * the referenced document is restricted only its permitted users are included.
 */
export async function sendUpdate(input: SendUpdateInput): Promise<SendUpdateResult> {
  const { client, document: doc } = input;
  const users = (await listUsersByClient(client.id)).filter((u) => u.role === "client" && u.status === "active");
  const recipients =
    doc && doc.access.mode === "restricted" ? users.filter((u) => doc.access.userIds.includes(u.uid)) : users;

  const ref = db().collection(COLLECTIONS.notifications).doc();
  const link = doc
    ? `${env.appUrl}/portal/${doc.interactive ? "deliverables" : "documents"}/${doc.id}`
    : `${env.appUrl}/portal/notifications`;

  let emailSent = 0;
  let emailFailed = 0;
  let emailSkipped = false;
  if (input.sendEmail) {
    const results = await Promise.all(
      recipients.map((u) => {
        const mail = updateEmail({
          clientName: client.name,
          title: input.title,
          message: input.message,
          documentTitle: doc?.title,
          link,
          recipientName: u.displayName,
        });
        return sendEmail(u.email, mail.subject, mail.html, mail.text);
      }),
    );
    emailSent = results.filter((r) => r.ok).length;
    emailFailed = results.filter((r) => !r.ok).length;
    emailSkipped = results.some((r) => r.skipped);
  }

  await ref.set({
    clientId: client.id,
    title: input.title,
    message: input.message,
    documentId: doc?.id ?? null,
    documentTitle: doc?.title ?? null,
    recipientIds: recipients.map((u) => u.uid),
    readBy: [],
    emailRequested: input.sendEmail,
    emailSent,
    emailFailed,
    createdAt: FieldValue.serverTimestamp(),
    createdBy: input.actor.uid,
    createdByEmail: input.actor.email,
  });

  await audit({
    action: "update.sent",
    actor: input.actor,
    clientId: client.id,
    targetType: "notification",
    targetId: ref.id,
    summary: `"${input.title}" sent to ${recipients.length} user(s) of ${client.name}` +
      (input.sendEmail ? ` — ${emailSent} email(s) delivered${emailFailed ? `, ${emailFailed} failed` : ""}` : " (portal only)"),
    meta: { documentId: doc?.id ?? null, recipients: recipients.map((u) => u.email) },
    request: input.request,
  });

  return { notificationId: ref.id, recipients: recipients.length, emailSent, emailFailed, emailSkipped };
}

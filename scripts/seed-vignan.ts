/**
 * Creates the "Vignan Group" client organisation (if missing) and publishes
 * "Vignan Group Command Centre.html" as a private, interactive Client
 * Deliverable visible only to Vignan Group users.
 *
 *   npm run seed:vignan
 *   npm run seed:vignan -- --file "path/to/Vignan Group Command Centre.html"
 *
 * Re-running uploads the file as a new version of the same deliverable when
 * its content has changed (the original file is served unmodified).
 */
import { arg } from "./_env";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, db } from "../lib/server/firebase-admin";
import { uidForEmail } from "../lib/server/auth";
import { getUser } from "../lib/server/data";
import { addVersion } from "../lib/server/documents";
import type { SessionUser } from "../lib/types";

const CLIENT_NAME = "Vignan Group";
const DOC_TITLE = "Vignan Group Command Centre";

async function main() {
  const file = arg("file") || "Vignan Group Command Centre.html";
  const buffer = readFileSync(file);
  const sha256 = createHash("sha256").update(buffer).digest("hex");

  const superEmail = (process.env.SUPER_ADMIN_EMAIL || "bennet@icebrkr.one").toLowerCase();
  const superUid = await uidForEmail(superEmail);
  const superUser = superUid ? await getUser(superUid) : null;
  if (!superUser) throw new Error(`Run "npm run create-super-admin" first (${superEmail} not found).`);
  const actor: SessionUser = {
    uid: superUser.uid,
    email: superEmail,
    displayName: superUser.displayName,
    role: "super_admin",
    status: "active",
    clientId: null,
    clientName: null,
    needsAcceptance: false,
  };

  // 1. Client organisation
  const clients = db().collection(COLLECTIONS.clients);
  let clientId = (await clients.where("name", "==", CLIENT_NAME).limit(1).get()).docs[0]?.id;
  if (!clientId) {
    const ref = clients.doc();
    await ref.set({
      name: CLIENT_NAME,
      industry: "Higher education",
      contactName: "",
      contactEmail: "",
      welcomeMessage:
        "Welcome to the Vignan Group workspace. Your IB Smart Campus Command Centre, proposals and project documents are shared here privately with your team.",
      status: "active",
      adminIds: [],
      project: {
        name: "IB Smart Campus — Group Command Centre",
        status: "planning",
        phase: "Mobilise & survey",
        progress: 10,
        startDate: "2026-12-01",
        targetDate: null,
        summary:
          "Group-wide command centre across all Vignan institutes: academics, admissions, placements, research, finance and operations, with agent-assisted workflows and human approval at every action boundary.",
      },
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: actor.uid,
    });
    clientId = ref.id;
    console.log(`✔ Created client "${CLIENT_NAME}" (${clientId})`);
  } else {
    console.log(`✔ Client "${CLIENT_NAME}" exists (${clientId})`);
  }

  // 2. Interactive deliverable
  const docs = db().collection(COLLECTIONS.documents);
  const existing = (await docs.where("clientId", "==", clientId).get()).docs.find((d) => d.get("title") === DOC_TITLE);
  let docId = existing?.id;
  if (!docId) {
    const ref = docs.doc();
    await ref.set({
      clientId,
      title: DOC_TITLE,
      description:
        "Interactive CEO command centre across all Vignan institutes — group overview, institutes, academics, admissions, placements, research, finance, operations, agent flow, control, project plan, pricing and legal.",
      category: "deliverable",
      status: "active",
      interactive: true,
      currentVersion: 0,
      latest: null,
      access: { mode: "all", userIds: [] },
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: actor.uid,
    });
    docId = ref.id;
  } else {
    const current = Number(existing!.get("currentVersion")) || 0;
    const v = await docs.doc(docId).collection("versions").doc(String(current)).get();
    if (v.exists && v.get("sha256") === sha256) {
      console.log(`✔ Deliverable already up to date (v${current}, ${docId})`);
      return;
    }
  }

  const version = await addVersion({
    docId,
    file: { buffer, fileName: basename(file), mimeType: "text/html", extension: "html", isHtml: true },
    note: existing ? "Updated deliverable" : "Initial publication",
    actor,
  });
  await db().collection(COLLECTIONS.auditLogs).add({
    action: existing ? "document.version_added" : "document.uploaded",
    actorUid: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    clientId,
    targetType: "document",
    targetId: docId,
    summary: `Published "${DOC_TITLE}" v${version} (${basename(file)}) for ${CLIENT_NAME} via seed script`,
    meta: { sha256 },
    ip: null,
    userAgent: "seed-vignan",
    createdAt: FieldValue.serverTimestamp(),
  });
  console.log(`✔ Published "${DOC_TITLE}" v${version} (${docId}, ${(buffer.length / 1024).toFixed(0)} KB)`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error("✖", e instanceof Error ? e.message : e);
    process.exit(1);
  },
);

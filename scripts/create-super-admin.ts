/**
 * Creates (or repairs) the initial super admin account.
 *
 *   npm run create-super-admin
 *   npm run create-super-admin -- --email bennet@icebrkr.one --name "Bennet" [--password "…"]
 *
 * Without --password a single-use password-setup link (valid 7 days) is printed.
 * Safe to re-run: an existing account is promoted, re-enabled and unlocked.
 */
import { arg } from "./_env";
import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, db } from "../lib/server/firebase-admin";
import { createAccount, issuePasswordLink, normaliseEmail, setPassword, uidForEmail } from "../lib/server/auth";
import { passwordProblem } from "../lib/server/password";
import { getLegalSettings } from "../lib/server/data";

async function main() {
  const email = normaliseEmail(arg("email") || process.env.SUPER_ADMIN_EMAIL || "bennet@icebrkr.one");
  const name = arg("name") || "Bennet";
  const password = arg("password");
  if (password) {
    const problem = passwordProblem(password);
    if (problem) throw new Error(`Password rejected: ${problem}`);
  }

  let uid = await uidForEmail(email);
  if (uid) {
    await db()
      .collection(COLLECTIONS.users)
      .doc(uid)
      .set(
        { role: "super_admin", clientId: null, status: "active", failedLogins: 0, lockedUntil: null, updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
      );
    console.log(`✔ Existing account ${email} set to super_admin (${uid})`);
  } else {
    uid = await createAccount({
      email,
      displayName: name,
      title: "Founder",
      role: "super_admin",
      clientId: null,
      status: "active",
      ndaAcceptedVersion: null,
      termsAcceptedVersion: null,
      createdBy: "bootstrap",
    });
    console.log(`✔ Created super admin ${email} (${uid})`);
  }

  await getLegalSettings(); // seeds default NDA + Terms if missing
  console.log("✔ Legal documents present");

  if (password) {
    await setPassword(uid, password);
    console.log(`✔ Password set. Sign in at ${process.env.APP_URL || "https://clients.icebrkr.space"}/login`);
  } else {
    const link = await issuePasswordLink(uid, "setup");
    console.log("\nOpen this single-use link (valid 7 days) to choose the super admin password:\n");
    console.log(link + "\n");
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error("✖", e instanceof Error ? e.message : e);
    process.exit(1);
  },
);

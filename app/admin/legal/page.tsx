import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/server/session";
import { getLegalSettings } from "@/lib/server/data";
import { PageHeader } from "@/components/ui/primitives";
import { LegalEditor } from "./legal-editor";

export const metadata: Metadata = { title: "Legal Documents" };

export default async function LegalPage() {
  await requireSuperAdmin();
  const legal = await getLegalSettings();
  return (
    <>
      <PageHeader
        title="Legal Documents"
        description="The NDA and Terms every client user must accept before accessing their dashboard. Publishing a new version requires all client users to accept again."
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <LegalEditor kind="nda" doc={legal.nda} />
        <LegalEditor kind="terms" doc={legal.terms} />
      </div>
    </>
  );
}

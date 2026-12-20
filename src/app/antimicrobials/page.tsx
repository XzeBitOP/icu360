import Link from "next/link";
import type { Metadata } from "next";
import { Calculator } from "lucide-react";
import { collectionJsonLd, pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { PageHeader, Main } from "@/components/Shell";
import { Callout } from "@/components/ui";
import { AntimicrobialList } from "@/components/client/AntimicrobialList";
import { ROWS } from "@/lib/antimicrobials";

export const metadata: Metadata = pageMeta({
  title: "Antimicrobials",
  description: "Searchable ICU antimicrobial reference: antibacterials, antivirals, antifungals and antiparasitics with adult, ICU, renal and hepatic doses and Indian brands.",
  path: "/antimicrobials",
});

export default function AntimicrobialsPage() {
  return (
    <>
      <JsonLd data={collectionJsonLd({ name: "ICU antimicrobials", description: "ICU antimicrobial reference with doses and Indian brands.", path: "/antimicrobials", trail: [{ name: "Antimicrobials", path: "/antimicrobials" }] })} />
      <PageHeader
        backHref="/browse"
        eyebrow={`${ROWS.length} drugs · 4 groups`}
        title="Antimicrobials"
        right={
          <Link
            href="/tools/egfr"
            className="glass-btn inline-flex items-center gap-1.5 h-10 rounded-full px-3.5 text-[13px] font-semibold text-brand-700 dark:text-glow-teal"
          >
            <Calculator className="w-4 h-4 shrink-0" strokeWidth={2.1} aria-hidden="true" />
            <span>eGFR</span>
          </Link>
        }
      />
      <Main className="space-y-5 max-w-[760px]">
        <Callout kind="warn" title="Verify before prescribing" text="Verify doses against local formulary and current labels." />
        <AntimicrobialList rows={ROWS} />
      </Main>
    </>
  );
}

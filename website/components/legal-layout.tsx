import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export function LegalLayout({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
        <div role="note" className="mb-8 rounded-xl border border-rule border-l-4 border-l-lime bg-soft p-4 text-sm text-ink">
          <strong>Draft.</strong> This page needs review by a qualified lawyer before it is published.
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-ink">{title}</h1>
        <p className="mt-2 text-sm text-dim">Last updated: {updated}</p>
        <div className="mt-10 space-y-6 leading-7 text-ink [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6">
          {children}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

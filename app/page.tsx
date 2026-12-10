import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatINR } from "@/lib/money";
import EnquiryTrialForm from "@/components/public/EnquiryTrialForm";

// Minimal public landing page to host the enquiry / trial form. The full marketing
// site (Phase 1) can import <EnquiryTrialForm /> wherever it needs it.
export const revalidate = 300;

export default async function Home() {
  const plans = await prisma.membershipPlan
    .findMany({ where: { isActive: true, deletedAt: null }, orderBy: { sortOrder: "asc" } })
    .catch(() => []);

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 md:py-20">
      <header className="mb-16 flex items-center justify-between">
        <p className="text-xl font-extrabold tracking-tight">AAYUSH<span className="text-brand-orange">.</span> <span className="font-medium text-brand-grey">Fitness Centre</span></p>
        <nav className="flex items-center gap-6 text-sm text-brand-grey">
          <Link href="/blog" className="hover:text-brand-white">Blog</Link>
          <Link href="/login" className="hover:text-brand-white">Staff login</Link>
        </nav>
      </header>

      <section id="join" className="grid scroll-mt-8 items-start gap-12 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-brand-orange">Train with purpose</p>
          <h1 className="mt-4 text-5xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">
            Stronger every <span className="text-brand-orange">single</span> day.
          </h1>
          <p className="mt-6 max-w-md text-brand-grey">Certified trainers, modern equipment and plans that fit your schedule. Your first session is on us.</p>

          <div className="mt-10 grid gap-3 sm:grid-cols-2">
            {plans.map((p) => (
              <div key={p.id} className="rounded-2xl border border-white/5 bg-brand-charcoal p-4">
                <p className="text-sm text-brand-grey">{p.name}</p>
                <p className="mt-1 text-2xl font-bold">{formatINR(p.pricePaise)}</p>
                <p className="text-xs text-brand-grey">{p.durationDays} days</p>
              </div>
            ))}
          </div>
        </div>
        <EnquiryTrialForm plans={plans.map((p) => p.name)} />
      </section>

      <footer className="mt-20 border-t border-white/10 pt-6">
        <div className="flex flex-col items-center justify-between gap-3 text-sm text-brand-grey sm:flex-row">
          <p>© {new Date().getFullYear()} Aayush Fitness Centre. All rights reserved.</p>
          <span
            aria-label="Website developed by DevCognix"
            className="inline-flex items-center gap-2 rounded-full border border-brand-orange/30 bg-brand-charcoal px-3 py-1.5 text-xs font-semibold tracking-wide text-brand-white"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-brand-orange" aria-hidden="true" />
            DevCognix
          </span>
        </div>
      </footer>
    </main>
  );
}

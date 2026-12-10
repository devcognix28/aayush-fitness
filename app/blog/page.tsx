import type { Metadata } from "next";
import Link from "next/link";
import { listPublishedPosts } from "@/lib/blog";
import { formatDateIST } from "@/lib/dates";
import { siteUrl } from "@/lib/site";

export const revalidate = 300;

const TITLE = "Fitness blog";
const DESCRIPTION = "Training tips, nutrition advice and gym news from the coaches at Aayush Fitness Centre.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${siteUrl()}/blog` },
  openGraph: { title: `${TITLE} · Aayush Fitness Centre`, description: DESCRIPTION, url: `${siteUrl()}/blog`, type: "website", siteName: "Aayush Fitness Centre" },
};

export default async function BlogIndexPage() {
  const posts = await listPublishedPosts({ take: 48 });
  return (
    <main className="mx-auto max-w-6xl px-4 py-12 md:py-16">
      <header className="mb-12 flex items-center justify-between">
        <Link href="/" className="text-xl font-extrabold tracking-tight">
          AAYUSH<span className="text-brand-orange">.</span> <span className="font-medium text-brand-grey">Fitness Centre</span>
        </Link>
        <Link href="/#join" className="btn-primary">Book a free trial</Link>
      </header>

      <p className="text-sm font-semibold uppercase tracking-[0.25em] text-brand-orange">Blog</p>
      <h1 className="mt-3 text-4xl font-extrabold tracking-tight md:text-5xl">Train smarter.</h1>
      <p className="mt-4 max-w-xl text-brand-grey">{DESCRIPTION}</p>

      {posts.length === 0 ? (
        <p className="mt-12 text-brand-grey">No posts yet — check back soon.</p>
      ) : (
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <Link key={p.id} href={`/blog/${p.slug}`} className="group overflow-hidden rounded-2xl border border-white/5 bg-brand-charcoal transition hover:border-brand-orange/40">
              {p.coverImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.coverImageUrl} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />
              ) : (
                <div className="aspect-[16/9] w-full bg-gradient-to-br from-brand-orange/20 to-transparent" />
              )}
              <div className="p-5">
                <p className="text-xs uppercase tracking-wide text-brand-orange">{p.category ?? "Article"}</p>
                <h2 className="mt-2 text-lg font-bold leading-snug group-hover:text-brand-orange">{p.title}</h2>
                {p.excerpt && <p className="mt-2 line-clamp-3 text-sm text-brand-grey">{p.excerpt}</p>}
                <p className="mt-4 text-xs text-brand-grey">
                  {formatDateIST(p.publishedAt)}
                  {p.author ? ` · ${p.author.fullName}` : ""}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}

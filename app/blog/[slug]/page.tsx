import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedPost } from "@/lib/blog";
import { formatDateIST } from "@/lib/dates";
import { markdownToPlainText, renderMarkdown } from "@/lib/markdown";
import { siteUrl } from "@/lib/site";

export const revalidate = 300;
export const dynamicParams = true;

type Props = { params: { slug: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPublishedPost(params.slug);
  if (!post) return { title: "Post not found", robots: { index: false } };
  const title = post.seoTitle ?? post.title;
  const description = post.seoDescription ?? post.excerpt ?? markdownToPlainText(post.content, 160);
  const url = `${siteUrl()}/blog/${post.slug}`;
  const images = post.coverImageUrl ? [{ url: post.coverImageUrl.startsWith("/") ? `${siteUrl()}${post.coverImageUrl}` : post.coverImageUrl }] : undefined;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title,
      description,
      url,
      siteName: "Aayush Fitness Centre",
      publishedTime: post.publishedAt?.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      authors: post.author ? [post.author.fullName] : undefined,
      tags: post.tags,
      images,
    },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images: images?.map((i) => i.url) },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const post = await getPublishedPost(params.slug);
  if (!post) notFound();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    datePublished: post.publishedAt?.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: post.author ? { "@type": "Person", name: post.author.fullName } : undefined,
    image: post.coverImageUrl ?? undefined,
    mainEntityOfPage: `${siteUrl()}/blog/${post.slug}`,
    publisher: { "@type": "Organization", name: "Aayush Fitness Centre" },
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Link href="/blog" className="text-sm text-brand-grey hover:text-brand-white">← All posts</Link>
      <p className="mt-8 text-xs font-semibold uppercase tracking-[0.25em] text-brand-orange">{post.category ?? "Article"}</p>
      <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">{post.title}</h1>
      <p className="mt-4 text-sm text-brand-grey">
        {formatDateIST(post.publishedAt)}
        {post.author ? ` · ${post.author.fullName}` : ""}
      </p>
      {post.coverImageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.coverImageUrl} alt="" className="mt-8 aspect-[16/9] w-full rounded-2xl object-cover" />
      )}
      {/* renderMarkdown escapes all input and only emits a fixed tag set with safe URLs. */}
      <article className="prose-afc mt-10" dangerouslySetInnerHTML={{ __html: renderMarkdown(post.content) }} />
      {post.tags.length > 0 && (
        <p className="mt-10 flex flex-wrap gap-2">
          {post.tags.map((t) => <span key={t} className="badge bg-white/5 text-brand-grey">#{t}</span>)}
        </p>
      )}
      <div className="mt-12 rounded-2xl border border-white/5 bg-brand-charcoal p-6">
        <p className="font-semibold">Ready to start?</p>
        <p className="mt-1 text-sm text-brand-grey">Your first session at Aayush Fitness Centre is on us.</p>
        <Link href="/#join" className="btn-primary mt-4">Book a free trial</Link>
      </div>
    </main>
  );
}

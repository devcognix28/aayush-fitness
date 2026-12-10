import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { publishedPostWhere } from "@/lib/blog";
import { siteUrl } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const now = new Date();
  const posts = await prisma.blogPost
    .findMany({ where: publishedPostWhere(), select: { slug: true, updatedAt: true }, orderBy: { publishedAt: "desc" }, take: 5000 })
    .catch(() => []);
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/blog`, lastModified: posts[0]?.updatedAt ?? now, changeFrequency: "daily", priority: 0.8 },
    ...posts.map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}

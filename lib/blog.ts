import { cache } from "react";
import { prisma } from "@/lib/prisma";

/** A post is public when PUBLISHED, not deleted and its publish time has passed. */
export const publishedPostWhere = () => ({ deletedAt: null, status: "PUBLISHED" as const, publishedAt: { lte: new Date() } });

export async function listPublishedPosts(opts: { category?: string; take?: number; skip?: number } = {}) {
  return prisma.blogPost
    .findMany({
      where: { ...publishedPostWhere(), ...(opts.category ? { category: opts.category } : {}) },
      orderBy: { publishedAt: "desc" },
      take: opts.take ?? 24,
      skip: opts.skip ?? 0,
      select: {
        id: true, title: true, slug: true, category: true, excerpt: true, coverImageUrl: true, publishedAt: true,
        author: { select: { fullName: true } },
      },
    })
    .catch(() => []);
}

/** Cached per request so generateMetadata and the page share one query. */
export const getPublishedPost = cache(async (slug: string) =>
  prisma.blogPost
    .findFirst({ where: { ...publishedPostWhere(), slug }, include: { author: { select: { fullName: true } } } })
    .catch(() => null),
);

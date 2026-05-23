import type { Metadata } from "next";
import ArticleGrid from "@/components/ArticleGrid";
import HeroSearch from "@/components/HeroSearch";
import Pagination from "@/components/Pagination";
import {
  getLatestArticles,
  paginateArticles,
  searchArticles,
} from "@/lib/articles";
import { ARTICLES_PER_PAGE, SITE_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: SITE_NAME,
  description:
    "Latest news and stories from BuzzStromeMedia across Sports, Politics, Entertainment, Science, Jobs, and more.",
};

interface HomePageProps {
  searchParams: Promise<{ q?: string; page?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const query = params.q?.trim() ?? "";
  const page = Number(params.page) || 1;

  const allArticles = query ? searchArticles(query) : getLatestArticles();
  const { items, currentPage, totalPages } = paginateArticles(
    allArticles,
    page,
    ARTICLES_PER_PAGE
  );

  const feedTitle = query
    ? `Search results for "${query}"`
    : "Latest Articles";

  return (
    <>
      <HeroSearch />
      <ArticleGrid articles={items} title={feedTitle} />
      <Pagination
        basePath="/"
        currentPage={currentPage}
        totalPages={totalPages}
        query={query ? { q: query } : undefined}
      />
    </>
  );
}

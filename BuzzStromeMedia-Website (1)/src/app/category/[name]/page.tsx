import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ArticleGrid from "@/components/ArticleGrid";
import PageBanner from "@/components/PageBanner";
import Pagination from "@/components/Pagination";
import {
  categoryToSlug,
  getPaginatedArticlesByCategory,
  slugToCategory,
} from "@/lib/articles";
import { SITE_NAME } from "@/lib/constants";

interface CategoryPageProps {
  params: Promise<{ name: string }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateStaticParams() {
  const categories = [
    "sports",
    "politics",
    "entertainment",
    "science",
    "jobs",
    "other",
  ];
  return categories.map((name) => ({ name }));
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { name } = await params;
  const category = slugToCategory(name);

  if (!category) {
    return { title: SITE_NAME };
  }

  return {
    title: category,
    description: `Browse the latest ${category} news and stories on BuzzStromeMedia.`,
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const { name } = await params;
  const { page: pageParam } = await searchParams;
  const category = slugToCategory(name);

  if (!category) {
    notFound();
  }

  const page = Number(pageParam) || 1;
  const { items, currentPage, totalPages } = getPaginatedArticlesByCategory(
    category,
    page
  );

  return (
    <>
      <PageBanner label="Category" title={category} />
      <ArticleGrid articles={items} />
      <Pagination
        basePath={`/category/${categoryToSlug(category)}`}
        currentPage={currentPage}
        totalPages={totalPages}
      />
    </>
  );
}

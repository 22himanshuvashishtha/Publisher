import articlesData from "../../data/articles.json";
import { ARTICLES_PER_PAGE, CATEGORIES, type Article, type Category } from "./constants";

const articles = articlesData as Article[];

export function getAllArticles(): Article[] {
  return [...articles].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
}

export function getArticleBySlug(slug: string): Article | undefined {
  return getAllArticles().find((article) => article.slug === slug);
}

export function getArticlesByCategory(category: Category): Article[] {
  return getAllArticles().filter((article) => article.category === category);
}

export function getLatestArticles(limit?: number): Article[] {
  const sorted = getAllArticles();
  return limit ? sorted.slice(0, limit) : sorted;
}

export function searchArticles(query: string): Article[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return getAllArticles();

  return getAllArticles().filter(
    (article) =>
      article.title.toLowerCase().includes(normalized) ||
      article.excerpt.toLowerCase().includes(normalized) ||
      article.category.toLowerCase().includes(normalized)
  );
}

export function paginateArticles<T>(items: T[], page: number, perPage: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * perPage;
  const end = start + perPage;

  return {
    items: items.slice(start, end),
    currentPage,
    totalPages,
    totalItems: items.length,
    hasNextPage: currentPage < totalPages,
    hasPrevPage: currentPage > 1,
  };
}

export function getPaginatedArticles(page: number) {
  return paginateArticles(getAllArticles(), page, ARTICLES_PER_PAGE);
}

export function getPaginatedArticlesByCategory(category: Category, page: number) {
  return paginateArticles(getArticlesByCategory(category), page, ARTICLES_PER_PAGE);
}

export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function getReadingTime(htmlContent: string): number {
  const words = htmlContent
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function getRelatedArticles(article: Article, limit = 3): Article[] {
  return getArticlesByCategory(article.category)
    .filter((item) => item.slug !== article.slug)
    .slice(0, limit);
}

export function categoryToSlug(category: Category): string {
  return category.toLowerCase();
}

export function slugToCategory(slug: string): Category | undefined {
  const normalized = slug.toLowerCase();
  return CATEGORIES.find((category) => category.toLowerCase() === normalized);
}

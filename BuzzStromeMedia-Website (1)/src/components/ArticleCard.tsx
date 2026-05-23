import Link from "next/link";
import ArticleImage from "@/components/ArticleImage";
import type { Article } from "@/lib/constants";
import { formatDate } from "@/lib/articles";
import { categoryToSlug } from "@/lib/articles";

interface ArticleCardProps {
  article: Article;
}

export default function ArticleCard({ article }: ArticleCardProps) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md">
      <Link href={`/post/${article.slug}`} className="relative block aspect-[16/10] overflow-hidden">
        <ArticleImage
          src={article.image}
          alt={article.title}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <Link
            href={`/category/${categoryToSlug(article.category)}`}
            className="rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-accent"
          >
            {article.category}
          </Link>
          <time dateTime={article.date} className="text-xs text-muted">
            {formatDate(article.date)}
          </time>
        </div>
        <Link href={`/post/${article.slug}`} className="flex flex-1 flex-col">
          <h2 className="mb-2 text-lg font-bold leading-snug text-foreground transition-colors group-hover:text-accent">
            {article.title}
          </h2>
          <p className="line-clamp-3 text-sm leading-relaxed text-muted">
            {article.excerpt}
          </p>
        </Link>
      </div>
    </article>
  );
}

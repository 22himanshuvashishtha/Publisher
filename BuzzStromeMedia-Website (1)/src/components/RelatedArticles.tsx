import ArticleCard from "@/components/ArticleCard";
import type { Article } from "@/lib/constants";

interface RelatedArticlesProps {
  articles: Article[];
  category: string;
}

export default function RelatedArticles({ articles, category }: RelatedArticlesProps) {
  if (articles.length === 0) return null;

  return (
    <section className="mt-16 border-t border-border pt-12">
      <h2 className="mb-6 text-2xl font-bold tracking-tight text-foreground">
        More in {category}
      </h2>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => (
          <ArticleCard key={article.slug} article={article} />
        ))}
      </div>
    </section>
  );
}

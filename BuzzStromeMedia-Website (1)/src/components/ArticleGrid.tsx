import ArticleCard from "@/components/ArticleCard";
import NativeAdCard from "@/components/NativeAdCard";
import { injectNativeAds } from "@/lib/ad-injection";
import type { Article } from "@/lib/constants";

interface ArticleGridProps {
  articles: Article[];
  title?: string;
}

export default function ArticleGrid({ articles, title }: ArticleGridProps) {
  const gridItems = injectNativeAds(articles);

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {title && (
        <h2 className="mb-8 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h2>
      )}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {gridItems.map((item) =>
          item.type === "article" ? (
            <ArticleCard key={item.key} article={item.article} />
          ) : (
            <NativeAdCard key={item.key} />
          )
        )}
      </div>
      {articles.length === 0 && (
        <p className="py-12 text-center text-muted">No articles found.</p>
      )}
    </section>
  );
}

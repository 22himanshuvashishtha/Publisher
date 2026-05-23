import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ArticleImage from "@/components/ArticleImage";
import RelatedArticles from "@/components/RelatedArticles";
import {
  categoryToSlug,
  formatDate,
  getAllArticles,
  getArticleBySlug,
  getReadingTime,
  getRelatedArticles,
} from "@/lib/articles";
import { SITE_NAME } from "@/lib/constants";

interface PostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getAllArticles().map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: PostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticleBySlug(slug);

  if (!article) {
    return { title: SITE_NAME };
  }

  return {
    title: article.title,
    description: article.excerpt,
    openGraph: {
      title: article.title,
      description: article.excerpt,
      images: [{ url: article.image }],
    },
  };
}

export default async function PostPage({ params }: PostPageProps) {
  const { slug } = await params;
  const article = getArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  const readingTime = getReadingTime(article.content);
  const relatedArticles = getRelatedArticles(article, 3);

  return (
    <article className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="mx-auto mb-10 max-w-3xl text-center">
        <Link
          href={`/category/${categoryToSlug(article.category)}`}
          className="inline-block rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-accent"
        >
          {article.category}
        </Link>
        <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem] lg:leading-[1.15]">
          {article.title}
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted">
          {article.excerpt}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm text-muted">
          <span>By BuzzStromeMedia Editorial</span>
          <span aria-hidden>·</span>
          <time dateTime={article.date}>{formatDate(article.date)}</time>
          <span aria-hidden>·</span>
          <span>{readingTime} min read</span>
        </div>
      </header>

      <div className="relative mx-auto mb-12 aspect-[16/9] max-w-4xl overflow-hidden rounded-2xl shadow-md">
        <ArticleImage
          src={article.image}
          alt={article.title}
          priority
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>

      <div className="mx-auto max-w-2xl">
        <div
          className="prose-content"
          dangerouslySetInnerHTML={{ __html: article.content }}
        />
      </div>

      <div className="mx-auto max-w-2xl">
        <RelatedArticles articles={relatedArticles} category={article.category} />
      </div>
    </article>
  );
}

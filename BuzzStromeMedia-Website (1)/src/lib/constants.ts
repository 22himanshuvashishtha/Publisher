export const CATEGORIES = [
  "Sports",
  "Politics",
  "Entertainment",
  "Science",
  "Jobs",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface Article {
  slug: string;
  title: string;
  category: Category;
  date: string;
  excerpt: string;
  image: string;
  content: string;
}

export const SITE_NAME = "BuzzStromeMedia";
export const ARTICLES_PER_PAGE = 12;
export const AD_INTERVAL = 4;

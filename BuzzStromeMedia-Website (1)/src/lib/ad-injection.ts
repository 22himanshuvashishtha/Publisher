import { AD_INTERVAL } from "@/lib/constants";
import type { Article } from "@/lib/constants";

export type GridItem =
  | { type: "article"; article: Article; key: string }
  | { type: "ad"; key: string };

export function injectNativeAds(articles: Article[]): GridItem[] {
  const items: GridItem[] = [];
  let adCount = 0;

  articles.forEach((article, index) => {
    items.push({
      type: "article",
      article,
      key: article.slug,
    });

    if ((index + 1) % AD_INTERVAL === 0) {
      adCount += 1;
      items.push({
        type: "ad",
        key: `native-ad-${adCount}-${index}`,
      });
    }
  });

  return items;
}

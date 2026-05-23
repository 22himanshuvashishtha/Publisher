import Link from "next/link";
import { CATEGORIES } from "@/lib/constants";
import { categoryToSlug } from "@/lib/articles";

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="shrink-0 text-xl font-bold tracking-tight text-foreground transition-colors hover:text-accent"
        >
          BuzzStromeMedia
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {CATEGORIES.map((category) => (
            <Link
              key={category}
              href={`/category/${categoryToSlug(category)}`}
              className="rounded-md px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-neutral-100 hover:text-foreground"
            >
              {category}
            </Link>
          ))}
        </nav>
        <details className="relative md:hidden">
          <summary className="cursor-pointer list-none rounded-md border border-border px-3 py-2 text-sm font-medium">
            Menu
          </summary>
          <div className="absolute right-0 mt-2 w-48 rounded-lg border border-border bg-card p-2 shadow-lg">
            {CATEGORIES.map((category) => (
              <Link
                key={category}
                href={`/category/${categoryToSlug(category)}`}
                className="block rounded-md px-3 py-2 text-sm text-muted hover:bg-neutral-100 hover:text-foreground"
              >
                {category}
              </Link>
            ))}
          </div>
        </details>
      </div>
    </header>
  );
}

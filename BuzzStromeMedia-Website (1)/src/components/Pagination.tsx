import Link from "next/link";

interface PaginationProps {
  basePath: string;
  currentPage: number;
  totalPages: number;
  query?: Record<string, string>;
}

function buildHref(
  basePath: string,
  page: number,
  query?: Record<string, string>
): string {
  const params = new URLSearchParams(query);
  if (page > 1) {
    params.set("page", String(page));
  } else {
    params.delete("page");
  }
  const queryString = params.toString();
  return queryString ? `${basePath}?${queryString}` : basePath;
}

export default function Pagination({
  basePath,
  currentPage,
  totalPages,
  query,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav
      aria-label="Pagination"
      className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 pb-12 sm:px-6 lg:px-8"
    >
      <Link
        href={buildHref(basePath, currentPage - 1, query)}
        aria-disabled={currentPage <= 1}
        className={`rounded-md border border-border px-4 py-2 text-sm font-medium transition-colors ${
          currentPage <= 1
            ? "pointer-events-none opacity-40"
            : "hover:bg-neutral-100"
        }`}
      >
        Previous
      </Link>
      <div className="flex items-center gap-1">
        {pages.map((page) => (
          <Link
            key={page}
            href={buildHref(basePath, page, query)}
            aria-current={page === currentPage ? "page" : undefined}
            className={`min-w-10 rounded-md px-3 py-2 text-center text-sm font-medium transition-colors ${
              page === currentPage
                ? "bg-accent text-white"
                : "border border-border hover:bg-neutral-100"
            }`}
          >
            {page}
          </Link>
        ))}
      </div>
      <Link
        href={buildHref(basePath, currentPage + 1, query)}
        aria-disabled={currentPage >= totalPages}
        className={`rounded-md border border-border px-4 py-2 text-sm font-medium transition-colors ${
          currentPage >= totalPages
            ? "pointer-events-none opacity-40"
            : "hover:bg-neutral-100"
        }`}
      >
        Next
      </Link>
    </nav>
  );
}

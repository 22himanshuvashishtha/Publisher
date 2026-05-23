export default function NativeAdCard() {
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-dashed border-amber-300 bg-amber-50/50 shadow-sm">
      <div className="relative flex aspect-[16/10] items-center justify-center bg-gradient-to-br from-amber-100 to-orange-100">
        <div className="px-4 text-center">
          <p className="text-sm font-medium text-amber-800">Native Ad Placement</p>
          <p className="mt-1 text-xs text-amber-700/80">Ad script loads here</p>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-amber-200 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-amber-900">
            Sponsored
          </span>
          <span className="text-xs text-muted">Advertisement</span>
        </div>
        <h2 className="mb-2 text-lg font-bold leading-snug text-foreground">
          Discover Top Stories Recommended For You
        </h2>
        <p className="text-sm leading-relaxed text-muted">
          Sponsored content tailored to your interests. Replace this placeholder with your native ad script.
        </p>
        <div
          id="native-ad-slot"
          className="mt-4 hidden min-h-[1px]"
          data-ad-slot="native-feed"
          suppressHydrationWarning
        />
      </div>
    </article>
  );
}

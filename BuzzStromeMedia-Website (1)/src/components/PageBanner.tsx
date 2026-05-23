import Image from "next/image";

interface PageBannerProps {
  label: string;
  title: string;
}

export default function PageBanner({ label, title }: PageBannerProps) {
  return (
    <section className="relative overflow-hidden border-b border-border px-4 py-14 sm:px-6 lg:px-8">
      <Image
        src="/images/hero-background.png"
        alt=""
        fill
        className="object-cover object-center"
        sizes="100vw"
        aria-hidden
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-r from-indigo-950/85 via-violet-950/75 to-purple-900/65"
      />
      <div className="relative mx-auto max-w-7xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-purple-200">
          {label}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {title}
        </h1>
      </div>
    </section>
  );
}

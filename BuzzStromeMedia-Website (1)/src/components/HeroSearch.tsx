"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

export default function HeroSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/");
    }
  }

  return (
    <section className="relative overflow-hidden px-4 py-24 sm:px-6 sm:py-28 lg:px-8 lg:py-32">
      <Image
        src="/images/hero-background.png"
        alt=""
        fill
        priority
        className="object-cover object-center"
        sizes="100vw"
        aria-hidden
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-br from-indigo-950/75 via-violet-950/60 to-purple-900/50"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_80%,rgba(255,255,255,0.08),transparent_45%)]"
      />
      <div className="relative mx-auto max-w-4xl text-center">
        <h1 className="text-4xl font-bold tracking-tight text-white drop-shadow-sm sm:text-5xl lg:text-6xl">
          Your Daily Source for News That Matters
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-purple-100/90">
          Stay informed with the latest stories across Sports, Politics,
          Entertainment, Science, Jobs, and more.
        </p>
        <form
          onSubmit={handleSubmit}
          className="mx-auto mt-10 flex max-w-2xl flex-col gap-3 sm:flex-row"
        >
          <label htmlFor="hero-search" className="sr-only">
            Search articles
          </label>
          <input
            id="hero-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search news, topics, categories..."
            className="flex-1 rounded-xl border-0 bg-white/95 px-5 py-4 text-base text-foreground shadow-lg backdrop-blur outline-none ring-2 ring-transparent focus:bg-white focus:ring-white/50"
          />
          <button
            type="submit"
            className="rounded-xl bg-white px-8 py-4 text-base font-semibold text-accent transition-colors hover:bg-purple-50"
          >
            Search
          </button>
        </form>
      </div>
    </section>
  );
}

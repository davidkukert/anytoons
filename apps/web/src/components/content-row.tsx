"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { TitleSummaryDTO } from "@anytoons/shared";
import { TitleCard } from "./title-card";

interface ContentRowProps {
  title: string;
  subtitle?: string;
  accent?: "orange" | "cyan" | "amber";
  seeAllHref?: string;
  items: TitleSummaryDTO[];
}

export function ContentRow({
  title,
  subtitle,
  accent = "orange",
  seeAllHref,
  items,
}: ContentRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (items.length === 0) return null;

  const scroll = (direction: "left" | "right") => {
    const el = scrollerRef.current;
    if (!el) return;
    const amount = el.clientWidth * 0.8;
    el.scrollBy({
      left: direction === "left" ? -amount : amount,
      behavior: "smooth",
    });
  };

  const accentBar =
    accent === "cyan"
      ? "bg-cyan-400"
      : accent === "amber"
      ? "bg-amber-400"
      : "bg-orange-500";

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className={`mt-1 h-7 w-1.5 rounded-full ${accentBar}`} />
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-zinc-400 sm:text-sm">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {seeAllHref && (
            <Link
              href={seeAllHref}
              className="mr-2 text-xs font-semibold text-orange-400 transition hover:text-orange-300 sm:text-sm"
            >
              Ver todos →
            </Link>
          )}
          <button
            type="button"
            onClick={() => scroll("left")}
            className="hidden h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-200 transition hover:bg-white/15 sm:flex"
            aria-label="Rolar para esquerda"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll("right")}
            className="hidden h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-200 transition hover:bg-white/15 sm:flex"
            aria-label="Rolar para direita"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="no-scrollbar flex gap-4 overflow-x-auto pb-2"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className="w-[165px] shrink-0 sm:w-[195px] md:w-[210px]"
          >
            <TitleCard title={item} />
          </div>
        ))}
      </div>
    </section>
  );
}

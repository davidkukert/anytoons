import Link from "next/link";
import { Flame } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-white/10 bg-[#07070a]">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-6 px-4 py-10 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-orange-500 to-cyan-400">
            <Flame className="h-4 w-4 fill-white text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">ANYTOONS</p>
            <p className="text-xs text-zinc-500">
              Streaming dedicado a Animes &amp; Donghuas em HLS/MP4.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-zinc-400">
          <Link href="/catalog?type=ANIME" className="hover:text-white">
            Animes
          </Link>
          <Link href="/catalog?type=DONGHUA" className="hover:text-white">
            Donghuas
          </Link>
          <Link href="/schedule" className="hover:text-white">
            Calendário
          </Link>
          <Link href="/my-list" className="hover:text-white">
            Minha Lista
          </Link>
          <Link href="/profiles" className="hover:text-white">
            Perfis
          </Link>
          <Link href="/admin" className="hover:text-orange-400">
            Admin
          </Link>
        </div>

        <p className="text-xs text-zinc-600">
          Bun • ElysiaJS • Drizzle ORM • PostgreSQL 19 • Next.js
        </p>
      </div>
    </footer>
  );
}

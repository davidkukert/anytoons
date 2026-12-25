import Link from "next/link";
import { Play, Star } from "lucide-react";
import { MEDIA_TYPE_LABELS, type TitleSummaryDTO } from "@anytoons/shared";

interface TitleCardProps {
  title: TitleSummaryDTO;
}

export function TitleCard({ title }: TitleCardProps) {
  const isDonghua = title.type === "DONGHUA";

  return (
    <Link
      href={`/title/${title.slug}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/5 bg-[#12121a] transition-all duration-300 hover:-translate-y-1 hover:border-white/20 hover:shadow-2xl hover:shadow-black/60"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-zinc-900">
        <img
          src={title.posterUrl}
          alt={title.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090d] via-transparent to-black/40 opacity-90" />

        {/* Type badge */}
        <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
          <span
            className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow ${
              isDonghua
                ? "bg-cyan-500/90 text-slate-950"
                : "bg-orange-500/90 text-white"
            }`}
          >
            {MEDIA_TYPE_LABELS[title.type]}
          </span>
        </div>

        {/* Rating badge */}
        {title.averageRating > 0 && (
          <div className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-md bg-black/70 px-2 py-0.5 text-xs font-bold text-amber-400 backdrop-blur-md">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {title.averageRating.toFixed(1)}
          </div>
        )}

        {/* Hover play overlay */}
        <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-500 text-white shadow-xl shadow-orange-500/40 transition-transform duration-300 group-hover:scale-110">
            <Play className="ml-0.5 h-5 w-5 fill-white" />
          </div>
        </div>

        {/* Bottom metadata inside poster */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-medium text-zinc-300">
          <span>{title.releaseYear}</span>
          {title.episodesCount !== undefined && title.episodesCount > 0 && (
            <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
              {title.episodesCount} ep{title.episodesCount > 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="line-clamp-1 text-sm font-bold text-white transition-colors group-hover:text-orange-400">
          {title.title}
        </h3>
        <p className="line-clamp-1 text-xs text-zinc-400">
          {title.genres.slice(0, 2).map((g) => g.name).join(" • ") ||
            title.studio ||
            title.country}
        </p>
      </div>
    </Link>
  );
}

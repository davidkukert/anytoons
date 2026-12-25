import type { AniListSearchResultDTO, MediaType, TitleStatus } from "@anytoons/shared";

const ANILIST_ENDPOINT = "https://graphql.anilist.co";

const ANILIST_GENRE_PT_MAP: Record<string, { slug: string; name: string }> = {
  Action: { slug: "acao", name: "Ação" },
  Adventure: { slug: "aventura", name: "Aventura" },
  Fantasy: { slug: "fantasia", name: "Fantasia" },
  "Sci-Fi": { slug: "ficcao-cientifica", name: "Ficção Científica" },
  Mystery: { slug: "misterio", name: "Mistério" },
  Drama: { slug: "drama", name: "Drama" },
  Supernatural: { slug: "sobrenatural", name: "Sobrenatural" },
  "Martial Arts": { slug: "artes-marciais", name: "Artes Marciais" },
  Comedy: { slug: "comedia", name: "Comédia" },
  Romance: { slug: "romance", name: "Romance" },
  Thriller: { slug: "suspense", name: "Suspense" },
  Horror: { slug: "terror", name: "Terror" },
  Mecha: { slug: "mecha", name: "Mecha" },
  Sports: { slug: "esportes", name: "Esportes" },
  "Slice of Life": { slug: "slice-of-life", name: "Slice of Life" },
  Psychological: { slug: "psicologico", name: "Psicológico" },
  Music: { slug: "musica", name: "Música" },
};

export function mapAniListGenre(englishGenre: string): { slug: string; name: string } {
  const mapped = ANILIST_GENRE_PT_MAP[englishGenre];
  if (mapped) return mapped;
  const slug = englishGenre
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return { slug: slug || "outros", name: englishGenre };
}

function stripHtml(html: string | null | undefined): string {
  if (!html) return "Sinopse importada via AniList.";
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function mapAniListStatus(status: string | null | undefined): TitleStatus {
  switch (status) {
    case "FINISHED":
      return "COMPLETED";
    case "NOT_YET_RELEASED":
      return "UPCOMING";
    case "HIATUS":
      return "HIATUS";
    case "RELEASING":
    default:
      return "ONGOING";
  }
}

interface AniListMediaNode {
  id: number;
  title: {
    romaji: string | null;
    english: string | null;
    native: string | null;
  };
  countryOfOrigin: string | null;
  status: string | null;
  description: string | null;
  coverImage: {
    extraLarge: string | null;
    large: string | null;
  } | null;
  bannerImage: string | null;
  trailer: {
    id: string;
    site: string;
  } | null;
  seasonYear: number | null;
  startDate: { year: number | null } | null;
  averageScore: number | null;
  genres: string[] | null;
  episodes: number | null;
  studios: {
    nodes: { name: string }[];
  } | null;
}

function normalizeNode(
  node: AniListMediaNode,
  importedMap: Map<number, string>
): AniListSearchResultDTO {
  const country = node.countryOfOrigin || "JP";
  const type: MediaType = country === "CN" ? "DONGHUA" : "ANIME";
  const posterUrl =
    node.coverImage?.extraLarge ||
    node.coverImage?.large ||
    "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80";
  const bannerUrl = node.bannerImage || posterUrl;
  const trailerUrl =
    node.trailer?.site === "youtube"
      ? `https://www.youtube.com/watch?v=${node.trailer.id}`
      : null;

  const existingTitleId = importedMap.get(node.id) ?? null;

  return {
    anilistId: node.id,
    title: node.title.english || node.title.romaji || node.title.native || `AniList #${node.id}`,
    originalTitle: node.title.native || node.title.romaji || null,
    type,
    status: mapAniListStatus(node.status),
    synopsis: stripHtml(node.description),
    posterUrl,
    bannerUrl,
    trailerUrl,
    releaseYear: node.seasonYear || node.startDate?.year || new Date().getFullYear(),
    studio: node.studios?.nodes?.[0]?.name ?? null,
    country,
    averageScore: node.averageScore ? Number((node.averageScore / 20).toFixed(2)) : null,
    genres: node.genres ?? [],
    episodesCount: node.episodes ?? null,
    alreadyImported: Boolean(existingTitleId),
    existingTitleId,
  };
}

const SEARCH_QUERY = `
query ($search: String, $country: CountryCode, $page: Int, $perPage: Int) {
  Page(page: $page, perPage: $perPage) {
    media(
      type: ANIME
      search: $search
      countryOfOrigin: $country
      sort: [POPULARITY_DESC, SCORE_DESC]
      isAdult: false
    ) {
      id
      title { romaji english native }
      countryOfOrigin
      status
      description(asHtml: false)
      coverImage { extraLarge large }
      bannerImage
      trailer { id site }
      seasonYear
      startDate { year }
      averageScore
      genres
      episodes
      studios(isMain: true) {
        nodes { name }
      }
    }
  }
}
`;

const BY_ID_QUERY = `
query ($id: Int!) {
  Media(id: $id, type: ANIME) {
    id
    title { romaji english native }
    countryOfOrigin
    status
    description(asHtml: false)
    coverImage { extraLarge large }
    bannerImage
    trailer { id site }
    seasonYear
    startDate { year }
    averageScore
    genres
    episodes
    studios(isMain: true) {
      nodes { name }
    }
  }
}
`;

export async function searchAniListMedia(params: {
  query?: string;
  type?: "ANIME" | "DONGHUA" | "";
  page?: number;
  importedMap: Map<number, string>;
}): Promise<AniListSearchResultDTO[]> {
  const variables: Record<string, unknown> = {
    page: Math.max(1, params.page ?? 1),
    perPage: 16,
  };
  if (params.query?.trim()) {
    variables.search = params.query.trim();
  }
  if (params.type === "DONGHUA") {
    variables.country = "CN";
  } else if (params.type === "ANIME") {
    variables.country = "JP";
  }

  const res = await fetch(ANILIST_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ query: SEARCH_QUERY, variables }),
  });

  if (!res.ok) {
    throw new Error(`AniList API respondeu com status ${res.status}`);
  }

  const payload = (await res.json()) as {
    data?: { Page?: { media?: AniListMediaNode[] } };
    errors?: { message: string }[];
  };

  if (payload.errors?.length) {
    throw new Error(payload.errors[0].message);
  }

  const nodes = payload.data?.Page?.media ?? [];
  return nodes.map((node) => normalizeNode(node, params.importedMap));
}

export async function fetchAniListMediaById(
  anilistId: number,
  importedMap: Map<number, string>
): Promise<AniListSearchResultDTO | null> {
  const res = await fetch(ANILIST_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      query: BY_ID_QUERY,
      variables: { id: anilistId },
    }),
  });

  if (!res.ok) {
    throw new Error(`AniList API respondeu com status ${res.status}`);
  }

  const payload = (await res.json()) as {
    data?: { Media?: AniListMediaNode | null };
    errors?: { message: string }[];
  };

  if (payload.errors?.length) {
    throw new Error(payload.errors[0].message);
  }

  const node = payload.data?.Media;
  if (!node) return null;
  return normalizeNode(node, importedMap);
}

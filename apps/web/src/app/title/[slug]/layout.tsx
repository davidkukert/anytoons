import type { Metadata } from "next";

const apiUrl =
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:4000";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  try {
    const res = await fetch(`${apiUrl}/api/catalog/titles/${slug}`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) {
      return { title: "Título não encontrado" };
    }
    const title = (await res.json()) as {
      title: string;
      type: "ANIME" | "DONGHUA";
      synopsis: string;
      bannerUrl: string;
      posterUrl: string;
      releaseYear: number;
    };

    const kind = title.type === "DONGHUA" ? "Donghua" : "Anime";
    const description = title.synopsis.slice(0, 160);

    return {
      title: `${title.title} (${title.releaseYear}) — ${kind}`,
      description,
      openGraph: {
        title: `${title.title} | Anytoons`,
        description,
        type: "video.tv_show",
        images: [
          {
            url: title.bannerUrl || title.posterUrl,
            alt: title.title,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: `${title.title} | Anytoons`,
        description,
        images: [title.bannerUrl || title.posterUrl],
      },
    };
  } catch {
    return { title: "Assistir no Anytoons" };
  }
}

export default function TitleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

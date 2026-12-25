import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/providers/app-provider";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";

const siteUrl = process.env.NEXT_PUBLIC_WEB_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Anytoons — Streaming de Animes e Donghuas",
    template: "%s | Anytoons",
  },
  description:
    "Assista aos melhores Animes e Donghuas em HLS adaptativo, com legendas WebVTT e ASS, Watch Party em tempo real, múltiplos perfis e calendário simulcast.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Anytoons",
    title: "Anytoons — Streaming de Animes e Donghuas",
    description:
      "Plataforma de streaming focada em Animes e Donghuas com player HLS/MP4, legendas ASS/VTT e Watch Party.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Anytoons — Streaming de Animes e Donghuas",
    description:
      "Assista aos melhores Animes e Donghuas com player HLS, Watch Party e calendário semanal.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className="dark">
      <body className="min-h-screen bg-[#09090d] text-zinc-100 antialiased">
        <AppProvider>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
        </AppProvider>
      </body>
    </html>
  );
}

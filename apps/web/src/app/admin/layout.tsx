"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  Cpu,
  DownloadCloud,
  Film,
  LayoutDashboard,
  ShieldAlert,
} from "lucide-react";
import { useApp } from "@/providers/app-provider";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isAuthLoading } = useApp();

  if (isAuthLoading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-16 text-center text-zinc-400">
        Verificando permissões...
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <ShieldAlert className="mx-auto mb-4 h-12 w-12 text-rose-400" />
        <h1 className="text-2xl font-black text-white">Acesso Restrito</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Esta área é exclusiva para administradores. Entre com a conta{" "}
          <code className="text-orange-300">admin@anytoons.dev</code> (senha:{" "}
          <code className="text-orange-300">admin123456</code>).
        </p>
        <Link
          href="/auth/login"
          className="mt-6 inline-block rounded-full bg-orange-500 px-6 py-2.5 text-sm font-bold text-white"
        >
          Fazer login como Admin
        </Link>
      </div>
    );
  }

  const links = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/admin/titles", label: "Animes & Donghuas", icon: Film, exact: false },
    { href: "/admin/import", label: "Importar AniList", icon: DownloadCloud, exact: false },
    { href: "/admin/schedule", label: "Calendário", icon: CalendarDays, exact: false },
    { href: "/admin/jobs", label: "Fila FFmpeg / HLS", icon: Cpu, exact: false },
  ];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <span className="rounded-full bg-orange-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-300">
            Admin Studio
          </span>
          <h1 className="mt-1 text-2xl font-black text-white sm:text-3xl">
            Gerenciamento Anytoons
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {links.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
                  active
                    ? "bg-orange-500 text-white"
                    : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>

      {children}
    </div>
  );
}

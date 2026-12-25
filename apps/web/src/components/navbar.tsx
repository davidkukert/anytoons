"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bookmark,
  ChevronDown,
  Flame,
  LogOut,
  Menu,
  Search,
  Shield,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/providers/app-provider";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, activeProfile, profiles, selectProfile, signOut } = useApp();
  const [searchQuery, setSearchQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/catalog?q=${encodeURIComponent(q)}` : "/catalog");
    setMenuOpen(false);
  };

  const navLinks = [
    { href: "/", label: "Início" },
    { href: "/catalog?type=ANIME", label: "Animes" },
    { href: "/catalog?type=DONGHUA", label: "Donghuas" },
    { href: "/catalog", label: "Catálogo" },
    { href: "/my-list", label: "Minha Lista" },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#09090d]/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex items-center gap-8">
          <Link href="/" className="group flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 via-amber-500 to-cyan-400 shadow-lg shadow-orange-500/20 transition-transform group-hover:scale-105">
              <Flame className="h-5 w-5 fill-white text-white" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-lg font-black tracking-tight text-white">
                ANY<span className="text-orange-400">TOONS</span>
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
                Anime &amp; Donghua
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navLinks.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href.split("?")[0]) &&
                    !item.href.includes("?");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-white/10 text-white"
                      : "text-zinc-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {user?.role === "admin" && (
              <Link
                href="/admin"
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  pathname.startsWith("/admin")
                    ? "bg-orange-500/20 text-orange-300"
                    : "text-orange-400 hover:bg-orange-500/10"
                }`}
              >
                <Shield className="h-4 w-4" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        {/* Search + Account */}
        <div className="flex items-center gap-3">
          <form onSubmit={handleSearch} className="relative hidden sm:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar anime ou donghua..."
              className="w-48 rounded-full border border-white/10 bg-white/5 py-1.5 pl-9 pr-4 text-sm text-white placeholder-zinc-400 outline-none transition-all focus:w-64 focus:border-orange-500/60 focus:bg-white/10 lg:w-64 lg:focus:w-72"
            />
          </form>

          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-2.5 text-sm text-zinc-200 transition hover:border-white/25 hover:bg-white/10"
              >
                <img
                  src={
                    activeProfile?.avatarUrl ||
                    "https://api.dicebear.com/9.x/adventurer/svg?seed=Anytoons"
                  }
                  alt={activeProfile?.name || user.name}
                  className="h-7 w-7 rounded-full object-cover"
                />
                <span className="hidden max-w-[100px] truncate font-medium sm:inline">
                  {activeProfile?.name || user.name}
                </span>
                <ChevronDown className="h-4 w-4 text-zinc-400" />
              </button>

              {profileMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setProfileMenuOpen(false)}
                  />
                  <div className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-white/10 bg-[#14141e] p-2 shadow-2xl">
                    <div className="border-b border-white/10 px-3 py-2">
                      <p className="truncate text-xs font-semibold text-white">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-zinc-400">{user.email}</p>
                    </div>

                    {profiles.length > 0 && (
                      <div className="border-b border-white/10 py-1.5">
                        <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                          Trocar perfil
                        </p>
                        {profiles.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              selectProfile(p.id);
                              setProfileMenuOpen(false);
                              router.refresh();
                            }}
                            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-sm transition ${
                              activeProfile?.id === p.id
                                ? "bg-orange-500/15 font-semibold text-orange-300"
                                : "text-zinc-300 hover:bg-white/5"
                            }`}
                          >
                            <img
                              src={p.avatarUrl}
                              alt={p.name}
                              className="h-6 w-6 rounded-full"
                            />
                            <span className="flex-1 truncate">{p.name}</span>
                            {p.isKids && (
                              <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300">
                                KIDS
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="py-1">
                      <Link
                        href="/profiles"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-300 hover:bg-white/5 hover:text-white"
                      >
                        <Users className="h-4 w-4 text-zinc-400" />
                        Gerenciar Perfis
                      </Link>
                      <Link
                        href="/my-list"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-300 hover:bg-white/5 hover:text-white"
                      >
                        <Bookmark className="h-4 w-4 text-zinc-400" />
                        Minha Lista &amp; Histórico
                      </Link>
                      {user.role === "admin" && (
                        <Link
                          href="/admin"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-orange-300 hover:bg-orange-500/10"
                        >
                          <Shield className="h-4 w-4" />
                          Painel Admin
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          setProfileMenuOpen(false);
                          await signOut();
                          router.push("/");
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-rose-400 hover:bg-rose-500/10"
                      >
                        <LogOut className="h-4 w-4" />
                        Sair
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/auth/login"
                className="rounded-full px-3.5 py-1.5 text-sm font-medium text-zinc-200 transition hover:bg-white/10"
              >
                Entrar
              </Link>
              <Link
                href="/auth/register"
                className="flex items-center gap-1.5 rounded-full bg-orange-500 px-4 py-1.5 text-sm font-semibold text-white shadow-lg shadow-orange-500/25 transition hover:bg-orange-400"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Criar conta
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded-lg p-2 text-zinc-300 hover:bg-white/10 md:hidden"
            aria-label="Abrir menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="border-t border-white/10 bg-[#0d0d14] px-4 py-4 md:hidden">
          <form onSubmit={handleSearch} className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar anime ou donghua..."
              className="w-full rounded-xl border border-white/10 bg-white/5 py-2 pl-9 pr-4 text-sm text-white placeholder-zinc-400 outline-none focus:border-orange-500"
            />
          </form>
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-200 hover:bg-white/5"
              >
                {item.label}
              </Link>
            ))}
            {user?.role === "admin" && (
              <Link
                href="/admin"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-orange-400 hover:bg-orange-500/10"
              >
                <Shield className="h-4 w-4" />
                Painel Admin
              </Link>
            )}
            {!user && (
              <Link
                href="/auth/login"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-zinc-200 hover:bg-white/5"
              >
                <User className="h-4 w-4" />
                Entrar
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

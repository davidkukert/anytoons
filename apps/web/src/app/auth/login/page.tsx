"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flame, Loader2, Lock, Mail } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useApp } from "@/providers/app-provider";

export default function LoginPage() {
  const router = useRouter();
  const { refreshSession } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authClient.signIn.email({
        email: email.trim(),
        password,
      });
      if (res.error) {
        setError(res.error.message || "Email ou senha inválidos.");
        return;
      }
      await refreshSession();
      router.push("/profiles");
    } catch {
      setError("Não foi possível conectar ao servidor de autenticação.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-3xl border border-white/10 bg-[#12121a] p-8 shadow-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-cyan-400 shadow-lg shadow-orange-500/25">
            <Flame className="h-6 w-6 fill-white text-white" />
          </div>
          <h1 className="text-2xl font-black text-white">Entrar no Anytoons</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Continue sua maratona de Animes e Donghuas.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full rounded-xl border border-white/10 bg-[#09090d] py-2.5 pl-10 pr-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Senha
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/10 bg-[#09090d] py-2.5 pl-10 pr-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-orange-500"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/25 transition hover:bg-orange-400 disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Entrar
          </button>
        </form>

        {/* Demo credentials helper */}
        <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-xs text-zinc-400">
          <p className="font-bold text-zinc-200">Contas de teste (seed):</p>
          <p className="mt-1">
            Usuário:{" "}
            <code className="text-orange-300">demo@anytoons.dev</code> /{" "}
            <code className="text-orange-300">demo123456</code>
          </p>
          <p className="mt-0.5">
            Admin:{" "}
            <code className="text-cyan-300">admin@anytoons.dev</code> /{" "}
            <code className="text-cyan-300">admin123456</code>
          </p>
        </div>

        <p className="mt-6 text-center text-sm text-zinc-400">
          Não tem conta?{" "}
          <Link
            href="/auth/register"
            className="font-semibold text-orange-400 hover:underline"
          >
            Criar conta grátis
          </Link>
        </p>
      </div>
    </div>
  );
}

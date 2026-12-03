"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured) {
      setError(
        "As variáveis NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY não estão configuradas no .env.local."
      );
      return;
    }

    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setError(
        signInError.message === "Invalid login credentials"
          ? "E-mail ou senha incorretos. Verifique e tente novamente."
          : signInError.message
      );
    }

    setLoading(false);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF6F0] px-4 py-12">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A5B75] transition hover:text-[#1A2E4C]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para a loja
        </Link>

        <div className="rounded-3xl border border-[#E8DFD1] bg-[#FFFDF9] p-7 shadow-sm sm:p-9">
          <div className="mb-7 flex flex-col items-center text-center">
            <div className="mb-3.5 h-16 w-16 overflow-hidden rounded-full ring-1 ring-[#C59B5F]/50 shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo.jpg"
                alt="Delícias da Carla Confeitaria"
                className="h-full w-full object-cover"
              />
            </div>
            <h1 className="font-serif text-3xl font-semibold text-[#1A2E4C]">
              Painel Administrativo
            </h1>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#946F38]">
              Delícias da Carla Confeitaria
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]"
              >
                E-mail
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9B753D]" />
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="carla@deliciasdacarla.com"
                  className="w-full rounded-xl border border-[#E8DFD1] bg-white py-3 pl-10 pr-4 text-sm text-[#1A2E4C] outline-none transition focus:border-[#C59B5F] focus:ring-2 focus:ring-[#C59B5F]/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]"
              >
                Senha
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9B753D]" />
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#E8DFD1] bg-white py-3 pl-10 pr-4 text-sm text-[#1A2E4C] outline-none transition focus:border-[#C59B5F] focus:ring-2 focus:ring-[#C59B5F]/20"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1A2E4C] px-6 py-3.5 text-sm font-semibold text-[#FAF6F0] shadow-sm transition hover:bg-[#13223A] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#C59B5F]" />
                  Entrando...
                </>
              ) : (
                "Entrar no painel"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

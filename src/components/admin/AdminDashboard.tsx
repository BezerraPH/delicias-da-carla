"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import {
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  LogOut,
  MessageSquareText,
  ShoppingBag,
  UtensilsCrossed,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { SalesTab } from "@/components/admin/SalesTab";
import { CatalogTab } from "@/components/admin/CatalogTab";
import { SettingsTab } from "@/components/admin/SettingsTab";
import { ShowcaseTab } from "@/components/admin/ShowcaseTab";

type AdminTabId = "vendas" | "cardapio" | "vitrine" | "configuracoes";

const TABS: {
  id: AdminTabId;
  label: string;
  icon: typeof ShoppingBag;
}[] = [
  { id: "vendas", label: "Vendas e Movimentação", icon: ShoppingBag },
  { id: "cardapio", label: "Gerenciar Cardápio", icon: UtensilsCrossed },
  { id: "vitrine", label: "Fotos e Depoimentos", icon: ImageIcon },
  {
    id: "configuracoes",
    label: "Mensagem Padrão e WhatsApp",
    icon: MessageSquareText,
  },
];

export function AdminDashboard() {
  const [session, setSession] = useState<Session | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTabId>("vendas");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data.session ?? null);
        setCheckingAuth(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        setSession(nextSession);
        setCheckingAuth(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    await supabase.auth.signOut();
    setLoggingOut(false);
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF6F0]">
        <Loader2 className="h-7 w-7 animate-spin text-[#C59B5F]" />
        <p className="mt-2 text-sm text-[#4A5B75]">Verificando acesso...</p>
      </div>
    );
  }

  if (!session) {
    return <AdminLogin />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF6F0]">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 border-b border-[#E8DFD1] bg-[#FFFDF9]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full ring-1 ring-[#C59B5F]/50 shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo.jpg"
                alt="Delícias da Carla Confeitaria"
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <h1 className="font-serif text-lg font-bold leading-tight text-[#1A2E4C]">
                Painel Delícias da Carla
              </h1>
              <p className="text-[11px] font-medium text-[#4A5B75]">
                Conectado como{" "}
                <span className="font-semibold text-[#9B753D]">
                  {session.user.email}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8DFD1] bg-[#FAF6F0] px-3 py-2 text-xs font-semibold text-[#1A2E4C] transition hover:border-[#C59B5F]"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#C59B5F]" />
              <span className="hidden sm:inline">Ver Loja</span>
            </Link>

            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
            >
              {loggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              Sair
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* Tabs Navigation */}
        <div
          role="tablist"
          aria-label="Seções administrativas"
          className="mb-6 flex flex-wrap gap-2 border-b border-[#E8DFD1] pb-4"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? "bg-[#1A2E4C] text-[#FAF6F0] shadow-xs"
                    : "border border-[#E8DFD1] bg-[#FFFDF9] text-[#4A5B75] hover:border-[#C59B5F] hover:text-[#1A2E4C]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? "text-[#C59B5F]" : "text-[#9B753D]"}`}
                />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Active Tab Content */}
        {activeTab === "vendas" && <SalesTab />}
        {activeTab === "cardapio" && <CatalogTab />}
        {activeTab === "vitrine" && <ShowcaseTab />}
        {activeTab === "configuracoes" && <SettingsTab />}
      </main>
    </div>
  );
}

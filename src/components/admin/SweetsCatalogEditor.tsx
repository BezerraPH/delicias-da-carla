"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  CARDAPIO_DOCES_KEY,
  DEFAULT_SWEETS_CONFIG,
  parseSweetsFromConfigs,
  type BemCasadoOpcao,
  type SweetsMenuConfig,
} from "@/lib/sweets";
import type { Configuracao } from "@/types/database";

export function SweetsCatalogEditor() {
  const [config, setConfig] = useState<SweetsMenuConfig>(DEFAULT_SWEETS_CONFIG);
  const [novoSaborTrad, setNovoSaborTrad] = useState("");
  const [novoSaborGourmet, setNovoSaborGourmet] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rlsHint, setRlsHint] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      const { data, error: fetchError } = await supabase
        .from("configuracoes")
        .select("chave, valor")
        .eq("chave", CARDAPIO_DOCES_KEY);

      if (!active) return;
      if (fetchError) {
        setError(`Erro ao carregar cardápio de doces: ${fetchError.message}`);
      } else {
        setConfig(
          parseSweetsFromConfigs(
            (data ?? []) as Pick<Configuracao, "chave" | "valor">[]
          )
        );
      }
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleSave() {
    setSaving(true);
    setSaved(false);
    setError(null);
    setRlsHint(false);

    const { error: upsertError } = await supabase.from("configuracoes").upsert(
      [
        {
          chave: CARDAPIO_DOCES_KEY,
          valor: JSON.stringify(config),
          descricao: "Preços e sabores de Doces Tradicionais, Brigadeiros Gourmet e Bem-Casados",
        },
      ],
      { onConflict: "chave" }
    );

    if (upsertError) {
      setError(`Não foi possível salvar: ${upsertError.message}`);
      if (
        upsertError.message.toLowerCase().includes("row-level security") ||
        upsertError.code === "42501"
      ) {
        setRlsHint(true);
      }
    } else {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
    setSaving(false);
  }

  function addSaborTradicional() {
    const val = novoSaborTrad.trim();
    if (!val) return;
    setConfig((prev) => ({
      ...prev,
      tradicionais: {
        ...prev.tradicionais,
        sabores: prev.tradicionais.sabores.includes(val)
          ? prev.tradicionais.sabores
          : [...prev.tradicionais.sabores, val],
      },
    }));
    setNovoSaborTrad("");
  }

  function addSaborGourmet() {
    const val = novoSaborGourmet.trim();
    if (!val) return;
    setConfig((prev) => ({
      ...prev,
      gourmet: {
        ...prev.gourmet,
        sabores: prev.gourmet.sabores.includes(val)
          ? prev.gourmet.sabores
          : [...prev.gourmet.sabores, val],
      },
    }));
    setNovoSaborGourmet("");
  }

  function updateBemCasado(id: string, patch: Partial<BemCasadoOpcao>) {
    setConfig((prev) => ({
      ...prev,
      bemCasados: prev.bemCasados.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  }

  function addBemCasado() {
    const id = `bc-${Date.now()}`;
    setConfig((prev) => ({
      ...prev,
      bemCasados: [
        ...prev.bemCasados,
        {
          id,
          nome: "Bem-Casado Especial — Nova Embalagem",
          labelCurto: "Nova embalagem",
          sabor: "Especial",
          embalagem: "Nova embalagem",
          preco: 7,
          aPartirDe: false,
        },
      ],
    }));
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] py-12">
        <Loader2 className="h-5 w-5 animate-spin text-[#C59B5F]" />
        <p className="mt-2 text-xs text-[#52627A]">
          Carregando preços de doces e bem-casados…
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-4 shadow-xs">
        <div>
          <h3 className="font-serif text-xl font-semibold text-[#1A2E4C]">
            Preços e Sabores — Doces Gourmet & Bem-Casados
          </h3>
          <p className="text-xs text-[#52627A]">
            Atualize valores de cento, unidade e sabores. As alterações valem
            imediatamente na loja e no combo com tortas.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <Check className="h-4 w-4" />
              Salvo!
            </span>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 rounded-full bg-[#1A2E4C] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF6F0] transition hover:bg-[#122138] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E8CFA6]" />
            ) : (
              <Save className="h-3.5 w-3.5 text-[#E8CFA6]" />
            )}
            Salvar Doces
          </button>
        </div>
      </div>

      {error && (
        <div className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <div className="flex items-start gap-2 font-medium">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          {rlsHint && (
            <pre className="overflow-x-auto rounded-lg bg-white p-2.5 font-mono text-[11px] text-[#1A2E4C]">
{`CREATE POLICY "Permitir insert configuracoes autenticado"
ON configuracoes FOR INSERT TO authenticated WITH CHECK (true);`}
            </pre>
          )}
        </div>
      )}

      {/* Doces Tradicionais & Brigadeiros Gourmet */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Tradicionais */}
        <div className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-5 shadow-xs">
          <div className="flex items-center justify-between gap-3 border-b border-[#EFE7DB] pb-3">
            <h4 className="font-serif text-lg font-semibold text-[#1A2E4C]">
              Doces Tradicionais
            </h4>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[#52627A]">R$</span>
              <input
                type="number"
                min={0}
                step="1"
                value={config.tradicionais.precoCento}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    tradicionais: {
                      ...prev.tradicionais,
                      precoCento: parseFloat(e.target.value) || 0,
                    },
                  }))
                }
                className="w-24 rounded-lg border border-[#E2D7C6] bg-white px-2.5 py-1.5 text-sm font-semibold text-[#1A2E4C]"
              />
              <span className="text-xs text-[#52627A]">/cento</span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {config.tradicionais.sabores.map((sabor) => (
              <span
                key={sabor}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DBCC] bg-[#FAF6F0] px-3 py-1 text-xs font-semibold text-[#1A2E4C]"
              >
                {sabor}
                <button
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      tradicionais: {
                        ...prev.tradicionais,
                        sabores: prev.tradicionais.sabores.filter(
                          (s) => s !== sabor
                        ),
                      },
                    }))
                  }
                  className="text-[#52627A] hover:text-rose-600"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="mt-4 flex gap-2">
            <input
              type="text"
              value={novoSaborTrad}
              onChange={(e) => setNovoSaborTrad(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSaborTradicional();
                }
              }}
              placeholder="Adicionar novo sabor..."
              className="flex-1 rounded-xl border border-[#E2D7C6] bg-white px-3 py-2 text-xs text-[#1A2E4C] outline-none focus:border-[#1A2E4C]"
            />
            <button
              type="button"
              onClick={addSaborTradicional}
              className="inline-flex items-center gap-1 rounded-xl border border-[#1A2E4C] bg-white px-3 py-2 text-xs font-semibold text-[#1A2E4C] hover:bg-[#1A2E4C] hover:text-[#FAF6F0]"
            >
              <Plus className="h-3.5 w-3.5" />
              Incluir
            </button>
          </div>
        </div>

        {/* Gourmet */}
        <div className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-5 shadow-xs">
          <div className="flex items-center justify-between gap-3 border-b border-[#EFE7DB] pb-3">
            <h4 className="font-serif text-lg font-semibold text-[#1A2E4C]">
              Brigadeiros Gourmet
            </h4>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[#52627A]">R$</span>
              <input
                type="number"
                min={0}
                step="1"
                value={config.gourmet.precoCento}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    gourmet: {
                      ...prev.gourmet,
                      precoCento: parseFloat(e.target.value) || 0,
                    },
                  }))
                }
                className="w-24 rounded-lg border border-[#E2D7C6] bg-white px-2.5 py-1.5 text-sm font-semibold text-[#1A2E4C]"
              />
              <span className="text-xs text-[#52627A]">/cento</span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {config.gourmet.sabores.map((sabor) => (
              <span
                key={sabor}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DBCC] bg-[#FAF6F0] px-3 py-1 text-xs font-semibold text-[#1A2E4C]"
              >
                {sabor}
                <button
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      gourmet: {
                        ...prev.gourmet,
                        sabores: prev.gourmet.sabores.filter(
                          (s) => s !== sabor
                        ),
                      },
                    }))
                  }
                  className="text-[#52627A] hover:text-rose-600"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="mt-4 flex gap-2">
            <input
              type="text"
              value={novoSaborGourmet}
              onChange={(e) => setNovoSaborGourmet(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSaborGourmet();
                }
              }}
              placeholder="Adicionar novo sabor gourmet..."
              className="flex-1 rounded-xl border border-[#E2D7C6] bg-white px-3 py-2 text-xs text-[#1A2E4C] outline-none focus:border-[#1A2E4C]"
            />
            <button
              type="button"
              onClick={addSaborGourmet}
              className="inline-flex items-center gap-1 rounded-xl border border-[#1A2E4C] bg-white px-3 py-2 text-xs font-semibold text-[#1A2E4C] hover:bg-[#1A2E4C] hover:text-[#FAF6F0]"
            >
              <Plus className="h-3.5 w-3.5" />
              Incluir
            </button>
          </div>
        </div>
      </div>

      {/* Bem-Casados */}
      <div className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#EFE7DB] pb-3">
          <h4 className="font-serif text-lg font-semibold text-[#1A2E4C]">
            Bem-Casados (por unidade)
          </h4>
          <button
            type="button"
            onClick={addBemCasado}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E5DBCC] bg-[#FAF6F0] px-3 py-1.5 text-xs font-semibold text-[#1A2E4C] hover:border-[#C59B5F]"
          >
            <Plus className="h-3.5 w-3.5" />
            Nova opção
          </button>
        </div>

        <div className="space-y-3">
          {config.bemCasados.map((item) => (
            <div
              key={item.id}
              className="grid grid-cols-1 items-center gap-3 rounded-xl border border-[#EFE7DB] bg-[#FAF6F0]/60 p-3 sm:grid-cols-12"
            >
              <label className="block sm:col-span-3">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#52627A]">
                  Sabor
                </span>
                <input
                  type="text"
                  value={item.sabor}
                  onChange={(e) => {
                    const sabor = e.target.value;
                    updateBemCasado(item.id, {
                      sabor,
                      nome: `Bem-Casado ${sabor} — ${item.embalagem}`,
                    });
                  }}
                  className="w-full rounded-lg border border-[#E2D7C6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1A2E4C]"
                />
              </label>

              <label className="block sm:col-span-3">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-[#52627A]">
                  Embalagem
                </span>
                <input
                  type="text"
                  value={item.embalagem}
                  onChange={(e) => {
                    const embalagem = e.target.value;
                    updateBemCasado(item.id, {
                      embalagem,
                      labelCurto: embalagem,
                      nome: `Bem-Casado ${item.sabor} — ${embalagem}`,
                    });
                  }}
                  className="w-full rounded-lg border border-[#E2D7C6] bg-white px-3 py-1.5 text-xs font-semibold text-[#1A2E4C]"
                />
              </label>

              <div className="flex items-center gap-1.5 pt-4 sm:col-span-2">
                <span className="text-xs text-[#52627A]">R$</span>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={item.preco}
                  onChange={(e) =>
                    updateBemCasado(item.id, {
                      preco: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-[#E2D7C6] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1A2E4C]"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 pt-4 text-xs text-[#1A2E4C] sm:col-span-3">
                <input
                  type="checkbox"
                  checked={item.aPartirDe}
                  onChange={(e) =>
                    updateBemCasado(item.id, { aPartirDe: e.target.checked })
                  }
                  className="h-3.5 w-3.5 accent-[#1A2E4C]"
                />
                &ldquo;A partir de&rdquo;
              </label>

              <div className="flex justify-end pt-4 sm:col-span-1">
                <button
                  type="button"
                  title="Remover opção"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      bemCasados: prev.bemCasados.filter(
                        (b) => b.id !== item.id
                      ),
                    }))
                  }
                  className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

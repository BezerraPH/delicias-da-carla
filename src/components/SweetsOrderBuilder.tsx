"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { formatCurrency, sanitizePhoneNumber } from "@/lib/formatters";
import {
  computeSweetsSummary,
  DEFAULT_SWEETS_CONFIG,
  EMPTY_SWEETS_SELECTION,
  MAX_SABORES_POR_CENTO,
  normalizeSweetsSelection,
  type SweetsMenuConfig,
  type SweetsSelectionState,
} from "@/lib/sweets";
import { DateTimePicker } from "@/components/DateTimePicker";
import type {
  Configuracao,
  PedidoAdicional,
  PedidoInsert,
} from "@/types/database";

const FALLBACK_WHATSAPP = "5581996140784";
const SWEETS_DRAFT_KEY = "delicias_carla_sweets_draft_v1";

type TipoEntrega = "Retirada no local" | "Entrega via App (99 / Uber)";

interface SweetsSelectorPanelsProps {
  config: SweetsMenuConfig;
  selection: SweetsSelectionState;
  onChange: React.Dispatch<React.SetStateAction<SweetsSelectionState>>;
  compact?: boolean;
}

export function SweetsSelectorPanels({
  config,
  selection,
  onChange,
  compact = false,
}: SweetsSelectorPanelsProps) {
  function toggleTradicionalSabor(sabor: string) {
    onChange((prev) => {
      const exists = prev.saboresTradicionais.includes(sabor);
      if (!exists && prev.saboresTradicionais.length >= MAX_SABORES_POR_CENTO) {
        return prev;
      }
      const nextSabores = exists
        ? prev.saboresTradicionais.filter((s) => s !== sabor)
        : [...prev.saboresTradicionais, sabor];
      return {
        ...prev,
        qtdTradicionais: prev.qtdTradicionais === 0 ? 1 : prev.qtdTradicionais,
        saboresTradicionais: nextSabores,
      };
    });
  }

  function toggleGourmetSabor(sabor: string) {
    onChange((prev) => {
      const exists = prev.saboresGourmet.includes(sabor);
      if (!exists && prev.saboresGourmet.length >= MAX_SABORES_POR_CENTO) {
        return prev;
      }
      const nextSabores = exists
        ? prev.saboresGourmet.filter((s) => s !== sabor)
        : [...prev.saboresGourmet, sabor];
      return {
        ...prev,
        qtdGourmet: prev.qtdGourmet === 0 ? 1 : prev.qtdGourmet,
        saboresGourmet: nextSabores,
      };
    });
  }

  function updateBemCasado(id: string, delta: number) {
    onChange((prev) => ({
      ...prev,
      bemCasadosQtd: {
        ...prev.bemCasadosQtd,
        [id]: Math.max(0, (prev.bemCasadosQtd[id] ?? 0) + delta),
      },
    }));
  }

  function setBemCasadoExact(id: string, value: string) {
    const parsed = parseInt(value, 10);
    onChange((prev) => ({
      ...prev,
      bemCasadosQtd: {
        ...prev.bemCasadosQtd,
        [id]: Number.isNaN(parsed) || parsed < 0 ? 0 : parsed,
      },
    }));
  }

  const cardClass = compact
    ? "animate-card-in rounded-xl border border-[#E8DFD1] bg-white p-4 transition-shadow duration-300 hover:shadow-card-hover sm:p-5"
    : "animate-card-in rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-6 shadow-atelier transition-shadow duration-300 hover:shadow-card-hover sm:p-7";

  const headingClass = compact
    ? "mt-0.5 font-serif text-2xl font-semibold text-[#1A2E4C]"
    : "mt-1 font-serif text-3xl font-semibold text-[#1A2E4C]";

  const bemCasadosPorSabor = config.bemCasados.reduce<
    { sabor: string; opcoes: typeof config.bemCasados }[]
  >((grupos, opcao) => {
    const grupo = grupos.find((item) => item.sabor === opcao.sabor);
    if (grupo) {
      grupo.opcoes.push(opcao);
    } else {
      grupos.push({ sabor: opcao.sabor, opcoes: [opcao] });
    }
    return grupos;
  }, []);

  return (
    <div className={compact ? "space-y-4" : "space-y-6"}>
      {/* 1. Doces Tradicionais */}
      <div className={cardClass}>
        <div className="flex flex-col gap-3 border-b border-[#EFE7DB] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#946F38]">
              Por cento (100 unidades)
            </p>
            <h3 className={headingClass}>Doces Tradicionais</h3>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-[#946F38]">
              {formatCurrency(config.tradicionais.precoCento)} o cento
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <button
              type="button"
              aria-label="Diminuir centos de Doces Tradicionais"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  qtdTradicionais: Math.max(0, prev.qtdTradicionais - 1),
                }))
              }
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DFD2BE] bg-white text-[#1A2E4C] transition hover:border-[#1A2E4C]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <div className="w-14 text-center">
              <span className="block font-serif text-2xl font-semibold tabular-nums text-[#1A2E4C]">
                {selection.qtdTradicionais}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-[#52627A]">
                {selection.qtdTradicionais === 1 ? "cento" : "centos"}
              </span>
            </div>
            <button
              type="button"
              aria-label="Aumentar centos de Doces Tradicionais"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  qtdTradicionais: prev.qtdTradicionais + 1,
                }))
              }
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1A2E4C] text-[#FAF6F0] transition hover:bg-[#122138]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-3.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#52627A]">
              Escolha até {MAX_SABORES_POR_CENTO} sabores por cento:
            </p>
            <span className="text-[11px] font-semibold tabular-nums text-[#946F38]">
              {selection.saboresTradicionais.length}/{MAX_SABORES_POR_CENTO}{" "}
              selecionado(s)
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {config.tradicionais.sabores.map((sabor) => {
              const active = selection.saboresTradicionais.includes(sabor);
              const disabled =
                !active &&
                selection.saboresTradicionais.length >= MAX_SABORES_POR_CENTO;
              return (
                <button
                  key={sabor}
                  type="button"
                  aria-pressed={active}
                  disabled={disabled}
                  onClick={() => toggleTradicionalSabor(sabor)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                      : disabled
                        ? "cursor-not-allowed border-[#E5DBCC] bg-[#F7F1E8] text-[#9AA3B2] opacity-60"
                        : "border-[#E5DBCC] bg-white text-[#1A2E4C] hover:border-[#C59B5F]"
                  }`}
                >
                  {active && <Check className="h-3 w-3 text-[#E8CFA6]" />}
                  {sabor}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Brigadeiros Gourmet */}
      <div className={cardClass}>
        <div className="flex flex-col gap-3 border-b border-[#EFE7DB] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#946F38]">
              Por cento (100 unidades)
            </p>
            <h3 className={headingClass}>Brigadeiros Gourmet</h3>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-[#946F38]">
              {formatCurrency(config.gourmet.precoCento)} o cento
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <button
              type="button"
              aria-label="Diminuir centos de Brigadeiros Gourmet"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  qtdGourmet: Math.max(0, prev.qtdGourmet - 1),
                }))
              }
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DFD2BE] bg-white text-[#1A2E4C] transition hover:border-[#1A2E4C]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <div className="w-14 text-center">
              <span className="block font-serif text-2xl font-semibold tabular-nums text-[#1A2E4C]">
                {selection.qtdGourmet}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-[#52627A]">
                {selection.qtdGourmet === 1 ? "cento" : "centos"}
              </span>
            </div>
            <button
              type="button"
              aria-label="Aumentar centos de Brigadeiros Gourmet"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  qtdGourmet: prev.qtdGourmet + 1,
                }))
              }
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1A2E4C] text-[#FAF6F0] transition hover:bg-[#122138]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-3.5 space-y-3.5">
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#52627A]">
                Escolha até {MAX_SABORES_POR_CENTO} sabores gourmet por cento:
              </p>
              <span className="text-[11px] font-semibold tabular-nums text-[#946F38]">
                {selection.saboresGourmet.length}/{MAX_SABORES_POR_CENTO}{" "}
                selecionado(s)
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {config.gourmet.sabores.map((sabor) => {
                const active = selection.saboresGourmet.includes(sabor);
                const disabled =
                  !active &&
                  selection.saboresGourmet.length >= MAX_SABORES_POR_CENTO;
                return (
                  <button
                    key={sabor}
                    type="button"
                    aria-pressed={active}
                    disabled={disabled}
                    onClick={() => toggleGourmetSabor(sabor)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                        : disabled
                          ? "cursor-not-allowed border-[#E5DBCC] bg-[#F7F1E8] text-[#9AA3B2] opacity-60"
                          : "border-[#E5DBCC] bg-white text-[#1A2E4C] hover:border-[#C59B5F]"
                    }`}
                  >
                    {active && <Check className="h-3 w-3 text-[#E8CFA6]" />}
                    {sabor}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onChange((prev) => ({
                ...prev,
                qtdGourmet: prev.qtdGourmet === 0 ? 1 : prev.qtdGourmet,
                comBicoEspecial: !prev.comBicoEspecial,
              }))
            }
            className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
              selection.comBicoEspecial
                ? "border-[#1A2E4C] bg-[#FAF6F0]"
                : "border-[#E8DFD1] bg-white hover:border-[#C59B5F]"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                  selection.comBicoEspecial
                    ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                    : "border-[#CFC1AC]"
                }`}
              >
                {selection.comBicoEspecial && <Check className="h-2.5 w-2.5" />}
              </span>
              <span className="text-xs font-semibold text-[#1A2E4C]">
                Opcional: {config.gourmet.opcionalBicoTexto}
              </span>
            </div>
            <span className="shrink-0 rounded-full border border-[#DFC79F] bg-[#FAF3E6] px-2 py-0.5 text-[10px] font-semibold text-[#946F38]">
              Taxa adicional
            </span>
          </button>
        </div>
      </div>

      {/* 3. Bem-Casados */}
      <div className={cardClass}>
        <div className="flex flex-col gap-2 border-b border-[#EFE7DB] pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#946F38]">
              Por unidade • Aniversários, Casamentos e Maternidades
            </p>
            <h3 className={headingClass}>Bem-Casados</h3>
          </div>
          <p className="max-w-xs text-xs leading-relaxed text-[#52627A] sm:text-right">
            Escolha o sabor, a embalagem e a quantidade de cada combinação.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
          {bemCasadosPorSabor.map((grupo, grupoIndex) => {
            const totalGrupo = grupo.opcoes.reduce(
              (total, opcao) =>
                total + (selection.bemCasadosQtd[opcao.id] ?? 0),
              0
            );

            return (
              <section
                key={grupo.sabor}
                className="animate-card-in overflow-hidden rounded-2xl border border-[#E8DFD1] bg-[#FAF6F0]/70"
                style={{ animationDelay: `${grupoIndex * 90}ms` }}
                aria-label={`Bem-casado ${grupo.sabor}`}
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#EFE7DB] bg-[#FFFDF9]/80 px-4 py-3.5 sm:px-5">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#946F38]">
                      Sabor
                    </p>
                    <h4 className="mt-0.5 font-serif text-xl font-semibold leading-tight text-[#1A2E4C]">
                      {grupo.sabor}
                    </h4>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold tabular-nums transition-all duration-300 ${
                      totalGrupo > 0
                        ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                        : "border-[#E5DBCC] bg-white text-[#52627A]"
                    }`}
                  >
                    {totalGrupo} un.
                  </span>
                </div>

                <div className="space-y-3 p-3 sm:p-4">
                  {grupo.opcoes.map((opt) => {
                    const qty = selection.bemCasadosQtd[opt.id] ?? 0;
                    const selected = qty > 0;

                    return (
                      <div
                        key={opt.id}
                        className={`rounded-xl border bg-white p-3.5 transition-all duration-300 sm:p-4 ${
                          selected
                            ? "-translate-y-0.5 border-[#C59B5F] shadow-card-hover ring-1 ring-[#C59B5F]/25"
                            : "border-[#E8DFD1] hover:-translate-y-0.5 hover:border-[#DFC79F] hover:shadow-card-hover"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#946F38]">
                              Embalagem
                            </p>
                            <p className="mt-0.5 text-sm font-semibold leading-snug text-[#1A2E4C]">
                              {opt.embalagem}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            {opt.aPartirDe && (
                              <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#946F38]">
                                A partir de
                              </span>
                            )}
                            <span className="font-serif text-xl font-semibold tabular-nums text-[#1A2E4C]">
                              {formatCurrency(opt.preco)}
                            </span>
                            <span className="block text-[10px] text-[#52627A]">
                              cada
                            </span>
                          </div>
                        </div>

                        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-dashed border-[#EAE0D0] pt-3">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Diminuir 5 unidades de ${opt.nome}`}
                              onClick={() => updateBemCasado(opt.id, -5)}
                              className="rounded-lg border border-[#E5DBCC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#52627A] transition hover:border-[#1A2E4C] hover:text-[#1A2E4C] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B5F]/60"
                            >
                              -5
                            </button>
                            <input
                              key={qty}
                              type="number"
                              min={0}
                              inputMode="numeric"
                              aria-label={`Quantidade de ${opt.nome}`}
                              value={qty}
                              onChange={(e) =>
                                setBemCasadoExact(opt.id, e.target.value)
                              }
                              className="animate-quantity-pop w-16 rounded-lg border border-[#E2D7C6] bg-[#FAF6F0] py-1.5 text-center text-sm font-bold tabular-nums text-[#1A2E4C] outline-none transition focus:border-[#1A2E4C] focus:bg-white focus:ring-2 focus:ring-[#C59B5F]/25"
                            />
                            <button
                              type="button"
                              aria-label={`Adicionar 5 unidades de ${opt.nome}`}
                              onClick={() => updateBemCasado(opt.id, 5)}
                              className="rounded-lg border border-[#E5DBCC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1A2E4C] transition hover:border-[#1A2E4C] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B5F]/60"
                            >
                              +5
                            </button>
                            <button
                              type="button"
                              aria-label={`Adicionar 10 unidades de ${opt.nome}`}
                              onClick={() => updateBemCasado(opt.id, 10)}
                              className="rounded-lg bg-[#1A2E4C] px-2.5 py-1.5 text-xs font-semibold text-[#FAF6F0] transition hover:bg-[#122138] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B5F]/60"
                            >
                              +10
                            </button>
                          </div>

                          <p
                            className={`text-xs font-semibold tabular-nums transition-opacity duration-300 ${
                              selected
                                ? "text-[#946F38] opacity-100"
                                : "text-[#52627A] opacity-60"
                            }`}
                            aria-live="polite"
                          >
                            {selected
                              ? `${opt.aPartirDe ? "A partir de " : ""}${formatCurrency(qty * opt.preco)}`
                              : "Sem unidades"}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface SweetsOrderBuilderProps {
  sweetsConfig?: SweetsMenuConfig;
}

export function SweetsOrderBuilder({
  sweetsConfig = DEFAULT_SWEETS_CONFIG,
}: SweetsOrderBuilderProps) {
  const [selection, setSelection] = useState<SweetsSelectionState>(() => {
    if (typeof window === "undefined") return EMPTY_SWEETS_SELECTION;
    try {
      const raw = window.localStorage.getItem(SWEETS_DRAFT_KEY);
      if (!raw) return EMPTY_SWEETS_SELECTION;
      const parsed = JSON.parse(raw) as { selection?: SweetsSelectionState };
      return normalizeSweetsSelection(parsed.selection);
    } catch {
      return EMPTY_SWEETS_SELECTION;
    }
  });

  const [clienteNome, setClienteNome] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      const raw = window.localStorage.getItem(SWEETS_DRAFT_KEY);
      return raw ? (JSON.parse(raw).clienteNome ?? "") : "";
    } catch {
      return "";
    }
  });
  const [dataEntrega, setDataEntrega] = useState("");
  const [tipoEntrega, setTipoEntrega] = useState<TipoEntrega>(
    "Retirada no local"
  );
  const [observacoes, setObservacoes] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      const raw = window.localStorage.getItem(SWEETS_DRAFT_KEY);
      return raw ? (JSON.parse(raw).observacoes ?? "") : "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SWEETS_DRAFT_KEY,
        JSON.stringify({ selection, clienteNome, observacoes })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [selection, clienteNome, observacoes]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completed, setCompleted] = useState<{
    whatsappUrl: string;
    messagePreview: string;
  } | null>(null);

  const summary = useMemo(
    () => computeSweetsSummary(selection, sweetsConfig),
    [selection, sweetsConfig]
  );

  function resetForm() {
    setCompleted(null);
    setSubmitError(null);
    setSelection(EMPTY_SWEETS_SELECTION);
    setClienteNome("");
    setDataEntrega("");
    setTipoEntrega("Retirada no local");
    setObservacoes("");
    try {
      window.localStorage.removeItem(SWEETS_DRAFT_KEY);
    } catch {
      // ignore
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (!summary.hasItems) {
      setSubmitError(
        "Selecione pelo menos 1 cento de doces ou unidades de bem-casados."
      );
      return;
    }

    if (!clienteNome.trim() || !dataEntrega.trim()) {
      setSubmitError("Informe seu nome e a data desejada para a encomenda.");
      return;
    }

    setSubmitting(true);

    try {
      const adicionaisPayload: PedidoAdicional[] = summary.lines.map((l) => ({
        nome: l.detail ? `${l.label} (${l.detail})` : l.label,
        preco: Number(l.subtotal.toFixed(2)),
        tipo_cobranca: l.aPartirDe ? "sob_consulta" : "fixo",
      }));

      if (selection.qtdGourmet > 0 && selection.comBicoEspecial) {
        adicionaisPayload.push({
          nome: `${sweetsConfig.gourmet.opcionalBicoTexto} (Taxa adicional)`,
          preco: 0,
          tipo_cobranca: "sob_consulta",
        });
      }

      const saborResumo = summary.lines.map((l) => l.label).join(" + ");

      const observacoesCompletas = [
        `Modalidade: ${tipoEntrega}`,
        observacoes.trim(),
      ]
        .filter(Boolean)
        .join(" | ");

      const orderInsert: PedidoInsert = {
        cliente_nome: clienteNome.trim(),
        data_entrega: dataEntrega.trim(),
        produto: "Doces Gourmet & Bem-Casados",
        peso_kg: 1,
        massa: "Doces Artesanais",
        sabor: saborResumo,
        categoria_sabor: "Doces Gourmet",
        cobertura:
          selection.qtdGourmet > 0 && selection.comBicoEspecial
            ? `${sweetsConfig.gourmet.opcionalBicoTexto} (Taxa adicional)`
            : "Padrão do Ateliê",
        adicionais: adicionaisPayload,
        observacoes: observacoesCompletas,
        valor_estimado: Number(summary.total.toFixed(2)),
        tem_itens_sob_consulta: summary.temSobConsulta,
        status: "Pendente",
      };

      const { error: insertError } = await supabase
        .from("pedidos")
        .insert(orderInsert);

      if (insertError) {
        throw new Error(`Erro ao registrar pedido: ${insertError.message}`);
      }

      const { data: configsData } = await supabase
        .from("configuracoes")
        .select("chave, valor")
        .eq("chave", "whatsapp_numero");

      const configs = (configsData ?? []) as Pick<
        Configuracao,
        "chave" | "valor"
      >[];
      const phone =
        sanitizePhoneNumber(configs[0]?.valor ?? "") || FALLBACK_WHATSAPP;

      const itemsBullets = summary.lines
        .map(
          (l) =>
            `• *${l.label}*${l.detail ? ` — ${l.detail}` : ""} (${
              l.aPartirDe ? "a partir de " : ""
            }${formatCurrency(l.subtotal)})`
        )
        .join("\n");

      let message = `Olá, *Delícias da Carla*! Gostaria de encomendar do *Cardápio de Doces Gourmet*:\n\n`;
      message += `*Cliente:* ${clienteNome.trim()}\n`;
      message += `*Data desejada:* ${dataEntrega.trim()}\n`;
      message += `*Recebimento:* ${tipoEntrega}\n\n`;
      message += `*Itens selecionados:*\n${itemsBullets}\n`;

      if (selection.qtdGourmet > 0 && selection.comBicoEspecial) {
        message += `• *Opcional:* ${sweetsConfig.gourmet.opcionalBicoTexto} (Taxa adicional)\n`;
      }

      if (observacoes.trim()) {
        message += `\n*Observações:* ${observacoes.trim()}\n`;
      }

      message += `\n*Valor estimado:* ${formatCurrency(summary.total)}`;

      if (summary.temSobConsulta) {
        message += `\n\n⚠️ *Obs.:* Este pedido possui itens com taxa adicional ou valor "a partir de" a confirmar no atendimento.`;
      }

      message += `\n\nAguardo a confirmação da disponibilidade!`;

      const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(
        message
      )}`;

      setCompleted({ whatsappUrl, messagePreview: message });
      try {
        window.localStorage.removeItem(SWEETS_DRAFT_KEY);
      } catch {
        // ignore
      }
      window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Não foi possível enviar seu pedido. Tente novamente."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (completed) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-7 shadow-atelier sm:p-10">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#C59B5F]/40 bg-[#FAF6F0]">
            <CheckCircle2 className="h-6 w-6 text-[#946F38]" />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#946F38]">
            Encomenda Registrada
          </p>
          <h3 className="mt-2 font-serif text-3xl font-semibold text-[#1A2E4C]">
            Pedido de doces pronto para envio!
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#52627A]">
            Caso o WhatsApp não tenha aberto automaticamente, clique abaixo para
            enviar a mensagem pronta para a Carla.
          </p>
        </div>

        <div className="mt-6 rounded-xl border border-[#E8DFD1] bg-[#FAF6F0] p-4">
          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#1A2E4C] sm:text-[13px]">
            {completed.messagePreview}
          </pre>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a
            href={completed.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#1A2E4C] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#FAF6F0] transition hover:bg-[#122138]"
          >
            <MessageCircle className="h-4 w-4 text-[#E8CFA6]" />
            Abrir no WhatsApp
            <ExternalLink className="h-3.5 w-3.5 opacity-75" />
          </a>
          <button
            type="button"
            onClick={resetForm}
            className="inline-flex items-center justify-center rounded-full border border-[#DFD2BE] bg-white px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#1A2E4C] transition hover:border-[#C59B5F] hover:bg-[#FAF6F0]"
          >
            Novo pedido de doces
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className="animate-step-in grid grid-cols-1 gap-8 pb-20 lg:grid-cols-12 lg:items-start lg:pb-0"
      >
        {/* Left Column: Sweets Menu + Customer Form */}
        <div className="space-y-6 lg:col-span-8">
          <SweetsSelectorPanels
            config={sweetsConfig}
            selection={selection}
            onChange={setSelection}
          />

          {/* Dados do Cliente */}
          <div
            id="doces-finalizar"
            className="scroll-mt-24 rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-6 shadow-atelier sm:p-7"
          >
            <h3 className="font-serif text-2xl font-semibold text-[#1A2E4C]">
              Dados da encomenda
            </h3>
            <p className="mt-1 text-xs text-[#52627A]">
              Preencha para registrarmos seu pedido e abrir o WhatsApp com a
              mensagem pronta.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="doces-cliente"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#1A2E4C]"
                >
                  Seu nome *
                </label>
                <input
                  id="doces-cliente"
                  type="text"
                  required
                  value={clienteNome}
                  onChange={(e) => setClienteNome(e.target.value)}
                  placeholder="Ex.: Maria Oliveira"
                  className="w-full rounded-xl border border-[#E2D7C6] bg-white px-4 py-3 text-sm text-[#1A2E4C] outline-none focus:border-[#1A2E4C]"
                />
              </div>

              <DateTimePicker
                idPrefix="doces"
                onChangeFormatted={setDataEntrega}
              />

              <div>
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#1A2E4C]">
                  Como prefere receber?
                </span>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(
                    [
                      "Retirada no local",
                      "Entrega via App (99 / Uber)",
                    ] as const
                  ).map((opt) => {
                    const active = tipoEntrega === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setTipoEntrega(opt)}
                        className={`rounded-xl border px-4 py-2.5 text-left text-xs font-semibold transition ${
                          active
                            ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                            : "border-[#E2D7C6] bg-white text-[#1A2E4C] hover:border-[#C59B5F]"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="doces-obs"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#1A2E4C]"
                >
                  Observações (cores da embalagem, tema do evento, divisão dos
                  sabores)
                </label>
                <textarea
                  id="doces-obs"
                  rows={3}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Ex.: Fita azul bebê para maternidade, metade casadinho e metade chocolate..."
                  className="w-full rounded-xl border border-[#E2D7C6] bg-white px-4 py-3 text-sm text-[#1A2E4C] outline-none focus:border-[#1A2E4C]"
                />
              </div>
            </div>

            {submitError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <button
                type="submit"
                disabled={submitting || !summary.hasItems}
                className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-[#1A2E4C] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#FAF6F0] transition hover:bg-[#122138] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-[#E8CFA6]" />
                    Registrando pedido…
                  </>
                ) : (
                  <>
                    <MessageCircle className="h-4 w-4 text-[#E8CFA6]" />
                    Enviar Pedido para o WhatsApp
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Live Receipt */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="overflow-hidden rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] shadow-atelier">
            <div className="border-b border-[#EFE7DB] px-6 py-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#946F38]">
                Comanda de Doces
              </p>
              <h3 className="mt-1 font-serif text-2xl font-semibold text-[#1A2E4C]">
                Resumo do Pedido
              </h3>
            </div>

            <div className="px-6 py-4">
              {!summary.hasItems ? (
                <p className="py-4 text-center text-xs text-[#52627A]">
                  Escolha a quantidade de centos ou bem-casados ao lado para ver
                  o resumo em tempo real.
                </p>
              ) : (
                <ul className="divide-y divide-dashed divide-[#EAE0D0] text-xs">
                  {summary.lines.map((line) => (
                    <li key={line.label} className="py-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-[#1A2E4C]">
                          {line.label}
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums text-[#1A2E4C]">
                          {formatCurrency(line.subtotal)}
                        </span>
                      </div>
                      {line.detail && (
                        <p className="mt-0.5 text-[11px] text-[#52627A]">
                          {line.detail}
                        </p>
                      )}
                    </li>
                  ))}
                  {selection.qtdGourmet > 0 && selection.comBicoEspecial && (
                    <li className="flex items-baseline justify-between gap-2 py-3">
                      <span className="text-[#1A2E4C]">
                        {sweetsConfig.gourmet.opcionalBicoTexto}
                      </span>
                      <span className="shrink-0 font-semibold text-[#946F38]">
                        Taxa adicional
                      </span>
                    </li>
                  )}
                </ul>
              )}
            </div>

            <div className="bg-[#1A2E4C] px-6 py-5 text-[#FAF6F0]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] uppercase tracking-[0.16em] text-[#FAF6F0]/75">
                  Valor estimado
                </span>
                <span className="font-serif text-3xl font-semibold tabular-nums text-[#FAF6F0]">
                  {formatCurrency(summary.total)}
                </span>
              </div>
              {summary.total > 0 && (
                <p className="mt-1.5 text-right text-[11px] font-medium tabular-nums text-[#E8CFA6]">
                  Sinal de 50% para reserva: {formatCurrency(summary.total / 2)}
                </p>
              )}
              {summary.temSobConsulta && (
                <p className="mt-2.5 border-t border-[#FAF6F0]/15 pt-2.5 text-[11px] leading-relaxed text-[#E8CFA6]">
                  + Itens com taxa adicional ou valor &ldquo;a partir de&rdquo;
                  a confirmar no WhatsApp.
                </p>
              )}
            </div>
          </div>
        </aside>
      </form>

      {/* Mobile Sticky Bottom Bar for Doces */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E8DFD1] bg-[#FFFDF9]/95 px-4 py-3 shadow-lg backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#946F38]">
              Doces • Estimado
              {summary.temSobConsulta ? " + taxa" : ""}
            </p>
            <p className="font-serif text-2xl font-semibold leading-none tabular-nums text-[#1A2E4C]">
              {formatCurrency(summary.total)}
            </p>
          </div>

          <a
            href="#doces-finalizar"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1A2E4C] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF6F0] transition hover:bg-[#122138]"
          >
            Finalizar
            <ArrowDown className="h-3.5 w-3.5 text-[#E8CFA6]" />
          </a>
        </div>
      </div>
    </>
  );
}

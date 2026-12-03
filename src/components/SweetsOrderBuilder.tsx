"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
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
import type {
  Configuracao,
  PedidoAdicional,
  PedidoInsert,
} from "@/types/database";

const DOCES_TRADICIONAIS_PRECO = 150;
const DOCES_TRADICIONAIS_SABORES = [
  "Chocolate",
  "Chocolate Branco",
  "Coco",
  "Casadinho",
  "Bicho de Pé",
] as const;

const BRIGADEIROS_GOURMET_PRECO = 165;
const BRIGADEIROS_GOURMET_SABORES = [
  "Brigadeiro de Ninho",
  "Brigadeiro de Chocolate",
  "Churros",
  "Surpresa de Uva",
] as const;

const BEM_CASADOS_OPCOES = [
  {
    id: "tradicional",
    nome: "Bem-Casado Tradicional (Doce de Leite)",
    labelCurto: "Tradicional (Doce de Leite)",
    preco: 5.5,
    aPartirDe: false,
  },
  {
    id: "ninho_nutella_morango",
    nome: "Bem-Casado Ninho com Nutella ou Geleia de Morango",
    labelCurto: "Ninho com Nutella ou Geleia de Morango",
    preco: 7,
    aPartirDe: false,
  },
  {
    id: "papel_crepom",
    nome: "Bem-Casado Embalado no Papel Crepom",
    labelCurto: "Embalado no papel crepom",
    preco: 12,
    aPartirDe: true,
  },
  {
    id: "tecido",
    nome: "Bem-Casado Embalado no Tecido",
    labelCurto: "Embalado no tecido",
    preco: 12,
    aPartirDe: true,
  },
] as const;

const FALLBACK_WHATSAPP = "5581996140784";

export function SweetsOrderBuilder() {
  // Centos
  const [qtdTradicionais, setQtdTradicionais] = useState(0);
  const [saboresTradicionais, setSaboresTradicionais] = useState<string[]>([]);

  const [qtdGourmet, setQtdGourmet] = useState(0);
  const [saboresGourmet, setSaboresGourmet] = useState<string[]>([]);
  const [comBicoEspecial, setComBicoEspecial] = useState(false);

  // Bem-casados (por unidade)
  const [bemCasadosQtd, setBemCasadosQtd] = useState<Record<string, number>>({
    tradicional: 0,
    ninho_nutella_morango: 0,
    papel_crepom: 0,
    tecido: 0,
  });

  // Dados do cliente
  const [clienteNome, setClienteNome] = useState("");
  const [dataEntrega, setDataEntrega] = useState("");
  const [observacoes, setObservacoes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completed, setCompleted] = useState<{
    whatsappUrl: string;
    messagePreview: string;
  } | null>(null);

  function toggleSabor(
    sabor: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) {
    setter((prev) =>
      prev.includes(sabor) ? prev.filter((s) => s !== sabor) : [...prev, sabor]
    );
  }

  function updateBemCasado(id: string, delta: number) {
    setBemCasadosQtd((prev) => ({
      ...prev,
      [id]: Math.max(0, (prev[id] ?? 0) + delta),
    }));
  }

  function setBemCasadoExact(id: string, value: string) {
    const parsed = parseInt(value, 10);
    setBemCasadosQtd((prev) => ({
      ...prev,
      [id]: Number.isNaN(parsed) || parsed < 0 ? 0 : parsed,
    }));
  }

  const summary = useMemo(() => {
    const lines: { label: string; detail?: string; subtotal: number; aPartirDe?: boolean }[] = [];
    let temSobConsulta = false;

    if (qtdTradicionais > 0) {
      lines.push({
        label: `${qtdTradicionais} cento(s) — Doces Tradicionais`,
        detail:
          saboresTradicionais.length > 0
            ? `Sabores: ${saboresTradicionais.join(", ")}`
            : "Sabores a definir",
        subtotal: qtdTradicionais * DOCES_TRADICIONAIS_PRECO,
      });
    }

    if (qtdGourmet > 0) {
      lines.push({
        label: `${qtdGourmet} cento(s) — Brigadeiros Gourmet`,
        detail:
          saboresGourmet.length > 0
            ? `Sabores: ${saboresGourmet.join(", ")}`
            : "Sabores a definir",
        subtotal: qtdGourmet * BRIGADEIROS_GOURMET_PRECO,
      });

      if (comBicoEspecial) {
        temSobConsulta = true;
      }
    }

    for (const opt of BEM_CASADOS_OPCOES) {
      const qty = bemCasadosQtd[opt.id] ?? 0;
      if (qty > 0) {
        if (opt.aPartirDe) temSobConsulta = true;
        lines.push({
          label: `${qty}x ${opt.nome}`,
          detail: `${opt.aPartirDe ? "A partir de " : ""}${formatCurrency(opt.preco)} cada`,
          subtotal: qty * opt.preco,
          aPartirDe: opt.aPartirDe,
        });
      }
    }

    const total = lines.reduce((acc, l) => acc + l.subtotal, 0);

    return {
      lines,
      total,
      hasItems: lines.length > 0,
      temSobConsulta,
    };
  }, [
    qtdTradicionais,
    saboresTradicionais,
    qtdGourmet,
    saboresGourmet,
    comBicoEspecial,
    bemCasadosQtd,
  ]);

  function resetForm() {
    setCompleted(null);
    setSubmitError(null);
    setQtdTradicionais(0);
    setSaboresTradicionais([]);
    setQtdGourmet(0);
    setSaboresGourmet([]);
    setComBicoEspecial(false);
    setBemCasadosQtd({
      tradicional: 0,
      ninho_nutella_morango: 0,
      papel_crepom: 0,
      tecido: 0,
    });
    setClienteNome("");
    setDataEntrega("");
    setObservacoes("");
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
      setSubmitError("Informe seu nome e a data/horário desejados.");
      return;
    }

    setSubmitting(true);

    try {
      const adicionaisPayload: PedidoAdicional[] = summary.lines.map((l) => ({
        nome: l.detail ? `${l.label} (${l.detail})` : l.label,
        preco: Number(l.subtotal.toFixed(2)),
        tipo_cobranca: l.aPartirDe ? "sob_consulta" : "fixo",
      }));

      if (qtdGourmet > 0 && comBicoEspecial) {
        adicionaisPayload.push({
          nome: "Aplicação de Nutella ou Doce de Leite no bico (Taxa adicional)",
          preco: 0,
          tipo_cobranca: "sob_consulta",
        });
      }

      const saborResumo = summary.lines.map((l) => l.label).join(" + ");

      const orderInsert: PedidoInsert = {
        cliente_nome: clienteNome.trim(),
        data_entrega: dataEntrega.trim(),
        produto: "Doces Gourmet & Bem-Casados",
        peso_kg: 1,
        massa: "Doces Artesanais",
        sabor: saborResumo,
        categoria_sabor: "Doces Gourmet",
        cobertura:
          qtdGourmet > 0 && comBicoEspecial
            ? "Aplicação de Nutella ou Doce de Leite no bico (Taxa adicional)"
            : "Padrão do Ateliê",
        adicionais: adicionaisPayload,
        observacoes: observacoes.trim(),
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
      message += `*Data desejada:* ${dataEntrega.trim()}\n\n`;
      message += `*Itens selecionados:*\n${itemsBullets}\n`;

      if (qtdGourmet > 0 && comBicoEspecial) {
        message += `• *Opcional:* Aplicação de Nutella ou Doce de Leite no bico (Taxa adicional)\n`;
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
    <form
      onSubmit={handleSubmit}
      className="animate-step-in grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start"
    >
      {/* Left Column: Sweets Menu */}
      <div className="space-y-6 lg:col-span-8">
        {/* 1. Doces Tradicionais */}
        <div className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-6 shadow-atelier sm:p-7">
          <div className="flex flex-col gap-4 border-b border-[#EFE7DB] pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#946F38]">
                Por cento (100 unidades)
              </p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1A2E4C]">
                Doces Tradicionais
              </h2>
              <p className="mt-1 text-sm font-semibold tabular-nums text-[#946F38]">
                {formatCurrency(DOCES_TRADICIONAIS_PRECO)} o cento
              </p>
            </div>

            <div className="flex items-center gap-3 self-start sm:self-center">
              <button
                type="button"
                aria-label="Diminuir centos de Doces Tradicionais"
                onClick={() => setQtdTradicionais((q) => Math.max(0, q - 1))}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DFD2BE] bg-white text-[#1A2E4C] transition hover:border-[#1A2E4C]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <div className="w-16 text-center">
                <span className="block font-serif text-2xl font-semibold tabular-nums text-[#1A2E4C]">
                  {qtdTradicionais}
                </span>
                <span className="text-[10px] uppercase tracking-wider text-[#52627A]">
                  {qtdTradicionais === 1 ? "cento" : "centos"}
                </span>
              </div>
              <button
                type="button"
                aria-label="Aumentar centos de Doces Tradicionais"
                onClick={() => setQtdTradicionais((q) => q + 1)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1A2E4C] text-[#FAF6F0] transition hover:bg-[#122138]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4">
            <p className="mb-2.5 text-xs font-medium text-[#52627A]">
              Sabores disponíveis (selecione os desejados):
            </p>
            <div className="flex flex-wrap gap-2">
              {DOCES_TRADICIONAIS_SABORES.map((sabor) => {
                const active = saboresTradicionais.includes(sabor);
                return (
                  <button
                    key={sabor}
                    type="button"
                    onClick={() => {
                      if (qtdTradicionais === 0) setQtdTradicionais(1);
                      toggleSabor(sabor, setSaboresTradicionais);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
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
        <div className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-6 shadow-atelier sm:p-7">
          <div className="flex flex-col gap-4 border-b border-[#EFE7DB] pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#946F38]">
                Por cento (100 unidades)
              </p>
              <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1A2E4C]">
                Brigadeiros Gourmet
              </h2>
              <p className="mt-1 text-sm font-semibold tabular-nums text-[#946F38]">
                {formatCurrency(BRIGADEIROS_GOURMET_PRECO)} o cento
              </p>
            </div>

            <div className="flex items-center gap-3 self-start sm:self-center">
              <button
                type="button"
                aria-label="Diminuir centos de Brigadeiros Gourmet"
                onClick={() => setQtdGourmet((q) => Math.max(0, q - 1))}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DFD2BE] bg-white text-[#1A2E4C] transition hover:border-[#1A2E4C]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <div className="w-16 text-center">
                <span className="block font-serif text-2xl font-semibold tabular-nums text-[#1A2E4C]">
                  {qtdGourmet}
                </span>
                <span className="text-[10px] uppercase tracking-wider text-[#52627A]">
                  {qtdGourmet === 1 ? "cento" : "centos"}
                </span>
              </div>
              <button
                type="button"
                aria-label="Aumentar centos de Brigadeiros Gourmet"
                onClick={() => setQtdGourmet((q) => q + 1)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1A2E4C] text-[#FAF6F0] transition hover:bg-[#122138]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <p className="mb-2.5 text-xs font-medium text-[#52627A]">
                Sabores disponíveis (selecione os desejados):
              </p>
              <div className="flex flex-wrap gap-2">
                {BRIGADEIROS_GOURMET_SABORES.map((sabor) => {
                  const active = saboresGourmet.includes(sabor);
                  return (
                    <button
                      key={sabor}
                      type="button"
                      onClick={() => {
                        if (qtdGourmet === 0) setQtdGourmet(1);
                        toggleSabor(sabor, setSaboresGourmet);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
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
              onClick={() => {
                if (qtdGourmet === 0) setQtdGourmet(1);
                setComBicoEspecial((prev) => !prev);
              }}
              className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition ${
                comBicoEspecial
                  ? "border-[#1A2E4C] bg-[#FAF6F0]"
                  : "border-[#E8DFD1] bg-white hover:border-[#C59B5F]"
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                    comBicoEspecial
                      ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                      : "border-[#CFC1AC]"
                  }`}
                >
                  {comBicoEspecial && <Check className="h-3 w-3" />}
                </span>
                <div>
                  <p className="text-xs font-semibold text-[#1A2E4C] sm:text-sm">
                    Opcional: Aplicação de Nutella ou Doce de Leite no bico
                  </p>
                  <p className="text-[11px] text-[#52627A]">
                    Acabamento especial nos brigadeiros gourmet
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-[#DFC79F] bg-[#FAF3E6] px-2.5 py-0.5 text-[11px] font-semibold text-[#946F38]">
                Taxa adicional
              </span>
            </button>
          </div>
        </div>

        {/* 3. Bem-Casados */}
        <div className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-6 shadow-atelier sm:p-7">
          <div className="border-b border-[#EFE7DB] pb-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#946F38]">
              Por unidade • Aniversários, Casamentos e Maternidades
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1A2E4C]">
              Bem-Casados
            </h2>
          </div>

          <div className="divide-y divide-[#EFE7DB]">
            {BEM_CASADOS_OPCOES.map((opt) => {
              const qty = bemCasadosQtd[opt.id] ?? 0;
              return (
                <div
                  key={opt.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1A2E4C]">
                      {opt.labelCurto}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold tabular-nums text-[#946F38]">
                      {opt.aPartirDe ? "A partir de " : ""}
                      {formatCurrency(opt.preco)} cada
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateBemCasado(opt.id, -5)}
                      className="rounded-lg border border-[#E5DBCC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#52627A] hover:border-[#1A2E4C] hover:text-[#1A2E4C]"
                    >
                      -5
                    </button>
                    <input
                      type="number"
                      min={0}
                      aria-label={`Quantidade de ${opt.labelCurto}`}
                      value={qty}
                      onChange={(e) => setBemCasadoExact(opt.id, e.target.value)}
                      className="w-16 rounded-lg border border-[#E2D7C6] bg-white py-1.5 text-center text-sm font-semibold tabular-nums text-[#1A2E4C] outline-none focus:border-[#1A2E4C]"
                    />
                    <button
                      type="button"
                      onClick={() => updateBemCasado(opt.id, 5)}
                      className="rounded-lg border border-[#E5DBCC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1A2E4C] hover:border-[#1A2E4C]"
                    >
                      +5
                    </button>
                    <button
                      type="button"
                      onClick={() => updateBemCasado(opt.id, 10)}
                      className="rounded-lg bg-[#1A2E4C] px-2.5 py-1.5 text-xs font-semibold text-[#FAF6F0] hover:bg-[#122138]"
                    >
                      +10
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4. Dados do Cliente */}
        <div className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-6 shadow-atelier sm:p-7">
          <h3 className="font-serif text-2xl font-semibold text-[#1A2E4C]">
            Dados da encomenda
          </h3>
          <p className="mt-1 text-xs text-[#52627A]">
            Preencha para registrarmos seu pedido e abrir o WhatsApp com a
            mensagem pronta.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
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

            <div>
              <label
                htmlFor="doces-data"
                className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#1A2E4C]"
              >
                Data e horário desejados *
              </label>
              <input
                id="doces-data"
                type="text"
                required
                value={dataEntrega}
                onChange={(e) => setDataEntrega(e.target.value)}
                placeholder="Ex.: Sábado, 14/06 às 16h"
                className="w-full rounded-xl border border-[#E2D7C6] bg-white px-4 py-3 text-sm text-[#1A2E4C] outline-none focus:border-[#1A2E4C]"
              />
            </div>

            <div className="sm:col-span-2">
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
                Escolha a quantidade de centos ou bem-casados ao lado para ver o
                resumo em tempo real.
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
                {qtdGourmet > 0 && comBicoEspecial && (
                  <li className="flex items-baseline justify-between gap-2 py-3">
                    <span className="text-[#1A2E4C]">
                      Aplicação Nutella / Doce de Leite no bico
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
            {summary.temSobConsulta && (
              <p className="mt-2.5 border-t border-[#FAF6F0]/15 pt-2.5 text-[11px] leading-relaxed text-[#E8CFA6]">
                + Itens com taxa adicional ou valor &ldquo;a partir de&rdquo; a
                confirmar no WhatsApp.
              </p>
            )}
          </div>
        </div>
      </aside>
    </form>
  );
}

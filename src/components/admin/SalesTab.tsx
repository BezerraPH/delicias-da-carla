"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  DollarSign,
  Loader2,
  MessageCircle,
  Receipt,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  formatCurrency,
  formatDateTime,
  formatTipoCobrancaBadge,
  formatWeight,
} from "@/lib/formatters";
import {
  STATUS_PEDIDO_OPTIONS,
  type Pedido,
  type PedidoAdicional,
  type StatusPedido,
} from "@/types/database";

const STATUS_BADGE_STYLES: Record<StatusPedido, string> = {
  Pendente: "bg-amber-100 text-amber-900 border-amber-200",
  Confirmado: "bg-sky-100 text-sky-900 border-sky-200",
  "Em Produção": "bg-indigo-100 text-indigo-900 border-indigo-200",
  Concluído: "bg-emerald-100 text-emerald-900 border-emerald-200",
  Cancelado: "bg-rose-100 text-rose-900 border-rose-200",
};

const TAXA_EXTRA_SUFFIX = " (taxa extra)";

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function isTopoPapelariaAdicional(add: PedidoAdicional): boolean {
  const nome = normalizeText(add.nome);
  return nome.includes("papelaria") || nome.includes("topo");
}

function getTaxaExtraInfo(pedido: Pedido): {
  item: PedidoAdicional | null;
  valorJaIncluido: number;
  taxaAtual: number | null;
} {
  const item =
    pedido.adicionais.find((add) =>
      normalizeText(add.nome).includes("(taxa extra)")
    ) ??
    pedido.adicionais.find(isTopoPapelariaAdicional) ??
    null;

  if (!item) return { item: null, valorJaIncluido: 0, taxaAtual: null };

  const isTaxaExtra = normalizeText(item.nome).includes("(taxa extra)");
  const preco = Number(item.preco) || 0;
  const valorJaIncluido =
    item.tipo_cobranca === "fixo"
      ? preco
      : item.tipo_cobranca === "por_kg"
        ? preco * pedido.peso_kg
        : 0;

  return {
    item,
    valorJaIncluido,
    taxaAtual: isTaxaExtra ? preco : null,
  };
}

type TaxaTopoCategoria = "simples" | "luxo";

const TAXA_TOPO_PRESETS: {
  categoria: TaxaTopoCategoria;
  label: string;
  valor: number;
}[] = [
  { categoria: "simples", label: "Topo 3D simples", valor: 30 },
  { categoria: "luxo", label: "Topo 3D luxo", valor: 35 },
];

function getTaxaCategoria(
  item: PedidoAdicional | null
): TaxaTopoCategoria | null {
  if (!item) return null;
  const nome = normalizeText(item.nome);
  if (nome.includes("luxo")) return "luxo";
  if (nome.includes("simples")) return "simples";
  return null;
}

function parseCurrencyInput(raw: string): number {
  const cleaned = raw.replace(/[R$\s]/g, "").trim();
  if (!cleaned) return 0;
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function SalesTab() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>("Todos");
  const [periodFilter, setPeriodFilter] = useState<"mes" | "30d" | "tudo">(
    "mes"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Per-row saving states
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [valorFinalDrafts, setValorFinalDrafts] = useState<
    Record<string, string>
  >({});
  const [savingValorId, setSavingValorId] = useState<string | null>(null);
  const [savedValorId, setSavedValorId] = useState<string | null>(null);
  const [taxaExtraDrafts, setTaxaExtraDrafts] = useState<
    Record<string, string>
  >({});
  const [savingTaxaId, setSavingTaxaId] = useState<string | null>(null);
  const [savedTaxaId, setSavedTaxaId] = useState<string | null>(null);
  const [taxaCategoriaDrafts, setTaxaCategoriaDrafts] = useState<
    Record<string, TaxaTopoCategoria>
  >({});
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function copyToClipboard(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((cur) => (cur === key ? null : cur));
      }, 2500);
    } catch {
      setError("Não foi possível copiar para a área de transferência.");
    }
  }

  function buildOrderSummaryCopy(pedido: Pedido): string {
    const effective = pedido.valor_final ?? pedido.valor_estimado;
    const isDoces = pedido.produto === "Doces Gourmet & Bem-Casados";
    const addList =
      pedido.adicionais.length > 0
        ? pedido.adicionais
            .map((a) =>
              a.tipo_cobranca === "sob_consulta"
                ? `${a.nome} (taxa a combinar)`
                : a.tipo_cobranca === "fixo" && Number(a.preco) > 0
                  ? `${a.nome} (+ ${formatCurrency(Number(a.preco))})`
                  : a.nome
            )
            .join(", ")
        : "Nenhum";

    return [
      `📋 *Resumo do Pedido #${pedido.codigo_pedido} — Delícias da Carla*`,
      `• *Cliente:* ${pedido.cliente_nome}`,
      `• *Entrega/Retirada:* ${pedido.data_entrega || "A combinar"}`,
      isDoces
        ? `• *Itens:* ${pedido.sabor}`
        : `• *Torta:* ${pedido.produto} (${formatWeight(pedido.peso_kg)}) — Massa: ${pedido.massa} — Recheio: ${pedido.sabor} (${pedido.categoria_sabor})`,
      `• *Adicionais:* ${addList}`,
      pedido.observacoes?.trim()
        ? `• *Observações:* ${pedido.observacoes.trim()}`
        : null,
      `• *Valor ${pedido.valor_final !== null ? "Final" : "Estimado"}:* ${formatCurrency(effective)}`,
      pedido.valor_final !== null
        ? `• *Sinal de 50%:* ${formatCurrency(effective / 2)}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");
  }

  function buildClosingCopy(pedido: Pedido): string {
    const effective = pedido.valor_final ?? pedido.valor_estimado;
    const { taxaAtual } = getTaxaExtraInfo(pedido);
    const taxaText =
      taxaAtual !== null
        ? `Consultei o topo de bolo em papelaria e a taxa extra ficou em *${formatCurrency(taxaAtual)}*. `
        : "";
    return `Olá, ${pedido.cliente_nome}! Tudo bem? ${taxaText}Com isso, o valor total do seu pedido (#${pedido.codigo_pedido}) é *${formatCurrency(effective)}* e o sinal de 50% para reservar a data é *${formatCurrency(effective / 2)}*. Assim que realizar o Pix, pode me enviar o comprovante por aqui! Qualquer dúvida, estou à disposição.`;
  }

  function buildDepositReminderCopy(pedido: Pedido): string {
    const effective = pedido.valor_final ?? pedido.valor_estimado;
    const metade = effective / 2;
    return `Olá, ${pedido.cliente_nome}! Tudo bem? Passando para lembrar da sua encomenda (#${pedido.codigo_pedido}) agendada para *${pedido.data_entrega || "amanhã"}* na *Delícias da Carla*.\n\nO valor restante de 50% é de *${formatCurrency(metade)}* (total: ${formatCurrency(effective)}). Assim que realizar o Pix, pode me enviar o comprovante por aqui! Qualquer dúvida, estou à disposição.`;
  }

  async function loadPedidosData() {
    const { data, error: fetchError } = await supabase
      .from("pedidos")
      .select("*")
      .order("criado_em", { ascending: false });

    if (fetchError) {
      return {
        pedidos: [] as Pedido[],
        drafts: {} as Record<string, string>,
        taxaDrafts: {} as Record<string, string>,
        error: `Erro ao carregar pedidos: ${fetchError.message}`,
      };
    }

    const parsed = (data ?? []).map((row) => ({
      ...row,
      peso_kg: Number(row.peso_kg) || 0,
      valor_estimado: Number(row.valor_estimado) || 0,
      valor_final:
        row.valor_final !== null && row.valor_final !== undefined
          ? Number(row.valor_final)
          : null,
      adicionais: Array.isArray(row.adicionais)
        ? (row.adicionais as PedidoAdicional[])
        : [],
    })) as Pedido[];

    const drafts: Record<string, string> = {};
    const taxaDrafts: Record<string, string> = {};
    for (const p of parsed) {
      drafts[p.id] = p.valor_final !== null ? String(p.valor_final) : "";
      const { taxaAtual } = getTaxaExtraInfo(p);
      taxaDrafts[p.id] =
        taxaAtual !== null ? String(taxaAtual).replace(".", ",") : "";
    }

    return {
      pedidos: parsed,
      drafts,
      taxaDrafts,
      error: null as string | null,
    };
  }

  async function fetchPedidos() {
    setLoading(true);
    setError(null);
    const result = await loadPedidosData();
    if (result.error) {
      setError(result.error);
    } else {
      setPedidos(result.pedidos);
      setValorFinalDrafts(result.drafts);
      setTaxaExtraDrafts(result.taxaDrafts);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    loadPedidosData().then((result) => {
      if (!active) return;
      if (result.error) {
        setError(result.error);
      } else {
        setPedidos(result.pedidos);
        setValorFinalDrafts(result.drafts);
        setTaxaExtraDrafts(result.taxaDrafts);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // Orders filtered by selected period for KPI cards
  const periodPedidos = useMemo(() => {
    if (periodFilter === "tudo") return pedidos;
    const now = new Date();
    if (periodFilter === "mes") {
      const month = now.getMonth();
      const year = now.getFullYear();
      return pedidos.filter((p) => {
        const d = new Date(p.criado_em);
        return d.getMonth() === month && d.getFullYear() === year;
      });
    }
    const cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    return pedidos.filter((p) => new Date(p.criado_em) >= cutoff);
  }, [pedidos, periodFilter]);

  const periodLabel =
    periodFilter === "mes"
      ? "neste mês"
      : periodFilter === "30d"
        ? "nos últimos 30 dias"
        : "no histórico total";

  // Summary metrics
  const metrics = useMemo(() => {
    const validOrders = periodPedidos.filter((p) => p.status !== "Cancelado");
    const faturamentoTotal = validOrders.reduce(
      (acc, p) => acc + (p.valor_final ?? p.valor_estimado),
      0
    );
    const totalPedidos = periodPedidos.length;
    const ticketMedio =
      validOrders.length > 0 ? faturamentoTotal / validOrders.length : 0;
    const pedidosPendentes = periodPedidos.filter(
      (p) => p.status === "Pendente"
    ).length;

    return {
      faturamentoTotal,
      totalPedidos,
      validCount: validOrders.length,
      ticketMedio,
      pedidosPendentes,
    };
  }, [periodPedidos]);

  // Filtered list
  const filteredPedidos = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return periodPedidos.filter((p) => {
      const matchesStatus =
        statusFilter === "Todos" || p.status === statusFilter;
      if (!matchesStatus) return false;
      if (!query) return true;

      return (
        p.cliente_nome.toLowerCase().includes(query) ||
        String(p.codigo_pedido).includes(query) ||
        p.sabor.toLowerCase().includes(query) ||
        p.produto.toLowerCase().includes(query)
      );
    });
  }, [periodPedidos, statusFilter, searchQuery]);

  async function handleStatusChange(id: string, newStatus: StatusPedido) {
    setUpdatingStatusId(id);
    setError(null);

    const { error: updateError } = await supabase
      .from("pedidos")
      .update({ status: newStatus })
      .eq("id", id);

    if (updateError) {
      setError(`Não foi possível atualizar o status: ${updateError.message}`);
    } else {
      setPedidos((prev) =>
        prev.map((p) => (p.id === id ? { ...p, status: newStatus } : p))
      );
    }

    setUpdatingStatusId(null);
  }

  async function handleSaveValorFinal(pedido: Pedido) {
    const raw = (valorFinalDrafts[pedido.id] ?? "").replace(",", ".").trim();
    let parsedValue: number | null = null;

    if (raw !== "") {
      const num = Number(raw);
      if (Number.isNaN(num) || num < 0) {
        setError("Informe um valor final numérico válido (maior ou igual a 0).");
        return;
      }
      parsedValue = Number(num.toFixed(2));
    }

    setSavingValorId(pedido.id);
    setError(null);

    const { error: updateError } = await supabase
      .from("pedidos")
      .update({ valor_final: parsedValue })
      .eq("id", pedido.id);

    if (updateError) {
      setError(`Não foi possível salvar o valor final: ${updateError.message}`);
    } else {
      setPedidos((prev) =>
        prev.map((p) =>
          p.id === pedido.id ? { ...p, valor_final: parsedValue } : p
        )
      );
      setSavedValorId(pedido.id);
      setTimeout(() => {
        setSavedValorId((cur) => (cur === pedido.id ? null : cur));
      }, 2000);
    }

    setSavingValorId(null);
  }

  async function handleSaveTaxaExtra(pedido: Pedido) {
    const taxa = parseCurrencyInput(taxaExtraDrafts[pedido.id] ?? "");
    if (!Number.isFinite(taxa) || taxa <= 0) {
      setError(
        "Informe a taxa extra do topo em papelaria com um valor maior que zero (ex.: 30,00)."
      );
      return;
    }

    const taxaArredondada = Number(taxa.toFixed(2));
    const { item, valorJaIncluido } = getTaxaExtraInfo(pedido);
    const effective = pedido.valor_final ?? pedido.valor_estimado;
    const novoValorFinal = Number(
      (effective - valorJaIncluido + taxaArredondada).toFixed(2)
    );

    const categoria =
      taxaCategoriaDrafts[pedido.id] ?? getTaxaCategoria(item);
    const baseNome = categoria
      ? `Topo 3D ${categoria} em papelaria`
      : item
        ? item.nome.replace(/\s*\(taxa extra\)\s*$/i, "").trim()
        : "Topo de bolo em papelaria";
    const taxaAdicional: PedidoAdicional = {
      nome: `${baseNome}${TAXA_EXTRA_SUFFIX}`,
      preco: taxaArredondada,
      tipo_cobranca: "fixo",
    };
    const adicionais = item
      ? pedido.adicionais.map((add) =>
          add === item ? taxaAdicional : add
        )
      : [...pedido.adicionais, taxaAdicional];
    const temItensSobConsulta = adicionais.some(
      (add) => add.tipo_cobranca === "sob_consulta"
    );

    setSavingTaxaId(pedido.id);
    setError(null);

    const { error: updateError } = await supabase
      .from("pedidos")
      .update({
        adicionais,
        valor_final: novoValorFinal,
        tem_itens_sob_consulta: temItensSobConsulta,
      })
      .eq("id", pedido.id);

    if (updateError) {
      setError(
        `Não foi possível salvar a taxa extra: ${updateError.message}`
      );
    } else {
      setPedidos((prev) =>
        prev.map((p) =>
          p.id === pedido.id
            ? {
                ...p,
                adicionais,
                valor_final: novoValorFinal,
                tem_itens_sob_consulta: temItensSobConsulta,
              }
            : p
        )
      );
      setValorFinalDrafts((prev) => ({
        ...prev,
        [pedido.id]: String(novoValorFinal),
      }));
      setSavedTaxaId(pedido.id);
      setTimeout(() => {
        setSavedTaxaId((cur) => (cur === pedido.id ? null : cur));
      }, 2000);
    }

    setSavingTaxaId(null);
  }

  async function handleDeletePedido(pedido: Pedido) {
    const confirmed = window.confirm(
      `Tem certeza que deseja excluir o pedido #${pedido.codigo_pedido} de ${pedido.cliente_nome}? Esta ação não pode ser desfeita.`
    );
    if (!confirmed) return;

    setDeletingId(pedido.id);
    setError(null);

    const { error: deleteError } = await supabase
      .from("pedidos")
      .delete()
      .eq("id", pedido.id);

    if (deleteError) {
      setError(`Não foi possível excluir o pedido: ${deleteError.message}`);
    } else {
      setPedidos((prev) => prev.filter((p) => p.id !== pedido.id));
    }

    setDeletingId(null);
  }

  return (
    <div className="space-y-6">
      {/* Period Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#9B753D]">
          Resumo financeiro ({periodLabel})
        </p>
        <div className="inline-flex rounded-full border border-[#E8DFD1] bg-[#FFFDF9] p-1">
          {(
            [
              { id: "mes", label: "Este mês" },
              { id: "30d", label: "Últimos 30 dias" },
              { id: "tudo", label: "Tudo" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriodFilter(opt.id)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                periodFilter === opt.id
                  ? "bg-[#1A2E4C] text-[#FAF6F0]"
                  : "text-[#4A5B75] hover:text-[#1A2E4C]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#9B753D]">
              Faturamento Total
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFE3CE] text-[#9B753D]">
              <DollarSign className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif text-2xl font-bold text-[#1A2E4C]">
            {formatCurrency(metrics.faturamentoTotal)}
          </p>
          <p className="mt-1 text-xs text-[#4A5B75]">
            {metrics.validCount} pedido(s) ativos (sem cancelados)
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#9B753D]">
              Total de Pedidos
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3ECE1] text-[#1A2E4C]">
              <ShoppingBag className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif text-2xl font-bold text-[#1A2E4C]">
            {metrics.totalPedidos}
          </p>
          <p className="mt-1 text-xs text-[#4A5B75]">
            Registrados {periodLabel}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#9B753D]">
              Ticket Médio
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif text-2xl font-bold text-[#1A2E4C]">
            {formatCurrency(metrics.ticketMedio)}
          </p>
          <p className="mt-1 text-xs text-[#4A5B75]">
            Média por pedido não cancelado
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#9B753D]">
              Pedidos Pendentes
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif text-2xl font-bold text-[#1A2E4C]">
            {metrics.pedidosPendentes}
          </p>
          <p className="mt-1 text-xs text-[#4A5B75]">
            Aguardando confirmação
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {["Todos", ...STATUS_PEDIDO_OPTIONS].map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#1A2E4C] text-[#FAF6F0]"
                    : "bg-[#FAF6F0] text-[#4A5B75] hover:bg-[#EFE3CE]/60 hover:text-[#1A2E4C]"
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9B753D]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por cliente ou #código..."
              className="w-full rounded-xl border border-[#E8DFD1] bg-white py-2 pl-9 pr-3 text-xs text-[#1A2E4C] outline-none transition focus:border-[#C59B5F]"
            />
          </div>

          <button
            type="button"
            onClick={() => void fetchPedidos()}
            title="Atualizar lista"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E8DFD1] bg-white text-[#1A2E4C] transition hover:border-[#C59B5F] hover:bg-[#FAF6F0]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Orders List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-[#E8DFD1] bg-[#FFFDF9] py-16">
          <Loader2 className="h-6 w-6 animate-spin text-[#C59B5F]" />
          <p className="mt-2 text-sm text-[#4A5B75]">Carregando pedidos...</p>
        </div>
      ) : filteredPedidos.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#E8DFD1] bg-[#FFFDF9] p-12 text-center">
          <Receipt className="mx-auto h-8 w-8 text-[#C59B5F]" />
          <h3 className="mt-3 font-serif text-lg font-semibold text-[#1A2E4C]">
            Nenhum pedido encontrado
          </h3>
          <p className="mt-1 text-xs text-[#4A5B75]">
            Ajuste os filtros ou aguarde novas encomendas chegarem pela loja.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPedidos.map((pedido) => {
            const isExpanded = expandedId === pedido.id;
            const effectiveValue = pedido.valor_final ?? pedido.valor_estimado;
            const taxaInfo = getTaxaExtraInfo(pedido);
            const showTaxaExtra =
              pedido.tem_itens_sob_consulta || taxaInfo.item !== null;
            const taxaDraftValue = parseCurrencyInput(
              taxaExtraDrafts[pedido.id] ?? ""
            );
            const taxaPreviewTotal =
              Number.isFinite(taxaDraftValue) && taxaDraftValue > 0
                ? effectiveValue - taxaInfo.valorJaIncluido + taxaDraftValue
                : null;
            const taxaCategoria =
              taxaCategoriaDrafts[pedido.id] ??
              getTaxaCategoria(taxaInfo.item);

            return (
              <div
                key={pedido.id}
                className="overflow-hidden rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] shadow-xs transition hover:border-[#C59B5F]/60"
              >
                {/* Row Summary */}
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-[#1A2E4C] px-2 py-0.5 text-xs font-bold text-[#FAF6F0]">
                        #{pedido.codigo_pedido}
                      </span>
                      <h3 className="truncate font-serif text-lg font-bold text-[#1A2E4C]">
                        {pedido.cliente_nome}
                      </h3>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          STATUS_BADGE_STYLES[pedido.status] ??
                          "bg-slate-100 text-slate-800 border-slate-200"
                        }`}
                      >
                        {pedido.status}
                      </span>
                      {pedido.tem_itens_sob_consulta && (
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                          Itens sob consulta
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4A5B75]">
                      <span className="font-medium text-[#1A2E4C]">
                        {pedido.produto === "Doces Gourmet & Bem-Casados"
                          ? pedido.produto
                          : `${pedido.produto} • ${formatWeight(pedido.peso_kg)}`}
                      </span>
                      <span>
                        {pedido.sabor} ({pedido.categoria_sabor})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-[#C59B5F]" />
                        Entrega: {pedido.data_entrega || "A combinar"}
                      </span>
                    </div>
                  </div>

                  {/* Right controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <p className="text-[11px] font-medium text-[#4A5B75]">
                        {pedido.valor_final !== null
                          ? "Valor final"
                          : "Valor estimado"}
                      </p>
                      <p className="font-serif text-lg font-bold text-[#1A2E4C]">
                        {formatCurrency(effectiveValue)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Alterar status do pedido #${pedido.codigo_pedido}`}
                        value={pedido.status}
                        disabled={updatingStatusId === pedido.id}
                        onChange={(e) =>
                          void handleStatusChange(
                            pedido.id,
                            e.target.value as StatusPedido
                          )
                        }
                        className="rounded-xl border border-[#E8DFD1] bg-white px-2.5 py-2 text-xs font-semibold text-[#1A2E4C] outline-none transition focus:border-[#C59B5F]"
                      >
                        {STATUS_PEDIDO_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : pedido.id)
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E8DFD1] bg-[#FAF6F0] px-3 py-2 text-xs font-semibold text-[#1A2E4C] transition hover:border-[#C59B5F]"
                      >
                        Detalhes
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="border-t border-[#E8DFD1] bg-[#FAF6F0]/70 p-4 sm:p-5">
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                      {/* Order breakdown */}
                      <div className="space-y-3 lg:col-span-7">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#9B753D]">
                          Detalhes completos do pedido
                        </h4>
                        <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                          <div className="rounded-xl bg-white p-3 ring-1 ring-[#E8DFD1]">
                            <dt className="text-[#4A5B75]">Produto e Peso</dt>
                            <dd className="mt-0.5 font-semibold text-[#1A2E4C]">
                              {pedido.produto} — {formatWeight(pedido.peso_kg)}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-white p-3 ring-1 ring-[#E8DFD1]">
                            <dt className="text-[#4A5B75]">Massa</dt>
                            <dd className="mt-0.5 font-semibold text-[#1A2E4C]">
                              {pedido.massa}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-white p-3 ring-1 ring-[#E8DFD1]">
                            <dt className="text-[#4A5B75]">Sabor / Recheio</dt>
                            <dd className="mt-0.5 font-semibold text-[#1A2E4C]">
                              {pedido.sabor} ({pedido.categoria_sabor})
                            </dd>
                          </div>
                          <div className="rounded-xl bg-white p-3 ring-1 ring-[#E8DFD1]">
                            <dt className="text-[#4A5B75]">Cobertura</dt>
                            <dd className="mt-0.5 font-semibold text-[#1A2E4C]">
                              {pedido.cobertura}
                            </dd>
                          </div>
                        </dl>

                        <div className="rounded-xl bg-white p-3 text-xs ring-1 ring-[#E8DFD1]">
                          <p className="font-semibold text-[#4A5B75]">
                            Adicionais
                          </p>
                          {pedido.adicionais.length === 0 ? (
                            <p className="mt-1 text-[#1A2E4C]">
                              Nenhum adicional selecionado.
                            </p>
                          ) : (
                            <ul className="mt-1.5 space-y-1">
                              {pedido.adicionais.map((add, idx) => (
                                <li
                                  key={`${add.nome}-${idx}`}
                                  className="flex items-center justify-between text-[#1A2E4C]"
                                >
                                  <span>• {add.nome}</span>
                                  <span className="font-semibold text-[#9B753D]">
                                    {formatTipoCobrancaBadge(
                                      Number(add.preco) || 0,
                                      add.tipo_cobranca
                                    )}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div className="rounded-xl bg-white p-3 text-xs ring-1 ring-[#E8DFD1]">
                          <p className="font-semibold text-[#4A5B75]">
                            Observações do cliente
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-[#1A2E4C]">
                            {pedido.observacoes?.trim() || "Sem observações."}
                          </p>
                        </div>

                        <p className="text-[11px] text-[#4A5B75]">
                          Registrado em: {formatDateTime(pedido.criado_em)}
                        </p>
                      </div>

                      {/* Final price editor & actions */}
                      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E8DFD1] bg-white p-4 lg:col-span-5">
                        <div className="space-y-3">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-[#9B753D]">
                            Fechamento financeiro
                          </h4>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#4A5B75]">
                              Valor estimado pelo site:
                            </span>
                            <span className="font-semibold text-[#1A2E4C]">
                              {formatCurrency(pedido.valor_estimado)}
                            </span>
                          </div>

                          {showTaxaExtra && (
                            <div className="rounded-xl border border-[#DFC79F] bg-[#FAF6F0] p-3">
                              <label
                                htmlFor={`taxa-extra-${pedido.id}`}
                                className="mb-1 block text-xs font-semibold text-[#1A2E4C]"
                              >
                                Taxa extra do topo em papelaria (R$)
                              </label>
                              <p className="mb-2 text-[11px] leading-relaxed text-[#4A5B75]">
                                Depois de consultar o valor do topo, informe
                                aqui o valor que será repassado ao cliente.
                                Ele entra no total do pedido e no sinal de
                                50%.
                              </p>
                              <div className="mb-2 flex flex-wrap gap-1.5">
                                {TAXA_TOPO_PRESETS.map((preset) => (
                                  <button
                                    key={preset.categoria}
                                    type="button"
                                    aria-pressed={
                                      taxaCategoria === preset.categoria
                                    }
                                    onClick={() => {
                                      setTaxaCategoriaDrafts((prev) => ({
                                        ...prev,
                                        [pedido.id]: preset.categoria,
                                      }));
                                      setTaxaExtraDrafts((prev) => ({
                                        ...prev,
                                        [pedido.id]: String(
                                          preset.valor
                                        ).replace(".", ","),
                                      }));
                                    }}
                                    className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                                      taxaCategoria === preset.categoria
                                        ? "bg-[#1A2E4C] text-[#FAF6F0]"
                                        : "border border-[#DFC79F] bg-white text-[#1A2E4C] hover:border-[#9B753D]"
                                    }`}
                                  >
                                    {preset.label} —{" "}
                                    {formatCurrency(preset.valor)}
                                  </button>
                                ))}
                              </div>
                              <p className="mb-2 text-[11px] text-[#4A5B75]">
                                Valores de referência do repasse. Ajuste no
                                campo abaixo se houver entrega/moto ou outro
                                custo.
                              </p>
                              <div className="flex gap-2">
                                <div className="flex w-full items-center overflow-hidden rounded-xl border border-[#E8DFD1] bg-white focus-within:border-[#C59B5F]">
                                  <span className="pl-3 text-xs font-bold text-[#9B753D]">
                                    R$
                                  </span>
                                  <input
                                    id={`taxa-extra-${pedido.id}`}
                                    type="text"
                                    inputMode="decimal"
                                    autoComplete="off"
                                    value={taxaExtraDrafts[pedido.id] ?? ""}
                                    onChange={(e) =>
                                      setTaxaExtraDrafts((prev) => ({
                                        ...prev,
                                        [pedido.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="Ex.: 30,00"
                                    className="w-full px-2 py-2 text-sm font-semibold tabular-nums text-[#1A2E4C] outline-none"
                                  />
                                </div>
                                <button
                                  type="button"
                                  disabled={savingTaxaId === pedido.id}
                                  onClick={() =>
                                    void handleSaveTaxaExtra(pedido)
                                  }
                                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#9B753D] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#856232] disabled:opacity-60"
                                >
                                  {savingTaxaId === pedido.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : savedTaxaId === pedido.id ? (
                                    <>
                                      <Check className="h-3.5 w-3.5" />
                                      Salva
                                    </>
                                  ) : taxaInfo.taxaAtual !== null ? (
                                    "Atualizar taxa"
                                  ) : (
                                    "Adicionar taxa"
                                  )}
                                </button>
                              </div>
                              {taxaPreviewTotal !== null && (
                                <p className="mt-2 text-[11px] font-semibold tabular-nums text-[#1A2E4C]">
                                  Total com a taxa:{" "}
                                  {formatCurrency(taxaPreviewTotal)} • Sinal
                                  de 50%:{" "}
                                  {formatCurrency(taxaPreviewTotal / 2)}
                                </p>
                              )}
                            </div>
                          )}

                          <div>
                            <label
                              htmlFor={`valor-final-${pedido.id}`}
                              className="mb-1 block text-xs font-semibold text-[#1A2E4C]"
                            >
                              Valor final acordado (R$)
                            </label>
                            <p className="mb-2 text-[11px] text-[#4A5B75]">
                              Preencha para fechar o valor com adicionais sob
                              consulta ou ajustes. Deixe em branco para usar o
                              valor estimado.
                            </p>
                            <div className="flex gap-2">
                              <input
                                id={`valor-final-${pedido.id}`}
                                type="number"
                                min={0}
                                step="0.01"
                                value={valorFinalDrafts[pedido.id] ?? ""}
                                onChange={(e) =>
                                  setValorFinalDrafts((prev) => ({
                                    ...prev,
                                    [pedido.id]: e.target.value,
                                  }))
                                }
                                placeholder={String(pedido.valor_estimado)}
                                className="w-full rounded-xl border border-[#E8DFD1] bg-[#FAF6F0] px-3 py-2 text-sm font-semibold text-[#1A2E4C] outline-none focus:border-[#C59B5F]"
                              />
                              <button
                                type="button"
                                disabled={savingValorId === pedido.id}
                                onClick={() => void handleSaveValorFinal(pedido)}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#1A2E4C] px-4 py-2 text-xs font-semibold text-[#FAF6F0] transition hover:bg-[#13223A] disabled:opacity-60"
                              >
                                {savingValorId === pedido.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : savedValorId === pedido.id ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                                    Salvo
                                  </>
                                ) : (
                                  "Salvar"
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2 border-t border-[#F3ECE1] pt-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#9B753D]">
                            Atalhos para WhatsApp
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void copyToClipboard(
                                  `resumo-${pedido.id}`,
                                  buildOrderSummaryCopy(pedido)
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8DFD1] bg-[#FAF6F0] px-3 py-1.5 text-xs font-semibold text-[#1A2E4C] transition hover:border-[#C59B5F]"
                            >
                              {copiedKey === `resumo-${pedido.id}` ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  Resumo copiado!
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5 text-[#9B753D]" />
                                  Copiar resumo
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void copyToClipboard(
                                  `fechamento-${pedido.id}`,
                                  buildClosingCopy(pedido)
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C59B5F]/50 bg-[#EFE3CE]/60 px-3 py-1.5 text-xs font-semibold text-[#1A2E4C] transition hover:bg-[#EFE3CE]"
                            >
                              {copiedKey === `fechamento-${pedido.id}` ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  Mensagem copiada!
                                </>
                              ) : (
                                <>
                                  <MessageCircle className="h-3.5 w-3.5 text-[#9B753D]" />
                                  Copiar total + sinal 50%
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void copyToClipboard(
                                  `sinal-${pedido.id}`,
                                  buildDepositReminderCopy(pedido)
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C59B5F]/50 bg-[#EFE3CE]/60 px-3 py-1.5 text-xs font-semibold text-[#1A2E4C] transition hover:bg-[#EFE3CE]"
                            >
                              {copiedKey === `sinal-${pedido.id}` ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  Lembrete copiado!
                                </>
                              ) : (
                                <>
                                  <MessageCircle className="h-3.5 w-3.5 text-[#9B753D]" />
                                  Lembrete 50% restante
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <p className="text-[11px] leading-relaxed text-[#4A5B75]">
                          O pedido fica como <strong>Pendente</strong> até o
                          fechamento. Depois de receber o sinal, altere o
                          status para <strong>Confirmado</strong>.
                        </p>

                        <div className="flex justify-end border-t border-[#F3ECE1] pt-3">
                          <button
                            type="button"
                            disabled={deletingId === pedido.id}
                            onClick={() => void handleDeletePedido(pedido)}
                            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                          >
                            {deletingId === pedido.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            Excluir pedido
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChefHat,
  ExternalLink,
  Heart,
  Layers,
  Loader2,
  MessageCircle,
  RefreshCw,
  Scale,
  Search,
  Sparkles,
  Utensils,
} from "lucide-react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  buildWhatsAppMessage,
  DEFAULT_WHATSAPP_TEMPLATE,
  formatCurrency,
  formatTipoCobrancaBadge,
  formatWeight,
  sanitizePhoneNumber,
} from "@/lib/formatters";
import type {
  Configuracao,
  OpcaoCatalogo,
  PedidoAdicional,
  PedidoInsert,
} from "@/types/database";

const QUICK_WEIGHTS = [1, 1.5, 2, 2.5, 3];

const STEPS = [
  { id: 1, title: "Produto e Peso", short: "Produto", icon: Scale },
  { id: 2, title: "Massa", short: "Massa", icon: Layers },
  { id: 3, title: "Sabor / Recheio", short: "Sabor", icon: Heart },
  { id: 4, title: "Cobertura e Adicionais", short: "Adicionais", icon: Sparkles },
  { id: 5, title: "Finalização", short: "Finalizar", icon: MessageCircle },
] as const;

const SUBCATEGORIA_ORDER = ["Tradicional", "Especial", "Premium"];

function getSubcategoriaOrder(sub: string): number {
  const idx = SUBCATEGORIA_ORDER.findIndex(
    (item) => item.toLowerCase() === sub.toLowerCase()
  );
  return idx === -1 ? 99 : idx;
}

export function OrderWizard() {
  const [catalog, setCatalog] = useState<OpcaoCatalogo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Wizard state
  const [step, setStep] = useState(1);
  const [selectedProdutoId, setSelectedProdutoId] = useState<string>("");
  const [pesoKg, setPesoKg] = useState<number>(1.5);
  const [pesoInput, setPesoInput] = useState<string>("1,5");
  const [selectedMassaId, setSelectedMassaId] = useState<string>("");
  const [selectedSaborId, setSelectedSaborId] = useState<string>("");
  const [saborSearch, setSaborSearch] = useState<string>("");
  const [selectedCoberturaId, setSelectedCoberturaId] = useState<string>("");
  const [selectedAdicionaisIds, setSelectedAdicionaisIds] = useState<string[]>(
    []
  );

  // Customer info
  const [clienteNome, setClienteNome] = useState("");
  const [dataEntrega, setDataEntrega] = useState("");
  const [observacoes, setObservacoes] = useState("");

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<{
    whatsappUrl: string;
    messagePreview: string;
    total: number;
    temSobConsulta: boolean;
  } | null>(null);

  async function loadCatalogData() {
    if (!isSupabaseConfigured) {
      return {
        items: [] as OpcaoCatalogo[],
        error:
          "Configure as variáveis NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no arquivo .env.local para carregar o cardápio.",
      };
    }

    const { data, error } = await supabase
      .from("opcoes_catalogo")
      .select("*")
      .eq("ativo", true)
      .order("ordem", { ascending: true })
      .order("nome", { ascending: true });

    if (error) {
      return {
        items: [] as OpcaoCatalogo[],
        error:
          "Não foi possível carregar o cardápio agora. Verifique sua conexão e tente novamente.",
      };
    }

    const items = (data ?? []).map((item) => ({
      ...item,
      preco: Number(item.preco) || 0,
      ordem: Number(item.ordem) || 0,
    })) as OpcaoCatalogo[];

    return { items, error: null as string | null };
  }

  function applyCatalogResult(result: {
    items: OpcaoCatalogo[];
    error: string | null;
  }) {
    if (result.error) {
      setLoadError(result.error);
      setLoading(false);
      return;
    }

    setCatalog(result.items);
    const produtosList = result.items.filter((i) => i.categoria === "produto");
    const coberturasList = result.items.filter(
      (i) => i.categoria === "cobertura"
    );

    if (produtosList.length > 0) {
      setSelectedProdutoId((prev) => prev || produtosList[0].id);
    }
    if (coberturasList.length > 0) {
      setSelectedCoberturaId((prev) => prev || coberturasList[0].id);
    }
    setLoading(false);
  }

  async function fetchCatalog() {
    setLoading(true);
    setLoadError(null);
    const result = await loadCatalogData();
    applyCatalogResult(result);
  }

  useEffect(() => {
    let active = true;
    loadCatalogData().then((result) => {
      if (active) {
        applyCatalogResult(result);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Categorized items
  const produtos = useMemo(
    () => catalog.filter((i) => i.categoria === "produto"),
    [catalog]
  );
  const massas = useMemo(
    () => catalog.filter((i) => i.categoria === "massa"),
    [catalog]
  );
  const sabores = useMemo(
    () => catalog.filter((i) => i.categoria === "sabor"),
    [catalog]
  );
  const coberturas = useMemo(
    () => catalog.filter((i) => i.categoria === "cobertura"),
    [catalog]
  );
  const adicionais = useMemo(
    () => catalog.filter((i) => i.categoria === "adicional"),
    [catalog]
  );

  // Selected objects
  const selectedProduto = useMemo(
    () => produtos.find((p) => p.id === selectedProdutoId) ?? null,
    [produtos, selectedProdutoId]
  );
  const selectedMassa = useMemo(
    () => massas.find((m) => m.id === selectedMassaId) ?? null,
    [massas, selectedMassaId]
  );
  const selectedSabor = useMemo(
    () => sabores.find((s) => s.id === selectedSaborId) ?? null,
    [sabores, selectedSaborId]
  );
  const selectedCobertura = useMemo(
    () => coberturas.find((c) => c.id === selectedCoberturaId) ?? coberturas[0] ?? null,
    [coberturas, selectedCoberturaId]
  );
  const selectedAdicionais = useMemo(
    () => adicionais.filter((a) => selectedAdicionaisIds.includes(a.id)),
    [adicionais, selectedAdicionaisIds]
  );

  // Grouped flavors by subcategoria
  const groupedSabores = useMemo(() => {
    const query = saborSearch.trim().toLowerCase();
    const filtered = query
      ? sabores.filter(
          (s) =>
            s.nome.toLowerCase().includes(query) ||
            (s.descricao ?? "").toLowerCase().includes(query) ||
            (s.subcategoria ?? "").toLowerCase().includes(query)
        )
      : sabores;

    const map = new Map<string, OpcaoCatalogo[]>();
    for (const item of filtered) {
      const key = item.subcategoria?.trim() || "Tradicional";
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }

    return Array.from(map.entries()).sort(
      ([a], [b]) => getSubcategoriaOrder(a) - getSubcategoriaOrder(b)
    );
  }, [sabores, saborSearch]);

  // Price calculation
  const pricing = useMemo(() => {
    const validWeight = pesoKg >= 1 ? pesoKg : 1;

    const baseSabor = selectedSabor
      ? selectedSabor.tipo_cobranca === "por_kg"
        ? selectedSabor.preco * validWeight
        : selectedSabor.tipo_cobranca === "fixo"
          ? selectedSabor.preco
          : 0
      : 0;

    const extraProduto = selectedProduto
      ? selectedProduto.tipo_cobranca === "fixo"
        ? selectedProduto.preco
        : selectedProduto.tipo_cobranca === "por_kg"
          ? selectedProduto.preco * validWeight
          : 0
      : 0;

    const extraMassa = selectedMassa
      ? selectedMassa.tipo_cobranca === "fixo"
        ? selectedMassa.preco
        : selectedMassa.tipo_cobranca === "por_kg"
          ? selectedMassa.preco * validWeight
          : 0
      : 0;

    const extraCobertura = selectedCobertura
      ? selectedCobertura.tipo_cobranca === "fixo"
        ? selectedCobertura.preco
        : selectedCobertura.tipo_cobranca === "por_kg"
          ? selectedCobertura.preco * validWeight
          : 0
      : 0;

    let extraAdicionais = 0;
    let temItensSobConsulta = false;

    for (const add of selectedAdicionais) {
      if (add.tipo_cobranca === "fixo") {
        extraAdicionais += add.preco;
      } else if (add.tipo_cobranca === "por_kg") {
        extraAdicionais += add.preco * validWeight;
      } else if (add.tipo_cobranca === "sob_consulta") {
        temItensSobConsulta = true;
      }
    }

    if (
      selectedProduto?.tipo_cobranca === "sob_consulta" ||
      selectedMassa?.tipo_cobranca === "sob_consulta" ||
      selectedSabor?.tipo_cobranca === "sob_consulta" ||
      selectedCobertura?.tipo_cobranca === "sob_consulta"
    ) {
      temItensSobConsulta = true;
    }

    const total =
      baseSabor + extraProduto + extraMassa + extraCobertura + extraAdicionais;

    return {
      baseSabor,
      extraAdicionais,
      total,
      temItensSobConsulta,
    };
  }, [
    pesoKg,
    selectedProduto,
    selectedMassa,
    selectedSabor,
    selectedCobertura,
    selectedAdicionais,
  ]);

  const isWeightValid = Number.isFinite(pesoKg) && pesoKg >= 1;

  function canAdvanceFromStep(currentStep: number): boolean {
    switch (currentStep) {
      case 1:
        return Boolean(selectedProduto) && isWeightValid;
      case 2:
        return Boolean(selectedMassa);
      case 3:
        return Boolean(selectedSabor);
      case 4:
        return true;
      case 5:
        return Boolean(clienteNome.trim()) && Boolean(dataEntrega.trim());
      default:
        return false;
    }
  }

  function handleQuickWeight(w: number) {
    setPesoKg(w);
    setPesoInput(String(w).replace(".", ","));
  }

  function handleCustomWeightChange(raw: string) {
    setPesoInput(raw);
    const normalized = raw.replace(",", ".").trim();
    const parsed = parseFloat(normalized);
    if (!Number.isNaN(parsed)) {
      setPesoKg(parsed);
    } else {
      setPesoKg(0);
    }
  }

  function toggleAdicional(id: string) {
    setSelectedAdicionaisIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function goToStep(nextStep: number) {
    setStep(nextStep);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function resetWizard() {
    setCompletedOrder(null);
    setSubmitError(null);
    setStep(1);
    setPesoKg(1.5);
    setPesoInput("1,5");
    setSelectedMassaId("");
    setSelectedSaborId("");
    setSelectedAdicionaisIds([]);
    setClienteNome("");
    setDataEntrega("");
    setObservacoes("");
    setSaborSearch("");
    if (produtos.length > 0) setSelectedProdutoId(produtos[0].id);
    if (coberturas.length > 0) setSelectedCoberturaId(coberturas[0].id);
  }

  async function handleFinishOrder(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (!selectedProduto || !selectedMassa || !selectedSabor || !isWeightValid) {
      setSubmitError(
        "Complete todas as etapas obrigatórias antes de enviar o pedido."
      );
      return;
    }

    if (!clienteNome.trim()) {
      setSubmitError("Informe seu nome para registrarmos a encomenda.");
      return;
    }

    if (!dataEntrega.trim()) {
      setSubmitError(
        "Informe a data e horário desejados para a entrega ou retirada."
      );
      return;
    }

    setSubmitting(true);

    try {
      const adicionaisPayload: PedidoAdicional[] = selectedAdicionais.map(
        (item) => ({
          nome: item.nome,
          preco: item.preco,
          tipo_cobranca: item.tipo_cobranca,
        })
      );

      const coberturaNome =
        selectedCobertura?.nome ??
        "Chantilly com acabamento artesanal e recheio generoso (Incluso)";

      const categoriaSabor = selectedSabor.subcategoria?.trim() || "Tradicional";

      const orderInsert: PedidoInsert = {
        cliente_nome: clienteNome.trim(),
        data_entrega: dataEntrega.trim(),
        produto: selectedProduto.nome,
        peso_kg: Number(pesoKg.toFixed(2)),
        massa: selectedMassa.nome,
        sabor: selectedSabor.nome,
        categoria_sabor: categoriaSabor,
        cobertura: coberturaNome,
        adicionais: adicionaisPayload,
        observacoes: observacoes.trim(),
        valor_estimado: Number(pricing.total.toFixed(2)),
        tem_itens_sob_consulta: pricing.temItensSobConsulta,
        status: "Pendente",
      };

      const { error: insertError } = await supabase
        .from("pedidos")
        .insert(orderInsert);

      if (insertError) {
        throw new Error(
          `Erro ao salvar pedido: ${insertError.message}`
        );
      }

      const { data: configsData } = await supabase
        .from("configuracoes")
        .select("chave, valor")
        .in("chave", ["whatsapp_numero", "mensagem_padrao"]);

      const configs = (configsData ?? []) as Pick<
        Configuracao,
        "chave" | "valor"
      >[];
      const whatsappNumeroRaw =
        configs.find((c) => c.chave === "whatsapp_numero")?.valor ?? "";
      const mensagemPadrao =
        configs.find((c) => c.chave === "mensagem_padrao")?.valor ??
        DEFAULT_WHATSAPP_TEMPLATE;

      const phone = sanitizePhoneNumber(whatsappNumeroRaw);
      const message = buildWhatsAppMessage(mensagemPadrao, {
        cliente: clienteNome.trim(),
        dataEntrega: dataEntrega.trim(),
        produto: selectedProduto.nome,
        pesoKg: Number(pesoKg.toFixed(2)),
        massa: selectedMassa.nome,
        sabor: selectedSabor.nome,
        categoriaSabor,
        cobertura: coberturaNome,
        adicionais: adicionaisPayload,
        observacoes: observacoes.trim(),
        valorEstimado: Number(pricing.total.toFixed(2)),
        temItensSobConsulta: pricing.temItensSobConsulta,
      });

      const whatsappUrl = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
        : `https://wa.me/?text=${encodeURIComponent(message)}`;

      setCompletedOrder({
        whatsappUrl,
        messagePreview: message,
        total: pricing.total,
        temSobConsulta: pricing.temItensSobConsulta,
      });

      window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Não foi possível finalizar seu pedido. Tente novamente.";
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  // Loading state
  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-4xl flex-col items-center justify-center px-4 py-16 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFFDF9] shadow-sm ring-1 ring-[#E8DFD1]">
          <Loader2 className="h-6 w-6 animate-spin text-[#C59B5F]" />
        </div>
        <h2 className="font-serif text-xl font-semibold text-[#1A2E4C]">
          Preparando o cardápio artesanal...
        </h2>
        <p className="mt-1 text-sm text-[#4A5B75]">
          Buscando massas, recheios e opções disponíveis.
        </p>
      </div>
    );
  }

  // Error state
  if (loadError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-3xl border border-[#E8DFD1] bg-[#FFFDF9] p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="font-serif text-xl font-semibold text-[#1A2E4C]">
            Cardápio indisponível no momento
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#4A5B75]">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => void fetchCatalog()}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#1A2E4C] px-5 py-2.5 text-sm font-semibold text-[#FAF6F0] transition hover:bg-[#13223A]"
          >
            <RefreshCw className="h-4 w-4" />
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  // Completed order screen
  if (completedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
        <div className="rounded-3xl border border-[#E8DFD1] bg-[#FFFDF9] p-6 shadow-sm sm:p-10">
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-4 ring-emerald-50/70">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <span className="rounded-full bg-[#EFE3CE] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#9B753D]">
              Encomenda Registrada
            </span>
            <h1 className="mt-3 font-serif text-2xl font-bold text-[#1A2E4C] sm:text-3xl">
              Pedido enviado com sucesso!
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-[#4A5B75]">
              Seu pedido já foi registrado na nossa agenda. Caso o WhatsApp não
              tenha aberto automaticamente, clique no botão abaixo para enviar a
              mensagem pronta para a Carla.
            </p>
          </div>

          <div className="mt-6 rounded-2xl border border-[#E8DFD1] bg-[#FAF6F0] p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#9B753D]">
              Prévia da mensagem para o WhatsApp
            </p>
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#1A2E4C] sm:text-sm">
              {completedOrder.messagePreview}
            </pre>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <a
              href={completedOrder.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#1A2E4C] px-6 py-3.5 text-sm font-semibold text-[#FAF6F0] shadow-sm transition hover:bg-[#13223A]"
            >
              <MessageCircle className="h-4 w-4 text-[#C59B5F]" />
              Abrir WhatsApp agora
              <ExternalLink className="h-3.5 w-3.5 opacity-80" />
            </a>
            <button
              type="button"
              onClick={resetWizard}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E8DFD1] bg-white px-5 py-3.5 text-sm font-semibold text-[#1A2E4C] transition hover:border-[#C59B5F] hover:bg-[#FAF6F0]"
            >
              Montar outro pedido
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-32 pt-6 sm:px-6 sm:pt-10 lg:pb-16">
      {/* Hero Intro */}
      <section className="mb-8 text-center lg:text-left">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#C59B5F]/35 bg-[#FFFDF9] px-3.5 py-1 text-xs font-semibold text-[#9B753D] shadow-xs">
          <ChefHat className="h-3.5 w-3.5 text-[#C59B5F]" />
          Feito artesanalmente sob encomenda
        </div>
        <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight text-[#1A2E4C] sm:text-4xl">
          Monte seu bolo ou torta do seu jeito
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4A5B75] sm:text-base lg:mx-0 mx-auto">
          Escolha o peso, a massa, o recheio e os adicionais em 5 passos
          simples. Você acompanha o valor estimado em tempo real e finaliza
          direto no nosso WhatsApp.
        </p>
      </section>

      {/* Progress Stepper */}
      <nav aria-label="Etapas do pedido" className="mb-8">
        <ol className="grid grid-cols-5 gap-2 sm:gap-3">
          {STEPS.map((item) => {
            const Icon = item.icon;
            const isActive = step === item.id;
            const isCompleted = step > item.id;
            const isClickable = item.id < step;

            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={!isClickable}
                  onClick={() => isClickable && goToStep(item.id)}
                  className={`group flex w-full flex-col items-center rounded-2xl border px-2 py-2.5 text-center transition sm:flex-row sm:gap-2.5 sm:px-3.5 sm:py-3 sm:text-left ${
                    isActive
                      ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0] shadow-sm"
                      : isCompleted
                        ? "border-[#C59B5F]/50 bg-[#FFFDF9] text-[#1A2E4C] hover:border-[#C59B5F] cursor-pointer"
                        : "border-[#E8DFD1] bg-[#FFFDF9]/60 text-[#4A5B75]/75 cursor-default"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      isActive
                        ? "bg-[#C59B5F] text-[#1A2E4C]"
                        : isCompleted
                          ? "bg-[#EFE3CE] text-[#9B753D]"
                          : "bg-[#F3ECE1] text-[#4A5B75]"
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Icon className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="mt-1 sm:mt-0 min-w-0">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider opacity-75">
                      Passo {item.id}
                    </span>
                    <span className="block truncate text-xs font-semibold sm:text-[13px]">
                      {item.short}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Main Content + Live Summary */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Active Step */}
        <div className="lg:col-span-8">
          <div className="rounded-3xl border border-[#E8DFD1] bg-[#FFFDF9] p-5 shadow-sm sm:p-8">
            {/* STEP 1: Produto e Peso */}
            {step === 1 && (
              <div className="space-y-8">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-[#1A2E4C]">
                    1. Escolha o produto e o peso
                  </h2>
                  <p className="mt-1 text-sm text-[#4A5B75]">
                    Selecione o formato desejado e o peso ideal para a sua
                    comemoração.
                  </p>
                </div>

                {/* Produto */}
                <div>
                  <label className="mb-3 block text-xs font-bold uppercase tracking-wider text-[#9B753D]">
                    Tipo de Produto
                  </label>
                  {produtos.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-[#E8DFD1] p-4 text-sm text-[#4A5B75]">
                      Nenhum produto ativo encontrado no cardápio.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {produtos.map((produto) => {
                        const selected = selectedProdutoId === produto.id;
                        return (
                          <button
                            key={produto.id}
                            type="button"
                            onClick={() => setSelectedProdutoId(produto.id)}
                            className={`relative flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                              selected
                                ? "border-[#1A2E4C] bg-[#FAF6F0] ring-2 ring-[#1A2E4C]/15"
                                : "border-[#E8DFD1] bg-white hover:border-[#C59B5F]"
                            }`}
                          >
                            <div className="flex w-full items-start justify-between gap-2">
                              <span className="font-serif text-lg font-semibold text-[#1A2E4C]">
                                {produto.nome}
                              </span>
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                  selected
                                    ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                                    : "border-[#D4C7B4]"
                                }`}
                              >
                                {selected && <Check className="h-3 w-3" />}
                              </span>
                            </div>
                            {produto.descricao && (
                              <p className="mt-1.5 text-xs leading-relaxed text-[#4A5B75]">
                                {produto.descricao}
                              </p>
                            )}
                            {produto.preco > 0 &&
                              produto.tipo_cobranca !== "incluso" && (
                                <span className="mt-3 inline-flex rounded-full bg-[#EFE3CE] px-2.5 py-0.5 text-xs font-semibold text-[#9B753D]">
                                  {formatTipoCobrancaBadge(
                                    produto.preco,
                                    produto.tipo_cobranca
                                  )}
                                </span>
                              )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Peso */}
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="peso-custom"
                      className="text-xs font-bold uppercase tracking-wider text-[#9B753D]"
                    >
                      Peso desejado (mínimo 1 kg)
                    </label>
                    {isWeightValid && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F3ECE1] px-2.5 py-0.5 text-xs font-medium text-[#1A2E4C]">
                        <Utensils className="h-3 w-3 text-[#C59B5F]" />
                        Rende aprox. {Math.round(pesoKg * 10)} fatias
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {QUICK_WEIGHTS.map((w) => {
                      const active = pesoKg === w;
                      return (
                        <button
                          key={w}
                          type="button"
                          onClick={() => handleQuickWeight(w)}
                          className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                            active
                              ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0] shadow-xs"
                              : "border-[#E8DFD1] bg-white text-[#1A2E4C] hover:border-[#C59B5F] hover:bg-[#FAF6F0]"
                          }`}
                        >
                          {formatWeight(w)}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex flex-col gap-1.5 sm:max-w-xs">
                    <span className="text-xs font-medium text-[#4A5B75]">
                      Ou digite outro peso em kg:
                    </span>
                    <div className="relative">
                      <input
                        id="peso-custom"
                        type="number"
                        min={1}
                        step={0.1}
                        value={pesoInput.replace(",", ".")}
                        onChange={(e) => handleCustomWeightChange(e.target.value)}
                        placeholder="Ex.: 2.5"
                        className="w-full rounded-xl border border-[#E8DFD1] bg-white px-4 py-2.5 pr-12 text-sm font-semibold text-[#1A2E4C] outline-none transition focus:border-[#C59B5F] focus:ring-2 focus:ring-[#C59B5F]/20"
                      />
                      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#9B753D]">
                        kg
                      </span>
                    </div>
                    {!isWeightValid && (
                      <p className="text-xs font-medium text-rose-600">
                        O peso mínimo para encomendas é de 1 kg.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: Massa */}
            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-[#1A2E4C]">
                    2. Escolha a massa
                  </h2>
                  <p className="mt-1 text-sm text-[#4A5B75]">
                    Massas fofinhas, úmidas e preparadas fresquinhas para cada
                    pedido.
                  </p>
                </div>

                {massas.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-[#E8DFD1] p-4 text-sm text-[#4A5B75]">
                    Nenhuma massa ativa encontrada no cardápio.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {massas.map((massa) => {
                      const selected = selectedMassaId === massa.id;
                      return (
                        <button
                          key={massa.id}
                          type="button"
                          onClick={() => setSelectedMassaId(massa.id)}
                          className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                            selected
                              ? "border-[#1A2E4C] bg-[#FAF6F0] ring-2 ring-[#1A2E4C]/15"
                              : "border-[#E8DFD1] bg-white hover:border-[#C59B5F]"
                          }`}
                        >
                          <div className="flex w-full items-start justify-between gap-2">
                            <span className="font-serif text-lg font-semibold text-[#1A2E4C]">
                              {massa.nome}
                            </span>
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                selected
                                  ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                                  : "border-[#D4C7B4]"
                              }`}
                            >
                              {selected && <Check className="h-3 w-3" />}
                            </span>
                          </div>
                          {massa.descricao && (
                            <p className="mt-1.5 text-xs leading-relaxed text-[#4A5B75]">
                              {massa.descricao}
                            </p>
                          )}
                          <span className="mt-3 inline-flex rounded-full bg-[#EFE3CE]/80 px-2.5 py-0.5 text-xs font-semibold text-[#9B753D]">
                            {formatTipoCobrancaBadge(
                              massa.preco,
                              massa.tipo_cobranca
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* STEP 3: Sabor / Recheio */}
            {step === 3 && (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h2 className="font-serif text-2xl font-bold text-[#1A2E4C]">
                      3. Escolha o sabor do recheio
                    </h2>
                    <p className="mt-1 text-sm text-[#4A5B75]">
                      Os valores são calculados automaticamente para{" "}
                      <strong className="text-[#1A2E4C]">
                        {formatWeight(pesoKg)}
                      </strong>
                      .
                    </p>
                  </div>

                  {sabores.length > 5 && (
                    <div className="relative sm:w-60">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9B753D]" />
                      <input
                        type="text"
                        value={saborSearch}
                        onChange={(e) => setSaborSearch(e.target.value)}
                        placeholder="Buscar sabor..."
                        className="w-full rounded-xl border border-[#E8DFD1] bg-white py-2 pl-9 pr-3 text-sm text-[#1A2E4C] outline-none transition focus:border-[#C59B5F]"
                      />
                    </div>
                  )}
                </div>

                {groupedSabores.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-[#E8DFD1] p-6 text-center text-sm text-[#4A5B75]">
                    Nenhum sabor encontrado para essa busca.
                  </p>
                ) : (
                  <div className="space-y-7">
                    {groupedSabores.map(([subcategoria, items]) => {
                      const samplePrice = items[0]?.preco ?? 0;
                      const sampleType = items[0]?.tipo_cobranca ?? "por_kg";
                      return (
                        <div key={subcategoria}>
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DFD1] pb-2">
                            <h3 className="font-serif text-lg font-bold text-[#1A2E4C]">
                              Linha {subcategoria}
                            </h3>
                            <span className="rounded-full bg-[#EFE3CE] px-3 py-0.5 text-xs font-bold text-[#9B753D]">
                              {formatTipoCobrancaBadge(samplePrice, sampleType)}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {items.map((sabor) => {
                              const selected = selectedSaborId === sabor.id;
                              const subtotalForWeight =
                                sabor.tipo_cobranca === "por_kg"
                                  ? sabor.preco * pesoKg
                                  : sabor.preco;

                              return (
                                <button
                                  key={sabor.id}
                                  type="button"
                                  onClick={() => setSelectedSaborId(sabor.id)}
                                  className={`flex flex-col items-start justify-between rounded-2xl border p-4 text-left transition ${
                                    selected
                                      ? "border-[#1A2E4C] bg-[#FAF6F0] ring-2 ring-[#1A2E4C]/15"
                                      : "border-[#E8DFD1] bg-white hover:border-[#C59B5F]"
                                  }`}
                                >
                                  <div className="w-full">
                                    <div className="flex items-start justify-between gap-2">
                                      <span className="font-semibold text-[#1A2E4C]">
                                        {sabor.nome}
                                      </span>
                                      <span
                                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                          selected
                                            ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                                            : "border-[#D4C7B4]"
                                        }`}
                                      >
                                        {selected && (
                                          <Check className="h-3 w-3" />
                                        )}
                                      </span>
                                    </div>
                                    {sabor.descricao && (
                                      <p className="mt-1 text-xs leading-relaxed text-[#4A5B75]">
                                        {sabor.descricao}
                                      </p>
                                    )}
                                  </div>

                                  <div className="mt-3 flex w-full items-center justify-between border-t border-[#F3ECE1] pt-2.5 text-xs">
                                    <span className="text-[#4A5B75]">
                                      {formatTipoCobrancaBadge(
                                        sabor.preco,
                                        sabor.tipo_cobranca
                                      )}
                                    </span>
                                    {sabor.tipo_cobranca !== "sob_consulta" && (
                                      <span className="font-bold text-[#1A2E4C]">
                                        {formatCurrency(subtotalForWeight)}
                                      </span>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* STEP 4: Cobertura e Adicionais */}
            {step === 4 && (
              <div className="space-y-8">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-[#1A2E4C]">
                    4. Cobertura e adicionais
                  </h2>
                  <p className="mt-1 text-sm text-[#4A5B75]">
                    Confira o acabamento incluso e personalize com adicionais
                    especiais, se desejar.
                  </p>
                </div>

                {/* Cobertura Inclusa */}
                <div className="rounded-2xl border border-[#C59B5F]/45 bg-gradient-to-br from-[#FAF6F0] to-[#FFFDF9] p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFE3CE] text-[#9B753D]">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif text-lg font-semibold text-[#1A2E4C]">
                          Cobertura Padrão Inclusa
                        </h3>
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-emerald-800">
                          Incluso
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#4A5B75] sm:text-sm">
                        Cobertura de chantilly cremoso, acabamento artesanal e
                        recheio generoso já estão inclusos no valor do seu
                        pedido.
                      </p>

                      {coberturas.length > 0 && (
                        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {coberturas.map((cob) => {
                            const selected =
                              (selectedCobertura?.id ?? "") === cob.id;
                            return (
                              <button
                                key={cob.id}
                                type="button"
                                onClick={() => setSelectedCoberturaId(cob.id)}
                                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                                  selected
                                    ? "border-[#1A2E4C] bg-white font-semibold text-[#1A2E4C] shadow-xs"
                                    : "border-[#E8DFD1] bg-white/70 text-[#4A5B75] hover:border-[#C59B5F]"
                                }`}
                              >
                                <div>
                                  <p className="font-semibold text-[#1A2E4C]">
                                    {cob.nome}
                                  </p>
                                  {cob.descricao && (
                                    <p className="mt-0.5 text-[11px] text-[#4A5B75]">
                                      {cob.descricao}
                                    </p>
                                  )}
                                </div>
                                <span className="ml-2 shrink-0 rounded-full bg-[#EFE3CE] px-2 py-0.5 text-[10px] font-bold text-[#9B753D]">
                                  {formatTipoCobrancaBadge(
                                    cob.preco,
                                    cob.tipo_cobranca
                                  )}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Adicionais opcionais */}
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#9B753D]">
                      Adicionais Opcionais
                    </label>
                    <span className="text-xs text-[#4A5B75]">
                      {selectedAdicionaisIds.length} selecionado(s)
                    </span>
                  </div>

                  {adicionais.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-[#E8DFD1] p-4 text-sm text-[#4A5B75]">
                      Nenhum adicional cadastrado no momento. Você pode avançar
                      para a finalização.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {adicionais.map((add) => {
                        const checked = selectedAdicionaisIds.includes(add.id);
                        const isSobConsulta =
                          add.tipo_cobranca === "sob_consulta";

                        return (
                          <button
                            key={add.id}
                            type="button"
                            onClick={() => toggleAdicional(add.id)}
                            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition ${
                              checked
                                ? "border-[#1A2E4C] bg-[#FAF6F0] ring-2 ring-[#1A2E4C]/15"
                                : "border-[#E8DFD1] bg-white hover:border-[#C59B5F]"
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <span
                                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                                  checked
                                    ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                                    : "border-[#D4C7B4] bg-white"
                                }`}
                              >
                                {checked && <Check className="h-3.5 w-3.5" />}
                              </span>
                              <div>
                                <p className="text-sm font-semibold text-[#1A2E4C]">
                                  {add.nome}
                                </p>
                                {add.descricao && (
                                  <p className="mt-0.5 text-xs leading-relaxed text-[#4A5B75]">
                                    {add.descricao}
                                  </p>
                                )}
                                <span
                                  className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    isSobConsulta
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-[#EFE3CE] text-[#9B753D]"
                                  }`}
                                >
                                  {isSobConsulta
                                    ? "Taxa a combinar"
                                    : formatTipoCobrancaBadge(
                                        add.preco,
                                        add.tipo_cobranca
                                      )}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 5: Finalização e WhatsApp */}
            {step === 5 && (
              <form onSubmit={handleFinishOrder} className="space-y-6">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-[#1A2E4C]">
                    5. Seus dados e envio para o WhatsApp
                  </h2>
                  <p className="mt-1 text-sm text-[#4A5B75]">
                    Preencha seus dados abaixo para registrar o pedido e abrir a
                    conversa com a mensagem pronta.
                  </p>
                </div>

                {/* Antecedência notice */}
                <div className="flex items-start gap-3 rounded-2xl border border-[#C59B5F]/40 bg-[#FAF6F0] p-4">
                  <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-[#C59B5F]" />
                  <p className="text-xs leading-relaxed text-[#1A2E4C] sm:text-sm">
                    <strong>Importante:</strong> Nossos bolos e tortas são
                    produzidos sob encomenda. Recomendamos agendar com{" "}
                    <strong>antecedência</strong> para garantirmos a
                    disponibilidade na sua data.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="cliente_nome"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]"
                    >
                      Seu nome *
                    </label>
                    <input
                      id="cliente_nome"
                      type="text"
                      required
                      value={clienteNome}
                      onChange={(e) => setClienteNome(e.target.value)}
                      placeholder="Ex.: Maria Oliveira"
                      className="w-full rounded-xl border border-[#E8DFD1] bg-white px-4 py-3 text-sm text-[#1A2E4C] outline-none transition focus:border-[#C59B5F] focus:ring-2 focus:ring-[#C59B5F]/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="data_entrega"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]"
                    >
                      Data e horário desejados *
                    </label>
                    <input
                      id="data_entrega"
                      type="text"
                      required
                      value={dataEntrega}
                      onChange={(e) => setDataEntrega(e.target.value)}
                      placeholder="Ex.: Sábado, 14/06 às 16h"
                      className="w-full rounded-xl border border-[#E8DFD1] bg-white px-4 py-3 text-sm text-[#1A2E4C] outline-none transition focus:border-[#C59B5F] focus:ring-2 focus:ring-[#C59B5F]/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="observacoes"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]"
                  >
                    Observações (cores, tema, escrita no bolo, restrições)
                  </label>
                  <textarea
                    id="observacoes"
                    rows={4}
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    placeholder="Ex.: Tema floral em tons de rosa e dourado, escrever 'Parabéns Ana!'..."
                    className="w-full rounded-xl border border-[#E8DFD1] bg-white px-4 py-3 text-sm text-[#1A2E4C] outline-none transition focus:border-[#C59B5F] focus:ring-2 focus:ring-[#C59B5F]/20"
                  />
                </div>

                {submitError && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="flex flex-col-reverse gap-3 border-t border-[#E8DFD1] pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    onClick={() => goToStep(4)}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E8DFD1] bg-white px-5 py-3.5 text-sm font-semibold text-[#1A2E4C] transition hover:border-[#C59B5F] hover:bg-[#FAF6F0]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Voltar
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#1A2E4C] px-7 py-3.5 text-sm font-semibold text-[#FAF6F0] shadow-md transition hover:bg-[#13223A] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-[#C59B5F]" />
                        Registrando pedido...
                      </>
                    ) : (
                      <>
                        <MessageCircle className="h-4 w-4 text-[#C59B5F]" />
                        Enviar Pedido para o WhatsApp
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Navigation buttons for steps 1..4 */}
            {step < 5 && (
              <div className="mt-8 flex items-center justify-between gap-3 border-t border-[#E8DFD1] pt-6">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={() => goToStep(step - 1)}
                    className="inline-flex items-center gap-2 rounded-2xl border border-[#E8DFD1] bg-white px-5 py-3 text-sm font-semibold text-[#1A2E4C] transition hover:border-[#C59B5F] hover:bg-[#FAF6F0]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Voltar
                  </button>
                ) : (
                  <div />
                )}

                <button
                  type="button"
                  disabled={!canAdvanceFromStep(step)}
                  onClick={() => goToStep(step + 1)}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#1A2E4C] px-6 py-3 text-sm font-semibold text-[#FAF6F0] shadow-sm transition hover:bg-[#13223A] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Próximo passo
                  <ArrowRight className="h-4 w-4 text-[#C59B5F]" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live Summary Card */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="rounded-3xl border border-[#E8DFD1] bg-[#FFFDF9] p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#E8DFD1] pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#9B753D]">
                  Resumo em tempo real
                </p>
                <h3 className="font-serif text-xl font-bold text-[#1A2E4C]">
                  Seu Pedido
                </h3>
              </div>
              <span className="rounded-full bg-[#FAF6F0] px-3 py-1 text-xs font-semibold text-[#1A2E4C] ring-1 ring-[#E8DFD1]">
                {isWeightValid ? formatWeight(pesoKg) : "—"}
              </span>
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-[#4A5B75]">Produto</dt>
                <dd className="text-right font-semibold text-[#1A2E4C]">
                  {selectedProduto?.nome ?? "A escolher"}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3">
                <dt className="text-[#4A5B75]">Massa</dt>
                <dd className="text-right font-semibold text-[#1A2E4C]">
                  {selectedMassa?.nome ?? "A escolher"}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3">
                <dt className="text-[#4A5B75]">Sabor</dt>
                <dd className="text-right font-semibold text-[#1A2E4C]">
                  {selectedSabor ? (
                    <>
                      <span>{selectedSabor.nome}</span>
                      <span className="block text-[11px] font-medium text-[#9B753D]">
                        {selectedSabor.subcategoria || "Tradicional"} •{" "}
                        {formatTipoCobrancaBadge(
                          selectedSabor.preco,
                          selectedSabor.tipo_cobranca
                        )}
                      </span>
                    </>
                  ) : (
                    "A escolher"
                  )}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3">
                <dt className="text-[#4A5B75]">Cobertura</dt>
                <dd className="text-right font-semibold text-[#1A2E4C]">
                  {selectedCobertura?.nome ?? "Chantilly artesanal (Incluso)"}
                </dd>
              </div>

              {selectedAdicionais.length > 0 && (
                <div className="border-t border-[#F3ECE1] pt-3">
                  <dt className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#9B753D]">
                    Adicionais
                  </dt>
                  <dd className="space-y-1.5">
                    {selectedAdicionais.map((add) => (
                      <div
                        key={add.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-[#1A2E4C]">{add.nome}</span>
                        <span
                          className={`shrink-0 font-semibold ${
                            add.tipo_cobranca === "sob_consulta"
                              ? "text-amber-700"
                              : "text-[#9B753D]"
                          }`}
                        >
                          {add.tipo_cobranca === "sob_consulta"
                            ? "Taxa a combinar"
                            : formatTipoCobrancaBadge(
                                add.preco,
                                add.tipo_cobranca
                              )}
                        </span>
                      </div>
                    ))}
                  </dd>
                </div>
              )}
            </dl>

            <div className="mt-5 rounded-2xl bg-[#1A2E4C] p-4 text-[#FAF6F0]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-[#FAF6F0]/80">
                  Valor estimado
                </span>
                <span className="font-serif text-2xl font-bold text-[#FAF6F0]">
                  {formatCurrency(pricing.total)}
                </span>
              </div>
              {pricing.temItensSobConsulta && (
                <p className="mt-2 rounded-lg bg-[#C59B5F]/20 px-2.5 py-1.5 text-[11px] font-medium text-[#EFE3CE]">
                  + Adicionais com taxa a combinar (confirmado no WhatsApp)
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Price Bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#E8DFD1] bg-[#FFFDF9]/95 px-4 py-3 shadow-lg backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9B753D]">
              Total estimado
              {pricing.temItensSobConsulta ? " + taxa a combinar" : ""}
            </p>
            <p className="font-serif text-xl font-bold text-[#1A2E4C]">
              {formatCurrency(pricing.total)}
            </p>
          </div>
          {step < 5 ? (
            <button
              type="button"
              disabled={!canAdvanceFromStep(step)}
              onClick={() => goToStep(step + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1A2E4C] px-4 py-2.5 text-xs font-semibold text-[#FAF6F0] shadow-xs transition hover:bg-[#13223A] disabled:opacity-45"
            >
              Continuar
              <ArrowRight className="h-3.5 w-3.5 text-[#C59B5F]" />
            </button>
          ) : (
            <span className="rounded-full bg-[#EFE3CE] px-3 py-1 text-xs font-semibold text-[#9B753D]">
              Último passo
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

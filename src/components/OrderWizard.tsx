"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Loader2,
  MessageCircle,
  Quote,
  RefreshCw,
  Search,
  Sparkles,
  X,
  ZoomIn,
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
import {
  EMPTY_VITRINE,
  parseVitrineFromConfigs,
  VITRINE_DEPOIMENTOS_KEY,
  VITRINE_FOTOS_KEY,
} from "@/lib/vitrine";
import {
  CARDAPIO_DOCES_KEY,
  computeSweetsSummary,
  DEFAULT_SWEETS_CONFIG,
  EMPTY_SWEETS_SELECTION,
  normalizeSweetsSelection,
  parseSweetsFromConfigs,
  type SweetsMenuConfig,
  type SweetsSelectionState,
} from "@/lib/sweets";
import {
  SweetsOrderBuilder,
  SweetsSelectorPanels,
} from "@/components/SweetsOrderBuilder";
import { DateTimePicker } from "@/components/DateTimePicker";
import type {
  Configuracao,
  OpcaoCatalogo,
  PedidoAdicional,
  PedidoInsert,
  VitrineConfig,
} from "@/types/database";

const QUICK_WEIGHTS = [
  { kg: 1, slices: "~10 fatias" },
  { kg: 1.5, slices: "~15 fatias" },
  { kg: 2, slices: "~20 fatias" },
  { kg: 2.5, slices: "~25 fatias" },
  { kg: 3, slices: "~30 fatias" },
] as const;

const STEPS = [
  { id: 1, num: "01", title: "Peso", short: "Peso" },
  { id: 2, num: "02", title: "Massa", short: "Massa" },
  { id: 3, num: "03", title: "Recheio", short: "Recheio" },
  { id: 4, num: "04", title: "Extras & Doces", short: "Extras" },
  { id: 5, num: "05", title: "Finalizar", short: "Enviar" },
] as const;

const SUBCATEGORIA_ORDER = ["Tradicional", "Especial", "Premium"];
const TORTA_DRAFT_KEY = "delicias_carla_torta_draft_v1";

type TipoEntrega = "Retirada no local" | "Entrega via App (99 / Uber)";

interface TortaDraft {
  step: number;
  selectedProdutoId: string;
  pesoKg: number;
  pesoInput: string;
  selectedMassaId: string;
  selectedSaborIds: string[];
  // Rascunhos antigos guardavam apenas um recheio.
  selectedSaborId?: string;
  selectedCoberturaId: string;
  selectedAdicionaisIds: string[];
  topoPapelariaValorInput?: string;
  comboSweets: SweetsSelectionState;
  clienteNome: string;
  tipoEntrega: TipoEntrega;
  observacoes: string;
}

function readTortaDraft(): Partial<TortaDraft> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(TORTA_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Partial<TortaDraft>) : {};
  } catch {
    return {};
  }
}

function getSubcategoriaOrder(sub: string): number {
  const idx = SUBCATEGORIA_ORDER.findIndex(
    (item) => item.toLowerCase() === sub.toLowerCase()
  );
  return idx === -1 ? 99 : idx;
}

function getSaborLinha(sabor: OpcaoCatalogo): string {
  return sabor.subcategoria?.trim() || "Tradicional";
}

function isTopoPapelaria(item: OpcaoCatalogo): boolean {
  const texto = `${item.nome} ${item.descricao ?? ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return texto.includes("papelaria") || texto.includes("topo");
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

export function OrderWizard() {
  const [catalog, setCatalog] = useState<OpcaoCatalogo[]>([]);
  const [vitrine, setVitrine] = useState<VitrineConfig>(EMPTY_VITRINE);
  const [sweetsConfig, setSweetsConfig] = useState<SweetsMenuConfig>(
    DEFAULT_SWEETS_CONFIG
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [orderMode, setOrderMode] = useState<"tortas" | "doces">("tortas");
  const [step, setStep] = useState(() => {
    const d = readTortaDraft();
    return typeof d.step === "number" && d.step >= 1 && d.step <= 5
      ? d.step
      : 1;
  });
  const [selectedProdutoId, setSelectedProdutoId] = useState<string>(
    () => readTortaDraft().selectedProdutoId ?? ""
  );
  const [pesoKg, setPesoKg] = useState<number>(
    () => readTortaDraft().pesoKg ?? 1.5
  );
  const [pesoInput, setPesoInput] = useState<string>(
    () => readTortaDraft().pesoInput ?? "1.5"
  );
  const [selectedMassaId, setSelectedMassaId] = useState<string>(
    () => readTortaDraft().selectedMassaId ?? ""
  );
  const [selectedSaborIds, setSelectedSaborIds] = useState<string[]>(() => {
    const draft = readTortaDraft();
    const ids =
      draft.selectedSaborIds ??
      (draft.selectedSaborId ? [draft.selectedSaborId] : []);
    const maxRecheios = (draft.pesoKg ?? 1.5) >= 3 ? 2 : 1;
    return [...new Set(ids.filter(Boolean))].slice(0, maxRecheios);
  });
  const [saborSearch, setSaborSearch] = useState<string>("");
  const [saborLinhaFilter, setSaborLinhaFilter] = useState<string>("Todos");
  const [selectedCoberturaId, setSelectedCoberturaId] = useState<string>(
    () => readTortaDraft().selectedCoberturaId ?? ""
  );
  const [selectedAdicionaisIds, setSelectedAdicionaisIds] = useState<string[]>(
    () => readTortaDraft().selectedAdicionaisIds ?? []
  );
  const [topoPapelariaValorInput, setTopoPapelariaValorInput] =
    useState<string>(() => readTortaDraft().topoPapelariaValorInput ?? "");
  const [showComboSweets, setShowComboSweets] = useState(false);
  const [comboSweets, setComboSweets] = useState<SweetsSelectionState>(() =>
    normalizeSweetsSelection(readTortaDraft().comboSweets)
  );
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [clienteNome, setClienteNome] = useState(
    () => readTortaDraft().clienteNome ?? ""
  );
  const [dataEntrega, setDataEntrega] = useState("");
  const [tipoEntrega, setTipoEntrega] = useState<TipoEntrega>(
    () => readTortaDraft().tipoEntrega ?? "Retirada no local"
  );
  const [observacoes, setObservacoes] = useState(
    () => readTortaDraft().observacoes ?? ""
  );

  // Auto-save draft silently in localStorage
  useEffect(() => {
    try {
      const draft: TortaDraft = {
        step,
        selectedProdutoId,
        pesoKg,
        pesoInput,
        selectedMassaId,
        selectedSaborIds,
        selectedCoberturaId,
        selectedAdicionaisIds,
        topoPapelariaValorInput,
        comboSweets,
        clienteNome,
        tipoEntrega,
        observacoes,
      };
      window.localStorage.setItem(TORTA_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    step,
    selectedProdutoId,
    pesoKg,
    pesoInput,
    selectedMassaId,
    selectedSaborIds,
    selectedCoberturaId,
    selectedAdicionaisIds,
    topoPapelariaValorInput,
    comboSweets,
    clienteNome,
    tipoEntrega,
    observacoes,
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<{
    whatsappUrl: string;
    messagePreview: string;
    total: number;
    temSobConsulta: boolean;
  } | null>(null);

  async function loadInitialData() {
    if (!isSupabaseConfigured) {
      return {
        items: [] as OpcaoCatalogo[],
        vitrine: EMPTY_VITRINE,
        sweetsConfig: DEFAULT_SWEETS_CONFIG,
        error:
          "Configure as variáveis NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY para carregar o cardápio.",
      };
    }

    const [catalogRes, configRes] = await Promise.all([
      supabase
        .from("opcoes_catalogo")
        .select("*")
        .eq("ativo", true)
        .order("ordem", { ascending: true })
        .order("nome", { ascending: true }),
      supabase
        .from("configuracoes")
        .select("chave, valor")
        .in("chave", [
          VITRINE_FOTOS_KEY,
          VITRINE_DEPOIMENTOS_KEY,
          CARDAPIO_DOCES_KEY,
        ]),
    ]);

    if (catalogRes.error) {
      return {
        items: [] as OpcaoCatalogo[],
        vitrine: EMPTY_VITRINE,
        sweetsConfig: DEFAULT_SWEETS_CONFIG,
        error:
          "Não foi possível carregar o cardápio agora. Verifique sua conexão e tente novamente.",
      };
    }

    const items = (catalogRes.data ?? []).map((item) => ({
      ...item,
      preco: Number(item.preco) || 0,
      ordem: Number(item.ordem) || 0,
    })) as OpcaoCatalogo[];

    const cfgRows = (configRes.data ?? []) as Pick<
      Configuracao,
      "chave" | "valor"
    >[];
    const parsedVitrine = parseVitrineFromConfigs(cfgRows);
    const parsedSweets = parseSweetsFromConfigs(cfgRows);

    return {
      items,
      vitrine: parsedVitrine,
      sweetsConfig: parsedSweets,
      error: null as string | null,
    };
  }

  function applyInitialResult(result: {
    items: OpcaoCatalogo[];
    vitrine: VitrineConfig;
    sweetsConfig: SweetsMenuConfig;
    error: string | null;
  }) {
    if (result.error) {
      setLoadError(result.error);
      setLoading(false);
      return;
    }

    setCatalog(result.items);
    setVitrine(result.vitrine);
    setSweetsConfig(result.sweetsConfig);

    const allProdutos = result.items.filter((i) => i.categoria === "produto");
    const tortasOnly = allProdutos.filter(
      (i) => !i.nome.toLowerCase().includes("bolo")
    );
    const produtosList = tortasOnly.length > 0 ? tortasOnly : allProdutos;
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
    const result = await loadInitialData();
    applyInitialResult(result);
  }

  useEffect(() => {
    let active = true;
    loadInitialData().then((result) => {
      if (active) {
        applyInitialResult(result);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const produtos = useMemo(() => {
    const all = catalog.filter((i) => i.categoria === "produto");
    const tortasOnly = all.filter(
      (i) => !i.nome.toLowerCase().includes("bolo")
    );
    return tortasOnly.length > 0 ? tortasOnly : all;
  }, [catalog]);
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

  const selectedProduto = useMemo(
    () => produtos.find((p) => p.id === selectedProdutoId) ?? null,
    [produtos, selectedProdutoId]
  );
  const selectedMassa = useMemo(
    () => massas.find((m) => m.id === selectedMassaId) ?? null,
    [massas, selectedMassaId]
  );
  const maxRecheios = pesoKg >= 3 ? 2 : 1;
  const selectedSabores = useMemo(() => {
    // Os dois recheios precisam ser da mesma tabela/linha. Rascunhos
    // antigos podiam misturar linhas; a derivação ignora o que foge disso.
    const valid = selectedSaborIds
      .map((id) => sabores.find((s) => s.id === id))
      .filter((s): s is OpcaoCatalogo => Boolean(s));
    const first = valid[0];
    if (!first) return [];
    const linha = getSaborLinha(first);
    return valid
      .filter((sabor) => getSaborLinha(sabor) === linha)
      .slice(0, maxRecheios);
  }, [sabores, selectedSaborIds, maxRecheios]);
  const selectedCobertura = useMemo(
    () =>
      coberturas.find((c) => c.id === selectedCoberturaId) ??
      coberturas[0] ??
      null,
    [coberturas, selectedCoberturaId]
  );
  const selectedAdicionais = useMemo(
    () => adicionais.filter((a) => selectedAdicionaisIds.includes(a.id)),
    [adicionais, selectedAdicionaisIds]
  );
  const selectedSaborLinha = selectedSabores[0]
    ? getSaborLinha(selectedSabores[0])
    : null;
  const selectedTopoPapelaria =
    selectedAdicionais.find(isTopoPapelaria) ?? null;
  const topoPapelariaValor = parseCurrencyInput(topoPapelariaValorInput);
  const hasTopoPapelariaValor =
    Boolean(selectedTopoPapelaria) &&
    Number.isFinite(topoPapelariaValor) &&
    topoPapelariaValor > 0;
  const topoPapelariaValorInvalido =
    Boolean(selectedTopoPapelaria) &&
    topoPapelariaValorInput.trim() !== "" &&
    !hasTopoPapelariaValor;

  // Available subcategorias for quick mobile filter pills
  const availableLinhas = useMemo(() => {
    const set = new Set<string>();
    for (const s of sabores) {
      set.add(s.subcategoria?.trim() || "Tradicional");
    }
    return Array.from(set).sort(
      (a, b) => getSubcategoriaOrder(a) - getSubcategoriaOrder(b)
    );
  }, [sabores]);

  const groupedSabores = useMemo(() => {
    const query = saborSearch.trim().toLowerCase();
    const filtered = sabores.filter((s) => {
      const linha = s.subcategoria?.trim() || "Tradicional";
      if (saborLinhaFilter !== "Todos" && linha !== saborLinhaFilter) {
        return false;
      }
      if (!query) return true;
      return (
        s.nome.toLowerCase().includes(query) ||
        (s.descricao ?? "").toLowerCase().includes(query) ||
        linha.toLowerCase().includes(query)
      );
    });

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
  }, [sabores, saborSearch, saborLinhaFilter]);

  const comboSweetsSummary = useMemo(
    () => computeSweetsSummary(comboSweets, sweetsConfig),
    [comboSweets, sweetsConfig]
  );

  const pricing = useMemo(() => {
    const validWeight = pesoKg >= 1 ? pesoKg : 1;

    // Com dois recheios, o valor estimado usa a média dos dois sabores,
    // como se cada um ocupasse metade da torta.
    const baseSabor =
      selectedSabores.length > 0
        ? selectedSabores.reduce((total, sabor) => {
            if (sabor.tipo_cobranca === "por_kg") {
              return total + sabor.preco * validWeight;
            }
            if (sabor.tipo_cobranca === "fixo") {
              return total + sabor.preco;
            }
            return total;
          }, 0) / selectedSabores.length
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
      if (
        selectedTopoPapelaria?.id === add.id &&
        Number.isFinite(topoPapelariaValor) &&
        topoPapelariaValor > 0
      ) {
        // Valor já orçado do topo em papelaria: entra no total (e,
        // consequentemente, no sinal de 50%).
        extraAdicionais += topoPapelariaValor;
      } else if (add.tipo_cobranca === "fixo") {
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
      selectedSabores.some(
        (sabor) => sabor.tipo_cobranca === "sob_consulta"
      ) ||
      selectedCobertura?.tipo_cobranca === "sob_consulta" ||
      comboSweetsSummary.temSobConsulta
    ) {
      temItensSobConsulta = true;
    }

    const total =
      baseSabor +
      extraProduto +
      extraMassa +
      extraCobertura +
      extraAdicionais +
      comboSweetsSummary.total;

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
    selectedSabores,
    selectedCobertura,
    selectedAdicionais,
    selectedTopoPapelaria,
    topoPapelariaValor,
    comboSweetsSummary,
  ]);

  const isWeightValid = Number.isFinite(pesoKg) && pesoKg >= 1;

  function canAdvanceFromStep(currentStep: number): boolean {
    switch (currentStep) {
      case 1:
        return Boolean(selectedProduto) && isWeightValid;
      case 2:
        return Boolean(selectedMassa);
      case 3:
        return (
          selectedSabores.length >= 1 &&
          selectedSabores.length <= maxRecheios &&
          new Set(selectedSabores.map(getSaborLinha)).size <= 1
        );
      case 4:
        return !topoPapelariaValorInvalido;
      case 5:
        return Boolean(clienteNome.trim()) && Boolean(dataEntrega.trim());
      default:
        return false;
    }
  }

  function updatePeso(nextPesoKg: number) {
    setPesoKg(nextPesoKg);
    if (nextPesoKg < 3) {
      setSelectedSaborIds((prev) => prev.slice(0, 1));
    }
  }

  function handleQuickWeight(w: number) {
    updatePeso(w);
    setPesoInput(String(w));
  }

  function handleCustomWeightChange(raw: string) {
    setPesoInput(raw);
    const normalized = raw.replace(",", ".").trim();
    const parsed = parseFloat(normalized);
    if (!Number.isNaN(parsed)) {
      updatePeso(parsed);
    } else {
      updatePeso(0);
    }
  }

  function toggleSabor(id: string) {
    const sabor = sabores.find((item) => item.id === id);
    if (!sabor) return;
    setSelectedSaborIds((prev) => {
      // Limpa rascunhos antigos que misturavam linhas antes de alternar.
      const valid = prev.filter((itemId) =>
        sabores.some((item) => item.id === itemId)
      );
      const first = sabores.find((item) => item.id === valid[0]);
      const cleaned = first
        ? valid.filter((itemId) => {
            const item = sabores.find((s) => s.id === itemId);
            return item ? getSaborLinha(item) === getSaborLinha(first) : false;
          })
        : valid;
      if (cleaned.includes(id)) {
        return cleaned.filter((item) => item !== id);
      }
      if (maxRecheios === 1) {
        return [id];
      }
      if (cleaned.length >= maxRecheios) {
        return cleaned;
      }
      if (first && getSaborLinha(first) !== getSaborLinha(sabor)) {
        return cleaned;
      }
      return [...cleaned, id];
    });
  }

  function toggleAdicional(id: string) {
    const item = adicionais.find((add) => add.id === id);
    const isRemoving = selectedAdicionaisIds.includes(id);
    if (isRemoving && item && isTopoPapelaria(item)) {
      setTopoPapelariaValorInput("");
    }
    setSelectedAdicionaisIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function goToStep(nextStep: number) {
    setStep(nextStep);
    setMobileSummaryOpen(false);
    if (typeof window !== "undefined") {
      const anchor = document.getElementById("encomenda");
      if (anchor) {
        anchor.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }

  function resetWizard() {
    setCompletedOrder(null);
    setSubmitError(null);
    setStep(1);
    setPesoKg(1.5);
    setPesoInput("1.5");
    setSelectedMassaId("");
    setSelectedSaborIds([]);
    setSelectedAdicionaisIds([]);
    setTopoPapelariaValorInput("");
    setShowComboSweets(false);
    setComboSweets(EMPTY_SWEETS_SELECTION);
    setClienteNome("");
    setDataEntrega("");
    setTipoEntrega("Retirada no local");
    setObservacoes("");
    setSaborSearch("");
    setSaborLinhaFilter("Todos");
    if (produtos.length > 0) setSelectedProdutoId(produtos[0].id);
    if (coberturas.length > 0) setSelectedCoberturaId(coberturas[0].id);
    try {
      window.localStorage.removeItem(TORTA_DRAFT_KEY);
    } catch {
      // ignore
    }
  }

  async function handleFinishOrder(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (
      !selectedProduto ||
      !selectedMassa ||
      selectedSabores.length === 0 ||
      selectedSabores.length > maxRecheios ||
      !isWeightValid
    ) {
      setSubmitError(
        "Complete todas as etapas obrigatórias antes de enviar o pedido."
      );
      return;
    }

    if (new Set(selectedSabores.map(getSaborLinha)).size > 1) {
      setSubmitError(
        "Os dois recheios precisam ser da mesma linha. Ajuste a seleção antes de enviar."
      );
      return;
    }

    if (topoPapelariaValorInvalido) {
      setSubmitError(
        "Informe um valor válido para o topo de bolo em papelaria ou deixe o campo em branco."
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
      const adicionaisPayload: PedidoAdicional[] = [
        ...selectedAdicionais.map((item) =>
          selectedTopoPapelaria?.id === item.id && hasTopoPapelariaValor
            ? {
                nome: item.nome,
                preco: Number(topoPapelariaValor.toFixed(2)),
                tipo_cobranca: "fixo" as const,
              }
            : {
                nome: item.nome,
                preco: item.preco,
                tipo_cobranca: item.tipo_cobranca,
              }
        ),
        ...comboSweetsSummary.lines.map((line) => ({
          nome: line.detail ? `${line.label} (${line.detail})` : line.label,
          preco: Number(line.subtotal.toFixed(2)),
          tipo_cobranca: (line.aPartirDe ? "sob_consulta" : "fixo") as
            | "sob_consulta"
            | "fixo",
        })),
      ];

      if (comboSweets.qtdGourmet > 0 && comboSweets.comBicoEspecial) {
        adicionaisPayload.push({
          nome: `${sweetsConfig.gourmet.opcionalBicoTexto} (Taxa adicional)`,
          preco: 0,
          tipo_cobranca: "sob_consulta",
        });
      }

      const coberturaNome =
        selectedCobertura?.nome ??
        "Chantilly com acabamento artesanal e recheio generoso (Incluso)";

      const saborNome = selectedSabores.map((sabor) => sabor.nome).join(" + ");
      const categoriaSabor = [
        ...new Set(
          selectedSabores.map(
            (sabor) => sabor.subcategoria?.trim() || "Tradicional"
          )
        ),
      ].join(" + ");

      const observacoesCompletas = [
        `Modalidade: ${tipoEntrega}`,
        observacoes.trim(),
      ]
        .filter(Boolean)
        .join(" | ");

      const orderInsert: PedidoInsert = {
        cliente_nome: clienteNome.trim(),
        data_entrega: dataEntrega.trim(),
        produto: selectedProduto.nome,
        peso_kg: Number(pesoKg.toFixed(2)),
        massa: selectedMassa.nome,
        sabor: saborNome,
        categoria_sabor: categoriaSabor,
        cobertura: coberturaNome,
        adicionais: adicionaisPayload,
        observacoes: observacoesCompletas,
        valor_estimado: Number(pricing.total.toFixed(2)),
        tem_itens_sob_consulta: pricing.temItensSobConsulta,
        status: "Pendente",
      };

      const { error: insertError } = await supabase
        .from("pedidos")
        .insert(orderInsert);

      if (insertError) {
        throw new Error(`Erro ao salvar pedido: ${insertError.message}`);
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
        sabor: saborNome,
        categoriaSabor,
        cobertura: coberturaNome,
        adicionais: adicionaisPayload,
        observacoes: observacoesCompletas,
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

      try {
        window.localStorage.removeItem(TORTA_DRAFT_KEY);
      } catch {
        // ignore
      }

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

  // Reusable receipt details for Desktop sidebar + Mobile bottom sheet
  const summaryDetails = (
    <dl className="divide-y divide-dashed divide-[#EAE0D0] px-6 py-2 text-xs">
      <div className="flex items-baseline justify-between gap-3 py-3">
        <dt className="text-[#52627A]">Produto</dt>
        <dd className="text-right font-semibold text-[#1A2E4C]">
          {selectedProduto?.nome ?? "—"}
        </dd>
      </div>

      <div className="flex items-baseline justify-between gap-3 py-3">
        <dt className="text-[#52627A]">Massa</dt>
        <dd className="text-right font-semibold text-[#1A2E4C]">
          {selectedMassa?.nome ?? "—"}
        </dd>
      </div>

      <div className="flex items-start justify-between gap-3 py-3">
        <dt className="text-[#52627A]">Recheio</dt>
        <dd className="text-right">
          {selectedSabores.length > 0 ? (
            <span className="space-y-1.5">
              {selectedSabores.map((sabor) => (
                <span key={sabor.id} className="block">
                  <span className="font-semibold text-[#1A2E4C]">
                    {sabor.nome}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-[#946F38]">
                    {sabor.subcategoria || "Tradicional"} •{" "}
                    {formatTipoCobrancaBadge(
                      sabor.preco,
                      sabor.tipo_cobranca
                    )}
                  </span>
                </span>
              ))}
              {selectedSabores.length === 2 && (
                <span className="block text-[11px] text-[#52627A]">
                  Valor estimado pela média dos dois recheios.
                </span>
              )}
            </span>
          ) : (
            <span className="text-[#52627A]">—</span>
          )}
        </dd>
      </div>

      <div className="flex items-start justify-between gap-3 py-3">
        <dt className="text-[#52627A]">Cobertura</dt>
        <dd className="text-right font-semibold text-[#1A2E4C]">
          {selectedCobertura?.nome ?? "Chantilly artesanal"}
        </dd>
      </div>

      {selectedAdicionais.length > 0 && (
        <div className="py-3">
          <dt className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#946F38]">
            Adicionais da Torta
          </dt>
          <dd className="space-y-1.5">
            {selectedAdicionais.map((add) => (
              <div
                key={add.id}
                className="flex items-baseline justify-between gap-2 text-xs tabular-nums"
              >
                <span className="text-[#1A2E4C]">{add.nome}</span>
                <span className="shrink-0 font-semibold text-[#946F38]">
                  {selectedTopoPapelaria?.id === add.id &&
                  hasTopoPapelariaValor
                    ? `+ ${formatCurrency(topoPapelariaValor)}`
                    : add.tipo_cobranca === "sob_consulta"
                      ? "A combinar"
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

      {comboSweetsSummary.hasItems && (
        <div className="py-3">
          <dt className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#946F38]">
            Doces & Bem-Casados no Combo
          </dt>
          <dd className="space-y-1.5">
            {comboSweetsSummary.lines.map((line) => (
              <div
                key={line.label}
                className="flex items-baseline justify-between gap-2 text-xs tabular-nums"
              >
                <span className="text-[#1A2E4C]">{line.label}</span>
                <span className="shrink-0 font-semibold text-[#946F38]">
                  {formatCurrency(line.subtotal)}
                </span>
              </div>
            ))}
            {comboSweets.qtdGourmet > 0 && comboSweets.comBicoEspecial && (
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="text-[#1A2E4C]">
                  Nutella / Doce de Leite no bico
                </span>
                <span className="shrink-0 font-semibold text-[#946F38]">
                  Taxa adicional
                </span>
              </div>
            )}
          </dd>
        </div>
      )}
    </dl>
  );

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[55vh] max-w-4xl flex-col items-center justify-center px-4 py-20 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#C59B5F]" />
        <p className="mt-4 font-serif text-2xl font-medium text-[#1A2E4C]">
          Preparando o cardápio do ateliê…
        </p>
        <p className="mt-1 text-xs tracking-wide text-[#52627A]">
          Carregando massas, recheios e opções disponíveis.
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <div className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-8 text-center shadow-atelier">
          <AlertCircle className="mx-auto h-6 w-6 text-[#946F38]" />
          <h2 className="mt-4 font-serif text-2xl font-semibold text-[#1A2E4C]">
            Cardápio indisponível no momento
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#52627A]">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => void fetchCatalog()}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#1A2E4C] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#FAF6F0] transition hover:bg-[#122138]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  if (completedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:py-20">
        <div className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-7 shadow-atelier sm:p-11">
          <div className="text-center">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#C59B5F]/40 bg-[#FAF6F0] text-[#1A2E4C]">
              <CheckCircle2 className="h-6 w-6 text-[#946F38]" />
            </div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#946F38]">
              Encomenda Registrada
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold text-[#1A2E4C] sm:text-4xl">
              Seu pedido está pronto para envio
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#52627A]">
              Registramos os detalhes na agenda do ateliê. Caso o WhatsApp não
              tenha aberto automaticamente, clique abaixo para enviar a mensagem
              à Carla.
            </p>
          </div>

          <div className="mt-8 rounded-xl border border-[#E8DFD1] bg-[#FAF6F0] p-5">
            <p className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#946F38]">
              Mensagem preparada
            </p>
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#1A2E4C] sm:text-[13px]">
              {completedOrder.messagePreview}
            </pre>
          </div>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <a
              href={completedOrder.whatsappUrl}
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
              onClick={resetWizard}
              className="inline-flex items-center justify-center rounded-full border border-[#DFD2BE] bg-white px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#1A2E4C] transition hover:border-[#C59B5F] hover:bg-[#FAF6F0]"
            >
              Nova encomenda
            </button>
          </div>
        </div>
      </div>
    );
  }

  const progressPercent = ((step - 1) / (STEPS.length - 1)) * 100;
  const hasHeroPhoto = Boolean(vitrine.heroFotoUrl);

  return (
    <div>
      {/* Editorial Atelier Hero — Adapts seamlessly when Carla adds a Hero photo in /admin */}
      <section className="relative overflow-hidden border-b border-[#E8DFD1] bg-[#1A2E4C] text-[#FAF6F0]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 18% 20%, rgba(197, 155, 95, 0.45), transparent 45%), radial-gradient(circle at 85% 80%, rgba(197, 155, 95, 0.3), transparent 50%)",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-14 lg:py-16">
          <div
            className={
              hasHeroPhoto
                ? "grid grid-cols-1 items-center gap-8 lg:grid-cols-12"
                : "mx-auto max-w-3xl text-center"
            }
          >
            <div className={hasHeroPhoto ? "lg:col-span-7" : ""}>
              <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#E8CFA6] sm:text-[11px]">
                Ateliê de Confeitaria • Sob Encomenda
              </p>
              <h1 className="mt-3 font-serif text-3xl font-medium leading-[1.08] tracking-tight text-[#FAF6F0] sm:text-5xl lg:text-6xl">
                Tortas artesanais & doces gourmet,{" "}
                <span className="italic text-[#E8CFA6]">
                  feitos para celebrar.
                </span>
              </h1>
              <p
                className={`mt-3.5 max-w-xl text-xs leading-relaxed text-[#FAF6F0]/80 sm:mt-4 sm:text-base ${
                  hasHeroPhoto ? "" : "mx-auto"
                }`}
              >
                Monte sua torta personalizada escolhendo peso, massa, recheio e
                acabamentos — ou inclua doces tradicionais, brigadeiros gourmet
                e bem-casados no mesmo pedido.
              </p>

              <div
                className={`mt-5 flex sm:hidden ${
                  hasHeroPhoto ? "justify-start" : "justify-center"
                }`}
              >
                <a
                  href="#encomenda"
                  className="inline-flex items-center gap-2 rounded-full border border-[#E8CFA6]/50 bg-[#FAF6F0] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[#1A2E4C]"
                >
                  Montar meu pedido
                  <ArrowDown className="h-3.5 w-3.5 text-[#946F38]" />
                </a>
              </div>

              <div
                className={`mt-6 hidden flex-wrap items-center gap-x-7 gap-y-2 border-t border-[#FAF6F0]/15 pt-5 text-xs tracking-wide text-[#FAF6F0]/80 sm:flex ${
                  hasHeroPhoto ? "justify-start" : "justify-center"
                }`}
              >
                <span>Produção 100% artesanal</span>
                <span className="h-1 w-1 rounded-full bg-[#C59B5F]" />
                <span>Chantilly e acabamento inclusos</span>
                <span className="h-1 w-1 rounded-full bg-[#C59B5F]" />
                <span>Pedido direto no WhatsApp</span>
              </div>
            </div>

            {hasHeroPhoto && (
              <div className="lg:col-span-5">
                <figure className="relative overflow-hidden rounded-2xl border border-[#C59B5F]/40 bg-[#122138] p-2 shadow-2xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={vitrine.heroFotoUrl}
                    alt={
                      vitrine.heroFotoLegenda ||
                      "Bolo artesanal Delícias da Carla Confeitaria"
                    }
                    className="aspect-[4/3] w-full rounded-xl object-cover"
                  />
                  {vitrine.heroFotoLegenda && (
                    <figcaption className="px-3 py-2.5 text-center font-serif text-sm italic text-[#E8CFA6]">
                      {vitrine.heroFotoLegenda}
                    </figcaption>
                  )}
                </figure>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Wizard Container */}
      <section
        id="encomenda"
        className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 pb-14 pt-10 sm:px-6 sm:pt-12 lg:pb-16"
      >
        {/* Mode Switcher: Tortas Artesanais vs Doces Gourmet & Bem-Casados */}
        <div className="mb-9 flex justify-center">
          <div
            role="tablist"
            aria-label="Escolha o cardápio"
            className="inline-flex w-full max-w-xl rounded-full border border-[#DFD2BE] bg-[#FFFDF9] p-1.5 shadow-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={orderMode === "tortas"}
              onClick={() => setOrderMode("tortas")}
              className={`flex-1 rounded-full px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] transition sm:text-[13px] ${
                orderMode === "tortas"
                  ? "bg-[#1A2E4C] text-[#FAF6F0] shadow-xs"
                  : "text-[#52627A] hover:text-[#1A2E4C]"
              }`}
            >
              Tortas Artesanais
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={orderMode === "doces"}
              onClick={() => {
                setOrderMode("doces");
                setMobileSummaryOpen(false);
              }}
              className={`flex-1 rounded-full px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] transition sm:text-[13px] ${
                orderMode === "doces"
                  ? "bg-[#1A2E4C] text-[#FAF6F0] shadow-xs"
                  : "text-[#52627A] hover:text-[#1A2E4C]"
              }`}
            >
              Doces & Bem-Casados
            </button>
          </div>
        </div>

        {orderMode === "doces" ? (
          <SweetsOrderBuilder sweetsConfig={sweetsConfig} />
        ) : (
          <>
        {/* Minimal Architectural Stepper */}
        <nav aria-label="Etapas da encomenda" className="mb-10">
          <div className="relative">
            <div className="hidden h-[1px] w-full bg-[#E5DBCC] sm:block" />
            <div
              className="hidden h-[2px] -mt-[1.5px] bg-[#C59B5F] transition-all duration-300 sm:block"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <ol className="mt-0 grid grid-cols-5 gap-2 sm:mt-4 sm:gap-4">
            {STEPS.map((item) => {
              const isActive = step === item.id;
              const isCompleted = step > item.id;
              const isClickable = item.id < step;

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={!isClickable}
                    onClick={() => isClickable && goToStep(item.id)}
                    className={`group flex w-full flex-col items-start border-t-2 pt-2.5 text-left transition sm:border-t-0 sm:pt-0 ${
                      isActive
                        ? "border-[#1A2E4C] text-[#1A2E4C]"
                        : isCompleted
                          ? "cursor-pointer border-[#C59B5F] text-[#1A2E4C] hover:text-[#946F38]"
                          : "cursor-default border-[#E5DBCC] text-[#52627A]/60"
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`font-serif text-base font-semibold italic ${
                          isActive
                            ? "text-[#946F38]"
                            : isCompleted
                              ? "text-[#C59B5F]"
                              : "text-[#52627A]/50"
                        }`}
                      >
                        {item.num}
                      </span>
                      {isCompleted && (
                        <Check className="h-3 w-3 text-[#946F38]" />
                      )}
                    </div>
                    <span className="mt-0.5 text-[11px] font-semibold tracking-wide sm:text-xs">
                      <span className="sm:hidden">{item.short}</span>
                      <span className="hidden sm:inline">{item.title}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Chips do que já foi escolhido (acesso rápido para voltar e editar) */}
        {step > 1 && (
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#946F38]">
              Escolhido:
            </span>
            {isWeightValid && (
              <button
                type="button"
                onClick={() => goToStep(1)}
                className="rounded-full border border-[#E2D7C6] bg-[#FFFDF9] px-3 py-1 text-xs font-semibold text-[#1A2E4C] transition hover:border-[#C59B5F]"
              >
                {formatWeight(pesoKg)}
              </button>
            )}
            {selectedMassa && (
              <button
                type="button"
                onClick={() => goToStep(2)}
                className="rounded-full border border-[#E2D7C6] bg-[#FFFDF9] px-3 py-1 text-xs font-semibold text-[#1A2E4C] transition hover:border-[#C59B5F]"
              >
                Massa: {selectedMassa.nome}
              </button>
            )}
            {selectedSabores.length > 0 && (
              <button
                type="button"
                onClick={() => goToStep(3)}
                className="rounded-full border border-[#E2D7C6] bg-[#FFFDF9] px-3 py-1 text-xs font-semibold text-[#1A2E4C] transition hover:border-[#C59B5F]"
              >
                {selectedSabores.map((sabor) => sabor.nome).join(" + ")}
              </button>
            )}
            {(selectedAdicionais.length > 0 || comboSweetsSummary.hasItems) && (
              <button
                type="button"
                onClick={() => goToStep(4)}
                className="rounded-full border border-[#DFC79F] bg-[#FAF3E6] px-3 py-1 text-xs font-semibold text-[#946F38] transition hover:border-[#1A2E4C]"
              >
                +{" "}
                {selectedAdicionais.length + comboSweetsSummary.lines.length}{" "}
                extra(s)
              </button>
            )}
          </div>
        )}

        {/* Main 2-column Atelier Layout */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Active Step */}
          <div className="lg:col-span-8">
            <div
              key={step}
              className="animate-step-in rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-6 shadow-atelier sm:p-9"
            >
              {/* STEP 1: Produto e Peso (simplificado quando há apenas 1 formato ativo) */}
              {step === 1 && (
                <div className="space-y-8">
                  <div className="border-b border-[#EFE7DB] pb-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#946F38]">
                      Etapa 01 de 05 • {selectedProduto?.nome ?? "Torta Artesanal"}
                    </p>
                    <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1A2E4C]">
                      {produtos.length > 1
                        ? "Escolha o formato e o peso"
                        : "Escolha o peso da sua torta"}
                    </h2>
                    <p className="mt-1.5 text-sm text-[#52627A]">
                      Defina o peso ideal de acordo com o número de convidados.
                    </p>
                  </div>

                  {/* Produto — só exibe grade de escolha se houver 2+ formatos ativos */}
                  {produtos.length > 1 && (
                    <div>
                      <p className="mb-3.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#52627A]">
                        Formato
                      </p>
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        {produtos.map((produto) => {
                          const selected = selectedProdutoId === produto.id;
                          return (
                            <button
                              key={produto.id}
                              type="button"
                              onClick={() => setSelectedProdutoId(produto.id)}
                              className={`group relative flex flex-col items-start rounded-xl border p-5 text-left transition-all duration-200 ${
                                selected
                                  ? "border-[#1A2E4C] bg-[#FAF6F0] shadow-card-hover"
                                  : "border-[#E8DFD1] bg-white hover:border-[#C59B5F]"
                              }`}
                            >
                              <div className="flex w-full items-start justify-between gap-3">
                                <span className="font-serif text-2xl font-semibold text-[#1A2E4C]">
                                  {produto.nome}
                                </span>
                                <span
                                  className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                                    selected
                                      ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                                      : "border-[#D5C8B5]"
                                  }`}
                                >
                                  {selected && <Check className="h-3 w-3" />}
                                </span>
                              </div>
                              {produto.descricao && (
                                <p className="mt-2 text-xs leading-relaxed text-[#52627A]">
                                  {produto.descricao}
                                </p>
                              )}
                              {produto.preco > 0 &&
                                produto.tipo_cobranca !== "incluso" && (
                                  <span className="mt-3 text-xs font-semibold text-[#946F38]">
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
                    </div>
                  )}

                  {/* Peso com Guia Visual de Fatias */}
                  <div>
                    <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
                      <label
                        htmlFor="peso-custom"
                        className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#52627A]"
                      >
                        Peso e rendimento (mínimo 1 kg)
                      </label>
                      {isWeightValid && (
                        <span className="text-xs font-semibold text-[#946F38]">
                          Selecionado: {formatWeight(pesoKg)} (aprox.{" "}
                          {Math.round(pesoKg * 10)} fatias)
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                      {QUICK_WEIGHTS.map((w) => {
                        const active = pesoKg === w.kg;
                        return (
                          <button
                            key={w.kg}
                            type="button"
                            onClick={() => handleQuickWeight(w.kg)}
                            className={`flex flex-col items-center justify-center rounded-xl border px-3 py-3 text-center transition ${
                              active
                                ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0] shadow-card-hover"
                                : "border-[#E8DFD1] bg-white text-[#1A2E4C] hover:border-[#C59B5F] hover:bg-[#FAF6F0]"
                            }`}
                          >
                            <span className="text-sm font-bold tabular-nums">
                              {formatWeight(w.kg)}
                            </span>
                            <span
                              className={`mt-0.5 text-[11px] ${
                                active
                                  ? "text-[#E8CFA6]"
                                  : "text-[#52627A]"
                              }`}
                            >
                              {w.slices}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-5 flex flex-col gap-1.5 sm:max-w-[260px]">
                      <span className="text-xs text-[#52627A]">
                        Precisa de outro tamanho? Digite em kg:
                      </span>
                      <div className="relative">
                        <input
                          id="peso-custom"
                          type="number"
                          min={1}
                          step={0.1}
                          value={pesoInput.replace(",", ".")}
                          onChange={(e) =>
                            handleCustomWeightChange(e.target.value)
                          }
                          placeholder="Ex.: 3.5"
                          className="w-full rounded-xl border border-[#E2D7C6] bg-white px-4 py-2.5 pr-12 text-sm font-semibold tabular-nums text-[#1A2E4C] outline-none transition focus:border-[#1A2E4C]"
                        />
                        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#946F38]">
                          kg
                        </span>
                      </div>
                      {!isWeightValid && (
                        <p className="text-xs font-medium text-rose-700">
                          O peso mínimo para encomendas é de 1 kg.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: Massa */}
              {step === 2 && (
                <div className="space-y-7">
                  <div className="border-b border-[#EFE7DB] pb-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#946F38]">
                      Etapa 02 de 05
                    </p>
                    <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1A2E4C]">
                      Escolha a massa
                    </h2>
                    <p className="mt-1.5 text-sm text-[#52627A]">
                      Assada fresca para cada encomenda, leve, macia e úmida na
                      medida certa.
                    </p>
                  </div>

                  {massas.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#DFD2BE] p-5 text-sm text-[#52627A]">
                      Nenhuma massa ativa encontrada no cardápio.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      {massas.map((massa) => {
                        const selected = selectedMassaId === massa.id;
                        return (
                          <button
                            key={massa.id}
                            type="button"
                            onClick={() => setSelectedMassaId(massa.id)}
                            className={`flex flex-col items-start justify-between rounded-xl border p-5 text-left transition-all duration-200 ${
                              selected
                                ? "border-[#1A2E4C] bg-[#FAF6F0] shadow-card-hover"
                                : "border-[#E8DFD1] bg-white hover:border-[#C59B5F]"
                            }`}
                          >
                            <div className="w-full">
                              <div className="flex items-start justify-between gap-3">
                                <span className="font-serif text-2xl font-semibold text-[#1A2E4C]">
                                  {massa.nome}
                                </span>
                                <span
                                  className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                                    selected
                                      ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                                      : "border-[#D5C8B5]"
                                  }`}
                                >
                                  {selected && <Check className="h-3 w-3" />}
                                </span>
                              </div>
                              {massa.descricao && (
                                <p className="mt-2 text-xs leading-relaxed text-[#52627A]">
                                  {massa.descricao}
                                </p>
                              )}
                            </div>

                            <span className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#946F38]">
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

              {/* STEP 3: Sabor / Recheio — Patisserie Menu + Mobile Filter Pills */}
              {step === 3 && (
                <div className="space-y-7">
                  <div className="flex flex-col gap-4 border-b border-[#EFE7DB] pb-5 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#946F38]">
                        Etapa 03 de 05
                      </p>
                      <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1A2E4C]">
                        Cardápio de recheios
                      </h2>
                      <p className="mt-1.5 text-sm text-[#52627A]">
                        Valores calculados automaticamente para{" "}
                        <strong className="font-semibold text-[#1A2E4C]">
                          {formatWeight(pesoKg)}
                        </strong>
                        .{" "}
                        {maxRecheios === 2
                          ? "A partir de 3 kg, você pode escolher até 2 sabores de recheio da mesma linha."
                          : "Para tortas abaixo de 3 kg, escolha 1 sabor de recheio. A partir de 3 kg, são até 2 sabores da mesma linha."}
                      </p>
                      <p className="mt-1 text-xs font-semibold tabular-nums text-[#946F38]">
                        {selectedSabores.length}/{maxRecheios} recheio(s)
                        selecionado(s)
                        {maxRecheios === 2 &&
                          selectedSabores.length === 1 &&
                          selectedSaborLinha &&
                          ` — o segundo sabor precisa ser da linha ${selectedSaborLinha}`}
                      </p>
                    </div>

                    {sabores.length > 5 && (
                      <div className="relative sm:w-56">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#946F38]" />
                        <input
                          type="text"
                          value={saborSearch}
                          onChange={(e) => setSaborSearch(e.target.value)}
                          placeholder="Buscar sabor..."
                          className="w-full rounded-full border border-[#E2D7C6] bg-white py-2 pl-9 pr-4 text-xs text-[#1A2E4C] outline-none transition focus:border-[#1A2E4C]"
                        />
                      </div>
                    )}
                  </div>

                  {/* Quick Linha Filter Pills — Mobile-friendly */}
                  {availableLinhas.length > 1 && (
                    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                      {["Todos", ...availableLinhas].map((linha) => {
                        const active = saborLinhaFilter === linha;
                        return (
                          <button
                            key={linha}
                            type="button"
                            onClick={() => setSaborLinhaFilter(linha)}
                            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                              active
                                ? "bg-[#1A2E4C] text-[#FAF6F0]"
                                : "border border-[#E5DBCC] bg-white text-[#52627A] hover:border-[#C59B5F] hover:text-[#1A2E4C]"
                            }`}
                          >
                            {linha === "Todos" ? "Todos os sabores" : linha}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {groupedSabores.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#DFD2BE] p-8 text-center text-sm text-[#52627A]">
                      Nenhum sabor encontrado para essa busca.
                    </p>
                  ) : (
                    <div className="space-y-9">
                      {groupedSabores.map(([subcategoria, items]) => {
                        const samplePrice = items[0]?.preco ?? 0;
                        const sampleType = items[0]?.tipo_cobranca ?? "por_kg";
                        return (
                          <div key={subcategoria}>
                            <div className="mb-4 flex items-center gap-4">
                              <h3 className="shrink-0 font-serif text-2xl font-semibold text-[#1A2E4C]">
                                Linha {subcategoria}
                              </h3>
                              <div className="h-[1px] flex-1 bg-[#E8DFD1]" />
                              <span className="shrink-0 text-xs font-semibold tabular-nums tracking-wide text-[#946F38]">
                                {formatTipoCobrancaBadge(
                                  samplePrice,
                                  sampleType
                                )}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              {items.map((sabor) => {
                                const selected = selectedSaborIds.includes(
                                  sabor.id
                                );
                                const disabled =
                                  !selected &&
                                  (selectedSabores.length >= maxRecheios ||
                                    (maxRecheios === 2 &&
                                      selectedSaborLinha !== null &&
                                      subcategoria !== selectedSaborLinha));
                                const subtotalForWeight =
                                  sabor.tipo_cobranca === "por_kg"
                                    ? sabor.preco * pesoKg
                                    : sabor.preco;

                                return (
                                  <button
                                    key={sabor.id}
                                    type="button"
                                    aria-pressed={selected}
                                    disabled={disabled}
                                    onClick={() => toggleSabor(sabor.id)}
                                    className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-all duration-200 ${
                                      selected
                                        ? "border-[#1A2E4C] bg-[#FAF6F0] shadow-card-hover"
                                        : disabled
                                          ? "cursor-not-allowed border-[#EAE2D6] bg-[#F7F1E8] opacity-60"
                                          : "border-[#EAE2D6] bg-white hover:border-[#C59B5F]"
                                    }`}
                                  >
                                    <div>
                                      <div className="flex items-start justify-between gap-2">
                                        <span className="text-[15px] font-semibold text-[#1A2E4C]">
                                          {sabor.nome}
                                        </span>
                                        <span
                                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition ${
                                            selected
                                              ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                                              : "border-[#D5C8B5]"
                                          }`}
                                        >
                                          {selected && (
                                            <Check className="h-2.5 w-2.5" />
                                          )}
                                        </span>
                                      </div>
                                      {sabor.descricao && (
                                        <p className="mt-1 text-xs leading-relaxed text-[#52627A]">
                                          {sabor.descricao}
                                        </p>
                                      )}
                                    </div>

                                    <div className="mt-3.5 flex items-baseline justify-between border-t border-[#F2ECE2] pt-2.5 text-xs tabular-nums">
                                      <span className="text-[#52627A]">
                                        {formatTipoCobrancaBadge(
                                          sabor.preco,
                                          sabor.tipo_cobranca
                                        )}
                                      </span>
                                      {sabor.tipo_cobranca !==
                                        "sob_consulta" && (
                                        <span className="font-semibold text-[#1A2E4C]">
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
                  <div className="border-b border-[#EFE7DB] pb-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#946F38]">
                      Etapa 04 de 05
                    </p>
                    <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1A2E4C]">
                      Cobertura e adicionais
                    </h2>
                    <p className="mt-1.5 text-sm text-[#52627A]">
                      Sua torta já inclui acabamento artesanal. Se desejar,
                      selecione itens extras para personalizar ainda mais.
                    </p>
                  </div>

                  {/* Cobertura Inclusa */}
                  <div className="rounded-xl border border-[#E5D7C1] border-l-[3px] border-l-[#C59B5F] bg-[#FAF6F0] p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-serif text-xl font-semibold text-[#1A2E4C]">
                        Acabamento padrão do ateliê
                      </h3>
                      <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#946F38]">
                        Incluso no pedido
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#52627A] sm:text-sm">
                      Cobertura de chantilly cremoso, acabamento artesanal e
                      recheio generoso já fazem parte de todas as encomendas.
                    </p>

                    {coberturas.length > 0 && (
                      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {coberturas.map((cob) => {
                          const selected =
                            (selectedCobertura?.id ?? "") === cob.id;
                          return (
                            <button
                              key={cob.id}
                              type="button"
                              onClick={() => setSelectedCoberturaId(cob.id)}
                              className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs transition ${
                                selected
                                  ? "border-[#1A2E4C] bg-white font-semibold text-[#1A2E4C]"
                                  : "border-[#E5DBCC] bg-white/70 text-[#52627A] hover:border-[#C59B5F]"
                              }`}
                            >
                              <div>
                                <p className="font-semibold text-[#1A2E4C]">
                                  {cob.nome}
                                </p>
                                {cob.descricao && (
                                  <p className="mt-0.5 text-[11px] text-[#52627A]">
                                    {cob.descricao}
                                  </p>
                                )}
                              </div>
                              <span className="ml-3 shrink-0 text-[11px] font-semibold text-[#946F38]">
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

                  {/* Adicionais Opcionais */}
                  <div>
                    <div className="mb-3.5 flex items-baseline justify-between">
                      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#52627A]">
                        Personalização opcional
                      </p>
                      <span className="text-xs text-[#946F38]">
                        {selectedAdicionaisIds.length} selecionado(s)
                      </span>
                    </div>

                    {adicionais.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-[#DFD2BE] p-5 text-sm text-[#52627A]">
                        Nenhum adicional cadastrado no momento.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#EFE7DB] overflow-hidden rounded-xl border border-[#E8DFD1] bg-white">
                        {adicionais.map((add) => {
                          const checked = selectedAdicionaisIds.includes(
                            add.id
                          );
                          const hasCustomTopoValor =
                            selectedTopoPapelaria?.id === add.id &&
                            hasTopoPapelariaValor;
                          const isSobConsulta =
                            add.tipo_cobranca === "sob_consulta" &&
                            !hasCustomTopoValor;

                          return (
                            <button
                              key={add.id}
                              type="button"
                              onClick={() => toggleAdicional(add.id)}
                              className={`flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition ${
                                checked
                                  ? "bg-[#FAF6F0]"
                                  : "bg-white hover:bg-[#FAF6F0]/50"
                              }`}
                            >
                              <div className="flex items-start gap-3.5">
                                <span
                                  className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition ${
                                    checked
                                      ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                                      : "border-[#CFC1AC] bg-white"
                                  }`}
                                >
                                  {checked && <Check className="h-3 w-3" />}
                                </span>
                                <div>
                                  <p className="text-sm font-semibold text-[#1A2E4C]">
                                    {add.nome}
                                  </p>
                                  {add.descricao && (
                                    <p className="mt-0.5 text-xs text-[#52627A]">
                                      {add.descricao}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <span
                                className={`shrink-0 text-xs font-semibold tabular-nums ${
                                  isSobConsulta
                                    ? "rounded-full border border-[#DFC79F] bg-[#FAF3E6] px-2.5 py-0.5 text-[11px] text-[#946F38]"
                                    : "text-[#1A2E4C]"
                                }`}
                              >
                                {hasCustomTopoValor
                                  ? `+ ${formatCurrency(topoPapelariaValor)}`
                                  : isSobConsulta
                                    ? "Taxa a combinar"
                                    : formatTipoCobrancaBadge(
                                        add.preco,
                                        add.tipo_cobranca
                                      )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {selectedTopoPapelaria && (
                      <div className="mt-3.5 rounded-xl border border-[#DFC79F] bg-[#FAF6F0] p-4">
                        <label
                          htmlFor="topo-papelaria-valor"
                          className="text-xs font-bold uppercase tracking-[0.14em] text-[#946F38]"
                        >
                          Valor do topo de bolo em papelaria
                        </label>
                        <div className="mt-2 flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#52627A]">
                            R$
                          </span>
                          <input
                            id="topo-papelaria-valor"
                            type="text"
                            inputMode="decimal"
                            placeholder="Ex.: 30,00"
                            value={topoPapelariaValorInput}
                            onChange={(e) =>
                              setTopoPapelariaValorInput(e.target.value)
                            }
                            aria-invalid={topoPapelariaValorInvalido}
                            className={`w-full max-w-[180px] rounded-lg border bg-white px-3 py-2 text-sm font-semibold tabular-nums text-[#1A2E4C] outline-none transition focus:border-[#C59B5F] ${
                              topoPapelariaValorInvalido
                                ? "border-red-400"
                                : "border-[#DFD2BE]"
                            }`}
                          />
                          {hasTopoPapelariaValor && (
                            <span className="text-xs font-semibold tabular-nums text-[#946F38]">
                              + {formatCurrency(topoPapelariaValor)} no total
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#52627A]">
                          Se o topo já foi orçado, informe o valor combinado.
                          Ele entra no total do pedido e no sinal de 50%. Se
                          deixar em branco, vale a condição cadastrada para
                          esse adicional (preço fixo ou valor a confirmar no
                          atendimento).
                        </p>
                        {topoPapelariaValorInvalido && (
                          <p className="mt-1.5 text-xs font-semibold text-red-600">
                            Informe um valor válido maior que zero, ou apague
                            o campo.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Combo Cross-sell: Incluir Doces Gourmet & Bem-Casados no mesmo pedido */}
                  <div className="overflow-hidden rounded-2xl border border-[#DFC79F] bg-[#FAF6F0]/90">
                    <button
                      type="button"
                      onClick={() => setShowComboSweets((prev) => !prev)}
                      className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-[#F3ECE1]/70"
                    >
                      <div className="flex items-start gap-3">
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#946F38]" />
                        <div>
                          <p className="font-serif text-xl font-semibold text-[#1A2E4C]">
                            Quer incluir Doces Gourmet ou Bem-Casados na festa?
                          </p>
                          <p className="mt-0.5 text-xs text-[#52627A]">
                            {comboSweetsSummary.hasItems
                              ? `${comboSweetsSummary.lines.length} item(ns) adicionado(s) (+ ${formatCurrency(
                                  comboSweetsSummary.total
                                )})`
                              : "Opcional — monte tudo em um único pedido e facilite sua encomenda."}
                          </p>
                        </div>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#946F38] transition-transform duration-200 ${
                          showComboSweets ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {showComboSweets && (
                      <div className="border-t border-[#E5D7C1] p-4 sm:p-5">
                        <SweetsSelectorPanels
                          compact
                          config={sweetsConfig}
                          selection={comboSweets}
                          onChange={setComboSweets}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 5: Finalização e WhatsApp */}
              {step === 5 && (
                <form onSubmit={handleFinishOrder} className="space-y-6">
                  <div className="border-b border-[#EFE7DB] pb-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#946F38]">
                      Etapa 05 de 05
                    </p>
                    <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1A2E4C]">
                      Dados da encomenda
                    </h2>
                    <p className="mt-1.5 text-sm text-[#52627A]">
                      Informe seus dados para registrarmos seu pedido e abrir a
                      conversa com a mensagem pronta no WhatsApp.
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#E5D7C1] border-l-[3px] border-l-[#C59B5F] bg-[#FAF6F0] px-4 py-3.5 text-xs leading-relaxed text-[#1A2E4C] sm:text-[13px]">
                    <strong className="font-semibold">
                      Encomende com antecedência:
                    </strong>{" "}
                    pedimos pelo menos 24h (ideal 48h). Para reservar a data,
                    solicitamos 50% de sinal no fechamento pelo WhatsApp.
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label
                        htmlFor="cliente_nome"
                        className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#1A2E4C]"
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
                        className="w-full rounded-xl border border-[#E2D7C6] bg-white px-4 py-3 text-sm text-[#1A2E4C] outline-none transition focus:border-[#1A2E4C]"
                      />
                    </div>

                    <DateTimePicker
                      idPrefix="torta"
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
                  </div>

                  <div>
                    <label
                      htmlFor="observacoes"
                      className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#1A2E4C]"
                    >
                      Observações (tema, cores, escrita no bolo, restrições)
                    </label>
                    <textarea
                      id="observacoes"
                      rows={4}
                      value={observacoes}
                      onChange={(e) => setObservacoes(e.target.value)}
                      placeholder="Conte detalhes sobre a decoração, cores ou dedicatória..."
                      className="w-full rounded-xl border border-[#E2D7C6] bg-white px-4 py-3 text-sm text-[#1A2E4C] outline-none transition focus:border-[#1A2E4C]"
                    />
                  </div>

                  {submitError && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <div className="flex flex-col-reverse gap-3 border-t border-[#EFE7DB] pt-6 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => goToStep(4)}
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-[#DFD2BE] bg-white px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#1A2E4C] transition hover:border-[#C59B5F] hover:bg-[#FAF6F0]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Voltar
                    </button>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center justify-center gap-2.5 rounded-full bg-[#1A2E4C] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#FAF6F0] transition hover:bg-[#122138] disabled:cursor-not-allowed disabled:opacity-60"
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
                </form>
              )}

              {/* Step 1..4 Navigation */}
              {step < 5 && (
                <div className="mt-9 flex items-center justify-between gap-3 border-t border-[#EFE7DB] pt-6">
                  {step > 1 ? (
                    <button
                      type="button"
                      onClick={() => goToStep(step - 1)}
                      className="inline-flex items-center gap-2 rounded-full border border-[#DFD2BE] bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#1A2E4C] transition hover:border-[#C59B5F] hover:bg-[#FAF6F0]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Voltar
                    </button>
                  ) : (
                    <div />
                  )}

                  <button
                    type="button"
                    disabled={!canAdvanceFromStep(step)}
                    onClick={() => goToStep(step + 1)}
                    className="inline-flex items-center gap-2 rounded-full bg-[#1A2E4C] px-7 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#FAF6F0] transition hover:bg-[#122138] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Continuar
                    <ArrowRight className="h-3.5 w-3.5 text-[#E8CFA6]" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Signature Atelier Receipt (Desktop) */}
          <aside className="hidden lg:col-span-4 lg:sticky lg:top-24 lg:block">
            <div className="overflow-hidden rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] shadow-atelier">
              <div className="border-b border-[#EFE7DB] px-6 py-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#946F38]">
                  Comanda do Ateliê
                </p>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <h3 className="font-serif text-2xl font-semibold text-[#1A2E4C]">
                    Resumo do Pedido
                  </h3>
                  <span className="text-xs font-semibold tabular-nums text-[#52627A]">
                    {isWeightValid ? formatWeight(pesoKg) : "—"}
                  </span>
                </div>
              </div>

              {summaryDetails}

              <div className="bg-[#1A2E4C] px-6 py-5 text-[#FAF6F0]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[11px] uppercase tracking-[0.16em] text-[#FAF6F0]/75">
                    Valor estimado
                  </span>
                  <span className="font-serif text-3xl font-semibold tabular-nums text-[#FAF6F0]">
                    {formatCurrency(pricing.total)}
                  </span>
                </div>
                {pricing.total > 0 && (
                  <p className="mt-1.5 text-right text-[11px] font-medium tabular-nums text-[#E8CFA6]">
                    Sinal de 50% para reserva:{" "}
                    {formatCurrency(pricing.total / 2)}
                  </p>
                )}
                {pricing.temItensSobConsulta && (
                  <p className="mt-2.5 border-t border-[#FAF6F0]/15 pt-2.5 text-[11px] leading-relaxed text-[#E8CFA6]">
                    + Itens sob consulta com taxa personalizada a confirmar no
                    WhatsApp.
                  </p>
                )}
              </div>
            </div>
          </aside>
        </div>
          </>
        )}
      </section>

      {/* Galeria de Criações Reais (gerenciada pelo /admin) */}
      {vitrine.galeria.length > 0 && (
        <section className="border-t border-[#E8DFD1] bg-[#FFFDF9]/75 py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#946F38]">
                @deliciasdacarla82
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-[#1A2E4C] sm:text-4xl">
                Criações recentes do ateliê
              </h2>
            </div>

            <div className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {vitrine.galeria.map((foto, idx) => (
                <figure
                  key={foto.id}
                  className="group overflow-hidden rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] shadow-atelier"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    aria-label={`Ampliar foto: ${foto.legenda || "Criação do ateliê"}`}
                    className="relative block w-full overflow-hidden text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={foto.url}
                      alt={foto.legenda || "Torta artesanal Delícias da Carla"}
                      className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <span className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#1A2E4C]/75 text-[#FAF6F0] opacity-85 backdrop-blur-xs transition group-hover:opacity-100">
                      <ZoomIn className="h-4 w-4" />
                    </span>
                  </button>
                  {foto.legenda && (
                    <figcaption className="px-4 py-3 text-center font-serif text-base font-medium text-[#1A2E4C]">
                      {foto.legenda}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Depoimentos de Clientes (gerenciados pelo /admin) */}
      {vitrine.depoimentos.length > 0 && (
        <section className="border-t border-[#E8DFD1] py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#946F38]">
                Avaliações Reais
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-[#1A2E4C] sm:text-4xl">
                Carinho de quem já provou
              </h2>
            </div>

            <div className="mt-9 grid grid-cols-1 gap-5 md:grid-cols-3">
              {vitrine.depoimentos.map((dep) => (
                <blockquote
                  key={dep.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-6 shadow-atelier"
                >
                  <div>
                    <Quote className="h-5 w-5 text-[#C59B5F]" />
                    <p className="mt-3 text-sm leading-relaxed text-[#1A2E4C]">
                      &ldquo;{dep.texto}&rdquo;
                    </p>
                  </div>
                  <footer className="mt-5 border-t border-[#EFE7DB] pt-3">
                    <p className="font-serif text-lg font-semibold text-[#1A2E4C]">
                      {dep.cliente}
                    </p>
                    {dep.produto && (
                      <p className="text-[11px] font-medium text-[#946F38]">
                        {dep.produto}
                      </p>
                    )}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Mobile Bottom Sheet Drawer (Resumo expansível) */}
      {mobileSummaryOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-[#1A2E4C]/45 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileSummaryOpen(false)}
        >
          <div
            className="animate-sheet-up max-h-[80vh] w-full overflow-y-auto rounded-t-3xl border-t border-[#E8DFD1] bg-[#FFFDF9] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFE7DB] px-6 py-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#946F38]">
                  Comanda do Ateliê •{" "}
                  {isWeightValid ? formatWeight(pesoKg) : "—"}
                </p>
                <h3 className="font-serif text-2xl font-semibold text-[#1A2E4C]">
                  Resumo do Pedido
                </h3>
              </div>
              <button
                type="button"
                aria-label="Fechar resumo"
                onClick={() => setMobileSummaryOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8DFD1] bg-[#FAF6F0] text-[#1A2E4C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {summaryDetails}

            <div className="bg-[#1A2E4C] px-6 py-5 text-[#FAF6F0]">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] uppercase tracking-[0.16em] text-[#FAF6F0]/75">
                  Valor estimado
                </span>
                <span className="font-serif text-3xl font-semibold tabular-nums">
                  {formatCurrency(pricing.total)}
                </span>
              </div>
              {pricing.total > 0 && (
                <p className="mt-1.5 text-right text-[11px] font-medium tabular-nums text-[#E8CFA6]">
                  Sinal de 50% para reserva: {formatCurrency(pricing.total / 2)}
                </p>
              )}
              {pricing.temItensSobConsulta && (
                <p className="mt-2 text-[11px] text-[#E8CFA6]">
                  + Itens sob consulta com taxa personalizada a confirmar no
                  WhatsApp.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox for Gallery Photos */}
      {lightboxIndex !== null && vitrine.galeria[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E4C]/92 p-4 backdrop-blur-sm"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            aria-label="Fechar foto ampliada"
            onClick={() => setLightboxIndex(null)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>

          {vitrine.galeria.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Foto anterior"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((prev) =>
                    prev === null
                      ? null
                      : (prev - 1 + vitrine.galeria.length) %
                        vitrine.galeria.length
                  );
                }}
                className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 sm:left-6"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Próxima foto"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((prev) =>
                    prev === null ? null : (prev + 1) % vitrine.galeria.length
                  );
                }}
                className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 sm:right-6"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          <figure
            className="max-h-[88vh] max-w-4xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={vitrine.galeria[lightboxIndex].url}
              alt={
                vitrine.galeria[lightboxIndex].legenda ||
                "Torta artesanal Delícias da Carla"
              }
              className="max-h-[78vh] w-auto rounded-2xl object-contain shadow-2xl"
            />
            {vitrine.galeria[lightboxIndex].legenda && (
              <figcaption className="mt-3 text-center font-serif text-lg text-[#FAF6F0]">
                {vitrine.galeria[lightboxIndex].legenda}
              </figcaption>
            )}
          </figure>
        </div>
      )}

      {/* Mobile Sticky Bottom Bar with "Ver resumo" trigger */}
      {orderMode === "tortas" && (
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E8DFD1] bg-[#FFFDF9]/95 px-4 py-3 shadow-lg backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setMobileSummaryOpen(true)}
            className="flex flex-col items-start text-left"
          >
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#946F38]">
              Ver resumo
              <ChevronUp className="h-3 w-3" />
            </span>
            <span className="font-serif text-2xl font-semibold leading-none tabular-nums text-[#1A2E4C]">
              {formatCurrency(pricing.total)}
            </span>
          </button>

          {step < 5 ? (
            <button
              type="button"
              disabled={!canAdvanceFromStep(step)}
              onClick={() => goToStep(step + 1)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1A2E4C] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF6F0] transition hover:bg-[#122138] disabled:opacity-40"
            >
              Continuar
              <ArrowRight className="h-3.5 w-3.5 text-[#E8CFA6]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileSummaryOpen(true)}
              className="rounded-full border border-[#DFD2BE] bg-[#FAF6F0] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1A2E4C]"
            >
              Conferir pedido
            </button>
          )}
        </div>
      </div>
      )}
    </div>
  );
}

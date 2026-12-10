import type { Configuracao } from "@/types/database";

export const CARDAPIO_DOCES_KEY = "cardapio_doces";

export interface BemCasadoOpcao {
  id: string;
  nome: string;
  labelCurto: string;
  sabor: string;
  embalagem: string;
  preco: number;
  aPartirDe: boolean;
}

export interface SweetsMenuConfig {
  tradicionais: {
    precoCento: number;
    sabores: string[];
  };
  gourmet: {
    precoCento: number;
    sabores: string[];
    opcionalBicoTexto: string;
  };
  bemCasados: BemCasadoOpcao[];
}

export const DEFAULT_SWEETS_CONFIG: SweetsMenuConfig = {
  tradicionais: {
    precoCento: 150,
    sabores: [
      "Chocolate",
      "Chocolate Branco",
      "Coco",
      "Casadinho",
      "Bicho de Pé",
    ],
  },
  gourmet: {
    precoCento: 165,
    sabores: [
      "Brigadeiro de Ninho",
      "Brigadeiro de Chocolate",
      "Churros",
      "Surpresa de Uva",
    ],
    opcionalBicoTexto: "Aplicação de Nutella ou Doce de Leite no bico",
  },
  bemCasados: [
    {
      id: "tradicional-papel-crepom",
      nome: "Bem-Casado Tradicional (Doce de Leite) — Papel Crepom e Fita de Cetim",
      labelCurto: "Papel crepom e fita de cetim",
      sabor: "Tradicional (Doce de Leite)",
      embalagem: "Papel crepom e fita de cetim",
      preco: 5.5,
      aPartirDe: false,
    },
    {
      id: "tradicional-tecido",
      nome: "Bem-Casado Tradicional (Doce de Leite) — Tecido e Fita de Cetim",
      labelCurto: "Tecido e fita de cetim",
      sabor: "Tradicional (Doce de Leite)",
      embalagem: "Tecido e fita de cetim",
      preco: 7,
      aPartirDe: true,
    },
    {
      id: "ninho-papel-crepom",
      nome: "Bem-Casado Ninho com Nutella ou Geleia de Morango — Papel Crepom",
      labelCurto: "Papel crepom",
      sabor: "Ninho com Nutella ou Geleia de Morango",
      embalagem: "Papel crepom",
      preco: 10,
      aPartirDe: false,
    },
    {
      id: "ninho-tecido",
      nome: "Bem-Casado Ninho com Nutella ou Geleia de Morango — Tecido",
      labelCurto: "Tecido",
      sabor: "Ninho com Nutella ou Geleia de Morango",
      embalagem: "Tecido",
      preco: 12,
      aPartirDe: false,
    },
  ],
};

export function parseSweetsFromConfigs(
  configs: Pick<Configuracao, "chave" | "valor">[]
): SweetsMenuConfig {
  const raw = configs.find((c) => c.chave === CARDAPIO_DOCES_KEY)?.valor;
  if (!raw) return DEFAULT_SWEETS_CONFIG;

  try {
    const parsed = JSON.parse(raw) as Partial<SweetsMenuConfig>;
    const parsedBemCasados = Array.isArray(parsed.bemCasados)
      ? parsed.bemCasados
      : [];
    const isLegacyBemCasadosConfig =
      parsedBemCasados.length === 0 ||
      parsedBemCasados.some(
        (item) =>
          item.id === "papel_crepom" ||
          item.id === "tecido" ||
          !item.sabor?.trim() ||
          !item.embalagem?.trim()
      );

    return {
      tradicionais: {
        precoCento:
          Number(parsed.tradicionais?.precoCento) ||
          DEFAULT_SWEETS_CONFIG.tradicionais.precoCento,
        sabores:
          Array.isArray(parsed.tradicionais?.sabores) &&
          parsed.tradicionais.sabores.length > 0
            ? parsed.tradicionais.sabores.filter(Boolean)
            : DEFAULT_SWEETS_CONFIG.tradicionais.sabores,
      },
      gourmet: {
        precoCento:
          Number(parsed.gourmet?.precoCento) ||
          DEFAULT_SWEETS_CONFIG.gourmet.precoCento,
        sabores:
          Array.isArray(parsed.gourmet?.sabores) &&
          parsed.gourmet.sabores.length > 0
            ? parsed.gourmet.sabores.filter(Boolean)
            : DEFAULT_SWEETS_CONFIG.gourmet.sabores,
        opcionalBicoTexto:
          parsed.gourmet?.opcionalBicoTexto?.trim() ||
          DEFAULT_SWEETS_CONFIG.gourmet.opcionalBicoTexto,
      },
      // Configurações antigas tratavam sabor e embalagem como itens separados.
      // Ao detectar esse formato, usamos a tabela atual por sabor + embalagem.
      bemCasados: isLegacyBemCasadosConfig
        ? DEFAULT_SWEETS_CONFIG.bemCasados
        : parsedBemCasados.map((item, idx) => ({
            id: item.id || `bc-${idx}`,
            nome:
              item.nome ||
              `Bem-Casado ${item.sabor} — ${item.embalagem}`,
            labelCurto: item.labelCurto || item.embalagem,
            sabor: item.sabor || "Tradicional (Doce de Leite)",
            embalagem: item.embalagem || item.labelCurto || "Embalagem especial",
            preco: Number(item.preco) || 0,
            aPartirDe: Boolean(item.aPartirDe),
          })),
    };
  } catch {
    return DEFAULT_SWEETS_CONFIG;
  }
}

export interface SweetsSelectionState {
  qtdTradicionais: number;
  saboresTradicionais: string[];
  qtdGourmet: number;
  saboresGourmet: string[];
  comBicoEspecial: boolean;
  bemCasadosQtd: Record<string, number>;
}

export const EMPTY_SWEETS_SELECTION: SweetsSelectionState = {
  qtdTradicionais: 0,
  saboresTradicionais: [],
  qtdGourmet: 0,
  saboresGourmet: [],
  comBicoEspecial: false,
  bemCasadosQtd: {},
};

export const MAX_SABORES_POR_CENTO = 2;

export function normalizeSweetsSelection(
  selection?: Partial<SweetsSelectionState> | null
): SweetsSelectionState {
  if (!selection) return EMPTY_SWEETS_SELECTION;

  return {
    qtdTradicionais: Math.max(0, Number(selection.qtdTradicionais) || 0),
    saboresTradicionais: Array.isArray(selection.saboresTradicionais)
      ? [...new Set(selection.saboresTradicionais.filter(Boolean))].slice(
          0,
          MAX_SABORES_POR_CENTO
        )
      : [],
    qtdGourmet: Math.max(0, Number(selection.qtdGourmet) || 0),
    saboresGourmet: Array.isArray(selection.saboresGourmet)
      ? [...new Set(selection.saboresGourmet.filter(Boolean))].slice(
          0,
          MAX_SABORES_POR_CENTO
        )
      : [],
    comBicoEspecial: Boolean(selection.comBicoEspecial),
    bemCasadosQtd:
      selection.bemCasadosQtd && typeof selection.bemCasadosQtd === "object"
        ? selection.bemCasadosQtd
        : {},
  };
}

export interface SweetsSummaryLine {
  label: string;
  detail?: string;
  subtotal: number;
  aPartirDe?: boolean;
}

export function computeSweetsSummary(
  rawSelection: SweetsSelectionState,
  config: SweetsMenuConfig
) {
  const selection = normalizeSweetsSelection(rawSelection);
  const lines: SweetsSummaryLine[] = [];
  let temSobConsulta = false;

  if (selection.qtdTradicionais > 0) {
    lines.push({
      label: `${selection.qtdTradicionais} cento(s) — Doces Tradicionais`,
      detail:
        selection.saboresTradicionais.length > 0
          ? `Sabores: ${selection.saboresTradicionais.join(", ")}`
          : "Sabores a definir",
      subtotal: selection.qtdTradicionais * config.tradicionais.precoCento,
    });
  }

  if (selection.qtdGourmet > 0) {
    lines.push({
      label: `${selection.qtdGourmet} cento(s) — Brigadeiros Gourmet`,
      detail:
        selection.saboresGourmet.length > 0
          ? `Sabores: ${selection.saboresGourmet.join(", ")}`
          : "Sabores a definir",
      subtotal: selection.qtdGourmet * config.gourmet.precoCento,
    });

    if (selection.comBicoEspecial) {
      temSobConsulta = true;
    }
  }

  for (const opt of config.bemCasados) {
    const qty = selection.bemCasadosQtd[opt.id] ?? 0;
    if (qty > 0) {
      if (opt.aPartirDe) temSobConsulta = true;
      lines.push({
        label: `${qty}x ${opt.nome}`,
        detail: `${opt.aPartirDe ? "A partir de " : ""}R$ ${opt.preco
          .toFixed(2)
          .replace(".", ",")} cada`,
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
}

import type { Configuracao } from "@/types/database";

export const CARDAPIO_DOCES_KEY = "cardapio_doces";

export interface BemCasadoOpcao {
  id: string;
  nome: string;
  labelCurto: string;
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
  ],
};

export function parseSweetsFromConfigs(
  configs: Pick<Configuracao, "chave" | "valor">[]
): SweetsMenuConfig {
  const raw = configs.find((c) => c.chave === CARDAPIO_DOCES_KEY)?.valor;
  if (!raw) return DEFAULT_SWEETS_CONFIG;

  try {
    const parsed = JSON.parse(raw) as Partial<SweetsMenuConfig>;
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
      bemCasados:
        Array.isArray(parsed.bemCasados) && parsed.bemCasados.length > 0
          ? parsed.bemCasados.map((item, idx) => ({
              id: item.id || `bc-${idx}`,
              nome: item.nome || item.labelCurto || "Bem-Casado",
              labelCurto: item.labelCurto || item.nome || "Bem-Casado",
              preco: Number(item.preco) || 0,
              aPartirDe: Boolean(item.aPartirDe),
            }))
          : DEFAULT_SWEETS_CONFIG.bemCasados,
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

export interface SweetsSummaryLine {
  label: string;
  detail?: string;
  subtotal: number;
  aPartirDe?: boolean;
}

export function computeSweetsSummary(
  selection: SweetsSelectionState,
  config: SweetsMenuConfig
) {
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

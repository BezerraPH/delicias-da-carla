import type { PedidoAdicional, TipoCobranca } from "@/types/database";

export function formatCurrency(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(safe);
}

export function formatWeight(kg: number): string {
  const safe = Number.isFinite(kg) ? kg : 0;
  const formatted = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  }).format(safe);
  return `${formatted} kg`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatTipoCobrancaBadge(
  preco: number,
  tipo: TipoCobranca
): string {
  switch (tipo) {
    case "por_kg":
      return `${formatCurrency(preco)}/kg`;
    case "fixo":
      return `+ ${formatCurrency(preco)}`;
    case "incluso":
      return "Incluso";
    case "sob_consulta":
      return "Taxa a combinar";
  }
}

export function sanitizePhoneNumber(phone: string): string {
  return phone.replace(/\D/g, "");
}

export const DEFAULT_WHATSAPP_TEMPLATE = `Olá, *Delícias da Carla*! Gostaria de fazer uma encomenda:

*Cliente:* {cliente}
*Entrega desejada:* {data_entrega}

*Detalhes do Pedido:*
• *Produto:* {produto}
• *Peso:* {peso}
• *Massa:* {massa}
• *Sabor:* {sabor} ({categoria_sabor})
• *Cobertura:* {cobertura}
• *Adicionais:* {adicionais}
• *Observações:* {observacoes}

*Valor estimado:* {total}

Aguardo a confirmação da disponibilidade!`;

export const WHATSAPP_PLACEHOLDERS = [
  { token: "{cliente}", label: "Cliente" },
  { token: "{data_entrega}", label: "Data de Entrega" },
  { token: "{produto}", label: "Produto" },
  { token: "{peso}", label: "Peso" },
  { token: "{massa}", label: "Massa" },
  { token: "{sabor}", label: "Sabor" },
  { token: "{categoria_sabor}", label: "Categoria do Sabor" },
  { token: "{cobertura}", label: "Cobertura" },
  { token: "{adicionais}", label: "Adicionais" },
  { token: "{observacoes}", label: "Observações" },
  { token: "{total}", label: "Total" },
] as const;

export interface WhatsAppMessagePayload {
  cliente: string;
  dataEntrega: string;
  produto: string;
  pesoKg: number;
  massa: string;
  sabor: string;
  categoriaSabor: string;
  cobertura: string;
  adicionais: PedidoAdicional[];
  observacoes: string;
  valorEstimado: number;
  temItensSobConsulta: boolean;
}

export function formatAdicionaisForMessage(
  adicionais: PedidoAdicional[]
): string {
  if (!adicionais.length) return "Nenhum";
  return adicionais
    .map((item) => {
      if (item.tipo_cobranca === "sob_consulta") {
        return `${item.nome} (Taxa a combinar)`;
      }
      if (item.tipo_cobranca === "fixo" && item.preco > 0) {
        return `${item.nome} (+ ${formatCurrency(item.preco)})`;
      }
      return item.nome;
    })
    .join(", ");
}

export function buildWhatsAppMessage(
  template: string,
  payload: WhatsAppMessagePayload
): string {
  const baseTemplate = template?.trim() || DEFAULT_WHATSAPP_TEMPLATE;
  const adicionaisText = formatAdicionaisForMessage(payload.adicionais);
  const observacoesText = payload.observacoes.trim() || "Sem observações";
  const totalText = formatCurrency(payload.valorEstimado);

  const replacements: Record<string, string> = {
    "{cliente}": payload.cliente.trim(),
    "{data_entrega}": payload.dataEntrega.trim() || "A combinar",
    "{produto}": payload.produto,
    "{peso}": formatWeight(payload.pesoKg),
    "{massa}": payload.massa,
    "{sabor}": payload.sabor,
    "{categoria_sabor}": payload.categoriaSabor || "Padrão",
    "{cobertura}": payload.cobertura,
    "{adicionais}": adicionaisText,
    "{observacoes}": observacoesText,
    "{total}": totalText,
  };

  let message = baseTemplate;
  for (const [token, value] of Object.entries(replacements)) {
    message = message.split(token).join(value);
  }

  if (payload.temItensSobConsulta) {
    message +=
      "\n\n⚠️ *Obs.:* Este pedido possui adicionais com taxa personalizada a confirmar no atendimento.";
  }

  return message;
}

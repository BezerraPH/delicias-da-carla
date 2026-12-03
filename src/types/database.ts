export type CategoriaCatalogo =
  | "produto"
  | "massa"
  | "sabor"
  | "cobertura"
  | "adicional";

export type SubcategoriaSabor = "Tradicional" | "Especial" | "Premium";

export type TipoCobranca = "por_kg" | "fixo" | "incluso" | "sob_consulta";

export type StatusPedido =
  | "Pendente"
  | "Confirmado"
  | "Em Produção"
  | "Concluído"
  | "Cancelado";

export interface OpcaoCatalogo {
  id: string;
  categoria: CategoriaCatalogo;
  subcategoria: string | null;
  nome: string;
  descricao: string | null;
  preco: number;
  tipo_cobranca: TipoCobranca;
  ativo: boolean;
  ordem: number;
}

export interface OpcaoCatalogoInput {
  categoria: CategoriaCatalogo;
  subcategoria: string | null;
  nome: string;
  descricao: string | null;
  preco: number;
  tipo_cobranca: TipoCobranca;
  ativo: boolean;
  ordem: number;
}

export interface PedidoAdicional {
  nome: string;
  preco: number;
  tipo_cobranca: TipoCobranca;
}

export interface Pedido {
  id: string;
  codigo_pedido: number;
  cliente_nome: string;
  data_entrega: string;
  produto: string;
  peso_kg: number;
  massa: string;
  sabor: string;
  categoria_sabor: string;
  cobertura: string;
  adicionais: PedidoAdicional[];
  observacoes: string;
  valor_estimado: number;
  valor_final: number | null;
  tem_itens_sob_consulta: boolean;
  status: StatusPedido;
  criado_em: string;
}

export interface PedidoInsert {
  cliente_nome: string;
  data_entrega: string;
  produto: string;
  peso_kg: number;
  massa: string;
  sabor: string;
  categoria_sabor: string;
  cobertura: string;
  adicionais: PedidoAdicional[];
  observacoes: string;
  valor_estimado: number;
  valor_final?: number | null;
  tem_itens_sob_consulta: boolean;
  status?: StatusPedido;
}

export interface Configuracao {
  chave: string;
  valor: string;
  descricao: string | null;
}

export interface GaleriaFoto {
  id: string;
  url: string;
  legenda: string;
}

export interface Depoimento {
  id: string;
  cliente: string;
  texto: string;
  produto?: string;
}

export interface VitrineConfig {
  heroFotoUrl: string;
  heroFotoLegenda: string;
  galeria: GaleriaFoto[];
  depoimentos: Depoimento[];
}

export const STATUS_PEDIDO_OPTIONS: StatusPedido[] = [
  "Pendente",
  "Confirmado",
  "Em Produção",
  "Concluído",
  "Cancelado",
];

export const CATEGORIAS_CATALOGO: {
  value: CategoriaCatalogo;
  label: string;
  plural: string;
}[] = [
  { value: "produto", label: "Produto", plural: "Produtos" },
  { value: "massa", label: "Massa", plural: "Massas" },
  { value: "sabor", label: "Sabor / Recheio", plural: "Sabores / Recheios" },
  { value: "cobertura", label: "Cobertura", plural: "Coberturas" },
  { value: "adicional", label: "Adicional", plural: "Adicionais" },
];

export const SUBCATEGORIAS_SABOR: SubcategoriaSabor[] = [
  "Tradicional",
  "Especial",
  "Premium",
];

export const TIPOS_COBRANCA: { value: TipoCobranca; label: string }[] = [
  { value: "por_kg", label: "Por kg (R$/kg)" },
  { value: "fixo", label: "Valor fixo (R$)" },
  { value: "incluso", label: "Incluso" },
  { value: "sob_consulta", label: "Sob consulta (Taxa a combinar)" },
];

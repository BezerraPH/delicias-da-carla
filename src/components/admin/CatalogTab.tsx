"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  Loader2,
  Pencil,
  Plus,
  Power,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { formatTipoCobrancaBadge } from "@/lib/formatters";
import { SweetsCatalogEditor } from "@/components/admin/SweetsCatalogEditor";
import {
  CATEGORIAS_CATALOGO,
  SUBCATEGORIAS_SABOR,
  TIPOS_COBRANCA,
  type CategoriaCatalogo,
  type OpcaoCatalogo,
  type OpcaoCatalogoInput,
  type TipoCobranca,
} from "@/types/database";

const DEFAULT_TIPO_BY_CATEGORY: Record<CategoriaCatalogo, TipoCobranca> = {
  produto: "incluso",
  massa: "incluso",
  sabor: "por_kg",
  cobertura: "incluso",
  adicional: "fixo",
};

export function CatalogTab() {
  const [items, setItems] = useState<OpcaoCatalogo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<
    CategoriaCatalogo | "doces"
  >("sabor");

  // Modal / Form state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [formState, setFormState] = useState<OpcaoCatalogoInput>({
    categoria: "sabor",
    subcategoria: "Tradicional",
    nome: "",
    descricao: "",
    preco: 100,
    tipo_cobranca: "por_kg",
    ativo: true,
    ordem: 1,
  });

  async function loadCatalogData() {
    const { data, error: fetchError } = await supabase
      .from("opcoes_catalogo")
      .select("*")
      .order("ordem", { ascending: true })
      .order("nome", { ascending: true });

    if (fetchError) {
      return {
        items: [] as OpcaoCatalogo[],
        error: `Erro ao carregar cardápio: ${fetchError.message}`,
      };
    }

    const parsed = (data ?? []).map((row) => ({
      ...row,
      preco: Number(row.preco) || 0,
      ordem: Number(row.ordem) || 0,
    })) as OpcaoCatalogo[];

    return { items: parsed, error: null as string | null };
  }

  async function fetchCatalog() {
    setLoading(true);
    setError(null);
    const result = await loadCatalogData();
    if (result.error) {
      setError(result.error);
    } else {
      setItems(result.items);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    loadCatalogData().then((result) => {
      if (!active) return;
      if (result.error) {
        setError(result.error);
      } else {
        setItems(result.items);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredItems = useMemo(
    () => items.filter((item) => item.categoria === selectedCategory),
    [items, selectedCategory]
  );

  function openNewForm() {
    const activeCat: CategoriaCatalogo =
      selectedCategory === "doces" ? "sabor" : selectedCategory;
    const nextOrder =
      filteredItems.reduce((max, i) => Math.max(max, i.ordem), 0) + 1;

    setEditingId(null);
    setFormState({
      categoria: activeCat,
      subcategoria: activeCat === "sabor" ? "Tradicional" : null,
      nome: "",
      descricao: "",
      preco: activeCat === "sabor" ? 100 : 0,
      tipo_cobranca: DEFAULT_TIPO_BY_CATEGORY[activeCat],
      ativo: true,
      ordem: nextOrder,
    });
    setIsFormOpen(true);
  }

  function openEditForm(item: OpcaoCatalogo) {
    setEditingId(item.id);
    setFormState({
      categoria: item.categoria,
      subcategoria: item.subcategoria,
      nome: item.nome,
      descricao: item.descricao ?? "",
      preco: item.preco,
      tipo_cobranca: item.tipo_cobranca,
      ativo: item.ativo,
      ordem: item.ordem,
    });
    setIsFormOpen(true);
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingId(null);
  }

  async function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!formState.nome.trim()) {
      setError("Informe o nome do item.");
      return;
    }

    setSaving(true);

    const payload: OpcaoCatalogoInput = {
      categoria: formState.categoria,
      subcategoria:
        formState.categoria === "sabor"
          ? formState.subcategoria?.trim() || "Tradicional"
          : formState.subcategoria?.trim() || null,
      nome: formState.nome.trim(),
      descricao: formState.descricao?.trim() || null,
      preco:
        formState.tipo_cobranca === "incluso" ||
        formState.tipo_cobranca === "sob_consulta"
          ? 0
          : Number(formState.preco) || 0,
      tipo_cobranca: formState.tipo_cobranca,
      ativo: formState.ativo,
      ordem: Number(formState.ordem) || 0,
    };

    if (editingId) {
      const { error: updateError } = await supabase
        .from("opcoes_catalogo")
        .update(payload)
        .eq("id", editingId);

      if (updateError) {
        setError(`Erro ao atualizar item: ${updateError.message}`);
        setSaving(false);
        return;
      }
    } else {
      const { error: insertError } = await supabase
        .from("opcoes_catalogo")
        .insert(payload);

      if (insertError) {
        setError(`Erro ao criar item: ${insertError.message}`);
        setSaving(false);
        return;
      }
    }

    setSelectedCategory(payload.categoria);
    closeForm();
    setSaving(false);
    await fetchCatalog();
  }

  async function handleToggleActive(item: OpcaoCatalogo) {
    setTogglingId(item.id);
    setError(null);

    const { error: updateError } = await supabase
      .from("opcoes_catalogo")
      .update({ ativo: !item.ativo })
      .eq("id", item.id);

    if (updateError) {
      setError(`Não foi possível alterar o status: ${updateError.message}`);
    } else {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, ativo: !item.ativo } : i))
      );
    }

    setTogglingId(null);
  }

  async function handleDeleteItem(item: OpcaoCatalogo) {
    const confirmed = window.confirm(
      `Excluir "${item.nome}" do cardápio? Se quiser apenas ocultar temporariamente, use o botão Desativar.`
    );
    if (!confirmed) return;

    setDeletingId(item.id);
    setError(null);

    const { error: deleteError } = await supabase
      .from("opcoes_catalogo")
      .delete()
      .eq("id", item.id);

    if (deleteError) {
      setError(`Não foi possível excluir: ${deleteError.message}`);
    } else {
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    }

    setDeletingId(null);
  }

  return (
    <div className="space-y-6">
      {/* Category Selector & Add Button */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIAS_CATALOGO.map((cat) => {
            const count = items.filter((i) => i.categoria === cat.value).length;
            const active = selectedCategory === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => setSelectedCategory(cat.value)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-[#1A2E4C] text-[#FAF6F0]"
                    : "bg-[#FAF6F0] text-[#4A5B75] hover:bg-[#EFE3CE]/60 hover:text-[#1A2E4C]"
                }`}
              >
                {cat.plural}
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active
                      ? "bg-[#C59B5F]/25 text-[#EFE3CE]"
                      : "bg-white text-[#9B753D]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("doces");
              setIsFormOpen(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              selectedCategory === "doces"
                ? "bg-[#1A2E4C] text-[#FAF6F0]"
                : "bg-[#FAF6F0] text-[#4A5B75] hover:bg-[#EFE3CE]/60 hover:text-[#1A2E4C]"
            }`}
          >
            Doces & Bem-Casados
          </button>
        </div>

        {selectedCategory !== "doces" && (
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1A2E4C] px-4 py-2.5 text-xs font-semibold text-[#FAF6F0] shadow-xs transition hover:bg-[#13223A]"
          >
            <Plus className="h-4 w-4 text-[#C59B5F]" />
            Adicionar item
          </button>
        )}
      </div>

      {selectedCategory === "doces" ? (
        <SweetsCatalogEditor />
      ) : (
        <>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Add / Edit Form Drawer */}
      {isFormOpen && (
        <form
          onSubmit={handleSaveItem}
          className="rounded-3xl border border-[#C59B5F]/50 bg-[#FFFDF9] p-5 shadow-sm sm:p-6"
        >
          <div className="mb-5 flex items-center justify-between border-b border-[#E8DFD1] pb-3">
            <h3 className="font-serif text-xl font-bold text-[#1A2E4C]">
              {editingId ? "Editar item do cardápio" : "Novo item do cardápio"}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg p-1.5 text-[#4A5B75] transition hover:bg-[#FAF6F0] hover:text-[#1A2E4C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]">
                Categoria *
              </label>
              <select
                value={formState.categoria}
                onChange={(e) => {
                  const cat = e.target.value as CategoriaCatalogo;
                  setFormState((prev) => ({
                    ...prev,
                    categoria: cat,
                    subcategoria:
                      cat === "sabor"
                        ? prev.subcategoria || "Tradicional"
                        : null,
                    tipo_cobranca: DEFAULT_TIPO_BY_CATEGORY[cat],
                  }));
                }}
                className="w-full rounded-xl border border-[#E8DFD1] bg-white px-3.5 py-2.5 text-sm text-[#1A2E4C] outline-none focus:border-[#C59B5F]"
              >
                {CATEGORIAS_CATALOGO.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]">
                Nome *
              </label>
              <input
                type="text"
                required
                value={formState.nome}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, nome: e.target.value }))
                }
                placeholder="Ex.: Ninho com Morango"
                className="w-full rounded-xl border border-[#E8DFD1] bg-white px-3.5 py-2.5 text-sm text-[#1A2E4C] outline-none focus:border-[#C59B5F]"
              />
            </div>

            {formState.categoria === "sabor" ? (
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]">
                  Subcategoria (Linha)
                </label>
                <select
                  value={formState.subcategoria ?? "Tradicional"}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      subcategoria: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[#E8DFD1] bg-white px-3.5 py-2.5 text-sm text-[#1A2E4C] outline-none focus:border-[#C59B5F]"
                >
                  {SUBCATEGORIAS_SABOR.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]">
                  Subcategoria (opcional)
                </label>
                <input
                  type="text"
                  value={formState.subcategoria ?? ""}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      subcategoria: e.target.value || null,
                    }))
                  }
                  placeholder="Opcional"
                  className="w-full rounded-xl border border-[#E8DFD1] bg-white px-3.5 py-2.5 text-sm text-[#1A2E4C] outline-none focus:border-[#C59B5F]"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]">
                Tipo de Cobrança *
              </label>
              <select
                value={formState.tipo_cobranca}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    tipo_cobranca: e.target.value as TipoCobranca,
                  }))
                }
                className="w-full rounded-xl border border-[#E8DFD1] bg-white px-3.5 py-2.5 text-sm text-[#1A2E4C] outline-none focus:border-[#C59B5F]"
              >
                {TIPOS_COBRANCA.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]">
                Preço (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                disabled={
                  formState.tipo_cobranca === "incluso" ||
                  formState.tipo_cobranca === "sob_consulta"
                }
                value={formState.preco}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    preco: parseFloat(e.target.value) || 0,
                  }))
                }
                className="w-full rounded-xl border border-[#E8DFD1] bg-white px-3.5 py-2.5 text-sm text-[#1A2E4C] outline-none focus:border-[#C59B5F] disabled:bg-[#FAF6F0] disabled:text-[#4A5B75]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]">
                Ordem de exibição
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={formState.ordem}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    ordem: parseInt(e.target.value, 10) || 0,
                  }))
                }
                className="w-full rounded-xl border border-[#E8DFD1] bg-white px-3.5 py-2.5 text-sm text-[#1A2E4C] outline-none focus:border-[#C59B5F]"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]">
                Descrição (opcional)
              </label>
              <input
                type="text"
                value={formState.descricao ?? ""}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    descricao: e.target.value,
                  }))
                }
                placeholder="Breve descrição apetitosa exibida para o cliente"
                className="w-full rounded-xl border border-[#E8DFD1] bg-white px-3.5 py-2.5 text-sm text-[#1A2E4C] outline-none focus:border-[#C59B5F]"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#E8DFD1] pt-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#1A2E4C]">
              <input
                type="checkbox"
                checked={formState.ativo}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, ativo: e.target.checked }))
                }
                className="h-4 w-4 rounded border-[#C59B5F] accent-[#1A2E4C]"
              />
              Item ativo e visível para clientes
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeForm}
                className="rounded-xl border border-[#E8DFD1] bg-white px-4 py-2 text-xs font-semibold text-[#4A5B75] hover:text-[#1A2E4C]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1A2E4C] px-5 py-2 text-xs font-semibold text-[#FAF6F0] transition hover:bg-[#13223A] disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5 text-[#C59B5F]" />
                )}
                {editingId ? "Salvar alterações" : "Criar item"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Items List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-[#E8DFD1] bg-[#FFFDF9] py-16">
          <Loader2 className="h-6 w-6 animate-spin text-[#C59B5F]" />
          <p className="mt-2 text-sm text-[#4A5B75]">Carregando itens...</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#E8DFD1] bg-[#FFFDF9] p-12 text-center">
          <p className="font-serif text-lg font-semibold text-[#1A2E4C]">
            Nenhum item nesta categoria
          </p>
          <p className="mt-1 text-xs text-[#4A5B75]">
            Clique em &ldquo;Adicionar item&rdquo; para cadastrar uma nova opção.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] shadow-xs">
          <div className="divide-y divide-[#F3ECE1]">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className={`flex flex-col gap-3 p-4 transition sm:flex-row sm:items-center sm:justify-between ${
                  !item.ativo ? "bg-[#FAF6F0]/70 opacity-75" : ""
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#F3ECE1] px-2 py-0.5 text-[11px] font-bold text-[#9B753D]">
                      #{item.ordem}
                    </span>
                    <h4 className="font-semibold text-[#1A2E4C]">{item.nome}</h4>
                    {item.subcategoria && (
                      <span className="rounded-full bg-[#EFE3CE] px-2.5 py-0.5 text-[11px] font-semibold text-[#9B753D]">
                        {item.subcategoria}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        item.ativo
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {item.ativo ? "Ativo" : "Inativo"}
                    </span>
                  </div>
                  {item.descricao && (
                    <p className="mt-1 text-xs text-[#4A5B75]">
                      {item.descricao}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  <span className="rounded-xl bg-[#FAF6F0] px-3 py-1.5 text-xs font-bold text-[#1A2E4C] ring-1 ring-[#E8DFD1]">
                    {formatTipoCobrancaBadge(item.preco, item.tipo_cobranca)}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={togglingId === item.id}
                      onClick={() => void handleToggleActive(item)}
                      title={item.ativo ? "Desativar item" : "Ativar item"}
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                        item.ativo
                          ? "border-[#E8DFD1] bg-white text-[#4A5B75] hover:border-amber-300 hover:text-amber-700"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      <span className="hidden md:inline">
                        {item.ativo ? "Desativar" : "Ativar"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      title="Editar item"
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E8DFD1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1A2E4C] transition hover:border-[#C59B5F] hover:bg-[#FAF6F0]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span className="hidden md:inline">Editar</span>
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => void handleDeleteItem(item)}
                      title="Excluir item"
                      className="inline-flex items-center justify-center rounded-xl border border-[#E8DFD1] bg-white p-1.5 text-rose-600 transition hover:border-rose-200 hover:bg-rose-50 disabled:opacity-50"
                    >
                      {deletingId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}

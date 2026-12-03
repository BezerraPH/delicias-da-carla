"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Quote,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  compressImageToDataUrl,
  EMPTY_VITRINE,
  parseVitrineFromConfigs,
  VITRINE_DEPOIMENTOS_KEY,
  VITRINE_FOTOS_KEY,
} from "@/lib/vitrine";
import type { Configuracao, Depoimento, GaleriaFoto } from "@/types/database";

const MAX_GALERIA = 6;

export function ShowcaseTab() {
  const [heroFotoUrl, setHeroFotoUrl] = useState("");
  const [heroFotoLegenda, setHeroFotoLegenda] = useState("");
  const [galeria, setGaleria] = useState<GaleriaFoto[]>([]);
  const [depoimentos, setDepoimentos] = useState<Depoimento[]>([]);

  // New testimonial draft
  const [novoCliente, setNovoCliente] = useState("");
  const [novoProduto, setNovoProduto] = useState("");
  const [novoTexto, setNovoTexto] = useState("");

  const [loading, setLoading] = useState(true);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [uploadingGaleria, setUploadingGaleria] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rlsHint, setRlsHint] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      const { data, error: fetchError } = await supabase
        .from("configuracoes")
        .select("chave, valor")
        .in("chave", [VITRINE_FOTOS_KEY, VITRINE_DEPOIMENTOS_KEY]);

      if (!active) return;

      if (fetchError) {
        setError(`Erro ao carregar vitrine: ${fetchError.message}`);
        setLoading(false);
        return;
      }

      const parsed = parseVitrineFromConfigs(
        (data ?? []) as Pick<Configuracao, "chave" | "valor">[]
      );
      setHeroFotoUrl(parsed.heroFotoUrl);
      setHeroFotoLegenda(parsed.heroFotoLegenda);
      setGaleria(parsed.galeria);
      setDepoimentos(parsed.depoimentos);
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleHeroUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingHero(true);
    setError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 1100, 0.82);
      setHeroFotoUrl(dataUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao processar a foto."
      );
    } finally {
      setUploadingHero(false);
    }
  }

  async function handleGaleriaUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;

    const remaining = MAX_GALERIA - galeria.length;
    if (remaining <= 0) {
      setError(`A galeria permite até ${MAX_GALERIA} fotos.`);
      return;
    }

    setUploadingGaleria(true);
    setError(null);
    try {
      const selected = files.slice(0, remaining);
      const added: GaleriaFoto[] = [];
      for (const file of selected) {
        const url = await compressImageToDataUrl(file, 900, 0.8);
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url,
          legenda: "",
        });
      }
      setGaleria((prev) => [...prev, ...added]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao processar as fotos."
      );
    } finally {
      setUploadingGaleria(false);
    }
  }

  function handleAddDepoimento() {
    if (!novoCliente.trim() || !novoTexto.trim()) {
      setError("Preencha o nome do cliente e o texto do depoimento.");
      return;
    }

    setError(null);
    const novo: Depoimento = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      cliente: novoCliente.trim(),
      produto: novoProduto.trim() || undefined,
      texto: novoTexto.trim(),
    };

    setDepoimentos((prev) => [novo, ...prev]);
    setNovoCliente("");
    setNovoProduto("");
    setNovoTexto("");
  }

  async function handleSaveAll() {
    setSaving(true);
    setSaved(false);
    setError(null);
    setRlsHint(false);

    const fotosJson = JSON.stringify({
      heroFotoUrl: heroFotoUrl.trim(),
      heroFotoLegenda: heroFotoLegenda.trim(),
      galeria,
    });

    const depoimentosJson = JSON.stringify(depoimentos);

    const { error: upsertError } = await supabase.from("configuracoes").upsert(
      [
        {
          chave: VITRINE_FOTOS_KEY,
          valor: fotosJson,
          descricao: "Foto principal do topo e galeria de criações da vitrine",
        },
        {
          chave: VITRINE_DEPOIMENTOS_KEY,
          valor: depoimentosJson,
          descricao: "Depoimentos reais de clientes exibidos na loja",
        },
      ],
      { onConflict: "chave" }
    );

    if (upsertError) {
      setError(`Não foi possível salvar a vitrine: ${upsertError.message}`);
      if (
        upsertError.message.toLowerCase().includes("row-level security") ||
        upsertError.code === "42501"
      ) {
        setRlsHint(true);
      }
    } else {
      setSaved(true);
      setTimeout(() => setSaved(false), 3500);
    }

    setSaving(false);
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-[#E8DFD1] bg-[#FFFDF9] py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[#C59B5F]" />
        <p className="mt-2 text-sm text-[#4A5B75]">
          Carregando fotos e depoimentos…
        </p>
      </div>
    );
  }

  // Keep reference to EMPTY_VITRINE unused warning free if needed
  void EMPTY_VITRINE;

  return (
    <div className="space-y-6">
      {/* Top Save Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#1A2E4C]">
            Vitrine do Site (Fotos & Depoimentos)
          </h2>
          <p className="text-xs text-[#52627A]">
            Adicione fotos reais dos bolos e avaliações de clientes. Depois de
            editar, clique em <strong>Salvar Vitrine</strong>.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <Check className="h-4 w-4" />
              Salvo no site!
            </span>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveAll()}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1A2E4C] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF6F0] transition hover:bg-[#122138] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E8CFA6]" />
            ) : (
              <Save className="h-3.5 w-3.5 text-[#E8CFA6]" />
            )}
            Salvar Vitrine
          </button>
        </div>
      </div>

      {error && (
        <div className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <div className="flex items-start gap-2 font-medium">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          {rlsHint && (
            <div className="rounded-xl bg-white p-3 text-[#1A2E4C] ring-1 ring-rose-200">
              <p className="font-semibold">
                Permissão necessária uma única vez no Supabase:
              </p>
              <p className="mt-1 text-[11px] text-[#52627A]">
                A tabela <code>configuracoes</code> permite atualizar chaves
                existentes, mas ainda não permite criar novas chaves. Rode este
                comando no <strong>SQL Editor</strong> do Supabase e clique em
                Salvar novamente:
              </p>
              <pre className="mt-2 overflow-x-auto rounded-lg bg-[#FAF6F0] p-2.5 font-mono text-[11px] text-[#1A2E4C]">
{`CREATE POLICY "Permitir insert configuracoes autenticado"
ON configuracoes FOR INSERT TO authenticated WITH CHECK (true);`}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* 1. Foto Principal do Topo (Hero) */}
      <section className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE7DB] pb-3">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#1A2E4C]">
              1. Foto principal do topo (Destaque)
            </h3>
            <p className="text-xs text-[#52627A]">
              Aparece logo na entrada do site ao lado do título principal.
              Recomendamos uma foto horizontal bem iluminada.
            </p>
          </div>
          {heroFotoUrl && (
            <button
              type="button"
              onClick={() => {
                setHeroFotoUrl("");
                setHeroFotoLegenda("");
              }}
              className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remover foto
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-12 md:items-center">
          <div className="md:col-span-5">
            {heroFotoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={heroFotoUrl}
                alt="Prévia da foto principal"
                className="aspect-[4/3] w-full rounded-xl border border-[#E8DFD1] object-cover"
              />
            ) : (
              <div className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#D8CBB8] bg-[#FAF6F0] p-4 text-center">
                <ImagePlus className="h-7 w-7 text-[#C59B5F]" />
                <p className="mt-2 text-xs font-medium text-[#52627A]">
                  Nenhuma foto principal selecionada
                </p>
              </div>
            )}
          </div>

          <div className="space-y-4 md:col-span-7">
            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#C59B5F] bg-[#FAF6F0] px-4 py-2.5 text-xs font-semibold text-[#1A2E4C] transition hover:bg-[#EFE3CE]">
                {uploadingHero ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#946F38]" />
                ) : (
                  <Upload className="h-4 w-4 text-[#946F38]" />
                )}
                {uploadingHero
                  ? "Otimizando foto…"
                  : "Enviar foto do celular ou PC"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleHeroUpload}
                  className="hidden"
                />
              </label>
              <p className="mt-1.5 text-[11px] text-[#52627A]">
                A imagem é otimizada automaticamente para carregar rápido no
                celular dos clientes.
              </p>
            </div>

            <div>
              <label
                htmlFor="hero-legenda"
                className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]"
              >
                Legenda da foto (opcional)
              </label>
              <input
                id="hero-legenda"
                type="text"
                value={heroFotoLegenda}
                onChange={(e) => setHeroFotoLegenda(e.target.value)}
                placeholder="Ex.: Torta Ninho com Morango • Acabamento artesanal"
                className="w-full rounded-xl border border-[#E2D7C6] bg-white px-3.5 py-2.5 text-sm text-[#1A2E4C] outline-none focus:border-[#1A2E4C]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Galeria de Criações */}
      <section className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE7DB] pb-3">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#1A2E4C]">
              2. Galeria de Criações ({galeria.length}/{MAX_GALERIA})
            </h3>
            <p className="text-xs text-[#52627A]">
              Mostre alguns bolos e tortas já entregues pela Carla para encantar
              novos clientes.
            </p>
          </div>

          {galeria.length < MAX_GALERIA && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1A2E4C] px-4 py-2 text-xs font-semibold text-[#FAF6F0] transition hover:bg-[#122138]">
              {uploadingGaleria ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E8CFA6]" />
              ) : (
                <Plus className="h-3.5 w-3.5 text-[#E8CFA6]" />
              )}
              {uploadingGaleria ? "Processando…" : "Adicionar fotos"}
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleGaleriaUpload}
                className="hidden"
              />
            </label>
          )}
        </div>

        {galeria.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DFD2BE] bg-[#FAF6F0]/60 p-8 text-center">
            <p className="text-sm font-medium text-[#52627A]">
              Nenhuma foto na galeria ainda. Clique em &ldquo;Adicionar
              fotos&rdquo; para publicar suas criações.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {galeria.map((foto) => (
              <div
                key={foto.id}
                className="overflow-hidden rounded-xl border border-[#E8DFD1] bg-white"
              >
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={foto.url}
                    alt={foto.legenda || "Foto da galeria"}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <button
                    type="button"
                    title="Remover foto"
                    onClick={() =>
                      setGaleria((prev) => prev.filter((g) => g.id !== foto.id))
                    }
                    className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-rose-600 shadow-xs transition hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="p-3">
                  <input
                    type="text"
                    value={foto.legenda}
                    onChange={(e) =>
                      setGaleria((prev) =>
                        prev.map((g) =>
                          g.id === foto.id
                            ? { ...g, legenda: e.target.value }
                            : g
                        )
                      )
                    }
                    placeholder="Legenda (ex.: Bolo Red Velvet 2 kg)"
                    className="w-full rounded-lg border border-[#EAE0D0] bg-[#FAF6F0] px-2.5 py-1.5 text-xs text-[#1A2E4C] outline-none focus:border-[#1A2E4C]"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Depoimentos de Clientes */}
      <section className="rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
        <div className="mb-4 border-b border-[#EFE7DB] pb-3">
          <h3 className="font-serif text-xl font-semibold text-[#1A2E4C]">
            3. Depoimentos de clientes ({depoimentos.length})
          </h3>
          <p className="text-xs text-[#52627A]">
            Copie elogios reais recebidos no WhatsApp ou Instagram para gerar
            confiança em quem visita o site pela primeira vez.
          </p>
        </div>

        <div className="rounded-xl border border-[#E8DFD1] bg-[#FAF6F0]/70 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#1A2E4C]">
                Nome do cliente *
              </label>
              <input
                type="text"
                value={novoCliente}
                onChange={(e) => setNovoCliente(e.target.value)}
                placeholder="Ex.: Mariana Souza"
                className="w-full rounded-xl border border-[#E2D7C6] bg-white px-3.5 py-2 text-sm text-[#1A2E4C] outline-none focus:border-[#1A2E4C]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#1A2E4C]">
                O que encomendou (opcional)
              </label>
              <input
                type="text"
                value={novoProduto}
                onChange={(e) => setNovoProduto(e.target.value)}
                placeholder="Ex.: Torta Ninho com Morango"
                className="w-full rounded-xl border border-[#E2D7C6] bg-white px-3.5 py-2 text-sm text-[#1A2E4C] outline-none focus:border-[#1A2E4C]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#1A2E4C]">
                Elogio / Depoimento *
              </label>
              <textarea
                rows={2}
                value={novoTexto}
                onChange={(e) => setNovoTexto(e.target.value)}
                placeholder="Ex.: O bolo estava maravilhoso, super molhadinho e todo mundo elogiou na festa!"
                className="w-full rounded-xl border border-[#E2D7C6] bg-white px-3.5 py-2 text-sm text-[#1A2E4C] outline-none focus:border-[#1A2E4C]"
              />
            </div>
          </div>

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleAddDepoimento}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#1A2E4C] bg-white px-4 py-2 text-xs font-semibold text-[#1A2E4C] transition hover:bg-[#1A2E4C] hover:text-[#FAF6F0]"
            >
              <Plus className="h-3.5 w-3.5" />
              Adicionar à lista
            </button>
          </div>
        </div>

        {depoimentos.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {depoimentos.map((dep) => (
              <div
                key={dep.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-[#E8DFD1] bg-white p-4"
              >
                <div>
                  <Quote className="h-4 w-4 text-[#C59B5F]" />
                  <p className="mt-1.5 text-xs leading-relaxed text-[#1A2E4C]">
                    &ldquo;{dep.texto}&rdquo;
                  </p>
                  <p className="mt-2 font-serif text-base font-semibold text-[#1A2E4C]">
                    {dep.cliente}
                  </p>
                  {dep.produto && (
                    <p className="text-[11px] text-[#946F38]">{dep.produto}</p>
                  )}
                </div>

                <button
                  type="button"
                  title="Remover depoimento"
                  onClick={() =>
                    setDepoimentos((prev) =>
                      prev.filter((d) => d.id !== dep.id)
                    )
                  }
                  className="rounded-lg p-1.5 text-rose-600 transition hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

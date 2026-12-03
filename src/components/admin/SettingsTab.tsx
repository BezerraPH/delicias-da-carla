"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Loader2,
  MessageCircle,
  Phone,
  RotateCcw,
  Save,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  buildWhatsAppMessage,
  DEFAULT_WHATSAPP_TEMPLATE,
  sanitizePhoneNumber,
  WHATSAPP_PLACEHOLDERS,
} from "@/lib/formatters";
import type { Configuracao } from "@/types/database";

export function SettingsTab() {
  const [whatsappNumero, setWhatsappNumero] = useState("");
  const [mensagemPadrao, setMensagemPadrao] = useState(
    DEFAULT_WHATSAPP_TEMPLATE
  );
  const [previewSobConsulta, setPreviewSobConsulta] = useState(true);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    async function loadSettings() {
      setLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from("configuracoes")
        .select("*")
        .in("chave", ["whatsapp_numero", "mensagem_padrao"]);

      if (fetchError) {
        setError(`Erro ao carregar configurações: ${fetchError.message}`);
        setLoading(false);
        return;
      }

      const list = (data ?? []) as Configuracao[];
      const num = list.find((c) => c.chave === "whatsapp_numero")?.valor ?? "";
      const msg =
        list.find((c) => c.chave === "mensagem_padrao")?.valor ??
        DEFAULT_WHATSAPP_TEMPLATE;

      setWhatsappNumero(num);
      setMensagemPadrao(msg);
      setLoading(false);
    }

    void loadSettings();
  }, []);

  function insertPlaceholder(token: string) {
    const el = textareaRef.current;
    if (!el) {
      setMensagemPadrao((prev) => `${prev}${token}`);
      return;
    }

    const start = el.selectionStart ?? mensagemPadrao.length;
    const end = el.selectionEnd ?? mensagemPadrao.length;
    const updated =
      mensagemPadrao.slice(0, start) + token + mensagemPadrao.slice(end);
    setMensagemPadrao(updated);

    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + token.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  }

  const livePreview = useMemo(() => {
    return buildWhatsAppMessage(mensagemPadrao, {
      cliente: "Juliana Mendes",
      dataEntrega: "Sábado, 20/06 às 16h",
      produto: "Torta no Kg",
      pesoKg: 2,
      massa: "Chocolate",
      sabor: "Ninho com Morango",
      categoriaSabor: "Especial",
      cobertura: "Chantilly com acabamento artesanal (Incluso)",
      adicionais: previewSobConsulta
        ? [
            { nome: "Topo personalizado", preco: 25, tipo_cobranca: "fixo" },
            {
              nome: "Decoração com flores naturais",
              preco: 0,
              tipo_cobranca: "sob_consulta",
            },
          ]
        : [{ nome: "Topo personalizado", preco: 25, tipo_cobranca: "fixo" }],
      observacoes: "Tons pastel com detalhes dourados. Escrever: Parabéns!",
      valorEstimado: 265,
      temItensSobConsulta: previewSobConsulta,
    });
  }, [mensagemPadrao, previewSobConsulta]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);

    const cleanedPhone = sanitizePhoneNumber(whatsappNumero);

    const { error: upsertError } = await supabase.from("configuracoes").upsert(
      [
        {
          chave: "whatsapp_numero",
          valor: cleanedPhone,
          descricao: "Número do WhatsApp para recebimento de pedidos",
        },
        {
          chave: "mensagem_padrao",
          valor: mensagemPadrao,
          descricao: "Modelo de mensagem enviada pelo cliente no WhatsApp",
        },
      ],
      { onConflict: "chave" }
    );

    if (upsertError) {
      setError(`Não foi possível salvar: ${upsertError.message}`);
    } else {
      setWhatsappNumero(cleanedPhone);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }

    setSaving(false);
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-[#E8DFD1] bg-[#FFFDF9] py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[#C59B5F]" />
        <p className="mt-2 text-sm text-[#4A5B75]">
          Carregando configurações do WhatsApp...
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Editor Column */}
      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-3xl border border-[#E8DFD1] bg-[#FFFDF9] p-5 shadow-xs sm:p-7 lg:col-span-7"
      >
        <div>
          <h2 className="font-serif text-xl font-bold text-[#1A2E4C]">
            Configurações do WhatsApp
          </h2>
          <p className="mt-1 text-xs text-[#4A5B75]">
            Defina o número que receberá os pedidos e personalize o modelo da
            mensagem automática.
          </p>
        </div>

        <div>
          <label
            htmlFor="whatsapp-numero"
            className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#1A2E4C]"
          >
            Número do WhatsApp (somente dígitos, com DDI + DDD)
          </label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9B753D]" />
            <input
              id="whatsapp-numero"
              type="text"
              value={whatsappNumero}
              onChange={(e) => setWhatsappNumero(e.target.value)}
              placeholder="Ex.: 5511999999999"
              className="w-full rounded-xl border border-[#E8DFD1] bg-white py-3 pl-10 pr-4 text-sm font-semibold text-[#1A2E4C] outline-none transition focus:border-[#C59B5F] focus:ring-2 focus:ring-[#C59B5F]/20"
            />
          </div>
          <p className="mt-1 text-[11px] text-[#4A5B75]">
            Inclua o código do Brasil (55) + DDD + número. Ex.:{" "}
            <code className="rounded bg-[#FAF6F0] px-1 py-0.5 text-[#1A2E4C]">
              5511987654321
            </code>
          </p>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <label
              htmlFor="mensagem-padrao"
              className="text-xs font-bold uppercase tracking-wider text-[#1A2E4C]"
            >
              Mensagem Padrão
            </label>
            <button
              type="button"
              onClick={() => setMensagemPadrao(DEFAULT_WHATSAPP_TEMPLATE)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9B753D] hover:underline"
            >
              <RotateCcw className="h-3 w-3" />
              Restaurar modelo padrão
            </button>
          </div>

          {/* Clickable Placeholders */}
          <div className="mb-3 rounded-2xl border border-[#E8DFD1] bg-[#FAF6F0] p-3">
            <p className="mb-2 text-[11px] font-semibold text-[#4A5B75]">
              Clique para inserir uma variável na mensagem:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {WHATSAPP_PLACEHOLDERS.map((ph) => (
                <button
                  key={ph.token}
                  type="button"
                  onClick={() => insertPlaceholder(ph.token)}
                  className="rounded-lg border border-[#E8DFD1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1A2E4C] transition hover:border-[#C59B5F] hover:bg-[#EFE3CE]/60"
                  title={`Inserir ${ph.label}`}
                >
                  {ph.token}
                </button>
              ))}
            </div>
          </div>

          <textarea
            ref={textareaRef}
            id="mensagem-padrao"
            rows={12}
            value={mensagemPadrao}
            onChange={(e) => setMensagemPadrao(e.target.value)}
            className="w-full rounded-2xl border border-[#E8DFD1] bg-white p-4 font-mono text-xs leading-relaxed text-[#1A2E4C] outline-none transition focus:border-[#C59B5F] focus:ring-2 focus:ring-[#C59B5F]/20"
          />
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-[#E8DFD1] pt-4">
          {saved ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <Check className="h-4 w-4" />
              Configurações salvas com sucesso!
            </span>
          ) : (
            <span className="text-xs text-[#4A5B75]">
              Alterações entram em vigor imediatamente na loja.
            </span>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#1A2E4C] px-6 py-3 text-xs font-semibold text-[#FAF6F0] shadow-xs transition hover:bg-[#13223A] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#C59B5F]" />
            ) : (
              <Save className="h-4 w-4 text-[#C59B5F]" />
            )}
            Salvar configurações
          </button>
        </div>
      </form>

      {/* Live Preview Column */}
      <div className="rounded-3xl border border-[#E8DFD1] bg-[#FFFDF9] p-5 shadow-xs sm:p-6 lg:col-span-5 lg:sticky lg:top-24">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <MessageCircle className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-serif text-base font-bold text-[#1A2E4C]">
                Pré-visualização ao vivo
              </h3>
              <p className="text-[11px] text-[#4A5B75]">
                Como a mensagem chega no WhatsApp
              </p>
            </div>
          </div>
        </div>

        <label className="mb-3 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#4A5B75]">
          <input
            type="checkbox"
            checked={previewSobConsulta}
            onChange={(e) => setPreviewSobConsulta(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-[#1A2E4C]"
          />
          Simular pedido com adicional &ldquo;Taxa a combinar&rdquo;
        </label>

        {/* Simulated WhatsApp bubble */}
        <div className="rounded-2xl bg-[#ECE5DD] p-4">
          <div className="ml-auto max-w-[95%] rounded-2xl rounded-tr-sm bg-[#DCF8C6] p-3.5 shadow-xs">
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#111B21]">
              {livePreview}
            </pre>
            <p className="mt-1.5 text-right text-[10px] text-[#667781]">
              14:32 ✓✓
            </p>
          </div>
        </div>

        <p className="mt-3 text-[11px] text-[#4A5B75]">
          Destino configurado:{" "}
          <strong className="text-[#1A2E4C]">
            {sanitizePhoneNumber(whatsappNumero)
              ? `wa.me/${sanitizePhoneNumber(whatsappNumero)}`
              : "Número ainda não preenchido"}
          </strong>
        </p>
      </div>
    </div>
  );
}

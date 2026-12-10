"use client";

import { useEffect, useState } from "react";
import { ChevronDown, MessageCircle } from "lucide-react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { sanitizePhoneNumber } from "@/lib/formatters";

const FALLBACK_WHATSAPP = "5581996140784";

const FAQ_ITEMS = [
  {
    question: "Com quantos dias de antecedência devo encomendar?",
    answer:
      "Pedimos pelo menos 24 horas de antecedência, sendo o ideal encomendar com 48 horas ou mais para garantir a disponibilidade na nossa agenda.",
  },
  {
    question: "Como funciona o pagamento e o sinal?",
    answer:
      "Aceitamos Pix e cartão (com acréscimo da maquininha). Para confirmar o pedido e reservar a sua data, solicitamos o pagamento de 50% do valor como sinal, e os 50% restantes 1 dia antes da retirada.",
  },
  {
    question: "Vocês fazem entrega ou apenas retirada?",
    answer:
      "Você pode retirar no local ou solicitar entrega via aplicativo (99, Uber Flash, entre outros), com a corrida por conta do cliente.",
  },
  {
    question: "Posso escolher mais de um sabor?",
    answer:
      "Sim. Em cada cento de doces, você pode escolher até 2 sabores. Nas tortas a partir de 3 kg, também é possível escolher até 2 sabores de recheio, desde que sejam da mesma linha; abaixo de 3 kg, é 1 sabor.",
  },
  {
    question: "O topo de bolo em papelaria entra no orçamento?",
    answer:
      "Sim. Como o topo é feito sob encomenda, o valor depende do modelo. Se ele já foi orçado, informe o valor combinado no campo do topo em papelaria: ele entra no total e no sinal de 50%. Sem um valor informado, confirmamos o preço no atendimento.",
  },
  {
    question: "Como conservar a torta e os doces até a festa?",
    answer:
      "Mantenha a torta sempre em geladeira até o momento de servir, preservando o frescor do recheio e o acabamento artesanal em chantilly.",
  },
] as const;

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [mensagem, setMensagem] = useState("");
  const [whatsappPhone, setWhatsappPhone] = useState(FALLBACK_WHATSAPP);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    supabase
      .from("configuracoes")
      .select("valor")
      .eq("chave", "whatsapp_numero")
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        const cleaned = sanitizePhoneNumber(data?.valor ?? "");
        if (cleaned) setWhatsappPhone(cleaned);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleSendQuestion(e: React.FormEvent) {
    e.preventDefault();
    const texto = mensagem.trim()
      ? `Olá, *Delícias da Carla*! Tenho uma dúvida/comentário pelo site:\n\n${mensagem.trim()}`
      : "Olá, *Delícias da Carla*! Vim pelo site e gostaria de tirar uma dúvida.";

    const url = `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(
      texto
    )}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setMensagem("");
  }

  return (
    <section
      id="duvidas"
      aria-labelledby="faq-heading"
      className="border-t border-[#E8DFD1] bg-[#FFFDF9]/80 py-14 sm:py-16"
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#946F38]">
            Informações Importantes
          </p>
          <h2
            id="faq-heading"
            className="mt-2 font-serif text-3xl font-semibold text-[#1A2E4C] sm:text-4xl"
          >
            Dúvidas frequentes
          </h2>
        </div>

        <div className="mt-8 divide-y divide-[#EAE0D0] rounded-2xl border border-[#E8DFD1] bg-[#FFFDF9] shadow-atelier">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.question}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4.5 text-left transition hover:bg-[#FAF6F0]/60 sm:px-6"
                >
                  <span className="font-serif text-lg font-semibold text-[#1A2E4C] sm:text-xl">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#946F38] transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-0.5 text-sm leading-relaxed text-[#52627A] sm:px-6">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Deixe sua dúvida ou comentário */}
        <form
          onSubmit={handleSendQuestion}
          className="mt-8 rounded-2xl border border-[#E5D7C1] bg-[#FAF6F0] p-5 shadow-xs sm:p-6"
        >
          <div className="text-center sm:text-left">
            <p className="font-serif text-2xl font-semibold text-[#1A2E4C]">
              Ainda tem alguma dúvida ou comentário?
            </p>
            <p className="mt-1 text-xs text-[#52627A]">
              Escreva abaixo e envie direto para o WhatsApp da Carla.
            </p>
          </div>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              placeholder="Ex.: Gostaria de saber se há vaga para sábado..."
              className="flex-1 rounded-full border border-[#E2D7C6] bg-white px-4 py-2.5 text-sm text-[#1A2E4C] outline-none transition focus:border-[#1A2E4C]"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#1A2E4C] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF6F0] transition hover:bg-[#122138]"
            >
              <MessageCircle className="h-4 w-4 text-[#E8CFA6]" />
              Deixe sua dúvida ou comentário
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

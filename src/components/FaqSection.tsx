"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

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
    question: "Como conservar a torta e os doces até a festa?",
    answer:
      "Mantenha a torta sempre em geladeira até o momento de servir, preservando o frescor do recheio e o acabamento artesanal em chantilly.",
  },
] as const;

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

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
      </div>
    </section>
  );
}

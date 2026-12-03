import { BrandHeader } from "@/components/BrandHeader";
import { OrderWizard } from "@/components/OrderWizard";
import { FaqSection } from "@/components/FaqSection";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <BrandHeader />
      <main className="flex-1">
        <OrderWizard />
        <FaqSection />
      </main>
      <footer className="border-t border-[#E8DFD1] bg-[#FFFDF9] pb-24 pt-10 text-center lg:pb-10">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto mb-3.5 h-16 w-16 overflow-hidden rounded-full ring-1 ring-[#C59B5F]/50 shadow-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo.jpg"
              alt="Delícias da Carla Confeitaria"
              className="h-full w-full object-cover"
            />
          </div>
          <p className="font-serif text-xl font-semibold text-[#1A2E4C]">
            Delícias da Carla Confeitaria
          </p>
          <p className="mt-1 text-xs tracking-wide text-[#52627A]">
            Tortas artesanais, doces gourmet e bem-casados para aniversários,
            casamentos, maternidades e eventos em geral.
          </p>
          <p className="mt-2 text-xs font-medium text-[#52627A]">
            WhatsApp:{" "}
            <a
              href="https://wa.me/5581996140784"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#1A2E4C] hover:text-[#946F38]"
            >
              (81) 99614-0784
            </a>{" "}
            •{" "}
            <a
              href="https://instagram.com/deliciasdacarla82"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#946F38] transition hover:text-[#1A2E4C]"
            >
              @deliciasdacarla82
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}

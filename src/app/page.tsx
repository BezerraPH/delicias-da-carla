import { BrandHeader } from "@/components/BrandHeader";
import { OrderWizard } from "@/components/OrderWizard";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAF6F0]">
      <BrandHeader />
      <main className="flex-1">
        <OrderWizard />
      </main>
      <footer className="border-t border-[#E8DFD1] bg-[#FFFDF9] py-10 text-center">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-full border border-[#C59B5F]/50 bg-[#1A2E4C]">
            <span className="font-serif text-sm font-semibold italic text-[#E8CFA6]">
              DC
            </span>
          </div>
          <p className="font-serif text-xl font-semibold text-[#1A2E4C]">
            Delícias da Carla Confeitaria
          </p>
          <p className="mt-1.5 text-xs tracking-wide text-[#52627A]">
            Bolos e tortas artesanais sob encomenda •{" "}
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

import { BrandHeader } from "@/components/BrandHeader";
import { OrderWizard } from "@/components/OrderWizard";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAF6F0]">
      <BrandHeader showAdminLink />
      <main className="flex-1">
        <OrderWizard />
      </main>
      <footer className="border-t border-[#E8DFD1] bg-[#FFFDF9] py-6 text-center text-xs text-[#4A5B75]">
        <div className="mx-auto max-w-6xl px-4">
          <p className="font-serif text-sm font-semibold text-[#1A2E4C]">
            Delícias da Carla Confeitaria
          </p>
          <p className="mt-1">
            Bolos e tortas artesanais sob encomenda •{" "}
            <a
              href="https://instagram.com/deliciasdacarla82"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#9B753D] hover:underline"
            >
              @deliciasdacarla82
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}

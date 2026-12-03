import Link from "next/link";

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export function BrandHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E8DFD1]/85 bg-[#FAF6F0]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-3.5">
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full ring-1 ring-[#C59B5F]/50 shadow-xs transition-transform duration-300 group-hover:scale-[1.03]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo.jpg"
              alt="Logo Delícias da Carla Confeitaria"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-col">
            <span className="font-serif text-2xl font-semibold leading-none tracking-tight text-[#1A2E4C]">
              Delícias da Carla
            </span>
            <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#946F38]">
              Confeitaria Artesanal
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-6">
          <a
            href="#encomenda"
            className="hidden text-xs font-semibold uppercase tracking-[0.14em] text-[#52627A] transition hover:text-[#1A2E4C] md:inline-block"
          >
            Fazer Encomenda
          </a>
          <a
            href="#duvidas"
            className="hidden text-xs font-semibold uppercase tracking-[0.14em] text-[#52627A] transition hover:text-[#1A2E4C] md:inline-block"
          >
            Dúvidas
          </a>
          <a
            href="https://instagram.com/deliciasdacarla82"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-[#DFD2BE] bg-[#FFFDF9] px-4 py-2 text-xs font-semibold text-[#1A2E4C] transition hover:border-[#C59B5F] hover:bg-[#F3ECE1]/70"
          >
            <InstagramIcon className="h-3.5 w-3.5 text-[#946F38]" />
            <span>@deliciasdacarla82</span>
          </a>
        </nav>
      </div>
    </header>
  );
}

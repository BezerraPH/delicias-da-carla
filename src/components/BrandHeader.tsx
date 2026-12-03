import Link from "next/link";
import { CakeSlice, Lock } from "lucide-react";

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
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

interface BrandHeaderProps {
  showAdminLink?: boolean;
}

export function BrandHeader({ showAdminLink = true }: BrandHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E8DFD1] bg-[#FFFDF9]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1A2E4C] text-[#FAF6F0] shadow-sm ring-2 ring-[#C59B5F]/35 transition-transform group-hover:scale-[1.03]">
            <CakeSlice className="h-5 w-5 text-[#C59B5F]" />
          </div>
          <div>
            <p className="font-serif text-lg font-semibold leading-tight tracking-tight text-[#1A2E4C] sm:text-xl">
              Delícias da Carla
            </p>
            <p className="text-xs font-medium tracking-wide text-[#9B753D]">
              Confeitaria Artesanal • @deliciasdacarla82
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <a
            href="https://instagram.com/deliciasdacarla82"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E8DFD1] bg-[#FAF6F0] px-3 py-1.5 text-xs font-medium text-[#1A2E4C] transition hover:border-[#C59B5F] hover:bg-[#EFE3CE]/60"
          >
            <InstagramIcon className="h-3.5 w-3.5 text-[#C59B5F]" />
            <span className="hidden sm:inline">@deliciasdacarla82</span>
          </a>

          {showAdminLink && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#1A2E4C]/15 bg-white px-3 py-1.5 text-xs font-medium text-[#4A5B75] transition hover:border-[#1A2E4C]/35 hover:text-[#1A2E4C]"
              title="Painel Administrativo"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Admin</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

"use client";

import { useMemo, useState } from "react";
import { Calendar, Clock } from "lucide-react";

const PERIODOS = [
  { id: "manha", label: "Manhã (09h–12h)" },
  { id: "tarde", label: "Tarde (14h–17h)" },
  { id: "noite", label: "Noite (18h–20h)" },
] as const;

function getTomorrowIsoLocal(): string {
  const now = new Date();
  now.setDate(now.getDate() + 1);
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateBr(isoDate: string): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  const weekday = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
  })
    .format(date)
    .replace(".", "");
  const capitalized = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${capitalized}, ${String(d).padStart(2, "0")}/${String(m).padStart(
    2,
    "0"
  )}/${y}`;
}

interface DateTimePickerProps {
  idPrefix: string;
  onChangeFormatted: (formatted: string) => void;
}

export function DateTimePicker({
  idPrefix,
  onChangeFormatted,
}: DateTimePickerProps) {
  const minDate = useMemo(() => getTomorrowIsoLocal(), []);
  const [dateIso, setDateIso] = useState("");
  const [periodo, setPeriodo] = useState<string>("Tarde (14h–17h)");
  const [horaExata, setHoraExata] = useState("");

  function emit(nextDate: string, nextPeriodo: string, nextHora: string) {
    if (!nextDate) {
      onChangeFormatted("");
      return;
    }
    const brDate = formatDateBr(nextDate);
    if (nextHora.trim()) {
      onChangeFormatted(`${brDate} às ${nextHora.trim()}`);
    } else if (nextPeriodo) {
      onChangeFormatted(`${brDate} • ${nextPeriodo}`);
    } else {
      onChangeFormatted(brDate);
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${idPrefix}-date`}
            className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#1A2E4C]"
          >
            Data desejada *
          </label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#946F38]" />
            <input
              id={`${idPrefix}-date`}
              type="date"
              required
              min={minDate}
              value={dateIso}
              onChange={(e) => {
                const val = e.target.value;
                setDateIso(val);
                emit(val, periodo, horaExata);
              }}
              className="w-full rounded-xl border border-[#E2D7C6] bg-white py-2.5 pl-10 pr-3.5 text-sm font-medium text-[#1A2E4C] outline-none transition focus:border-[#1A2E4C]"
            />
          </div>
          <p className="mt-1 text-[11px] text-[#52627A]">
            Mínimo 24h de antecedência (ideal 48h).
          </p>
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-time`}
            className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#1A2E4C]"
          >
            Horário exato (opcional)
          </label>
          <div className="relative">
            <Clock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#946F38]" />
            <input
              id={`${idPrefix}-time`}
              type="time"
              value={horaExata}
              onChange={(e) => {
                const val = e.target.value;
                setHoraExata(val);
                emit(dateIso, periodo, val);
              }}
              className="w-full rounded-xl border border-[#E2D7C6] bg-white py-2.5 pl-10 pr-3.5 text-sm font-medium text-[#1A2E4C] outline-none transition focus:border-[#1A2E4C]"
            />
          </div>
          <p className="mt-1 text-[11px] text-[#52627A]">
            Ou escolha um período rápido abaixo.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {PERIODOS.map((p) => {
          const active = !horaExata && periodo === p.label;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setHoraExata("");
                setPeriodo(p.label);
                emit(dateIso, p.label, "");
              }}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-[#1A2E4C] bg-[#1A2E4C] text-[#FAF6F0]"
                  : "border-[#E5DBCC] bg-white text-[#52627A] hover:border-[#C59B5F] hover:text-[#1A2E4C]"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

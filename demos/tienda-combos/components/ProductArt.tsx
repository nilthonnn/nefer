import type { Categoria } from "@/lib/types";

const FONDO: Record<Categoria, string> = {
  cocina: "from-amber-100 to-orange-200 text-orange-700",
  hogar: "from-sky-100 to-blue-200 text-blue-700",
  "auto-celular": "from-neutral-200 to-neutral-300 text-neutral-700",
};

const ICONO: Record<Categoria, JSX.Element> = {
  cocina: <path d="M10 26h44v6a16 16 0 0 1-16 16H26a16 16 0 0 1-16-16zM6 26h52M24 18c0-4 4-4 4-8M34 18c0-4 4-4 4-8" />,
  hogar: <path d="M8 30 32 10l24 20M14 26v26h36V26M27 52V38h10v14" />,
  "auto-celular": <path d="M10 40h44v-8l-6-12H16l-6 12zM10 40v6h8v-6M46 40v6h8v-6M18 34h4M42 34h4M16 20h32" />,
};

export default function ProductArt({ categoria, etiqueta }: { categoria: Categoria; etiqueta?: string }) {
  return (
    <div className={`relative flex aspect-[4/3] items-center justify-center rounded-xl bg-gradient-to-br ${FONDO[categoria]}`}>
      <svg viewBox="0 0 64 64" className="h-1/2 w-1/2" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {ICONO[categoria]}
      </svg>
      {etiqueta && <span className="absolute left-2 top-2 rounded-md bg-white/90 px-2 py-0.5 text-xs font-semibold">{etiqueta}</span>}
    </div>
  );
}

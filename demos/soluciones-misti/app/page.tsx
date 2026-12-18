import Link from "next/link";
import { BookOpen, FlaskConical, MessageCircle, ShieldCheck } from "lucide-react";
import NeedAssistant from "@/components/NeedAssistant";
import NichoIcon, { COLOR_NICHO } from "@/components/NichoIcon";
import SolutionCard from "@/components/SolutionCard";
import { NICHOS, TIENDA } from "@/data/config";
import { SOLUCIONES } from "@/data/solutions";

const PILARES = [
  { icono: FlaskConical, titulo: "Probado antes de venderse", texto: "Cada lote pasa una prueba. Lo frágil o inútil no entra al catálogo." },
  { icono: BookOpen, titulo: "Guía incluida", texto: "Pasos de instalación, uso y cuidado, pensados para el clima y las rutas del sur." },
  { icono: MessageCircle, titulo: "Soporte por WhatsApp", texto: "¿Dudas al instalar? Te respondemos con fotos o un video corto." },
];

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-6 sm:py-10">
      <section className="grid grid-cols-1 items-end gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-semibold text-misti ring-1 ring-sillar-borde">
            <ShieldCheck size={16} aria-hidden /> Curado por un {TIENDA.experto.toLowerCase()}
          </p>
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            No vendemos cosas. Resolvemos problemas del sol, la ruta y tu escritorio.
          </h1>
          <p className="mt-3 max-w-xl text-lg text-neutral-700">
            Cada solución trae productos seleccionados y probados, una guía práctica y soporte para que funcione a la primera.
          </p>
        </div>
        <ul className="grid gap-2">
          {PILARES.map(({ icono: Icono, titulo, texto }) => (
            <li key={titulo} className="flex gap-3 rounded-2xl bg-white p-3 ring-1 ring-sillar-borde">
              <Icono className="mt-0.5 shrink-0 text-misti" size={20} aria-hidden />
              <div>
                <div className="font-bold">{titulo}</div>
                <div className="text-sm text-neutral-600">{texto}</div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <NeedAssistant />

      {NICHOS.map((n) => (
        <section key={n.id} className="space-y-3">
          <div className="flex items-center gap-3">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${COLOR_NICHO[n.id]}`}>
              <NichoIcon nicho={n.id} size={20} />
            </span>
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight">{n.nombre}</h2>
              <p className="text-sm text-neutral-600">{n.resumen}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SOLUCIONES.filter((s) => s.nicho === n.id).map((s) => <SolutionCard key={s.id} solucion={s} />)}
          </div>
        </section>
      ))}

      <footer className="flex flex-wrap justify-between gap-2 border-t border-sillar-borde pt-6 text-sm text-neutral-500">
        <span>Demo con productos y precios de ejemplo. Pagos con Yape, Plin, transferencia o contraentrega en Arequipa.</span>
        <span className="flex gap-4">
          <a href="#" className="underline">Libro de Reclamaciones</a>
          <Link href="/panel" className="underline">Panel del dueño</Link>
        </span>
      </footer>
    </main>
  );
}

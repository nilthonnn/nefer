import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SolutionDetail from "@/components/SolutionDetail";
import { SOLUCIONES, solucionPorId } from "@/data/solutions";

export function generateStaticParams() {
  return SOLUCIONES.map((s) => ({ id: s.id }));
}

export function generateMetadata({ params }: { params: { id: string } }): Metadata {
  const s = solucionPorId(params.id);
  return s ? { title: s.nombre, description: `${s.problema} ${s.promesa}` } : {};
}

export default function Page({ params }: { params: { id: string } }) {
  const s = solucionPorId(params.id);
  if (!s) notFound();
  return <SolutionDetail solucion={s} />;
}

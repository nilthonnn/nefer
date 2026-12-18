import { Car, Laptop, Sun, type LucideProps } from "lucide-react";
import type { NichoId } from "@/types";

const ICONOS: Record<NichoId, React.ComponentType<LucideProps>> = {
  "confort-solar-hogar": Sun,
  movilidad: Car,
  productividad: Laptop,
};

export const COLOR_NICHO: Record<NichoId, string> = {
  "confort-solar-hogar": "bg-sol-claro text-amber-800",
  movilidad: "bg-misti-claro text-misti",
  productividad: "bg-emerald-50 text-emerald-800",
};

export default function NichoIcon({ nicho, ...props }: { nicho: NichoId } & LucideProps) {
  const Icono = ICONOS[nicho];
  return <Icono aria-hidden {...props} />;
}

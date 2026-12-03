/** Sistemas de control de paralelo que la app sabe describir. */
import type { MedidasSincronismo } from "./sincronismo";

export type Sistema = "dmc8000" | "deepsea";

export interface DescripcionSistema {
  id: Sistema;
  nombre: string;
  resumen: string;
  medidasIniciales: MedidasSincronismo;
}

export const SISTEMAS: Record<Sistema, DescripcionSistema> = {
  dmc8000: {
    id: "dmc8000",
    nombre: "DMC 8000 (Cummins)",
    resumen: "Control maestro DMC 8000 sobre controladores de grupo PowerCommand.",
    medidasIniciales: { kVA: 2000, vGenV: 4170, vRedV: 4160, fGenHz: 60.05, fRedHz: 60, faseDeg: 0, rotacionCorrecta: true, tCierreMs: 80 },
  },
  deepsea: {
    id: "deepsea",
    nombre: "DeepSea + CAT C32 910 kW",
    resumen: "Cada grupo CAT C32 trae su EMCP 4.4 (motor y protecciones); un DSE8610 MKII por grupo en el tablero de barra sincroniza y reparte por MSC, y un DSE8660 MKII va en la acometida de red.",
    medidasIniciales: { kVA: 1137, vGenV: 482, vRedV: 480, fGenHz: 60.05, fRedHz: 60, faseDeg: 0, rotacionCorrecta: true, tCierreMs: 60 },
  },
};

export function esSistema(x: unknown): x is Sistema {
  return x === "dmc8000" || x === "deepsea";
}

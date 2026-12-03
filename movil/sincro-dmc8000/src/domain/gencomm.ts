/**
 * Mapa de registros GenComm (DSE). Dirección = página × 256 + offset, desde 0.
 * Fuente: «GenComm standard for use with generating set control equipment»,
 * Deep Sea Electronics, versión 2.228PKH, 16/07/2020 — página 4 (Basic Instrumentation)
 * y página 6 (Derived Instrumentation, asignación 8xxx/7xxx/6xxx).
 * Que un modelo implemente un registro se ve en la lectura: si no lo tiene devuelve
 * el valor centinela «no implementado» y la app lo muestra como «sin dato».
 */
import type { MedidasSincronismo } from "./sincronismo";
import { MAX_REGISTROS } from "./modbus";

export type Magnitud = "fGen" | "vGen" | "fRed" | "vRed" | "kWGen" | "fp" | "rpm" | "vBat" | "rotGen" | "rotRed";

export interface Registro {
  magnitud: Magnitud;
  nombre: string;
  unidad: string;
  /** null = falta cargar la dirección. */
  pagina: number | null;
  offset: number | null;
  escala: number;
  palabras: 1 | 2;
  conSigno: boolean;
  verificado: boolean;
  fuente: string;
}

export const FUENTE_GENCOMM = "GenComm DSE v2.228PKH (16/07/2020)";

type Fila = [Magnitud, string, string, number, number, number, 1 | 2, boolean];
const fila = ([magnitud, nombre, unidad, pagina, offset, escala, palabras, conSigno]: Fila): Registro => ({
  magnitud, nombre, unidad, pagina, offset, escala, palabras, conSigno, verificado: true,
  fuente: `${FUENTE_GENCOMM}, pág. ${pagina} offset ${offset}`,
});

export type Equipo = "dse8610" | "dse8660";

export const EQUIPOS: Record<Equipo, { nombre: string; lados: string; mapa: readonly Registro[] }> = {
  dse8610: {
    nombre: "DSE8610 MKII (en cada grupo)",
    lados: "Compara el grupo contra la barra común",
    mapa: ([
      ["fGen", "Frecuencia del grupo", "Hz", 4, 7, 0.1, 1, false],
      ["vGen", "Tensión del grupo L1-L2", "V", 4, 14, 0.1, 2, false],
      ["rotGen", "Rotación del grupo", "", 4, 49, 1, 1, false],
      ["fRed", "Frecuencia de la barra", "Hz", 4, 67, 0.1, 1, false],
      ["vRed", "Tensión de la barra L1-L2", "V", 4, 74, 0.1, 2, false],
      ["rotRed", "Rotación de la barra", "", 4, 94, 1, 1, false],
      ["kWGen", "Potencia activa total del grupo", "kW", 6, 0, 0.001, 2, true],
      ["fp", "Factor de potencia promedio del grupo", "", 6, 21, 0.01, 1, true],
      ["rpm", "Velocidad del motor", "rpm", 4, 6, 1, 1, false],
      ["vBat", "Tensión de batería del motor", "V", 4, 5, 0.1, 1, false],
    ] as Fila[]).map(fila),
  },
  dse8660: {
    nombre: "DSE8660 MKII (en la acometida)",
    lados: "Compara la barra de grupos contra la red",
    mapa: ([
      ["fGen", "Frecuencia de la barra", "Hz", 4, 67, 0.1, 1, false],
      ["vGen", "Tensión de la barra L1-L2", "V", 4, 74, 0.1, 2, false],
      ["rotGen", "Rotación de la barra", "", 4, 94, 1, 1, false],
      ["fRed", "Frecuencia de red", "Hz", 4, 35, 0.1, 1, false],
      ["vRed", "Tensión de red L1-L2", "V", 4, 42, 0.1, 2, false],
      ["rotRed", "Rotación de red", "", 4, 50, 1, 1, false],
      ["kWGen", "Potencia activa total de la barra", "kW", 6, 48, 0.001, 2, true],
      ["fp", "Factor de potencia promedio de la barra", "", 6, 69, 0.01, 1, true],
    ] as Fila[]).map(fila),
  },
};

export const MAPA_PLANTILLA: readonly Registro[] = EQUIPOS.dse8610.mapa;

/** Códigos de rotación de fases (GenComm, página 4). */
export const ROTACION: Record<number, string> = {
  0: "indeterminada (falta tensión en alguna fase)",
  1: "L1-L2-L3",
  2: "L3-L2-L1",
  3: "error: dos o más fases en fase",
};

export function direccion(pagina: number, offset: number): number {
  if (!Number.isInteger(pagina) || pagina < 0 || pagina > 255) throw new RangeError("Página GenComm entre 0 y 255");
  if (!Number.isInteger(offset) || offset < 0 || offset > 255) throw new RangeError("Offset GenComm entre 0 y 255");
  return pagina * 256 + offset;
}

export function completo(r: Registro): r is Registro & { pagina: number; offset: number } {
  return r.pagina !== null && r.offset !== null;
}

export interface Bloque { inicio: number; cantidad: number }

/** Agrupa los registros cargados en el menor número de lecturas contiguas (sin cruzar páginas). */
export function bloquesDeLectura(mapa: readonly Registro[]): Bloque[] {
  // Un valor de 32 bits se lee siempre en un solo mensaje (GenComm 8.1 nota 6).
  const tramos = mapa.filter(completo)
    .map((r) => { const d = direccion(r.pagina, r.offset); return { ini: d, fin: d + r.palabras - 1 }; })
    .sort((a, b) => a.ini - b.ini);
  const bloques: Bloque[] = [];
  for (const t of tramos) {
    const ultimo = bloques[bloques.length - 1];
    const mismaPagina = ultimo !== undefined && Math.floor(ultimo.inicio / 256) === Math.floor(t.fin / 256);
    if (ultimo && mismaPagina && t.fin - ultimo.inicio < MAX_REGISTROS) {
      ultimo.cantidad = Math.max(ultimo.cantidad, t.fin - ultimo.inicio + 1);
    } else bloques.push({ inicio: t.ini, cantidad: t.fin - t.ini + 1 });
  }
  return bloques;
}

/**
 * Centinelas de GenComm (sección 8.1): los 8 valores más altos de cada tipo significan
 * no implementado, fuera de rango por arriba/abajo, falla de transductor, dato malo,
 * entrada digital alta/baja o reservado. No son lecturas.
 */
const MOTIVO_CENTINELA = ["no implementado en este equipo", "sobre el rango medible", "bajo el rango medible",
  "falla del transductor", "dato malo", "entrada digital alta", "entrada digital baja", "reservado"];
function esCentinela(crudo: number, palabras: 1 | 2, conSigno: boolean): boolean {
  if (palabras === 1) return conSigno ? crudo >= 0x7ff8 && crudo <= 0x7fff : crudo >= 0xfff8;
  return conSigno ? crudo >= 0x7ffffff8 && crudo <= 0x7fffffff : crudo >= 0xfffffff8;
}

export type Valor = { ok: true; valor: number } | { ok: false; motivo: string };

/** Decodifica un registro. 32 bits: palabra alta en la dirección más baja (GenComm 10, nota 15). */
export function decodificar(r: Registro, regs: ReadonlyMap<number, number>): Valor {
  if (!completo(r)) return { ok: false, motivo: "sin dirección" };
  const d = direccion(r.pagina, r.offset);
  const alta = regs.get(d);
  const baja = r.palabras === 2 ? regs.get(d + 1) : 0;
  if (alta === undefined || baja === undefined) return { ok: false, motivo: "no leído" };
  const crudo = r.palabras === 1 ? alta : alta * 0x10000 + baja;
  if (esCentinela(crudo, r.palabras, r.conSigno)) {
    const tope = r.palabras === 1 ? (r.conSigno ? 0x7fff : 0xffff) : (r.conSigno ? 0x7fffffff : 0xffffffff);
    return { ok: false, motivo: `sin dato: ${MOTIVO_CENTINELA[tope - crudo] ?? "centinela"}` };
  }
  const bits = r.palabras * 16;
  const valorConSigno = r.conSigno && crudo >= 2 ** (bits - 1) ? crudo - 2 ** bits : crudo;
  return { ok: true, valor: valorConSigno * r.escala };
}

export function leerMapa(mapa: readonly Registro[], regs: ReadonlyMap<number, number>): Map<Magnitud, Valor> {
  return new Map(mapa.map((r) => [r.magnitud, decodificar(r, regs)]));
}

/** Lo que la lectura aporta a la pantalla de sincronismo (el ángulo y la rotación se siguen midiendo aparte). */
export function aMedidas(valores: ReadonlyMap<Magnitud, Valor>): Partial<MedidasSincronismo> {
  const m: Partial<MedidasSincronismo> = {};
  const v = (k: Magnitud) => { const x = valores.get(k); return x?.ok ? x.valor : undefined; };
  const fGen = v("fGen"); const fRed = v("fRed"); const vGen = v("vGen"); const vRed = v("vRed");
  const rotGen = v("rotGen"); const rotRed = v("rotRed");
  if (rotGen !== undefined && rotRed !== undefined && (rotGen === 1 || rotGen === 2) && (rotRed === 1 || rotRed === 2)) {
    m.rotacionCorrecta = rotGen === rotRed;
  }
  if (fGen !== undefined) m.fGenHz = fGen;
  if (fRed !== undefined) m.fRedHz = fRed;
  if (vGen !== undefined) m.vGenV = vGen;
  if (vRed !== undefined) m.vRedV = vRed;
  return m;
}

/**
 * GenComm entrega la frecuencia cuantizada (DSE8610/8660 MKII: pasos de 0.1 Hz).
 * Un deslizamiento menor que el paso se lee como 0 y el ángulo de adelanto sale
 * subestimado; con la ventana de 0.1 Hz (> 1 500 kVA) el error iguala al límite.
 */
export function avisoResolucionFrecuencia(mapa: readonly Registro[]): string | null {
  const pasos = mapa.filter((r) => (r.magnitud === "fGen" || r.magnitud === "fRed") && completo(r)).map((r) => r.escala);
  const paso = pasos.length ? Math.max(...pasos) : 0;
  if (paso < 0.05) return null;
  return `La frecuencia llega por Modbus en pasos de ${paso} Hz: el Δf leído puede diferir hasta ±${paso} Hz del real y un deslizamiento lento se lee como 0. Confirme deslizamiento y sentido en el sincronoscopio del controlador antes de cerrar.`;
}

export function validarMapa(x: unknown): Registro[] {
  if (!Array.isArray(x)) throw new Error("El mapa debe ser una lista");
  const magnitudes = new Set(MAPA_PLANTILLA.map((r) => r.magnitud));
  return x.map((r: Partial<Registro>, i) => {
    if (!r || typeof r !== "object" || !magnitudes.has(r.magnitud as Magnitud)) throw new Error(`Fila ${i + 1}: magnitud no válida`);
    const num = (n: unknown) => (n === null ? null : typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 255 ? n : NaN);
    const pagina = num(r.pagina ?? null); const offset = num(r.offset ?? null);
    if (Number.isNaN(pagina) || Number.isNaN(offset)) throw new Error(`Fila ${i + 1}: página u offset fuera de 0–255`);
    if (r.palabras !== 1 && r.palabras !== 2) throw new Error(`Fila ${i + 1}: palabras debe ser 1 o 2`);
    if (typeof r.escala !== "number" || !(r.escala > 0)) throw new Error(`Fila ${i + 1}: escala no válida`);
    const base = MAPA_PLANTILLA.find((p) => p.magnitud === r.magnitud);
    return {
      magnitud: r.magnitud as Magnitud, nombre: String(r.nombre ?? base?.nombre ?? ""), unidad: String(r.unidad ?? base?.unidad ?? ""),
      pagina, offset, escala: r.escala, palabras: r.palabras, conSigno: Boolean(r.conSigno),
      verificado: Boolean(r.verificado), fuente: String(r.fuente ?? ""),
    };
  });
}

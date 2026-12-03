/**
 * Mapa de registros GenComm (DSE). Dirección = página × 256 + offset.
 * Los registros de la plantilla NO están verificados contra el documento oficial
 * de DSE: se confirman con el GenComm del modelo instalado (DSE8610 MKII / DSE8660 MKII)
 * antes de confiar en una lectura.
 */
import type { MedidasSincronismo } from "./sincronismo";
import { MAX_REGISTROS } from "./modbus";

export type Magnitud = "fGen" | "vGen" | "fRed" | "vRed" | "kWGen" | "fp" | "rpm" | "vBat";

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

export const MAPA_PLANTILLA: readonly Registro[] = [
  { magnitud: "fGen", nombre: "Frecuencia del grupo", unidad: "Hz", pagina: 4, offset: 7, escala: 0.1, palabras: 1, conSigno: false, verificado: false, fuente: "Fuente secundaria (guía de terceros), no DSE" },
  { magnitud: "rpm", nombre: "Velocidad del motor", unidad: "rpm", pagina: 4, offset: 6, escala: 1, palabras: 1, conSigno: false, verificado: false, fuente: "Fuente secundaria (guía de terceros), no DSE" },
  { magnitud: "vBat", nombre: "Tensión de batería", unidad: "V", pagina: 4, offset: 5, escala: 0.1, palabras: 1, conSigno: false, verificado: false, fuente: "Fuente secundaria (guía de terceros), no DSE" },
  { magnitud: "vGen", nombre: "Tensión del grupo L1-L2", unidad: "V", pagina: null, offset: null, escala: 0.1, palabras: 2, conSigno: false, verificado: false, fuente: "Cargar del GenComm del equipo" },
  { magnitud: "fRed", nombre: "Frecuencia de red / barra", unidad: "Hz", pagina: null, offset: null, escala: 0.1, palabras: 1, conSigno: false, verificado: false, fuente: "Cargar del GenComm del equipo" },
  { magnitud: "vRed", nombre: "Tensión de red / barra L1-L2", unidad: "V", pagina: null, offset: null, escala: 0.1, palabras: 2, conSigno: false, verificado: false, fuente: "Cargar del GenComm del equipo" },
  { magnitud: "kWGen", nombre: "Potencia activa total del grupo", unidad: "kW", pagina: null, offset: null, escala: 0.001, palabras: 2, conSigno: true, verificado: false, fuente: "Cargar del GenComm del equipo" },
  { magnitud: "fp", nombre: "Factor de potencia", unidad: "", pagina: null, offset: null, escala: 0.01, palabras: 1, conSigno: true, verificado: false, fuente: "Cargar del GenComm del equipo" },
];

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
  const dirs = mapa.filter(completo).flatMap((r) => {
    const d = direccion(r.pagina, r.offset);
    return r.palabras === 2 ? [d, d + 1] : [d];
  });
  const unicas = [...new Set(dirs)].sort((a, b) => a - b);
  const bloques: Bloque[] = [];
  for (const d of unicas) {
    const ultimo = bloques[bloques.length - 1];
    const mismaPagina = ultimo !== undefined && Math.floor(ultimo.inicio / 256) === Math.floor(d / 256);
    if (ultimo && mismaPagina && d - ultimo.inicio < MAX_REGISTROS) ultimo.cantidad = d - ultimo.inicio + 1;
    else bloques.push({ inicio: d, cantidad: 1 });
  }
  return bloques;
}

/**
 * Valores reservados de GenComm para «sin dato» (no implementado, fuera de rango,
 * falla de transductor…). Se toman los 8 valores más altos de cada tipo. SUPUESTO:
 * confirmar en el documento GenComm.
 */
function esCentinela(crudo: number, palabras: 1 | 2, conSigno: boolean): boolean {
  if (palabras === 1) return conSigno ? crudo >= 0x7ff8 && crudo <= 0x7fff : crudo >= 0xfff8;
  return conSigno ? crudo >= 0x7ffffff8 && crudo <= 0x7fffffff : crudo >= 0xfffffff8;
}

export type Valor = { ok: true; valor: number } | { ok: false; motivo: string };

/** Decodifica un registro. 32 bits: palabra alta primero (SUPUESTO, confirmar en GenComm). */
export function decodificar(r: Registro, regs: ReadonlyMap<number, number>): Valor {
  if (!completo(r)) return { ok: false, motivo: "sin dirección" };
  const d = direccion(r.pagina, r.offset);
  const alta = regs.get(d);
  const baja = r.palabras === 2 ? regs.get(d + 1) : 0;
  if (alta === undefined || baja === undefined) return { ok: false, motivo: "no leído" };
  const crudo = r.palabras === 1 ? alta : alta * 0x10000 + baja;
  if (esCentinela(crudo, r.palabras, r.conSigno)) return { ok: false, motivo: "sin dato en el equipo" };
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
  if (fGen !== undefined) m.fGenHz = fGen;
  if (fRed !== undefined) m.fRedHz = fRed;
  if (vGen !== undefined) m.vGenV = vGen;
  if (vRed !== undefined) m.vRedV = vRed;
  return m;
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

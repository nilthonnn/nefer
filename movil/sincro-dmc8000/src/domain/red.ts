/**
 * Operación con la red comercial: retorno con transición cerrada, ajustes de
 * desacople y corte de red estando en paralelo.
 */
import type { Comprobacion } from "./sincronismo";

/* ---------- 1. Retorno de red con transición cerrada (soft unload) ---------- */

export interface DatosRetorno {
  kWGrupos: number;
  rampaDescargaKWporS: number;
  /** kW a los que se abre el interruptor de grupos; mayor que 0 para no llegar a potencia inversa. */
  umbralAperturaKW: number;
  tAperturaMs: number;
  /** Tiempo máximo de paralelo que permite la distribuidora en una transferencia. */
  tMaxParaleloS: number;
  kWNominalGrupos: number;
}

export interface ResultadoRetorno {
  tDescargaS: number;
  tParaleloS: number;
  rampaMinimaKWporS: number | null;
  comprobaciones: Comprobacion[];
}

export function evaluarRetorno(d: DatosRetorno): ResultadoRetorno {
  if (!(d.rampaDescargaKWporS > 0)) throw new RangeError("La rampa debe ser mayor que 0 kW/s");
  if (!(d.kWGrupos >= 0 && d.kWNominalGrupos > 0)) throw new RangeError("Potencias no válidas");
  if (!(d.tMaxParaleloS > 0 && d.tAperturaMs >= 0)) throw new RangeError("Tiempos no válidos");

  const tDescargaS = Math.max(0, d.kWGrupos - d.umbralAperturaKW) / d.rampaDescargaKWporS;
  const tParaleloS = tDescargaS + d.tAperturaMs / 1000;
  const margen = d.tMaxParaleloS - d.tAperturaMs / 1000;
  const rampaMinimaKWporS = margen > 0 ? Math.max(0, d.kWGrupos - d.umbralAperturaKW) / margen : null;

  const c: Comprobacion[] = [];
  c.push(tParaleloS <= d.tMaxParaleloS
    ? { id: "tiempo", texto: `Paralelo de ${tParaleloS.toFixed(1)} s dentro de los ${d.tMaxParaleloS} s permitidos`, nivel: "ok" }
    : { id: "tiempo", texto: `Paralelo de ${tParaleloS.toFixed(1)} s supera los ${d.tMaxParaleloS} s permitidos: subir la rampa a ${rampaMinimaKWporS === null ? "—" : rampaMinimaKWporS.toFixed(0)} kW/s o más`, nivel: "bloquea" });
  if (d.umbralAperturaKW <= 0) {
    c.push({ id: "umbral", texto: "Abrir en 0 kW o menos deja al grupo entrar en potencia inversa: fijar un umbral positivo", nivel: "bloquea" });
  } else if (d.umbralAperturaKW > 0.1 * d.kWNominalGrupos) {
    c.push({ id: "umbral", texto: `Umbral de apertura de ${d.umbralAperturaKW} kW (> 10 % de la nominal): la red recibe un escalón de carga al abrir`, nivel: "aviso" });
  } else {
    c.push({ id: "umbral", texto: `Abre con ${d.umbralAperturaKW} kW: sin potencia inversa y escalón pequeño para la red`, nivel: "ok" });
  }
  return { tDescargaS, tParaleloS, rampaMinimaKWporS, comprobaciones: c };
}

/* ---------- 2. Ajustes de desacople (protecciones de interconexión) ---------- */

export type Sentido = "sobre" | "bajo";

export interface FuncionDesacople {
  id: string;
  ansi: string;
  nombre: string;
  unidad: string;
  sentido: Sentido;
}

export const FUNCIONES_DESACOPLE: readonly FuncionDesacople[] = [
  { id: "uv2", ansi: "27", nombre: "Subtensión rápida", unidad: "pu", sentido: "bajo" },
  { id: "uv1", ansi: "27", nombre: "Subtensión", unidad: "pu", sentido: "bajo" },
  { id: "ov1", ansi: "59", nombre: "Sobretensión", unidad: "pu", sentido: "sobre" },
  { id: "ov2", ansi: "59", nombre: "Sobretensión rápida", unidad: "pu", sentido: "sobre" },
  { id: "uf2", ansi: "81U", nombre: "Subfrecuencia rápida", unidad: "Hz", sentido: "bajo" },
  { id: "uf1", ansi: "81U", nombre: "Subfrecuencia", unidad: "Hz", sentido: "bajo" },
  { id: "of1", ansi: "81O", nombre: "Sobrefrecuencia", unidad: "Hz", sentido: "sobre" },
  { id: "of2", ansi: "81O", nombre: "Sobrefrecuencia rápida", unidad: "Hz", sentido: "sobre" },
  { id: "rocof", ansi: "81R", nombre: "ROCOF", unidad: "Hz/s", sentido: "sobre" },
  { id: "vs", ansi: "78", nombre: "Salto de vector", unidad: "°", sentido: "sobre" },
];

export interface Ajuste { valor: number; tS: number }

/**
 * Referencia por defecto: IEEE 1547-2018, categoría II de tensión, ajustes por
 * defecto a 60 Hz. Es un SUPUESTO hasta cargar lo que exige la distribuidora.
 * ROCOF y salto de vector no tienen valor por defecto en esa norma.
 */
export const REFERENCIA_IEEE1547: Readonly<Record<string, Ajuste | undefined>> = {
  uv2: { valor: 0.45, tS: 0.16 },
  uv1: { valor: 0.7, tS: 10 },
  ov1: { valor: 1.1, tS: 2 },
  ov2: { valor: 1.2, tS: 0.16 },
  uf2: { valor: 56.5, tS: 0.16 },
  uf1: { valor: 58.5, tS: 300 },
  of1: { valor: 61.2, tS: 300 },
  of2: { valor: 62, tS: 0.16 },
};

const TOL = 1e-6;

/** Compara un ajuste con la referencia: más permisivo bloquea, más sensible avisa. */
export function compararAjuste(f: FuncionDesacople, ajuste: Ajuste | undefined, ref: Ajuste | undefined): Comprobacion {
  const id = f.id;
  const titulo = `${f.ansi} ${f.nombre}`;
  if (!ajuste || !Number.isFinite(ajuste.valor) || !Number.isFinite(ajuste.tS)) {
    return { id, texto: `${titulo}: sin ajuste cargado`, nivel: "aviso" };
  }
  if (!ref) return { id, texto: `${titulo}: ${ajuste.valor} ${f.unidad} / ${ajuste.tS} s — sin referencia para comparar`, nivel: "aviso" };
  const valorPermisivo = f.sentido === "sobre" ? ajuste.valor > ref.valor + TOL : ajuste.valor < ref.valor - TOL;
  const valorSensible = f.sentido === "sobre" ? ajuste.valor < ref.valor - TOL : ajuste.valor > ref.valor + TOL;
  const tiempoPermisivo = ajuste.tS > ref.tS + TOL;
  const tiempoSensible = ajuste.tS < ref.tS - TOL;
  if (valorPermisivo || tiempoPermisivo) {
    return { id, texto: `${titulo}: ${ajuste.valor} ${f.unidad} / ${ajuste.tS} s es más permisivo que ${ref.valor} ${f.unidad} / ${ref.tS} s`, nivel: "bloquea" };
  }
  if (valorSensible || tiempoSensible) {
    return { id, texto: `${titulo}: más sensible que la referencia (${ref.valor} ${f.unidad} / ${ref.tS} s): posibles disparos en falso`, nivel: "aviso" };
  }
  return { id, texto: `${titulo}: igual a la referencia`, nivel: "ok" };
}

/* ---------- 3. Corte de la red estando en paralelo ---------- */

export interface DatosCorte {
  /** Retardo de la función que detecta la isla primero (ROCOF, salto de vector o 81/27). */
  tDeteccionS: number;
  tAperturaRedMs: number;
  /** Primer recierre automático de la distribuidora. */
  tRecierreS: number;
  cargaSitioKW: number;
  capacidadGruposEnMarchaKW: number;
}

export interface ResultadoCorte {
  tDespejeS: number;
  margenRecierreS: number;
  deslastreKW: number;
  comprobaciones: Comprobacion[];
}

export function evaluarCorte(d: DatosCorte): ResultadoCorte {
  if (!(d.tDeteccionS >= 0 && d.tAperturaRedMs >= 0 && d.tRecierreS > 0)) throw new RangeError("Tiempos no válidos");
  if (!(d.cargaSitioKW >= 0 && d.capacidadGruposEnMarchaKW >= 0)) throw new RangeError("Potencias no válidas");

  const tDespejeS = d.tDeteccionS + d.tAperturaRedMs / 1000;
  const margenRecierreS = d.tRecierreS - tDespejeS;
  const deslastreKW = Math.max(0, d.cargaSitioKW - d.capacidadGruposEnMarchaKW);

  const c: Comprobacion[] = [];
  c.push(tDespejeS <= 2
    ? { id: "isla", texto: `Deja de alimentar la red en ${tDespejeS.toFixed(2)} s (IEEE 1547: máx. 2 s)`, nivel: "ok" }
    : { id: "isla", texto: `Tarda ${tDespejeS.toFixed(2)} s en separarse: IEEE 1547 pide 2 s como máximo`, nivel: "bloquea" });
  c.push(margenRecierreS > 0
    ? { id: "recierre", texto: `Abre ${margenRecierreS.toFixed(2)} s antes del recierre de la distribuidora`, nivel: margenRecierreS < 0.1 ? "aviso" : "ok" }
    : { id: "recierre", texto: "El recierre llega antes de abrir: la red puede volver fuera de fase sobre los grupos y dañarlos", nivel: "bloquea" });
  c.push(deslastreKW > 0
    ? { id: "deslastre", texto: `En isla faltan ${deslastreKW.toFixed(0)} kW: hay que deslastrar esa carga o la frecuencia colapsa`, nivel: "bloquea" }
    : { id: "deslastre", texto: "Los grupos en marcha pueden tomar toda la carga del sitio en isla", nivel: "ok" });
  return { tDespejeS, margenRecierreS, deslastreKW, comprobaciones: c };
}

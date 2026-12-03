/**
 * Comprobación de cierre de un grupo contra la red (o contra una barra viva).
 * Ventanas de IEEE 1547-2018, tabla 5 (sincronización de recursos distribuidos).
 */

export interface Ventana {
  dfHz: number;
  dVPct: number;
  dPhiDeg: number;
  tramo: string;
}

export function ventanaIEEE1547(kVA: number): Ventana {
  if (!(kVA > 0)) throw new RangeError("La potencia del grupo debe ser mayor que 0 kVA");
  if (kVA <= 500) return { dfHz: 0.3, dVPct: 10, dPhiDeg: 20, tramo: "hasta 500 kVA" };
  if (kVA <= 1500) return { dfHz: 0.2, dVPct: 5, dPhiDeg: 15, tramo: "más de 500 hasta 1\u00a0500 kVA" };
  return { dfHz: 0.1, dVPct: 3, dPhiDeg: 10, tramo: "más de 1\u00a0500 kVA" };
}

export interface MedidasSincronismo {
  kVA: number;
  vGenV: number;
  vRedV: number;
  fGenHz: number;
  fRedHz: number;
  /** Ángulo del grupo respecto a la red, en grados (positivo: el grupo adelanta). */
  faseDeg: number;
  rotacionCorrecta: boolean;
  /** Tiempo propio de cierre del interruptor, de la orden al contacto. */
  tCierreMs: number;
}

export type Nivel = "ok" | "aviso" | "bloquea";

export interface Comprobacion {
  id: string;
  texto: string;
  nivel: Nivel;
}

export interface ResultadoSincronismo {
  ventana: Ventana;
  dVPct: number;
  dfHz: number;
  dPhiDeg: number;
  /** Grados que gira la fase mientras el interruptor cierra. */
  anguloAvanceDeg: number;
  /** Segundos por vuelta del sincronoscopio; null si no hay deslizamiento. */
  periodoSincronoscopioS: number | null;
  /** Segundos que la fase permanece dentro de ±Δφ; null si no hay deslizamiento. */
  tiempoEnVentanaS: number | null;
  comprobaciones: Comprobacion[];
  permiteCierre: boolean;
}

/** Lleva un ángulo a [-180, 180). */
export function normalizarAngulo(deg: number): number {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

function validar(m: MedidasSincronismo): void {
  const positivos: Array<[string, number]> = [
    ["kVA", m.kVA], ["tensión del grupo", m.vGenV], ["tensión de red", m.vRedV],
    ["frecuencia del grupo", m.fGenHz], ["frecuencia de red", m.fRedHz],
  ];
  for (const [nombre, valor] of positivos) {
    if (!Number.isFinite(valor) || valor <= 0) throw new RangeError(`Valor no válido: ${nombre}`);
  }
  if (!Number.isFinite(m.faseDeg)) throw new RangeError("Valor no válido: ángulo de fase");
  if (!Number.isFinite(m.tCierreMs) || m.tCierreMs < 0) throw new RangeError("Valor no válido: tiempo de cierre");
}

/** Tolerancia para comparar contra los límites: un valor justo en el límite cuenta como dentro. */
const TOL = 1e-9;
const dentro = (valor: number, limite: number) => Math.abs(valor) <= limite + TOL;

export function evaluarCierre(m: MedidasSincronismo): ResultadoSincronismo {
  validar(m);
  const ventana = ventanaIEEE1547(m.kVA);
  const dVPct = ((m.vGenV - m.vRedV) / m.vRedV) * 100;
  const dfHz = m.fGenHz - m.fRedHz;
  const dPhiDeg = normalizarAngulo(m.faseDeg);
  const slip = Math.abs(dfHz);
  const anguloAvanceDeg = 360 * slip * (m.tCierreMs / 1000);
  const periodoSincronoscopioS = slip > 0 ? 1 / slip : null;
  const tiempoEnVentanaS = slip > 0 ? (2 * ventana.dPhiDeg) / (360 * slip) : null;

  const c: Comprobacion[] = [];
  c.push(m.rotacionCorrecta
    ? { id: "rotacion", texto: "Rotación de fases igual a la de la red", nivel: "ok" }
    : { id: "rotacion", texto: "Rotación de fases distinta a la red: no cerrar nunca", nivel: "bloquea" });
  c.push({
    id: "tension",
    texto: `ΔV ${fmt(dVPct, 1)} % (máx. ±${ventana.dVPct} %)`,
    nivel: dentro(dVPct, ventana.dVPct) ? "ok" : "bloquea",
  });
  c.push({
    id: "frecuencia",
    texto: `Δf ${fmt(dfHz, 3)} Hz (máx. ±${ventana.dfHz} Hz)`,
    nivel: dentro(slip, ventana.dfHz) ? "ok" : "bloquea",
  });
  c.push({
    id: "fase",
    texto: `Δφ ${fmt(dPhiDeg, 1)}° (máx. ±${ventana.dPhiDeg}°)`,
    nivel: dentro(dPhiDeg, ventana.dPhiDeg) ? "ok" : "bloquea",
  });
  if (dfHz < 0) {
    c.push({
      id: "sentido",
      texto: "El grupo va más lento que la red: al cerrar tomará potencia inversa. Práctica habitual: grupo ligeramente más rápido.",
      nivel: "aviso",
    });
  }
  if (dVPct < 0) {
    c.push({
      id: "excitacion",
      texto: "Tensión del grupo menor que la red: al cerrar absorberá reactivos. Práctica habitual: grupo igual o algo por encima.",
      nivel: "aviso",
    });
  }
  if (tiempoEnVentanaS !== null && tiempoEnVentanaS * 1000 < m.tCierreMs) {
    c.push({
      id: "permanencia",
      texto: `La fase cruza la ventana en ${fmt(tiempoEnVentanaS * 1000, 0)} ms, menos que el cierre del interruptor (${m.tCierreMs} ms): bajar el deslizamiento.`,
      nivel: "bloquea",
    });
  }
  if (anguloAvanceDeg > 0) {
    c.push({
      id: "avance",
      texto: `Durante el cierre la fase gira ${fmt(anguloAvanceDeg, 1)}°: la orden debe darse ese ángulo antes del 0°.`,
      nivel: dentro(anguloAvanceDeg, ventana.dPhiDeg) ? "ok" : "bloquea",
    });
  }
  return {
    ventana, dVPct, dfHz, dPhiDeg, anguloAvanceDeg, periodoSincronoscopioS, tiempoEnVentanaS,
    comprobaciones: c,
    permiteCierre: c.every((x) => x.nivel !== "bloquea"),
  };
}

export function fmt(n: number, dec: number): string {
  return n.toLocaleString("es-PE", { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: false });
}

/**
 * Simulación del sincronismo de un grupo CAT con el DSE8610 MKII:
 *  - velocidad por J1939 directo al ECM (mensaje TSC1 cada 10 ms, 0.125 rpm por bit, SAE J1939-71);
 *  - tensión por la entrada auxiliar del regulador CDVR (P12-6 +, P12-3 −; ±10 Vcc, 1 V = 1 % de la consigna
 *    en modo AVR), alimentada por la salida AVR del DSE (−5 V a +10 V según su hoja de datos).
 * Modelo de primer orden para el gobernador y el regulador: sus constantes de tiempo son supuestos (S).
 * El veredicto de la orden de cierre lo da `evaluarCierre`, el mismo de la pantalla Sincronismo.
 */
import { evaluarCierre, normalizarAngulo, type ResultadoSincronismo } from "./sincronismo";

export const TSC1_PERIODO_S = 0.01;
export const TSC1_RPM_POR_BIT = 0.125;
export const SALIDA_AVR_DSE_V = { min: -5, max: 10 } as const;
export const CDVR_PCT_POR_V = 1;

export interface EscenarioSync {
  kVA: number;
  fRedHz: number;
  vRedV: number;
  fGen0Hz: number;
  vGen0V: number;
  /** Ángulo inicial del grupo respecto a la barra. */
  fase0Deg: number;
  /** ¿Llega el TSC1 del DSE al ECM? false = bus J1939 cortado o ECM que no acepta la dirección del DSE. */
  tsc1: boolean;
  /** Deslizamiento al que el DSE lleva el grupo (positivo: grupo más rápido). */
  slipObjetivoHz: number;
  /** Tiempo de cierre ajustado en el DSE y tiempo real del interruptor. */
  tCierreConfigMs: number;
  tCierreRealMs: number;
  /** Constantes de tiempo del gobernador del ECM y del regulador (S). */
  tauGobS: number;
  tauAvrS: number;
  duracionS: number;
}

export interface PuntoTraza { t: number; fHz: number; vV: number; faseDeg: number }

export interface ResultadoSim {
  cerro: boolean;
  motivo: string;
  tOrdenS: number | null;
  /** Lo que juzga la app en el instante de la orden. */
  enOrden: ResultadoSincronismo | null;
  /** Ángulo real cuando tocan los contactos (con el tiempo de cierre real). */
  anguloContactoDeg: number | null;
  traza: PuntoTraza[];
}

const POLOS = 4;
const rpmDeHz = (f: number) => (120 * f) / POLOS;
const hzDeRpm = (n: number) => (n * POLOS) / 120;
const limitar = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Margen de ángulo dentro del que el DSE da la orden (grados alrededor del ángulo de adelanto). */
const MARGEN_ORDEN_DEG = 3;

export function simularSincronismo(e: EscenarioSync): ResultadoSim {
  const dt = TSC1_PERIODO_S;
  const nBase = rpmDeHz(e.fGen0Hz); // consigna propia del ECM sin TSC1
  let n = nBase;
  let v = e.vGen0V;
  let fase = e.fase0Deg;
  let integF = 0;
  let integV = 0;
  const vConsignaBase = e.vGen0V;
  const traza: PuntoTraza[] = [];
  const objetivo = e.fRedHz + e.slipObjetivoHz;

  for (let k = 0; k * dt <= e.duracionS; k++) {
    const t = k * dt;
    const f = hzDeRpm(n);
    if (k % 10 === 0) traza.push({ t: Math.round(t * 100) / 100, fHz: f, vV: v, faseDeg: fase });

    // ¿Orden de cierre? El DSE la da cuando la fase llega al ángulo de adelanto que calcula con su tiempo configurado.
    const slip = f - e.fRedHz;
    const adelanto = 360 * slip * (e.tCierreConfigMs / 1000);
    const m = { kVA: e.kVA, vGenV: v, vRedV: e.vRedV, fGenHz: f, fRedHz: e.fRedHz, faseDeg: fase, rotacionCorrecta: true, tCierreMs: e.tCierreConfigMs };
    if (Math.abs(normalizarAngulo(fase + adelanto)) <= MARGEN_ORDEN_DEG) {
      const r = evaluarCierre(m);
      if (r.permiteCierre) {
        const contacto = normalizarAngulo(fase + 360 * slip * (e.tCierreRealMs / 1000));
        return { cerro: true, motivo: "Cierre dentro de la ventana", tOrdenS: t, enOrden: r, anguloContactoDeg: contacto, traza };
      }
    }

    // Lazo de frecuencia del DSE → TSC1 al ECM.
    const errF = objetivo - f;
    integF = limitar(integF + errF * dt, -2, 2);
    const nPedida = rpmDeHz(objetivo + 1.5 * errF + 0.8 * integF);
    const nTsc1 = Math.round(nPedida / TSC1_RPM_POR_BIT) * TSC1_RPM_POR_BIT;
    const nRef = e.tsc1 ? nTsc1 : nBase;
    n += ((nRef - n) / e.tauGobS) * dt;

    // Lazo de tensión del DSE → salida AVR → entrada auxiliar del CDVR.
    const errV = ((e.vRedV - v) / e.vRedV) * 100; // en %
    integV = limitar(integV + errV * dt, -5, 5);
    const salidaAvr = limitar(0.5 * errV + 1.5 * integV + ((e.vRedV - vConsignaBase) / vConsignaBase) * 100 / CDVR_PCT_POR_V, SALIDA_AVR_DSE_V.min, SALIDA_AVR_DSE_V.max);
    const vRef = vConsignaBase * (1 + (salidaAvr * CDVR_PCT_POR_V) / 100);
    v += ((vRef - v) / e.tauAvrS) * dt;

    fase = normalizarAngulo(fase + 360 * (hzDeRpm(n) - e.fRedHz) * dt);
  }

  const fin = traza[traza.length - 1]!;
  const r = evaluarCierre({ kVA: e.kVA, vGenV: fin.vV, vRedV: e.vRedV, fGenHz: fin.fHz, fRedHz: e.fRedHz, faseDeg: fin.faseDeg, rotacionCorrecta: true, tCierreMs: e.tCierreConfigMs });
  // La fase gira sola con el deslizamiento y pasa por la ventana: lo que impide cerrar es Δf, ΔV o la permanencia.
  const bloquea = r.comprobaciones.filter((c) => c.nivel === "bloquea" && c.id !== "fase").map((c) => c.texto).join("; ");
  return { cerro: false, motivo: bloquea || "La fase no llegó al ángulo de orden", tOrdenS: null, enOrden: null, anguloContactoDeg: null, traza };
}

/** Caso base: grupo EG088 llegando a la barra de 480 V con el ECM en su consigna propia. */
export const ESCENARIO_EG088: EscenarioSync = {
  kVA: 1137, fRedHz: 60, vRedV: 480, fGen0Hz: 60.3, vGen0V: 472, fase0Deg: 90,
  tsc1: true, slipObjetivoHz: 0.05, tCierreConfigMs: 60, tCierreRealMs: 60,
  tauGobS: 0.5, tauAvrS: 0.3, duracionS: 60,
};

/** Resistencia medida entre CAN-H y CAN-L con el bus apagado, según cuántas resistencias de 120 Ω tenga. */
export function resistenciaBusOhm(resistencias120: number): number | null {
  if (!Number.isInteger(resistencias120) || resistencias120 < 0) throw new RangeError("Número de resistencias no válido");
  return resistencias120 === 0 ? null : 120 / resistencias120;
}

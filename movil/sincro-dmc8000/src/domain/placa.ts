/**
 * Placas reales de grupos, tal como las leyó y confirmó el técnico en campo.
 * Solo TAG y datos de fabricante: sin nombres de cliente ni de sede.
 * Lo que la placa no dice se deja fuera; no se completa con supuestos.
 */
import { corrienteNominal, kVAde, rpmSincrona, type ParametrosUnifilar } from "./unifilar";

export interface PlacaGrupo {
  tag: string;
  tagsAlternos: readonly string[];
  motor: string;
  alternador: string;
  serieGrupo: string;
  serieAlternador: string;
  arreglo: string;
  fabricado: string;
  regimen: "prime" | "standby";
  kVA: number;
  kW: number;
  fp: number;
  tensionV: number;
  corrienteA: number;
  frecuenciaHz: number;
  rpm: number;
  polos: number;
  conexion: string;
  aislamiento: string;
  /** Reactancias en pu de la base de placa. */
  xdSub: number;
  xdTrans: number;
  xd: number;
  x0: number;
  excitacion: { tensionV: number; corrienteA: number };
  /** Condiciones a las que vale la potencia de placa. */
  alturaPlacaM: number;
  ambientePlacaC: number;
  controlador: string;
}

export const PLACAS: Readonly<Record<string, PlacaGrupo>> = {
  EG088: {
    tag: "EG088", tagsAlternos: ["G3", "6050-GE-003"],
    motor: "CAT C32", alternador: "CAT SR5, armazón 1402",
    serieGrupo: "JSJ03486", serieAlternador: "G1B02685", arreglo: "463-0134", fabricado: "11/2017",
    regimen: "prime", kVA: 1137, kW: 910, fp: 0.8, tensionV: 480, corrienteA: 1368, frecuenciaHz: 60, rpm: 1800, polos: 4,
    conexion: "Estrella serie, 6 terminales", aislamiento: "Clase H",
    xdSub: 0.1432, xdTrans: 0.2548, xd: 3.5902, x0: 0.0341,
    excitacion: { tensionV: 50, corrienteA: 3.8 },
    alturaPlacaM: 1000, ambientePlacaC: 40,
    controlador: "CAT EMCP 4.4",
  },
};

export interface Comprobacion { que: string; calculado: number; placa: number; ok: boolean }

/** Cruza los datos de placa entre sí: una placa mal leída no cuadra. */
export function verificarPlaca(p: PlacaGrupo): Comprobacion[] {
  const cerca = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol * b;
  const kW = p.kVA * p.fp;
  const inA = corrienteNominal(p.kVA, p.tensionV);
  const rpm = rpmSincrona(p.frecuenciaHz, p.polos);
  return [
    { que: "kW = kVA × fp", calculado: kW, placa: p.kW, ok: cerca(kW, p.kW, 0.01) },
    { que: "In = kVA ÷ (√3 × V)", calculado: inA, placa: p.corrienteA, ok: cerca(inA, p.corrienteA, 0.01) },
    { que: "kVA = kW ÷ fp", calculado: kVAde(p.kW, p.fp), placa: p.kVA, ok: cerca(kVAde(p.kW, p.fp), p.kVA, 0.01) },
    { que: "rpm = 120 × f ÷ polos", calculado: rpm, placa: p.rpm, ok: rpm === p.rpm },
  ];
}

/** Campos del unifilar que vienen de la placa; si el técnico cambia uno, deja de ser «de placa». */
export const CAMPOS_DE_PLACA = ["kWGrupo", "fpGrupo", "tensionV", "xdSubtransitoria"] as const satisfies readonly (keyof ParametrosUnifilar)[];

/**
 * Carga la placa en el unifilar. El transformador elevador y su z no están en la
 * placa del grupo: se conservan los de `base`, que siguen siendo supuestos (S).
 */
export function parametrosDesdePlaca(p: PlacaGrupo, base: ParametrosUnifilar, grupos: number): ParametrosUnifilar {
  return {
    ...base, grupos, kWGrupo: p.kW, fpGrupo: p.fp, tensionV: p.tensionV, xdSubtransitoria: p.xdSub,
    placa: { tag: p.tag, motor: `${p.motor}, alternador ${p.alternador}, ${p.regimen} ${p.kW} kW`, controlador: p.controlador },
  };
}

export const KPA_POR_PSI = 6.894757;

/**
 * Altura aproximada a partir de la presión atmosférica que muestra el controlador
 * (atmósfera estándar ISA). Sirve para saber si la placa vale en el sitio, no para
 * calcular el derrateo: ese sale de la hoja de clasificación del fabricante.
 */
export function alturaDesdePresion(kPa: number): number {
  if (!(kPa > 0) || kPa > 120) throw new Error("Presión atmosférica fuera de rango (0–120 kPa).");
  return 44330.8 * (1 - Math.pow(kPa / 101.325, 0.190263));
}

/** Consumo medio de toda la vida del motor: litros totales ÷ horas totales. */
export function consumoMedio(litrosTotales: number, horas: number): number {
  if (!(horas > 0) || !(litrosTotales >= 0)) throw new Error("Horas y litros deben ser positivos.");
  return litrosTotales / horas;
}

/** Lecturas de la pantalla del EMCP 4.4 del EG088 (grupo en marcha sin carga). */
export const LECTURA_EG088 = {
  tensionV: 480, corrienteA: 0, frecuenciaHz: 60, kW: 0, fp: 1,
  refrigeranteC: 79, presionAceitePsi: 68, rpm: 1800, bateriaV: 27.1, horas: 7578.4,
  presionAtmPsi: 10, consumoLh: 26.1, combustibleTotalL: 731159,
} as const;

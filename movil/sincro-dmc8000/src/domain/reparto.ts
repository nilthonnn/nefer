/** Operación en paralelo con la red: carga base, recorte de punta y factor de potencia. */
import type { Comprobacion } from "./sincronismo";

export interface DatosReparto {
  cargaSitioKW: number;
  consignaGenKW: number;
  nominalGenKW: number;
  nominalGenKVA: number;
  /** Factor de potencia del grupo (inductivo), 0 < fp ≤ 1. */
  fp: number;
  exportacionPermitida: boolean;
  kWActual: number;
  rampaKWporS: number;
}

export interface ResultadoReparto {
  importRedKW: number;
  kvarGen: number;
  kvaGen: number;
  cargaGenPct: number;
  tiempoRampaS: number;
  comprobaciones: Comprobacion[];
}

/** Consigna del grupo para que la red no pase de un límite de importación (recorte de punta). */
export function consignaRecortePunta(cargaSitioKW: number, limiteImportKW: number, nominalGenKW: number): number {
  return Math.min(nominalGenKW, Math.max(0, cargaSitioKW - limiteImportKW));
}

export function evaluarReparto(d: DatosReparto): ResultadoReparto {
  if (!(d.fp > 0 && d.fp <= 1)) throw new RangeError("El factor de potencia debe estar entre 0 y 1");
  if (!(d.nominalGenKW > 0 && d.nominalGenKVA > 0)) throw new RangeError("Potencias nominales no válidas");
  if (!(d.rampaKWporS > 0)) throw new RangeError("La rampa debe ser mayor que 0 kW/s");

  const importRedKW = d.cargaSitioKW - d.consignaGenKW;
  const kvaGen = d.consignaGenKW / d.fp;
  const kvarGen = d.consignaGenKW * Math.tan(Math.acos(d.fp));
  const cargaGenPct = (d.consignaGenKW / d.nominalGenKW) * 100;
  const tiempoRampaS = Math.abs(d.consignaGenKW - d.kWActual) / d.rampaKWporS;

  const c: Comprobacion[] = [];
  c.push(d.consignaGenKW <= d.nominalGenKW
    ? { id: "kw", texto: `Consigna dentro de la potencia del grupo (${cargaGenPct.toFixed(0)} %)`, nivel: "ok" }
    : { id: "kw", texto: "La consigna supera la potencia nominal del grupo", nivel: "bloquea" });
  c.push(kvaGen <= d.nominalGenKVA
    ? { id: "kva", texto: `${kvaGen.toFixed(0)} kVA dentro de los ${d.nominalGenKVA} kVA del alternador`, nivel: "ok" }
    : { id: "kva", texto: `${kvaGen.toFixed(0)} kVA supera los ${d.nominalGenKVA} kVA del alternador: subir el fp o bajar kW`, nivel: "bloquea" });
  if (importRedKW < 0) {
    c.push(d.exportacionPermitida
      ? { id: "exporta", texto: `Exporta ${(-importRedKW).toFixed(0)} kW a la red (permitido por contrato)`, nivel: "aviso" }
      : { id: "exporta", texto: `Exportaría ${(-importRedKW).toFixed(0)} kW sin permiso: la protección de potencia inversa de la acometida debe disparar`, nivel: "bloquea" });
  }
  if (d.consignaGenKW > 0 && cargaGenPct < 30) {
    c.push({ id: "baja", texto: "Grupo diésel por debajo del 30 %: riesgo de combustión incompleta (wet stacking) en marcha prolongada", nivel: "aviso" });
  }
  return { importRedKW, kvarGen, kvaGen, cargaGenPct, tiempoRampaS, comprobaciones: c };
}

/**
 * Central de N grupos iguales en paralelo con la red (p. ej. CAT C32 910 kW con DSE8610 MKII).
 * Reparto de carga igual entre grupos en marcha y arranque/parada por demanda.
 */
import type { Comprobacion } from "./sincronismo";

export type ModoCentral = "carga-base" | "recorte-punta";

export interface DatosCentral {
  gruposInstalados: number;
  kWporGrupo: number;
  kVAporGrupo: number;
  cargaSitioKW: number;
  modo: ModoCentral;
  /** Carga base: kW totales que entrega la central. */
  consignaTotalKW: number;
  /** Recorte de punta: kW máximos que se importan de la red. */
  limiteImportKW: number;
  fp: number;
  /** Arranca otro grupo cuando los que marchan pasan de este % (arranque por demanda). */
  umbralArranquePct: number;
  exportacionPermitida: boolean;
}

export interface ResultadoCentral {
  consignaKW: number;
  gruposEnMarcha: number;
  kWporGrupoEnMarcha: number;
  cargaPorGrupoPct: number;
  kVARporGrupo: number;
  importRedKW: number;
  comprobaciones: Comprobacion[];
}

export function evaluarCentral(d: DatosCentral): ResultadoCentral {
  if (!Number.isInteger(d.gruposInstalados) || d.gruposInstalados < 1) throw new RangeError("Número de grupos no válido");
  if (!(d.kWporGrupo > 0 && d.kVAporGrupo > 0)) throw new RangeError("Potencias por grupo no válidas");
  if (!(d.fp > 0 && d.fp <= 1)) throw new RangeError("El factor de potencia debe estar entre 0 y 1");
  if (!(d.umbralArranquePct > 0 && d.umbralArranquePct <= 100)) throw new RangeError("Umbral de arranque entre 1 y 100 %");
  if (!(d.cargaSitioKW >= 0)) throw new RangeError("Carga del sitio no válida");

  const capacidadKW = d.gruposInstalados * d.kWporGrupo;
  const pedido = d.modo === "carga-base" ? d.consignaTotalKW : d.cargaSitioKW - d.limiteImportKW;
  const consignaKW = Math.min(capacidadKW, Math.max(0, pedido));
  const porUmbral = d.kWporGrupo * (d.umbralArranquePct / 100);
  const gruposEnMarcha = consignaKW === 0 ? 0 : Math.min(d.gruposInstalados, Math.ceil(consignaKW / porUmbral));
  const kWporGrupoEnMarcha = gruposEnMarcha ? consignaKW / gruposEnMarcha : 0;
  const cargaPorGrupoPct = (kWporGrupoEnMarcha / d.kWporGrupo) * 100;
  const kVARporGrupo = kWporGrupoEnMarcha * Math.tan(Math.acos(d.fp));
  const importRedKW = d.cargaSitioKW - consignaKW;

  const c: Comprobacion[] = [];
  if (pedido > capacidadKW) {
    c.push({ id: "capacidad", texto: `Se piden ${pedido.toFixed(0)} kW y la central da ${capacidadKW.toFixed(0)} kW: el resto viene de la red`, nivel: "aviso" });
  }
  if (gruposEnMarcha > 0) {
    const kva = kWporGrupoEnMarcha / d.fp;
    c.push(kva <= d.kVAporGrupo
      ? { id: "kva", texto: `${gruposEnMarcha} grupo(s) a ${kWporGrupoEnMarcha.toFixed(0)} kW / ${kva.toFixed(0)} kVA cada uno`, nivel: "ok" }
      : { id: "kva", texto: `${kva.toFixed(0)} kVA por grupo supera los ${d.kVAporGrupo} kVA: subir fp o bajar kW`, nivel: "bloquea" });
    if (cargaPorGrupoPct < 30) {
      c.push({ id: "baja", texto: `Grupos al ${cargaPorGrupoPct.toFixed(0)} %: por debajo del 30 % hay riesgo de wet stacking en diésel`, nivel: "aviso" });
    }
    if (gruposEnMarcha === d.gruposInstalados && cargaPorGrupoPct > d.umbralArranquePct) {
      c.push({ id: "reserva", texto: "Todos los grupos en marcha por encima del umbral: no queda reserva para arrancar otro", nivel: "aviso" });
    }
  }
  if (importRedKW < 0) {
    c.push(d.exportacionPermitida
      ? { id: "exporta", texto: `Exporta ${(-importRedKW).toFixed(0)} kW a la red (permitido)`, nivel: "aviso" }
      : { id: "exporta", texto: `Exportaría ${(-importRedKW).toFixed(0)} kW sin permiso: debe actuar la potencia inversa de la acometida`, nivel: "bloquea" });
  }
  return { consignaKW, gruposEnMarcha, kWporGrupoEnMarcha, cargaPorGrupoPct, kVARporGrupo, importRedKW, comprobaciones: c };
}

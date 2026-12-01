import { describe, expect, it } from "vitest";
import { evaluarCentral, type DatosCentral } from "../domain/central";
import { SISTEMAS } from "../domain/sistemas";
import { evaluarCierre } from "../domain/sincronismo";
import { CHECKLIST_DEEPSEA, SINTOMAS_DEEPSEA } from "../domain/deepsea";

const d: DatosCentral = {
  gruposInstalados: 3, kWporGrupo: 800, kVAporGrupo: 1000, cargaSitioKW: 2000,
  modo: "recorte-punta", consignaTotalKW: 0, limiteImportKW: 600, fp: 0.9,
  umbralArranquePct: 80, exportacionPermitida: false,
};

describe("central CAT 800 kW con DeepSea", () => {
  it("recorte de punta: 1400 kW en 3 grupos (2 no alcanzan bajo el 80 %)", () => {
    const r = evaluarCentral(d);
    expect(r.consignaKW).toBe(1400);
    expect(r.gruposEnMarcha).toBe(3); // 1400 / 640 = 2,19 → 3
    expect(r.kWporGrupoEnMarcha).toBeCloseTo(466.67, 1);
    expect(r.importRedKW).toBe(600);
  });
  it("carga base: 1200 kW caben en 2 grupos al 75 %", () => {
    const r = evaluarCentral({ ...d, modo: "carga-base", consignaTotalKW: 1200 });
    expect(r.gruposEnMarcha).toBe(2);
    expect(r.cargaPorGrupoPct).toBeCloseTo(75);
  });
  it("limita a la capacidad instalada y avisa", () => {
    const r = evaluarCentral({ ...d, modo: "carga-base", consignaTotalKW: 3000 });
    expect(r.consignaKW).toBe(2400);
    expect(r.comprobaciones.some((c) => c.id === "capacidad")).toBe(true);
  });
  it("bloquea exportación sin permiso", () => {
    const r = evaluarCentral({ ...d, cargaSitioKW: 1000, modo: "carga-base", consignaTotalKW: 1600 });
    expect(r.comprobaciones.find((c) => c.id === "exporta")?.nivel).toBe("bloquea");
  });
  it("sin consigna no arranca ningún grupo", () => {
    expect(evaluarCentral({ ...d, cargaSitioKW: 500 }).gruposEnMarcha).toBe(0);
  });
  it("rechaza datos no válidos", () => {
    expect(() => evaluarCentral({ ...d, gruposInstalados: 0 })).toThrow();
    expect(() => evaluarCentral({ ...d, fp: 1.2 })).toThrow();
  });
  it("un grupo de 1000 kVA usa la ventana de 500–1500 kVA", () => {
    const r = evaluarCierre(SISTEMAS.deepsea.medidasIniciales);
    expect(r.ventana).toMatchObject({ dfHz: 0.2, dVPct: 5, dPhiDeg: 15 });
    expect(r.permiteCierre).toBe(true);
  });
  it("ids únicos en checklist y diagnóstico", () => {
    expect(new Set(CHECKLIST_DEEPSEA.map((i) => i.id)).size).toBe(CHECKLIST_DEEPSEA.length);
    expect(new Set(SINTOMAS_DEEPSEA.map((i) => i.id)).size).toBe(SINTOMAS_DEEPSEA.length);
  });
});

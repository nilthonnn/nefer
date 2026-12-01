import { describe, expect, it } from "vitest";
import { consignaRecortePunta, evaluarReparto, type DatosReparto } from "../domain/reparto";

const d: DatosReparto = {
  cargaSitioKW: 1500, consignaGenKW: 1000, nominalGenKW: 1600, nominalGenKVA: 2000,
  fp: 0.8, exportacionPermitida: false, kWActual: 0, rampaKWporS: 20,
};

describe("reparto con red", () => {
  it("calcula importación, kVA, kVAR y rampa", () => {
    const r = evaluarReparto(d);
    expect(r.importRedKW).toBe(500);
    expect(r.kvaGen).toBeCloseTo(1250);
    expect(r.kvarGen).toBeCloseTo(750);
    expect(r.tiempoRampaS).toBe(50);
    expect(r.comprobaciones.every((c) => c.nivel === "ok")).toBe(true);
  });
  it("bloquea exportación sin permiso", () => {
    const r = evaluarReparto({ ...d, consignaGenKW: 1600 });
    expect(r.comprobaciones.find((c) => c.id === "exporta")?.nivel).toBe("bloquea");
  });
  it("bloquea kVA por encima del alternador por fp bajo", () => {
    const r = evaluarReparto({ ...d, consignaGenKW: 1500, fp: 0.7 });
    expect(r.comprobaciones.find((c) => c.id === "kva")?.nivel).toBe("bloquea");
  });
  it("avisa carga baja", () => {
    expect(evaluarReparto({ ...d, consignaGenKW: 300 }).comprobaciones.some((c) => c.id === "baja")).toBe(true);
  });
  it("recorte de punta limitado a 0 y a la nominal", () => {
    expect(consignaRecortePunta(1500, 1000, 1600)).toBe(500);
    expect(consignaRecortePunta(800, 1000, 1600)).toBe(0);
    expect(consignaRecortePunta(4000, 1000, 1600)).toBe(1600);
  });
});

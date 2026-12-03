import { describe, expect, it } from "vitest";
import { CAMPOS_DE_PLACA, LECTURA_EG088, PLACAS, alturaDesdePresion, consumoMedio, KPA_POR_PSI, parametrosDesdePlaca, verificarPlaca } from "../domain/placa";
import { PARAMETROS_INICIALES, armarUnifilar } from "../domain/unifilar";
import { termino } from "../domain/glosario";

const EG = PLACAS.EG088!;

describe("placa EG088 (CAT C32)", () => {
  it("los datos de placa cuadran entre sí", () => {
    const c = verificarPlaca(EG);
    expect(c.every((x) => x.ok), JSON.stringify(c)).toBe(true);
    expect(c.find((x) => x.que.startsWith("In"))!.calculado).toBeCloseTo(1367.6, 1);
  });

  it("una placa mal leída no pasa", () => {
    const mal = verificarPlaca({ ...EG, corrienteA: 1638 });
    expect(mal.find((x) => x.que.startsWith("In"))!.ok).toBe(false);
  });

  it("altura desde la presión del EMCP y consumo medio de vida", () => {
    expect(alturaDesdePresion(101.325)).toBeCloseTo(0, 3);
    expect(alturaDesdePresion(LECTURA_EG088.presionAtmPsi * KPA_POR_PSI)).toBeGreaterThan(3050);
    expect(alturaDesdePresion(LECTURA_EG088.presionAtmPsi * KPA_POR_PSI)).toBeLessThan(3200);
    expect(() => alturaDesdePresion(0)).toThrow();
    expect(consumoMedio(LECTURA_EG088.combustibleTotalL, LECTURA_EG088.horas)).toBeCloseTo(96.5, 1);
    expect(() => consumoMedio(1, 0)).toThrow();
  });

  it("el unifilar con la placa usa sus valores y deja el trafo como supuesto", () => {
    const base = PARAMETROS_INICIALES.deepsea;
    const p = parametrosDesdePlaca(EG, base, 3);
    expect(p).toMatchObject({ grupos: 3, kWGrupo: 910, fpGrupo: 0.8, tensionV: 480, xdSubtransitoria: 0.1432, kVATrafo: base.kVATrafo, zTrafo: base.zTrafo });
    const u = armarUnifilar("deepsea", p);
    expect(u.inGrupoA).toBeCloseTo(EG.corrienteA, 0); // 910 kW ÷ 0.8 = 1137.5 kVA → 1368.2 A
    const g = u.elementos.find((e) => e.id === "g1")!.detalle.join(" ");
    expect(g).toContain("CAT C32");
    expect(g).toContain("placa EG088");
    expect(g).not.toContain("C27");
    expect(u.elementos.find((e) => e.id === "ctrl-g1")!.detalle.join(" ")).toContain("EMCP 4.4");
    for (const k of CAMPOS_DE_PLACA) expect(k in p).toBe(true);
  });

  it("el glosario trae EMCP y derrateo con las lecturas reales", () => {
    expect(termino("emcp")!.ejemplo).toContain("7578 h");
    expect(termino("emcp")!.ejemplo).toContain("96.5 l/h");
    expect(termino("derrateo-altura")!.ejemplo).toMatch(/3 ?100 m/);
    expect(termino("wet-stacking")!.ejemplo).toContain("26.1 l/h");
  });
});

describe("sin nombres de cliente ni de sede", () => {
  it("la placa solo lleva TAG y datos de fabricante", () => {
    const texto = JSON.stringify(PLACAS);
    expect(texto).not.toMatch(/S\.?A\.?C|S\.A\.|minera|planta /i);
  });
});

describe("datos por defecto = placa EG088", () => {
  it("el unifilar DeepSea arranca con la placa real", () => {
    const d = PARAMETROS_INICIALES.deepsea;
    expect(d).toMatchObject({ kWGrupo: EG.kW, fpGrupo: EG.fp, tensionV: EG.tensionV, xdSubtransitoria: EG.xdSub });
    expect(d.placa).toEqual(parametrosDesdePlaca(EG, d, d.grupos).placa);
  });
});

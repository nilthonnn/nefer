import { describe, expect, it } from "vitest";
import { GLOSARIO, NIVELES, buscarTerminos, termino } from "../domain/glosario";
import {
  MAX_GRUPOS, PARAMETROS_INICIALES, entero, unDecimal, aporteCortocircuitoKA, armarUnifilar, calibreInterruptor, corrienteNominal, poderDeCorte, relacionTC, rpmSincrona,
} from "../domain/unifilar";
import type { Sistema } from "../domain/sistemas";

const SISTEMAS: Sistema[] = ["deepsea", "dmc8000"];
const sinBasura = (s: string) => expect(s).not.toMatch(/NaN|undefined|Infinity|null/);

describe("glosario", () => {
  it("ids únicos, todos los niveles con términos y enlaces válidos", () => {
    expect(new Set(GLOSARIO.map((t) => t.id)).size).toBe(GLOSARIO.length);
    for (const n of Object.keys(NIVELES)) expect(GLOSARIO.some((t) => t.nivel === Number(n))).toBe(true);
    for (const t of GLOSARIO) for (const r of t.relacionados) expect(termino(r), `${t.id} → ${r}`).toBeDefined();
  });

  it("los ejemplos salen calculados (sin NaN ni huecos)", () => {
    for (const t of GLOSARIO) { sinBasura(t.ejemplo); sinBasura(t.definicion); sinBasura(t.porQue); }
    expect(termino("kva")!.ejemplo).toContain("1137 kVA"); // placa EG088: 910 kW / 0,8
    expect(termino("kva")!.ejemplo).toContain("1368 A");
    expect(termino("angulo-adelanto")!.ejemplo).toContain("1.08°");
    expect(termino("deslizamiento")!.ejemplo).toContain("20.0 s");
  });

  it("busca sin tildes y por la palabra del controlador", () => {
    expect(buscarTerminos("rotacion").map((t) => t.id)).toContain("rotacion");
    expect(buscarTerminos("slip").map((t) => t.id)).toEqual(["deslizamiento"]);
    expect(buscarTerminos("DEAD BUS").map((t) => t.id)).toContain("barra-muerta");
    expect(buscarTerminos("", 5).every((t) => t.nivel === 5)).toBe(true);
  });
});

describe("cálculos del unifilar (a mano)", () => {
  it("números al estilo SI, sin coma de miles", () => {
    expect(entero(1202.8)).toBe("1203");
    expect(entero(41840)).toBe("41\u00a0840");
    expect(entero(-0.2)).toBe("0");
    expect(unDecimal(57.94)).toBe("57.9");
  });

  it("corriente, calibre, TC y velocidad", () => {
    expect(corrienteNominal(1000, 480)).toBeCloseTo(1202.8, 1);
    expect(calibreInterruptor(1202.8, 480)).toBe(1600);
    expect(calibreInterruptor(277.6, 4160)).toBe(630);
    expect(relacionTC(1202.8)).toBe("1500/5 A");
    expect(rpmSincrona(60, 4)).toBe(1800);
    expect(() => corrienteNominal(0, 480)).toThrow();
  });

  it("cortocircuito en barra del caso DeepSea (3 × C32): 1,1 × (41,8 + 3 × 9,55) ≈ 77,6 kA → 85 kA", () => {
    expect(aporteCortocircuitoKA(corrienteNominal(2000, 480), 0.0575)).toBeCloseTo(41.84, 1);
    const u = armarUnifilar("deepsea", PARAMETROS_INICIALES.deepsea);
    expect(aporteCortocircuitoKA(corrienteNominal(1137.5, 480), 0.1432)).toBeCloseTo(9.55, 2);
    expect(u.iccBarraKA).toBeCloseTo(77.6, 1);
    // pandapower IEC 60909 (scripts/validar_cortocircuito.py) da 76.3 kA: la app queda del lado seguro y a menos de 2 %.
    expect(Math.abs(u.iccBarraKA - 76.3) / 76.3).toBeLessThan(0.02);
    expect(poderDeCorte(u.iccBarraKA)).toBe(85);
    expect(u.inBarraA).toBeCloseTo(4104.6, 1);
    // 3 × 1137.5 kVA contra un transformador supuesto de 2000 kVA: la app lo advierte.
    expect(u.avisos.some((a) => a.includes("3413 kVA") && a.includes("171 %"))).toBe(true);
    expect(armarUnifilar("deepsea", { ...PARAMETROS_INICIALES.deepsea, kVATrafo: 3500 }).avisos.some((a) => a.includes("transformador es de"))).toBe(false);
  });
});

describe("unifilar", () => {
  it.each(SISTEMAS)("%s: 9 + 4 elementos por grupo, ids únicos, términos existentes y sin NaN", (s) => {
    for (let n = 1; n <= MAX_GRUPOS; n++) {
      const u = armarUnifilar(s, { ...PARAMETROS_INICIALES[s], grupos: n });
      expect(u.elementos).toHaveLength(9 + 4 * n);
      expect(new Set(u.elementos.map((e) => e.id)).size).toBe(u.elementos.length);
      for (const e of u.elementos) {
        for (const id of e.terminos) expect(termino(id), `${e.id} → ${id}`).toBeDefined();
        e.detalle.forEach(sinBasura); sinBasura(e.titulo); sinBasura(e.rotulo);
      }
      // Sin avisos de calibre; el de transformador sobrecargado depende de cuántos grupos haya.
      expect(u.avisos.filter((x) => !x.includes("transformador es de"))).toEqual([]);
      const sobra = n * u.kVAGrupo > PARAMETROS_INICIALES[s].kVATrafo;
      expect(u.avisos.some((x) => x.includes("transformador es de"))).toBe(sobra);
    }
  });

  it("nombra el controlador correcto en cada sistema", () => {
    const ds = armarUnifilar("deepsea", PARAMETROS_INICIALES.deepsea).elementos.find((e) => e.id === "ctrl-red")!;
    const dmc = armarUnifilar("dmc8000", PARAMETROS_INICIALES.dmc8000).elementos.find((e) => e.id === "ctrl-red")!;
    expect(ds.titulo).toBe("DSE8660 MKII");
    expect(dmc.titulo).toBe("DMC 8000");
    // 480 V no se redondea a 0,5 kV en el título del transformador
    expect(armarUnifilar("deepsea", PARAMETROS_INICIALES.deepsea).elementos.find((e) => e.id === "trafo")!.titulo).toBe("Transformador 22.9/0.48 kV");
  });

  it("rechaza datos imposibles y avisa si no hay calibre normalizado", () => {
    expect(() => armarUnifilar("deepsea", { ...PARAMETROS_INICIALES.deepsea, grupos: 5 })).toThrow(/Entre 1 y 4/);
    expect(() => armarUnifilar("deepsea", { ...PARAMETROS_INICIALES.deepsea, fpGrupo: 1.2 })).toThrow(/factor de potencia/);
    const u = armarUnifilar("deepsea", { ...PARAMETROS_INICIALES.deepsea, kWGrupo: 3000, tensionV: 208 });
    expect(u.avisos.length).toBeGreaterThan(0);
  });
});

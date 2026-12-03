import { describe, expect, it } from "vitest";
import { evaluarCierre, normalizarAngulo, ventanaIEEE1547, type MedidasSincronismo } from "../domain/sincronismo";

const base: MedidasSincronismo = {
  kVA: 2000, vGenV: 4170, vRedV: 4160, fGenHz: 60.05, fRedHz: 60, faseDeg: 3, rotacionCorrecta: true, tCierreMs: 80,
};

describe("ventanas IEEE 1547-2018", () => {
  it("cambia por tramo de potencia", () => {
    expect(ventanaIEEE1547(500)).toMatchObject({ dfHz: 0.3, dVPct: 10, dPhiDeg: 20 });
    expect(ventanaIEEE1547(1500)).toMatchObject({ dfHz: 0.2, dVPct: 5, dPhiDeg: 15 });
    expect(ventanaIEEE1547(1501)).toMatchObject({ dfHz: 0.1, dVPct: 3, dPhiDeg: 10 });
  });
  it("rechaza potencia no positiva", () => expect(() => ventanaIEEE1547(0)).toThrow());
});

describe("evaluarCierre", () => {
  it("permite un cierre dentro de ventana", () => {
    const r = evaluarCierre(base);
    expect(r.permiteCierre).toBe(true);
    expect(r.periodoSincronoscopioS).toBeCloseTo(20);
    expect(r.anguloAvanceDeg).toBeCloseTo(1.44); // 360 · 0,05 · 0,08
    expect(r.tiempoEnVentanaS).toBeCloseTo(20 / 18); // 2·10° / (360·0,05)
  });
  it("bloquea por rotación invertida aunque todo lo demás esté bien", () => {
    expect(evaluarCierre({ ...base, rotacionCorrecta: false }).permiteCierre).toBe(false);
  });
  it("bloquea Δf mayor que la ventana del tramo", () => {
    expect(evaluarCierre({ ...base, fGenHz: 60.15 }).permiteCierre).toBe(false);
    expect(evaluarCierre({ ...base, kVA: 400, fGenHz: 60.15 }).permiteCierre).toBe(true);
  });
  it("normaliza el ángulo: 355° equivale a −5°", () => {
    expect(normalizarAngulo(355)).toBeCloseTo(-5);
    expect(evaluarCierre({ ...base, faseDeg: 355 }).permiteCierre).toBe(true);
  });
  it("avisa sin bloquear si el grupo va más lento", () => {
    const r = evaluarCierre({ ...base, fGenHz: 59.97 });
    expect(r.permiteCierre).toBe(true);
    expect(r.comprobaciones.find((c) => c.id === "sentido")?.nivel).toBe("aviso");
  });
  it("bloquea si la fase cruza la ventana antes de que cierre el interruptor", () => {
    const r = evaluarCierre({ ...base, kVA: 400, fGenHz: 60.29, tCierreMs: 500 });
    expect(r.comprobaciones.find((c) => c.id === "permanencia")?.nivel).toBe("bloquea");
  });
  it("un valor justo en el límite está dentro (sin errores de coma flotante)", () => {
    const r = evaluarCierre({ ...base, kVA: 1000, fGenHz: 60.2, vGenV: 4160 * 1.05, faseDeg: 15, tCierreMs: 0 });
    expect(r.dfHz).not.toBe(0.2); // 60,2 − 60 no da 0,2 exacto en binario
    expect(r.permiteCierre).toBe(true);
    expect(evaluarCierre({ ...base, kVA: 1000, fGenHz: 60.21 }).permiteCierre).toBe(false);
  });
  it("rechaza medidas no válidas", () => {
    expect(() => evaluarCierre({ ...base, vRedV: 0 })).toThrow();
    expect(() => evaluarCierre({ ...base, faseDeg: Number.NaN })).toThrow();
  });
});

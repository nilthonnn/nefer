import { describe, expect, it } from "vitest";
import { ESCENARIO_EG088 as B, SALIDA_AVR_DSE_V, TSC1_RPM_POR_BIT, resistenciaBusOhm, simularSincronismo } from "../domain/simulacion";
import { ventanaIEEE1547 } from "../domain/sincronismo";

const V = ventanaIEEE1547(B.kVA);

describe("simulación del cierre por J1939", () => {
  it("con TSC1 el DSE lleva el grupo de 60.3 Hz a la ventana y cierra cerca de 0°", () => {
    const r = simularSincronismo(B);
    expect(r.cerro).toBe(true);
    expect(r.enOrden!.permiteCierre).toBe(true);
    expect(r.enOrden!.dfHz).toBeGreaterThan(0); // grupo algo más rápido: no entra en potencia inversa
    expect(Math.abs(r.enOrden!.dfHz)).toBeLessThanOrEqual(V.dfHz);
    expect(Math.abs(r.enOrden!.dVPct)).toBeLessThanOrEqual(V.dVPct);
    expect(Math.abs(r.anguloContactoDeg!)).toBeLessThan(5);
  });

  it("sin TSC1 (bus cortado o ECM que no acepta al DSE) no cierra: Δf queda fuera", () => {
    const r = simularSincronismo({ ...B, tsc1: false });
    expect(r.cerro).toBe(false);
    expect(r.motivo).toContain("Δf 0.300 Hz");
    expect(r.traza.at(-1)!.fHz).toBeCloseTo(60.3, 6);
  });

  it("un tiempo de cierre mal ajustado corre el ángulo de contacto 360·Δf·error", () => {
    const e = { ...B, tCierreRealMs: 150, slipObjetivoHz: 0.18 };
    const r = simularSincronismo(e);
    const bien = simularSincronismo({ ...e, tCierreRealMs: e.tCierreConfigMs });
    const error = 360 * r.enOrden!.dfHz * (0.15 - 0.06);
    expect(r.anguloContactoDeg! - bien.anguloContactoDeg!).toBeCloseTo(error, 6);
    expect(Math.abs(r.anguloContactoDeg!)).toBeLessThan(V.dPhiDeg);
  });

  it("la resolución del TSC1 es 0.0042 Hz: sobra frente a la ventana de 0.2 Hz", () => {
    expect((TSC1_RPM_POR_BIT * 4) / 120).toBeCloseTo(0.00417, 5);
    expect(SALIDA_AVR_DSE_V).toEqual({ min: -5, max: 10 });
  });

  it("resistencia del bus J1939 con el bus apagado", () => {
    expect(resistenciaBusOhm(2)).toBe(60);
    expect(resistenciaBusOhm(1)).toBe(120);
    expect(resistenciaBusOhm(3)).toBe(40);
    expect(resistenciaBusOhm(0)).toBeNull();
    expect(() => resistenciaBusOhm(-1)).toThrow();
  });
});

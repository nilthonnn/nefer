import { describe, expect, it } from "vitest";
import { FUNCIONES_DESACOPLE, REFERENCIA_IEEE1547, compararAjuste, evaluarCorte, evaluarRetorno } from "../domain/red";

const f = (id: string) => {
  const x = FUNCIONES_DESACOPLE.find((y) => y.id === id);
  if (!x) throw new Error(id);
  return x;
};

describe("retorno con transición cerrada", () => {
  const base = { kWGrupos: 1600, rampaDescargaKWporS: 100, umbralAperturaKW: 80, tAperturaMs: 60, tMaxParaleloS: 30, kWNominalGrupos: 2400 };
  it("calcula la descarga y el paralelo", () => {
    const r = evaluarRetorno(base);
    expect(r.tDescargaS).toBeCloseTo(15.2);
    expect(r.tParaleloS).toBeCloseTo(15.26);
    expect(r.comprobaciones.every((c) => c.nivel === "ok")).toBe(true);
  });
  it("propone la rampa mínima si se pasa del tiempo", () => {
    const r = evaluarRetorno({ ...base, rampaDescargaKWporS: 20 });
    expect(r.comprobaciones[0]?.nivel).toBe("bloquea");
    expect(r.rampaMinimaKWporS).toBeCloseTo(1520 / 29.94, 1);
  });
  it("bloquea abrir en 0 kW", () => {
    expect(evaluarRetorno({ ...base, umbralAperturaKW: 0 }).comprobaciones.find((c) => c.id === "umbral")?.nivel).toBe("bloquea");
  });
});

describe("ajustes de desacople", () => {
  it("igual a la referencia es ok", () => {
    expect(compararAjuste(f("of2"), { valor: 62, tS: 0.16 }, REFERENCIA_IEEE1547.of2).nivel).toBe("ok");
  });
  it("sobrefrecuencia más alta o más lenta es permisiva", () => {
    expect(compararAjuste(f("of2"), { valor: 62.5, tS: 0.16 }, REFERENCIA_IEEE1547.of2).nivel).toBe("bloquea");
    expect(compararAjuste(f("of2"), { valor: 62, tS: 0.5 }, REFERENCIA_IEEE1547.of2).nivel).toBe("bloquea");
  });
  it("subtensión más baja es permisiva; más alta es sensible", () => {
    expect(compararAjuste(f("uv1"), { valor: 0.6, tS: 10 }, REFERENCIA_IEEE1547.uv1).nivel).toBe("bloquea");
    expect(compararAjuste(f("uv1"), { valor: 0.8, tS: 10 }, REFERENCIA_IEEE1547.uv1).nivel).toBe("aviso");
  });
  it("ROCOF sin referencia avisa", () => {
    expect(compararAjuste(f("rocof"), { valor: 1, tS: 0.5 }, REFERENCIA_IEEE1547.rocof).nivel).toBe("aviso");
  });
});

describe("corte de red en paralelo", () => {
  const base = { tDeteccionS: 0.5, tAperturaRedMs: 60, tRecierreS: 1, cargaSitioKW: 2000, capacidadGruposEnMarchaKW: 2400 };
  it("abre antes del recierre y toma la carga", () => {
    const r = evaluarCorte(base);
    expect(r.tDespejeS).toBeCloseTo(0.56);
    expect(r.comprobaciones.every((c) => c.nivel === "ok")).toBe(true);
  });
  it("bloquea si el recierre llega antes", () => {
    expect(evaluarCorte({ ...base, tRecierreS: 0.4 }).comprobaciones.find((c) => c.id === "recierre")?.nivel).toBe("bloquea");
  });
  it("calcula el deslastre necesario", () => {
    expect(evaluarCorte({ ...base, capacidadGruposEnMarchaKW: 1600 }).deslastreKW).toBe(400);
  });
  it("bloquea más de 2 s para separarse", () => {
    expect(evaluarCorte({ ...base, tDeteccionS: 2.5, tRecierreS: 5 }).comprobaciones.find((c) => c.id === "isla")?.nivel).toBe("bloquea");
  });
});

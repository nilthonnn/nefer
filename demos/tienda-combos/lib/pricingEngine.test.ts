import { describe, expect, it } from "vitest";
import { CONFIG_DEFAULT } from "@/data/config";
import { productoPorId } from "@/data/products";
import {
  calcularPack,
  costoPuesto,
  packDeProducto,
  precioPsicologico,
  precioVentaPack,
  sugerirComplemento,
} from "@/lib/pricingEngine";

const lima = { zona: "lima" as const, metodoPago: "yape" as const };

describe("precioPsicologico", () => {
  it("termina en ,90 sin pasarse", () => {
    expect(precioPsicologico(71.82)).toBe(70.9);
    expect(precioPsicologico(71.95)).toBe(71.9);
    expect(precioPsicologico(3)).toBe(9.9);
  });
});

describe("calcularPack", () => {
  it("1 unidad del organizador en Lima con Yape (cálculo a mano)", () => {
    const p = productoPorId("p01");
    const r = calcularPack(packDeProducto(p, { id: "unidad", nombre: "1", cantidad: 1, descuentoPct: 0 }), lima);
    // costo puesto 13.50 × 1.15 = 15.53 ; merma 0.78 ; envío cobra 12 paga 10 ; CPA 8
    expect(costoPuesto(p)).toBe(15.53);
    expect(r.precioVenta).toBe(39.9);
    expect(r.gananciaNeta).toBe(17.59);
    expect(r.bajoMargen).toBe(false);
  });

  it("el Pack Dúo aplica 10 % y redondea a ,90", () => {
    const pack = packDeProducto(productoPorId("p01"), { id: "duo", nombre: "Dúo", cantidad: 2, descuentoPct: 0.1 });
    expect(precioVentaPack(pack)).toBe(70.9);
  });

  it("envío gratis desde el umbral: el cliente no paga y el negocio asume el courier", () => {
    const pack = packDeProducto(productoPorId("p09"), { id: "duo", nombre: "Dúo", cantidad: 2, descuentoPct: 0.1 });
    const r = calcularPack(pack, lima);
    expect(r.precioVenta).toBeGreaterThanOrEqual(CONFIG_DEFAULT.envioGratisDesde!);
    expect(r.envioGratis).toBe(true);
    expect(r.envioCobrado).toBe(0);
  });

  it("contraentrega suma comisión y costo esperado de rechazos", () => {
    const pack = packDeProducto(productoPorId("p01"), { id: "unidad", nombre: "1", cantidad: 1, descuentoPct: 0 });
    const yape = calcularPack(pack, lima);
    const ce = calcularPack(pack, { zona: "lima", metodoPago: "contraentrega" });
    expect(ce.costoRechazo).toBe(2);
    expect(ce.gananciaNeta).toBeLessThan(yape.gananciaNeta);
  });
});

describe("sugerirComplemento", () => {
  it("rescata un pack familiar de aspiradoras con margen bajo", () => {
    const pack = packDeProducto(productoPorId("p09"), { id: "familiar", nombre: "Familiar", cantidad: 3, descuentoPct: 0.18 });
    const s = sugerirComplemento(pack, lima);
    expect(s).not.toBeNull();
    expect(s!.antes.bajoMargen).toBe(true);
    expect(s!.despues.margenNetoPct).toBeGreaterThan(s!.antes.margenNetoPct);
    expect(s!.producto.etiqueta).toBe("Complemento");
  });

  it("no sugiere nada si el margen ya es sano", () => {
    const pack = packDeProducto(productoPorId("p07"), { id: "unidad", nombre: "1", cantidad: 1, descuentoPct: 0 });
    expect(sugerirComplemento(pack, lima)).toBeNull();
  });
});

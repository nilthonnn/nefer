import { describe, expect, it } from "vitest";
import { CONFIG_DEFAULT } from "@/data/config";
import { PRODUCTOS, SOLUCIONES, productoPorId, solucionPorId } from "@/data/solutions";
import { CSV_EJEMPLO, importarCatalogo, leerFilas, parseCSV } from "./catalogImporter";
import { calcularEnvio, costoPuestoPEN, evaluarOferta, precio90, precio90Arriba, verificarLote } from "./valueProfitEngine";

const aqp = { zona: "aqp-delivery" as const, pago: "yape" as const };

describe("redondeos", () => {
  it("precio90 baja y precio90Arriba sube", () => {
    expect(precio90(49.0)).toBe(48.9);
    expect(precio90Arriba(48.95)).toBe(49.9);
    expect(precio90Arriba(48.9)).toBe(48.9);
  });
});

describe("valueProfitEngine", () => {
  it("costo puesto del arrancador: 28 × 3.47 × 1.20", () => {
    expect(costoPuestoPEN(productoPorId("arrancador"))).toBe(116.59);
  });

  it("caso de control: Arranque seguro, delivery Arequipa, Yape", () => {
    const r = evaluarOferta(solucionPorId("arranque-seguro")!, aqp);
    // precio = 189 + 49 + 0.40 × 80 = 270 → 269.90
    expect(r.precioVentaPEN).toBe(269.9);
    // productos 116.59 + 18.74 = 135.33 ; merma 6.77 ; guía 1.50 + 20 min × 30/h = 11.50 ; courier 8 (gratis desde 199) ; CPA 12
    expect(r.costoProductosPEN).toBe(135.33);
    expect(r.envio.gratis).toBe(true);
    expect(r.gananciaNetaPEN).toBe(96.3);
    expect(r.valorPercibidoPEN).toBe(318);
    expect(r.ahorroClientePEN).toBe(48.1);
    expect(r.alertas.find((a) => a.codigo === "MARGEN_BAJO")).toBeUndefined();
  });

  it("alerta de margen bajo con precio mínimo que sí cumple", () => {
    const s = solucionPorId("auto-fresco")!;
    const r = evaluarOferta(s, aqp);
    expect(r.alertas.some((a) => a.codigo === "MARGEN_BAJO")).toBe(true);
    const corregido = evaluarOferta({ ...s, precioVentaPEN: r.precioMinimoSaludablePEN }, aqp);
    expect(corregido.margenNetoPct).toBeGreaterThanOrEqual(CONFIG_DEFAULT.margenMinimoPct);
  });

  it("envío nacional por peso: 14 + 3 por kg adicional o fracción, + 2 de recargo", () => {
    const e = calcularEnvio("nacional", 2.2, 100);
    expect(e.costoPEN).toBe(14 + 2 * 3);
    expect(e.cobroPEN).toBe(22);
  });

  it("todas las soluciones tienen productos válidos y precio", () => {
    for (const s of SOLUCIONES) expect(evaluarOferta(s, aqp).precioVentaPEN).toBeGreaterThan(0);
  });
});

describe("verificarLote", () => {
  it("alerta al pasar US$ 200 (mercadería + flete)", () => {
    const ok = verificarLote([{ productoId: "arrancador", cantidad: 5 }], 20);
    expect(ok.totalUSD).toBe(160);
    expect(ok.supera).toBe(false);
    const mal = verificarLote([{ productoId: "arrancador", cantidad: 6 }], 40);
    expect(mal.supera).toBe(true);
    expect(mal.alerta?.codigo).toBe("LOTE_SUPERA_LIMITE");
  });
});

describe("catalogImporter", () => {
  it("lee CSV con comillas y punto y coma", () => {
    expect(parseCSV('a;b\n"x; y";2')).toEqual([["a", "b"], ["x; y", "2"]]);
  });

  it("reporta filas inválidas sin romper el resto", () => {
    const { filas, errores } = leerFilas("nombre,costo_usd,peso_kg,nicho\nBueno,3,0.2,auto\nMalo,0,0.2,marte");
    expect(filas).toHaveLength(1);
    expect(errores[0]).toContain("Fila 2");
  });

  it("importa el ejemplo: precios con margen saludable y packs generados", () => {
    const r = importarCatalogo(CSV_EJEMPLO);
    expect(r.errores).toEqual([]);
    expect(r.productos).toHaveLength(5);
    for (const p of r.productos) expect(p.margenNetoPct).toBeGreaterThanOrEqual(CONFIG_DEFAULT.margenMinimoPct - 1e-9);
    for (const k of r.packs) expect(k.margenNetoPct).toBeGreaterThanOrEqual(CONFIG_DEFAULT.margenMinimoPct - 1e-9);
    expect(r.packs.some((k) => k.tipo === "solucion")).toBe(true);
  });

  it("acepta JSON", () => {
    const r = importarCatalogo(JSON.stringify([{ nombre: "Linterna", costoUSD: 3, pesoKg: 0.2, nicho: "auto" }]));
    expect(r.productos[0].producto.nicho).toBe("movilidad");
  });
});

it("catálogo base: 12 productos curados", () => {
  expect(PRODUCTOS).toHaveLength(12);
  expect(PRODUCTOS.every((p) => p.curaduria.nivelUtilidad > 0)).toBe(true);
});

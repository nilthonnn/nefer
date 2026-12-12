/**
 * Importador rápido de catálogo (CSV o JSON) en USD → productos en S/ con precio sugerido
 * y packs generados que cumplen el margen mínimo.
 *
 * Columnas aceptadas (sin importar mayúsculas ni tildes):
 *   nombre · costo_usd · peso_kg · nicho · precio_referencia (opcional, en S/)
 */
import { CONFIG_DEFAULT } from "@/data/config";
import type { ConfigNegocio, FilaImportada, NichoId, OfertaBase, PackGenerado, Producto, ProductoImportado, ResultadoImportacion } from "@/types";
import { evaluarOferta, precio90, precio90Arriba } from "./valueProfitEngine";

const ESCENARIO = { zona: "nacional", pago: "yape" } as const; // el más exigente: cobra envío, no hay envío gratis

const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const ALIAS: Record<keyof FilaImportada, string[]> = {
  nombre: ["nombre", "producto", "name", "titulo"],
  costoUSD: ["costousd", "costo", "preciousd", "cost", "usd"],
  pesoKg: ["pesokg", "peso", "weight", "kg"],
  nicho: ["nicho", "categoria", "category"],
  precioReferenciaPEN: ["precioreferencia", "precioreferenciapen", "precioref", "preciomercado", "referencia"],
};

export function nichoDesdeTexto(t: string): NichoId | null {
  const n = normalizar(t);
  if (!n) return null;
  if (["confortsolarhogar", "confort", "solar", "hogar", "casa", "cocina", "sol"].some((k) => n.includes(k))) return "confort-solar-hogar";
  if (["movilidad", "auto", "moto", "vehiculo", "carro", "ruta"].some((k) => n.includes(k))) return "movilidad";
  if (["productividad", "oficina", "estudio", "trabajo", "escritorio", "cuidado", "personal"].some((k) => n.includes(k))) return "productividad";
  return null;
}

/** CSV simple con comillas dobles. Detecta «,» o «;» como separador. */
export function parseCSV(texto: string): string[][] {
  const lineas = texto.replace(/\r/g, "").split("\n").filter((l) => l.trim() !== "");
  if (!lineas.length) return [];
  const sep = (lineas[0].match(/;/g)?.length ?? 0) > (lineas[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  return lineas.map((linea) => {
    const celdas: string[] = [];
    let actual = "";
    let comillas = false;
    for (let i = 0; i < linea.length; i++) {
      const c = linea[i];
      if (c === '"') {
        if (comillas && linea[i + 1] === '"') {
          actual += '"';
          i++;
        } else comillas = !comillas;
      } else if (c === sep && !comillas) {
        celdas.push(actual.trim());
        actual = "";
      } else actual += c;
    }
    celdas.push(actual.trim());
    return celdas;
  });
}

const numero = (v: unknown): number => {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return Number.NaN;
  const limpio = v.replace(/[^\d.,-]/g, "");
  // "1.234,56" → 1234.56 ; "12,5" → 12.5
  const decimalComa = /,\d{1,2}$/.test(limpio);
  return Number(decimalComa ? limpio.replace(/\./g, "").replace(",", ".") : limpio.replace(/,/g, ""));
};

function registrosDesdeTexto(texto: string): Record<string, unknown>[] {
  const t = texto.trim();
  if (t.startsWith("[") || t.startsWith("{")) {
    const data: unknown = JSON.parse(t);
    const arr = Array.isArray(data) ? data : [data];
    return arr.filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null);
  }
  const filas = parseCSV(t);
  if (filas.length < 2) return [];
  const cab = filas[0];
  return filas.slice(1).map((f) => Object.fromEntries(cab.map((h, i) => [h, f[i] ?? ""])));
}

function campo(reg: Record<string, unknown>, clave: keyof FilaImportada): unknown {
  for (const [k, v] of Object.entries(reg)) if (ALIAS[clave].includes(normalizar(k))) return v;
  return undefined;
}

export function leerFilas(texto: string): { filas: FilaImportada[]; errores: string[] } {
  const errores: string[] = [];
  let registros: Record<string, unknown>[];
  try {
    registros = registrosDesdeTexto(texto);
  } catch (e) {
    return { filas: [], errores: [`No se pudo leer el JSON: ${(e as Error).message}`] };
  }
  if (!registros.length) return { filas: [], errores: ["No hay filas. Revisa que el CSV tenga cabecera y al menos un producto."] };

  const filas: FilaImportada[] = [];
  registros.forEach((r, i) => {
    const n = i + 1;
    const nombre = String(campo(r, "nombre") ?? "").trim();
    const costoUSD = numero(campo(r, "costoUSD"));
    const pesoKg = numero(campo(r, "pesoKg"));
    const nicho = nichoDesdeTexto(String(campo(r, "nicho") ?? ""));
    const refBruto = campo(r, "precioReferenciaPEN");
    const ref = refBruto === undefined || refBruto === "" ? undefined : numero(refBruto);
    const problemas = [
      !nombre && "falta el nombre",
      !(costoUSD > 0) && "costo_usd debe ser mayor a 0",
      !(pesoKg > 0) && "peso_kg debe ser mayor a 0",
      !nicho && "nicho no reconocido (usa hogar, auto o productividad)",
      ref !== undefined && !(ref > 0) && "precio_referencia inválido",
    ].filter(Boolean);
    if (problemas.length) errores.push(`Fila ${n}${nombre ? ` (${nombre})` : ""}: ${problemas.join(", ")}.`);
    else filas.push({ nombre, costoUSD, pesoKg, nicho: nicho as NichoId, precioReferenciaPEN: ref });
  });
  return { filas, errores };
}

const slug = (s: string) => normalizar(s).slice(0, 24) || "item";

const ofertaSimple = (id: string, nombre: string, items: OfertaBase["items"], precio?: number): OfertaBase => ({
  id,
  nombre,
  items,
  valorServicioPEN: 0,
  minutosSoporte: 0,
  costoMaterialGuiaPEN: 0,
  precioVentaPEN: precio,
});

export function importarCatalogo(texto: string, cfg: ConfigNegocio = CONFIG_DEFAULT): ResultadoImportacion {
  const { filas, errores } = leerFilas(texto);

  const productos: Producto[] = filas.map((f, i) => ({
    id: `imp-${i + 1}-${slug(f.nombre)}`,
    nombre: f.nombre,
    nicho: f.nicho,
    costoUSD: f.costoUSD,
    pesoKg: f.pesoKg,
    // Sin referencia de mercado se toma provisionalmente el mínimo saludable (se recalcula abajo).
    precioReferenciaPEN: f.precioReferenciaPEN ?? 0,
    curaduria: { nivelUtilidad: 0, porQueSiSirve: "Pendiente de revisión", descartamos: "Pendiente de revisión", pruebaDeLote: "Pendiente" },
  }));

  const importados: ProductoImportado[] = productos.map((p) => {
    const base = evaluarOferta(ofertaSimple(p.id, p.nombre, [{ productoId: p.id, cantidad: 1 }], 9.9), ESCENARIO, cfg, productos);
    const minimo = base.precioMinimoSaludablePEN;
    const usaMercado = p.precioReferenciaPEN > 0 && p.precioReferenciaPEN >= minimo;
    const precio = usaMercado ? p.precioReferenciaPEN : minimo;
    if (p.precioReferenciaPEN <= 0) p.precioReferenciaPEN = precio;
    const r = evaluarOferta(ofertaSimple(p.id, p.nombre, [{ productoId: p.id, cantidad: 1 }], precio), ESCENARIO, cfg, productos);
    return {
      producto: p,
      costoPuestoPEN: r.costoProductosPEN,
      precioSugeridoPEN: precio,
      origenPrecio: usaMercado ? "mercado" : "minimo-saludable",
      margenNetoPct: r.margenNetoPct,
    };
  });

  const precioDe = new Map(importados.map((x) => [x.producto.id, x.precioSugeridoPEN]));
  const packs: PackGenerado[] = [];

  const crearPack = (tipo: PackGenerado["tipo"], id: string, nombre: string, items: OfertaBase["items"], descuento: number) => {
    const lista = items.reduce((s, it) => s + (precioDe.get(it.productoId) ?? 0) * it.cantidad, 0);
    const minimo = evaluarOferta(ofertaSimple(id, nombre, items, 9.9), ESCENARIO, cfg, productos).precioMinimoSaludablePEN;
    const precio = Math.max(minimo, precio90(lista * (1 - descuento)));
    const oferta = ofertaSimple(id, nombre, items, precio90Arriba(precio));
    const r = evaluarOferta(oferta, ESCENARIO, cfg, productos);
    packs.push({ oferta, tipo, precioVentaPEN: r.precioVentaPEN, ahorroClientePEN: Math.max(0, Math.round((lista - r.precioVentaPEN) * 100) / 100), margenNetoPct: r.margenNetoPct });
  };

  for (const x of importados) crearPack("duo", `${x.producto.id}-duo`, `Pack Dúo · ${x.producto.nombre}`, [{ productoId: x.producto.id, cantidad: 2 }], 0.1);

  const porNicho = new Map<NichoId, ProductoImportado[]>();
  for (const x of importados) porNicho.set(x.producto.nicho, [...(porNicho.get(x.producto.nicho) ?? []), x]);
  for (const [nicho, lista] of porNicho) {
    if (lista.length < 2) continue;
    const ancla = [...lista].sort((a, b) => b.margenNetoPct - a.margenNetoPct)[0];
    const complemento = [...lista].filter((x) => x !== ancla).sort((a, b) => a.costoPuestoPEN - b.costoPuestoPEN)[0];
    crearPack(
      "solucion",
      `pack-${nicho}`,
      `Solución ${ancla.producto.nombre} + ${complemento.producto.nombre}`,
      [
        { productoId: ancla.producto.id, cantidad: 1 },
        { productoId: complemento.producto.id, cantidad: 1 },
      ],
      0.08,
    );
  }

  return { productos: importados, packs, errores };
}

export const CSV_EJEMPLO = `nombre,costo_usd,peso_kg,nicho,precio_referencia
Termo de acero 1 L,6.9,0.5,hogar,49
Cargador de auto USB-C doble,3.2,0.08,auto,29
Gorro tipo legionario para trabajo de campo,4.5,0.15,hogar,
Soporte de celular para escritorio,2.8,0.2,productividad,25
Organizador de cables (set),2.1,0.1,productividad,`;

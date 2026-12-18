"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CONFIG_DEFAULT, TIPOS_PACK } from "@/data/config";
import { COMBOS } from "@/data/combos";
import { PRODUCTOS, productoPorId } from "@/data/products";
import { porcentaje, soles } from "@/lib/format";
import { calcularPack, costoPuesto, normalizarItems, packDeProducto, pagoDisponible, sugerirComplemento, todosLosPacks } from "@/lib/pricingEngine";
import type { ConfigNegocio, ItemPack, MetodoPago, Pack, TipoPack, Zona } from "@/lib/types";
import { NOMBRE_PAGO } from "@/data/config";
import ProfitBreakdown from "./ProfitBreakdown";
import Slider from "./Slider";

type Modo = "producto" | "combo" | "libre";

export default function Simulator() {
  const [cfg, setCfg] = useState<ConfigNegocio>(CONFIG_DEFAULT);
  const [zona, setZona] = useState<Zona>("lima");
  const [metodo, setMetodo] = useState<MetodoPago>("yape");
  const [modo, setModo] = useState<Modo>("producto");
  const [productoId, setProductoId] = useState("p09");
  const [tipoId, setTipoId] = useState<TipoPack["id"]>("familiar");
  const [comboId, setComboId] = useState(COMBOS[0].id);
  const [libre, setLibre] = useState<ItemPack[]>([{ productoId: "p01", cantidad: 1 }]);
  const [descuento, setDescuento] = useState(0.18);

  const set = <K extends keyof ConfigNegocio>(k: K, v: ConfigNegocio[K]) => setCfg((c) => ({ ...c, [k]: v }));
  const setEnvio = (v: number) => setCfg((c) => ({ ...c, envio: { ...c.envio, [zona]: { ...c.envio[zona], costo: v } } }));

  const metodoValido: MetodoPago = pagoDisponible(metodo, zona, cfg) ? metodo : "yape";
  const opts = { zona, metodoPago: metodoValido };

  const elegirModo = (m: Modo) => {
    setModo(m);
    if (m === "producto") setDescuento(TIPOS_PACK.find((t) => t.id === tipoId)?.descuentoPct ?? 0);
    if (m === "combo") setDescuento(COMBOS.find((c) => c.id === comboId)?.descuentoPct ?? 0);
  };

  const pack: Pack = useMemo(() => {
    if (modo === "producto") {
      const tipo = TIPOS_PACK.find((t) => t.id === tipoId) ?? TIPOS_PACK[0];
      return { ...packDeProducto(productoPorId(productoId), tipo), descuentoPct: descuento };
    }
    if (modo === "combo") {
      const c = COMBOS.find((x) => x.id === comboId) ?? COMBOS[0];
      return { ...c, descuentoPct: descuento };
    }
    return { id: "libre", nombre: "Pack a medida", items: normalizarItems(libre), descuentoPct: descuento };
  }, [modo, productoId, tipoId, comboId, libre, descuento]);

  const vacio = pack.items.length === 0;
  const r = vacio ? null : calcularPack(pack, opts, cfg);
  const sug = vacio ? null : sugerirComplemento(pack, opts, cfg);

  const ranking = useMemo(
    () =>
      [...todosLosPacks(), ...COMBOS]
        .map((p) => ({ p, r: calcularPack(p, opts, cfg) }))
        .sort((a, b) => b.r.gananciaNeta - a.r.gananciaNeta),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cfg, zona, metodoValido],
  );

  const aplicarSugerencia = () => {
    if (!sug) return;
    setLibre(normalizarItems([...pack.items, { productoId: sug.producto.id, cantidad: 1 }]));
    setModo("libre");
  };

  const cambiarLibre = (id: string, delta: number) =>
    setLibre((ls) => {
      const existe = ls.some((l) => l.productoId === id);
      const sig = existe
        ? ls.map((l) => (l.productoId === id ? { ...l, cantidad: l.cantidad + delta } : l))
        : delta > 0
          ? [...ls, { productoId: id, cantidad: delta }]
          : ls;
      return sig.filter((l) => l.cantidad > 0);
    });

  const cantLibre = (id: string) => libre.find((l) => l.productoId === id)?.cantidad ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Simulador de rentabilidad</h1>
          <p className="text-neutral-600">Mueve los supuestos y mira cuánto dinero limpio deja cada venta.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setCfg(CONFIG_DEFAULT)} className="min-h-10 rounded-lg border border-neutral-300 bg-white px-3 text-sm font-semibold">Restablecer supuestos</button>
          <Link href="/" className="flex min-h-10 items-center rounded-lg bg-neutral-900 px-3 text-sm font-semibold text-white">Ver tienda</Link>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <section className="min-w-0 space-y-5 rounded-2xl border border-neutral-200 bg-white p-4">
          <div>
            <h2 className="mb-2 font-bold">1. Elige el pack</h2>
            <div className="grid grid-cols-3 gap-1">
              {(["producto", "combo", "libre"] as Modo[]).map((m) => (
                <button key={m} type="button" aria-pressed={modo === m} onClick={() => elegirModo(m)} className={`min-h-10 rounded-lg border text-sm font-semibold ${modo === m ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"}`}>
                  {m === "producto" ? "Producto" : m === "combo" ? "Combo" : "A medida"}
                </button>
              ))}
            </div>
          </div>

          {modo === "producto" && (
            <div className="grid min-w-0 gap-2">
              <select aria-label="Producto" value={productoId} onChange={(e) => setProductoId(e.target.value)} className="min-h-11 rounded-lg border border-neutral-300 bg-white px-2 text-base">
                {PRODUCTOS.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
              <div className="grid grid-cols-3 gap-1">
                {TIPOS_PACK.map((t) => (
                  <button key={t.id} type="button" aria-pressed={tipoId === t.id} onClick={() => { setTipoId(t.id); setDescuento(t.descuentoPct); }} className={`min-h-10 rounded-lg border text-xs font-semibold ${tipoId === t.id ? "border-marca bg-marca-claro" : "border-neutral-300"}`}>
                    {t.nombre.replace(" Ahorro", "")}
                  </button>
                ))}
              </div>
            </div>
          )}

          {modo === "combo" && (
            <select aria-label="Combo" value={comboId} onChange={(e) => { setComboId(e.target.value); setDescuento(COMBOS.find((c) => c.id === e.target.value)?.descuentoPct ?? 0); }} className="min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-2 text-base">
              {COMBOS.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          )}

          {modo === "libre" && (
            <ul className="max-h-72 space-y-1 overflow-y-auto pr-1">
              {PRODUCTOS.map((p) => (
                <li key={p.id} className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate" title={p.nombre}>{p.nombre}</span>
                  <span className="num text-xs text-neutral-500">{soles(costoPuesto(p, cfg))}</span>
                  <button type="button" aria-label={`Quitar ${p.nombre}`} disabled={cantLibre(p.id) === 0} onClick={() => cambiarLibre(p.id, -1)} className="h-8 w-8 rounded border border-neutral-300 disabled:opacity-30">−</button>
                  <span className="num w-4 text-center">{cantLibre(p.id)}</span>
                  <button type="button" aria-label={`Agregar ${p.nombre}`} onClick={() => cambiarLibre(p.id, 1)} className="h-8 w-8 rounded border border-neutral-300">+</button>
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-3">
            <h2 className="font-bold">2. Ajusta los supuestos</h2>
            <Slider id="desc" etiqueta="Descuento del pack" valor={descuento} min={0} max={0.4} paso={0.01} mostrar={(v) => porcentaje(v, 0)} onChange={setDescuento} />
            <Slider id="cpa" etiqueta="Publicidad por venta (CPA)" valor={cfg.cpa} min={0} max={40} paso={0.5} mostrar={soles} onChange={(v) => set("cpa", v)} />
            <Slider id="env" etiqueta={`Courier ${zona === "lima" ? "Lima" : "provincia"} (lo que pagas)`} valor={cfg.envio[zona].costo} min={5} max={30} paso={0.5} mostrar={soles} onChange={setEnvio} />
            <Slider id="imp" etiqueta="Prorrateo de importación" valor={cfg.prorrateoImportacionPct} min={0} max={0.5} paso={0.01} mostrar={(v) => porcentaje(v, 0)} onChange={(v) => set("prorrateoImportacionPct", v)} />
            <Slider id="mer" etiqueta="Merma" valor={cfg.mermaPct} min={0} max={0.15} paso={0.01} mostrar={(v) => porcentaje(v, 0)} onChange={(v) => set("mermaPct", v)} />
            <Slider id="gratis" etiqueta="Envío gratis desde" valor={cfg.envioGratisDesde ?? 400} min={50} max={400} paso={10} mostrar={(v) => (v >= 400 ? "Nunca" : soles(v))} onChange={(v) => set("envioGratisDesde", v >= 400 ? null : v)} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm font-semibold">Zona
              <select value={zona} onChange={(e) => setZona(e.target.value as Zona)} className="mt-1 min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-2 text-base font-normal">
                <option value="lima">Lima</option>
                <option value="provincia">Provincia</option>
              </select>
            </label>
            <label className="text-sm font-semibold">Pago
              <select value={metodoValido} onChange={(e) => setMetodo(e.target.value as MetodoPago)} className="mt-1 min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-2 text-base font-normal">
                {(Object.keys(NOMBRE_PAGO) as MetodoPago[]).map((m) => (
                  <option key={m} value={m} disabled={!pagoDisponible(m, zona, cfg)}>{NOMBRE_PAGO[m]}</option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section className="min-w-0 space-y-4">
          <div className="rounded-2xl border border-neutral-200 bg-white p-4">
            <h2 className="mb-1 text-lg font-bold">{pack.nombre}</h2>
            <p className="mb-4 text-sm text-neutral-600">
              {pack.items.map((it) => `${it.cantidad}× ${productoPorId(it.productoId).nombre}`).join(" · ") || "Agrega productos al pack"}
            </p>
            {r ? <ProfitBreakdown r={r} margenMin={cfg.margenMinimoPct} /> : <p className="text-sm text-neutral-500">El pack está vacío.</p>}
          </div>

          {r?.bajoMargen && (
            <div role="alert" className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4">
              <h3 className="font-extrabold text-amber-900">
                Margen bajo: {porcentaje(r.margenNetoPct)} (mínimo {porcentaje(cfg.margenMinimoPct, 0)})
              </h3>
              {sug ? (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <p>
                    Agrega <b>{sug.producto.nombre}</b> (cuesta {soles(costoPuesto(sug.producto, cfg))}). La ganancia pasa de{" "}
                    <b className="num">{soles(sug.antes.gananciaNeta)}</b> a <b className="num">{soles(sug.despues.gananciaNeta)}</b> y el margen a{" "}
                    <b className="num">{porcentaje(sug.despues.margenNetoPct)}</b>.
                    {sug.despues.bajoMargen && " Todavía no llega al mínimo: baja el descuento o el CPA."}
                  </p>
                  <button type="button" onClick={aplicarSugerencia} className="min-h-10 rounded-lg bg-amber-500 px-3 font-bold text-white">Agregar al pack</button>
                </div>
              ) : (
                <p className="mt-2 text-sm">Ningún complemento lo mejora. Baja el descuento, el CPA o sube el umbral de envío gratis.</p>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-neutral-200 bg-white p-4">
            <h2 className="mb-1 text-lg font-bold">Ranking: qué conviene anunciar</h2>
            <p className="mb-3 text-sm text-neutral-600">Todos los packs y combos con los supuestos actuales ({zona === "lima" ? "Lima" : "provincia"}, {NOMBRE_PAGO[metodoValido]}).</p>
            <div className="max-h-96 overflow-auto">
              <table className="num w-full text-sm">
                <thead className="sticky top-0 bg-white text-left">
                  <tr className="border-b border-neutral-200">
                    <th className="py-2 pr-2">Pack</th>
                    <th className="py-2 pr-2 text-right">Precio</th>
                    <th className="py-2 pr-2 text-right">Ganancia</th>
                    <th className="py-2 text-right">Margen</th>
                  </tr>
                </thead>
                <tbody>
                  {ranking.map(({ p, r: x }) => (
                    <tr key={p.id} className="border-b border-neutral-100">
                      <td className="max-w-[16rem] truncate py-1.5 pr-2" title={p.nombre}>{p.nombre}</td>
                      <td className="whitespace-nowrap py-1.5 pr-2 text-right">{soles(x.precioVenta)}</td>
                      <td className="whitespace-nowrap py-1.5 pr-2 text-right font-semibold">{soles(x.gananciaNeta)}</td>
                      <td className={`whitespace-nowrap py-1.5 text-right font-bold ${x.gananciaNeta < 0 ? "text-red-700" : x.bajoMargen ? "text-amber-700" : "text-green-700"}`}>
                        {porcentaje(x.margenNetoPct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

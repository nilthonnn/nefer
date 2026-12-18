"use client";

import { useMemo, useState } from "react";
import { NOMBRE_PAGO } from "@/data/config";
import { SOLUCIONES } from "@/data/solutions";
import { evaluarOferta, pagoDisponible } from "@/lib/engines/valueProfitEngine";
import { porcentaje, soles } from "@/lib/format";
import type { ConfigNegocio, MetodoPago, ZonaId } from "@/types";
import AlertList from "./AlertList";
import Slider from "./Slider";

interface Props {
  cfg: ConfigNegocio;
  setCfg: (f: (c: ConfigNegocio) => ConfigNegocio) => void;
}

export default function ProfitPanel({ cfg, setCfg }: Props) {
  const [zona, setZona] = useState<ZonaId>("aqp-delivery");
  const [pago, setPago] = useState<MetodoPago>("yape");
  const [sel, setSel] = useState(SOLUCIONES[0].id);
  const pagoValido: MetodoPago = pagoDisponible(pago, zona, cfg) ? pago : "yape";

  const set = <K extends keyof ConfigNegocio>(k: K, v: ConfigNegocio[K]) => setCfg((c) => ({ ...c, [k]: v }));
  const setZonaCosto = (id: ZonaId, v: number) => setCfg((c) => ({ ...c, zonas: { ...c.zonas, [id]: { ...c.zonas[id], costoBasePEN: v } } }));

  const filas = useMemo(() => SOLUCIONES.map((s) => ({ s, r: evaluarOferta(s, { zona, pago: pagoValido }, cfg) })), [cfg, zona, pagoValido]);
  const actual = filas.find((f) => f.s.id === sel) ?? filas[0];
  const r = actual.r;
  const colorMargen = (x: typeof r) => (x.gananciaNetaPEN < 0 ? "text-red-700" : x.margenNetoPct < cfg.margenMinimoPct ? "text-amber-700" : "text-emerald-700");

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <section className="min-w-0 space-y-4 rounded-2xl bg-white p-4 ring-1 ring-sillar-borde">
        <h2 className="font-bold">Supuestos</h2>
        <Slider id="tc" etiqueta="Tipo de cambio (S/ por US$)" valor={cfg.tipoCambio} min={3.2} max={4.0} paso={0.01} mostrar={(v) => v.toFixed(2)} onChange={(v) => set("tipoCambio", v)} />
        <Slider id="cpa" etiqueta="Publicidad por pedido (CPA)" valor={cfg.cpaPEN} min={0} max={40} paso={0.5} mostrar={soles} onChange={(v) => set("cpaPEN", v)} />
        <Slider id="aqp" etiqueta="Delivery Arequipa (costo)" valor={cfg.zonas["aqp-delivery"].costoBasePEN} min={0} max={20} paso={0.5} mostrar={soles} onChange={(v) => setZonaCosto("aqp-delivery", v)} />
        <Slider id="nac" etiqueta="Envío nacional base (costo)" valor={cfg.zonas.nacional.costoBasePEN} min={8} max={30} paso={0.5} mostrar={soles} onChange={(v) => setZonaCosto("nacional", v)} />
        <Slider id="min" etiqueta="Margen mínimo" valor={cfg.margenMinimoPct} min={0.1} max={0.5} paso={0.01} mostrar={(v) => porcentaje(v, 0)} onChange={(v) => set("margenMinimoPct", v)} />
        <Slider id="cap" etiqueta="Captura del valor del servicio" valor={cfg.capturaConocimientoPct} min={0} max={1} paso={0.05} mostrar={(v) => porcentaje(v, 0)} onChange={(v) => set("capturaConocimientoPct", v)} />
        <Slider id="imp" etiqueta="Prorrateo de importación" valor={cfg.prorrateoImportacionPct} min={0} max={0.5} paso={0.01} mostrar={(v) => porcentaje(v, 0)} onChange={(v) => set("prorrateoImportacionPct", v)} />
        <Slider id="hora" etiqueta="Valor de tu hora de soporte" valor={cfg.tarifaHoraSoportePEN} min={0} max={80} paso={5} mostrar={soles} onChange={(v) => set("tarifaHoraSoportePEN", v)} />
        <div className="grid grid-cols-1 gap-2">
          <label className="text-sm font-semibold">Zona
            <select value={zona} onChange={(e) => setZona(e.target.value as ZonaId)} className="mt-1 min-h-11 rounded-lg border border-neutral-300 bg-white px-2 text-base font-normal">
              {Object.values(cfg.zonas).map((z) => <option key={z.id} value={z.id}>{z.nombre}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">Pago
            <select value={pagoValido} onChange={(e) => setPago(e.target.value as MetodoPago)} className="mt-1 min-h-11 rounded-lg border border-neutral-300 bg-white px-2 text-base font-normal">
              {(Object.keys(NOMBRE_PAGO) as MetodoPago[]).map((m) => <option key={m} value={m} disabled={!pagoDisponible(m, zona, cfg)}>{NOMBRE_PAGO[m]}</option>)}
            </select>
          </label>
        </div>
      </section>

      <section className="min-w-0 space-y-4">
        <div className="rounded-2xl bg-white p-4 ring-1 ring-sillar-borde">
          <label className="text-sm font-semibold" htmlFor="sol">Solución</label>
          <select id="sol" value={sel} onChange={(e) => setSel(e.target.value)} className="mt-1 min-h-11 rounded-lg border border-neutral-300 bg-white px-2 text-base">
            {SOLUCIONES.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="col-span-2 rounded-xl bg-misti p-4 text-white">
              <div className="text-sm text-misti-claro">Ganancia neta por pedido</div>
              <div className="num text-4xl font-extrabold">{soles(r.gananciaNetaPEN)}</div>
              <div className="num font-bold text-sol">{porcentaje(r.margenNetoPct)} de margen neto</div>
            </div>
            <div className="rounded-xl bg-sillar p-3">
              <div className="text-xs text-neutral-600">Prima por conocimiento</div>
              <div className="num text-xl font-extrabold">{soles(r.primaConocimientoPEN)}</div>
              <div className="text-xs text-neutral-600">sobre el precio de mercado</div>
            </div>
            <div className="rounded-xl bg-sillar p-3">
              <div className="text-xs text-neutral-600">Precio mínimo saludable</div>
              <div className="num text-xl font-extrabold">{soles(r.precioMinimoSaludablePEN)}</div>
              <div className="num text-xs text-neutral-600">CPA máx. {soles(r.cpaEquilibrioPEN)}</div>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="num w-full text-sm">
              <tbody>
                {r.desglose.map((d) => (
                  <tr key={d.concepto} className="border-b border-sillar-borde">
                    <td className="py-1.5 pr-2">{d.concepto}</td>
                    <td className={`whitespace-nowrap py-1.5 text-right font-semibold ${d.signo === "+" ? "text-emerald-700" : ""}`}>{d.signo} {soles(d.montoPEN)}</td>
                  </tr>
                ))}
                <tr>
                  <td className="pt-2 font-extrabold">Ganancia neta</td>
                  <td className={`pt-2 text-right text-base font-extrabold ${colorMargen(r)}`}>{soles(r.gananciaNetaPEN)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="mt-4"><AlertList alertas={r.alertas} /></div>
        </div>

        <div className="rounded-2xl bg-white p-4 ring-1 ring-sillar-borde">
          <h2 className="mb-2 font-bold">Todas las soluciones</h2>
          <div className="overflow-x-auto">
            <table className="num w-full min-w-[560px] text-sm">
              <thead className="text-left">
                <tr className="border-b border-sillar-borde">
                  <th className="py-2 pr-2">Solución</th>
                  <th className="py-2 pr-2 text-right">Precio</th>
                  <th className="py-2 pr-2 text-right">Valor percibido</th>
                  <th className="py-2 pr-2 text-right">Ganancia</th>
                  <th className="py-2 text-right">Margen</th>
                </tr>
              </thead>
              <tbody>
                {filas.map(({ s, r: x }) => (
                  <tr key={s.id} onClick={() => setSel(s.id)} className={`cursor-pointer border-b border-sillar-borde hover:bg-sillar ${s.id === sel ? "bg-misti-claro" : ""}`}>
                    <td className="py-1.5 pr-2">{s.nombre}</td>
                    <td className="whitespace-nowrap py-1.5 pr-2 text-right">{soles(x.precioVentaPEN)}</td>
                    <td className="whitespace-nowrap py-1.5 pr-2 text-right">{soles(x.valorPercibidoPEN)}</td>
                    <td className="whitespace-nowrap py-1.5 pr-2 text-right font-semibold">{soles(x.gananciaNetaPEN)}</td>
                    <td className={`whitespace-nowrap py-1.5 text-right font-bold ${colorMargen(x)}`}>{porcentaje(x.margenNetoPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

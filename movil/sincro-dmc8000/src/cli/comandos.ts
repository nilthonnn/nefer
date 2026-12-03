/**
 * CLI para agentes y técnicos (método CLI-Anything): cada pantalla de la app es
 * un comando, con salida legible o --json. Usa el mismo dominio que la PWA, así
 * que la CLI y la app no pueden dar veredictos distintos.
 *
 * Puro: no toca Node ni el navegador. El arranque está en bin/sincro.mjs.
 * Códigos de salida: 0 bien · 1 error de uso o de datos · 2 bloquea (no cerrar).
 */
import { evaluarCierre, fmt, ventanaIEEE1547, type Comprobacion, type MedidasSincronismo } from "../domain/sincronismo";
import { compararAjuste, FUNCIONES_DESACOPLE, REFERENCIA_IEEE1547, type Ajuste } from "../domain/red";
import { aMedidas, avisoResolucionFrecuencia, bloquesDeLectura, direccion, EQUIPOS, FUENTE_GENCOMM, leerMapa, ROTACION, type Equipo } from "../domain/gencomm";
import { interpretarRespuesta, largoRespuesta, peticionLectura } from "../domain/modbus";

export interface Salida { codigo: 0 | 1 | 2; texto: string; datos: unknown }

class ErrorUso extends Error {}

/* ---------- lectura de argumentos ---------- */

interface Args { pos: string[]; op: Map<string, string[]>; banderas: Set<string> }

const BANDERAS = new Set(["json", "rotacion-distinta", "ayuda", "help"]);

function leerArgs(args: readonly string[]): Args {
  const r: Args = { pos: [], op: new Map(), banderas: new Set() };
  for (let i = 0; i < args.length; i++) {
    const a = args[i] ?? "";
    if (!a.startsWith("--")) { r.pos.push(a); continue; }
    const [clave = "", enLinea] = a.slice(2).split(/=(.*)/s, 2);
    if (BANDERAS.has(clave)) { r.banderas.add(clave); continue; }
    const valor = enLinea ?? args[++i];
    if (valor === undefined) throw new ErrorUso(`Falta el valor de --${clave}`);
    r.op.set(clave, [...(r.op.get(clave) ?? []), valor]);
  }
  return r;
}

function numero(a: Args, clave: string): number | undefined {
  const v = a.op.get(clave)?.at(-1);
  if (v === undefined) return undefined;
  const n = Number(v.replace(",", "."));
  if (!Number.isFinite(n)) throw new ErrorUso(`--${clave} debe ser un número (recibí «${v}»)`);
  return n;
}

function requeridos<K extends string>(a: Args, claves: readonly K[]): Record<K, number> {
  const faltan = claves.filter((c) => numero(a, c) === undefined);
  if (faltan.length) throw new ErrorUso(`Faltan: ${faltan.map((c) => `--${c}`).join(" ")}`);
  return Object.fromEntries(claves.map((c) => [c, numero(a, c)])) as Record<K, number>;
}

function equipo(a: Args): Equipo {
  const e = a.op.get("equipo")?.at(-1) ?? "dse8610";
  if (e !== "dse8610" && e !== "dse8660") throw new ErrorUso(`--equipo debe ser dse8610 o dse8660 (recibí «${e}»)`);
  return e;
}

function esclavo(a: Args): number { return numero(a, "esclavo") ?? 10; }

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0").toUpperCase()).join(" ");

function deHex(s: string): Uint8Array {
  const limpio = s.replace(/[\s:,-]/g, "");
  if (!/^([0-9a-fA-F]{2})+$/.test(limpio)) throw new ErrorUso(`Trama no es hexadecimal por bytes: «${s}»`);
  return Uint8Array.from(limpio.match(/../g)!.map((x) => parseInt(x, 16)));
}

/** Parte una línea del REPL respetando comillas: decodificar --trama "0A 03 …". */
export function dividirLinea(linea: string): string[] {
  return [...linea.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
}

const SIMBOLO: Record<Comprobacion["nivel"], string> = { ok: "✔", aviso: "⚠", bloquea: "✖" };
const lineas = (cs: readonly Comprobacion[]) => cs.map((c) => `  ${SIMBOLO[c.nivel]} ${c.texto}`).join("\n");

/* ---------- comandos ---------- */

const AYUDA = `sincro: sincronismo grupo–red (DMC 8000 y DeepSea + CAT) para agentes y técnicos.

  ventana   --kva N                         Ventana IEEE 1547-2018 que corresponde
  cierre    --kva --v-gen --v-red --f-gen --f-red --fase --t-cierre [--rotacion-distinta]
                                            Veredicto de cierre (sale con 2 si no se debe cerrar)
  desacople [--uv2 0.45/0.16 --uv1 … --ov1 … --ov2 … --uf2 … --uf1 … --of1 … --of2 … --rocof … --vs …]
                                            Ajustes (valor/segundos) contra IEEE 1547 Cat II; sin ajustes muestra la referencia
  equipos   [--equipo dse8610|dse8660]      Mapa GenComm verificado (página, offset, dirección)
  tramas    [--equipo …] [--esclavo 10]     Peticiones Modbus FC03 a enviar, en orden
  decodificar [--equipo …] [--esclavo 10] --trama "HEX" [--trama …]
            [--kva --fase --t-cierre]       Lee las respuestas en el orden de «tramas»; con kVA, ángulo y
                                            tiempo de cierre también da el veredicto
  ayuda

  Todo comando acepta --json. Unidades: V, Hz, °, ms, kVA. Coma o punto decimal.
  Sin argumentos abre el modo interactivo.`;

function cmdVentana(a: Args): Salida {
  const { kva } = requeridos(a, ["kva"] as const);
  const v = ventanaIEEE1547(kva);
  return { codigo: 0, datos: v, texto: `IEEE 1547-2018, ${v.tramo}: Δf ≤ ${v.dfHz} Hz · ΔV ≤ ${v.dVPct} % · Δφ ≤ ${v.dPhiDeg}°` };
}

function cierreDe(m: MedidasSincronismo): Salida {
  const r = evaluarCierre(m);
  const texto = [
    r.permiteCierre ? "CIERRE PERMITIDO" : "NO CERRAR",
    `  Ventana IEEE 1547-2018 para ${r.ventana.tramo}.`,
    r.periodoSincronoscopioS !== null ? `  El sincronoscopio da una vuelta cada ${fmt(r.periodoSincronoscopioS, 1)} s.` : "",
    lineas(r.comprobaciones),
  ].filter(Boolean).join("\n");
  return { codigo: r.permiteCierre ? 0 : 2, datos: { medidas: m, resultado: r }, texto };
}

function cmdCierre(a: Args): Salida {
  const n = requeridos(a, ["kva", "v-gen", "v-red", "f-gen", "f-red", "fase", "t-cierre"] as const);
  return cierreDe({
    kVA: n.kva, vGenV: n["v-gen"], vRedV: n["v-red"], fGenHz: n["f-gen"], fRedHz: n["f-red"],
    faseDeg: n.fase, tCierreMs: n["t-cierre"], rotacionCorrecta: !a.banderas.has("rotacion-distinta"),
  });
}

function ajusteDe(texto: string, id: string): Ajuste {
  const [valor, tS] = texto.split("/").map((x) => Number(x.replace(",", ".")));
  if (!Number.isFinite(valor) || !Number.isFinite(tS)) throw new ErrorUso(`--${id} va como valor/segundos, p. ej. 0.7/10 (recibí «${texto}»)`);
  return { valor: valor as number, tS: tS as number };
}

function cmdDesacople(a: Args): Salida {
  const cargados = FUNCIONES_DESACOPLE.filter((f) => a.op.has(f.id));
  const desconocidas = [...a.op.keys()].filter((k) => !FUNCIONES_DESACOPLE.some((f) => f.id === k));
  if (desconocidas.length) throw new ErrorUso(`Funciones desconocidas: ${desconocidas.join(", ")}. Válidas: ${FUNCIONES_DESACOPLE.map((f) => f.id).join(", ")}`);
  if (cargados.length === 0) {
    const ref = FUNCIONES_DESACOPLE.map((f) => ({ ...f, referencia: REFERENCIA_IEEE1547[f.id] ?? null }));
    return {
      codigo: 0, datos: { referencia: ref },
      texto: "Referencia IEEE 1547-2018 Cat II a 60 Hz (supuesto hasta cargar lo que exige la distribuidora):\n" +
        ref.map((f) => `  ${f.id.padEnd(5)} ${f.ansi.padEnd(4)} ${f.nombre}: ${f.referencia ? `${f.referencia.valor} ${f.unidad} / ${f.referencia.tS} s` : "sin valor por defecto"}`).join("\n"),
    };
  }
  const cs = FUNCIONES_DESACOPLE.map((f) => compararAjuste(f, a.op.has(f.id) ? ajusteDe(a.op.get(f.id)!.at(-1)!, f.id) : undefined, REFERENCIA_IEEE1547[f.id]));
  const bloquea = cs.some((c) => c.nivel === "bloquea");
  return { codigo: bloquea ? 2 : 0, datos: { comprobaciones: cs }, texto: `${bloquea ? "AJUSTES MÁS PERMISIVOS QUE LA REFERENCIA" : "Ajustes dentro de la referencia"}\n${lineas(cs)}` };
}

function cmdEquipos(a: Args): Salida {
  const lista = a.op.has("equipo") ? [equipo(a)] : (Object.keys(EQUIPOS) as Equipo[]);
  const datos = lista.map((e) => ({
    equipo: e, ...EQUIPOS[e],
    mapa: EQUIPOS[e].mapa.map((r) => ({ ...r, direccion: r.pagina !== null && r.offset !== null ? direccion(r.pagina, r.offset) : null })),
  }));
  const texto = datos.map((d) => `${d.nombre} (${d.lados}) · ${FUENTE_GENCOMM}\n` + d.mapa.map((r) =>
    `  ${r.magnitud.padEnd(7)} pág ${String(r.pagina).padStart(2)} off ${String(r.offset).padStart(3)} → ${String(r.direccion).padStart(5)}  ${r.palabras * 16} bits${r.conSigno ? " con signo" : ""} ×${r.escala} ${r.unidad}  ${r.nombre}`).join("\n")).join("\n\n");
  return { codigo: 0, datos, texto };
}

function cmdTramas(a: Args): Salida {
  const e = equipo(a); const id = esclavo(a);
  const datos = bloquesDeLectura(EQUIPOS[e].mapa).map((b) => ({ ...b, peticion: hex(peticionLectura(id, b.inicio, b.cantidad)), bytesRespuesta: largoRespuesta(b.cantidad) }));
  const texto = `${EQUIPOS[e].nombre}, esclavo ${id}, FC03. Envíe en este orden y pase las respuestas a «decodificar»:\n` +
    datos.map((d, i) => `  ${i + 1}. ${d.peticion}   (dir ${d.inicio}, ${d.cantidad} reg, espera ${d.bytesRespuesta} bytes)`).join("\n");
  return { codigo: 0, datos, texto };
}

function cmdDecodificar(a: Args): Salida {
  const e = equipo(a); const id = esclavo(a);
  const bloques = bloquesDeLectura(EQUIPOS[e].mapa);
  const tramas = a.op.get("trama") ?? [];
  if (tramas.length !== bloques.length) throw new ErrorUso(`${EQUIPOS[e].nombre} necesita ${bloques.length} respuesta(s) --trama en el orden de «sincro tramas»; recibí ${tramas.length}`);
  const regs = new Map<number, number>();
  bloques.forEach((b, i) => interpretarRespuesta(deHex(tramas[i]!), id, b.cantidad).forEach((v, k) => regs.set(b.inicio + k, v)));
  const valores = leerMapa(EQUIPOS[e].mapa, regs);
  const medidas = aMedidas(valores);
  const tabla = EQUIPOS[e].mapa.map((r) => {
    const v = valores.get(r.magnitud)!;
    const leido = !v.ok ? v.motivo : r.magnitud.startsWith("rot") ? `${v.valor} (${ROTACION[v.valor] ?? "código desconocido"})` : `${fmt(v.valor, 2)} ${r.unidad}`;
    return { magnitud: r.magnitud, nombre: r.nombre, ...v, texto: leido };
  });
  const aviso = avisoResolucionFrecuencia(EQUIPOS[e].mapa);
  const lectura = { equipo: e, valores: tabla, medidas, avisos: aviso ? [aviso] : [] };
  const texto = tabla.map((t) => `  ${t.magnitud.padEnd(7)} ${t.texto}`).join("\n") + (aviso ? `\n  ⚠ ${aviso}` : "");
  const kva = numero(a, "kva"); const fase = numero(a, "fase"); const tc = numero(a, "t-cierre");
  if (kva === undefined || fase === undefined || tc === undefined) return { codigo: 0, datos: lectura, texto: `${EQUIPOS[e].nombre}:\n${texto}` };
  const { fGenHz, fRedHz, vGenV, vRedV, rotacionCorrecta } = medidas;
  if (fGenHz === undefined || fRedHz === undefined || vGenV === undefined || vRedV === undefined) {
    throw new ErrorUso("La lectura no trae f y V de ambos lados: no se puede dar veredicto");
  }
  if (rotacionCorrecta === undefined && !a.banderas.has("rotacion-distinta")) {
    throw new ErrorUso("El controlador no informa la rotación de ambos lados: verifíquela con un secuencímetro y repita sin depender de ella");
  }
  const c = cierreDe({ kVA: kva, faseDeg: fase, tCierreMs: tc, fGenHz, fRedHz, vGenV, vRedV, rotacionCorrecta: rotacionCorrecta ?? false });
  return { codigo: c.codigo, datos: { lectura, ...(c.datos as object) }, texto: `${EQUIPOS[e].nombre}:\n${texto}\n\n${c.texto}` };
}

const COMANDOS: Record<string, (a: Args) => Salida> = {
  ventana: cmdVentana, cierre: cmdCierre, desacople: cmdDesacople, equipos: cmdEquipos, tramas: cmdTramas, decodificar: cmdDecodificar,
};

export function ejecutar(argv: readonly string[]): Salida {
  let json = false;
  let s: Salida;
  try {
    const a = leerArgs(argv);
    json = a.banderas.has("json");
    const [nombre = "ayuda", ...resto] = a.pos;
    if (resto.length) throw new ErrorUso(`Argumento sin opción: ${resto.join(" ")}`);
    const cmd = COMANDOS[nombre];
    if (a.banderas.has("ayuda") || a.banderas.has("help") || nombre === "ayuda" || nombre === "help") s = { codigo: 0, datos: { ayuda: AYUDA }, texto: AYUDA };
    else if (!cmd) throw new ErrorUso(`Comando desconocido «${nombre}». Comandos: ${Object.keys(COMANDOS).join(", ")}`);
    else s = cmd(a);
  } catch (e) {
    const mensaje = e instanceof Error ? e.message : String(e);
    s = { codigo: 1, datos: { error: mensaje }, texto: `Error: ${mensaje}` };
  }
  return json ? { ...s, texto: JSON.stringify({ codigo: s.codigo, datos: s.datos }, null, 2) } : s;
}

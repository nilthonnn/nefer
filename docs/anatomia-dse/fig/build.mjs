// Fig. 1 de "Anatomía del tablero DSE", construida con el kit Anatomy.
// Dos secciones de un mismo tablero: A (control, puerta cerrada, DSE8610 MKII al frente)
// y B (fuerza, sin puerta y sin lateral derecho: placa de montaje, 52G, barras, TC).
// 1 unidad ≈ 5 mm. x a la derecha, y hacia el observador, z arriba.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const SK = "/root/.claude/skills/anatomy";
const k = await import(SK + "/kit/iso-kit.mjs");
const G = await import(SK + "/kit/lathe.mjs");
const { kitScript } = await import(SK + "/scripts/inline-kit.mjs");
import { STATES, PARTS } from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--dark") ? "dark" : "light";
const W = 640, H = 600;
const P = k.fitProjection(
  [...k.boxCorners({ x: -106, y: -5, w: 286, d: 110, r: 0 }, -20, 410), [-90, 110, 300]],
  W, H, { pad: 22, azimuth: 64 },
);
const at = (p) => k.iso(p, P);
let pending = [];
let SUB = null; // sub-pieza dentro de un ítem (la puerta lleva DSE, anunciador, pilotos y paro)
const S = (paths, style = {}) => { if (paths.__g) pending.push({ ...paths.__g, sub: SUB, tone: style.tone || "hi", cls: style.className, lit: !!style.lit, key: style.key }); return k.solidSvg(paths, style); };
const L = (d, style) => k.lineSvg(d, style);
const D = (pts, style) => k.dotsSvg(pts, style);
const box = (x, y, w, d, z, h, steps = 2, bevel = 0, r = 0.4) => Object.assign(k.slabOf({ x, y, w, d, r }, z, h, P, steps, bevel), { __g: { t: "box", x, y, w, d, z, h } });
const cyl = (cx, cy, r, z, h, PP, steps) => Object.assign(k.cylinder(cx, cy, r, z, h, P, steps), { __g: { t: "cyl", cx, cy, r, z, h } });
const lath = (profile, o, a) => Object.assign(G.solidOf(profile, G.frameAlong(o, a), P), { __g: { t: "rod", o, a, len: Math.max(...profile.map((q) => q[0])), r: Math.max(...profile.map((q) => q[1])), s0: Math.min(...profile.map((q) => q[0])) } });
const dyn = []; // elementos que cambian con el estado, para la vista 3D
const ledSvg = (key, w, r) => { pending.push({ t: "led", key, pos: w, r, sub: SUB }); const p = at(w); return `<circle data-k="${key}" class="led" cx="${p[0]}" cy="${p[1]}" r="${r}"/>`; };
// recorrido sobre una cara frontal (+y): rectángulo cerrado
const faceRect = (x0, x1, z0, z1, y) => k.pathOf([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]].map(at), true);
const faceSeg = (a, b) => k.segment(a, b, P);

/* ---------- lista de ítems con su profundidad y su orden de armado ---------- */
const items = [];
let built = 0;
let LAYER = 4; // 0 base · 1 placa · 2 canaletas · 3 rieles · 4 equipos · 5 cables · 6 fuerza · 7 puerta · 8 marco · 9 techo
function put(part, keyPoint, svg, opts = {}) {
  const layer = opts.first ? 0 : opts.last ? 9 : opts.layer ?? LAYER;
  const d = opts.first || opts.last ? items.length * 0.01 : k.depthOf(keyPoint, P) + (opts.bias || 0);
  items.push({ part, svg, depth: layer * 1e5 + d, n: built++, geo: pending });
  pending = [];
}

/* ---------- base y estructura ---------- */
// zócalo corrido de las dos secciones
put("cab", [0, 0, 0], `<path class="iso-halo" d="${k.haloOf({ x: -110, y: -8, w: 280, d: 118, r: 6 }, -20, 2, P)}"/>` +
  S(box(-104, -3, 264, 106, -20, 20, 3, 0.8), { tone: "lo" }) +
  L(k.sideSeam({ x: -104, y: -3, w: 264, d: 106, r: 0.4 }, -6, P, 3), { tone: "faint" }), { first: true });
// fondo y laterales
put("cab", [0, 0, 0], S(box(-104, -3, 264, 3, 0, 400, 2), { tone: "mid" }), { first: true });
put("cab", [0, 0, 0], S(box(-104, 0, 104, 100, 0, 400, 3, 0.8), { tone: "mid" }), { first: true }); // cuerpo sección A
put("cab", [0, 0, 0], S(box(0, 0, 3, 100, 0, 400, 2), { tone: "mid" }), { first: true });             // tabique A|B
put("cab", [0, 0, 0], S(box(3, 0, 157, 96, 0, 2, 2), { tone: "lo", crease: "none" }) +                 // placa pasacables
  L(faceRect(10, 150, 0, 2, 96), { tone: "faint" }), { first: true });

// placa de montaje de B
const PL = { x: 8, y: 0, w: 144, z: 8, h: 384 };
put("plate", [80, 0, 0], S(box(PL.x, 0, PL.w, 2, PL.z, PL.h, 2, 0.6), { tone: "mid" }) +
  D([[12, 2, 12], [148, 2, 12], [12, 2, 388], [148, 2, 388]].map(at), { size: 0.55 }), { layer: 1 });

/* ---------- canaletas y rieles ---------- */
const DUCT_Z = [372, 308, 246, 188];
function duct(part, x, z, w, h) {
  let s = S(box(x, 2, w, 12, z, h, 2), { tone: "lo" });
  const fingers = [];
  if (w > h) for (let u = x + 2; u < x + w - 1; u += 3) fingers.push(k.lineOnTop([u, 2], [u, 14], z + h, P));
  s += L(fingers.join(""), { tone: "faint" });
  s += S(box(x - 0.4, 14, w + 0.8, 1, z, h, 2, 0.3), { tone: "mid", crease: "faint" });
  return s;
}
put("duct", [14, 8, 290], duct("duct", 8, 188, 12, 196), { layer: 2, bias: -100 });
put("duct", [146, 8, 290], duct("duct", 140, 188, 12, 196), { layer: 2, bias: -100 });
DUCT_Z.forEach((z, i) => put("duct", [80, 8, z], duct("duct", 20, z, 120, 12), { layer: 2 }));
const RAIL = [344, 282, 220];
RAIL.forEach((z) => {
  let s = S(box(20, 2, 120, 1.6, z, 7, 2), { tone: "mid", crease: "faint" });
  const slots = [];
  for (let u = 24; u < 136; u += 10) slots.push(faceRect(u, u + 5, z + 2.5, z + 4.5, 3.6));
  s += L(slots.join(""), { tone: "lo" });
  put("din", [80, 3, z], s, { layer: 3 });
});

/* ---------- fila 1: fuente, supresor, magnetotérmicos, DSE2130 y DSE2157 ---------- */
const wires = []; // cables cortos de control, se dibujan después de cada equipo
function wireUp(x, yF, zTop, zDuct, tone = "lo") { yF = Math.min(yF, 12); wires.push([k.wireSvg(at([x, yF, zTop]), at([x, yF, zDuct]), { tone, ends: "both", size: 0.9 }), [x, yF, zTop], [[x, yF, zTop], [x, yF, zDuct]]]); }
{
  const z = 331, h = 34;
  let s = S(box(22, 3.6, 22, 22, z, h, 3, 0.6), { tone: "mid" });
  const fins = []; for (let u = 24; u < 43; u += 2) fins.push(k.lineOnTop([u, 3.6], [u, 25.6], z + h, P));
  s += L(fins.join(""), { tone: "lo" });
  s += L(faceRect(24, 42, z + 4, z + 9, 25.6) + faceRect(24, 42, z + 25, z + 30, 25.6), { tone: "faint" });
  s += D([0, 1, 2, 3, 4, 5].map((i) => at([25.5 + i * 3, 25.6, z + 6.5])).concat([0, 1, 2, 3, 4, 5].map((i) => at([25.5 + i * 3, 25.6, z + 27.5]))), { size: 0.5 });
  s += ledSvg("led-psu", [40, 25.6, z + 17], 0.9);
  put("psu", [33, 25, z], s);
  wireUp(27, 22, z + h, 372); wireUp(39, 22, z + h, 372);
}
{ // supresor
  const z = 338.5, h = 18;
  let s = S(box(46, 3.6, 7, 13, z, h, 2, 0.4), { tone: "mid" });
  s += L(faceRect(47.5, 51.5, z + 7, z + 11, 16.6), { tone: "lo" });
  s += `<path class="flag-ok" d="${faceRect(48, 51, z + 7.5, z + 10.5, 16.7)}"/>`;
  put("spd", [49, 16, z], s);
  wireUp(49.5, 12, z + h, 372);
}
for (let i = 0; i < 5; i++) { // magnetotérmicos Q1..Q5
  const x = 55 + i * 4, z = 338.5, h = 18;
  let s = S(box(x, 3.6, 3.8, 13, z, h, 2, 0.3), { tone: "hi", crease: "lo" });
  s += S(box(x + 0.9, 16.6, 2, 2.4, z + 9, 4, 2), { tone: "mid" }); // palanca arriba = cerrado
  s += L(faceRect(x + 0.6, x + 3.2, z + 1.5, z + 4, 16.6), { tone: "faint" });
  put("q", [x + 2, 16, z], s);
  wireUp(x + 1.9, 10, z + h, 372); wireUp(x + 1.9, 10, z, 320);
}
function dseModule(part, x0, ledKey) {
  const z = 336.5, h = 22;
  let s = S(box(x0, 3.6, 20, 12, z, h, 3, 0.6), { tone: "hi", crease: "lo" });
  s += S(box(x0 + 1, 15.6, 18, 1, z + 1, 4, 2), { tone: "mid" }) + S(box(x0 + 1, 15.6, 18, 1, z + h - 5, 4, 2), { tone: "mid" }); // conectores enchufables
  s += D([0, 1, 2, 3, 4, 5, 6, 7].map((i) => at([x0 + 2.2 + i * 2.2, 16.6, z + 3])).concat([0, 1, 2, 3, 4, 5, 6, 7].map((i) => at([x0 + 2.2 + i * 2.2, 16.6, z + h - 3]))), { size: 0.45 });
  s += L(faceRect(x0 + 3, x0 + 17, z + 8, z + 14, 15.6), { tone: "faint" });
  for (let i = 0; i < 4; i++) { s += ledSvg(`${ledKey}`, [x0 + 5 + i * 3.4, 15.6, z + 11], 0.7); }
  put(part, [x0 + 10, 15, z], s);
  wireUp(x0 + 5, 12, z + h, 372); wireUp(x0 + 15, 12, z + h, 372); wireUp(x0 + 10, 12, z, 320);
}
dseModule("e2130", 78, "led-net"); dseModule("e2157", 100, "led-net");
{ // termostato del calefactor, al final de la fila
  const z = 339, h = 16;
  let s = S(box(124, 3.6, 12, 10, z, h, 3, 0.5), { tone: "mid" });
  s += L(k.sideRing([130, 13.6, z + 8], 3.4, "y", P, 24), { tone: "lo" }) + D([at([130, 13.6, z + 8])], { size: 0.5 });
  s += L(faceSeg([130, 13.6, z + 8], [130, 13.6, z + 11]), { tone: "hi", free: "end" });
  put("heat", [130, 13, z], s);
}

/* ---------- fila 2: fusibles de medición, relés, switch, RS485 ---------- */
for (let i = 0; i < 6; i++) {
  const x = 22 + i * 4 + (i > 2 ? 2 : 0), z = 275.5, h = 20;
  let s = S(box(x, 3.6, 3.8, 15, z, h, 2, 0.3), { tone: "hi", crease: "lo" });
  s += S(box(x + 0.4, 18.6, 3, 1.4, z + 4, 12, 2), { tone: "mid" }); // tapa del portafusible
  s += L(faceSeg([x + 0.4, 20, z + 10], [x + 3.4, 20, z + 10]), { tone: "faint" });
  put("fus", [x + 2, 18, z], s);
  wireUp(x + 1.9, 12, z + h, 308); wireUp(x + 1.9, 12, z, 258);
}
put("fus", [37, 10, 276], S(box(34.5, 3.6, 1.2, 16, 274, 23, 2), { tone: "mid" })); // separador F1–F3 | F4–F6
for (let i = 0; i < 4; i++) {
  const x = 50 + i * 6.5, z = 275.5, h = 20;
  let s = S(box(x, 3.6, 6, 7, z, h, 2, 0.3), { tone: "mid" });
  s += S(box(x + 0.5, 10.6, 5, 9, z + 3, 14, 2, 0.4), { tone: "hi", crease: "lo" }); // relé enchufable
  s += L(k.lineOnTop([x + 0.5, 15], [x + 5.5, 15], z + 17, P), { tone: "faint" });
  s += ledSvg(`led-k${i + 1}`, [x + 3, 19.6, z + 13], 0.7);
  s += D([at([x + 1.5, 10.6, z + 1.5]), at([x + 4.5, 10.6, z + 1.5]), at([x + 1.5, 10.6, z + h - 1.5]), at([x + 4.5, 10.6, z + h - 1.5])], { size: 0.45 });
  put("k", [x + 3, 18, z], s);
  wireUp(x + 3, 8, z + h, 308); wireUp(x + 3, 8, z, 258);
}
{ // switch Ethernet N1
  const x = 78, z = 272.5, h = 26;
  let s = S(box(x, 3.6, 18, 17, z, h, 3, 0.6), { tone: "lo", crease: "mid" });
  const ports = [];
  for (let i = 0; i < 5; i++) ports.push(faceRect(x + 1.5 + i * 3.1, x + 4.1 + i * 3.1, z + 6, z + 9.5, 20.6));
  s += L(ports.join(""), { tone: "mid" });
  for (let i = 0; i < 5; i++) { s += ledSvg(`led-eth${i < 2 ? "" : "-idle"}`, [x + 2.8 + i * 3.1, 20.6, z + 11.5], 0.55); }
  s += L(faceRect(x + 2, x + 16, z + 16, z + 22, 20.6), { tone: "faint" });
  put("sw", [x + 9, 20, z], s);
  wireUp(x + 4, 16, z + h, 308); wireUp(x + 13, 16, z + h, 308);
}
{ // bornera RS485 con terminación conmutable
  const x = 98, z = 277, h = 17;
  let s = S(box(x, 3.6, 8, 12, z, h, 2, 0.4), { tone: "hi", crease: "lo" });
  s += S(box(x + 2.5, 15.6, 3, 1.4, z + 7, 4, 2), { tone: "mid" });
  s += D([at([x + 2, 15.6, z + 14]), at([x + 4, 15.6, z + 14]), at([x + 6, 15.6, z + 14])], { size: 0.45 });
  put("gw", [x + 4, 15, z], s);
  wireUp(x + 4, 10, z + h, 308);
}
{ // bornes de tierra de control
  const z = 277, h = 17;
  let s = "";
  for (let i = 0; i < 5; i++) s += S(box(112 + i * 2.2, 3.6, 2, 11, z, h, 2, 0.2), { tone: "mid" });
  s += D([0, 1, 2, 3, 4].map((i) => at([113 + i * 2.2, 14.6, z + 14])), { size: 0.45 });
  put("pe", [117, 14, z], s);
}

/* ---------- fila 3: borneras X1 (control), X2 (medición seccionable), X3 (TC) ---------- */
function terminals(part, x0, n, w, d, tone, extra) {
  const z = 214.5, h = 18;
  let s = S(box(x0 - 1.2, 3.6, 1.2, d + 1, z - 1, h + 2, 2), { tone: "mid" }); // tope izquierdo
  for (let i = 0; i < n; i++) {
    const x = x0 + i * w;
    s += S(box(x, 3.6, w - 0.12, d, z, h, 2, 0.15), { tone, crease: "lo" });
    s += D([at([x + w / 2, 3.6 + d, z + h - 2.2]), at([x + w / 2, 3.6 + d, z + 2.2])], { size: 0.38 });
    if (extra) s += extra(x, z, h, d);
  }
  s += S(box(x0 + n * w, 3.6, 1.2, d + 1, z - 1, h + 2, 2), { tone: "mid" }); // tope derecho
  put(part, [x0 + (n * w) / 2, 3.6 + d, z], s);
  for (let i = 0; i < n; i += 2) { wireUp(x0 + i * w + w / 2, 3.6 + d - 2, z + h, 246); wireUp(x0 + i * w + w / 2, 3.6 + d - 2, z, 200); }
}
terminals("x1", 22, 22, 1.7, 11, "hi");
terminals("x2", 63, 8, 2.4, 12, "hi", (x, z, h, d) => S(box(x + 0.5, 3.6 + d, 1.3, 1.2, z + 7, 4, 2), { tone: "mid" }));
terminals("xt", 86, 6, 2.8, 13, "mid", (x, z, h, d) => D([at([x + 1.4, 3.6 + d, z + 9])], { size: 0.7, tone: "hi" }));
put("xt", [94, 18, 225], S(box(86.3, 16.6, 16, 0.8, 222.5, 1.6, 2), { tone: "lo", crease: "none" }), { bias: 1 }); // puente de cortocircuito
{ // etiqueta de la bornera (tres renglones)
  let s = S(box(108, 3.6, 22, 1, 220, 12, 2, 0.3), { tone: "hi", crease: "lo" });
  s += L(faceSeg([110, 4.6, 228], [126, 4.6, 228]) + faceSeg([110, 4.6, 225], [122, 4.6, 225]) + faceSeg([110, 4.6, 222], [124, 4.6, 222]), { tone: "lo", free: true });
  s += D([at([109.2, 4.6, 230.8]), at([128.8, 4.6, 230.8])], { size: 0.4 });
  put("x1", [119, 4, 220], s);
}

/* ---------- zona de fuerza: 52G, barras, TC, PE, calefactor ---------- */
LAYER = 6;
const POLES = [38, 52, 66, 80];
const PY = [10, 18, 26, 34];
{ // soportes del interruptor
  put("g52", [62, 30, 56], S(box(26, 2, 72, 52, 56, 4, 2), { tone: "lo" }), { bias: -5 });
}
POLES.forEach((x, i) => { // cables del grupo desde la placa pasacables a los bornes inferiores
  let s = S(cyl(x, PY[i] + 1, 3, 2, 50, P, 20), { tone: "lo" });
  s += L(k.sideArc(x, PY[i] + 1, 3, 20, P, 12), { tone: "faint" });
  s += S(box(x - 3.4, PY[i] - 2.4, 6.8, 6.8, 52, 4, 2), { tone: "mid" }); // terminal
  put("bus", [x, PY[i] + 4, 20], s);
});
{ // cuerpo del interruptor abierto
  const z = 60, h = 90;
  let s = S(box(26, 2, 72, 52, z, h, 3, 1), { tone: "mid" });
  s += L(k.sideSeam({ x: 26, y: 2, w: 72, d: 52, r: 0.4 }, z + 12, P, 3), { tone: "faint" });
  const vents = []; for (let u = 30; u < 95; u += 5) vents.push(k.planOutline({ x: u, y: 8, w: 2, d: 40, r: 1 }, z + h, P, 3));
  s += L(vents.join(""), { tone: "lo" });
  put("g52", [62, 30, 60], s, { bias: -3 });
  // frente (escudo) y sus mandos
  const yF = 54, F = 56;
  let f = S(box(30, yF, 64, 2, z + 6, h - 12, 3, 0.6), { tone: "hi", crease: "lo" });
  f += S(box(36, F, 8, 2, z + 58, 8, 3, 0.4), { tone: "mid" }) + S(box(48, F, 8, 2, z + 58, 8, 3, 0.4), { tone: "lo" }); // pulsadores I / O
  f += L(faceRect(62, 72, z + 58, z + 66, F), { tone: "lo" }) + `<path data-k="win52" class="win" d="${faceRect(62.6, 71.4, z + 58.6, z + 65.4, F + 0.05)}"/>`;
  pending.push({ t: "win", key: "win52", x0: 62.6, x1: 71.4, z0: z + 58.6, z1: z + 65.4, y: F + 0.05 }, { t: "win", key: "spring", x0: 76.6, x1: 85.4, z0: z + 58.6, z1: z + 65.4, y: F + 0.05 });
  f += L(faceRect(76, 86, z + 58, z + 66, F), { tone: "lo" }) + `<path class="win-spring" d="${faceRect(76.6, 85.4, z + 58.6, z + 65.4, F + 0.05)}"/>`;
  f += S(box(34, F, 26, 2, z + 22, 26, 3, 0.5), { tone: "mid" }); // relé de protección del interruptor
  f += L(faceRect(36, 52, z + 36, z + 44, F + 2), { tone: "lo" }) + D([0, 1, 2, 3].map((i) => at([37.5 + i * 4, F + 2, z + 28])), { size: 0.55 });
  f += S(box(66, F, 22, 3, z + 14, 6, 3, 0.4), { tone: "lo" }); // palanca de carga del resorte
  f += S(box(66, F, 22, 1, z + 30, 16, 2, 0.3), { tone: "hi", crease: "lo" }); // placa de datos
  f += L(faceSeg([68, F + 1, z + 42], [84, F + 1, z + 42]) + faceSeg([68, F + 1, z + 38], [80, F + 1, z + 38]) + faceSeg([68, F + 1, z + 34], [82, F + 1, z + 34]), { tone: "lo", free: true });
  f += `<g data-k="flag" class="flag">${S(box(88, F, 3, 3, z + 50, 4, 2), { tone: "lo" })}</g>`;
  put("g52", [62, 56, 100], f, { bias: 2 });
}
const BUS_Z = 166;
POLES.forEach((x, i) => { // subidas y barras principales (una por fase, a distinta profundidad)
  const y = PY[i];
  put("bus", [x, y, 152], S(box(x - 3, y, 6, 2, 150, 5, 2), { tone: "hi", crease: "lo" }));
  if (i < 3) put("ct", [x, y + 6, 158], S(box(x - 6, y - 4, 12, 10, 155, 8, 3, 0.5), { tone: "lo" }) +
    D([at([x - 2.5, y + 6, 157.5]), at([x + 2.5, y + 6, 157.5])], { size: 0.6, tone: "hi" }));
  else put("bus", [x, y, 158], S(box(x - 3, y, 6, 2, 155, 8, 2), { tone: "hi", crease: "lo" }));
  put("bus", [x, y, 164], S(box(x - 3, y, 6, 2, 163, BUS_Z - 163, 2), { tone: "hi", crease: "lo" }));
  const bar = S(box(x - 3, y, 178 - (x - 3), 2, BUS_Z, 10, 2, 0.3), { tone: "hi", crease: "lo" }) +
    `<path data-k="busglow" class="busglow" d="${k.lineOnTop([x - 3, y + 1], [178, y + 1], BUS_Z + 10, P)}"/>` +
    D([at([x + 2, y + 2, BUS_Z + 5]), at([150, y + 2, BUS_Z + 5])], { size: 0.5 });
  put("bus", [x + 60, y + 2, BUS_Z], bar, { bias: 4 });
});
[120, 150].forEach((x) => put("bus", [x, 22, 160], S(box(x, 2, 5, 38, 158, BUS_Z - 158, 2, 0.3), { tone: "lo" }), { bias: -4 })); // aisladores portabarras

{ // barra de tierra PE sobre dos soportes
  let s = S(cyl(30, 82, 2.2, 2, 12, P, 16), { tone: "lo" }) + S(cyl(130, 82, 2.2, 2, 12, P, 16), { tone: "lo" });
  s += S(box(20, 80, 120, 4, 14, 5, 2, 0.3), { tone: "hi", crease: "lo" });
  const bolts = []; for (let u = 26; u < 136; u += 8) bolts.push(at([u, 82, 19]));
  s += D(bolts, { size: 0.55 });
  put("pe", [80, 84, 14], s, { bias: 8 });
}
{ // calefactor anticondensación
  const x = 112, z = 24, h = 22;
  let s = S(box(x, 2, 28, 9, z, h, 3, 0.5), { tone: "mid" });
  const fins = []; for (let u = x + 2; u < x + 27; u += 2.5) fins.push(faceSeg([u, 11, z], [u, 11, z + h]));
  s += L(fins.join(""), { tone: "lo" });
  put("heat", [x + 14, 11, z], s);
}

/* ---------- cables de comunicación (se iluminan según el estado) ---------- */
// mazo desde el pasamuros del tabique hasta la canaleta vertical izquierda
const GL = [3, 60, 300];
put("cab", [3, 60, 300], S(lath([[0, 6], [2, 6], [2, 4.4], [5, 4.4]], GL, [1, 0, 0]), { tone: "mid" }), { layer: 5, bias: -50 });
const COMM = [
  { k: "msc", tone: "blue", dz: 4 }, { k: "j1939", tone: "green", dz: 1.5 }, { k: "modbus", tone: "lit", dz: -1 }, { k: "med", tone: "mid", dz: -3.5 },
];
COMM.forEach((c, i) => {
  const a = [8, 60 - i * 1.6, 300 + c.dz], b = [14, 15.2, 300 + c.dz];
  pending.push({ t: "wire", key: c.k, pts: [a, b], tone: c.tone });
  put("comm", [11, 30, 300], `<g data-k="w-${c.k}" class="commwire">${k.wireSvg(at(a), at(b), { tone: c.tone, ends: "both", size: 0.9 })}</g>`, { layer: 5 });
});
// cable de red del switch a la canaleta y puentes MSC / J1939 desde X1
pending.push({ t: "wire", key: "eth", pts: [[86, 20.6, 281], [86, 22, 300], [86, 15.2, 308]], tone: "lit" });
put("comm", [84, 22, 300], `<g data-k="w-eth" class="commwire">${k.wireSvg(at([86, 20.6, 281]), at([86, 15.2, 308]), { tone: "lit", ends: "both", size: 0.9, via: [at([86, 22, 300])] })}</g>`, { layer: 5 });
[["msc", "blue", 24.5], ["msc", "blue", 26.2], ["j1939", "green", 29.6], ["j1939", "green", 31.3]].forEach(([key, tone, x]) =>
  (pending.push({ t: "wire", key, pts: [[x, 14.6, 232.5], [x, 14.6, 246]], tone }), put("comm", [x, 16, 236], `<g data-k="w-${key}" class="commwire">${k.wireSvg(at([x, 14.6, 232.5]), at([x, 14.6, 246]), { tone, ends: "both", size: 0.9 })}</g>`, { bias: 30 })));
wires.forEach(([svg, p, pts]) => { pending.push({ t: "wire", key: "ctl", pts, tone: "lo" }); put("wire", p, svg, { layer: 5 }); });

/* ---------- puerta de la sección A con el DSE8610 MKII ---------- */
const DY = 100; // la puerta va de y 100 a 103
LAYER = 7;
put("cab", [-52, 103, 200], S(box(-102, DY, 100, 3, 3, 394, 3, 0.8), { tone: "mid" }) +
  L(k.sideSeam({ x: -102, y: DY, w: 100, d: 3, r: 0.4 }, 200, P, 3), { tone: "faint" }), { bias: -100 });
const FY = 103;
const door = []; // equipos montados en la puerta, ya ordenados de atrás hacia delante
// bisagras
[40, 200, 360].forEach((z) => door.push(S(cyl(-103, 103.5, 1.6, z, 16, P, 16), { tone: "lo" })));
// rejillas de ventilación (ranuras cerradas)
const vents = []; for (let i = 0; i < 6; i++) vents.push(faceRect(-90, -60, 20 + i * 5, 22 + i * 5, FY));
door.push(L(vents.join(""), { tone: "lo" }));
// manija
door.push(S(box(-12, FY, 5, 4, 170, 34, 3, 0.4), { tone: "lo" }) + S(box(-11, FY + 4, 3, 3, 186, 16, 3, 0.4), { tone: "mid" }));
// placa de identificación
door.push(S(box(-74, FY, 44, 1, 340, 16, 2, 0.3), { tone: "hi", crease: "lo" }) +
  L(faceSeg([-70, FY + 1, 351], [-40, FY + 1, 351]) + faceSeg([-70, FY + 1, 347], [-48, FY + 1, 347]) + faceSeg([-70, FY + 1, 343], [-44, FY + 1, 343]), { tone: "lo", free: true }) +
  D([at([-73, FY + 1, 354.5]), at([-31, FY + 1, 354.5])], { size: 0.45 }));
// DSE8610 MKII: marco, pantalla, teclado y LEDs
const DX = -78, DZ = 252, DW = 50, DH = 38, DF = FY + 3;
{
  SUB = "dse";
  let s = `<g data-part="dse">` + S(box(DX, FY, DW, 3, DZ, DH, 3, 0.8), { tone: "hi", crease: "lo", lit: true });
  const plane = k.sideMatrix([0, DF], 0, P, "left");
  const sx0 = DX + 5, sx1 = DX + 35, sz0 = DZ + 15, sz1 = DZ + 33;
  s += L(faceRect(sx0 - 1, sx1 + 1, sz0 - 1, sz1 + 1, DF), { tone: "lo" });
  pending.push({ t: "screen", sub: "dse", x0: sx0, x1: sx1, z0: sz0, z1: sz1, y: DF });
  s += `<clipPath id="dseclip"><path transform="${plane}" d="M${sx0} ${-sz1}H${sx1}V${-sz0}H${sx0}Z"/></clipPath>`;
  s += `<g clip-path="url(#dseclip)"><path data-k="scr" class="scr" transform="${plane}" d="M${sx0} ${-sz1}H${sx1}V${-sz0}H${sx0}Z"/>` +
    `<text data-k="scr1" class="scrtext" transform="${plane}" x="${sx0 + 1.6}" y="${-sz1 + 6.2}" font-size="2.7"></text>` +
    `<text data-k="scr2" class="scrtext" transform="${plane}" x="${sx0 + 1.6}" y="${-sz1 + 12.4}" font-size="2.7"></text>` +
    `<text data-k="scr3" class="scrtext dim" transform="${plane}" x="${sx0 + 1.6}" y="${-sz0 - 1.6}" font-size="2.1"></text></g>`;
  // cruceta de navegación
  const nav = [[DX + 42, DZ + 30], [DX + 38, DZ + 25], [DX + 42, DZ + 25], [DX + 46, DZ + 25], [DX + 42, DZ + 20]];
  nav.forEach(([x, z]) => (s += S(box(x - 1.6, DF, 3.2, 0.8, z - 1.6, 3.2, 2, 0.2), { tone: "mid" })));
  // fila de pulsadores de modo
  for (let i = 0; i < 8; i++) s += S(box(DX + 4 + i * 5.4, DF, 4, 0.8, DZ + 4, 4, 2, 0.2), { tone: i === 0 ? "lo" : "mid" });
  // LEDs de estado sobre los pulsadores
  ["led-run", "led-sync", "led-52", "led-alarm"].forEach((key, i) => { s += ledSvg(`${key}`, [DX + 6 + i * 5.4, DF, DZ + 11], 0.8); });
  s += D([at([DX + 2, DF, DZ + 2]), at([DX + DW - 2, DF, DZ + 2]), at([DX + 2, DF, DZ + DH - 2]), at([DX + DW - 2, DF, DZ + DH - 2])], { size: 0.45 });
  s += k.faceTextSvg(k.sideMatrix([DX + 42, DF], DZ + 13, P, "left"), "DSE8610 MKII", { size: 1.9, tone: "lo", anchor: "middle" });
  door.push(s + `</g>`);
}
// anunciador DSE2548
{
  const x = -22, z = 258, w = 16, h = 26;
  SUB = "ann";
  let s = `<g data-part="ann">` + S(box(x, FY, w, 2, z, h, 3, 0.4), { tone: "mid" });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
    s += ledSvg(`ann${r * 2 + c}`, [x + 3 + c * 8, FY + 2, z + 5 + r * 5.6], 0.75);
    s += L(faceSeg([x + 4.6 + c * 8, FY + 2, z + 5 + r * 5.6], [x + 7.2 + c * 8, FY + 2, z + 5 + r * 5.6]), { tone: "faint", free: true });
  }
  door.push(s + `</g>`);
}
// pilotos, selector y paro de emergencia (piezas torneadas hacia el observador)
const lampAt = [[-74, 226], [-64, 226], [-54, 226]];
lampAt.forEach(([x, z], i) => {
  const F = { o: [x, FY, z], a: [0, 1, 0] };
  SUB = "lamp";
  let s = `<g data-part="lamp">` + S(lath([[0, 3.4], [1.2, 3.4], [1.2, 2.6], [2.4, 2.6]], F.o, F.a), { tone: "lo" });
  s += `<g data-k="lamp${i}" class="lamp">` + S(lath([[2.4, 2.3], [3.4, 2.1, 1], [3.9, 1.2, 1], [4.1, 0]], F.o, F.a), { tone: "hi", crease: "none", key: `lamp${i}` }) + `</g>`;
  door.push(s + `</g>`);
});
{
  const F = { o: [-38, FY, 226], a: [0, 1, 0] };
  SUB = "sel";
  let s = `<g data-part="sel">` + S(lath([[0, 3.6], [1.4, 3.6], [1.4, 2.8], [3, 2.8]], F.o, F.a), { tone: "lo" });
  s += `<g data-k="selknob">` + S(box(-40, FY + 3, 4, 2.2, 222.4, 7.2, 2, 0.3), { tone: "mid" }) + `</g>`;
  door.push(s + `</g>`);
}
{
  SUB = "es";
  door.push(`<g data-part="es">` + S(box(-28, FY, 14, 1, 219, 14, 3, 0.3), { className: "estop-plate", tone: "mid" }) +
    S(lath([[0, 3.6], [2, 3.6], [2, 2.4], [4, 2.4]], [-21, FY + 1, 226], [0, 1, 0]), { tone: "lo" }) +
    `<g class="estop">` + S(lath([[4, 2.4], [4.4, 5.4], [5.6, 5.6, 1], [6.6, 4.6, 1], [7, 0]], [-21, FY + 1, 226], [0, 1, 0]), { tone: "hi", crease: "none" }) + `</g></g>`);
}
SUB = null;
door.forEach((s, i) => put(["cab", "cab", "cab", "cab", "cab", "cab", "doc", "dse", "ann", "lamp", "lamp", "lamp", "sel", "es"][i] || "cab", [-50, 106, 200], s, { bias: i }));

/* ---------- marco frontal de B y techo ---------- */
put("cab", [80, 98, 4], S(box(3, 96, 157, 4, 0, 8, 2), { tone: "lo" }), { layer: 8 });
put("cab", [158, -1, 200], S(box(156, -3, 4, 4, 0, 400, 2, 0.3), { tone: "mid" }), { layer: 1 });
put("cab", [80, -1, 396], S(box(3, -3, 157, 4, 396, 4, 2), { tone: "mid" }), { layer: 1 });
put("cab", [0, 0, 0], S(box(-106, -5, 109, 110, 400, 6, 3, 1), { tone: "mid" }) + L(k.planOutline({ x: -100, y: 1, w: 97, d: 98, r: 2 }, 406, P, 3), { tone: "faint" }), { last: true });
[[-90, 10], [-90, 92], [-14, 10], [-14, 92]].forEach(([x, y], i) =>
  put("cab", [0, 0, 0], S(cyl(x, y, 4, 406, 3, P, 20), { tone: "lo" }) + S(cyl(x, y, 2, 409, 4, P, 16), { tone: "mid" }), { last: true }));

/* ---------- ensamblar ---------- */
items.sort((a, b) => a.depth - b.depth);
const body = items.map((it) => `<g class="pc" data-part="${it.part}" data-n="${it.n}">${it.svg}</g>`);
const svg = k.figureSvg({
  width: W, height: H,
  label: "Tablero de un grupo electrógeno en dos secciones. A la izquierda la sección de control con la puerta cerrada y el controlador DSE8610 MKII; a la derecha la sección de fuerza abierta, con la placa de montaje, el interruptor 52G, las barras y los transformadores de corriente.",
  body,
});
const plate = k.plateHtml({
  fig: "Fig 1",
  title: "Tablero del grupo · DSE8610 MKII",
  hint: "Elija un estado · toque una pieza",
  readout: "Dibujo · 0 de " + built + " piezas",
  keys: [
    { mark: "lit", label: "DSE8610 MKII: lo que decide" },
    { mark: "blue", label: "MSC entre DSE" },
    { mark: "green", label: "CAN J1939 al motor" },
    { mark: "dashed", label: "Modbus RTU / TCP al SCADA" },
  ],
  caption: "Sección de control con la puerta cerrada y sección de fuerza sin puerta ni lateral. Las barras salen por la derecha hacia los otros tres grupos. Las cotas son de un tablero de 800 × 2000 × 500 mm por sección; lo marcado (S) en la página se confirma con el plano as-built.",
  body: `<div class="iso-stage" tabindex="0" role="group" aria-label="Tablero del grupo; toque una pieza para ver su ficha">${svg}</div>`,
});
const css = `
.iso{--led-off:#c9c9cc;--led-on:#30a46c;--led-amb:#e8a317;--led-red:#e5484d;--scr-off:#2b2d31;--scr-on:#1b3d8f;--scr-trip:#5a1714;--lamp-g:#30a46c;--lamp-r:#e5484d;--lamp-b:#3e63dd;--es:#d43b31;--esplate:#f2c40f}
.iso[data-theme="dark"]{--led-off:#3a3a3e;--scr-off:#0e0f11}
.iso .led{fill:var(--led-off);stroke:var(--anatomy-lo);stroke-width:.25}
.iso .led[data-s="on"]{fill:var(--led-on)}.iso .led[data-s="amb"]{fill:var(--led-amb)}.iso .led[data-s="red"]{fill:var(--led-red)}
.iso .led[data-blink]{animation:isoBlink 1s steps(2) infinite}
@keyframes isoBlink{50%{fill:var(--led-off)}}
.iso .scr{fill:var(--scr-off)}.iso .scr[data-s="on"]{fill:var(--scr-on)}.iso .scr[data-s="trip"]{fill:var(--scr-trip)}
.iso .scrtext{fill:#f4f6ff;font:600 2.7px ui-monospace,Menlo,monospace}.iso .scrtext.dim{font-size:2.1px}.iso .scrtext.dim{fill:#b9c6f2;font-weight:500}
.iso .win{fill:#30a46c}.iso .win[data-s="closed"]{fill:#e5484d}.iso .win[data-s="trip"]{fill:#f2c40f}
.iso .win-spring{fill:#f2c40f}
.iso .flag-ok{fill:#30a46c}
.iso .lamp[data-s="on"] .iso-top,.iso .lamp[data-s="on"] .iso-shade{fill:var(--c);stroke:var(--c)}
.iso .estop .iso-top,.iso .estop .iso-shade{fill:var(--es);stroke:var(--es)}
.iso .estop-plate .iso-top,.iso .estop-plate .iso-shade{fill:var(--esplate)}
.iso .busglow{fill:none;stroke:#e8a317;stroke-width:1;opacity:0;stroke-dasharray:3 4}
.iso .busglow[data-s="live"]{opacity:.9}.iso .busglow[data-s="flow"]{opacity:1;animation:isoFlow 1.1s linear infinite}
.iso .flowpath{fill:none;stroke:#e8a317;stroke-width:.9;opacity:0;stroke-dasharray:2 3}
.iso .flowpath[data-s="on"]{opacity:1;animation:isoFlow 1s linear infinite}
.iso .commwire{opacity:.28;transition:opacity .4s}.iso .commwire[data-s="on"]{opacity:1}
.iso .commwire[data-s="on"] .iso-line{stroke-dasharray:2.4 1.6;animation:isoFlow 1.2s linear infinite}
.iso .flag{transition:transform .3s}
@keyframes isoFlow{to{stroke-dashoffset:-8}}
.iso .pc{cursor:pointer}.iso .pc[data-hide]{visibility:hidden}
.iso .pc.sel .iso-edge{stroke:var(--anatomy-blue);stroke-width:1}
.iso svg.focus .pc:not(.hl){opacity:.16;transition:opacity .35s}.iso svg .pc{transition:opacity .35s}
@media(prefers-reduced-motion:reduce){.iso .led[data-blink],.iso .flowpath,.iso .commwire .iso-line{animation:none}}
`;
const live = `
const STATES=${JSON.stringify(STATES)};
const FLAG_OUT=${JSON.stringify(k.translateAlong(P, [0, 2.2, 0]))};
const stage=document.querySelector(".iso-stage"),svg=stage.querySelector("svg");
const readout=document.querySelector("[data-readout]");
const still=matchMedia("(prefers-reduced-motion: reduce)");
const q=(s)=>svg.querySelectorAll(s);
const pcs=[...q(".pc")].sort((a,b)=>a.dataset.n-b.dataset.n);
let current=STATES.find(s=>s.k==="par"),assembled=false;
function setState(st){current=st;
 q("[data-k^=led]").forEach(e=>{const v=st.leds[e.dataset.k]||"";e.removeAttribute("data-blink");if(v){e.dataset.s=v.replace("!","");if(v.endsWith("!"))e.dataset.blink=""}else e.removeAttribute("data-s")});
 q("[data-k^=ann]").forEach((e,i)=>{if(st.k==="trip"&&i===1){e.dataset.s="red";e.dataset.blink=""}else if(st.k!=="off"&&i===0){e.dataset.s="on";e.removeAttribute("data-blink")}else{e.removeAttribute("data-s");e.removeAttribute("data-blink")}});
 const scr=svg.querySelector("[data-k=scr]");scr.dataset.s=st.k==="off"?"off":st.k==="trip"?"trip":"on";
 ["scr1","scr2","scr3"].forEach((key,i)=>{svg.querySelector("[data-k="+key+"]").textContent=st.scr[i]||""});
 q("[data-k^=lamp]").forEach((e,i)=>{if(st.lamps[i]){e.dataset.s="on";e.style.setProperty("--c",["var(--lamp-g)","var(--lamp-r)","var(--lamp-b)"][i])}else e.removeAttribute("data-s")});
 const w=svg.querySelector("[data-k=win52]");w.dataset.s=["open","closed","trip"][st.g52];
 svg.querySelector("[data-k=flag]").setAttribute("transform",st.g52===2?FLAG_OUT:"");
 q("[data-k=busglow]").forEach(e=>e.dataset.s=st.bus===2&&st.g52===1?"flow":st.bus?"live":"");
 q(".commwire").forEach(e=>{const key=e.dataset.k.slice(2);e.dataset.s=st.flow.includes(key)?"on":""});
 svg.querySelector("[data-k=selknob]").setAttribute("transform",st.k==="rem"?${JSON.stringify(k.translateAlong(P, [3, 0, 0]))}:"");
 if(assembled)readout.textContent=st.read;
 document.dispatchEvent(new CustomEvent("tablero:estado",{detail:st.k}));
}
function assemble(){assembled=false;if(still.matches){pcs.forEach(e=>e.removeAttribute("data-hide"));assembled=true;readout.textContent=current.read;return}
 pcs.forEach(e=>e.dataset.hide="");const t0=performance.now(),dur=2600;
 const step=(t)=>{const n=Math.min(pcs.length,Math.ceil((t-t0)/dur*pcs.length));for(let i=0;i<n;i++)pcs[i].removeAttribute("data-hide");
  readout.textContent=n<pcs.length?"Dibujo · "+n+" de "+pcs.length+" piezas":"Dibujo completo · "+pcs.length+" piezas";
  if(n<pcs.length)requestAnimationFrame(step);else{assembled=true;setTimeout(()=>{if(assembled)readout.textContent=current.read},1400)}};
 requestAnimationFrame(step)}
svg.addEventListener("click",(ev)=>{const g=ev.target.closest(".pc");if(!g)return;q(".pc.sel").forEach(e=>e.classList.remove("sel"));
 const part=(ev.target.closest("[data-part]:not(.pc)")||g).dataset.part;q('.pc[data-part="'+g.dataset.part+'"]').forEach(e=>e.classList.add("sel"));
 document.dispatchEvent(new CustomEvent("tablero:pieza",{detail:part}))});
function highlight(parts){const on=parts&&parts.length;svg.classList.toggle("focus",!!on);
 pcs.forEach(e=>e.classList.toggle("hl",!!on&&(parts.includes(e.dataset.part)||parts.some(p=>e.querySelector('[data-part="'+p+'"]')))))}
window.tablero={setState:(key)=>setState(typeof key==="object"?key:STATES.find(s=>s.k===key)),assemble,highlight,states:STATES};
setState(current);assemble();
`;
writeFileSync(join(HERE, "fig-fragment.html"), `<style>${k.ISO_CSS}${css}</style>\n${plate}\n<script type="module">${(kitScript() + "\n" + live).replace(/<\/(script)/gi, "<\\/$1")}</script>`);
writeFileSync(join(HERE, theme === "dark" ? "tablero-dark.html" : "tablero.html"), k.pageHtml({ title: "Tablero DSE", theme, body: `<style>${css}</style>` + plate, script: kitScript() + live, width: 760 }));
const geo = [...items].sort((a, b) => a.n - b.n).filter((it) => it.geo.length).map((it) => ({ part: it.part, n: it.n, g: it.geo }));
writeFileSync(join(HERE, "geo.json"), JSON.stringify({ parts: geo, states: STATES }));
console.log("ítems", items.length, "piezas de armado", built, "con geometría 3D", geo.length, "formas", geo.reduce((a, b) => a + b.g.length, 0));

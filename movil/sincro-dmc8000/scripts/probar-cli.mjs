// Prueba de extremo a extremo: ejecuta la CLI compilada como lo haría un agente.
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const correr = (args, entrada) => spawnSync(process.execPath, ["bin/sincro.mjs", ...args], { encoding: "utf8", input: entrada });

let r = correr(["ayuda"]);
assert.equal(r.status, 0); assert.match(r.stdout, /decodificar/);

r = correr(["cierre", "--kva", "800", "--v-gen", "480", "--v-red", "480", "--f-gen", "60", "--f-red", "60", "--fase", "40", "--t-cierre", "60", "--json"]);
assert.equal(r.status, 2, "no cerrar debe salir con 2");
assert.equal(JSON.parse(r.stdout).datos.resultado.permiteCierre, false);

r = correr(["cierre", "--kva", "800"]);
assert.equal(r.status, 1); assert.match(r.stderr, /Faltan/); assert.equal(r.stdout, "");

r = correr(["tramas", "--json"]);
const tramas = JSON.parse(r.stdout).datos;
assert.equal(tramas[0].peticion, "0A 03 04 05 00 5A D5 BB");

r = correr([], "ventana --kva 2000\nsalir\n");
assert.equal(r.status, 0); assert.match(r.stdout, /Δf ≤ 0.1 Hz/);

console.log("probar-cli: 5 escenarios por subproceso OK");

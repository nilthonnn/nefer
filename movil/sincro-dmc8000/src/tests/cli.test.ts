import { describe, expect, it } from "vitest";
import { dividirLinea, ejecutar } from "../cli/comandos";
import { evaluarCierre } from "../domain/sincronismo";
import { bloquesDeLectura, direccion, EQUIPOS, type Magnitud } from "../domain/gencomm";
import { respuestaLectura } from "../domain/modbus";

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join(" ");

/** Simula un DSE8610 MKII: arma las respuestas FC03 a partir de valores físicos. */
function respuestas(valores: Partial<Record<Magnitud, number>>, esclavo = 10): string[] {
  const regs = new Map<number, number>();
  for (const r of EQUIPOS.dse8610.mapa) {
    const v = valores[r.magnitud];
    if (v === undefined || r.pagina === null || r.offset === null) continue;
    let crudo = Math.round(v / r.escala);
    if (crudo < 0) crudo += 2 ** (16 * r.palabras);
    const d = direccion(r.pagina, r.offset);
    if (r.palabras === 2) { regs.set(d, Math.floor(crudo / 0x10000)); regs.set(d + 1, crudo % 0x10000); } else regs.set(d, crudo);
  }
  return bloquesDeLectura(EQUIPOS.dse8610.mapa).map((b) =>
    hex(respuestaLectura(esclavo, Array.from({ length: b.cantidad }, (_, i) => regs.get(b.inicio + i) ?? 0))));
}

// GenComm da la frecuencia en pasos de 0.1 Hz: 60.05 no existe en el cable.
const BUENO = { fGen: 60.1, fRed: 60, vGen: 482, vRed: 480, rotGen: 1, rotRed: 1, kWGen: 400000, fp: 0.95, rpm: 1800, vBat: 26.4 };

describe("CLI sincro", () => {
  it("cierre da el mismo veredicto que el dominio y sale con 0", () => {
    const s = ejecutar(["cierre", "--kva", "1000", "--v-gen", "482", "--v-red", "480", "--f-gen", "60,05", "--f-red", "60", "--fase", "5", "--t-cierre", "60", "--json"]);
    const r = evaluarCierre({ kVA: 1000, vGenV: 482, vRedV: 480, fGenHz: 60.05, fRedHz: 60, faseDeg: 5, tCierreMs: 60, rotacionCorrecta: true });
    expect(s.codigo).toBe(0);
    expect(JSON.parse(s.texto).datos.resultado).toEqual(JSON.parse(JSON.stringify(r)));
  });

  it("no cerrar sale con 2; rotación distinta bloquea", () => {
    const base = ["cierre", "--kva=1000", "--v-gen=480", "--v-red=480", "--f-gen=60", "--f-red=60", "--t-cierre=60"];
    expect(ejecutar([...base, "--fase=40"]).codigo).toBe(2);
    expect(ejecutar([...base, "--fase=0", "--rotacion-distinta"]).codigo).toBe(2);
  });

  it("errores de uso salen con 1 y dicen qué falta", () => {
    const s = ejecutar(["cierre", "--kva", "1000"]);
    expect(s.codigo).toBe(1);
    expect(s.texto).toContain("--v-gen");
    expect(ejecutar(["volar"]).texto).toContain("Comando desconocido");
    expect(ejecutar(["ventana", "--kva", "mil"]).texto).toContain("número");
    expect(JSON.parse(ejecutar(["ventana", "--json"]).texto)).toEqual({ codigo: 1, datos: { error: "Faltan: --kva" } });
  });

  it("ventana respeta los tramos de IEEE 1547", () => {
    expect(JSON.parse(ejecutar(["ventana", "--kva", "800", "--json"]).texto).datos).toMatchObject({ dfHz: 0.2, dVPct: 5, dPhiDeg: 15 });
  });

  it("desacople: sin ajustes muestra la referencia; más permisivo bloquea", () => {
    expect(ejecutar(["desacople"]).texto).toContain("56.5 Hz / 0.16 s");
    expect(ejecutar(["desacople", "--uf1", "58.5/300"]).codigo).toBe(0);
    const s = ejecutar(["desacople", "--uf1", "57/300", "--json"]);
    expect(s.codigo).toBe(2);
    expect(ejecutar(["desacople", "--xx", "1/1"]).texto).toContain("Funciones desconocidas");
  });

  it("equipos y tramas salen del mismo mapa GenComm", () => {
    const eq = JSON.parse(ejecutar(["equipos", "--equipo", "dse8610", "--json"]).texto).datos[0];
    expect(eq.mapa.find((r: { magnitud: string }) => r.magnitud === "fGen").direccion).toBe(1031);
    const tr = JSON.parse(ejecutar(["tramas", "--esclavo", "10", "--json"]).texto).datos;
    expect(tr).toHaveLength(bloquesDeLectura(EQUIPOS.dse8610.mapa).length);
    expect(tr[0].peticion).toMatch(/^0A 03 /);
  });

  it("flujo completo: tramas → respuestas del controlador → lectura → veredicto", () => {
    const tramas = respuestas(BUENO).flatMap((t) => ["--trama", t]);
    const lectura = ejecutar(["decodificar", ...tramas, "--json"]);
    expect(lectura.codigo).toBe(0);
    const m = JSON.parse(lectura.texto).datos.medidas;
    expect(JSON.parse(lectura.texto).datos.avisos[0]).toContain("pasos de 0.1 Hz");
    expect(m).toMatchObject({ fGenHz: 60.1, fRedHz: 60, vGenV: 482, vRedV: 480, rotacionCorrecta: true });
    expect(ejecutar(["decodificar", ...tramas, "--kva", "1000", "--fase", "3", "--t-cierre", "60"]).codigo).toBe(0);
    expect(ejecutar(["decodificar", ...tramas, "--kva", "1000", "--fase", "30", "--t-cierre", "60"]).codigo).toBe(2);
  });

  it("decodificar rechaza CRC malo, número de tramas y rotación no informada", () => {
    const [t1, t2] = respuestas(BUENO);
    const mala = t1!.slice(0, -2) + (t1!.endsWith("00") ? "01" : "00");
    expect(ejecutar(["decodificar", "--trama", mala, "--trama", t2!]).texto).toContain("CRC");
    expect(ejecutar(["decodificar", "--trama", t1!]).texto).toContain("necesita 2");
    const sinRot = respuestas({ ...BUENO, rotGen: 0 }).flatMap((t) => ["--trama", t]);
    expect(ejecutar(["decodificar", ...sinRot, "--kva", "1000", "--fase", "3", "--t-cierre", "60"]).texto).toContain("rotación");
  });

  it("el REPL parte líneas respetando comillas", () => {
    expect(dividirLinea(`decodificar --trama "0A 03 02" --json`)).toEqual(["decodificar", "--trama", "0A 03 02", "--json"]);
  });
});

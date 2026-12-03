import { describe, expect, it } from "vitest";
import { BORNE_POR_CONFIRMAR, CLASES, COLOR_CSS, armarCableado, revisarCableado } from "../domain/cableado";
import { PLACAS } from "../domain/placa";
import { termino } from "../domain/glosario";

const C = armarCableado(PLACAS.EG088!, "G3", ["G4", "G5"]);
const todos = C.cables.flatMap((w) => w.conductores);

describe("cableado EMCP 4.4 ↔ DSE8610 MKII", () => {
  it("es coherente: extremos, códigos únicos, tierra presente", () => {
    expect(revisarCableado(C)).toEqual([]);
  });

  it("colores IEC 60445 en fuerza y verde/amarillo solo en tierra", () => {
    const w01 = C.cables.find((w) => w.id === "W01")!;
    expect(w01.conductores.map((k) => k.color)).toEqual(["marrón", "negro", "gris", "azul claro"]);
    expect(todos.filter((k) => k.color === "verde/amarillo").map((k) => k.codigo)).toEqual(["G3-PE"]);
    for (const k of todos) expect(COLOR_CSS[k.color]).toMatch(/^#/);
    for (const w of C.cables) expect(CLASES[w.clase]).toBeDefined();
  });

  it("J1939 amarillo (H) y verde (L)", () => {
    const j = C.cables.find((w) => w.id === "W13")!.conductores;
    expect(j.find((k) => k.senal === "CAN-H")!.color).toBe("amarillo");
    expect(j.find((k) => k.senal === "CAN-L")!.color).toBe("verde");
  });

  it("códigos con el grupo delante, TC desde la In de placa", () => {
    for (const k of todos) expect(k.codigo).toMatch(/^(G3-|MSC-)/);
    expect(C.cables.find((w) => w.id === "W05")!.titulo).toContain("1500/5 A");
  });

  it("no inventa bornes del DSE ni del EMCP", () => {
    const ext = todos.flatMap((k) => [k.desde, k.hasta]).filter((t) => /^(DSE|EMCP) (entrada|salida|común)|^DSE G\d+ MSC/.test(t));
    expect(ext.length).toBeGreaterThan(5);
    for (const t of ext) expect(t).toContain(BORNE_POR_CONFIRMAR);
  });

  it("enlaces al glosario válidos y grupo bien escrito", () => {
    for (const x of [...C.cables, ...C.componentes]) for (const id of x.terminos) expect(termino(id), id).toBeDefined();
    expect(() => armarCableado(PLACAS.EG088!, "3", [])).toThrow();
  });

  it("detecta un código repetido", () => {
    const malo = { ...C, cables: [...C.cables, { ...C.cables[0]!, id: "W99" }] };
    expect(revisarCableado(malo).some((p) => p.includes("repetido"))).toBe(true);
  });
});

describe("velocidad por J1939 directo al ECM", () => {
  it("no hay polarización analógica de velocidad; W10 es bus J1939 del DSE al ECM", () => {
    expect(todos.some((k) => k.codigo.includes("-SB"))).toBe(false);
    const w10 = C.cables.find((w) => w.id === "W10")!;
    expect(w10).toMatchObject({ clase: "bus", desde: "dse", hasta: "ecm" });
    expect(w10.conductores.map((k) => k.color)).toEqual(["amarillo", "verde", "malla"]);
    expect(w10.notas.join(" ")).toContain("TSC1");
  });
  it("el bus tiene dos tramos con códigos distintos", () => {
    expect(todos.filter((k) => /CAN\d-H$/.test(k.codigo)).map((k) => k.codigo)).toEqual(["G3-CAN2-H", "G3-CAN1-H"]);
  });
  it("el glosario y el unifilar lo dicen", () => {
    expect(termino("j1939")!.definicion).toContain("TSC1");
  });
});

describe("bornes de la hoja de datos DSE8610 MKII (8610-02) y del CDVR", () => {
  const hilo = (c: string) => todos.find((k) => k.codigo === c)!;
  it("cada señal del DSE va a su bloque oficial", () => {
    expect(hilo("G3-CAN2-H").desde).toContain("bornes 26–28");
    expect(hilo("MSC-H").desde).toContain("bornes 32–34");
    expect(hilo("G3-VR+").desde).toContain("bornes 38–39");
    expect(hilo("G3-VG-L1").hasta).toContain("bornes 44–47");
    expect(hilo("G3-VB-L1").hasta).toContain("bornes 48–51");
    expect(hilo("G3-CT-L1").hasta).toContain("bornes 52–56");
    expect(hilo("G3-52C").desde).toContain("bornes 7–14");
  });
  it("la polarización de tensión llega al CDVR P12-6 (+) y P12-3 (−)", () => {
    expect(hilo("G3-VR+").hasta).toBe("CDVR P12-6 (A, +)");
    expect(hilo("G3-VR−").hasta).toBe("CDVR P12-3 (B, −)");
  });
});

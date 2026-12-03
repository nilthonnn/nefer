import { describe, expect, it } from "vitest";
import { crc16, interpretarRespuesta, peticionLectura, respuestaLectura } from "../domain/modbus";
import { EQUIPOS, MAPA_PLANTILLA, aMedidas, bloquesDeLectura, decodificar, direccion, leerMapa, validarMapa, type Registro } from "../domain/gencomm";
import { EnlaceModbus, type PuertoBytes } from "../storage/serial";

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join(" ");

describe("Modbus RTU", () => {
  it("CRC del ejemplo clásico 01 03 00 00 00 0A → C5 CD", () => {
    expect(hex(peticionLectura(1, 0, 10))).toBe("01 03 00 00 00 0a c5 cd");
    expect(crc16(Uint8Array.from([0x01, 0x03, 0x00, 0x00, 0x00, 0x0a]))).toBe(0xcdc5);
  });
  it("interpreta una respuesta y detecta CRC malo", () => {
    const r = respuestaLectura(5, [600, 0xffff]);
    expect(interpretarRespuesta(r, 5, 2)).toEqual([600, 0xffff]);
    const mala = Uint8Array.from(r); mala[3] = (mala[3] ?? 0) ^ 1;
    expect(() => interpretarRespuesta(mala, 5, 2)).toThrow(/CRC/);
    expect(() => interpretarRespuesta(r, 6, 2)).toThrow(/esclavo/);
  });
  it("traduce excepciones", () => {
    const base = [1, 0x83, 2];
    const crc = crc16(Uint8Array.from(base));
    expect(() => interpretarRespuesta(Uint8Array.from([...base, crc & 0xff, crc >>> 8]), 1, 1)).toThrow(/dirección no válida/);
  });
  it("valida límites de la petición", () => {
    expect(() => peticionLectura(0, 0, 1)).toThrow();
    expect(() => peticionLectura(1, 0, 126)).toThrow();
  });
});

describe("mapa GenComm", () => {
  const reg = (p: Partial<Registro>): Registro => ({ ...(MAPA_PLANTILLA[0] as Registro), ...p });
  it("dirección = página × 256 + offset", () => expect(direccion(4, 7)).toBe(1031));
  it("agrupa lecturas contiguas sin cruzar página", () => {
    const mapa = [reg({ pagina: 4, offset: 5 }), reg({ pagina: 4, offset: 8, palabras: 2 }), reg({ pagina: 5, offset: 0 }), reg({ pagina: null, offset: null })];
    expect(bloquesDeLectura(mapa)).toEqual([{ inicio: 1029, cantidad: 5 }, { inicio: 1280, cantidad: 1 }]);
  });
  it("decodifica 16 y 32 bits, signo, escala y sin-dato", () => {
    const regs = new Map([[1031, 601], [1040, 0x0000], [1041, 4800], [1050, 0xffff], [1051, 0xfc18], [1060, 0xffff]]);
    expect(decodificar(reg({ pagina: 4, offset: 7, escala: 0.1 }), regs)).toEqual({ ok: true, valor: 60.1 });
    expect(decodificar(reg({ pagina: 4, offset: 16, palabras: 2, escala: 0.1 }), regs)).toMatchObject({ ok: true, valor: 480 });
    const neg = decodificar(reg({ pagina: 4, offset: 26, palabras: 2, conSigno: true, escala: 1 }), regs);
    expect(neg).toEqual({ ok: true, valor: -1000 });
    expect(decodificar(reg({ pagina: 4, offset: 36 }), regs)).toEqual({ ok: false, motivo: "sin dato: no implementado en este equipo" });
    expect(decodificar(reg({ pagina: null }), regs).ok).toBe(false);
  });
  it("pasa f y V a la pantalla de sincronismo", () => {
    const mapa = [reg({ magnitud: "fGen", pagina: 4, offset: 7 }), reg({ magnitud: "fRed", pagina: null })];
    expect(aMedidas(leerMapa(mapa, new Map([[1031, 600]])))).toEqual({ fGenHz: 60 });
  });
  it("valida un mapa importado", () => {
    expect(validarMapa(MAPA_PLANTILLA)).toHaveLength(MAPA_PLANTILLA.length);
    expect(() => validarMapa([{ ...MAPA_PLANTILLA[0], offset: 300 }])).toThrow();
    expect(() => validarMapa([{ ...MAPA_PLANTILLA[0], magnitud: "x" }])).toThrow();
  });
  it("direcciones según GenComm v2.228PKH (págs. 4 y 6)", () => {
    const dir = (e: keyof typeof EQUIPOS, m: string) => {
      const r = EQUIPOS[e].mapa.find((x) => x.magnitud === m);
      return r && r.pagina !== null && r.offset !== null ? direccion(r.pagina, r.offset) : -1;
    };
    // DSE8610: grupo contra barra
    expect([dir("dse8610", "fGen"), dir("dse8610", "vGen"), dir("dse8610", "fRed"), dir("dse8610", "vRed")]).toEqual([1031, 1038, 1091, 1098]);
    expect([dir("dse8610", "kWGen"), dir("dse8610", "fp"), dir("dse8610", "rotGen"), dir("dse8610", "rotRed")]).toEqual([1536, 1557, 1073, 1118]);
    // DSE8660: barra contra red
    expect([dir("dse8660", "fGen"), dir("dse8660", "fRed"), dir("dse8660", "vRed"), dir("dse8660", "kWGen"), dir("dse8660", "fp")]).toEqual([1091, 1059, 1066, 1584, 1605]);
    expect(MAPA_PLANTILLA.every((r) => r.verificado)).toBe(true);
    // los 32 bits empiezan en dirección par (GenComm 10, nota 17)
    for (const e of Object.values(EQUIPOS)) for (const r of e.mapa) {
      if (r.palabras === 2 && r.pagina !== null && r.offset !== null) expect(direccion(r.pagina, r.offset) % 2).toBe(0);
    }
  });
  it("cada preset se lee en pocos bloques y nunca parte un valor de 32 bits", () => {
    expect(bloquesDeLectura(EQUIPOS.dse8610.mapa)).toEqual([{ inicio: 1029, cantidad: 90 }, { inicio: 1536, cantidad: 22 }]);
    const r = (offset: number, palabras: 1 | 2) => ({ ...(MAPA_PLANTILLA[0] as Registro), pagina: 4, offset, palabras });
    const b = bloquesDeLectura([r(0, 1), r(124, 2)]);
    expect(b).toEqual([{ inicio: 1024, cantidad: 1 }, { inicio: 1148, cantidad: 2 }]);
  });
  it("rotación: iguales ⇒ correcta, distintas ⇒ incorrecta, indeterminada ⇒ no se toca", () => {
    const mapa = EQUIPOS.dse8610.mapa.filter((x) => x.magnitud === "rotGen" || x.magnitud === "rotRed");
    expect(aMedidas(leerMapa(mapa, new Map([[1073, 1], [1118, 1]])))).toEqual({ rotacionCorrecta: true });
    expect(aMedidas(leerMapa(mapa, new Map([[1073, 1], [1118, 2]])))).toEqual({ rotacionCorrecta: false });
    expect(aMedidas(leerMapa(mapa, new Map([[1073, 0], [1118, 1]])))).toEqual({});
  });
  it("centinela de 32 bits con signo: sobre rango", () => {
    const kw = EQUIPOS.dse8610.mapa.find((x) => x.magnitud === "kWGen") as Registro;
    expect(decodificar(kw, new Map([[1536, 0x7fff], [1537, 0xfffe]]))).toEqual({ ok: false, motivo: "sin dato: sobre el rango medible" });
    expect(decodificar(kw, new Map([[1536, 0x000c], [1537, 0x3500]]))).toEqual({ ok: true, valor: 800 });
  });
});

/** Esclavo simulado: responde a cada petición con los registros pedidos. */
function esclavoSimulado(esclavo: number, memoria: Map<number, number>, callar = false): PuertoBytes {
  let enviar: (b: Uint8Array) => void = () => {};
  const readable = new ReadableStream<Uint8Array>({ start(c) { enviar = (b) => c.enqueue(b); } });
  const writable = new WritableStream<Uint8Array>({
    write(p) {
      if (callar || p[0] !== esclavo) return;
      const inicio = ((p[2] ?? 0) << 8) | (p[3] ?? 0); const n = ((p[4] ?? 0) << 8) | (p[5] ?? 0);
      const r = respuestaLectura(esclavo, Array.from({ length: n }, (_, i) => memoria.get(inicio + i) ?? 0));
      setTimeout(() => { enviar(r.subarray(0, 3)); enviar(r.subarray(3)); }, 5); // llega en dos pedazos
    },
  });
  return { readable, writable };
}

describe("enlace sobre puerto", () => {
  it("lee del esclavo simulado aunque la respuesta llegue partida", async () => {
    const e = new EnlaceModbus(esclavoSimulado(3, new Map([[1031, 600], [1032, 4800]])));
    expect(await e.leer(3, 1031, 2)).toEqual([600, 4800]);
    expect(await e.leer(3, 1031, 1)).toEqual([600]);
    await e.cerrar();
  });
  it("da error por tiempo si nadie responde", async () => {
    const e = new EnlaceModbus(esclavoSimulado(3, new Map(), true));
    await expect(e.leer(3, 0, 1, 50)).rejects.toThrow(/Sin respuesta/);
    await e.cerrar();
  });
});

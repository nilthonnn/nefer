import { describe, expect, it } from "vitest";
import { crc16, interpretarRespuesta, peticionLectura, respuestaLectura } from "../domain/modbus";
import { MAPA_PLANTILLA, aMedidas, bloquesDeLectura, decodificar, direccion, leerMapa, validarMapa, type Registro } from "../domain/gencomm";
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
    expect(decodificar(reg({ pagina: 4, offset: 36 }), regs)).toEqual({ ok: false, motivo: "sin dato en el equipo" });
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
  it("la plantilla no marca nada como verificado", () => {
    expect(MAPA_PLANTILLA.every((r) => !r.verificado)).toBe(true);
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

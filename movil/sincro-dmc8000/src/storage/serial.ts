/**
 * Enlace Modbus RTU sobre Web Serial (adaptador USB–RS485). Solo lectura.
 * Web Serial existe en Chrome y Edge de escritorio; en otros navegadores no hay puerto.
 */
import { ErrorModbus, interpretarRespuesta, largoRespuesta, peticionLectura } from "../domain/modbus";

/** Lo mínimo de un puerto serie que usa el enlace (así se puede probar sin hardware). */
export interface PuertoBytes {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}

interface PuertoSerie extends PuertoBytes {
  open(o: { baudRate: number; parity: "none" | "even" | "odd"; stopBits: 1 | 2; dataBits: 8 }): Promise<void>;
  close(): Promise<void>;
}
interface SerialNav { requestPort(): Promise<PuertoSerie> }

export function hayWebSerial(): boolean {
  return typeof navigator !== "undefined" && "serial" in navigator;
}

export interface OpcionesSerie { baudios: number; paridad: "none" | "even" | "odd"; bitsParada: 1 | 2 }

export class EnlaceModbus {
  private buffer: number[] = [];
  private cola: Promise<unknown> = Promise.resolve();
  private lector: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private cerrado = false;
  private esperando: (() => void) | null = null;

  constructor(private readonly puerto: PuertoBytes, private readonly cerrarPuerto: () => Promise<void> = async () => {}) {
    void this.bombear();
  }

  static async abrir(o: OpcionesSerie): Promise<EnlaceModbus> {
    if (!hayWebSerial()) throw new Error("Este navegador no tiene Web Serial: use Chrome o Edge en computadora");
    const serial = (navigator as unknown as { serial: SerialNav }).serial;
    const p = await serial.requestPort();
    await p.open({ baudRate: o.baudios, parity: o.paridad, stopBits: o.bitsParada, dataBits: 8 });
    return new EnlaceModbus(p, () => p.close());
  }

  private async bombear(): Promise<void> {
    if (!this.puerto.readable) return;
    this.lector = this.puerto.readable.getReader();
    try {
      for (;;) {
        const { value, done } = await this.lector.read();
        if (done) break;
        if (value) { this.buffer.push(...value); this.esperando?.(); }
      }
    } catch { /* puerto cerrado o desconectado */ }
    finally { this.cerrado = true; this.esperando?.(); }
  }

  /** Lee `cantidad` registros desde `inicio` (función 03). Las lecturas se hacen de a una. */
  leer(esclavo: number, inicio: number, cantidad: number, timeoutMs = 1000): Promise<number[]> {
    const tarea = this.cola.then(() => this.leerAhora(esclavo, inicio, cantidad, timeoutMs));
    this.cola = tarea.catch(() => undefined);
    return tarea;
  }

  private async leerAhora(esclavo: number, inicio: number, cantidad: number, timeoutMs: number): Promise<number[]> {
    if (this.cerrado || !this.puerto.writable) throw new ErrorModbus("Puerto cerrado");
    this.buffer = [];
    const escritor = this.puerto.writable.getWriter();
    try { await escritor.write(peticionLectura(esclavo, inicio, cantidad)); } finally { escritor.releaseLock(); }

    const esperado = largoRespuesta(cantidad);
    const limite = Date.now() + timeoutMs;
    for (;;) {
      const excepcion = this.buffer.length >= 5 && this.buffer[1] === 0x83;
      if (excepcion || this.buffer.length >= esperado) {
        return interpretarRespuesta(Uint8Array.from(this.buffer.slice(0, excepcion ? 5 : esperado)), esclavo, cantidad);
      }
      if (this.cerrado) throw new ErrorModbus("Se desconectó el puerto");
      const resta = limite - Date.now();
      if (resta <= 0) throw new ErrorModbus("Sin respuesta: revisar número de esclavo, cableado A/B, velocidad y paridad");
      await new Promise<void>((ok) => {
        const t = setTimeout(ok, resta);
        this.esperando = () => { clearTimeout(t); ok(); };
      });
      this.esperando = null;
    }
  }

  async cerrar(): Promise<void> {
    this.cerrado = true;
    try { await this.lector?.cancel(); } catch { /* ya cerrado */ }
    await this.cerrarPuerto();
  }
}

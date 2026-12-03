/**
 * Modbus RTU, solo lectura (función 03, Read Holding Registers).
 * Trama: esclavo · función · datos · CRC-16/MODBUS (byte bajo primero).
 */

export function crc16(bytes: Uint8Array): number {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
  }
  return crc;
}

function conCrc(cuerpo: number[]): Uint8Array {
  const sin = Uint8Array.from(cuerpo);
  const crc = crc16(sin);
  return Uint8Array.from([...cuerpo, crc & 0xff, crc >>> 8]);
}

export const MAX_REGISTROS = 125;

export function peticionLectura(esclavo: number, direccion: number, cantidad: number): Uint8Array {
  if (!Number.isInteger(esclavo) || esclavo < 1 || esclavo > 247) throw new RangeError("Esclavo Modbus entre 1 y 247");
  if (!Number.isInteger(direccion) || direccion < 0 || direccion > 0xffff) throw new RangeError("Dirección fuera de rango");
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_REGISTROS) throw new RangeError(`Entre 1 y ${MAX_REGISTROS} registros por lectura`);
  if (direccion + cantidad - 1 > 0xffff) throw new RangeError("La lectura pasa de la dirección 65535");
  return conCrc([esclavo, 0x03, direccion >>> 8, direccion & 0xff, cantidad >>> 8, cantidad & 0xff]);
}

/** Bytes que debe tener la respuesta normal a una lectura de `cantidad` registros. */
export function largoRespuesta(cantidad: number): number {
  return 5 + 2 * cantidad;
}

const EXCEPCIONES: Record<number, string> = {
  1: "función no admitida",
  2: "dirección no válida (registro no existe en este equipo)",
  3: "valor no válido",
  4: "falla del esclavo",
  6: "esclavo ocupado",
};

export class ErrorModbus extends Error {}

export function interpretarRespuesta(trama: Uint8Array, esclavo: number, cantidad: number): number[] {
  if (trama.length < 5) throw new ErrorModbus("Respuesta incompleta");
  const crc = crc16(trama.subarray(0, trama.length - 2));
  const crcTrama = (trama[trama.length - 2] ?? 0) | ((trama[trama.length - 1] ?? 0) << 8);
  if (crc !== crcTrama) throw new ErrorModbus("CRC incorrecto: ruido en la línea, velocidad o paridad distintas");
  if (trama[0] !== esclavo) throw new ErrorModbus(`Respondió el esclavo ${trama[0]}, se esperaba ${esclavo}`);
  const funcion = trama[1] ?? 0;
  if (funcion === 0x83) {
    const cod = trama[2] ?? 0;
    throw new ErrorModbus(`Excepción ${cod}: ${EXCEPCIONES[cod] ?? "desconocida"}`);
  }
  if (funcion !== 0x03) throw new ErrorModbus(`Función inesperada 0x${funcion.toString(16)}`);
  if (trama[2] !== 2 * cantidad || trama.length !== largoRespuesta(cantidad)) throw new ErrorModbus("Cantidad de datos distinta a la pedida");
  const regs: number[] = [];
  for (let i = 0; i < cantidad; i++) regs.push(((trama[3 + 2 * i] ?? 0) << 8) | (trama[4 + 2 * i] ?? 0));
  return regs;
}

/** Arma una respuesta válida; sirve para pruebas y para un esclavo simulado. */
export function respuestaLectura(esclavo: number, regs: readonly number[]): Uint8Array {
  const datos = regs.flatMap((r) => [(r >>> 8) & 0xff, r & 0xff]);
  return conCrc([esclavo, 0x03, 2 * regs.length, ...datos]);
}

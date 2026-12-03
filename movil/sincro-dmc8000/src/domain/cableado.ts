/**
 * Interconexión de un grupo CAT (EMCP 4.4 en la cabina) con su DSE8610 MKII en el
 * tablero de sincronismo: componentes, cables, conductores, colores y códigos.
 *
 * Colores: IEC 60445 (fases, neutro, tierra) e IEC 60204-1 §13.2 (circuitos de
 * control); bus J1939 según SAE J1939/11. Lo que depende del tablero instalado o
 * de la configuración (bornes, rangos, secciones) va marcado como supuesto (S) o
 * como dato que falta: los números de borne se toman del manual de cada equipo y
 * se confirman en sitio, no se adivinan.
 */
import type { PlacaGrupo } from "./placa";
import { corrienteNominal, entero, relacionTC } from "./unifilar";

export type Color =
  | "marrón" | "negro" | "gris" | "azul claro" | "verde/amarillo"
  | "rojo" | "azul oscuro" | "naranja" | "amarillo" | "verde" | "blanco" | "malla";

/** Color de dibujo de cada color de conductor (en pantalla). */
export const COLOR_CSS: Record<Color, string> = {
  "marrón": "#8b5a2b", "negro": "#1f1f1f", "gris": "#8a8a8a", "azul claro": "#5aa9e6", "verde/amarillo": "#3f9b3f",
  "rojo": "#d23a2f", "azul oscuro": "#1d3f9a", "naranja": "#e07b00", "amarillo": "#e3c100", "verde": "#2e8b57",
  "blanco": "#f2f2f2", "malla": "#b0a890",
};

export type Clase = "potencia" | "pe" | "medida" | "tc" | "cc" | "externo" | "analogica" | "bus";

export const CLASES: Record<Clase, { nombre: string; colores: string; norma: string; trazo: Color }> = {
  potencia: { nombre: "Fuerza 480 V", colores: "L1 marrón, L2 negro, L3 gris, N azul claro", norma: "IEC 60445", trazo: "marrón" },
  pe: { nombre: "Tierra de protección", colores: "verde/amarillo, solo para PE", norma: "IEC 60445, IEC 60204-1 §13.2.2", trazo: "verde/amarillo" },
  medida: { nombre: "Medición de tensión", colores: "como la fase de la que sale (marrón, negro, gris, azul claro)", norma: "IEC 60445", trazo: "gris" },
  tc: { nombre: "Secundario de TC", colores: "negro con marcador en cada punta (S: práctica de tablero)", norma: "IEC 61869-2 (marcas S1/S2)", trazo: "negro" },
  cc: { nombre: "Control 24 Vcc", colores: "azul oscuro", norma: "IEC 60204-1 §13.2.4", trazo: "azul oscuro" },
  externo: { nombre: "Control que viene de otra fuente", colores: "naranja: sigue con tensión aunque se abra el seccionador del tablero", norma: "IEC 60204-1 §13.2.4", trazo: "naranja" },
  analogica: { nombre: "Señal analógica", colores: "par trenzado apantallado; colores del par anotados en el plano (S)", norma: "Manual del fabricante", trazo: "blanco" },
  bus: { nombre: "Bus de datos", colores: "J1939: CAN-H amarillo, CAN-L verde. MSC y RS485: par de 120 Ω, colores del fabricante del cable", norma: "SAE J1939/11, ISO 11898", trazo: "amarillo" },
};

export type Lugar = "grupo" | "tablero";

export interface Componente { id: string; nombre: string; lugar: Lugar; detalle: string[]; terminos: string[] }

export interface Conductor { codigo: string; senal: string; color: Color; desde: string; hasta: string }

export interface Cable {
  id: string; clase: Clase; titulo: string; desde: string; hasta: string;
  tipo: string; conductores: Conductor[]; notas: string[]; terminos: string[];
}

export interface Cableado { tag: string; grupo: string; componentes: Componente[]; cables: Cable[] }

/** Borne que no se publica aquí: se copia del manual del equipo y se confirma en sitio. */
export const BORNE_POR_CONFIRMAR = "borne según manual (confirmar en sitio)";

/**
 * Bloques de bornes del DSE8610 MKII según su hoja de datos oficial (parte 8610-02, Deep Sea Electronics).
 * La hoja da el bloque de cada función; el orden de cada borne dentro del bloque está en las instrucciones
 * de instalación 053-182 y se confirma en sitio.
 */
export const BORNES_DSE8610 = {
  alimentacion: "1–2", paro: "3", salidasCC: "7–14", mscRedundante: "20–22", ecu: "26–28", msc: "32–34",
  gobernador: "35–36", avr: "38–39", libreNC: "40–41", libreNA: "42–43", tensionGrupo: "44–47",
  tensionBarra: "48–51", corriente: "52–56", entradas: "59–70", rs485: "71–76",
} as const;
const dse = (bloque: keyof typeof BORNES_DSE8610) => `bornes ${BORNES_DSE8610[bloque]}, ${BORNE_POR_CONFIRMAR}`;

/**
 * Arma la interconexión del grupo `grupo` (p. ej. "G3") con su placa.
 * `vecinos` son los grupos con los que comparte el enlace MSC.
 */
export function armarCableado(placa: PlacaGrupo, grupo: string, vecinos: readonly string[]): Cableado {
  if (!/^G\d+$/.test(grupo)) throw new RangeError("El grupo se escribe G y un número, p. ej. G3");
  const g = grupo;
  const inA = corrienteNominal(placa.kVA, placa.tensionV);
  const rtc = relacionTC(inA) ?? "por definir";
  const fases = [["L1", "marrón"], ["L2", "negro"], ["L3", "gris"]] as const;
  const conFases = (pre: string, senal: string, desde: string, hasta: string, neutro: boolean): Conductor[] => [
    ...fases.map(([f, c]) => ({ codigo: `${g}-${pre}-${f}`, senal: `${senal} ${f}`, color: c as Color, desde, hasta })),
    ...(neutro ? [{ codigo: `${g}-${pre}-N`, senal: `${senal} N`, color: "azul claro" as Color, desde, hasta }] : []),
  ];

  const componentes: Componente[] = [
    { id: "alt", lugar: "grupo", nombre: `Alternador ${placa.alternador}`, terminos: ["avr", "kva"], detalle: [
      `${entero(placa.kVA)} kVA, ${placa.tensionV} V, ${entero(placa.corrienteA)} A, ${placa.conexion.toLowerCase()}.`,
      "Bornes T1, T2, T3 = fases; T4-T5-T6 unidos forman el neutro (6 terminales en estrella, NEMA MG 1).",
      "Regulador de tensión Cat (CDVR) en la caja de bornes (S: confirme el modelo en la placa del regulador).",
      `Excitación de placa ${placa.excitacion.tensionV} V / ${placa.excitacion.corrienteA} A.`,
    ] },
    { id: "ecm", lugar: "grupo", nombre: `Motor ${placa.motor} y su ECM`, terminos: ["gobernador", "j1939"], detalle: [
      `${placa.rpm} rpm. El ECM (módulo electrónico del motor) dosifica el combustible: es el gobernador.`,
      "En el bus J1939 con el EMCP 4.4 y el DSE: recibe del DSE la orden de velocidad (TSC1). Familia del ECM (ADEM) por confirmar en su etiqueta (S).",
      "Debe tener habilitado el control de velocidad por J1939 y aceptar la dirección del DSE; si no, ignora el TSC1 (se ajusta con el ET de Cat).",
    ] },
    { id: "emcp", lugar: "grupo", nombre: placa.controlador, terminos: ["emcp", "j1939"], detalle: [
      "Arranca, para y protege motor y alternador. Muestra lo que lee del ECM por J1939.",
      "Recibe del DSE el arranque remoto y le devuelve estado y alarma. La velocidad no pasa por el EMCP: el DSE la manda al ECM por J1939.",
      "Modo de control en AUTO para que obedezca el arranque remoto.",
    ] },
    { id: "bat", lugar: "grupo", nombre: "Baterías 24 Vcc", terminos: [], detalle: [
      "Alimentan EMCP 4.4 y DSE8610 MKII. Lectura del EMCP con el grupo en marcha: 27.1 V.",
      "Fusible a la salida del borne + antes de llevar el cable al tablero.",
    ] },
    { id: "52g", lugar: "tablero", nombre: "Interruptor 52G motorizado", terminos: ["interruptor", "tiempo-cierre"], detalle: [
      `In del grupo ${entero(inA)} A: calibre y poder de corte en la pestaña Unifilar (S).`,
      "Bobina de cierre, bobina de disparo, motor de carga del resorte y contactos auxiliares 52a/52b.",
    ] },
    { id: "tc", lugar: "tablero", nombre: `TC ${rtc} × 3`, terminos: ["tc", "potencia-inversa"], detalle: [
      `Relación con primario ≥ In (${entero(inA)} A) (S: confirme la placa del TC instalado).`,
      "P1 hacia el grupo, P2 hacia la barra; S1/S2 al DSE. S2 a tierra en un solo punto.",
    ] },
    { id: "fus", lugar: "tablero", nombre: "Fusibles de medición F1–F6 y bornera X1", terminos: [], detalle: [
      "F1–F3: tensión del grupo (lado grupo del 52G). F4–F6: tensión de barra.",
      "Calibre de fusible según el manual del DSE (S). Bornera seccionable para medir sin desconectar.",
    ] },
    { id: "k", lugar: "tablero", nombre: "Relés de interposición K1 (cerrar) y K2 (abrir)", terminos: ["interruptor"], detalle: [
      "Las salidas del DSE no mueven la bobina del interruptor directamente: mueven K1 y K2 a 24 Vcc (S: según la corriente de la bobina).",
    ] },
    { id: "dse", lugar: "tablero", nombre: "DSE8610 MKII", terminos: ["sincronismo", "msc", "check-sync"], detalle: [
      "Mide tensión del grupo y de la barra y la corriente por los TC.",
      "Sincroniza moviendo la velocidad por J1939 directo al ECM y la tensión por el regulador, y cierra el 52G dentro de la ventana.",
      "Reparte kW y kVAr con los demás DSE por el enlace MSC.",
      "Hoja de datos 8610-02: alimentación 8–35 Vcc (1 A máx.); 3 puertos CAN aislados (ECU, MSC y MSC redundante); salidas de gobernador y AVR de −5 V a +10 V (carga mínima 500 Ω); salidas CC E a L de 2 A.",
      "Velocidad por J1939 solo con TSC1, y solo si el ECM tiene habilitado el control de velocidad por el bus.",
    ] },
    { id: "barra", lugar: "tablero", nombre: `Barra ${placa.tensionV} V y barra de tierra PE`, terminos: ["barra"], detalle: [
      `Grupos en esta barra: ${[g, ...vecinos].join(", ")}.`,
    ] },
    { id: "otros", lugar: "tablero", nombre: `DSE8610 MKII de ${vecinos.join(", ") || "los otros grupos"}`, terminos: ["msc", "reparto"], detalle: [
      "Enlazados en cadena por MSC; resistencias de 120 Ω solo en los dos extremos de la cadena.",
    ] },
  ];

  const cables: Cable[] = [
    { id: "W01", clase: "potencia", titulo: "Fuerza: alternador → 52G", desde: "alt", hasta: "52g",
      tipo: `Cable de fuerza 0.6/1 kV, conductores en paralelo por fase para ${entero(inA)} A (sección: falta la memoria de cálculo)`,
      conductores: [
        ...fases.map(([f, c], k) => ({ codigo: `${g}-PW-${f}`, senal: `Fase ${f}`, color: c as Color, desde: `T${k + 1}`, hasta: `52G lado grupo ${f}` })),
        { codigo: `${g}-PW-N`, senal: "Neutro", color: "azul claro", desde: "T4-T5-T6", hasta: "Barra de neutro" },
      ],
      notas: ["Cada conductor en paralelo lleva el mismo código y un sufijo /1, /2… (S).", "Rotación L1-L2-L3 igual en el grupo y en la barra: compruébela antes del primer cierre."],
      terminos: ["rotacion", "interruptor"] },
    { id: "W02", clase: "pe", titulo: "Tierra: bastidor del grupo → barra PE", desde: "alt", hasta: "barra",
      tipo: "Conductor de protección (sección según memoria de cálculo)",
      conductores: [{ codigo: `${g}-PE`, senal: "Tierra de protección", color: "verde/amarillo", desde: "Bastidor del grupo", hasta: "Barra PE" }],
      notas: ["El neutro se une a tierra en un solo punto del sistema (S: confirme el esquema de conexión a tierra)."], terminos: [] },
    { id: "W03", clase: "medida", titulo: "Tensión del grupo → DSE", desde: "fus", hasta: "dse",
      tipo: "Cable de control 1.5 mm² (S)", conductores: conFases("VG", "Tensión grupo", "F1–F3 / X1", `DSE entrada tensión generador (${dse("tensionGrupo")})`, true),
      notas: ["Se toma del lado grupo del 52G, antes de los fusibles F1–F3."], terminos: ["tension", "sincronismo"] },
    { id: "W04", clase: "medida", titulo: "Tensión de barra → DSE", desde: "fus", hasta: "dse",
      tipo: "Cable de control 1.5 mm² (S)", conductores: conFases("VB", "Tensión barra", "F4–F6 / X1", `DSE entrada tensión barra (${dse("tensionBarra")})`, true),
      notas: ["Un error de fase aquí da un cierre a 120° con el sincronoscopio diciendo 0°: verifique con barra energizada y grupo parado."],
      terminos: ["barra", "check-sync"] },
    { id: "W05", clase: "tc", titulo: `TC ${rtc} → DSE`, desde: "tc", hasta: "dse",
      tipo: "Cable de control 2.5 mm² (S)",
      conductores: [
        ...fases.map(([f]) => ({ codigo: `${g}-CT-${f}`, senal: `TC ${f} S1`, color: "negro" as Color, desde: `TC ${f} S1`, hasta: `DSE entrada CT ${f} (${dse("corriente")})` })),
        { codigo: `${g}-CT-S2`, senal: "Común S2", color: "negro", desde: "S2 de los tres TC", hasta: `DSE común CT (${dse("corriente")})` },
      ],
      notas: ["Nunca abra un secundario de TC con corriente: cortocircuite S1–S2 en la bornera antes de desconectar.", "Polaridad invertida = potencia inversa (32) falsa y reparto al revés."],
      terminos: ["tc", "potencia-inversa"] },
    { id: "W06", clase: "cc", titulo: "Alimentación 24 Vcc → EMCP y DSE", desde: "bat", hasta: "dse",
      tipo: "Cable 2.5 mm² (S)",
      conductores: [
        { codigo: `${g}-DC+`, senal: "+24 Vcc", color: "azul oscuro", desde: "Batería + (con fusible)", hasta: `DSE + (${dse("alimentacion")}) y EMCP + (${BORNE_POR_CONFIRMAR})` },
        { codigo: `${g}-DC0`, senal: "0 V", color: "azul oscuro", desde: "Batería −", hasta: `DSE − (${dse("alimentacion")}) y EMCP − (${BORNE_POR_CONFIRMAR})` },
      ],
      notas: ["Los dos conductores son azul oscuro: los distingue el código del marcador (S: si el tablero usa otro color para 0 V, anótelo)."], terminos: [] },
    { id: "W07", clase: "externo", titulo: "Lazo de paro de emergencia", desde: "emcp", hasta: "dse",
      tipo: "Cable de control 1.5 mm² (S)",
      conductores: [
        { codigo: `${g}-ES-1`, senal: "Paro de emergencia, ida", color: "naranja", desde: "Seta del grupo (NC)", hasta: "Seta del tablero (NC)" },
        { codigo: `${g}-ES-2`, senal: "Paro de emergencia, retorno", color: "naranja", desde: "Seta del tablero (NC)", hasta: `EMCP entrada paro (${BORNE_POR_CONFIRMAR}) y DSE entrada paro (${dse("paro")})` },
      ],
      notas: ["Contactos normalmente cerrados en serie: un cable cortado para el grupo (falla segura)."], terminos: [] },
    { id: "W08", clase: "externo", titulo: "Arranque remoto: DSE → EMCP", desde: "dse", hasta: "emcp",
      tipo: "Cable de control 1.5 mm² (S)",
      conductores: [
        { codigo: `${g}-RS-1`, senal: "Arranque remoto", color: "naranja", desde: `DSE salida libre de potencial NA (${dse("libreNA")}) (S: o la que se configure)`, hasta: `EMCP entrada de arranque remoto (${BORNE_POR_CONFIRMAR})` },
        { codigo: `${g}-RS-2`, senal: "Común del arranque", color: "naranja", desde: `DSE común de la salida NA (${dse("libreNA")})`, hasta: `EMCP común (${BORNE_POR_CONFIRMAR})` },
      ],
      notas: ["El EMCP debe estar en AUTO; en manual ignora esta orden."], terminos: ["emcp"] },
    { id: "W09", clase: "externo", titulo: "Estado y alarma: EMCP → DSE", desde: "emcp", hasta: "dse",
      tipo: "Cable de control 1.5 mm² (S)",
      conductores: [
        { codigo: `${g}-RUN`, senal: "Grupo listo para tomar carga", color: "naranja", desde: `EMCP salida de relé (${BORNE_POR_CONFIRMAR})`, hasta: `DSE entrada digital (${dse("entradas")})` },
        { codigo: `${g}-SD`, senal: "Falla con paro del EMCP", color: "naranja", desde: `EMCP salida de relé (${BORNE_POR_CONFIRMAR})`, hasta: `DSE entrada digital → abre 52G (${dse("entradas")})` },
        { codigo: `${g}-COM`, senal: "Común de las salidas", color: "naranja", desde: `EMCP común (${BORNE_POR_CONFIRMAR})`, hasta: `DSE común de entradas (${dse("entradas")})` },
      ],
      notas: ["Si el EMCP para el motor por una protección, el DSE debe abrir el 52G antes de que el grupo pase a motor (32)."], terminos: ["potencia-inversa"] },
    { id: "W10", clase: "bus", titulo: "J1939: DSE → ECM (velocidad)", desde: "dse", hasta: "ecm",
      tipo: "Par trenzado apantallado de 120 Ω (SAE J1939/11)",
      conductores: [
        { codigo: `${g}-CAN2-H`, senal: "CAN-H", color: "amarillo", desde: `DSE puerto ECU J1939 H (${dse("ecu")})`, hasta: "Bus J1939 del motor, en el EMCP (sigue al ECM)" },
        { codigo: `${g}-CAN2-L`, senal: "CAN-L", color: "verde", desde: `DSE puerto ECU J1939 L (${dse("ecu")})`, hasta: "Bus J1939 del motor, en el EMCP (sigue al ECM)" },
        { codigo: `${g}-CAN2-SH`, senal: "Pantalla", color: "malla", desde: `DSE pantalla del puerto ECU (${dse("ecu")})`, hasta: "Continuidad de pantalla del bus" },
      ],
      notas: [
        "El DSE manda la velocidad al ECM con el mensaje TSC1 de J1939 (control de velocidad y par). Es un bus: aunque el cable pase por la bornera del EMCP, la orden va directo al ECM.",
        "Solo el DSE manda la velocidad: el EMCP no debe tener activa otra fuente de ajuste de velocidad (S: confirme el parámetro en el EMCP).",
        "En el DSE, el tipo de motor debe ser el ECU Cat que corresponda al ECM del C32 (S: elija el de la lista del DSE según la etiqueta del ECM).",
        "El ECM debe aceptar TSC1 de la dirección del DSE; si no la acepta, el grupo no sigue el sincronizador y la frecuencia no se mueve.",
        "120 Ω solo en los dos extremos físicos del bus (ECM y DSE). Si antes el EMCP era el extremo, su resistencia se retira.",
      ],
      terminos: ["j1939", "gobernador", "deslizamiento", "reparto"] },
    { id: "W11", clase: "analogica", titulo: "Polarización de tensión: DSE → CDVR", desde: "dse", hasta: "alt",
      tipo: "Par trenzado apantallado 0.75 mm² (S)",
      conductores: [
        { codigo: `${g}-VR+`, senal: "Bias de tensión +", color: "blanco", desde: `DSE salida AVR + (${dse("avr")})`, hasta: "CDVR P12-6 (A, +)" },
        { codigo: `${g}-VR−`, senal: "Bias de tensión −", color: "negro", desde: `DSE salida AVR − (${dse("avr")})`, hasta: "CDVR P12-3 (B, −)" },
        { codigo: `${g}-VR-SH`, senal: "Pantalla", color: "malla", desde: "Tierra del DSE (solo este extremo)", hasta: "Sin conectar en el CDVR" },
      ],
      notas: [
        "Entrada auxiliar del CDVR: ±10 Vcc; en modo AVR, 1 V = 1 % de la consigna de tensión (datos del CDVR de Caterpillar; S: confirme que el regulador del SR5 es un CDVR en su placa).",
        "La salida AVR del DSE va de −5 V a +10 V (hoja de datos 8610-02): con el CDVR da de −5 % a +10 % de la consigna. Limítela en el DSE a lo que necesita la sincronización (p. ej. ±5 V).",
        "Si el CDVR está en modo VAR o fp, 1 V = 10 % de VAR o 0.04 de fp: el DSE debe saber en qué modo está.",
        "Tensión rara con el grupo solo: retire este par del CDVR; si la tensión vuelve a la normal, el problema es la polarización.",
      ],
      terminos: ["avr", "kvar"] },
    { id: "W12", clase: "cc", titulo: "Mando y estado del 52G", desde: "dse", hasta: "52g",
      tipo: "Cable de control 1.5 mm² (S)",
      conductores: [
        { codigo: `${g}-52C`, senal: "Orden de cierre", color: "azul oscuro", desde: `DSE salida CC cerrar (${dse("salidasCC")})`, hasta: "Bobina de K1 → bobina de cierre 52G" },
        { codigo: `${g}-52T`, senal: "Orden de apertura", color: "azul oscuro", desde: `DSE salida CC abrir (${dse("salidasCC")})`, hasta: "Bobina de K2 → bobina de disparo 52G" },
        { codigo: `${g}-52A`, senal: "Interruptor cerrado (52a)", color: "azul oscuro", desde: "Contacto auxiliar 52a", hasta: `DSE entrada estado del interruptor (${dse("entradas")})` },
        { codigo: `${g}-52-0V`, senal: "0 V del mando", color: "azul oscuro", desde: "Bobinas K1/K2", hasta: `${g}-DC0` },
      ],
      notas: ["El DSE solo da la orden de cierre dentro de la ventana de sincronismo; el tiempo de cierre del 52G se suma al ángulo de adelanto."],
      terminos: ["tiempo-cierre", "angulo-adelanto", "check-sync"] },
    { id: "W13", clase: "bus", titulo: "J1939: ECM ↔ EMCP (tramo 1)", desde: "ecm", hasta: "emcp",
      tipo: "Par trenzado apantallado de 120 Ω (SAE J1939/11), cableado de fábrica",
      conductores: [
        { codigo: `${g}-CAN1-H`, senal: "CAN-H", color: "amarillo", desde: "ECM", hasta: "EMCP" },
        { codigo: `${g}-CAN1-L`, senal: "CAN-L", color: "verde", desde: "ECM", hasta: "EMCP" },
        { codigo: `${g}-CAN1-SH`, senal: "Pantalla", color: "malla", desde: "ECM", hasta: "EMCP" },
      ],
      notas: [
        "Bus J1939 en línea: ECM — EMCP — DSE (tramo 2 = W10). 120 Ω en el ECM y en el DSE.",
        "Prueba con todo apagado: entre CAN-H y CAN-L deben medirse unos 60 Ω. 120 Ω = falta una resistencia; 40 Ω = sobra una.",
      ], terminos: ["j1939"] },
    { id: "W14", clase: "bus", titulo: `MSC: DSE ${g} ↔ ${vecinos.join(", ") || "otros grupos"}`, desde: "dse", hasta: "otros",
      tipo: "Par trenzado apantallado de 120 Ω (S: el que indique el manual del DSE)",
      conductores: [
        { codigo: `${g}-MSC-H`, senal: "MSC H", color: "blanco", desde: `DSE ${g} MSC H (${dse("msc")})`, hasta: "DSE siguiente MSC H" },
        { codigo: `${g}-MSC-L`, senal: "MSC L", color: "azul oscuro", desde: `DSE ${g} MSC L (${dse("msc")})`, hasta: "DSE siguiente MSC L" },
        { codigo: `${g}-MSC-SH`, senal: "Pantalla", color: "malla", desde: `DSE ${g}`, hasta: "DSE siguiente" },
      ],
      notas: ["Colores del par según el cable usado (S): anótelos en el plano.", "En cadena, sin derivaciones en estrella; 120 Ω solo en los dos extremos."],
      terminos: ["msc", "reparto"] },
  ];

  return { tag: placa.tag, grupo: g, componentes, cables };
}

/** Problemas de coherencia del cableado; lista vacía = coherente. */
export function revisarCableado(c: Cableado): string[] {
  const out: string[] = [];
  const ids = new Set(c.componentes.map((x) => x.id));
  const codigos = new Map<string, string>();
  for (const w of c.cables) {
    if (!ids.has(w.desde) || !ids.has(w.hasta)) out.push(`${w.id}: extremo inexistente`);
    if (w.conductores.length === 0) out.push(`${w.id}: sin conductores`);
    for (const k of w.conductores) {
      const previo = codigos.get(k.codigo);
      if (previo) out.push(`Código ${k.codigo} repetido en ${previo} y ${w.id}`);
      codigos.set(k.codigo, w.id);
      if (k.color === "verde/amarillo" && w.clase !== "pe") out.push(`${k.codigo}: verde/amarillo es solo para tierra`);
    }
  }
  if (!c.cables.some((w) => w.clase === "pe")) out.push("Falta el conductor de tierra de protección");
  return out;
}

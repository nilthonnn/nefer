/**
 * Diagrama unifilar de una central de grupos en paralelo con la red, con los
 * números que salen de la placa: corrientes, calibres, TC y cortocircuito.
 * Lo marcado como supuesto (S) se reemplaza con el estudio de la instalación.
 */
import type { Sistema } from "./sistemas";

export interface ParametrosUnifilar {
  grupos: number;
  /** Potencia activa de cada grupo (ekW, régimen standby o prime según placa). */
  kWGrupo: number;
  fpGrupo: number;
  tensionV: number;
  kVATrafo: number;
  tensionMTkV: number;
  /** Reactancia subtransitoria del alternador, en por unidad (S). */
  xdSubtransitoria: number;
  /** Impedancia de cortocircuito del transformador, en por unidad (S). */
  zTrafo: number;
  /** Placa confirmada en campo de la que salen kW, fp, tensión y x″d (sin ella, esos valores son de ficha). */
  placa?: { tag: string; motor: string; controlador: string };
}

export const PARAMETROS_INICIALES: Record<Sistema, ParametrosUnifilar> = {
  /* Placa EG088 (CAT C32) en una barra de tres grupos; la prueba placa.test.ts exige que coincida con PLACAS.EG088. */
  deepsea: {
    grupos: 3, kWGrupo: 910, fpGrupo: 0.8, tensionV: 480, kVATrafo: 2000, tensionMTkV: 22.9, xdSubtransitoria: 0.1432, zTrafo: 0.0575,
    placa: { tag: "EG088", motor: "CAT C32, alternador CAT SR5, armazón 1402, prime 910 kW", controlador: "CAT EMCP 4.4" },
  },
  dmc8000: { grupos: 2, kWGrupo: 1600, fpGrupo: 0.8, tensionV: 4160, kVATrafo: 5000, tensionMTkV: 22.9, xdSubtransitoria: 0.15, zTrafo: 0.065 },
};

export const MAX_GRUPOS = 4;

/** Corriente de línea trifásica: I = S / (√3 · V). */
export function corrienteNominal(kVA: number, tensionV: number): number {
  if (!(kVA > 0 && tensionV > 0)) throw new RangeError("Potencia y tensión deben ser mayores que 0");
  return (kVA * 1000) / (Math.sqrt(3) * tensionV);
}

export const kVAde = (kW: number, fp: number): number => {
  if (!(fp > 0 && fp <= 1)) throw new RangeError("El factor de potencia va entre 0 y 1");
  return kW / fp;
};

/** Velocidad síncrona: n = 120 · f / polos. */
export const rpmSincrona = (fHz: number, polos: number): number => (120 * fHz) / polos;

const CALIBRES_BT = [400, 630, 800, 1000, 1250, 1600, 2000, 2500, 3200, 4000, 5000, 6300];
const CALIBRES_MT = [630, 1250, 1600, 2000, 2500, 3150, 4000];
const PRIMARIOS_TC = [100, 150, 200, 300, 400, 500, 600, 800, 1000, 1200, 1500, 1600, 2000, 2500, 3000, 4000, 5000, 6000];
const ICU_KA = [25, 36, 42, 50, 65, 85, 100, 150];

const siguiente = (serie: readonly number[], minimo: number): number | null => serie.find((x) => x >= minimo - 1e-9) ?? null;

/**
 * Calibre del interruptor: siguiente normalizado ≥ 1,25 · In (S: interruptor de
 * régimen 80 %; con uno de régimen 100 % basta ≥ In). En MT, la serie de celdas.
 */
export function calibreInterruptor(inA: number, tensionV: number): number | null {
  return siguiente(tensionV > 1000 ? CALIBRES_MT : CALIBRES_BT, 1.25 * inA);
}

/** Primario del TC: siguiente normalizado ≥ In, secundario 5 A (S: 1 A si el cable al relé es largo). */
export function relacionTC(inA: number): string | null {
  const p = siguiente(PRIMARIOS_TC, inA);
  return p === null ? null : `${p}/5 A`;
}

/** Aporte simétrico inicial: I″k ≈ In / x″d (grupo) o In / z (transformador con red infinita). */
export const aporteCortocircuitoKA = (inA: number, pu: number): number => inA / pu / 1000;

/**
 * Factor de tensión c para la corriente máxima en baja tensión (IEC 60909-0, tabla 1: 1.10 con
 * tolerancia de +10 %). Sin él, la estimación queda ~8 % por debajo de un cálculo IEC 60909
 * completo (ver scripts/validar_cortocircuito.py).
 */
export const C_MAX_BT = 1.1;

export const poderDeCorte = (kA: number): number | null => siguiente(ICU_KA, kA);

export type TipoElemento = "red" | "medidor" | "trafo" | "interruptor" | "barra" | "grupo" | "controlador" | "tc" | "carga" | "rele";

export interface Elemento {
  id: string;
  tipo: TipoElemento;
  /** Rótulo corto en el dibujo. */
  rotulo: string;
  titulo: string;
  detalle: string[];
  ansi: string[];
  /** Ids del glosario para repasar. */
  terminos: string[];
}

export interface Unifilar {
  parametros: ParametrosUnifilar;
  kVAGrupo: number;
  inGrupoA: number;
  inTrafoA: number;
  inBarraA: number;
  iccBarraKA: number;
  elementos: Elemento[];
  avisos: string[];
}

/** Entero al estilo SI: sin separador hasta 9 999 y espacio fino desde 10 000 (nunca coma, que se lee como decimal). */
export function entero(x: number): string {
  const s = String(Math.round(Math.abs(x)));
  const conEspacios = s.length > 4 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") : s;
  return (x < 0 && Math.round(Math.abs(x)) !== 0 ? "−" : "") + conEspacios;
}
/** Un decimal como máximo, con punto decimal como el resto de la app. */
export const unDecimal = (x: number): string => String(Math.round(x * 10) / 10);
const n0 = entero;
const n1 = unDecimal;
const kV = (v: number) => (v >= 1000 ? `${Math.round(v / 10) / 100} kV` : `${v} V`);

export function validarParametros(p: ParametrosUnifilar): void {
  if (!Number.isInteger(p.grupos) || p.grupos < 1 || p.grupos > MAX_GRUPOS) throw new RangeError(`Entre 1 y ${MAX_GRUPOS} grupos`);
  if (!(p.kWGrupo > 0 && p.kVATrafo > 0 && p.tensionV > 0 && p.tensionMTkV > 0)) throw new RangeError("Potencias y tensiones deben ser mayores que 0");
  if (!(p.xdSubtransitoria > 0 && p.zTrafo > 0)) throw new RangeError("x″d y z del transformador deben ser mayores que 0");
  kVAde(p.kWGrupo, p.fpGrupo);
}

export function armarUnifilar(sistema: Sistema, p: ParametrosUnifilar): Unifilar {
  validarParametros(p);
  const ds = sistema === "deepsea";
  const kVAGrupo = kVAde(p.kWGrupo, p.fpGrupo);
  const inGrupoA = corrienteNominal(kVAGrupo, p.tensionV);
  const inTrafoA = corrienteNominal(p.kVATrafo, p.tensionV);
  const inBarraA = Math.max(inTrafoA, inGrupoA * p.grupos);
  const iccGrupo = aporteCortocircuitoKA(inGrupoA, p.xdSubtransitoria);
  const iccTrafo = aporteCortocircuitoKA(inTrafoA, p.zTrafo);
  const iccBarraKA = C_MAX_BT * (iccTrafo + p.grupos * iccGrupo);
  const icu = poderDeCorte(iccBarraKA);
  const avisos: string[] = [];
  const kVAGeneracion = p.grupos * kVAGrupo;
  if (kVAGeneracion > p.kVATrafo) {
    avisos.push(`Los ${p.grupos} grupos suman ${n0(kVAGeneracion)} kVA y el transformador es de ${n0(p.kVATrafo)} kVA: a plena carga quedaría al ${n0((kVAGeneracion / p.kVATrafo) * 100)} %. Limite la exportación o confirme la placa del transformador.`);
  }
  const cal = (i: number) => { const c = calibreInterruptor(i, p.tensionV); if (c === null) avisos.push(`No hay calibre normalizado para ${n0(i)} A: divida la barra o suba la tensión.`); return c; };
  const icuTxt = icu === null ? `más de ${ICU_KA.at(-1)} kA: fuera de los interruptores comunes, revise el diseño` : `${icu} kA`;
  const sens = ds
    ? "Medición de tensión: directa en baja tensión dentro del rango del DSE, o con TT (confirme el rango en el manual 057-254)."
    : "El DMC 8000 mide con TT y TC propios en cada interruptor que controla.";

  const controladorGrupo = ds ? "DSE8610 MKII" : "PowerCommand del grupo (confirme el modelo instalado)";
  const controladorRed = ds ? "DSE8660 MKII" : "DMC 8000";
  const motor = p.placa ? `${p.placa.motor} (placa ${p.placa.tag})` : ds ? "Cat (dato de ficha: cargue la placa del grupo)" : "Cummins";
  const marcaPlaca = p.placa ? `placa ${p.placa.tag}` : "S";

  const elementos: Elemento[] = [
    {
      id: "red", tipo: "red", rotulo: `Red ${kV(p.tensionMTkV * 1000)}`, titulo: "Red de la distribuidora",
      detalle: [
        `Media tensión ${n1(p.tensionMTkV)} kV, 60 Hz (S: tensión de ejemplo; en Perú son comunes 10 kV y 22,9 kV).`,
        "Es la referencia: no se puede mover su frecuencia ni su tensión; el grupo se ajusta a ella.",
        "La distribuidora fija los ajustes de desacople y si permite exportar energía.",
      ],
      ansi: [], terminos: ["red", "frecuencia", "tension"],
    },
    {
      id: "medidor", tipo: "medidor", rotulo: "Wh", titulo: "Medición de la distribuidora",
      detalle: [
        "Medidor de energía en el punto de entrega. Si hay exportación, debe ser bidireccional.",
        "Si no hay permiso de exportar, el control trabaja con importación mínima (ver función 32 de la red).",
      ],
      ansi: [], terminos: ["exportacion", "importacion"],
    },
    {
      id: "trafo", tipo: "trafo", rotulo: `${n0(p.kVATrafo)} kVA`, titulo: `Transformador ${n1(p.tensionMTkV)}/${Math.round(p.tensionV / 10) / 100} kV`,
      detalle: [
        `${n0(p.kVATrafo)} kVA, grupo de conexión Dyn5 (S), impedancia ${n1(p.zTrafo * 100)} % (S).`,
        `Corriente nominal del lado de ${kV(p.tensionV)}: ${n0(inTrafoA)} A.`,
        `Con red infinita aporta ≈ ${n1(iccTrafo)} kA a una falla en la barra (In / z).`,
        "El desfase de su grupo de conexión ya lo compensa el controlador: la sincronización se hace del lado de baja.",
      ],
      ansi: ["50/51", "87T (si la potencia lo justifica)"], terminos: ["cortocircuito", "kva"],
    },
    {
      id: "rele-red", tipo: "rele", rotulo: "27·59·81·78", titulo: "Protección de interconexión",
      detalle: [
        `Funciones de desacople: 27/59 (tensión), 81O/81U (frecuencia), 81R (ROCOF) y 78 (salto de vector). En este sistema las hace el ${controladorRed} o un relé dedicado si la distribuidora lo exige.`,
        "Abren el interruptor de red cuando la red falla estando en paralelo, para no alimentar una isla.",
        "32 de red: evita exportar si no hay permiso. 25: verificación de sincronismo antes de cerrar 52-R.",
        "Valores: la pestaña Red comercial compara los ajustes con IEEE 1547 (supuesto hasta tener los de la distribuidora).",
      ],
      ansi: ["25", "27", "59", "81O/U", "81R", "78", "32"], terminos: ["isla", "rocof", "salto-vector", "ansi"],
    },
    {
      id: "tc-red", tipo: "tc", rotulo: `TC ${relacionTC(inTrafoA) ?? "?"}`, titulo: "Transformadores de corriente de la red",
      detalle: [
        `Relación ${relacionTC(inTrafoA) ?? "fuera de la serie"} para ${n0(inTrafoA)} A (primario ≥ In; secundario 5 A, S).`,
        "Miden la potencia que entra o sale por la red: con ellos se controla importación y exportación.",
        "Polaridad P1 hacia la red. Un TC invertido hace ver exportación cuando se importa.",
      ],
      ansi: [], terminos: ["tc", "importacion"],
    },
    {
      id: "52r", tipo: "interruptor", rotulo: "52-R", titulo: "Interruptor de red (52-R)",
      detalle: [
        `Corriente de diseño ${n0(inTrafoA)} A → interruptor de ${cal(inTrafoA) ?? "?"} A (≥ 1,25 · In, S), poder de corte ≥ ${icuTxt}.`,
        `Lo manda el ${controladorRed}: abre si falla la red, sincroniza la barra de grupos con la red y cierra al volver.`,
        "Con transición cerrada, el paralelo dura solo lo que tarda la rampa de descarga.",
      ],
      ansi: ["52", "25"], terminos: ["interruptor", "transicion-cerrada", "rampa"],
    },
    {
      id: "ctrl-red", tipo: "controlador", rotulo: ds ? "DSE8660" : "DMC 8000", titulo: controladorRed,
      detalle: ds
        ? [
          "Controla la acometida: vigila la red, decide arranque de grupos por falla, y sincroniza la barra de grupos con la red.",
          "Se enlaza con los DSE8610 MKII por MSC (cadena, máx. 240 m según DSE).",
          "Modos de paralelo con red: carga fija del grupo (base load) o control de importación/exportación.",
          "Por RS485 / Modbus RTU (GenComm) la app lee f, V y rotación de barra y red (pestaña Modbus).",
        ]
        : [
          "Control maestro: manda el interruptor de red, los interruptores de grupo y, si existe, el de enlace de barras.",
          "Modos: transferencia con transición abierta o cerrada (rampa suave), recorte de punta y carga base.",
          "Comunicación Modbus TCP/IP (estándar) y BACnet opcional, según la ficha Cummins.",
          "Normas de tablero declaradas por Cummins: IEC 61439-2 y UL 891.",
        ],
      ansi: ["25", "27", "59", "81", "32"], terminos: ds ? ["msc", "base-load", "modbus"] : ["control-maestro", "peak-shaving", "base-load"],
    },
    {
      id: "barra", tipo: "barra", rotulo: `Barra ${kV(p.tensionV)}`, titulo: "Barra común",
      detalle: [
        `Corriente de diseño ${n0(inBarraA)} A (la mayor entre la red y la suma de los grupos).`,
        `Cortocircuito estimado en barra: ${n1(iccTrafo)} kA de la red + ${p.grupos} × ${n1(iccGrupo)} kA de los grupos × c ${C_MAX_BT} (IEC 60909) = ${n1(iccBarraKA)} kA (S: x″d ${p.xdSubtransitoria}, red infinita).`,
        `Todo interruptor conectado a esta barra necesita poder de corte ≥ ${icuTxt}.`,
        "Calcule el valor real con IEC 60909 (skill pandapower) antes de comprar.",
      ],
      ansi: [], terminos: ["barra", "cortocircuito", "barra-muerta"],
    },
    {
      id: "52c", tipo: "interruptor", rotulo: "52-C", titulo: "Alimentadores de carga",
      detalle: [
        "Salidas a los tableros de la planta. Su suma define la demanda que reparten red y grupos.",
        "Si los grupos no alcanzan para toda la carga, use desconexión de cargas por prioridad antes de perder la red.",
      ],
      ansi: ["50/51"], terminos: ["carga", "kw"],
    },
  ];

  for (let i = 1; i <= p.grupos; i++) {
    elementos.push(
      {
        id: `52g${i}`, tipo: "interruptor", rotulo: `52-G${i}`, titulo: `Interruptor del grupo ${i} (52-G${i})`,
        detalle: [
          `In del grupo ${n0(inGrupoA)} A → interruptor de ${cal(inGrupoA) ?? "?"} A (S), poder de corte ≥ ${icuTxt}.`,
          `El ${controladorGrupo} lo cierra solo cuando Δf, ΔV y Δφ están dentro de la ventana (función 25).`,
          "Tiempo de cierre medido: cárguelo en Sincronismo; de él sale el ángulo de adelanto.",
        ],
        ansi: ["52", "25"], terminos: ["interruptor", "tiempo-cierre", "angulo-adelanto"],
      },
      {
        id: `tc-g${i}`, tipo: "tc", rotulo: `TC ${relacionTC(inGrupoA) ?? "?"}`, titulo: `TC del grupo ${i}`,
        detalle: [
          `Relación ${relacionTC(inGrupoA) ?? "fuera de la serie"} para ${n0(inGrupoA)} A.`,
          "Alimentan medición de kW y kVAr: con ellos se reparte la carga y actúa la potencia inversa (32).",
          "Un TC con la polaridad o la fase cambiada hace que el reparto de kW o kVAr salga al revés.",
          sens,
        ],
        ansi: ["32", "40"], terminos: ["tc", "potencia-inversa", "kvar"],
      },
      {
        id: `g${i}`, tipo: "grupo", rotulo: `G${i}`, titulo: `Grupo ${i}: ${n0(p.kWGrupo)} kW`,
        detalle: [
          `Motor ${motor}. ${n0(p.kWGrupo)} kW a fp ${p.fpGrupo} = ${n0(kVAGrupo)} kVA (${p.placa ? `placa ${p.placa.tag}` : "S: fp de placa 0,8 habitual; confirme en la ficha"}).`,
          `${kV(p.tensionV)}, 60 Hz, 4 polos → ${rpmSincrona(60, 4)} rpm. In = ${n0(inGrupoA)} A.`,
          `Aporte a una falla en barra ≈ ${n1(iccGrupo)} kA (In / x″d, x″d = ${p.xdSubtransitoria} ${marcaPlaca}).`,
          "Cargar por encima de ~30 % evita el apilamiento de combustible (wet stacking).",
        ],
        ansi: ["32", "40", "46", "50/51", "59/27", "81"], terminos: ["grupo", "kw", "kva", "rpm", "wet-stacking"],
      },
      {
        id: `ctrl-g${i}`, tipo: "controlador", rotulo: ds ? "8610" : "PCC", titulo: `${controladorGrupo} del grupo ${i}`,
        detalle: ds
          ? [
            "Arranca el motor, sincroniza el grupo con la barra y reparte kW/kVAr con los demás por MSC.",
            "Con barra muerta cierra el primero que llega; los demás se sincronizan con él.",
            "Lee el ECM Cat por J1939 (presión de aceite, temperatura, rpm).",
            ...(p.placa ? [`El ${p.placa.controlador} de la cabina manda el motor; este DSE le da el arranque remoto, manda la velocidad por J1939 directo al ECM y la tensión por el regulador (vea la pestaña Cableado).`] : []),
          ]
          : [
            "Controla motor y alternador del grupo; recibe del DMC 8000 las órdenes de arranque, sincronización y carga.",
            "Reparte kW y kVAr con los demás grupos.",
          ],
        ansi: ["25", "32", "40"], terminos: ds ? ["msc", "reparto", "barra-muerta", "j1939"] : ["reparto", "control-maestro"],
      },
    );
  }
  return { parametros: p, kVAGrupo, inGrupoA, inTrafoA, inBarraA, iccBarraKA, elementos, avisos };
}

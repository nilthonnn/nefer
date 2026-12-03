/**
 * Glosario para aprender desde lo básico. Cada ejemplo se calcula con las mismas
 * funciones que usa la app sobre el caso real de la pantalla DeepSea + CAT C32 910 kW,
 * así que el ejemplo y el veredicto de la app no pueden contradecirse.
 * «En pantalla» es la palabra en inglés que muestran los controladores.
 */
import { evaluarCierre, fmt, ventanaIEEE1547 } from "./sincronismo";
import { SISTEMAS } from "./sistemas";
import { aporteCortocircuitoKA, corrienteNominal, entero, rpmSincrona } from "./unifilar";
import { REFERENCIA_IEEE1547 } from "./red";
import { KPA_POR_PSI, LECTURA_EG088, PLACAS, alturaDesdePresion, consumoMedio } from "./placa";

export type Nivel = 1 | 2 | 3 | 4 | 5 | 6;

export const NIVELES: Record<Nivel, { titulo: string; meta: string }> = {
  1: { titulo: "Lo básico", meta: "Tensión, frecuencia, fase y potencia: lo que mide cualquier tablero." },
  2: { titulo: "El grupo y la barra", meta: "Las partes que se conectan y cómo se protegen." },
  3: { titulo: "Sincronizar", meta: "Qué tiene que coincidir antes de cerrar el interruptor." },
  4: { titulo: "En paralelo con la red", meta: "Cómo se reparte la carga y cómo se entra y sale de la red." },
  5: { titulo: "Proteger", meta: "Qué funciones abren el interruptor y por qué." },
  6: { titulo: "Comunicar", meta: "Cómo hablan los controladores entre sí y con la app." },
};

export interface Termino {
  id: string;
  nivel: Nivel;
  termino: string;
  enPantalla?: string;
  definicion: string;
  porQue: string;
  ejemplo: string;
  relacionados: string[];
}

/* El caso real de la app: grupo CAT C32 (placa EG088), 480 V, contra barra a 480 V. */
const CASO = SISTEMAS.deepsea.medidasIniciales;
const R = evaluarCierre(CASO);
const KW = PLACAS.EG088!.kW;
const FP = PLACAS.EG088!.fp;
const KVA = PLACAS.EG088!.kVA;
const IN = corrienteNominal(KVA, CASO.vRedV);
const V = ventanaIEEE1547(KVA);
const DF = Math.abs(CASO.fGenHz - CASO.fRedHz);
const UF1 = REFERENCIA_IEEE1547.uf1;
const n0 = entero;
const EG = PLACAS.EG088!;
const LE = LECTURA_EG088;
const ALTURA_SITIO = Math.round(alturaDesdePresion(LE.presionAtmPsi * KPA_POR_PSI) / 100) * 100;

export const GLOSARIO: readonly Termino[] = [
  /* ---------- 1. Lo básico ---------- */
  {
    id: "tension", nivel: 1, termino: "Tensión (V)", enPantalla: "Voltage, L-L / L-N",
    definicion: "La «presión» eléctrica entre dos conductores. En trifásico se mide entre fases (L-L) o entre fase y neutro (L-N); L-L = √3 × L-N.",
    porQue: "Para sincronizar, la tensión del grupo y la de la barra deben ser casi iguales: si no, al cerrar circula reactivo de golpe.",
    ejemplo: `El caso de la app: grupo ${CASO.vGenV} V y barra ${CASO.vRedV} V entre fases. La diferencia es ${fmt(R.dVPct, 1)} %; con ${n0(KVA)} kVA se permite hasta ${V.dVPct} %.`,
    relacionados: ["frecuencia", "ventana", "avr"],
  },
  {
    id: "frecuencia", nivel: 1, termino: "Frecuencia (Hz)", enPantalla: "Frequency",
    definicion: "Cuántas veces por segundo se repite la onda de corriente alterna. En Perú la red es de 60 Hz.",
    porQue: "La frecuencia del grupo la fija la velocidad del motor. Si difiere de la red, las ondas se adelantan o se atrasan entre sí (deslizamiento).",
    ejemplo: `Grupo a ${CASO.fGenHz} Hz contra barra a ${CASO.fRedHz} Hz: diferencia de ${fmt(DF, 2)} Hz. La ventana para ${n0(KVA)} kVA permite hasta ${V.dfHz} Hz.`,
    relacionados: ["rpm", "deslizamiento", "gobernador"],
  },
  {
    id: "fase", nivel: 1, termino: "Ángulo de fase (°)", enPantalla: "Phase angle",
    definicion: "Cuánto está adelantada o atrasada una onda respecto de otra, en grados (360° = una vuelta completa).",
    porQue: "Es lo que mira el sincronoscopio. Cerrar con ángulo grande es como engranar dos ruedas que giran desfasadas: golpe mecánico y eléctrico.",
    ejemplo: `En la app, 40° con un grupo de ${n0(KVA)} kVA da «No cerrar»: el máximo es ${V.dPhiDeg}°.`,
    relacionados: ["sincronoscopio", "ventana", "rotacion"],
  },
  {
    id: "rotacion", nivel: 1, termino: "Rotación de fases", enPantalla: "Phase rotation / sequence (L1-L2-L3)",
    definicion: "El orden en que las tres fases llegan a su máximo: L1-L2-L3 o L1-L3-L2.",
    porQue: "Si el grupo y la red giran al revés, el sincronoscopio puede marcar 0° en una fase y estar a 120° en otra. Cerrar así destruye equipos. Se verifica con secuencímetro antes de la primera sincronización.",
    ejemplo: "En Modbus, el DSE informa la rotación con un código (GenComm); la app solo acepta «igual» si ambos lados informan una rotación válida.",
    relacionados: ["fase", "sincronismo"],
  },
  {
    id: "kw", nivel: 1, termino: "Potencia activa (kW)", enPantalla: "kW, Active power",
    definicion: "La potencia que hace trabajo: mueve motores, calienta, ilumina. La entrega el motor diésel a través del alternador.",
    porQue: "El reparto de kW entre grupos lo maneja el gobernador (combustible). Un grupo que «toma» kW negativos está motorizando: protección 32.",
    ejemplo: `Grupo CAT de ${KW} kW (placa).`,
    relacionados: ["kva", "kvar", "fp", "potencia-inversa"],
  },
  {
    id: "kvar", nivel: 1, termino: "Potencia reactiva (kVAr)", enPantalla: "kVAr, Reactive power",
    definicion: "La potencia que magnetiza motores y transformadores. No hace trabajo pero ocupa corriente.",
    porQue: "El reparto de kVAr lo maneja el regulador de tensión (excitación). Si un grupo se queda sin excitación, absorbe reactivo: protección 40.",
    ejemplo: `A plena carga y fp ${FP}: kVAr = kVA × sen(acos fp) = ${n0(KVA * Math.sin(Math.acos(FP)))} kVAr.`,
    relacionados: ["kw", "kva", "avr"],
  },
  {
    id: "kva", nivel: 1, termino: "Potencia aparente (kVA)", enPantalla: "kVA",
    definicion: "La suma vectorial de kW y kVAr. Es lo que calienta cables y alternador: por eso los interruptores se eligen por corriente, que sale de los kVA.",
    porQue: "kW y kVA no se suman entre sí. La ventana de IEEE 1547 se elige por kVA.",
    ejemplo: `${KW} kW a fp ${FP} = ${n0(KVA)} kVA. A ${CASO.vRedV} V eso es I = kVA / (√3 × V) = ${n0(IN)} A.`,
    relacionados: ["kw", "kvar", "fp"],
  },
  {
    id: "fp", nivel: 1, termino: "Factor de potencia (fp)", enPantalla: "PF, Power factor",
    definicion: "kW ÷ kVA. Va de 0 a 1. Los grupos se especifican habitualmente a fp 0,8.",
    porQue: "Con fp bajo, el grupo llega a su corriente máxima antes de llegar a sus kW.",
    ejemplo: `${KW} kW ÷ ${n0(KVA)} kVA = ${FP}.`,
    relacionados: ["kw", "kva"],
  },
  {
    id: "rpm", nivel: 1, termino: "Velocidad síncrona (rpm)", enPantalla: "Engine speed, RPM",
    definicion: "La velocidad a la que el motor debe girar para dar la frecuencia nominal: n = 120 × f ÷ polos.",
    porQue: "Cambiar la frecuencia del grupo es cambiar la velocidad del motor: eso hace el gobernador al sincronizar.",
    ejemplo: `Alternador de 4 polos a 60 Hz: 120 × 60 ÷ 4 = ${rpmSincrona(60, 4)} rpm. Si gira a ${CASO.fGenHz} Hz, va a ${fmt(rpmSincrona(CASO.fGenHz, 4), 1)} rpm.`,
    relacionados: ["frecuencia", "gobernador"],
  },

  /* ---------- 2. El grupo y la barra ---------- */
  {
    id: "grupo", nivel: 2, termino: "Grupo electrógeno", enPantalla: "Generator set, Genset",
    definicion: "Motor diésel + alternador + controlador, montados juntos. El motor da los kW; el alternador da la tensión.",
    porQue: "En paralelo, cada grupo debe poder sincronizar, repartir carga y protegerse a sí mismo.",
    ejemplo: `Placa real del ${EG.tag}: ${EG.motor} con alternador ${EG.alternador}, ${EG.regimen} ${n0(EG.kVA)} kVA / ${n0(EG.kW)} kW, ${EG.tensionV} V, ${n0(EG.corrienteA)} A, ${EG.rpm} rpm, controlador ${EG.controlador}.`,
    relacionados: ["gobernador", "avr", "standby-prime"],
  },
  {
    id: "standby-prime", nivel: 2, termino: "Régimen standby y prime", enPantalla: "Standby / Prime rating",
    definicion: "Standby: potencia máxima solo para emergencias, horas limitadas al año. Prime: potencia para operar de forma continua con carga variable (ISO 8528-1).",
    porQue: "En paralelo con la red por muchas horas (recorte de punta, carga base) se usa el valor prime, que es menor.",
    ejemplo: `La placa del ${EG.tag} dice ${EG.regimen.toUpperCase()} ${n0(EG.kW)} kW: ese es el valor para operar en paralelo muchas horas, y vale hasta ${n0(EG.alturaPlacaM)} m.`,
    relacionados: ["grupo", "base-load", "derrateo-altura"],
  },
  {
    id: "gobernador", nivel: 2, termino: "Gobernador de velocidad", enPantalla: "Governor, Speed control",
    definicion: "Controla el combustible para mantener la velocidad. Subir combustible = subir frecuencia (aislado) o tomar más kW (en paralelo).",
    porQue: "Al sincronizar, el controlador mueve el gobernador para igualar la frecuencia; en paralelo, para repartir kW.",
    ejemplo: `Para pasar de ${CASO.fGenHz} a ${CASO.fRedHz} Hz el gobernador baja la velocidad de ${fmt(rpmSincrona(CASO.fGenHz, 4), 1)} a ${rpmSincrona(CASO.fRedHz, 4)} rpm.`,
    relacionados: ["frecuencia", "droop", "isocrono"],
  },
  {
    id: "avr", nivel: 2, termino: "Regulador de tensión (AVR)", enPantalla: "AVR, Excitation",
    definicion: "Controla la corriente de campo del alternador para mantener la tensión.",
    porQue: "Al sincronizar iguala la tensión con la barra; en paralelo reparte los kVAr.",
    ejemplo: `Para pasar de ${CASO.vGenV} a ${CASO.vRedV} V el AVR baja la excitación.`,
    relacionados: ["tension", "kvar"],
  },
  {
    id: "barra", nivel: 2, termino: "Barra común", enPantalla: "Bus, Common bus",
    definicion: "Las platinas a las que se conectan todos los grupos, la red y las cargas.",
    porQue: "Todo lo que se cierra sobre la barra tiene que estar sincronizado con ella.",
    ejemplo: "El DSE8610 MKII compara su grupo contra la barra; el DSE8660 MKII compara la barra contra la red.",
    relacionados: ["barra-muerta", "interruptor"],
  },
  {
    id: "barra-muerta", nivel: 2, termino: "Barra muerta", enPantalla: "Dead bus",
    definicion: "Barra sin tensión. El primer grupo puede cerrar sin sincronizar porque no hay nada con qué sincronizar.",
    porQue: "Si dos grupos creen a la vez que la barra está muerta y cierran juntos, se cierran fuera de fase. Por eso los controladores se ponen de acuerdo (MSC) sobre quién cierra primero.",
    ejemplo: "Falla la red: arrancan dos grupos, el primero en estar listo cierra a barra muerta y el segundo se sincroniza con él.",
    relacionados: ["barra", "msc", "sincronismo"],
  },
  {
    id: "interruptor", nivel: 2, termino: "Interruptor de potencia (52)", enPantalla: "Breaker, CB, Close/Open",
    definicion: "El aparato que conecta o desconecta un grupo o la red de la barra, y corta cortocircuitos. En ANSI es el 52.",
    porQue: "Tarda unos milisegundos en cerrar desde que recibe la orden: ese tiempo define cuánto antes hay que mandar la orden.",
    ejemplo: `In del grupo ${n0(IN)} A → interruptor de 1600 A (siguiente calibre ≥ 1,25 × In, supuesto para régimen 80 %).`,
    relacionados: ["tiempo-cierre", "cortocircuito", "bloqueo-86"],
  },
  {
    id: "tc", nivel: 2, termino: "Transformador de corriente (TC)", enPantalla: "CT",
    definicion: "Reduce la corriente de la barra a 5 A (o 1 A) para que el controlador la mida. Se nombra por su relación, por ejemplo 1500/5 A.",
    porQue: "De los TC salen los kW y kVAr: si uno está invertido o en la fase equivocada, el reparto de carga sale al revés.",
    ejemplo: `Grupo de ${n0(IN)} A → TC 1500/5 A (primario normalizado ≥ In).`,
    relacionados: ["kw", "reparto", "potencia-inversa"],
  },
  {
    id: "cortocircuito", nivel: 2, termino: "Corriente de cortocircuito", enPantalla: "Fault current, Isc",
    definicion: "La corriente que circula en una falla. Cada grupo y el transformador de la red la alimentan; en paralelo se suman.",
    porQue: "Los interruptores deben poder cortarla (poder de corte en kA). Al poner grupos en paralelo con la red, sube.",
    ejemplo: `Un grupo de ${n0(IN)} A con x″d 0,15 (supuesto) aporta ≈ ${fmt(aporteCortocircuitoKA(IN, 0.15), 1)} kA; un transformador de 2000 kVA a 480 V con 5,75 % (supuesto) aporta ≈ ${fmt(aporteCortocircuitoKA(corrienteNominal(2000, 480), 0.0575), 1)} kA.`,
    relacionados: ["interruptor", "barra"],
  },
  {
    id: "carga", nivel: 2, termino: "Carga", enPantalla: "Load",
    definicion: "Todo lo que consume energía en la planta: motores, iluminación, equipos.",
    porQue: "La carga no espera: si se pierde la red y los grupos no alcanzan, hay que desconectar cargas por prioridad.",
    ejemplo: `Planta de 1500 kW con dos grupos de ${KW} kW: con un grupo fuera, hay que soltar al menos ${n0(1500 - KW)} kW.`,
    relacionados: ["kw", "reparto"],
  },
  {
    id: "wet-stacking", nivel: 2, termino: "Apilamiento de combustible", enPantalla: "Wet stacking",
    definicion: "Combustible sin quemar que se acumula en el escape cuando el motor diésel trabaja con poca carga mucho tiempo.",
    porQue: "Por eso no conviene tener grupos en paralelo casi en vacío: el arranque por demanda los apaga cuando sobran.",
    ejemplo: `Bajo ~30 % de ${KW} kW (unos ${n0(0.3 * KW)} kW) por muchas horas. Lectura real del ${EG.tag}: ${LE.kW} kW y ${LE.consumoLh} l/h quemando combustible sin entregar nada.`,
    relacionados: ["grupo", "reparto"],
  },
  {
    id: "derrateo-altura", nivel: 2, termino: "Derrateo por altura", enPantalla: "Derate, Site rating, Atmospheric pressure",
    definicion: "Con la altura el aire es menos denso: el motor quema menos combustible por ciclo y entrega menos kW que en la placa. La placa dice hasta qué altura y temperatura vale su potencia.",
    porQue: "En paralelo, el reparto y la potencia inversa se ajustan sobre los kW que el grupo de verdad puede dar en el sitio, no sobre los de placa.",
    ejemplo: `El EMCP del ${EG.tag} marca ${LE.presionAtmPsi} psi de presión atmosférica (${Math.round(LE.presionAtmPsi * KPA_POR_PSI * 10) / 10} kPa): unos ${n0(ALTURA_SITIO)} m, frente a ${n0(EG.alturaPlacaM)} m de la placa. Los ${n0(EG.kW)} kW se corrigen con la hoja de clasificación Cat para esa altura; no se adivinan.`,
    relacionados: ["standby-prime", "kw", "emcp"],
  },

  /* ---------- 3. Sincronizar ---------- */
  {
    id: "sincronismo", nivel: 3, termino: "Sincronismo", enPantalla: "Synchronising, Sync",
    definicion: "Igualar tensión, frecuencia, ángulo y rotación de dos fuentes antes de unirlas.",
    porQue: "Cerrar fuera de sincronismo produce un golpe de corriente y de par que puede romper el acoplamiento, el alternador o el interruptor.",
    ejemplo: `Veredicto del caso de la app: «${R.permiteCierre ? "Cierre permitido" : "No cerrar"}» con ΔV ${fmt(R.dVPct, 1)} %, Δf ${fmt(R.dfHz, 2)} Hz y Δφ ${fmt(R.dPhiDeg, 1)}°.`,
    relacionados: ["ventana", "deslizamiento", "check-sync"],
  },
  {
    id: "deslizamiento", nivel: 3, termino: "Deslizamiento", enPantalla: "Slip frequency",
    definicion: "La diferencia de frecuencia entre grupo y barra. Hace girar la aguja del sincronoscopio.",
    porQue: "Se cierra con un deslizamiento pequeño y positivo (grupo un poco más rápido) para que el grupo tome algo de carga y no entre como motor.",
    ejemplo: `${fmt(DF, 2)} Hz de deslizamiento: la aguja da una vuelta cada 1 ÷ ${fmt(DF, 2)} = ${fmt(R.periodoSincronoscopioS ?? 0, 1)} s.`,
    relacionados: ["sincronoscopio", "frecuencia"],
  },
  {
    id: "sincronoscopio", nivel: 3, termino: "Sincronoscopio", enPantalla: "Synchroscope",
    definicion: "Indicador que muestra el ángulo entre grupo y barra como una aguja. Las 12 en punto = 0°.",
    porQue: "Si la aguja gira en sentido horario, el grupo va más rápido. Se cierra un poco antes de las 12, no al pasar.",
    ejemplo: `Con ${fmt(R.periodoSincronoscopioS ?? 0, 1)} s por vuelta, la aguja pasa ${fmt(R.tiempoEnVentanaS ?? 0, 1)} s dentro de la ventana de ±${V.dPhiDeg}°.`,
    relacionados: ["fase", "deslizamiento", "angulo-adelanto"],
  },
  {
    id: "ventana", nivel: 3, termino: "Ventana de sincronismo", enPantalla: "Sync window, Check sync limits",
    definicion: "Los máximos de ΔV, Δf y Δφ permitidos para cerrar. IEEE 1547-2018 los da por tamaño del grupo.",
    porQue: "Un grupo más grande guarda más energía: su ventana es más estrecha.",
    ejemplo: `${n0(KVA)} kVA está en el tramo «${V.tramo}»: Δf ≤ ${V.dfHz} Hz, ΔV ≤ ${V.dVPct} %, Δφ ≤ ${V.dPhiDeg}°.`,
    relacionados: ["sincronismo", "check-sync"],
  },
  {
    id: "tiempo-cierre", nivel: 3, termino: "Tiempo de cierre del interruptor", enPantalla: "Breaker close time",
    definicion: "Lo que tarda el interruptor desde la orden de cierre hasta que sus contactos se tocan.",
    porQue: "Durante ese tiempo la aguja sigue girando. Se mide en la puesta en servicio; no se copia del catálogo.",
    ejemplo: `El caso de la app usa ${CASO.tCierreMs} ms.`,
    relacionados: ["angulo-adelanto", "interruptor"],
  },
  {
    id: "angulo-adelanto", nivel: 3, termino: "Ángulo de adelanto", enPantalla: "Phase advance, Breaker compensation",
    definicion: "Cuántos grados gira la fase durante el tiempo de cierre: 360 × Δf × t.",
    porQue: "La orden se da ese ángulo antes del 0° para que los contactos toquen justo en 0°.",
    ejemplo: `360 × ${fmt(DF, 2)} Hz × ${CASO.tCierreMs / 1000} s = ${fmt(R.anguloAvanceDeg, 2)}°.`,
    relacionados: ["tiempo-cierre", "sincronoscopio"],
  },
  {
    id: "check-sync", nivel: 3, termino: "Verificación de sincronismo (25)", enPantalla: "Check sync, Sync check",
    definicion: "Función que solo permite cerrar si ΔV, Δf y Δφ están dentro de la ventana. Es el 25 de ANSI.",
    porQue: "Es la última barrera contra un cierre fuera de fase, también cuando el cierre es manual.",
    ejemplo: "La pestaña Sincronismo hace la misma comprobación y explica cuál condición falla.",
    relacionados: ["ventana", "ansi"],
  },

  /* ---------- 4. En paralelo con la red ---------- */
  {
    id: "red", nivel: 4, termino: "Red comercial", enPantalla: "Mains, Utility",
    definicion: "La red de la distribuidora. Es mucho más grande que los grupos: en paralelo, ella fija la frecuencia y la tensión.",
    porQue: "En paralelo con la red, mover el gobernador no cambia la frecuencia: cambia los kW que entrega el grupo.",
    ejemplo: "El DSE8660 MKII vigila la red en la acometida y manda el interruptor de red.",
    relacionados: ["importacion", "exportacion", "isla"],
  },
  {
    id: "reparto", nivel: 4, termino: "Reparto de carga", enPantalla: "Load share (kW / kVAr)",
    definicion: "Que cada grupo entregue la misma fracción de su capacidad.",
    porQue: "Un grupo que se carga más que otro se sobrecalienta o dispara por sobrecarga mientras el otro va en vacío.",
    ejemplo: `Dos grupos de ${KW} kW con 1000 kW de carga: 500 kW cada uno (${Math.round((500 / KW) * 1000) / 10} %).`,
    relacionados: ["droop", "isocrono", "msc"],
  },
  {
    id: "droop", nivel: 4, termino: "Caída de velocidad (droop)", enPantalla: "Droop",
    definicion: "El gobernador deja bajar un poco la frecuencia a medida que sube la carga. Así varios grupos se reparten la carga sin comunicarse.",
    porQue: "Es el respaldo cuando se pierde la comunicación entre controladores.",
    ejemplo: "Con 3 % de droop y 60 Hz a plena carga, el grupo en vacío gira a 61,8 Hz.",
    relacionados: ["isocrono", "reparto", "gobernador"],
  },
  {
    id: "isocrono", nivel: 4, termino: "Isócrono", enPantalla: "Isochronous",
    definicion: "Frecuencia constante sin importar la carga. Con varios grupos en isla necesita un enlace de reparto (MSC).",
    porQue: "Dos grupos isócronos sin enlace pelean por la carga.",
    ejemplo: "Grupos en isla con DSE8610 MKII: isócronos, repartiendo por MSC.",
    relacionados: ["droop", "msc"],
  },
  {
    id: "msc", nivel: 4, termino: "Enlace MSC (DeepSea)", enPantalla: "MSC link",
    definicion: "Bus de comunicación entre controladores DSE para sincronizar y repartir kW y kVAr, prioridades y horas de marcha.",
    porQue: "Si se corta, los grupos pierden el reparto: los controladores alarman y pueden pasar a droop.",
    ejemplo: "Según DSE: hasta 32 controladores de grupo en el enlace, en cadena (no en estrella), máximo 240 m de cable.",
    relacionados: ["reparto", "barra-muerta"],
  },
  {
    id: "rampa", nivel: 4, termino: "Rampa de carga", enPantalla: "Ramp, Soft load / unload",
    definicion: "Subir o bajar la potencia del grupo de forma gradual en vez de golpe.",
    porQue: "Evita saltos de frecuencia y de tensión al entrar o salir de la red.",
    ejemplo: `Descargar ${KW} kW a 20 kW/s tarda ${KW / 20} s.`,
    relacionados: ["transicion-cerrada", "base-load"],
  },
  {
    id: "transicion-cerrada", nivel: 4, termino: "Transición cerrada", enPantalla: "Closed transition",
    definicion: "Pasar la carga de los grupos a la red (o al revés) poniéndolos un momento en paralelo, sin corte.",
    porQue: "La distribuidora suele limitar cuánto dura ese paralelo.",
    ejemplo: "La pestaña Red comercial calcula si la rampa de descarga cabe en el tiempo de paralelo que permite la distribuidora.",
    relacionados: ["rampa", "red"],
  },
  {
    id: "base-load", nivel: 4, termino: "Carga base", enPantalla: "Base load, Fixed export",
    definicion: "El grupo entrega una potencia fija y la red da el resto.",
    porQue: "Si la carga de la planta baja de esa potencia fija, el sobrante se exporta: solo se usa si hay permiso.",
    ejemplo: "Grupo en carga base a 600 kW con planta de 900 kW: la red da 300 kW.",
    relacionados: ["peak-shaving", "exportacion"],
  },
  {
    id: "peak-shaving", nivel: 4, termino: "Recorte de punta", enPantalla: "Peak lopping / Peak shaving",
    definicion: "Arrancar grupos solo cuando la demanda pasa un límite, para no pagar la punta de la red.",
    porQue: "Exige operar horas en paralelo con la red: régimen prime, no standby.",
    ejemplo: "Límite de 1200 kW: con 1500 kW de demanda los grupos dan 300 kW.",
    relacionados: ["base-load", "importacion"],
  },
  {
    id: "importacion", nivel: 4, termino: "Importación", enPantalla: "Mains import",
    definicion: "Energía que entra desde la red.",
    porQue: "Sin permiso de exportar se controla para mantener una importación mínima, así una variación de carga no exporta.",
    ejemplo: "Importación mínima de 50 kW (ajuste de ejemplo).",
    relacionados: ["exportacion", "potencia-inversa"],
  },
  {
    id: "exportacion", nivel: 4, termino: "Exportación", enPantalla: "Mains export",
    definicion: "Energía que sale de la planta hacia la red.",
    porQue: "Solo con contrato y medidor bidireccional. La distribuidora puede exigir un relé que lo impida.",
    ejemplo: "32 de red ajustado para abrir si la exportación pasa un umbral por un tiempo.",
    relacionados: ["importacion", "red"],
  },
  {
    id: "potencia-inversa", nivel: 4, termino: "Potencia inversa (32)", enPantalla: "Reverse power",
    definicion: "Cuando un grupo deja de dar kW y empieza a recibirlos, el alternador mueve al motor como si fuera un motor eléctrico.",
    porQue: "Daña el motor diésel y le quita potencia al sistema. La protección 32 abre el interruptor del grupo.",
    ejemplo: "Un grupo que cierra con deslizamiento negativo (más lento que la barra) entra tomando kW: por eso se cierra un poco más rápido.",
    relacionados: ["deslizamiento", "kw", "ansi"],
  },
  {
    id: "control-maestro", nivel: 4, termino: "Control maestro (DMC 8000)", enPantalla: "Master control, DMC",
    definicion: "Un controlador central que manda el interruptor de red, los de grupo y los de enlace, y decide qué grupos arrancan.",
    porQue: "Concentra la lógica de transferencia, recorte de punta y carga base de toda la central.",
    ejemplo: "Cummins DMC 8000: controla interruptor de red, de grupo y de enlace; Modbus TCP/IP estándar (ficha Cummins).",
    relacionados: ["peak-shaving", "transicion-cerrada"],
  },

  /* ---------- 5. Proteger ---------- */
  {
    id: "ansi", nivel: 5, termino: "Números ANSI", enPantalla: "ANSI device numbers",
    definicion: "Números de IEEE C37.2 para nombrar funciones: 25 sincronismo, 27 subtensión, 32 potencia direccional, 40 pérdida de excitación, 46 desbalance, 50/51 sobrecorriente, 52 interruptor, 59 sobretensión, 78 salto de fase, 81 frecuencia, 86 bloqueo.",
    porQue: "Así se lee el unifilar y el manual del relé sin ambigüedad.",
    ejemplo: "«81U a 58,5 Hz en 300 s» = subfrecuencia que abre si la frecuencia queda bajo 58,5 Hz por 300 s.",
    relacionados: ["check-sync", "potencia-inversa", "bloqueo-86"],
  },
  {
    id: "isla", nivel: 5, termino: "Isla no intencional", enPantalla: "Loss of mains, Islanding",
    definicion: "La red se cae pero los grupos siguen en paralelo alimentando también la red de la distribuidora.",
    porQue: "Peligro para quien trabaja en la red, y cuando la red recierra lo hace fuera de fase sobre los grupos.",
    ejemplo: "IEEE 1547 pide dejar de energizar la red en 2 s; el recierre de la distribuidora suele ser más rápido, por eso se usan 81R y 78.",
    relacionados: ["desacople", "rocof", "salto-vector"],
  },
  {
    id: "desacople", nivel: 5, termino: "Ajustes de desacople", enPantalla: "Mains decoupling",
    definicion: "Los umbrales de tensión y frecuencia (con su tiempo) que abren el interruptor de red estando en paralelo.",
    porQue: "Los fija la distribuidora; un ajuste más permisivo que su norma no se acepta.",
    ejemplo: `Referencia IEEE 1547 Cat II: 81U ${UF1?.valor ?? "—"} Hz en ${UF1?.tS ?? "—"} s.`,
    relacionados: ["isla", "ansi"],
  },
  {
    id: "rocof", nivel: 5, termino: "ROCOF (81R)", enPantalla: "ROCOF, df/dt",
    definicion: "Velocidad de cambio de la frecuencia en Hz/s. Al caer la red, la frecuencia de la isla cambia rápido.",
    porQue: "Detecta la isla antes que 81U/81O. Ajustado muy sensible, dispara con perturbaciones normales de la red.",
    ejemplo: "No tiene valor por defecto en IEEE 1547: lo fija la distribuidora.",
    relacionados: ["isla", "salto-vector"],
  },
  {
    id: "salto-vector", nivel: 5, termino: "Salto de vector (78)", enPantalla: "Vector shift",
    definicion: "Salto brusco del ángulo de la tensión cuando cambia de golpe la carga del grupo, como al perder la red.",
    porQue: "Detecta la isla en un ciclo. Muchos fabricantes lo nombran 78; confirme el número en el manual del equipo.",
    ejemplo: "Ajuste típico de algunos grados; lo fija la distribuidora.",
    relacionados: ["rocof", "isla"],
  },
  {
    id: "bloqueo-86", nivel: 5, termino: "Bloqueo (86)", enPantalla: "Lockout",
    definicion: "Relé que, tras un disparo grave, impide volver a cerrar hasta que alguien lo rearma a mano.",
    porQue: "Obliga a revisar la causa antes de volver a energizar.",
    ejemplo: "Disparo por 87T del transformador → 86 bloquea el interruptor de red.",
    relacionados: ["ansi", "interruptor"],
  },

  /* ---------- 6. Comunicar ---------- */
  {
    id: "modbus", nivel: 6, termino: "Modbus RTU / GenComm", enPantalla: "Modbus, RS485, GenComm",
    definicion: "Protocolo para leer registros del controlador. Los DSE usan el mapa GenComm: dirección = página × 256 + offset.",
    porQue: "Permite que la app lea f, V y rotación sin copiarlos a mano.",
    ejemplo: "Frecuencia del grupo en DSE8610 MKII: página 4, offset 7 → dirección 1031, en pasos de 0,1 Hz.",
    relacionados: ["j1939", "msc"],
  },
  {
    id: "j1939", nivel: 6, termino: "J1939 (CAN del motor)", enPantalla: "J1939, ECU / ECM",
    definicion: "Bus CAN por el que el ECM del motor CAT informa presión, temperatura, rpm y códigos de falla, y por el que recibe la orden de velocidad (mensaje TSC1).",
    porQue: "En esta planta el DSE mueve la velocidad del grupo por J1939: si el bus falla, el sincronizador no puede igualar la frecuencia ni repartir kW. Una alarma de motor llega al DSE por aquí como SPN/FMI.",
    ejemplo: `Bus del ${EG.tag}: ECM del ${EG.motor} — ${EG.controlador} — DSE8610 MKII, con 120 Ω en el ECM y en el DSE. Apagado, entre CAN-H y CAN-L se miden unos 60 Ω.`,
    relacionados: ["modbus", "grupo", "emcp"],
  },
  {
    id: "emcp", nivel: 6, termino: "EMCP 4.4 (controlador Cat)", enPantalla: "EMCP 4.4, AC Overview, Engine Overview",
    definicion: "Controlador de grupo de Caterpillar: arranca y para el motor, protege motor y alternador y muestra lo que lee del ECM por J1939.",
    porQue: "Si el grupo trae EMCP y el sincronismo lo hace otro controlador en el tablero de barra, hay que saber cuál de los dos manda el cierre.",
    ejemplo: `Pantallas reales del ${EG.tag}: ${LE.tensionV} V, ${LE.corrienteA} A, ${LE.frecuenciaHz} Hz, ${LE.rpm} rpm, aceite ${LE.presionAceitePsi} psi, refrigerante ${LE.refrigeranteC} °C, batería ${LE.bateriaV} V, ${n0(Math.floor(LE.horas))} h. Promedio de vida: ${n0(LE.combustibleTotalL)} l ÷ ${n0(Math.floor(LE.horas))} h ≈ ${Math.round(consumoMedio(LE.combustibleTotalL, LE.horas) * 10) / 10} l/h.`,
    relacionados: ["j1939", "grupo", "derrateo-altura"],
  },
];

const POR_ID = new Map(GLOSARIO.map((t) => [t.id, t]));
export const termino = (id: string): Termino | undefined => POR_ID.get(id);

const sinTildes = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Busca en término, palabra en pantalla, definición y ejemplo, sin importar tildes ni mayúsculas. */
export function buscarTerminos(texto: string, nivel?: Nivel): Termino[] {
  const q = sinTildes(texto.trim());
  return GLOSARIO.filter((t) => (nivel === undefined || t.nivel === nivel) &&
    (!q || sinTildes(`${t.termino} ${t.enPantalla ?? ""} ${t.definicion} ${t.ejemplo}`).includes(q)));
}

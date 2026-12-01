/**
 * Contenido propio de DeepSea (DSE8610 MKII por grupo + DSE8660 MKII en la red) con grupos CAT.
 * Los textos de alarma y los nombres de parámetros se confirman en el manual del DSE y en
 * DSE Configuration Suite para la versión de firmware instalada.
 */
import type { Sintoma } from "./diagnostico";
import type { ItemChecklist } from "./checklist";

export const SINTOMAS_DEEPSEA: readonly Sintoma[] = [
  {
    id: "dse-fail-sync",
    titulo: "Alarma de falla de sincronización (Fail to Sync) en el DSE8610",
    causas: [
      "Ganancia/estabilidad del sincronizador mal ajustada: el grupo oscila alrededor del 0°",
      "Polarización de velocidad al ECM CAT sin efecto: sentido invertido, rango corto o mensaje J1939 no aceptado",
      "Si la polarización es analógica: cableado o escala de la salida al regulador incorrectos",
      "Red con frecuencia inestable",
      "Temporizador de sincronización demasiado corto",
    ],
    verificar: [
      "Con el grupo en vacío, forzar polarización de velocidad y comprobar que la frecuencia sube y baja en el sentido correcto",
      "Ver en el DSE que el ECM CAT reporta comunicación J1939 sin errores",
      "Observar el sincroscopio del DSE: giro lento y parejo antes de ajustar ganancias",
    ],
  },
  {
    id: "dse-msc",
    titulo: "Alarmas del enlace MSC (falla MSC, ID duplicado, muy pocos grupos)",
    causas: [
      "Dos controladores con el mismo número de ID en el MSC",
      "Cable MSC cortado, sin pantalla a tierra o sin resistencias de terminación en los extremos",
      "Cantidad de equipos esperados en el MSC distinta de los conectados",
      "Un controlador apagado o con firmware incompatible",
    ],
    verificar: [
      "Revisar que cada DSE8610 y el DSE8660 tengan ID MSC único",
      "Medir la resistencia de terminación del bus con todo apagado",
      "Confirmar el número de equipos configurado en todos los controladores",
    ],
  },
  {
    id: "dse-out-of-sync",
    titulo: "Fuera de sincronismo (Out of Sync) estando cerrado o al cerrar",
    causas: [
      "TP de barra o de red con fase de referencia distinta a la del grupo",
      "Rotación de fases invertida entre grupo, barra y red",
      "Tiempo de cierre del interruptor mayor al previsto",
    ],
    verificar: [
      "Prueba de fasaje con barra muerta: ≈ 0 V entre fases homólogas en sincronismo",
      "Comparar las lecturas de tensión de barra y red en el DSE con un multímetro",
    ],
  },
  {
    id: "dse-reparto",
    titulo: "Los grupos CAT no se reparten la carga por igual",
    causas: [
      "Ganancias de control de carga distintas entre controladores",
      "Polaridad o relación de TC distinta en un grupo",
      "Un ECM con límite de potencia o derrateo activo (altura, temperatura)",
    ],
    verificar: [
      "Comparar kW de cada DSE con un analizador en el mismo instante",
      "Revisar en el ECM CAT si hay derrateo activo",
      "Igualar parámetros de control de carga en todos los DSE8610",
    ],
  },
  {
    id: "dse-inversa",
    titulo: "Disparo por potencia inversa o por desacople de red (ROCOF / salto de vector)",
    causas: [
      "Rampa de descarga que llega a cero antes de abrir el interruptor",
      "Ajustes de desacople de red demasiado sensibles: disparos en falso con maniobras de la distribuidora",
      "TC con polaridad invertida",
    ],
    verificar: [
      "Contrastar los ajustes de desacople con los exigidos por la distribuidora",
      "Probar con inyección los umbrales de desacople y de potencia inversa",
    ],
  },
  {
    id: "dse-avr",
    titulo: "kVAR altos o diferentes entre grupos en paralelo",
    causas: [
      "Polarización de tensión al regulador del alternador sin efecto o invertida",
      "Modo de reactivos en paralelo con red mal elegido (debe ser fp o kVAR constante)",
    ],
    verificar: [
      "Forzar la polarización de tensión con el grupo en vacío y ver que la tensión responde en el sentido correcto",
      "Revisar el modo de control de reactivos en el DSE8660",
    ],
  },
];

export const CHECKLIST_DEEPSEA: readonly ItemChecklist[] = [
  { id: "d01", grupo: "Antes de energizar", texto: "Permiso de conexión y ajustes de desacople de red aprobados por la distribuidora" },
  { id: "d02", grupo: "Antes de energizar", texto: "Un DSE8610 MKII por grupo CAT y un DSE8660 MKII en la acometida, con la misma versión de configuración" },
  { id: "d03", grupo: "Antes de energizar", texto: "Enlace MSC cableado, apantallado, con terminación y un ID único por controlador" },
  { id: "d04", grupo: "Antes de energizar", texto: "Relación y polaridad de TP y TC verificadas en cada DSE" },
  { id: "d05", grupo: "Pruebas sin red", texto: "Comunicación J1939 con el ECM CAT sin errores; lecturas de motor visibles en el DSE" },
  { id: "d06", grupo: "Pruebas sin red", texto: "Polarización de velocidad: sube y baja la frecuencia en el sentido correcto" },
  { id: "d07", grupo: "Pruebas sin red", texto: "Polarización de tensión al regulador: sube y baja la tensión en el sentido correcto" },
  { id: "d08", grupo: "Pruebas sin red", texto: "Rotación de fases y fasaje con barra muerta verificados" },
  { id: "d09", grupo: "Pruebas sin red", texto: "Grupos sincronizan y reparten carga entre sí en barra aislada" },
  { id: "d10", grupo: "Paralelo con red", texto: "Primer cierre a red con interruptor en prueba; luego real con Δf positivo" },
  { id: "d11", grupo: "Paralelo con red", texto: "Rampa de toma y descarga suave; abre antes de llegar a potencia inversa" },
  { id: "d12", grupo: "Paralelo con red", texto: "Modo probado (carga base, recorte de punta o transferencia cerrada)" },
  { id: "d13", grupo: "Paralelo con red", texto: "Arranque y parada por demanda entre grupos probado" },
  { id: "d14", grupo: "Protecciones", texto: "Comprobación de sincronismo (25) del DSE verificada" },
  { id: "d15", grupo: "Protecciones", texto: "Desacople de red (27/59, 81O/U, ROCOF, salto de vector) probado por inyección" },
  { id: "d16", grupo: "Protecciones", texto: "Potencia inversa del grupo y de la acometida probadas" },
];

/**
 * Árbol de diagnóstico para fallas de sincronismo y paralelo con red.
 * Causas genéricas de sistemas de paralelo con control maestro (tipo DMC 8000 con
 * controladores de grupo PowerCommand). Los nombres de parámetros, menús y códigos
 * de falla deben confirmarse en el manual del equipo instalado.
 */

export interface Sintoma {
  id: string;
  titulo: string;
  causas: string[];
  verificar: string[];
}

export const SINTOMAS: readonly Sintoma[] = [
  {
    id: "no-sincroniza",
    titulo: "Falla por tiempo de sincronización agotado (no llega a cerrar)",
    causas: [
      "Ganancias del regulador de velocidad o del sincronizador muy bajas o muy altas (oscila alrededor del 0°)",
      "Frecuencia de la red inestable o fuera de la ventana",
      "Rango de polarización de velocidad (speed bias) insuficiente",
      "Lectura de tensión de red o de barra errónea (TP, fusible, cableado)",
      "Tiempo de sincronización configurado demasiado corto",
    ],
    verificar: [
      "Medir con instrumento f y V del grupo y de la red y comparar con lo que muestra el controlador",
      "Revisar fusibles y relación de los TP de red y de barra",
      "Observar el sincronoscopio: ¿gira lento y uniforme o salta?",
      "Ajustar ganancias del sincronizador de a poco, una a la vez",
    ],
  },
  {
    id: "no-permisivo",
    titulo: "Valores dentro de ventana pero el permisivo de cierre (25) no aparece",
    causas: [
      "Polaridad o fase de referencia de los TP invertida (el controlador ve 180° o 120° de desfase)",
      "Rotación de fases distinta entre grupo y red",
      "Ventana del relé 25 externo más estrecha que la del controlador",
      "Interruptor sin listo para cerrar (resorte descargado, enclavamiento, bloqueo 86)",
    ],
    verificar: [
      "Prueba de fasaje con barra muerta y voltímetro entre fases homólogas (≈ 0 V en sincronismo)",
      "Comprobar rotación con secuencímetro a ambos lados del interruptor",
      "Revisar estado del relé de bloqueo y del mando del interruptor",
    ],
  },
  {
    id: "potencia-inversa",
    titulo: "Disparo por potencia inversa (32) al cerrar o al bajar carga",
    causas: [
      "Cierre con el grupo más lento que la red",
      "Rampa de descarga (soft unload) que llega a 0 kW antes de abrir",
      "Polaridad de un TC invertida: el controlador mide potencia con signo cambiado",
      "Ajuste de 32 demasiado sensible o sin retardo",
    ],
    verificar: [
      "Verificar que el grupo cierre ligeramente rápido (Δf positivo)",
      "Con el grupo en paralelo y carga conocida, comparar kW y su signo fase por fase",
      "Revisar umbral de apertura al final de la descarga",
    ],
  },
  {
    id: "reactivos",
    titulo: "kVAR altos, sobrecorriente o disparo por pérdida de excitación (40) en paralelo",
    causas: [
      "Control de reactivos en modo equivocado (debe ser fp o kVAR constante con red)",
      "Tensión de red que varía y el grupo la sigue en caída (droop) de tensión",
      "Polaridad de TC de la fase usada para kVAR",
    ],
    verificar: [
      "Confirmar el modo de control de reactivos en paralelo con red",
      "Comparar kVAR medido en el controlador con un analizador",
    ],
  },
  {
    id: "oscila-carga",
    titulo: "La potencia oscila (pendulea) en paralelo",
    causas: [
      "Ganancias de control de carga muy altas",
      "Combustible, filtro o actuador con respuesta irregular",
      "Interacción con otro grupo en el mismo modo de control",
    ],
    verificar: [
      "Registrar kW y frecuencia con alta resolución",
      "Bajar ganancias de carga; revisar actuador y suministro de combustible",
    ],
  },
  {
    id: "perdida-red",
    titulo: "Disparo o no disparo ante pérdida de red (anti-isla)",
    causas: [
      "Ajustes de 27/59, 81O/U, ROCOF o salto de vector demasiado sensibles (disparos en falso)",
      "Ajustes demasiado amplios: el grupo queda en isla alimentando la red",
      "Retardos no coordinados con el reconectador de la distribuidora",
    ],
    verificar: [
      "Contrastar los ajustes con los exigidos por la distribuidora y por IEEE 1547",
      "Probar con inyección secundaria los relés de interconexión",
    ],
  },
];

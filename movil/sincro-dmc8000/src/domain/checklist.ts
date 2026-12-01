/** Lista de puesta en servicio del paralelo grupo–red. */

export type Respuesta = "OK" | "NO" | "NA";

export interface ItemChecklist {
  id: string;
  grupo: "Antes de energizar" | "Pruebas sin red" | "Paralelo con red" | "Protecciones";
  texto: string;
}

export const CHECKLIST: readonly ItemChecklist[] = [
  { id: "c01", grupo: "Antes de energizar", texto: "Permiso de conexión de la distribuidora y ajustes de interconexión aprobados" },
  { id: "c02", grupo: "Antes de energizar", texto: "Relación y polaridad de TP y TC verificadas contra el unifilar" },
  { id: "c03", grupo: "Antes de energizar", texto: "Enclavamientos de interruptores de grupo, barra y red probados" },
  { id: "c04", grupo: "Antes de energizar", texto: "Bloqueo y etiquetado retirados; personal informado" },
  { id: "c05", grupo: "Pruebas sin red", texto: "Rotación de fases igual a ambos lados del interruptor de red" },
  { id: "c06", grupo: "Pruebas sin red", texto: "Prueba de fasaje: ≈ 0 V entre fases homólogas en sincronismo" },
  { id: "c07", grupo: "Pruebas sin red", texto: "Interruptor en posición prueba: cierre comandado sólo dentro de ventana" },
  { id: "c08", grupo: "Pruebas sin red", texto: "Tiempo de cierre del interruptor medido y cargado en el sincronizador" },
  { id: "c09", grupo: "Paralelo con red", texto: "Primer cierre con Δf positivo y pequeño; sin golpe de potencia" },
  { id: "c10", grupo: "Paralelo con red", texto: "Signo y magnitud de kW y kVAR confirmados con analizador" },
  { id: "c11", grupo: "Paralelo con red", texto: "Rampa de toma de carga y descarga (soft load / unload) suave" },
  { id: "c12", grupo: "Paralelo con red", texto: "Modo de operación probado (carga base, recorte de punta o transferencia cerrada)" },
  { id: "c13", grupo: "Protecciones", texto: "25 sincronismo verificado" },
  { id: "c14", grupo: "Protecciones", texto: "32 potencia inversa (grupo y, si aplica, acometida) probada" },
  { id: "c15", grupo: "Protecciones", texto: "27/59 y 81O/U de interconexión probados por inyección" },
  { id: "c16", grupo: "Protecciones", texto: "Protección contra isla (ROCOF / salto de vector) probada" },
];

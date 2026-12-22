# Etapa 1 — Necesidad: cartera de ideas para Arequipa

Fecha: 2026-12-12 · Método: búsqueda web (prensa local, Sunass, Defensoría, tesis UCSM).
Etiquetas: **[VERIFICADO: fuente]** = dato publicado · **[SUPUESTO]** = falta confirmar en entrevistas (Etapa 2).

## 1. Evidencia encontrada

| # | Problema | Evidencia |
|---|---|---|
| E1 | Cortes de agua frecuentes | 430 interrupciones ene–jul 2026; Cerro Colorado es el distrito con más casos [VERIFICADO: Sunass vía El Búho, ago 2026] |
| E2 | Cortes masivos | Un corte afectó a más de 110 000 hogares en 8 distritos [VERIFICADO: Peru21] |
| E3 | Sedapar sin respaldo suficiente | Contraloría: Sedapar no tiene camiones cisterna suficientes para emergencias [VERIFICADO: El Búho, oct 2026] |
| E4 | Robos a viviendas | Ola de robos en Mariano Melgar (dic 2026); casa en Cerro Colorado robada por 4.ª vez (jul 2026) [VERIFICADO: El Búho, Correo] |
| E5 | Cámaras públicas caídas | Más del 58 % de las 63 cámaras del Cercado fuera de servicio [VERIFICADO: Defensoría] |
| E6 | Vecinos ya pagan seguridad | Cámaras privadas de vecinos grabaron un robo [VERIFICADO: Canal N] |
| E7 | Picos al volver la luz | SEAL recomienda desenchufar equipos por picos al restablecerse el servicio; cortes de hasta 8 h [VERIFICADO: La República] |
| E8 | Parque de termas solares | ~68 000 sistemas, 87 % del mercado nacional [VERIFICADO: tesis UCSM 2016 — dato antiguo] |
| E9 | Heladas en zonas altas | Murió el 60 % de crías de alpaca en Caylloma; heladas dañaron ~mitad de 6 500 ha en Pocsi/Polobaya/Chiguata [VERIFICADO: Correo, La República 2023] |
| E10 | Monóxido de carbono en el hogar | Padre e hija murieron en Arequipa por CO de un horno (2024) [VERIFICADO: El Popular] |
| — | Bombas quemadas por trabajar en seco | [SUPUESTO] — no hallé dato publicado; preguntar a gasfiteros y vendedores de bombas |
| — | Precio del agua por cisterna privada | [SUPUESTO] — no hay tarifa publicada; Sedapar reparte gratis en emergencias |

## 2. Ideas de producto (Temu = control · local = protección/potencia)

| # | Producto | Problema | Qué armas tú | Ticket estimado |
|---|---|---|---|---|
| A | **Cisterna Inteligente** | E1–E3 | Nivel ultrasónico + ESP32 + corte de bomba en seco + alertas; tablero con guardamotor local | S/ 450–700 instalado [SUPUESTO] |
| A2 | **Kit Bomba Segura** (versión mínima de A) | Bomba quemada | Solo protección en seco + retardo de rearranque, sin app | S/ 180–280 [SUPUESTO] |
| B | **Alarma Vecinal por Cuadra** | E4–E6 | Botón de pánico por casa → sirena + reflectores de toda la cuadra + aviso al grupo; batería de respaldo | S/ 150/casa + central [SUPUESTO] |
| C | **Guardián de Voltaje para bodegas** | E7 | Medición (PZEM-004T) + corte por sobre/bajo voltaje + rearranque con retardo + registro de eventos para reclamar a SEAL/Osinergmin | S/ 250–400 [SUPUESTO] |
| D | **Terma Solar Inteligente** | E8 | Temperatura de tanque + apoyo eléctrico con horario + alerta de fuga/limpieza | S/ 300–450 [SUPUESTO] |
| E | **Alerta de Helada** | E9 | Estación de temperatura + sirena/SMS para cooperativas | B2G, ticket incierto |
| F | **Detector de CO/gas con corte** | E10 | Detector + electroválvula + extractor | Alto riesgo legal |

## 3. Evaluación contra la PUERTA (frecuente + ya gastan + mi oficio da ventaja)

| # | Frecuente | Ya gastan dinero | Ventaja de mi oficio | Competencia | Riesgo | Puerta |
|---|---|---|---|---|---|---|
| A | ✅ VERIFICADO | 🟡 SUPUESTO (tanques, bombas) | ✅ motores, protección | Baja (flotadores mecánicos) | Bajo | **PASA condicional** |
| A2 | ✅ | 🟡 SUPUESTO | ✅ | Baja | Bajo | **PASA condicional** |
| B | ✅ VERIFICADO | ✅ VERIFICADO (cámaras privadas) | 🟡 iluminación/tableros sí; seguridad no | Alta (cámaras baratas) | Medio | **PASA condicional** — diferenciarse por "cuadra" y no por cámara |
| C | ✅ VERIFICADO (cortes) | 🟡 SUPUESTO (artefactos quemados) | ✅ calidad de energía | Media (protectores S/ 30–60) | Bajo | **PASA condicional** — solo si el registro para reclamos tiene valor |
| D | 🟡 SUPUESTO | ✅ ya compraron terma | ✅ | Baja | Bajo | **NO PASA aún** — no hay evidencia de que el agua fría sea un dolor |
| E | ✅ estacional | ❌ cliente con poco dinero / Estado | 🟡 | — | Venta lenta | **NO PASA** — archivar |
| F | 🟡 casos aislados | ❌ | 🟡 | Alta | **Alto**: si falla hay muertos; Regla 3 exige sensor certificado | **NO PASA** — descartar |

## 4. Recomendación

1. **Seguir con A + A2 como una sola línea:** A2 es la entrada barata y A es la versión mejorada. Comparten firmware y tablero.
2. **Validar en paralelo B y C.** Se pueden preguntar en las mismas entrevistas, en las mismas casas y bodegas.
3. **Archivar D, E y F**, salvo que en las entrevistas aparezca el dolor.

Lo que falta para cerrar la puerta: confirmar con dinero real el criterio "ya gastan" (cuánto pagaron por la última bomba o por el último artefacto quemado). Eso se hace en la Etapa 2.

## Fuentes
- https://elbuho.pe/2026/08/arequipa-piden-a-sedapar-en-la-mira-tras-430-cortes-de-agua-en-7-meses/
- https://peru21.pe/peru/corte-de-agua-afecta-110000-hogares-en-arequipa-este-martes/
- https://elbuho.pe/2026/10/el-88-de-arequipa-quedaria-sin-agua-potable-y-sedapar-no-tiene-camiones-cisterna-suficientes-para-atenderlo/
- https://elbuho.pe/2026/12/arequipa-vecinos-de-mariano-melgar-advierten-que-tomaran-justicia-por-sus-manos-ante-ola-de-robos/
- https://diariocorreo.pe/noticias/robo-a-vivienda/
- https://www.gob.pe/institucion/defensoria/noticias/938270-arequipa-defensoria-del-pueblo-pide-reforzar-acciones-de-prevencion-ante-incremento-significativo-de-la-criminalidad
- https://canaln.pe/peru/video-arequipa-camaras-captaron-accionar-roba-casas-n454903
- https://larepublica.pe/sociedad/2026/01/12/corte-de-luz-en-arequipa-programado-por-seal-hoy-13-de-enero-9-distritos-afectadas-y-horarios-evat-1162632
- https://elbuho.pe/2026/09/cortes-de-luz-programados-en-arequipa-zonas-y-horarios-del-22-al-25-de-septiembre/
- https://repositorio.ucsm.edu.pe/bitstreams/93469bd6-e400-4da3-87b0-5863ad6d35e1/download
- https://diariocorreo.pe/edicion/arequipa/el-60-de-camelidos-muere-por-frio-en-partes-altas-de-arequipa-noticia/
- https://larepublica.pe/sociedad/2023/01/08/heladas-inusuales-malograron-la-mitad-de-cultivos-en-zona-oriental-de-arequipa-lrsd
- https://elpopular.pe/actualidad/noticias-peru/2024/08/28/arequipa-padre-e-hija-dejan-pollo-cocinando-en-horno-y-mueren-tras-inhalar-monoxido-de-carbono-2113412

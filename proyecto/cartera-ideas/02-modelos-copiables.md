# Análisis de mercado — modelos exitosos para copiar en Arequipa

Fecha: 2026-12-12 · Skill: `.claude/skills/analisis-mercado` · Datos de puntaje: `02-modelos-copiables.json`
Patrón buscado: importar componentes chinos → ensamblar, programar (Claude Code) e instalar en Arequipa → vender como solución con servicio mensual.

## Paso 1 — Modelos probados

| Modelo | Qué hace | Evidencia de éxito |
|---|---|---|
| **Yodeck** (Grecia) | Reproductor barato (Raspberry Pi) + software en la nube para mostrar menús, precios y promociones en cualquier TV; cobra por pantalla al mes | Más de 65 000 clientes en 135 países [VERIFICADO: Raspberry Pi, Invidis 2026]; ~US$ 15 M de ingresos en 2024 sin inversionistas [Latka — estimación de terceros, no auditada] |
| **Importadores-armadores de pantallas LED** en Perú | Importan módulos y procesadores LED de China, arman y alquilan o venden pantallas | Registros de importación de pantallas y módulos LED de China [VERIFICADO: Veritrade]; las pantallas digitales son 55–60 % de la inversión en publicidad exterior y sus ingresos crecieron 10× desde 2013 [VERIFICADO: Mercado Negro] |
| **Hunter / Tracklink** (GPS) | Rastreador + plataforma + cuota mensual | Hunter apunta a crecer más de 20 % con Perú como su principal mercado [VERIFICADO: Gestión — nota posiblemente antigua] |

Mercado de Arequipa: 136 988 mypes formales, 5.9 % del país [VERIFICADO: El Peruano/PRODUCE 2024].

## Paso 2 — Adaptación a Arequipa

### A · PantallaMenú (copia local de Yodeck)
- **Importas:** reproductor (Android TV box o Raspberry Pi), soportes y cables.
- **Haces aquí:** software propio hecho con Claude Code (panel web, lista de reproducción, precios del día, funciona sin internet), instalación (soporte, toma, estabilizador) y **actualización del contenido por WhatsApp** ("mándame la foto del plato y la pongo hoy").
- **Clientes:** pollerías, picanterías, restaurantes, farmacias, clínicas, colegios y academias.
- **Cobro:** instalación S/ 350 (deja ~S/ 170) + S/ 59/pantalla/mes (deja ~S/ 50) [SUPUESTO]. El cliente pone su TV o se la consigues al costo.
- **Diferencia frente a Yodeck:** en español, pago por Yape y alguien local que **hace el contenido** (Yodeck solo da el software).
- **Tamaño:** TAM 137 000 mypes → SAM ~5 000 locales de comida y salud en la ciudad [SUPUESTO] → SOM año 1: 30 pantallas.

### B · Pantallas LED armadas en Arequipa
- **Importas:** módulos P3/P4/P5, tarjetas receptoras, fuentes y controlador.
- **Haces aquí:** gabinete y estructura, cableado y protecciones (locales), programación del controlador y contenido.
- **Clientes:** fachadas de negocios, iglesias, discotecas, colegios y alquiler para eventos.
- **Cobro:** S/ 3 000–12 000 por pantalla, ~35 % de utilidad [SUPUESTO].
- **Riesgos:** importación formal (más de US$ 200), permiso municipal de anuncios en exteriores, trabajo en altura y capital de ~S/ 6 000.

### C · GPS / telemetría con plataforma propia (Traccar, de código abierto)
- **Importas:** rastreadores. **Haces aquí:** instalación, plataforma y alertas.
- **Contra:** mucha competencia (Hunter, Tracklink, Geotab). La obligación de monitoreo de carga tiene las sanciones **suspendidas** (DS 023-2025-MTC) [VERIFICADO]. Posible cruce con la telemetría de equipos de tu empleador.

## Paso 3 y 4 — Puntaje y supervivencia (costo de vida S/ 940)

| Idea | Puntaje | Puerta | Mes 1 | Mes 3 | Mes 6 | Cubre S/ 940 | Recupera inversión |
|---|---|---|---|---|---|---|---|
| **A · PantallaMenú** | **4.05** | ✅ PASA | 340 | 810 | 1 580 | mes 6 (pesimista: no) | mes 3 (inversión S/ 1 500) |
| B · LED armadas | 3.45 | ❌ por poco | −150 | 1 950 | 4 050 | mes 3 (pesimista: mes 6) | mes 4 (inversión S/ 6 000) |
| C · GPS | 3.10 | ❌ | 180 | 780 | 1 690 | mes 6 (pesimista: no) | mes 3 |

B gana más por venta, pero sus ingresos son irregulares: un mes sin venta da −S/ 150.

## Paso 5 — Decisión

1. **Principal: A · PantallaMenú.** Poca inversión, cobro mensual y casi sin riesgo. Claude Code construye el software.
2. **Complementaria: B · LED**, solo cuando A ya tenga unos 10 clientes. Usa el mismo software de contenido y se vende a los mismos negocios.
3. **Caja rápida mientras tanto:** el servicio eléctrico express (`proyecto/plan-negocio/01-opciones-rentabilidad.md`).
4. **C descartada** por competencia y posible conflicto con el empleador.

Siguiente: Etapa 2 de A. Entrevistar a 10 negocios (6 de comida, 2 farmacias o clínicas, 2 colegios o academias) sobre cómo cambian hoy sus precios y promociones y cuánto gastan en impresión de banners y menús.

## Fuentes
- https://raspberrypi.com/news/yodeck-bakes-raspberry-pi-into-digital-signage-all-over-the-world
- https://invidis.com/news/2026/09/yodeck-simplicity-sells/
- https://getlatka.com/companies/yodeck-digital-signage
- https://www.veritradecorp.com/en/peru/imports-y-exports-led-screen-by-juan-pretel-eirl/ruc-20612954454
- https://especialistas.mercadonegro.pe/?p=2423
- https://www.peru-retail.com/de-tiendas-a-universidades-como-la-carteleria-digital-redefine-la-interaccion-con-el-publico/
- https://gestion.pe/noticias/gps/
- https://busquedas.elperuano.pe/dispositivo/NL/2513239-1
- https://elperuano.pe/noticia/270668-el-numero-de-empresas-formales-aumento-en-2024

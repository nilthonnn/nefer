---
name: analisis-mercado
description: Evalúa ideas de negocio tipo "importar componentes chinos + ensamblar, programar e instalar en Arequipa + vender como solución o servicio". Úsala cuando el usuario pida nuevas ideas, copiar un emprendimiento exitoso, comparar opciones o saber si algo es rentable. Produce una tabla con puntaje ponderado, economía unitaria y el mes en que se cubre el costo de vida.
---

# Análisis de mercado — algoritmo consolidado

## Reglas
- Cada dato lleva [VERIFICADO: fuente] o [SUPUESTO]. Nunca inventar cifras ni normas.
- Seguridad y potencia (protecciones, cable, contactores) siempre se compran en el mercado local y certificadas.
- Revisar siempre un posible conflicto con el empleador actual del usuario.
- Guardar el resultado en `proyecto/cartera-ideas/NN-<tema>.md` y actualizar `proyecto/cartera-ideas/estado.md`.

## Paso 1 — Copiar un modelo probado
Buscar 3 negocios que ya funcionen con el mismo patrón (afuera o en Perú). De cada uno anotar: qué vende, a quién, cómo cobra (venta única o suscripción) y la evidencia de éxito (clientes, ingresos, crecimiento).

## Paso 2 — Adaptar a Arequipa
Definir para cada modelo:
- **Qué se importa** (China/Temu/AliExpress) y **qué se hace aquí**: ensamblaje, programación con Claude Code, instalación y soporte.
- **Cliente** y **dolor local** con evidencia.
- **Tamaño**: universo (TAM) → los que se pueden atender (SAM) → meta realista del año 1 (SOM).

## Paso 3 — Puntaje ponderado (0–5 por criterio)

| Criterio | Peso | 5 significa |
|---|---|---|
| modelo_probado | 15 % | Éxito documentado con cifras |
| demanda_local | 20 % | Dolor verificado en Arequipa y gente que ya paga |
| recurrente | 15 % | Suscripción mensual natural |
| margen | 15 % | Utilidad por venta ≥ 50 % |
| ventaja_fundador | 15 % | Usa su oficio, cabe en su tiempo libre, sin conflicto laboral |
| competencia | 10 % | Poca competencia local |
| riesgo_bajo | 10 % | Sin permisos complejos ni riesgo para personas |

Calcular con `python3 .claude/skills/analisis-mercado/puntuar.py <ideas.json>`.

**PUERTA:** puntaje ≥ 3.5, y ni `demanda_local` ni `ventaja_fundador` por debajo de 2.

## Paso 4 — Economía unitaria y supervivencia
Por idea: inversión inicial, utilidad por venta, utilidad mensual por cliente recurrente, ventas por mes (mes 1, 3 y 6) y gasto fijo de captación.
El script calcula la utilidad mensual, el mes en que se cubre el costo de vida y la recuperación de la inversión. Siempre mostrar dos escenarios: base y pesimista (mitad de ventas).

## Paso 5 — Decisión
Elegir 1 idea principal y, como máximo, 1 complementaria que comparta clientes o tecnología. Pasar a la Etapa 2 (validación con entrevistas).

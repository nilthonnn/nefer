# Ideas re-evaluadas con skills externas (find-skills)

Fecha: 2026-12-13 · Datos: `03-ideas-skills-externas.json` · Cálculo: skill `analisis-mercado`

## Cómo se aplicó find-skills
- Skill leída: `vercel-labs/skills/find-skills` (MIT). Su CLI `npx skills find` no funciona en esta sesión porque la red bloquea skills.sh; se buscó el mismo catálogo por web.
- Candidatas leídas completas (solo texto, sin scripts): 
  - `slavingia/skills/validate-idea` — validar **vendiendo una versión manual** antes de construir; señales rojas y verdes.
  - `refoundai/lenny-skills/evaluating-startup-ideas` (MIT) — ¿problema urgente?, ¿por qué ahora?, nichos poco glamorosos, el "schlep" que otros evitan.
  - `wondelai/skills/create-business` (MIT) — recorrido de 10 fases; el humano habla con clientes, el agente prepara y analiza.
- Nada instalado; repos leídos en una carpeta temporal.

## Lo que cambian estos criterios
1. **PantallaMenú es "conveniencia", no un problema urgente** (criterio Lenny). Baja de 4.05 a 3.85: sigue pasando, pero ya no es la mejor.
2. **"Construye para la comunidad a la que perteneces"** (Lavingia) y **"nichos poco glamorosos"** (Lenny) apuntan a tu propio mundo: seguridad y salud en el trabajo (SST), mantenimiento y contratistas.
3. **"Resuélvelo a mano primero"**: tú ya hiciste IPERC y PETS en esta sesión. Eso es la versión manual.

## Idea nueva: D · SST Express + Inspección con etiquetas NFC

| Campo | Respuesta |
|---|---|
| Qué es | (1) Paquete de documentos SST para contratistas pequeños: IPERC, PETS, ATS, programa anual, hechos rápido con Claude y revisados por ti. (2) Etiquetas NFC chinas (céntimos cada una) en extintores, arneses, tableros y equipos: el trabajador acerca el celular, llena el checklist de pre-uso y queda la evidencia con fecha para la auditoría. |
| Importas | Etiquetas NFC, porta-etiquetas, precintos |
| Haces aquí | App web de inspección (Claude Code), instalación de etiquetas, documentos, capacitación |
| Cliente | Contratistas mineros y de actividades conexas pequeños y medianos; talleres, metalmecánicas |
| Por qué es urgente | Sin documentos SST no entran a la mina ni pasan auditoría. DS 024-2016-EM fija obligaciones para contratistas (arts. 50–53) [VERIFICADO: El Peruano]. Cuáles documentos exige cada titular minero: [SUPUESTO, confirmar con 3 contratistas] |
| Tamaño | Contratistas = 71.9 % del empleo minero; Arequipa lidera el empleo minero (ene–feb 2026) [VERIFICADO: Rumbo Minero]. ~200 nuevas proveedoras por proyectos [VERIFICADO: Cámara de Comercio de Arequipa, 2024] |
| Por qué ahora | La IA reduce días de redacción a horas: puedes cobrar menos que un consultor y ganar más por hora |
| Modelo probado | Apps de inspección con checklist (ej. SafetyCulture/iAuditor) [referencia conocida, sin cifras verificadas aquí] |
| Cobro [SUPUESTO] | Paquete de documentos S/ 500–700 (deja ~S/ 400) + inspección NFC S/ 150/mes por empresa (deja ~S/ 120) |

### Riesgos
- **Responsabilidad profesional:** los documentos los firma el responsable SST del contratista. Tú entregas el borrador técnico revisado, no reemplazas a su supervisor.
- **Conflicto laboral:** los contratistas mineros pueden ser clientes de tu empleador. Esto no compite con alquiler ni mantenimiento de equipos, pero revisa tu contrato (confidencialidad y exclusividad) y no uses información de clientes de la empresa.
- Competencia: hay muchos consultores SST. La diferencia es la rapidez y la evidencia digital con NFC.

## Puntaje (skill analisis-mercado, costo de vida S/ 940)

| Idea | Puntaje | Puerta | Mes 1 | Mes 3 | Mes 6 | Cubre S/ 940 | Recupera inversión |
|---|---|---|---|---|---|---|---|
| **D · SST Express + NFC** | **4.20** | ✅ | 750 | 1 390 | 2 150 | **mes 3** (pesimista: mes 6) | mes 1 (S/ 400) |
| A · PantallaMenú | 3.85 | ✅ | 340 | 810 | 1 580 | mes 6 (pesimista: no) | mes 3 |
| B · LED armadas | 3.45 | ❌ | −150 | 1 950 | 4 050 | mes 3 | mes 4 |
| C · GPS | 3.10 | ❌ | 180 | 780 | 1 690 | mes 6 | mes 3 |

## Decisión recomendada
1. **D pasa a principal.** Se valida vendiendo la versión manual: 1 paquete de documentos a un contratista conocido este mes.
2. **A queda como segunda línea.** Las entrevistas ya preparadas siguen sirviendo si D no pasa.

## Fuentes
- https://www.skills.sh/slavingia/skills/validate-idea
- https://www.skills.sh/refoundai/lenny-skills/evaluating-startup-ideas
- https://www.skills.sh/wondelai/skills/create-business
- https://busquedas.elperuano.pe/normaslegales/aprueban-reglamento-de-seguridad-y-salud-ocupacional-en-mine-decreto-supremo-n-024-2016-em-1409579-1/
- https://www.rumbominero.com/portada2/empleo-minero-al-primer-bimestre-del-2026/
- https://energiminas.com/2024/09/16/camara-de-comercio-de-arequipa-estima-que-se-crearan-mas-de-200-empresas-proveedoras-por-nuevos-proyectos-mineros/

---
name: texto-completo-legal
description: >
  Encuentra el texto completo de un artículo científico o técnico (IEEE, Elsevier,
  IET, Wiley, Springer, MDPI, CIGRE…) por vías gratuitas y legales: copias abiertas
  del editor, manuscritos aceptados en repositorios universitarios, preprints de
  arXiv, repositorios peruanos (ALICIA de CONCYTEC) y, si no hay nada, un correo
  listo para pedírselo al autor. Úsala cuando el usuario pida «descargar», «leer
  completo», «conseguir el PDF» o «acceder» a un artículo, dé un DOI, un enlace de
  ieeexplore/sciencedirect/wiley o un título, o diga que algo «está de pago». Nunca
  usa Sci-Hub ni otras bibliotecas sombra.
---

# Texto completo legal

Consigue que el ingeniero **lea el artículo completo sin saltarse a nadie**. Muchos
artículos de pago tienen una copia gratuita y legal: el manuscrito aceptado en el
repositorio de la universidad del autor, un preprint en arXiv o la versión abierta
del propio editor. Esta skill la encuentra, comprueba que abre y explica qué versión es.

## Lo que nunca se hace

- **No** se usa, enlaza, recomienda ni menciona como opción ninguna biblioteca sombra:
  Sci-Hub, LibGen (Library Genesis), Anna's Archive, Z-Library, sus espejos, bots de
  Telegram o similares. Aunque el usuario insista: se explica en una línea que no y se
  ofrecen los caminos de abajo.
- **No** se saltan muros de pago: nada de proxies de terceros, credenciales prestadas,
  extensiones que «desbloquean» ni compartir cuentas institucionales.
- **No** se inventa un enlace. Solo se da lo que devolvió un catálogo y, si se pudo,
  se comprobó que abre.

## Pasos

1. **Identificar el artículo.** Sácale el DOI al enlace o al texto (`10.xxxx/…`). Si
   solo hay título, úsalo tal cual. Con un enlace de ieeexplore sin DOI, usa el título.
2. **Buscar las versiones:**

   ```bash
   python herramientas/texto_completo.py --doi 10.1109/TPWRS.2026.3705983
   python herramientas/texto_completo.py --titulo "Adaptive protection of microgrids"
   python herramientas/texto_completo.py --doi … --json      # para procesarlo
   ```

   Consulta OpenAlex (todas las copias abiertas que conoce), Semantic Scholar y arXiv;
   también Unpaywall si existe `UNPAYWALL_EMAIL` (el correo del propio usuario, nunca
   uno inventado) y CORE si existe `CORE_API_KEY`. Comprueba cada enlace: lo que da 404
   se descarta; lo que solo bloquea robots (403) queda marcado «ábrelo en tu navegador».
   Si el entorno no tiene salida a Internet, dilo y pasa al paso 4 con los enlaces de
   búsqueda manual.
3. **Explicar qué versión es** antes de que la use:
   - *Versión publicada*: idéntica a la de la revista.
   - *Manuscrito aceptado*: mismo contenido revisado por pares, sin la maquetación ni
     las correcciones finales de estilo. Válido para estudiar y para citar el artículo
     publicado.
   - *Preprint*: anterior a la revisión; puede tener errores o resultados que cambiaron.
     Para cifras de diseño, contrástalo con la versión publicada.
4. **Si no hay versión abierta:**
   - Da los buscadores que salen en el informe: Google Académico (muestra las versiones
     del autor), CORE, BASE y ALICIA de CONCYTEC (tesis y trabajos peruanos).
   - Ofrece el **correo al autor de contacto** que trae el informe. El correo del autor
     figura en la primera página del artículo o en la página del editor. Los autores
     casi siempre envían el PDF: es legal y lo agradecen.
   - Recuerda el acceso propio: biblioteca de su universidad, Colegio de Ingenieros del
     Perú, membresía IEEE/PES. Qué revistas cubre cada una: **[VERIFICAR CON LA
     INSTITUCIÓN]**. Que entre con su propia cuenta.
   - La biblioteca de su universidad puede pedirlo por préstamo interbibliotecario.
5. **Si va a estudiarlo**, ofrece llevarlo al Tutor IA de Entreno Eléctrico
   (`docs/entreno/`): en Actualidad, «Estudiar con el Tutor» usa la versión gratuita.

## En la app (docs/entreno)

- La recolección diaria (`herramientas/actualidad.py`) ya marca cada artículo como
  «Acceso abierto» (botón «📄 Leer gratis», enlace comprobado) o «De pago», usando
  OpenAlex y, si no basta, Semantic Scholar y arXiv.
- En un artículo de pago, «Buscar versión gratuita» hace la misma búsqueda desde el
  teléfono (OpenAlex y Semantic Scholar), muestra lo que encuentre, los buscadores y el
  correo al autor.
- El Tutor IA tiene la herramienta `buscar_texto_completo` con las mismas reglas.

## Cómo responder

Corto y útil: título del artículo, la mejor versión con su tipo y el enlace, las
demás debajo, y solo si no hay nada, los buscadores y el correo. En español; el
correo al autor, en inglés (así lo leen en cualquier país).

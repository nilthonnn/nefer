# Procedencia de las skills de video

Copiadas tal cual (sin cambios) para que Claude Code las use al trabajar en
`documental/`. Para actualizarlas, vuelve a copiar desde el repositorio de
origen y cambia el commit de esta tabla.

| Skills | Origen | Commit | Licencia |
|---|---|---|---|
| `remotion-*` (14) | [remotion-dev/skills](https://github.com/remotion-dev/skills) (oficial de Remotion) | `95b307d6c8b2de01548b5c8f8a1e396c18c83bbd` | Licencia de Remotion: gratis para personas y empresas de hasta 3 personas; si no, licencia de empresa ([remotion.dev/license](https://www.remotion.dev/license)) |
| `music`, `sound-effects`, `text-to-speech` | [elevenlabs/skills](https://github.com/elevenlabs/skills) (oficial de ElevenLabs) | `2a0bc1b03965fc70e6ae1990ccb877da4e2187fe` | MIT (archivo `LICENSE` en cada carpeta) |

Revisión de seguridad antes de copiarlas: son instrucciones en Markdown; las
de Remotion traen ejemplos `.ts`/`.mjs` de mapas que no se ejecutan solos.
Las de ElevenLabs mencionan instalar su CLI con `curl … | sh` desde su propio
GitHub: no hace falta, porque el documental llama a la API REST directamente
(`documental/sonido.py`) con `ELEVENLABS_API_KEY`.

# documental — guía para Claude Code

Generador de documentales para YouTube (guion → voz → visuales → montaje → paquete de
publicación). Detalles de uso en `README.md`.

## Skills instaladas (`.claude/skills/`)

Copiadas de los repositorios oficiales; procedencia y licencias en `.claude/skills/PROCEDENCIA.md`.

| Tarea | Skill |
|---|---|
| Tocar `remotion/src/` (cifras, comparativas, líneas de tiempo, tarjetas, pantalla final) | `remotion-best-practices`; para algo concreto, `remotion-markup`, `remotion-elements`, `remotion-multimedia`, `remotion-captions`, `remotion-render` |
| Actualizar Remotion | `remotion-upgrade` (Remotion de `remotion/package.json` y el de `shorts-factory/remotion` deben ir a la par: comparten la imagen de CI) |
| Música de fondo | `music` → implementado en `documental/sonido.py` (`POST /v1/music`, `music_v2_5`, instrumental) |
| Golpes de transición | `sound-effects` → `documental/sonido.py` (`POST /v1/sound-generation`, `eleven_text_to_sound_v3`) |
| Voz de ElevenLabs | `text-to-speech` → `documental/voz/elevenlabs.py` (con tiempos por carácter) |

Las skills de ElevenLabs sugieren su CLI y su SDK: aquí NO hacen falta. El proyecto llama a la API
REST con `requests` y `ELEVENLABS_API_KEY`; no añadas el SDK ni instales la CLI con `curl | sh`.

## Comandos

```bash
pip install -e ".[dev]"
python -m pytest -q                       # ~85 pruebas; las de render necesitan ffmpeg y espeak-ng
python -m documental validar ejemplos/ia-sin-electricidad.json
python -m documental render g.json --previa --sin-stock    # ensayo local barato
python -m documental plan|tramo|ensamblar ...             # por tramos, como en CI
python -m documental render g.json --para-editar          # + para_editar/ (escenas sueltas, voz, música, SRT) para Filmora
```

## Reglas

- Todo lo que cueste dinero (voz, música, efectos) va con clave de contenido en `trabajo/`:
  volver a renderizar no paga dos veces. Si añades una llamada de pago, cachéala igual.
- `audio.musica_ia = "auto"`: un fallo de ElevenLabs no tumba el render, queda como aviso en
  `auditoria.md`. Solo `"si"` lo convierte en error.
- La música/efectos de ElevenLabs solo son monetizables con plan de pago: la auditoría lo avisa.
- Secretos solo por entorno; nunca en `canal.toml`, logs ni metadatos.

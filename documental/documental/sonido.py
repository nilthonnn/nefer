"""Música y efectos de sonido generados con ElevenLabs (API REST).

Lo que hacen aquí las skills ``music`` y ``sound-effects`` de ElevenLabs
(``documental/.claude/skills/``), integrado en el pipeline:

- **Música de fondo** (``POST /v1/music``, modelo ``music_v2_5``,
  instrumental garantizado): se usa cuando no hay pistas propias en
  ``assets/musica``. La API admite hasta 10 minutos; para un documental más
  largo, la mezcla la repite con fundidos (``audio.mezclar``).
- **Efecto de transición** (``POST /v1/sound-generation``, ``eleven_text_to_sound_v3``):
  un golpe sonoro al empezar cada tarjeta de capítulo, que marca el ritmo.

Todo se guarda con una clave de contenido (prompt + duración + modelo): volver
a renderizar no vuelve a pagar. Uso comercial: la música y los efectos de
ElevenLabs se pueden monetizar con un plan de pago; la auditoría avisa si la
cuenta está en el plan gratuito.
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path

import requests

from .config import Config
from .errores import ErrorConfiguracion, ErrorTransitorio
from .multimedia.ffmpeg import es_valido
from .registro import obtener
from .reintentos import reintentar

log = obtener("sonido")
API = "https://api.elevenlabs.io"
MODELO_MUSICA = "music_v2_5"
MODELO_EFECTOS = "eleven_text_to_sound_v3"
MUSICA_MAXIMA_S = 600  # límite de la API: 10 minutos por pista
CREDITO = "Música y efectos generados con ElevenLabs (elevenlabs.io)"


@dataclass(frozen=True)
class Pedido:
    ruta: str
    cuerpo: dict
    consulta: dict


class SonidoElevenLabs:
    def __init__(self, cfg: Config, sesion: requests.Session | None = None) -> None:
        self._clave = cfg.secretos.elevenlabs_api_key
        if not self._clave:
            raise ErrorConfiguracion("Falta ELEVENLABS_API_KEY para generar música o efectos")
        self._sesion = sesion or requests.Session()

    # --- API --------------------------------------------------------------------
    def _pedir(self, p: Pedido, destino: Path, descripcion: str) -> Path:
        def una_vez() -> Path:
            try:
                r = self._sesion.post(f"{API}{p.ruta}", params=p.consulta, json=p.cuerpo,
                                      headers={"xi-api-key": self._clave, "Accept": "audio/mpeg"}, timeout=(10, 600))
            except (requests.ConnectionError, requests.Timeout) as e:
                raise ErrorTransitorio(f"ElevenLabs ({descripcion}): {type(e).__name__}") from e
            if r.status_code in (429, 500, 502, 503, 504):
                raise ErrorTransitorio(f"ElevenLabs ({descripcion}) respondió {r.status_code}")
            if r.status_code in (401, 403):
                raise ErrorConfiguracion(f"ElevenLabs rechazó la clave o el plan no incluye {descripcion} ({r.status_code})")
            if r.status_code != 200 or not r.content:
                raise ErrorConfiguracion(f"ElevenLabs ({descripcion}) respondió {r.status_code}: {r.text[:200]}")
            destino.parent.mkdir(parents=True, exist_ok=True)
            tmp = destino.with_suffix(".parcial")
            tmp.write_bytes(r.content)
            tmp.replace(destino)
            return destino

        return reintentar(una_vez, descripcion=f"ElevenLabs {descripcion}")

    def _con_cache(self, p: Pedido, carpeta: Path, nombre: str, descripcion: str) -> Path:
        clave = hashlib.sha256(json.dumps([p.ruta, p.cuerpo, p.consulta], sort_keys=True).encode()).hexdigest()[:16]
        destino = carpeta / f"{nombre}-{clave}.mp3"
        if es_valido(destino, audio=True):
            log.debug("%s reutilizado: %s", descripcion, destino.name)
            return destino
        log.info("generando %s con ElevenLabs", descripcion)
        return self._pedir(p, destino, descripcion)

    def musica(self, prompt: str, segundos: float, carpeta: Path) -> Path:
        """Pista instrumental de ``segundos`` (máximo 600: el resto lo cubre el bucle de la mezcla)."""
        duracion_ms = int(min(MUSICA_MAXIMA_S, max(10.0, segundos)) * 1000)
        p = Pedido("/v1/music", {"prompt": prompt, "music_length_ms": duracion_ms, "model_id": MODELO_MUSICA,
                                 "force_instrumental": True}, {"output_format": "mp3_48000_192"})
        return self._con_cache(p, carpeta, "musica", "música")

    def efecto(self, texto: str, segundos: float, carpeta: Path) -> Path:
        """Efecto de sonido corto (0,5–30 s)."""
        p = Pedido("/v1/sound-generation", {"text": texto, "model_id": MODELO_EFECTOS,
                                            "duration_seconds": round(min(30.0, max(0.5, segundos)), 2),
                                            "prompt_influence": 0.5}, {"output_format": "mp3_44100_128"})
        return self._con_cache(p, carpeta, "efecto", "efecto de sonido")


def usar_musica_ia(cfg: Config, hay_pista_propia: bool) -> bool:
    """``auto``: solo si no hay pista propia y hay clave; ``si``: siempre (falla sin clave); ``no``: nunca."""
    modo = cfg.audio.musica_ia
    if modo == "no" or (modo == "auto" and hay_pista_propia):
        return False
    if not cfg.secretos.elevenlabs_api_key:
        if modo == "si":
            raise ErrorConfiguracion("audio.musica_ia = \"si\" necesita ELEVENLABS_API_KEY")
        return False
    return True


def usar_efectos(cfg: Config) -> bool:
    return cfg.audio.efectos_capitulo and bool(cfg.secretos.elevenlabs_api_key)

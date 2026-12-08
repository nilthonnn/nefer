"""Paquete para editar a mano en Filmora (o CapCut, Clipchamp, DaVinci).

El render automático entrega el MP4 terminado. Para retocarlo en un editor
de escritorio hace falta otra cosa: las piezas por separado, en orden y con
sus tiempos. Este módulo arma ``<salida>/<slug>/para_editar/``:

    escenas/001_c01e01.mp4 …   cada escena (sin subtítulos), recortada a su
                               duración: se arrastran en orden a la pista de video
    voz.m4a                    la narración completa, alineada con las escenas
    musica.m4a                 la música de fondo sin mezclar (si la hay)
    efecto.m4a                 el golpe de capítulo (si lo hay)
    subtitulos.srt             para importar como subtítulos editables
    linea_de_tiempo.csv        escena, archivo, inicio, duración, capítulo y texto
    LEEME.txt                  pasos en Filmora (proyecto 1920×1080 a 30 fps)

Se genera en ``ensamblar``, así que CI lo produce solo en cada documental.
"""

from __future__ import annotations

import csv
import shutil
from pathlib import Path

from .config import Config
from .modelos import Guion, Tramo
from .multimedia.ffmpeg import ffmpeg
from .registro import obtener

log = obtener("edicion")

LEEME = """PAQUETE PARA EDITAR «{titulo}»
Duración total: {minutos:.1f} min · {escenas} escenas · {fps} fps

FILMORA, PASO A PASO
1. Archivo > Nuevo proyecto. En Configuración del proyecto: 1920 x 1080, {fps} fps
   (si el proyecto queda en 25 fps, el movimiento da saltos).
2. Importar > Importar carpeta: elige la carpeta "escenas".
3. Selecciona todas las escenas en Medios del proyecto (ya vienen en orden por
   nombre: 001, 002…) y arrástralas juntas a la pista Video 1, empezando en 00:00.
4. Arrastra voz.m4a a la pista Audio 1, en 00:00. Queda sincronizada con las escenas.
5. Si hay musica.m4a: ponla en Audio 2 en 00:00 a unos -20 dB y activa
   "Atenuación automática" (ducking) para que baje cuando habla la voz.
6. Subtítulos: Archivo > Importar > Importar archivo de subtítulos > subtitulos.srt.
   Así los puedes cambiar de estilo (o no los importes si no los quieres).
7. linea_de_tiempo.csv dice en qué segundo empieza cada escena y qué se dice:
   úsalo para cambiar una escena por un clip de Filmora (Media de stock) del
   mismo largo, sin descuadrar la voz.
8. Exporta en MP4 H.264, 1920 x 1080, {fps} fps.

IMPORTANTE PARA MONETIZAR
- Filmora gratis pone marca de agua al exportar: para publicar, usa el plan de
  pago o exporta la versión final con otro editor sin marca de agua.
- Los clips de "Media de stock" de Filmora tienen su propia licencia: revisa
  que permita uso comercial en YouTube.
- El video ya terminado (sin tocar) está en la carpeta de arriba y ya pasó la
  auditoría de monetización: si no necesitas cambios, sube ese.
"""


def _a_m4a(origen: Path, destino: Path, descripcion: str) -> None:
    ffmpeg(["-i", str(origen), "-vn", "-c:a", "aac", "-b:a", "192k", str(destino)], descripcion)


def exportar(guion: Guion, tramos: list[Tramo], cfg: Config, carpeta: Path, voz: Path,
             musica: Path | None, efecto: Path | None, srt: Path) -> Path:
    """Arma ``para_editar/`` con las piezas del documental ya renderizado."""
    destino = carpeta / "para_editar"
    shutil.rmtree(destino, ignore_errors=True)
    (destino / "escenas").mkdir(parents=True)
    fps = cfg.video.fps
    filas = []
    for n, t in enumerate(tramos, start=1):
        if t.clip is None or not t.clip.ruta.is_file():
            raise FileNotFoundError(f"falta el clip de la escena {t.escena.id}: {t.clip.ruta if t.clip else '-'}")
        nombre = f"{n:03d}_{t.escena.id}.mp4"
        # Cada clip trae el solape del fundido: se recorta a su tramo exacto
        # para que, puestos uno tras otro, sigan alineados con la voz.
        fotogramas = max(1, round((t.inicio + t.duracion) * fps) - round(t.inicio * fps))
        ffmpeg(["-i", str(t.clip.ruta), "-frames:v", str(fotogramas), "-an", "-c:v", "libx264", "-preset", "veryfast",
                "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(fps), str(destino / "escenas" / nombre)],
               f"escena para editar {t.escena.id}")
        filas.append({
            "n": n, "escena": t.escena.id, "archivo": f"escenas/{nombre}", "inicio_s": f"{t.inicio:.3f}",
            "duracion_s": f"{t.duracion:.3f}", "capitulo": t.capitulo, "visual": t.escena.visual.tipo,
            "texto": t.escena.narracion,
        })
    with (destino / "linea_de_tiempo.csv").open("w", encoding="utf-8-sig", newline="") as f:
        escritor = csv.DictWriter(f, fieldnames=list(filas[0]))
        escritor.writeheader()
        escritor.writerows(filas)
    _a_m4a(voz, destino / "voz.m4a", "voz para editar")
    if musica is not None:
        _a_m4a(musica, destino / "musica.m4a", "música para editar")
    if efecto is not None:
        _a_m4a(efecto, destino / "efecto.m4a", "efecto para editar")
    shutil.copy2(srt, destino / "subtitulos.srt")
    total = tramos[-1].inicio + tramos[-1].duracion
    (destino / "LEEME.txt").write_text(
        LEEME.format(titulo=guion.titulo, minutos=total / 60, escenas=len(tramos), fps=fps), encoding="utf-8")
    log.info("paquete para editar listo: %s (%d escenas)", destino, len(tramos))
    return destino

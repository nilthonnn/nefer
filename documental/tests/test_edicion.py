"""Paquete para editar en Filmora: escenas sueltas alineadas con la voz."""

import csv

from documental import entrada
from documental.multimedia.ffmpeg import medir
from documental.pipeline import Opciones, producir

from conftest import guion_minimo, requiere_espeak, requiere_ffmpeg


@requiere_ffmpeg
@requiere_espeak
def test_para_editar_trae_escenas_en_orden_voz_srt_y_guia(cfg):
    datos = guion_minimo(fuentes=["F"])
    datos["capitulos"].append({"titulo": "Dos", "escenas": [{"narracion": "Segundo capítulo.", "visual": {"tipo": "titular", "datos": {"titulo": "Dos"}}}]})
    from documental.voz.espeak import VozEspeak

    r = producir(entrada.desde_dict(datos), cfg, VozEspeak(),
                 Opciones(usar_remotion=False, usar_stock=False, para_editar=True))
    p = r.carpeta / "para_editar"
    escenas = sorted((p / "escenas").glob("*.mp4"))
    filas = list(csv.DictReader((p / "linea_de_tiempo.csv").open(encoding="utf-8-sig")))
    assert len(escenas) == len(filas) >= 3
    assert [e.name for e in escenas] == [f["archivo"].split("/")[1] for f in filas]  # el orden de los nombres es el del video
    # Puestas una tras otra, las escenas duran lo mismo que la voz: nada se descuadra.
    suma = sum(medir(e).duracion for e in escenas)
    assert abs(suma - medir(p / "voz.m4a").duracion) < 0.25
    assert all(not medir(e).audio for e in escenas)
    assert (p / "subtitulos.srt").read_text(encoding="utf-8").strip()
    assert f"{cfg.video.fps} fps" in (p / "LEEME.txt").read_text(encoding="utf-8")


@requiere_ffmpeg
@requiere_espeak
def test_sin_la_opcion_no_se_genera(cfg):
    from documental.voz.espeak import VozEspeak

    r = producir(entrada.desde_dict(guion_minimo(fuentes=["F"])), cfg, VozEspeak(),
                 Opciones(usar_remotion=False, usar_stock=False))
    assert not (r.carpeta / "para_editar").exists()

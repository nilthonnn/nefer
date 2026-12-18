"""Música y efectos de ElevenLabs: llamadas a la API (dobles), caché y mezcla real."""

import subprocess
from dataclasses import replace
from pathlib import Path

import pytest

from documental import entrada, sonido
from documental.errores import ErrorConfiguracion
from documental.multimedia.audio import mezclar
from documental.multimedia.ffmpeg import verificar

from conftest import guion_minimo, requiere_espeak, requiere_ffmpeg


def _tono(ruta: Path, segundos: float, frecuencia: int = 440) -> bytes:
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"sine=frequency={frecuencia}:duration={segundos}",
                    "-c:a", "libmp3lame", str(ruta)], check=True)
    return ruta.read_bytes()


class _Respuesta:
    def __init__(self, estado: int, contenido: bytes = b"", texto: str = ""):
        self.status_code, self.content, self.text = estado, contenido, texto


class _Sesion:
    """Doble de requests.Session: responde en orden y guarda lo que recibe."""

    def __init__(self, respuestas):
        self.respuestas = list(respuestas)
        self.llamadas = []

    def post(self, url, params=None, json=None, headers=None, timeout=None):
        self.llamadas.append({"url": url, "params": params, "json": json, "headers": headers})
        return self.respuestas.pop(0)


def _con_clave(cfg, **audio):
    return replace(cfg, secretos=replace(cfg.secretos, elevenlabs_api_key="clave-de-prueba"),
                   audio=replace(cfg.audio, **audio))


@requiere_ffmpeg
def test_musica_pide_instrumental_v2_5_y_reutiliza(tmp_path, cfg):
    mp3 = _tono(tmp_path / "t.mp3", 3)
    sesion = _Sesion([_Respuesta(200, mp3)])
    s = sonido.SonidoElevenLabs(_con_clave(cfg), sesion)
    a = s.musica("ambient piano", 900, tmp_path / "sonido")
    b = s.musica("ambient piano", 900, tmp_path / "sonido")  # segunda vez: de la caché, sin pagar
    assert a == b and a.is_file() and len(sesion.llamadas) == 1
    llamada = sesion.llamadas[0]
    assert llamada["url"].endswith("/v1/music")
    assert llamada["json"] == {"prompt": "ambient piano", "music_length_ms": 600_000,  # tope de la API
                               "model_id": "music_v2_5", "force_instrumental": True}
    assert llamada["headers"]["xi-api-key"] == "clave-de-prueba"


@requiere_ffmpeg
def test_efecto_usa_sound_generation_v3(tmp_path, cfg):
    sesion = _Sesion([_Respuesta(200, _tono(tmp_path / "t.mp3", 1))])
    sonido.SonidoElevenLabs(_con_clave(cfg), sesion).efecto("whoosh", 2.0, tmp_path / "s")
    llamada = sesion.llamadas[0]
    assert llamada["url"].endswith("/v1/sound-generation")
    assert llamada["json"]["model_id"] == "eleven_text_to_sound_v3" and llamada["json"]["duration_seconds"] == 2.0


@requiere_ffmpeg
def test_errores_transitorios_se_reintentan_y_401_no(tmp_path, cfg, monkeypatch):
    monkeypatch.setattr("documental.reintentos.time.sleep", lambda s: None)
    sesion = _Sesion([_Respuesta(503), _Respuesta(200, _tono(tmp_path / "t.mp3", 1))])
    sonido.SonidoElevenLabs(_con_clave(cfg), sesion).efecto("x", 1, tmp_path / "s")
    assert len(sesion.llamadas) == 2
    with pytest.raises(ErrorConfiguracion, match="401"):
        sonido.SonidoElevenLabs(_con_clave(cfg), _Sesion([_Respuesta(401)])).musica("y", 30, tmp_path / "s2")


def test_cuando_se_usa_la_musica_ia(cfg):
    assert sonido.usar_musica_ia(cfg, hay_pista_propia=False) is False  # sin clave
    con = _con_clave(cfg)
    assert sonido.usar_musica_ia(con, hay_pista_propia=False) is True
    assert sonido.usar_musica_ia(con, hay_pista_propia=True) is False  # la pista propia manda
    assert sonido.usar_musica_ia(_con_clave(cfg, musica_ia="si"), hay_pista_propia=True) is True
    assert sonido.usar_musica_ia(_con_clave(cfg, musica_ia="no"), hay_pista_propia=False) is False
    with pytest.raises(ErrorConfiguracion):
        sonido.usar_musica_ia(replace(cfg, audio=replace(cfg.audio, musica_ia="si")), hay_pista_propia=False)


def test_musica_ia_invalida_se_rechaza(cfg):
    with pytest.raises(ErrorConfiguracion):
        replace(cfg.audio, musica_ia="quizas")


@requiere_ffmpeg
def test_mezcla_con_musica_y_efectos_mantiene_duracion_y_sonoridad(tmp_path, cfg):
    voz, mus, golpe = tmp_path / "voz.wav", tmp_path / "m.mp3", tmp_path / "g.mp3"
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=220:duration=6", "-ac", "1", str(voz)], check=True)
    _tono(mus, 2, 330)  # más corta que la voz: debe repetirse
    _tono(golpe, 0.5, 880)
    salida = tmp_path / "audio.wav"
    mezclar(voz, mus, salida, 6.0, cfg, [(golpe, 1.0), (golpe, 4.0)])
    verificar(salida, duracion=6.0, audio=True, tolerancia=0.1)
    sin_musica = tmp_path / "audio2.wav"
    mezclar(voz, None, sin_musica, 6.0, cfg, [(golpe, 2.0)])
    verificar(sin_musica, duracion=6.0, audio=True, tolerancia=0.1)


@requiere_ffmpeg
@requiere_espeak
def test_documental_con_musica_y_golpes_de_elevenlabs(tmp_path, cfg, monkeypatch):
    """De punta a punta: sin pistas propias y con clave, la música y los golpes vienen de ElevenLabs."""
    pedidos = []

    class Falso(sonido.SonidoElevenLabs):
        def _pedir(self, p, destino, descripcion):
            pedidos.append(p.ruta)
            destino.parent.mkdir(parents=True, exist_ok=True)
            _tono(destino, 3 if p.ruta == "/v1/music" else 1)
            return destino

    monkeypatch.setattr(sonido, "SonidoElevenLabs", Falso)
    datos = guion_minimo(fuentes=["F"])
    datos["capitulos"].append({"titulo": "Dos", "escenas": [{"narracion": "Segundo capítulo.", "visual": {"tipo": "titular", "datos": {"titulo": "Dos"}}}]})
    from documental.pipeline import Opciones, producir
    from documental.voz.espeak import VozEspeak

    c = _con_clave(cfg)
    r = producir(entrada.desde_dict(datos), c, VozEspeak(), Opciones(usar_remotion=False, usar_stock=False))
    assert pedidos == ["/v1/music", "/v1/sound-generation"]
    verificar(r.video, video=True, audio=True)
    assert sonido.CREDITO in (r.carpeta / "descripcion.txt").read_text(encoding="utf-8")
    assert "plan de pago" in (r.carpeta / "auditoria.md").read_text(encoding="utf-8")


@requiere_ffmpeg
@requiere_espeak
def test_fallo_de_elevenlabs_en_auto_no_tumba_el_render(tmp_path, cfg, monkeypatch):
    class Caido(sonido.SonidoElevenLabs):
        def _pedir(self, p, destino, descripcion):
            raise ErrorConfiguracion("cuota agotada")

    monkeypatch.setattr(sonido, "SonidoElevenLabs", Caido)
    from documental.pipeline import Opciones, producir
    from documental.voz.espeak import VozEspeak

    r = producir(entrada.desde_dict(guion_minimo(fuentes=["F"])), _con_clave(cfg), VozEspeak(),
                 Opciones(usar_remotion=False, usar_stock=False))
    verificar(r.video, video=True, audio=True)
    assert "cuota agotada" in (r.carpeta / "auditoria.md").read_text(encoding="utf-8")

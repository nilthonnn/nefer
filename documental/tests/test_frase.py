"""Respaldo animado de las escenas de stock: frase clave y elección del proveedor."""

from pathlib import Path

from documental.errores import ErrorVisual
from documental.modelos import ClipEscena, Escena, Visual
from documental.visuales.remotion import LARGO_FRASE, frase_clave
from documental.visuales.selector import Selector


def test_frase_clave_toma_la_primera_oracion_y_destaca_cifras():
    frase, destacar = frase_clave("En 2026 los centros de datos usan el 4,4 % de la electricidad. Y sube.")
    assert frase.endswith("electricidad.") and "Y sube" not in frase
    assert destacar == ["2026", "44"]


def test_frase_clave_sin_cifras_destaca_la_palabra_mas_larga():
    _, destacar = frase_clave("La inteligencia artificial necesita energía.")
    assert destacar == ["inteligencia"]


def test_frase_clave_recorta_en_una_palabra():
    frase, _ = frase_clave("palabra " * 40)
    assert len(frase) <= LARGO_FRASE + 1 and frase.endswith("…") and "palab…" not in frase


class _Remotion:
    def __init__(self, falla=False):
        self.falla, self.llamadas = falla, []

    def puede(self, escena):
        return False

    def frase(self, escena, duracion, destino):
        self.llamadas.append(escena.id)
        if self.falla:
            raise ErrorVisual("navegador caído")
        return ClipEscena(ruta=destino, propio=True)


def _selector(cfg, tmp_path, remotion):
    s = Selector(cfg, tmp_path, usar_remotion=False, usar_stock=False)
    s.remotion = remotion
    return s


def test_sin_stock_usa_la_frase_animada_y_lo_marca_como_respaldo(cfg, tmp_path):
    remotion = _Remotion()
    s = _selector(cfg, tmp_path, remotion)
    escena = Escena(id="c01e01", narracion="Una idea clave.", visual=Visual(tipo="stock", datos={}))
    clip = s.generar(escena, 3.0, tmp_path / "c.mp4")
    assert remotion.llamadas == ["c01e01"] and clip.ruta == tmp_path / "c.mp4"
    assert s.respaldos["c01e01"] == "stock no configurado"  # la auditoría lo sigue contando como respaldo


def test_si_remotion_falla_cae_a_la_tarjeta_fija(cfg, tmp_path, monkeypatch):
    usadas = []
    s = _selector(cfg, tmp_path, _Remotion(falla=True))
    monkeypatch.setattr(s.tarjetas, "generar", lambda escena, duracion, destino, tipo=None: usadas.append(tipo) or ClipEscena(destino, True))
    s.generar(Escena(id="e", narracion="x.", visual=Visual(tipo="stock", datos={})), 2.0, tmp_path / "e.mp4")
    assert usadas == ["frase"]

"""Cada foto lleva la descripción del trabajo hecho, también si quedó OK.

Salió de una prueba de campo simulada con tres equipos: al marcar OK no había
dónde escribir qué se hizo, y lo descrito no llegaba al reporte.
"""

from __future__ import annotations

import pytest

pytest.importorskip("playwright.sync_api", reason="Playwright no esta instalado")
from playwright.sync_api import sync_playwright  # noqa: E402

from navegador import HAY_CHROMIUM  # noqa: E402
from test_app_navegador import servidor  # noqa: E402,F401
from test_guiado import _guiada  # noqa: E402

pytestmark = pytest.mark.skipif(not HAY_CHROMIUM, reason="no hay Chromium disponible")


@pytest.fixture(scope="module")
def pw():
    with sync_playwright() as p:
        yield p


def test_descripcion_en_cada_foto_con_frases_rapidas(pw, servidor):
    nav, pg = _guiada(pw, servidor)
    pg.click("[data-accion=g-paso][data-n='2']")
    idc = pg.locator(".m-casilla").get_attribute("data-casilla")
    nota = f"#m-o-estados-{idc}-nota"
    assert not pg.is_visible(nota), "sin estado todavía no estorba"
    pg.click(f"[data-estado-foto={idc}][data-valor=OK]")
    assert pg.is_visible(nota), "marcado OK también se describe"
    assert "Trabajo realizado" in pg.text_content(f"label[for='m-o-estados-{idc}-nota']")
    pg.click(f"[data-frase={idc}][data-texto='Se limpió']")
    pg.click(f"[data-frase={idc}][data-texto='Se ajustó']")
    assert pg.evaluate(f"() => MANT.ordenes.actual().estados['{idc}'].nota") == "Se limpió. Se ajustó"
    for b in pg.locator(f"[data-frase={idc}]").all():
        assert b.bounding_box()["height"] >= 48, "botón de 48 px"
    # Desmarcar no borra lo escrito
    pg.click(f"[data-estado-foto={idc}][data-valor=OK]")
    assert pg.evaluate(f"() => MANT.ordenes.actual().estados['{idc}'].nota") == "Se limpió. Se ajustó"
    assert pg.is_visible(nota)
    pg.click(f"[data-estado-foto={idc}][data-valor=OK]")
    # Otra foto queda «Sin novedad»: va al anexo, no al reporte
    pg.click(".g-nav .primary")
    otra = pg.locator(".m-casilla").get_attribute("data-casilla")
    pg.click(f"[data-estado-foto={otra}][data-valor=OK]")
    pg.click(f"[data-frase={otra}][data-texto='Sin novedad']")
    texto = pg.evaluate("() => MANT.reporte.texto(MANT.ordenes.actual())")
    assert "Vista frontal con TAG visible: Se limpió. Se ajustó" in texto
    assert "Sin novedad" not in texto
    obs = pg.evaluate("() => MANT.documentos.contenido(MANT.ordenes.actual(), ['informe'])[0].bloques"
                      ".filter(b => b.t === 'texto').map(b => b.texto).join('\\n')")
    assert "Trabajo · Vista frontal con TAG visible: Se limpió. Se ajustó" in obs
    nav.close()


def test_el_paso_actual_se_lee(pw, servidor):
    """El paso en curso se pintaba con el texto del mismo color que el fondo."""
    nav, pg = _guiada(pw, servidor)
    c = pg.evaluate("""() => { const s = getComputedStyle(document.querySelector('.g-pasos [aria-current]'));
      return [s.color, s.backgroundColor]; }""")
    assert c[0] != c[1]
    nav.close()


def test_en_preventivo_el_check_list_queda_abierto(pw, servidor):
    nav, pg = _guiada(pw, servidor)
    pg.locator("label:has(input[name=m-o-tipo][value=PREVENTIVO])").click()
    pg.click("[data-accion=g-paso][data-n='3']")
    assert pg.is_visible("[data-accion=bat-agregar]")
    pg.click("[data-accion=bat-agregar]")
    assert pg.is_visible("input[name=m-o-bat-tipo]") or pg.is_visible("label:has(input[name=m-o-bat-tipo])"), \
        "al pulsar Llenar no se vuelve a plegar"
    nav.close()

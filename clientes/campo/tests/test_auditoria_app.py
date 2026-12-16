"""Hallazgos de la auditoría con tres órdenes reales, ya levantados.

Cada prueba corresponde a una no conformidad u observación del informe de
auditoría: menos toques por foto, nada de controles que en la guía no sirven,
el lector marca en duda lo que parece pero no es, y el técnico escribe su
nombre una sola vez.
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


def test_ronda_toma_varias_fotos_con_una_sola_apertura(pw, servidor):
    """NC-01: abrir y cerrar la cámara por cada casilla costaba ~12 toques por foto."""
    nav, pg = _guiada(pw, servidor)
    pg.click("[data-accion=g-paso][data-n='2']")
    ronda = pg.locator("[data-accion=g-ronda]")
    assert ronda.is_visible() and ronda.bounding_box()["height"] >= 48
    assert "las 25 que faltan" in ronda.text_content()
    ronda.click()
    pg.wait_for_selector("#camara:not([hidden])")
    pg.wait_for_function("() => document.querySelector('#cam-video').videoWidth > 0")
    pg.click("#cam-disparar")
    pg.wait_for_function("() => MANT.ordenes.actual().fotos.length === 1")
    assert pg.is_visible("#camara"), "la cámara sigue abierta para la siguiente"
    pg.click("#cam-saltar")                    # la placa queda para después
    pg.click("#cam-disparar")
    pg.wait_for_function("() => MANT.ordenes.actual().fotos.length === 2")
    pg.click("#cam-cerrar")
    casillas = pg.evaluate("() => MANT.ordenes.actual().fotos.map(f => f.casilla)")
    assert casillas[0] == "c01" and "c05" not in casillas, "saltar no gasta la casilla"
    estados = pg.evaluate("() => MANT.ordenes.actual().estados")
    assert not any((e or {}).get("estado") for e in estados.values()), "ninguna se marca sola"

    # Marcar OK lo que tiene foto: explícito, con confirmación y hora.
    ok = pg.locator("[data-accion=g-ok-resto]")
    assert "2" in ok.text_content() and ok.bounding_box()["height"] >= 48
    pg.once("dialog", lambda d: d.accept())
    ok.click()
    estados = pg.evaluate("() => MANT.ordenes.actual().estados")
    marcados = [k for k, e in estados.items() if (e or {}).get("estado") == "OK"]
    assert sorted(marcados) == sorted(casillas)
    assert all(estados[k]["hora"] for k in marcados)
    assert pg.locator("[data-accion=g-ok-resto]").count() == 0
    nav.close()


def test_en_la_guia_la_foto_no_trae_controles_que_no_sirven(pw, servidor):
    """OBS-05: selector de casilla y botón rojo grande en una foto ya ubicada."""
    nav, pg = _guiada(pw, servidor)
    pg.click("[data-accion=g-paso][data-n='2']")
    pg.click("[data-accion=g-camara]")
    pg.wait_for_selector("#camara:not([hidden])")
    pg.wait_for_function("() => document.querySelector('#cam-video').videoWidth > 0")
    pg.click("#cam-disparar")
    pg.wait_for_function("() => MANT.ordenes.actual().fotos.length === 1")
    assert pg.locator("[data-mover]").count() == 0
    quitar = pg.locator("[data-accion=foto-quitar]")
    assert "m-borrar" not in (quitar.get_attribute("class") or "")
    assert quitar.bounding_box()["height"] >= 48
    nav.close()


def test_iperc_confirmar_todas_deja_la_hora_en_cada_fila(pw, servidor):
    """NC-02: 14 a 22 toques para confirmar las medidas una por una."""
    nav, pg = _guiada(pw, servidor)
    pg.click("[data-accion=g-paso][data-n='1']")
    if pg.locator("[data-accion=iperc-sugerido]").count():
        pg.click("[data-accion=iperc-sugerido]")
    n = pg.evaluate("() => MANT.ordenes.actual().iperc.filas.length")
    assert n > 1
    todas = pg.locator("[data-accion=iperc-todas]")
    assert str(n) in todas.text_content() and todas.bounding_box()["height"] >= 48
    todas.click()
    filas = pg.evaluate("() => MANT.ordenes.actual().iperc.filas")
    assert all(f["aplicadas"] and f["hora"] for f in filas)
    assert pg.locator("[data-accion=iperc-todas]").count() == 0
    nav.close()


def test_lector_marca_en_duda_lo_raro(pw, servidor):
    """NC-03: series con «O» por 0, presión 90 PSI y 24 kVA por 2.4 pasaban sin duda."""
    nav, pg = _guiada(pw, servidor)
    r = pg.evaluate("""() => {
      const L = MANT.lector, d = (xs) => L.revisar(xs, 90, {}).map(x => x.duda || "");
      return {
        serie: d([{ruta: "placa.motor.serie", valor: "CATO00C16CLXJ04376"}])[0],
        serieBien: d([{ruta: "placa.motor.serie", valor: "CAT00C15CLXJ04376"}])[0],
        presion: d([{ruta: "informe.pruebas.0.presionAceitePsi", valor: 90.1}])[0],
        presionBien: d([{ruta: "informe.pruebas.0.presionAceitePsi", valor: 55.1}])[0],
        kva: d([{ruta: "x.kva", valor: 24}, {ruta: "x.voltajeLL", valor: 400}, {ruta: "x.corrienteA", valor: 3.5}])[0],
        kvaBien: d([{ruta: "x.kva", valor: 2.4}, {ruta: "x.voltajeLL", valor: 400}, {ruta: "x.corrienteA", valor: 3.5}])[0],
        kvaKw: d([{ruta: "x.kva", valor: 20}, {ruta: "x.kw", valor: 80}])[0]
      };
    }""")
    assert "«O»" in r["serie"] and r["serieBien"] == ""
    assert "presión" in r["presion"] and r["presionBien"] == ""
    assert "V × A" in r["kva"] and r["kvaBien"] == ""
    assert "kW" in r["kvaKw"]
    nav.close()


def test_el_nombre_del_tecnico_se_escribe_una_vez(pw, servidor):
    """OBS-08: el mismo nombre se tecleaba en tres sitios."""
    nav, pg = _guiada(pw, servidor)
    pg.evaluate("() => CAMPO.identidad.guardar({tecnico: 'J. Pérez'})")
    pg.click("#m-o-volver")                    # en la guía se sale con «← Órdenes»
    pg.click("#m-seg-equipos")
    if pg.is_visible("#m-f-volver"):
        pg.click("#m-f-volver")
    pg.locator("#m-eq-lista [data-tag='064']").click()
    pg.click("#m-f-inspeccion")
    pg.wait_for_function("() => MANT.ordenes.actual() && MANT.ordenes.actual().aptitud.por === 'J. Pérez'")
    o = pg.evaluate("() => MANT.ordenes.actual()")
    assert o["ot"]["firmas"]["tecnico"]["nombre"] == "J. Pérez"
    assert o["informe"]["firmas"]["empresa"][0]["nombre"] == "J. Pérez"
    assert pg.input_value("#m-o-confirma") == "J. Pérez", "propuesto y editable"
    nav.close()


def test_inicio_sin_instrucciones_de_escritorio(pw, servidor):
    """OBS-04: el inicio explicaba un comando de computadora al técnico."""
    nav, pg = _guiada(pw, servidor)
    html = pg.evaluate("() => document.querySelector('#v-inicio').innerHTML")
    assert "campo construir" not in html and "Cómo encaja" not in html
    assert pg.locator("#id-tecnico").count() == 1
    nav.close()


def test_en_la_guia_la_pantalla_es_del_trabajo(pw, servidor):
    """Diseño: sin pestañas de la app ni selector Órdenes/Equipos, los seis pasos
    a la vista sin deslizar y Anterior/Siguiente fijos abajo."""
    nav, pg = _guiada(pw, servidor)
    assert pg.is_hidden(".tabs") and pg.is_hidden(".m-seg")
    pasos = pg.locator(".g-pasos button")
    assert pasos.count() == 6
    ancho = pg.evaluate("() => innerWidth")
    for b in pasos.all():
        c = b.bounding_box()
        assert c["height"] >= 48 and c["x"] >= 0 and c["x"] + c["width"] <= ancho, "sin rótulos cortados"
    assert pg.evaluate("() => { const n = document.querySelector('.g-pasos'); return n.scrollWidth <= n.clientWidth; }")
    pg.click("[data-accion=g-paso][data-n='2']")
    sig = pg.locator(".g-nav .primary")
    caja = sig.bounding_box()
    assert caja["y"] + caja["height"] <= pg.viewport_size["height"] + 1, "Siguiente visible sin bajar"
    assert caja["height"] >= 48
    pg.click("#m-o-volver")
    pg.wait_for_selector("#m-ordenes:not([hidden])")
    assert pg.is_visible(".tabs") and pg.is_visible(".m-seg"), "fuera de la orden vuelven"
    nav.close()


def test_ficha_sin_placa_dice_que_hacer(pw, servidor):
    nav, pg = _guiada(pw, servidor)
    pg.click("#m-o-volver")
    pg.click("#m-seg-equipos")
    if pg.is_visible("#m-f-volver"):
        pg.click("#m-f-volver")
    pg.fill("#m-eq-tag", "NUEVO1")
    pg.click("#m-eq-nuevo .primary >> nth=0")
    pg.wait_for_selector("#m-ficha:not([hidden])")
    pg.click("#m-f-inspeccion")
    pg.wait_for_selector("#m-orden.guiado")
    assert pg.locator("table.m-placa").count() == 0, "sin tabla de rayas"
    assert "todavía no tiene datos de placa" in pg.text_content(".g-sin-placa")
    pg.click("[data-accion=g-ir-placa]")
    assert pg.locator(".m-casilla").get_attribute("data-casilla") == "c05"
    nav.close()


def test_mediciones_empiezan_por_el_panel(pw, servidor):
    nav, pg = _guiada(pw, servidor)
    pg.click("[data-accion=g-paso][data-n='3']")
    ids = pg.evaluate("() => [...document.querySelectorAll('.g-cuerpo input')].map(i => i.id)")
    assert ids[0] == "m-o-informe-pruebas-0-voltajeLL", ids[:3]
    assert ids.index("m-o-probador-soh") > ids.index("m-o-informe-pruebas-0-rpm")
    assert pg.is_hidden("#m-o-informe-pruebas-1-voltajeLL"), "vacío y con carga, plegados juntos"
    nav.close()


def test_pasar_las_fotos_a_los_items_del_informe(pw, servidor):
    nav, pg = _guiada(pw, servidor)
    pg.click("[data-accion=g-paso][data-n='2']")
    for idc, est in (("c13", "OK"), ("c15", "OBS")):
        while pg.locator(".m-casilla").get_attribute("data-casilla") != idc:
            pg.click(".g-nav .primary")
        pg.click(f"[data-estado-foto={idc}][data-valor={est}]")
    pg.click("[data-accion=g-paso][data-n='5']")
    b = pg.locator("[data-accion=items-fotos]")
    assert b.is_visible() and "(2)" in b.text_content()
    assert pg.evaluate("() => MANT.ordenes.actual().informe.motor['3.1']") in (None, ""), "nada sin pedirlo"
    pg.once("dialog", lambda d: d.accept())
    b.click()
    o = pg.evaluate("() => MANT.ordenes.actual().informe.motor")
    assert o["3.1"] == "OK" and o["3.10"] == "NO"
    assert pg.locator("[data-accion=items-fotos]").count() == 0
    nav.close()

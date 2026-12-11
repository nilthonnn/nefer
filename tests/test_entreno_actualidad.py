"""Actualidad de Entreno Eléctrico: revistas y noticias del día en la app.

Los datos se inyectan con `ponerActualidad` (desde file:// la app no puede
pedir actualidad.json), con la misma forma que deja herramientas/actualidad.py.

- En «Hoy» aparece primero la lectura del día: investigación reciente de un
  área débil.
- Filtros por tipo, área, búsqueda y no leídos.
- Marcar leído cuenta en el día; guardar sobrevive a que el artículo salga
  del archivo.
- Enlaces que no son http(s) se descartan y el HTML del título se escapa.
- «Estudiar con el Tutor» arma la consulta con el enlace del artículo.
- El Tutor consulta la actualidad con su herramienta, lo no leído primero.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from navegador import HAY_CHROMIUM, opciones  # noqa: E402

APP = RAIZ / "docs" / "entreno"
pytestmark = pytest.mark.skipif(not HAY_CHROMIUM, reason="no hay Chromium disponible")


def art(i, titulo, tipo="noticia", fecha="2026-12-09T10:00:00Z", areas=(), peru=False, url=None, fuente="ieee-tpwrs"):
    return {"id": f"a{i}", "titulo": titulo, "url": url or f"https://ejemplo.org/{i}", "fuente": fuente, "tipo": tipo,
            "idioma": "en", "fecha": fecha, "visto": fecha, "resumen": f"Resumen {i}", "areas": list(areas), "peru": peru}


DATOS = {
    "generado": "2026-12-10T10:41:00Z",
    "fuentes": [
        {"id": "ieee-tpwrs", "nombre": "IEEE Transactions on Power Systems", "tipo": "investigacion", "sitio": "https://ieeexplore.ieee.org/", "ok": True, "n": 3, "error": ""},
        {"id": "utility-dive", "nombre": "Utility Dive", "tipo": "noticia", "sitio": "https://www.utilitydive.com/", "ok": False, "n": 0, "error": "HTTPError: 403"},
    ],
    "items": [
        art(1, "Adaptive protection for inverter-dominated feeders", "investigacion", areas=["prot", "gen"]),
        art(2, "Low-inertia frequency control survey", "investigacion", "2026-11-20T00:00:00Z", areas=["fund"]),
        art(3, "Nueva línea de transmisión en Arequipa", areas=["fund"], peru=True, fuente="utility-dive"),
        art(4, "Battery prices keep falling", areas=["gen"], fuente="utility-dive"),
        art(5, "<img src=x onerror=alert(1)> harmonic study", areas=["cal"]),
        art(6, "Enlace malicioso", url="javascript:alert(1)"),
    ],
}


@pytest.fixture()
def pag():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        nav = pw.chromium.launch(**opciones())
        p = nav.new_page(viewport={"width": 420, "height": 900})
        errores = []
        p.on("pageerror", lambda e: errores.append(str(e)))
        p.on("dialog", lambda d: d.accept())
        p.goto((APP / "index.html").as_uri())
        p.evaluate("""() => { localStorage.clear(); E = nuevoEstado(); RELOJ = new Date(2026, 11, 10, 9).getTime();
            // áreas débiles conocidas: protecciones falla, el resto acierta
            for (const a of AREAS) for (const x of TODOS.filter(t => t.area === a.id).slice(0, 2)) registrar(x.id, a.id !== "prot", "2026-12-01");
            window.__abiertos = []; window.open = (u) => { window.__abiertos.push(u); return null; };
            ir('inicio'); }""")
        p.evaluate("d => ponerActualidad(d)", DATOS)
        yield p
        assert not errores, errores
        nav.close()


def test_hoy_pone_primero_la_lectura_del_dia(pag):
    assert pag.evaluate("areasDebiles()[0]") == "prot"
    tarjeta = pag.locator("section.tarjeta").first
    assert "Lo nuevo de hoy" in tarjeta.inner_text()
    destacado = tarjeta.locator(".destacado")
    assert "Adaptive protection" in destacado.inner_text()
    # el artículo de Perú sube entre las novedades
    assert "Arequipa" in tarjeta.inner_text()
    pag.click("#veract")
    assert pag.evaluate("vista") == "actualidad"


def test_filtros_y_seguridad(pag):
    pag.evaluate("ir('actualidad')")
    lista = pag.locator("#lista")
    assert lista.locator(".art").count() == 5          # el enlace javascript: se descarta
    assert pag.locator("#lista img").count() == 0       # el título va escapado
    assert "<img" in lista.inner_text()
    assert "1 de 2 fuentes respondieron" in pag.inner_text("header")
    pag.click("[data-tipo=investigacion]")
    assert lista.locator(".art").count() == 2
    pag.click("[data-tipo=todo]")
    pag.select_option("#farea", "gen")
    assert lista.locator(".art").count() == 2
    pag.select_option("#farea", "")
    pag.fill("#fq", "arequipa")
    pag.wait_for_function("document.querySelectorAll('#lista .art').length === 1")
    assert "Arequipa" in pag.inner_text("#lista")
    assert "HTTPError: 403" in pag.text_content("details")


def test_sin_fecha_del_medio_dice_cuando_se_recogio(pag):
    d = {**DATOS, "items": [{**art(9, "Sin fecha en el canal", "investigacion", areas=["prot"]), "fecha": "", "visto": "2026-12-10T10:41:00Z"}]}
    pag.evaluate("d => { ponerActualidad(d); ir('actualidad'); }", d)
    assert "recogido 2026-12-10" in pag.inner_text("#lista")


def test_leido_y_guardado(pag):
    pag.evaluate("ir('actualidad')")
    pag.click("[data-lee=a4]")
    assert pag.evaluate("E.dias['2026-12-10'].lecturas") == 1
    assert pag.evaluate("E.lect.leidos.a4") == "2026-12-10"
    pag.check("#fno")
    assert pag.locator("#lista .art").count() == 4
    pag.uncheck("#fno")
    pag.click("[data-guarda=a2]")
    guardado = json.loads(pag.evaluate("localStorage.getItem('entreno-ie-v1')"))["lect"]["guardados"]
    assert guardado["a2"]["url"] == "https://ejemplo.org/2"
    # el archivo de mañana ya no trae el artículo: sigue en Guardados
    pag.evaluate("d => ponerActualidad({...d, items: d.items.slice(2)})", DATOS)
    pag.click("[data-tipo=guardados]")
    assert pag.locator("#lista .art").count() == 1
    assert "Low-inertia" in pag.inner_text("#lista")
    # lo leído ya no es novedad en Hoy
    pag.evaluate("ir('inicio')")
    assert "Battery prices" not in pag.locator("section.tarjeta").first.inner_text()


def test_estudiar_sin_clave_copia_la_consulta_con_el_enlace(pag):
    pag.evaluate("ir('actualidad')")
    pag.click("[data-estudia=a1]")
    abierto = pag.evaluate("window.__abiertos[0]")
    assert abierto.startswith("https://claude.ai/new?q=")
    from urllib.parse import unquote
    q = unquote(abierto.split("q=", 1)[1])
    assert "https://ejemplo.org/1" in q and "web_fetch" in q and "[VERIFICAR" in q
    assert pag.evaluate("E.lect.leidos.a1") == "2026-12-10"


def test_herramienta_del_tutor(pag):
    pag.wait_for_function("window.TUTOR")
    assert pag.evaluate("TUTOR.HERRAMIENTAS.some(h => h.name === 'consultar_actualidad')")
    assert pag.evaluate("TUTOR.validar('consultar_actualidad', {max: 50})")
    assert pag.evaluate("TUTOR.validar('consultar_actualidad', {area: 'xx'})")
    assert pag.evaluate("TUTOR.validar('consultar_actualidad', {tipo: 'investigacion', max: 3})") is None
    pag.evaluate("marcarLeido('a1')")
    r = pag.evaluate("async () => (await TUTOR.ejecutar('consultar_actualidad', {tipo: 'investigacion'})).salida")
    assert [a["titulo"][:8] for a in r["articulos"]] == ["Low-iner", "Adaptive"]   # lo no leído primero
    assert r["articulos"][1]["ya_leido"] is True
    assert r["articulos"][0]["medio"] == "IEEE Transactions on Power Systems"
    assert "consultar_actualidad" in pag.evaluate("TUTOR.mensajeRadar()")


def test_sin_articulos_muestra_las_fuentes():
    from playwright.sync_api import sync_playwright
    vacio = {**json.loads((APP / "actualidad.json").read_text(encoding="utf-8")), "items": []}
    with sync_playwright() as pw:
        nav = pw.chromium.launch(**opciones())
        p = nav.new_page()
        errores = []
        p.on("pageerror", lambda e: errores.append(str(e)))
        p.goto((APP / "index.html").as_uri())
        p.evaluate("d => { localStorage.clear(); E = nuevoEstado(); ponerActualidad(d); ir('actualidad'); }", vacio)
        assert "Aún no hay artículos" in p.inner_text("#lista")
        assert p.locator("details li").count() == len(vacio["fuentes"])
        p.evaluate("ir('inicio')")
        assert "Lo nuevo de hoy" not in p.inner_text("main")   # sin artículos no hay tarjeta vacía en Hoy
        assert not errores, errores
        nav.close()


def test_acceso_abierto_y_de_pago(pag):
    abierto = {**art(20, "Open grid-forming study", "investigacion", areas=["gen"]), "acceso": "abierto",
               "oa_url": "https://repo.uni.edu/paper.pdf", "abstract": "We study grid-forming inverters in weak grids. " * 10}
    pago = {**art(21, "Closed relay study", "investigacion", areas=["prot"]), "acceso": "pago"}
    malo = {**art(22, "Bad oa link", "investigacion", areas=["prot"]), "oa_url": "javascript:alert(1)"}
    pag.evaluate("d => { ponerActualidad(d); ir('actualidad'); }", {**DATOS, "items": [abierto, pago, malo]})
    a20 = pag.locator("[data-art=a20]")
    leer = a20.locator("a", has_text="Leer gratis")
    assert leer.get_attribute("href") == "https://repo.uni.edu/paper.pdf"
    assert "Acceso abierto" in a20.inner_text()
    assert "Resumen completo de los autores" in a20.inner_text()
    a21 = pag.locator("[data-art=a21]")
    assert "De pago" in a21.inner_text()
    assert a21.locator("button[data-gratis=a21]", has_text="Buscar versión gratuita").count() == 1
    assert pag.locator("[data-art=a22] a", has_text="Leer gratis").count() == 0   # enlace inseguro descartado
    pag.click("[data-tipo=abierto]")
    assert pag.locator("#lista .art").count() == 1
    # leer gratis cuenta como leído (sin salir a Internet: se cancela la navegación)
    pag.evaluate("document.querySelector('[data-art=a20] a[data-abre]').addEventListener('click', e => e.preventDefault())")
    pag.locator("[data-art=a20] a", has_text="Leer gratis").click()
    pag.wait_for_function("E.lect.leidos.a20 === '2026-12-10'")
    # el tutor recibe la versión gratuita
    pag.evaluate("ir('actualidad')")
    q = pag.evaluate("promptArticulo(buscarArt('a20'))")
    assert "https://repo.uni.edu/paper.pdf" in q and "We study grid-forming" in q
    r = pag.evaluate("async () => (await TUTOR.ejecutar('consultar_actualidad', {tipo: 'investigacion'})).salida.articulos")
    assert {x["titulo"]: x["acceso"] for x in r} == {"Open grid-forming study": "abierto", "Closed relay study": "pago", "Bad oa link": "por confirmar"}


def test_lectura_del_dia_prefiere_lo_que_se_puede_leer(pag):
    cerrado = {**art(30, "Closed protection paper", "investigacion", areas=["prot"]), "acceso": "pago"}
    abierto = {**art(31, "Open protection paper", "investigacion", areas=["prot"]), "oa_url": "https://arxiv.org/pdf/1"}
    pag.evaluate("d => { ponerActualidad(d); ir('inicio'); }", {**DATOS, "items": [cerrado, abierto]})
    assert "Open protection paper" in pag.locator(".destacado").inner_text()


OA_TITULO = "Closed relay study"
OA_RESPUESTA = {
    "title": OA_TITULO, "doi": "https://doi.org/10.1109/tpwrd.2026.7",
    "authorships": [{"author": {"display_name": "Ana Quispe"}, "is_corresponding": False},
                    {"author": {"display_name": "John Smith"}, "is_corresponding": True}],
    "locations": [
        {"is_oa": False, "landing_page_url": "https://ieeexplore.ieee.org/document/7"},
        {"is_oa": True, "pdf_url": "https://repo.uni.edu/aam.pdf", "version": "acceptedVersion", "source": {"display_name": "Repositorio UNI"}},
        {"is_oa": True, "pdf_url": "https://sci-hub.se/10.1109/x", "version": "publishedVersion"},
    ],
}


def _rutas(pag, openalex=OA_RESPUESTA, s2=None):
    pedidos = []
    def oa(route):
        pedidos.append(route.request.url)
        route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(openalex))
    def ss(route):
        pedidos.append(route.request.url)
        if s2 is None:
            route.fulfill(status=404, headers={"Access-Control-Allow-Origin": "*"}, body="{}")
        else:
            route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(s2))
    pag.route("https://api.openalex.org/**", oa)
    pag.route("https://api.semanticscholar.org/**", ss)
    return pedidos


def test_buscar_version_gratuita_desde_el_telefono(pag):
    pedidos = _rutas(pag, s2={"title": OA_TITULO, "openAccessPdf": None, "externalIds": {"ArXiv": "2612.00042"}})
    pago = {**art(21, OA_TITULO, "investigacion", areas=["prot"]), "acceso": "pago", "doi": "10.1109/tpwrd.2026.7"}
    pag.evaluate("d => { ponerActualidad(d); ir('actualidad'); }", {**DATOS, "items": [pago]})
    pag.click("[data-gratis=a21]")
    caja = pag.locator("[data-art=a21] .gratis")
    caja.locator("text=Versiones gratuitas y legales").wait_for()
    enlaces = [a.get_attribute("href") for a in caja.locator("ul a").all()]
    assert enlaces == ["https://repo.uni.edu/aam.pdf", "https://arxiv.org/pdf/2612.00042"]   # aceptado antes que preprint
    assert "sci-hub" not in caja.inner_html().lower()
    assert "manuscrito aceptado · Repositorio UNI" in caja.inner_text()
    assert "John Smith" in caja.inner_text()
    assert caja.locator("a[href*='alicia.concytec.gob.pe']").count() == 1
    mailto = caja.locator("a", has_text="Pedir al autor").get_attribute("href")
    assert mailto.startswith("mailto:?subject=Request%20for%20a%20copy") and "Dear%20Dr.%20Smith" in mailto
    assert pedidos[0] == "https://api.openalex.org/works/doi:10.1109/tpwrd.2026.7"


def test_sin_version_y_catalogo_caido(pag):
    def caido(route):
        route.fulfill(status=503, headers={"Access-Control-Allow-Origin": "*"}, body="")
    pag.route("https://api.openalex.org/**", caido)
    pag.route("https://api.semanticscholar.org/**", caido)
    pago = {**art(23, "Something closed", "investigacion", areas=["prot"]), "acceso": "pago"}
    pag.evaluate("d => { ponerActualidad(d); ir('actualidad'); }", {**DATOS, "items": [pago]})
    pag.click("[data-gratis=a23]")
    caja = pag.locator("[data-art=a23] .gratis")
    caja.locator("text=No hay una versión gratuita").wait_for()
    assert "OpenAlex: HTTP 503" in caja.inner_text()
    assert caja.locator("a", has_text="Pedir al autor").count() == 1


def test_herramienta_texto_completo_del_tutor(pag):
    _rutas(pag)
    pag.wait_for_function("window.TUTOR")
    assert pag.evaluate("TUTOR.validar('buscar_texto_completo', {})") == "Falta «titulo»."
    assert pag.evaluate("TUTOR.validar('buscar_texto_completo', {titulo: 'x', doi: '10.1/x'})") is None
    r = pag.evaluate("async () => (await TUTOR.ejecutar('buscar_texto_completo', {titulo: %s, doi: '10.1109/tpwrd.2026.7'})).salida" % json.dumps(OA_TITULO))
    assert [v["url"] for v in r["versiones_gratuitas_legales"]] == ["https://repo.uni.edu/aam.pdf"]
    assert r["correo_al_autor"] is None and r["articulo"]["autor_contacto"] == "John Smith"
    sistema = pag.evaluate("TUTOR.SISTEMA")
    assert "Sci-Hub" in sistema and "buscar_texto_completo" in sistema

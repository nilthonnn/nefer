"""Registro fotográfico de los trabajos realizados (evidencia por operación de la OT)
y fotos obligatorias del correctivo: sólo identificación y la falla."""

from __future__ import annotations

import io

import pytest

pytest.importorskip("playwright.sync_api", reason="Playwright no esta instalado")
from playwright.sync_api import sync_playwright  # noqa: E402

from datos_mant import EQUIPOS  # noqa: E402
from navegador import HAY_CHROMIUM  # noqa: E402
from test_app_navegador import _contexto, _lanzar, servidor  # noqa: E402,F401

pytestmark = pytest.mark.skipif(not HAY_CHROMIUM, reason="no hay Chromium disponible")


@pytest.fixture(scope="module")
def pg(servidor):
    with sync_playwright() as p:
        nav = _lanzar(p)
        pagina = _contexto(nav, movil=True).new_page()
        pagina.goto(servidor)
        pagina.wait_for_function("() => window.MANT && MANT.ordenes && MANT.documentos")
        yield pagina
        nav.close()


def _validar(pg, js):
    return [tuple(x) for x in pg.evaluate(
        "(js) => { const M = MANT.modelo, m = M.mantenimiento('064'); (new Function('m', 'M', js))(m, M);"
        " return MANT.validaciones.validarMantenimiento(m, {}).map(a => [a.nivel, a.mensaje]); }", js)]


def _fotos(a):
    return [x for x in a if "fotos obligatorias" in x[1]]


def test_correctivo_solo_pide_identificacion_y_falla(pg):
    a = _fotos(_validar(pg, "M.clasificar(m, 'CORRECTIVO');"))
    assert a and a[0][1].startswith("Faltan 4 fotos obligatorias:")
    assert "Vista frontal con TAG visible" in a[0][1] and "Hallazgo" in a[0][1]
    assert "Nivel de refrigerante" not in a[0][1]
    a = _fotos(_validar(pg, "M.clasificar(m, 'PREVENTIVO', 'PM2_500');"))
    assert "Nivel de refrigerante" in a[0][1], "el preventivo sigue pidiendo la ronda completa"
    assert not _fotos(_validar(pg, "M.clasificar(m, 'VISITA');"))
    lista = pg.evaluate("() => MANT.modelo.fotosObligatorias('CORRECTIVO').map(c => c[0])")
    assert lista == ["c01", "c05", "c06", "c23"]


def test_evidencias_avisos(pg):
    a = _validar(pg, "M.clasificar(m, 'CORRECTIVO');")
    assert ("aviso", "Sin fotos de evidencia de los trabajos realizados: tome el antes y el después de cada trabajo de la OT") in a
    a = _validar(pg, "M.clasificar(m, 'PREVENTIVO', 'PM2_500');")
    assert ("info", "Sin fotos de evidencia de los trabajos realizados: tome el antes y el después de cada trabajo de la OT") in a
    a = _validar(pg, """M.clasificar(m, 'CORRECTIVO');
      m.ot.operaciones[0].descripcion = 'Cambio de relé de arranque';
      m.fotos.push({casilla: 't01', foto: 'f1', texto: '', operacion: '', momento: ''});""")
    assert ("aviso", "Evidencia sin operación: describa qué trabajo muestra la foto") in a
    assert ("info", "Evidencia sin operación: indique a qué operación de la OT pertenece") in a
    assert ("info", "Evidencia sin operación: marque si es antes, durante o después") in a
    assert ("info", "Operación 0010 (Cambio de relé de arranque) sin foto de evidencia") in a
    a = _validar(pg, """M.clasificar(m, 'CORRECTIVO');
      m.ot.operaciones[0].descripcion = 'Cambio de relé de arranque';
      m.fotos.push({casilla: 't01', foto: 'f1', texto: 'Relé quemado', operacion: '0010', momento: 'ANTES'});""")
    assert ("info", "Operación 0010: falta la foto del después (trabajo terminado)") in a
    a = _validar(pg, """M.clasificar(m, 'CORRECTIVO');
      m.ot.operaciones[0].descripcion = 'Cambio de relé de arranque';
      m.fotos.push({casilla: 't01', foto: 'f1', texto: 'Relé quemado', operacion: '0010', momento: 'ANTES'});
      m.fotos.push({casilla: 't01', foto: 'f2', texto: 'Relé nuevo instalado', operacion: '0010', momento: 'DESPUES'});""")
    assert not [x for x in a if "videncia" in x[1] or "Operación 0010" in x[1]]


def test_documentos_con_registro_fotografico(pg):
    r = pg.evaluate("""() => { const M = MANT.modelo, m = M.mantenimiento('064');
      M.clasificar(m, 'CORRECTIVO');
      m.fotos.push({casilla: 't01', foto: 'f2', texto: 'Relé nuevo instalado', operacion: '0010', momento: 'DESPUES'});
      m.fotos.push({casilla: 't01', foto: 'f1', texto: 'Relé quemado', operacion: '0010', momento: 'ANTES'});
      const c = MANT.documentos.contenido(m, ['resumen', 'anexo']);
      return { resumen: JSON.stringify(c[0].bloques), anexo: c[1].bloques[0].lista }; }""")
    assert "Op. 0010 · Antes: Relé quemado (foto en el anexo)" in r["resumen"]
    ev = [x for x in r["anexo"] if x["casilla"] == "t01"]
    assert [x["nota"] for x in ev] == ["Op. 0010 · Antes: Relé quemado", "Op. 0010 · Después: Relé nuevo instalado"], \
        "en el anexo van por operación y el antes primero"
    assert ev[0]["seccion"] == "10. Trabajos realizados"


def test_tomar_evidencia_en_la_guia(pg, tmp_path):
    from PIL import Image

    eq = dict(EQUIPOS["064"], horometro=500)
    pg.evaluate("e => CAMPO.almacen.equipos.guardar(e)", eq)
    pg.evaluate("() => MANT.ordenes.crear('064', 'CORRECTIVO', '', '4017309101')")
    pg.click("#tab-mantenimiento")
    pg.wait_for_selector("#m-orden:not([hidden])")
    if not pg.evaluate("() => document.body.classList.contains('en-guia')"):
        pg.click("[data-accion=g-modo]")
    pg.click("[data-accion=g-paso][data-n='4']")
    assert pg.is_visible("#m-o-g-evidencias")
    buf = io.BytesIO()
    Image.new("RGB", (640, 480), "gray").save(buf, "JPEG")
    ruta = tmp_path / "rele.jpg"
    ruta.write_bytes(buf.getvalue())
    pg.set_input_files("#m-o-foto-t01", str(ruta))
    pg.wait_for_selector("#m-o-fotos-0-operacion")
    pg.select_option("#m-o-fotos-0-operacion", "0010")
    pg.click("[data-momento='0'][data-valor=DESPUES]")
    pg.fill("#m-o-fotos-0-texto", "Relé de arranque nuevo instalado y ajustado")
    pg.dispatch_event("#m-o-fotos-0-texto", "change")
    f = pg.evaluate("() => MANT.ordenes.actual().fotos.filter(x => x.casilla === 't01')")
    assert len(f) == 1
    assert (f[0]["operacion"], f[0]["momento"], f[0]["texto"]) == ("0010", "DESPUES", "Relé de arranque nuevo instalado y ajustado")
    assert pg.get_attribute("[data-momento='0'][data-valor=DESPUES]", "aria-pressed") == "true"
    assert pg.locator("#m-o-g-evidencias label.boton").inner_text() == "+ Otra evidencia"
    b = pg.locator("[data-momento='0'][data-valor=DESPUES]").bounding_box()
    assert b["height"] >= 48, "botón de 48 px como mínimo"


def test_dos_evidencias_del_mismo_minuto_no_se_pisan(pg):
    n = pg.evaluate("() => [1, 2].map(k => MANT.modelo.nombreFoto('064', 't01', new Date(2026, 11, 18, 0, 50), k))")
    assert n == ["064_grupo_t01_evidencia_20261218-0050.jpg", "064_grupo_t01_evidencia_20261218-0050_2.jpg"]


def test_falla_descrita_en_la_foto_del_hallazgo_no_pide_nota(pg):
    a = _validar(pg, """M.clasificar(m, 'CORRECTIVO');
      m.fotos.push({casilla: 'c23', foto: 'f9', texto: 'El motor de arranque no gira'});
      m.estados.c23 = {estado: 'FALLA', nota: '', hora: ''};""")
    assert not [x for x in a if "sin describir" in x[1]]


def test_operaciones_de_la_ot_en_el_paso_hallazgos(pg):
    eq = dict(EQUIPOS["064"], horometro=500)
    pg.evaluate("e => CAMPO.almacen.equipos.guardar(e)", eq)
    pg.evaluate("() => MANT.ordenes.crear('064', 'PREVENTIVO', 'PM2_500', '4017309102')")
    if pg.is_visible("#tab-mantenimiento"):
        pg.click("#tab-mantenimiento")
    pg.wait_for_selector("#m-orden:not([hidden])")
    if not pg.evaluate("() => document.body.classList.contains('en-guia')"):
        pg.click("[data-accion=g-modo]")
    pg.click("[data-accion=g-paso][data-n='4']")
    pg.fill("#m-o-ot-operaciones-1-descripcion", "Cambio de aceite y filtros")
    pg.dispatch_event("#m-o-ot-operaciones-1-descripcion", "change")
    assert pg.evaluate("() => MANT.ordenes.actual().ot.operaciones[1].descripcion") == "Cambio de aceite y filtros"
    assert "Sin fotos de evidencia de los trabajos realizados" in pg.inner_text("#m-o-alertas")
    assert "0020 · Cambio de aceite y filtros" in pg.locator("#m-o-g-evidencias").inner_text() or \
        pg.locator("#m-o-g-evidencias #m-o-ot-operaciones-1-descripcion").input_value() == "Cambio de aceite y filtros"
    pg.click("#m-o-g-evidencias [data-accion=agregar-operacion]")
    assert pg.evaluate("() => MANT.ordenes.actual().ot.operaciones.length") == 3
    assert pg.locator("#m-o-g-evidencias #m-o-ot-operaciones-2-descripcion").count() == 1, "sigue en el paso 5"

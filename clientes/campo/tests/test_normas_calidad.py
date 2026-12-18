"""Criterios de norma con su cita, seguridad eléctrica, no conformidades y aprobación de la orden."""

from __future__ import annotations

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
    """Arma una orden con `js` (sobre m y M) y devuelve [(nivel, mensaje)]."""
    return [tuple(x) for x in pg.evaluate(
        "(js) => { const M = MANT.modelo, m = M.mantenimiento('064'); (new Function('m', 'M', js))(m, M);"
        " return MANT.validaciones.validarMantenimiento(m, {}).map(a => [a.nivel, a.mensaje]); }", js)]


def test_tabla_100_1_por_tension_nominal(pg):
    r = pg.evaluate("() => [220, 250, 460, 600, 1000, 4160].map(v => MANT.modelo.minimoAislamiento(v))")
    assert r == [{"pruebaV": 500, "minimoMOhm": 25}, {"pruebaV": 500, "minimoMOhm": 25},
                 {"pruebaV": 1000, "minimoMOhm": 100}, {"pruebaV": 1000, "minimoMOhm": 100},
                 {"pruebaV": 1000, "minimoMOhm": 100}, {"pruebaV": 2500, "minimoMOhm": 1000}]


def test_generador_aislamiento_ip_y_protecciones(pg):
    a = _validar(pg, "m.equipo.voltajeNominal = 460; m.generador.ir1 = 3; m.generador.ir10 = 2.7;"
                     "m.generador.protecciones.sobrevelocidad = 'NO'; m.generador.regulador = 'NO';")
    cita = " [NETA MTS-2011, 7.22.1 · 3.2]"
    assert ("critico", "Generador: aislamiento del devanado 3 MΩ a 1 min, menor al mínimo recomendado de 5 MΩ: "
            "no aplicar pruebas de alta tensión; revisar y secar" + cita) in a
    assert ("critico", "Generador: índice de polarización 0.9 (menor a 1,0)" + cita) in a
    assert ("critico", "Generador: Parada por sobrevelocidad no operó en la prueba" + cita) in a
    assert ("aviso", "Generador: gobernador o regulador fuera de lo especificado" + cita) in a
    assert ("info", "Generador: anote la tensión de prueba del megóhmetro") in a


def test_generador_sano_no_avisa(pg):
    a = _validar(pg, "m.equipo.voltajeNominal = 460; m.generador.tensionPruebaV = 1000; m.generador.ir1 = 450;"
                     "m.generador.ir10 = 900; ['bajaPresion','altaTemp','sobrevelocidad','emergencia']"
                     ".forEach(k => m.generador.protecciones[k] = 'OK');")
    assert not [x for x in a if x[1].startswith("Generador")]


def test_vibracion_contra_linea_base_y_mecanica(pg):
    a = _validar(pg, "m.mecanica.vibracion.motorLibre = 7.1; m.mecanica.vibracionBase.motorLibre = 4.5;"
                     "m.mecanica.vibracion.altLibre = 2.0; m.mecanica.vibracionBase.altLibre = 1.9;"
                     "m.mecanica.fajas = 'NO'; m.mecanica.aceiteMuestra = true;")
    assert ("aviso", "Vibración Motor · lado libre: 7.1 mm/s, 58 % sobre la línea base (4.5 mm/s), umbral de la app (S) "
            "[NETA MTS-2011, 7.22.1 · 3.2]") in a
    assert not any("Alternador · lado libre" in x[1] for x in a)
    assert ("aviso", "Fajas y tensión fuera de lo especificado") in a
    assert ("aviso", "Muestra de aceite sin código: no se podrá cruzar con el resultado del laboratorio") in a


def test_aislamiento_pide_energia_cero_y_petar(pg):
    a = _validar(pg, "m.itm.aislamiento.rTierra = 500;")
    textos = [x[1] for x in a]
    assert any(t.startswith("Se midió aislamiento: registre la verificación de energía cero") for t in textos)
    assert "Trabajo eléctrico con el equipo bloqueado: indique si requiere PETAR (S)" in textos
    a = _validar(pg, "m.itm.aislamiento.rTierra = 500; m.energiaCero.pruebaAntes = 'OK'; m.energiaCero.medidoV = 0;"
                     "m.energiaCero.pruebaDespues = 'OK'; m.petar.aplica = true;")
    textos = [x[1] for x in a]
    assert not any("energía cero" in t for t in textos)
    assert "PETAR: anote el número del permiso de trabajo de alto riesgo" in textos


def test_tension_presente_es_critico(pg):
    a = _validar(pg, "m.energiaCero.medidoV = 231;")
    assert ("critico", "Energía cero: se midió 231 V. No intervenga hasta confirmar la ausencia de tensión") in a


def test_no_conformidad_completa_y_cierre_con_verificacion(pg):
    a = _validar(pg, "m.estados.c13 = {estado: 'FALLA', nota: 'fuga'};")
    assert ("info", "1 componente(s) en falla sin no conformidad registrada") in a
    a = _validar(pg, "const n = M.noConformidad(); n.descripcion = 'Fuga de refrigerante'; n.estado = 'CERRADA';"
                     "n.accion = 'Cambio de manguera'; m.noConformidades.push(n);")
    assert ("aviso", "No conformidad 1: cerrada sin verificar la eficacia de la acción") in a
    a = _validar(pg, "m.noConformidades.push(M.noConformidad());")
    assert {"No conformidad 1: falta la descripción", "No conformidad 1: falta la acción correctiva",
            "No conformidad 1: falta responsable o plazo"} <= {x[1] for x in a}


def test_correctivo_pide_codificar_la_falla(pg):
    a = _validar(pg, "M.clasificar(m, 'CORRECTIVO');")
    assert ("info", "Codifique la falla: modo, mecanismo y causa [ISO 14224:2016, tablas B.2, B.3 y B.6]") in a
    a = _validar(pg, "M.clasificar(m, 'CORRECTIVO'); m.correctivo.modoFalla = 'FTS';")
    assert not any(x[1].startswith("Codifique la falla") for x in a)


def test_documentos_con_secciones_nuevas_y_control(pg):
    pg.evaluate("() => CAMPO.identidad.guardar({codigo: 'FO-MT-010', version: '02', fecha: '01/12/2026'})")
    r = pg.evaluate("""() => { const M = MANT.modelo, m = M.mantenimiento('064');
      M.clasificar(m, 'CORRECTIVO'); m.correctivo.modoFalla = 'FTS'; m.correctivo.causaCodigo = '3.4';
      m.generador.ir1 = 450; m.generador.ir10 = 900; m.generador.tensionPruebaV = 1000;
      m.mecanica.vibracion.motorLibre = 3.2; m.mecanica.vibracionBase.motorLibre = 3.0;
      m.petar.aplica = true; m.petar.numero = 'P-123'; m.energiaCero.pruebaAntes = 'OK'; m.energiaCero.medidoV = 0;
      const n = M.noConformidad(); n.descripcion = 'Arrancador dañado'; n.accion = 'Reemplazo'; n.responsable = 'Taller';
      m.noConformidades.push(n);
      const c = MANT.documentos.contenido(m, ['resumen', 'informe']);
      return { texto: JSON.stringify(c[0].bloques), pie: c[1].pie }; }""")
    t = r["texto"]
    assert "1 min 450 MΩ" in t and "IP 2" in t, "el generador sale con su índice de polarización"
    assert "Motor · lado libre 3.2 (base 3)" in t
    assert "PETAR: P-123" in t and "tensión medida 0 V" in t
    assert "modo FTS No arranca a demanda" in t and "causa 3.4 Desgaste normal esperado" in t
    assert "Arrancador dañado" in t and "No conformidad abierta: Arrancador dañado · Taller" in t
    assert "Formato FO-MT-010 · Rev. 02 · del 01/12/2026 · Estado: BORRADOR" in r["pie"]


def test_aprobar_y_cambiar_despues_avisa(pg):
    eq = dict(EQUIPOS["064"], horometro=500)
    pg.evaluate("e => CAMPO.almacen.equipos.guardar(e)", eq)
    pg.evaluate("() => MANT.ordenes.crear('064', 'CORRECTIVO', '', '4017309001')")
    pg.click("#tab-mantenimiento")
    pg.wait_for_selector("#m-orden:not([hidden])")
    if pg.evaluate("() => document.body.classList.contains('en-guia')"):
        pg.click("[data-accion=g-modo]")
    pg.fill("#m-o-revision-aprobadoPor", "Supervisor de prueba")
    pg.dispatch_event("#m-o-revision-aprobadoPor", "change")
    pg.click("[data-accion=rev-aprobar]")
    m = pg.evaluate("() => MANT.ordenes.actual()")
    assert m["revision"]["aprobadoFecha"] and m["revision"]["huella"]
    assert "Aprobada por Supervisor de prueba" in pg.inner_text("#m-o-cuerpo")
    assert "cambió después de aprobada" not in pg.inner_text("#m-o-alertas")
    assert "Estado: APROBADO · " in pg.evaluate(
        "() => MANT.documentos.contenido(MANT.ordenes.actual(), ['informe'])[0].pie")
    pg.fill("#m-o-ot-observaciones", "Se agregó una nota después")
    pg.dispatch_event("#m-o-ot-observaciones", "input")
    pg.dispatch_event("#m-o-ot-observaciones", "change")
    assert "La orden cambió después de aprobada por Supervisor de prueba" in pg.inner_text("#m-o-alertas")
    assert "Estado: MODIFICADO TRAS APROBAR" in pg.evaluate(
        "() => MANT.documentos.contenido(MANT.ordenes.actual(), ['informe'])[0].pie"), \
        "el documento impreso no puede seguir diciendo APROBADO si la orden cambió"


def test_no_conformidad_desde_la_falla_de_la_foto(pg):
    pg.evaluate("() => MANT.ordenes.crear('064', 'PREVENTIVO', 'PM2_500', '4017309002')")
    pg.wait_for_selector("#m-orden:not([hidden])")
    if pg.evaluate("() => document.body.classList.contains('en-guia')"):
        pg.click("[data-accion=g-modo]")
    pg.locator("[data-estado-foto=c13][data-valor=FALLA]").first.click()
    assert pg.evaluate("() => MANT.ordenes.actual().estados.c13.estado") == "FALLA"
    pg.locator("details[data-grupo='No conformidades y acción correctiva']").evaluate("d => d.open = true")
    pg.click("[data-accion=nc-fallas]")
    m = pg.evaluate("() => MANT.ordenes.actual()")
    assert len(m["noConformidades"]) == 1 and m["noConformidades"][0]["origen"] == "Foto c13"
    assert pg.locator("[data-accion=nc-fallas]").count() == 0, "no la crea dos veces"
    pg.select_option("#m-o-noConformidades-0-causa", "3.4")
    assert pg.evaluate("() => MANT.ordenes.actual().noConformidades[0].causa") == "3.4"

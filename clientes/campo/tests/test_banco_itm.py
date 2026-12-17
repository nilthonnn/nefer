"""PM2 con banco de baterías, cambio de baterías y prueba del ITM (prueba real de dos equipos)."""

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


def _avisos(pg, cambios):
    """Valida una orden PM2 con dos baterías y los cambios dados; devuelve [(nivel, mensaje)]."""
    return pg.evaluate("""(c) => {
      const M = MANT.modelo, m = M.mantenimiento('064');
      m.probador.soh = 72; m.otrasBaterias.push(Object.assign(M.lecturaBateria(), {posicion: 'Batería 2', soh: 41}));
      c.forEach(p => { const x = M.cambioBateria(); x.posicion = p; x.motivo = 'SOH bajo';
        x.entra.modelo = 'ST-1000'; x.entra.serie = 'B-' + p; x.voltajeNueva = 12.8; m.cambioBaterias.push(x); });
      return MANT.validaciones.validarMantenimiento(m, {}).map(a => [a.nivel, a.mensaje]); }""", cambios)


def test_banco_sin_cambio_avisa_soh_y_diferencia(pg):
    a = _avisos(pg, [])
    assert ["critico", "Batería 2: SOH 41 % → evaluar reemplazo (ítem 10/19)"] in a
    assert any("mismo banco con SOH 72 % / 41 %" in m for _, m in a), "la débil arrastra a la buena"


def test_banco_cambiado_no_pide_reemplazo_otra_vez(pg):
    """Salió en la prueba PM2: con las dos cambiadas seguía el crítico «evaluar reemplazo»."""
    a = _avisos(pg, ["Batería 1", "Batería 2"])
    assert not any(n == "critico" and "SOH" in m for n, m in a)
    assert ["info", "Batería 2: SOH 41 % antes del cambio → reemplazada en esta visita"] in a
    assert not any("mismo banco" in m for _, m in a)


def test_cambiar_solo_la_debil_sigue_avisando_el_banco(pg):
    a = _avisos(pg, ["Batería 2"])
    assert any("mismo banco" in m for _, m in a)
    assert ["aviso", "Batería 1: SOH 72 % → seguimiento"] in a


def test_cambio_sin_bateria_nueva_y_checklist(pg):
    a = pg.evaluate("""() => {
      const M = MANT.modelo, m = M.mantenimiento('064');
      m.cambioBaterias.push(M.cambioBateria());
      return MANT.validaciones.validarMantenimiento(m, {}).map(a => a.mensaje); }""")
    assert "Cambio de batería 1: falta la batería que entró (modelo o serie)" in a
    assert "Cambio de batería 1: falta el motivo" in a
    assert "Cambio de batería 1: mida el voltaje de la batería nueva instalada" in a


@pytest.mark.parametrize("temps, nivel", [((38.4, 39.1, 39.8), "info"), ((41.2, 43.0, 52.5), "aviso"),
                                          ((40, 41, 60), "critico"), ((40, 40, 40), None)])
def test_itm_termografia_entre_fases_neta(pg, temps, nivel):
    """Tabla 100.18 de NETA MTS-2011: 1–3 °C investigar, 4–15 °C reparar cuando se pueda, >15 °C de inmediato."""
    a = pg.evaluate("""(t) => { const M = MANT.modelo, m = M.mantenimiento('064');
      m.itm.temp = {R: t[0], S: t[1], T: t[2]}; m.itm.corrienteCargaA = 120;
      return MANT.validaciones.validarMantenimiento(m, {}).filter(a => /^ITM/.test(a.mensaje)).map(a => [a.nivel, a.mensaje]); }""",
                    list(temps))
    assert [n for n, _ in a] == ([nivel] if nivel else [])
    assert all("NETA MTS-2011, Tabla 100.18" in msg for _, msg in a), "cada criterio dice de dónde sale"


def test_itm_contra_ambiente_y_sin_carga(pg):
    a = pg.evaluate("""() => { const M = MANT.modelo, m = M.mantenimiento('064');
      m.itm.temp = {R: 60, S: 60, T: 60}; m.itm.tempAmbiente = 15;
      return MANT.validaciones.validarMantenimiento(m, {}).filter(a => /^ITM/.test(a.mensaje)).map(a => [a.nivel, a.mensaje]); }""")
    assert ["critico", "ITM: 45 °C sobre el ambiente → discrepancia mayor: reparar de inmediato [NETA MTS-2011, Tabla 100.18]"] in a
    assert any(n == "info" and "corriente de carga" in msg for n, msg in a)


def test_itm_aislamiento_tabla_y_operacion(pg):
    """Para 460 V: prueba a 1000 V cc y mínimo 100 MΩ (Tabla 100.1); menos de 1 MΩ crítico (S)."""
    a = pg.evaluate("""() => { const M = MANT.modelo, m = M.mantenimiento('064');
      m.equipo.voltajeNominal = 460;
      m.itm.aislamiento.rTierra = 0.5; m.itm.aislamiento.sTierra = 60; m.itm.aislamiento.tTierra = 850;
      m.itm.tensionPruebaV = 500; m.itm.operacion = 'NO'; m.itm.bornes = 'NO';
      m.itm.torqueAplicadoNm = 20; m.itm.torqueFabricanteNm = 25;
      return MANT.validaciones.validarMantenimiento(m, {}).filter(a => /^ITM/.test(a.mensaje)).map(a => [a.nivel, a.mensaje]); }""")
    msgs = dict((m, n) for n, m in a)
    assert msgs["ITM: aislamiento R – tierra = 0.5 MΩ (menos de 1 MΩ, criterio de la app (S))"] == "critico"
    assert msgs["ITM: aislamiento S – tierra = 60 MΩ, menor al mínimo recomendado de 100 MΩ → investigar [NETA MTS-2011, Tabla 100.1]"] == "aviso"
    assert not any("T – tierra" in m for m in msgs)
    assert msgs["ITM: se probó a 500 V; para esta tensión la prueba mínima es 1000 V cc [NETA MTS-2011, Tabla 100.1]"] == "aviso"
    assert msgs["ITM: torque aplicado 20 N·m, menor al del fabricante (25 N·m) [NETA MTS-2011, 7.6.1.1 · 3.1.2]"] == "aviso"
    assert msgs["ITM: no operó en la prueba (apertura, cierre o disparo)"] == "critico"
    assert msgs["ITM: bornes sin ajustar"] == "aviso"


def test_banco_resistencia_interna_neta(pg):
    a = pg.evaluate("""() => { const M = MANT.modelo, m = M.mantenimiento('064');
      m.probador.resistenciaMOhm = 3.2; m.otrasBaterias.push(Object.assign(M.lecturaBateria(), {resistenciaMOhm: 7.9}));
      return MANT.validaciones.validarMantenimiento(m, {}).map(a => a.mensaje).filter(t => /Resistencia interna/.test(t)); }""")
    assert a == ["Resistencia interna del banco 3.2 / 7.9 mΩ: difieren 147 % (más de 25 % entre baterías iguales cargadas) "
                 "[NETA MTS-2011, 7.18.1.3 · 3.2.7]"]


def test_documentos_dicen_cambio_e_itm(pg):
    c = pg.evaluate("""() => { const M = MANT.modelo, m = M.mantenimiento('064');
      m.probador.soh = 41;
      const x = M.cambioBateria(); x.posicion = 'Batería 1'; x.motivo = 'SOH 41 %';
      x.entra.modelo = 'ST-1000'; x.entra.serie = 'B24-1'; x.voltajeNueva = 12.84; m.cambioBaterias.push(x);
      m.itm.marca = 'ABB'; m.itm.corrienteNominalA = 250; m.itm.temp = {R: 41.2, S: 43, T: 52.5};
      m.itm.tensionPruebaV = 1000; m.itm.aislamiento.rTierra = 520; m.itm.operacion = 'OK';
      const r = MANT.documentos.contenido(m, ['resumen'])[0];
      return JSON.stringify(r.bloques); }""")
    assert "SOH 41" in c and "B24-1" in c, "el cambio sale en el resumen"
    assert "ABB" in c and "52.5" in c and "520" in c, "la prueba del ITM sale en el resumen"


def test_probador_que_no_se_lee_se_escribe_junto_a_la_foto(pg, tmp_path):
    """La pantalla LCD del probador real no se leyó: los campos se ofrecen vacíos junto a la foto."""
    from PIL import Image

    eq = dict(EQUIPOS["064"], horometro=500)
    pg.evaluate("e => CAMPO.almacen.equipos.guardar(e)", eq)
    pg.evaluate("() => MANT.ordenes.crear('064', 'PREVENTIVO', 'PM2_500', '4017305001')")
    pg.click("#tab-mantenimiento")
    pg.wait_for_selector("#m-orden:not([hidden])")
    buf = io.BytesIO()
    Image.new("RGB", (640, 480), "white").save(buf, "JPEG")
    ruta = tmp_path / "probador.jpg"
    ruta.write_bytes(buf.getvalue())
    pg.set_input_files("#m-o-batfoto-1", str(ruta))
    pg.wait_for_selector(".m-lectura", timeout=120000)
    assert "no pudo leer todo en la pantalla del probador" in pg.inner_text(".m-lectura")
    filas = pg.locator(".m-lectura .m-propuesta")
    assert filas.count() == 5
    filas.nth(0).locator("input[type=text]").fill("72")
    filas.nth(2).locator("input[type=text]").fill("13,61")
    pg.click("[data-accion=lect-usar]")
    m = pg.evaluate("() => MANT.ordenes.actual()")
    assert m["probador"]["soh"] == 72 and m["probador"]["voltaje"] == 13.61
    assert m["probador"]["soc"] is None, "lo vacío no se inventa"
    escritas = m["lecturas"][-1]["aplicadas"]
    assert all(x.get("escrito") for x in escritas), "queda registrado como escrito, no como leído"


def test_pdf_sin_signos_perdidos(pg, tmp_path):
    """mΩ, MΩ y → salían como «?» en el PDF del resumen."""
    from test_documentos import _texto

    b64 = pg.evaluate("""async () => { const M = MANT.modelo, m = M.mantenimiento('064');
      m.probador.soh = 72; m.probador.resistenciaMOhm = 3.2; m.itm.tensionPruebaV = 1000; m.itm.aislamiento.rTierra = 850;
      const x = M.cambioBateria(); x.posicion = 'Batería 1'; x.entra.serie = 'B1'; m.cambioBaterias.push(x);
      const b = await MANT.documentos.pdf(m, ['resumen']); const u = new Uint8Array(await b.arrayBuffer());
      let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
      return btoa(s); }""")
    import base64

    ruta = tmp_path / "r.pdf"
    ruta.write_bytes(base64.b64decode(b64))
    t = _texto(ruta)
    assert "3.2 mohm" in t and "850 Mohm" in t and "->" in t
    assert "m?" not in t and "M?" not in t

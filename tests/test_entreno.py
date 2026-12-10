"""Entreno Eléctrico (`docs/entreno/`): la práctica diaria del ingeniero.

- Cada generador de cálculo da, con cualquier semilla, una respuesta finita y
  positiva, la acepta con coma o punto y rechaza un 10 % de error.
- Las preguntas tienen la correcta en `ok` y al menos tres opciones.
- El diagnóstico recorre todas las áreas, dos preguntas por área, deja la racha en 1 y programa los
  repasos; al día siguiente la sesión trae repasos y al menos tres cálculos.
- El repaso espaciado sube de caja al acertar y vuelve a la 1 al fallar.
- El recordatorio .ics se repite cada día a la hora elegida.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from navegador import HAY_CHROMIUM, opciones  # noqa: E402

APP = RAIZ / "docs" / "entreno"
pytestmark = pytest.mark.skipif(not HAY_CHROMIUM, reason="no hay Chromium disponible")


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
        p.evaluate("localStorage.clear(); E = nuevoEstado(); RELOJ = new Date(2026, 11, 10, 9).getTime(); ir('inicio')")
        p.wait_for_selector("#empezar")
        yield p
        assert not errores, errores
        nav.close()


def test_los_generadores_dan_respuestas_validas(pag):
    malos = pag.evaluate("""() => {
      const m = [];
      for (const x of TODOS.filter(x => x.tipo === 'calc')) for (let s = 1; s < 400; s++) {
        const i = instancia({ id: x.id, seed: s * 7919 });
        if (!isFinite(i.resp) || i.resp <= 0 || !i.enun || !i.pasos.length || !i.unidad && x.id !== 'g:ip') m.push('datos ' + x.id);
        if (!esCorrecta(i, String(i.resp))) m.push('punto ' + x.id);
        if (!esCorrecta(i, String(i.resp).replace('.', ','))) m.push('coma ' + x.id);
        if (!esCorrecta(i, f(i.resp, 3))) m.push('formato ' + x.id);
        if (esCorrecta(i, String(i.resp * 1.1))) m.push('tolerante ' + x.id);
      }
      return [...new Set(m)];
    }""")
    assert not malos, malos


def test_las_preguntas_estan_bien_armadas(pag):
    malas = pag.evaluate("""TODOS.filter(x => x.tipo !== 'calc')
      .filter(x => x.ref.o.length < 3 || !(x.ref.ok in x.ref.o) || !x.ref.e || new Set(x.ref.o).size !== x.ref.o.length)
      .map(x => x.id)""")
    assert not malas, malas
    vacias = pag.evaluate("AREAS.filter(a => TODOS.filter(x => x.area === a.id).length < 5).map(a => a.id)")
    assert not vacias, vacias


def test_lee_numeros_en_cualquier_formato(pag):
    casos = {"134,2": 134.2, "134.2": 134.2, "1 234,5": 1234.5, "1.234,5": 1234.5,
             "1,234.5": 1234.5, "0,05": 0.05, "abc": None, "": None}
    for texto, esperado in casos.items():
        assert pag.evaluate("t => leerNumero(t)", texto) == esperado, texto


def _responder(p, bien):
    inst = p.evaluate("({ tipo: INST.tipo, resp: INST.resp, c: INST.correcta, n: (INST.opciones || []).length })")
    if inst["tipo"] == "calc":
        p.fill("#valor", str(inst["resp"]) if bien else "1")
        p.click("#fcalc button")
    else:
        i = inst["c"] if bien else (inst["c"] + 1) % inst["n"]
        p.click(f'.opcion[data-i="{i}"]')
    p.click("#sig")


def test_diagnostico_y_dia_siguiente(pag):
    pag.click("#empezar")
    n_areas = pag.evaluate("AREAS.length")
    areas = pag.evaluate("new Set(E.sesion.cola.map(c => POR_ID[c.id].area)).size")
    assert areas == n_areas
    for k in range(2 * n_areas):
        _responder(pag, k % 2 == 0)
    assert "Diagnóstico terminado" in pag.inner_text("h1")
    pag.click("#volver")
    estado = pag.evaluate("({ racha: racha(), dia: E.dias['2026-12-10'], vistos: Object.keys(E.items).length })")
    assert estado["racha"] == 1 and estado["dia"]["completa"] and estado["dia"]["n"] == 2 * n_areas
    assert estado["vistos"] == 2 * n_areas

    pag.evaluate("RELOJ = new Date(2026, 11, 11, 8).getTime(); ir('inicio')")
    pag.click("#empezar")
    cola = pag.evaluate("E.sesion.cola.map(c => ({ tipo: POR_ID[c.id].tipo, visto: !!E.items[c.id] }))")
    assert len(cola) == 10
    assert sum(c["tipo"] == "calc" for c in cola) >= 3
    assert sum(c["visto"] for c in cola) >= 3, "los fallos de ayer deben volver hoy"
    for _ in range(10):
        _responder(pag, True)
    pag.click("#volver")
    assert pag.evaluate("racha()") == 2
    assert pag.inner_text("#racha") == "2"


def test_repaso_espaciado(pag):
    cajas = pag.evaluate("""() => {
      const id = 'q:f1', r = [];
      for (const [ok, d] of [[true,'2026-12-10'], [true,'2026-12-11'], [false,'2026-12-14'], [true,'2026-12-15']]) {
        registrar(id, ok, d); r.push([E.items[id].caja, E.items[id].prox]);
      }
      return r;
    }""")
    assert cajas == [[1, "2026-12-11"], [2, "2026-12-14"], [1, "2026-12-15"], [2, "2026-12-18"]]


def test_sesion_a_medias_se_retoma(pag):
    pag.click("#empezar")
    _responder(pag, True)
    pag.click("#salir")
    pag.reload()
    pag.evaluate("RELOJ = new Date(2026, 11, 10, 9).getTime(); ir('inicio')")
    pag.click("#seguir")
    assert pag.inner_text(".peq").startswith("2 de " + str(2 * pag.evaluate("AREAS.length")))


def test_recordatorio_diario(pag):
    texto = pag.evaluate("ics('06:45')")
    assert "RRULE:FREQ=DAILY" in texto and "DTSTART:20261211T064500" in texto
    assert texto.endswith("END:VCALENDAR\r\n")


def test_prompt_de_ia_lleva_el_ejercicio(pag):
    pag.click("#empezar")
    texto = pag.evaluate("promptError(INST, INST.tipo === 'calc' ? '1' : (INST.correcta + 1) % INST.opciones.length)")
    enun = pag.evaluate("INST.enun")
    assert enun in texto and "texto oficial" in texto

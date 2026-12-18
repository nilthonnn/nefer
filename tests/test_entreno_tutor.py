"""El Tutor IA de Entreno Eléctrico (`docs/entreno/tutor.js`), sin gastar API.

La API de Claude se sustituye por respuestas grabadas en formato SSE, así que
se prueba el bucle del agente completo con el SDK real del navegador:

- Una llamada a `calcular` vuelve como `tool_result` con el número exacto, y
  `programar_repaso` deja la tarjeta en FSRS con su próximo repaso.
- Una búsqueda web muestra sus fuentes con enlace.
- Una clave inválida no deja la conversación a medias: se revierte el turno
  y el texto del usuario vuelve al cuadro para reenviarlo.
- La clave de API no viaja en el respaldo exportado.
- La calculadora no usa eval y rechaza lo que no es aritmética.
- FSRS: acertar alarga el intervalo; fallar lo devuelve a un día.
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


def sse(eventos):
    return "".join(f"event: {e['type']}\ndata: {json.dumps(e)}\n\n" for e in eventos)


def inicio(mid):
    return {"type": "message_start", "message": {"id": mid, "type": "message", "role": "assistant",
            "model": "claude-opus-5-5", "content": [], "stop_reason": None, "stop_sequence": None,
            "usage": {"input_tokens": 10, "output_tokens": 1}, "container": None}}


def fin(motivo):
    return [{"type": "message_delta", "delta": {"stop_reason": motivo, "stop_sequence": None},
             "usage": {"output_tokens": 20}}, {"type": "message_stop"}]


def texto(i, t):
    return [{"type": "content_block_start", "index": i, "content_block": {"type": "text", "text": ""}},
            {"type": "content_block_delta", "index": i, "delta": {"type": "text_delta", "text": t}},
            {"type": "content_block_stop", "index": i}]


def herramienta(i, tid, nombre, entrada):
    return [{"type": "content_block_start", "index": i,
             "content_block": {"type": "tool_use", "id": tid, "name": nombre, "input": {}}},
            {"type": "content_block_delta", "index": i,
             "delta": {"type": "input_json_delta", "partial_json": json.dumps(entrada)}},
            {"type": "content_block_stop", "index": i}]


CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*",
        "access-control-allow-methods": "POST, OPTIONS"}


@pytest.fixture()
def pag():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        nav = pw.chromium.launch(**opciones())
        p = nav.new_page(viewport={"width": 420, "height": 900})
        errores = []
        p.on("pageerror", lambda e: errores.append(str(e)))
        p.respuestas = []   # cada elemento: (estado, cuerpo)
        p.pedidos = []

        def api(ruta):
            if ruta.request.method == "OPTIONS":
                return ruta.fulfill(status=204, headers=CORS)
            p.pedidos.append(json.loads(ruta.request.post_data))
            estado, cuerpo = p.respuestas.pop(0)
            tipo = "text/event-stream" if estado == 200 else "application/json"
            ruta.fulfill(status=estado, headers={**CORS, "content-type": tipo}, body=cuerpo)

        p.route("https://api.anthropic.com/**", api)
        p.goto((APP / "index.html").as_uri())
        p.evaluate("localStorage.clear(); E = nuevoEstado(); RELOJ = new Date(2026, 11, 10, 9).getTime();"
                   "localStorage.setItem('entreno-ie-clave-api', 'sk-ant-prueba'); ir('tutor')")
        p.wait_for_selector("[data-arranque=sesion]")
        yield p
        assert not errores, errores
        nav.close()


def _esperar_fin(p):
    p.wait_for_function("!document.querySelector('#viva') && !document.querySelector('#enviar').disabled", timeout=20000)


def test_bucle_con_calculadora_y_fsrs(pag):
    pag.respuestas += [
        (200, sse([inicio("m1"), *texto(0, "Verifico el número."),
                   *herramienta(1, "tu1", "calcular", {"expresion": "500000/(sqrt(3)*400)/0.12", "que_calcula": "Ik'' en A"}),
                   *herramienta(2, "tu2", "programar_repaso", {"tarjetas": [
                       {"concepto": "Decremento de Ik del grupo", "area": "gen", "calificacion": 3, "criterio": "Dibujar la envolvente"}]}),
                   *fin("tool_use")])),
        (200, sse([inicio("m2"), *texto(0, "## Drill A\n\n| Magnitud | Valor |\n|---|---|\n| **Ik''** | 6,01 kA |"), *fin("end_turn")])),
    ]
    pag.click("[data-arranque=sesion]")
    _esperar_fin(pag)

    primero, segundo = pag.pedidos
    assert primero["model"] == "claude-opus-5-5" and primero["fallbacks"] == "default"
    nombres = [t["name"] for t in primero["tools"]]
    assert {"web_search", "web_fetch", "calcular", "programar_repaso", "consultar_perfil"} <= set(nombres)
    resultados = segundo["messages"][-1]["content"]
    assert [r["tool_use_id"] for r in resultados] == ["tu1", "tu2"]
    assert json.loads(resultados[0]["content"])["resultado"] == pytest.approx(6014.065, rel=1e-6)

    tarjeta = pag.evaluate("Object.values(E.fsrs)[0]")
    assert tarjeta["area"] == "gen" and tarjeta["prox"] > "2026-12-10"
    chat = pag.inner_text("#chat")
    assert "Ik'' en A" in chat and "Drill A" in chat
    assert pag.locator("#chat table td").first.inner_text().startswith("Ik")
    assert "Sesión del día" in pag.inner_text(".burbuja.yo")


def test_busqueda_web_muestra_fuentes(pag):
    resultado = {"type": "web_search_tool_result", "tool_use_id": "srv1", "content": [
        {"type": "web_search_result", "url": "https://ejemplo.org/articulo", "title": "Artículo de prueba",
         "encrypted_content": "x", "page_age": "3 days ago"}]}
    pag.respuestas.append((200, sse([
        inicio("m1"),
        {"type": "content_block_start", "index": 0, "content_block": {"type": "server_tool_use", "id": "srv1", "name": "web_search", "input": {}}},
        {"type": "content_block_delta", "index": 0, "delta": {"type": "input_json_delta", "partial_json": "{\"query\": \"BESS 2026\"}"}},
        {"type": "content_block_stop", "index": 0},
        {"type": "content_block_start", "index": 1, "content_block": resultado},
        {"type": "content_block_stop", "index": 1},
        *texto(2, "Encontré una novedad."), *fin("end_turn")])))
    pag.click("[data-arranque=radar]")
    _esperar_fin(pag)
    enlace = pag.locator(".fuentes a").first
    assert enlace.get_attribute("href") == "https://ejemplo.org/articulo"
    assert "Buscando en Internet" in pag.inner_text("#chat")


def test_clave_invalida_revierte_el_turno(pag):
    error = json.dumps({"type": "error", "error": {"type": "authentication_error", "message": "invalid x-api-key"}})
    pag.respuestas.append((401, error))
    pag.fill("#msg", "Mi respuesta al drill")
    pag.click("#enviar")
    _esperar_fin(pag)
    assert pag.evaluate("E.tutor.mensajes.length") == 0
    assert "no es válida" in pag.inner_text("#chat")
    assert pag.input_value("#msg") == "Mi respuesta al drill"


def test_la_clave_no_va_en_el_respaldo(pag):
    assert "sk-ant" not in pag.evaluate("JSON.stringify(E)")


def test_calculadora(pag):
    casos = {"500000/(sqrt(3)*400)": 721.6878364870322, "2^3^2": 512, "-2^2": -4, "acosd(0.8)": 36.86989764584401,
             "round(2/3, 3)": 0.667, "3·4": 12, "√16": 4, "1.5e3/2": 750}
    for expr, valor in casos.items():
        assert pag.evaluate("x => TUTOR.calcularExpresion(x)", expr) == pytest.approx(valor), expr
    for mala in ["alert(1)", "constructor", "1/0", "2+", "x*2", "this"]:
        assert pag.evaluate("x => { try { TUTOR.calcularExpresion(x); return 'acepto'; } catch (e) { return 'rechazo'; } }", mala) == "rechazo", mala


def test_fsrs_alarga_al_acertar_y_reinicia_al_fallar(pag):
    serie = pag.evaluate("""() => {
      const t = {}, r = [];
      let d = '2026-12-10';
      for (const g of [3, 3, 3, 1, 3]) { TUTOR.fsrsRepasar(t, g, d); r.push([g, t.prox]); d = t.prox; }
      return r;
    }""")
    fechas = [x[1] for x in serie]
    intervalos = [pag.evaluate("([a, b]) => Math.round((new Date(b) - new Date(a)) / 864e5)", [a, b])
                  for a, b in zip(["2026-12-10", *fechas[:-1]], fechas)]
    assert intervalos[0] < intervalos[1] < intervalos[2], intervalos
    assert intervalos[3] == 1, "fallar vuelve a mañana"


def test_validacion_de_entradas(pag):
    assert pag.evaluate("TUTOR.validar('calcular', {expresion: '1+1'})") is not None
    assert pag.evaluate("TUTOR.validar('programar_repaso', {tarjetas: [{concepto: 'x', area: 'marte', calificacion: 3, criterio: 'y'}]})") is not None
    assert pag.evaluate("TUTOR.validar('programar_repaso', {tarjetas: [{concepto: 'x', area: 'gen', calificacion: 5, criterio: 'y'}]})") is not None
    assert pag.evaluate("TUTOR.validar('guardar_bitacora', {tema: 'a', resumen: 'b', manana: 'c', fuentes: [{titulo: 't', url: 'javascript:alert(1)'}]})") is not None
    assert pag.evaluate("TUTOR.validar('calcular', {expresion: '1+1', que_calcula: 'dos'})") is None


def test_markdown_no_inyecta_html(pag):
    html = pag.evaluate("TUTOR.md('<img src=x onerror=alert(1)> **negrita** [enlace](javascript:alert(1))')")
    assert "<img" not in html and "<strong>negrita</strong>" in html and "href=\"javascript" not in html


def test_explicame_con_ia_va_al_tutor(pag):
    """Con clave, «Explícamelo con IA» abre el tutor con el ejercicio fallado, sin salir de la app."""
    pag.respuestas.append((200, sse([inicio("m1"), *texto(0, "Tu error fue de unidades."), *fin("end_turn")])))
    pag.evaluate("ir('inicio')")
    pag.click("#empezar")
    enun = pag.evaluate("INST.enun")
    if pag.evaluate("INST.tipo") == "calc":
        pag.fill("#valor", "1")
        pag.click("#fcalc button")
    else:
        pag.click(f'.opcion[data-i="{pag.evaluate("(INST.correcta + 1) % INST.opciones.length")}"]')
    pag.click("#ia")
    _esperar_fin(pag)
    assert pag.evaluate("vista") == "tutor"
    assert enun in pag.pedidos[0]["messages"][0]["content"]
    assert "Explícame este error" in pag.inner_text(".burbuja.yo")
    assert "Tu error fue de unidades" in pag.inner_text("#chat")


def _fallar_calculo(pag, item="g:ikmin"):
    pag.evaluate(f"E.sesion = {{ fecha:'2026-12-10', modo:'practica', area:null, cola:[{{ id:'{item}', seed:77 }}], i:0, ok:0, fallos:[] }}; ir('sesion')")
    pag.fill("#valor", "1")
    pag.click("#fcalc button")
    return pag.evaluate("INST")


def test_explicame_lleva_contexto_y_registra_bitacora(pag):
    pag.respuestas.append((200, sse([inicio("m1"), *texto(0, "Confundiste la resistencia de ida con la de ida y vuelta."), *fin("end_turn")])))
    inst = _fallar_calculo(pag)
    pag.click("#ia")
    _esperar_fin(pag)
    contenido = pag.pedidos[0]["messages"][0]["content"]
    assert inst["enun"] in contenido and "Cálculo verificado por la calculadora" in contenido
    assert "ítem g:ikmin" in contenido and "Mi respuesta: 1 A" in contenido and "herramienta calcular" in contenido
    assert pag.pedidos[0]["fallbacks"] == "default"
    b = pag.evaluate("E.bitacora[E.bitacora.length - 1]")
    assert b["origen"] == "explicame_ia" and b["cardId"] == "g:ikmin" and "ida y vuelta" in b["resumen"]
    assert pag.evaluate("E.fsrs['fallo-g-ikmin'].prox") == "2026-12-11"
    assert not pag.locator("#pendiente").count()
    assert "sk-ant" not in pag.evaluate("JSON.stringify(E)")


def test_explicame_con_api_caida_cae_al_respaldo_y_reintenta(pag):
    pag.respuestas.append((500, json.dumps({"type": "error", "error": {"type": "api_error", "message": "caído"}})))
    pag.respuestas.append((500, json.dumps({"type": "error", "error": {"type": "api_error", "message": "caído"}})))
    pag.respuestas.append((500, json.dumps({"type": "error", "error": {"type": "api_error", "message": "caído"}})))
    _fallar_calculo(pag, "g:strings")
    pag.click("#ia")
    pag.wait_for_selector("#pendiente", timeout=30000)
    assert "La API no respondió" in pag.inner_text("#pendiente")
    assert pag.evaluate("E.tutor.mensajes.length") == 0
    assert "Explícame" not in pag.evaluate("JSON.stringify(E.bitacora)")
    assert "Fallé este ejercicio" in pag.input_value("#msg")          # el borrador se conserva
    pag.respuestas.append((200, sse([inicio("m2"), *texto(0, "Ahora sí: divisor de corriente."), *fin("end_turn")])))
    pag.click("#preintentar")
    _esperar_fin(pag)
    assert "divisor de corriente" in pag.inner_text("#chat")
    assert pag.evaluate("E.bitacora[E.bitacora.length - 1].origen") == "explicame_ia"
    assert not pag.locator("#pendiente").count()


def test_simulador_de_ingles_va_al_tutor_con_el_protocolo(pag):
    pag.respuestas.append((200, sse([inicio("m1"), *texto(0, "COMMS LOOP: Control, this is Bus A. Stand by for switching order."), *fin("end_turn")])))
    pag.evaluate("ir('ingles')")
    pag.locator('details[data-nivel="L1"] summary').click()
    pag.locator('details[data-nivel="L1"] [data-e]').first.click()
    _esperar_fin(pag)
    pedido = pag.pedidos[0]
    assert pedido["messages"][0]["content"].startswith("ENGLISH OPS SIMULATOR — level L1")
    assert "ENGLISH OPS SIMULATOR" in pedido["system"] if isinstance(pedido["system"], str) else "ENGLISH OPS SIMULATOR" in json.dumps(pedido["system"])
    assert "Inglés L1" in pag.inner_text(".burbuja.yo") and "Stand by" in pag.inner_text("#chat")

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


def test_ids_unicos_en_todo_el_banco(pag):
    """Un id repetido hace que una pregunta pise a otra en POR_ID y en el progreso guardado."""
    assert pag.evaluate("TODOS.length") == pag.evaluate("new Set(TODOS.map(x => x.id)).size")
    assert pag.evaluate("Object.keys(POR_ID).length") == pag.evaluate("TODOS.length")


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
    texto = pag.evaluate("promptError(contextoItem(INST, INST.tipo === 'calc' ? '1' : (INST.correcta + 1) % INST.opciones.length, 'q:x'))")
    enun = pag.evaluate("INST.enun")
    assert enun in texto and "texto oficial" in texto


# ---------- ampliación: generación, protecciones, BESS y control ----------
NUEVOS = {
    "g:kvargen": "kvar", "g:derrht": "kW", "g:ttransf": "s", "g:ikmin": "A", "g:ajuste51": "A sec", "g:inrush": "A",
    "g:rtrip": "kWh", "g:strings": "A", "g:bessderat": "kW", "g:escala010": "u. ing.", "g:scanresp": "ms",
    "g:unidades": None,
}


def test_generadores_ampliados_rangos_unidades_e_invariantes(pag):
    """Muchas semillas: cada cifra sale de la fórmula del enunciado y respeta su física."""
    malos = pag.evaluate(r"""(nuevos) => {
      const m = [], num = s => leerNumero(s);
      for (const [id, unidad] of Object.entries(nuevos)) {
        if (!POR_ID[id]) { m.push('falta ' + id); continue; }
        for (let s = 1; s <= 300; s++) {
          const i = instancia({ id, seed: s * 104729 });
          if (unidad && i.unidad !== unidad) m.push('unidad ' + id + ' ' + i.unidad);
          if (!(i.resp > 0 && isFinite(i.resp))) m.push('valor ' + id);
          const n = (i.enun.match(/-?\d[\d\u202F]*(?:,\d+)?/g) || []).map(num);
          if (id === 'g:kvargen' && !(i.resp < n[0] * 0.8)) m.push('kvar > 0,75·P ' + id);
          if (id === 'g:derrht' && !(i.resp < n[0])) m.push('derrateo no reduce ' + id);
          if (id === 'g:bessderat' && !(i.resp < n[0] && i.resp > 0.6 * n[0])) m.push('derrateo BESS ' + id);
          if (id === 'g:strings' && !(i.resp > 0 && i.resp < n[0])) m.push('divisor ' + id);
          if (id === 'g:rtrip' && !(i.resp > n[0])) m.push('ida y vuelta ' + id);
          if (id === 'g:ikmin' && !(i.resp < 0.95 * 230 / 0.05 + 1)) m.push('Ik sobre el tope ' + id);
          if (id === 'g:scanresp' && !(Number.isInteger(i.resp))) m.push('ms enteros ' + id);
          if (!i.pasos.some(p => /=/.test(p))) m.push('pasos sin operación ' + id);
        }
      }
      return [...new Set(m)];
    }""", NUEVOS)
    assert not malos, malos


def test_valores_exactos_de_los_generadores(pag):
    """Comprueba la fórmula de cada bloque contra un cálculo independiente en Python."""
    import math
    for id_, seed in [("g:kvargen", 11), ("g:ikmin", 23), ("g:strings", 5), ("g:inrush", 9), ("g:escala010", 3)]:
        i = pag.evaluate("([id, s]) => instancia({ id, seed: s })", [id_, seed])
        n = [float(x.replace("\u202f", "").replace(",", ".")) for x in __import__("re").findall(r"-?\d[\d\u202f]*(?:,\d+)?", i["enun"])]
        if id_ == "g:kvargen":
            esperado = n[0] * math.tan(math.acos(n[1]))
        elif id_ == "g:ikmin":   # L, S, U0, Zs, c, rho
            L, S, U0, Zs, c, rho = n[0], n[1], n[2], n[3], n[4], n[5]
            esperado = c * U0 / (Zs + 2 * rho * L / S)
        elif id_ == "g:strings":
            I, R1, R2 = n[0], n[1], n[2]
            esperado = I * R2 / (R1 + R2)
        elif id_ == "g:inrush":
            S, V, k = n[0], n[1] * 1000, n[2]
            esperado = k * S * 1000 / (math.sqrt(3) * V)
        else:   # escala010: 0–10 V, 0..N, lo, hi, raw
            N, lo, hi, raw = n[3], n[4], n[5], n[6]
            esperado = lo + raw / N * (hi - lo)
        assert i["resp"] == pytest.approx(esperado, rel=1e-3), (id_, i["enun"])


def test_areas_nuevas_en_diagnostico_practica_y_proyectos(pag):
    ids = pag.evaluate("AREAS.map(a => a.id)")
    assert {"gen", "prot", "bess", "ctrl", "ingc", "inge"} <= set(ids)
    cuenta = pag.evaluate("Object.fromEntries(['gen','prot','bess','ctrl'].map(a => [a, TODOS.filter(x => x.area === a).length]))")
    assert cuenta["bess"] >= 12 and cuenta["ctrl"] >= 14, cuenta
    assert pag.evaluate("TUTOR.HERRAMIENTAS.find(h => h.name === 'programar_repaso').input_schema.properties.tarjetas.items.properties.area.enum").count("bess") == 1
    pag.click("#empezar")
    assert pag.evaluate("new Set(E.sesion.cola.map(c => POR_ID[c.id].area)).has('bess')")
    titulos = pag.evaluate("PROYECTOS.map(p => p.t)")
    assert any("BESS" in t for t in titulos) and any("PLC" in t for t in titulos)


def test_refuerzo_de_las_dos_areas_mas_debiles(pag):
    pag.evaluate("""() => {
      for (const a of AREAS) for (const x of TODOS.filter(t => t.area === a.id).slice(0, 3)) registrar(x.id, !['bess','ctrl'].includes(a.id), '2026-12-01');
      E.diag = '2026-12-01';
    }""")
    assert pag.evaluate("areasDebiles().slice(0, 2).sort()") == ["bess", "ctrl"]
    cola = pag.evaluate("armarSesion('2026-12-10', 'diaria').map(c => POR_ID[c.id].area)")
    assert cola.count("bess") >= 2 and cola.count("ctrl") >= 2, cola


def test_migracion_de_un_progreso_antiguo(pag):
    """Un respaldo de antes de BESS (con un ítem que ya no existe) carga sin perder nada."""
    viejo = {"v": 1, "items": {"g:bessaut": {"caja": 3, "prox": "2026-12-12", "aciertos": 3, "fallos": 0},
                               "q:p1": {"caja": 2, "prox": "2026-12-11", "aciertos": 2, "fallos": 1},
                               "q:borrado": {"caja": 1, "prox": "2026-12-01", "aciertos": 0, "fallos": 1}},
             "dias": {"2026-12-09": {"n": 10, "ok": 8, "completa": True}}, "errores": [], "proyectos": {},
             "ajustes": {"hora": "07:00", "n": 10}, "sesion": None, "diag": "2026-12-01"}
    import json as _json
    pag.evaluate("(s) => { localStorage.setItem('entreno-ie-v1', s); }", _json.dumps(viejo))
    pag.reload()
    pag.evaluate("RELOJ = new Date(2026, 11, 10, 9).getTime(); ir('inicio')")
    assert pag.evaluate("E.items['g:bessaut'].caja") == 3
    assert pag.evaluate("POR_ID['g:bessaut'].area") == "bess"
    assert pag.evaluate("dominio('bess')") > 0 and pag.evaluate("E.diag") == "2026-12-01"
    assert pag.evaluate("Array.isArray(E.bitacora) && typeof E.fsrs === 'object'")
    pag.click("#empezar")
    assert pag.evaluate("E.sesion.cola.every(c => POR_ID[c.id])")
    pag.evaluate("ir('progreso')")
    assert "BESS y almacenamiento" in pag.inner_text("#app")


def test_explicame_sin_clave_cae_al_respaldo(pag):
    """Sin clave: va al Tutor, deja la consulta lista para claude.ai y programa el repaso corto."""
    pag.evaluate("E.sesion = { fecha:'2026-12-10', modo:'practica', area:null, cola:[{ id:'g:ikmin', seed:77 }], i:0, ok:0, fallos:[] }; ir('sesion')")
    pag.fill("#valor", "1")
    pag.click("#fcalc button")
    enun = pag.evaluate("INST.enun")
    pag.click("#ia")
    pag.wait_for_selector("#pendiente")
    assert pag.evaluate("vista") == "tutor"
    assert "No hay clave" in pag.inner_text("#pendiente")
    href = pag.get_attribute("#pabrir", "href")
    assert href.startswith("https://claude.ai/new?q=") and "c%C3%A1lculo" in href.lower() or "verificado" in href.lower()
    assert enun[:40] in pag.evaluate("E.tutor.pendiente.texto")
    tarjeta = pag.evaluate("E.fsrs['fallo-g-ikmin']")
    assert tarjeta["prox"] == "2026-12-11" and tarjeta["origen"] == "explicame_ia" and tarjeta["area"] == "prot"
    assert not pag.locator("#preintentar").count()
    pag.click("#pdescartar")
    assert not pag.locator("#pendiente").count()


def test_cuaderno_de_errores_explica_con_ia(pag):
    pag.evaluate("E.errores.push({ fecha:'2026-12-09', id:'q:bs1', enun:'Pregunta de BESS', tuya:'Solo carga baterías', correcta:'Fija tensión y frecuencia' }); ir('practica')")
    pag.click("[data-err]")
    pag.wait_for_selector("#pendiente")
    texto = pag.evaluate("E.tutor.pendiente.texto")
    assert "Pregunta de BESS" in texto and "grid-forming" in texto   # trae la explicación del banco


def test_menu_ingles(pag):
    pag.click('#nav button[data-v="ingles"]')
    app = pag.inner_text("#app")
    assert "Inglés de conversación" in app and "ingeniería eléctrica y mecánica" in app
    niveles = pag.evaluate("NIVELES_ING.map(n => [n.id, n.escenas.length, n.tarjetas.length])")
    assert [n[0] for n in niveles] == ["L1", "L2", "L3", "L4", "L5"]
    assert all(e >= 1 and c >= 4 for _, e, c in niveles), niveles
    # cada tarjeta trae registro de campo con acento marcado, registro ejecutivo y sentido en español
    malas = pag.evaluate("NIVELES_ING.flatMap(n => n.tarjetas).filter(c => !/\\b[A-Z]{3,}\\b/.test(c.campo) || !c.ejec || !c.es).map(c => c.campo)")
    assert not malas, malas
    assert pag.locator("[data-e]").count() == pag.evaluate("ESCENAS_ING.length") >= 9
    assert pag.locator("table.pares tr").count() >= 8


def test_voz_lee_sin_marcas_de_prosodia(pag):
    assert pag.evaluate("textoVoz('Breaker 52-F3 is OPEN, RACKED‿OUT, LOCKED‿and TAGGED.')") == "Breaker 52-F3 is open, racked out, locked and tagged."
    assert pag.evaluate("textoVoz(\"What's the SCCR‿of this PANEL, in kA?\")") == "What's the SCCR of this panel, in kA?"
    assert pag.evaluate("textoVoz('NEGATIVE. HOLD. Do NOT CLOSE 52-F3.')") == "Negative. Hold. Do not close 52-F3."
    assert pag.evaluate("textoVoz('We NEED a TWO-HOUR SHUTDOWN‿on SUNDAY.')") == "We need a two-hour shutdown on Sunday."
    pag.click('#nav button[data-v="ingles"]')
    pag.evaluate("window.dichas = []; Object.defineProperty(window, 'speechSynthesis', { configurable:true, value:{ cancel(){}, getVoices(){ return []; }, speak(u){ dichas.push([u.text, u.lang, u.rate]); } } })")
    pag.locator('details[data-nivel="L1"] summary').click()
    pag.click('[data-h="0:0:l"]')
    pag.click('[data-h="0:0:e"]')
    dichas = pag.evaluate("dichas")
    assert dichas[0][:2] == ["Open breaker 52-F3 on BUS A. Read back.", "en-US"] or dichas[0][0] == "Open breaker 52-F3 on bus A. Read back."
    assert dichas[0][2] == pytest.approx(0.7) and dichas[1][0].startswith("Please open breaker 52-F3")


def test_protocolo_del_simulador(pag):
    texto = pag.evaluate("promptIngles(ESCENAS_ING.find(e => e.nivel === 'L3'))")
    for clave in ["ENGLISH OPS SIMULATOR", "COMMS LOOP", "TELEMETRY & DIAGNOSTIC", "THREE-WAY CHECK", "SAFETY/SPEC HAZARD",
                  "[NATIVE-LEVEL]", "Version A — Field/Radio", "Version B — Executive/Email", "Why (ES)",
                  "[VERIFY IN STANDARD / DATASHEET / FIELD]", "fsrs_cards", "mastery_gate", "programar_repaso", "guardar_bitacora",
                  "isolation/insulation", '"level":"L3"', 'area = "inge"']:
        assert clave in texto, clave
    assert 'area = "ingc"' in pag.evaluate("promptIngles(ESCENAS_ING.find(e => e.nivel === 'L5'))")


def test_trampas_awg_y_kcmil(pag):
    import math
    vistos = set()
    for s in range(1, 400):
        i = pag.evaluate("(s) => instancia({ id:'g:unidades', seed:s })", s * 31)
        if "AWG copper" in i["enun"]:
            nom = i["enun"].split('"')[1].split()[0]
            n = 1 - int(nom.split("/")[0]) if "/" in nom else int(nom)
            d = 0.127 * 92 ** ((36 - n) / 39)
            assert i["resp"] == pytest.approx(math.pi / 4 * d * d, rel=1e-9) and i["unidad"] == "mm²"
            vistos.add("awg")
        elif "kcmil" in i["enun"]:
            k = int(i["enun"].split('"')[1].split()[0])
            assert i["resp"] == pytest.approx(k * 0.506707, rel=1e-9)
            vistos.add("kcmil")
    assert vistos == {"awg", "kcmil"}
    cuatro_ceros = pag.evaluate("(() => { for (let s = 1; s < 5000; s++) { const i = instancia({ id:'g:unidades', seed:s }); if (i.enun.includes('\"4/0 AWG')) return i.resp; } })()")
    assert cuatro_ceros == pytest.approx(107.2, abs=0.1)

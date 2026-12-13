"""Actualidad diaria: lectura de canales RSS/Atom/RDF, clasificación y fusión.

Sin red: los canales son textos fijos y `traer` es una función falsa.
"""
import importlib.util
import json
from datetime import datetime, timezone
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("actualidad", RAIZ / "herramientas" / "actualidad.py")
A = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(A)

AHORA = datetime(2026, 12, 10, 12, 0, tzinfo=timezone.utc)

RSS = """<?xml version="1.0"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel><title>Revista</title>
<item><title>Grid-forming inverters &amp; fault ride-through</title>
<link>https://ejemplo.org/a1</link><pubDate>Tue, 08 Dec 2026 09:30:00 GMT</pubDate>
<description>&lt;p&gt;Protection of &lt;b&gt;microgrids&lt;/b&gt; with grid-forming inverters.&lt;/p&gt;</description></item>
<item><title>Enlace peligroso</title><link>javascript:alert(1)</link></item>
<item><title>Subestación en Arequipa entra en servicio</title><link>https://ejemplo.org/a2</link>
<pubDate>Wed, 09 Dec 2026 15:00:00 -0500</pubDate>
<content:encoded><![CDATA[<p>El COES aprobó la puesta en servicio.</p>]]></content:encoded></item>
</channel></rss>"""

ATOM = """<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<entry><title type="html">Transformer &lt;i&gt;partial discharge&lt;/i&gt; diagnosis</title>
<link rel="related" href="https://otro.org/x"/><link rel="alternate" href="https://ejemplo.org/b1"/>
<updated>2026-12-07T10:00:00Z</updated><summary>Deep learning for transformer testing.</summary></entry>
</feed>"""

RDF = """<?xml version="1.0"?>
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/"
 xmlns:dc="http://purl.org/dc/elements/1.1/">
<item rdf:about="https://arxiv.org/abs/2612.00001"><title>Frequency stability of low-inertia power systems</title>
<link>https://arxiv.org/abs/2612.00001</link><dc:date>2026-12-09</dc:date>
<description>We study inertia.</description></item>
</rdf:RDF>"""


def test_rss_texto_plano_fechas_y_enlaces_seguros():
    arts = A.parsear(RSS)
    assert [a["url"] for a in arts] == ["https://ejemplo.org/a1", "https://ejemplo.org/a2"]
    a1, a2 = arts
    assert a1["titulo"] == "Grid-forming inverters & fault ride-through"
    assert a1["resumen"] == "Protection of microgrids with grid-forming inverters."
    assert a1["fecha"] == "2026-12-08T09:30:00Z"
    assert a2["fecha"] == "2026-12-09T20:00:00Z"
    assert a2["resumen"] == "El COES aprobó la puesta en servicio."


def test_atom_y_rdf():
    (b,) = A.parsear(ATOM)
    assert b["url"] == "https://ejemplo.org/b1"
    assert b["titulo"] == "Transformer partial discharge diagnosis"
    assert b["fecha"] == "2026-12-07T10:00:00Z"
    (c,) = A.parsear(RDF)
    assert c["url"] == "https://arxiv.org/abs/2612.00001"
    assert c["fecha"] == "2026-12-09T00:00:00Z"


def test_rechaza_entidades():
    bomba = '<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaa">]><rss><channel><item><title>&a;</title></item></channel></rss>'
    with pytest.raises(ValueError):
        A.parsear(bomba)


def test_clasificar():
    areas, peru = A.clasificar("Protection of microgrids with grid-forming inverters")
    assert "prot" in areas and "gen" in areas and not peru
    areas, peru = A.clasificar("Subestación en Arequipa: el COES aprobó la puesta en servicio")
    assert peru and "pru" in areas
    areas, _ = A.clasificar("Machine learning for data-driven forecasting")
    assert "ia" in areas and "maq" not in areas
    areas, _ = A.clasificar("Arc flash hazard and NFPA 70E electrical safety programs")
    assert "seg" in areas
    assert A.clasificar("Background on usage and passage")[0] == []


def test_noticias_fuera_de_tema_y_peru_por_palabra_completa():
    assert not A.clasificar("Grenergy advance GWh-scale solar-plus-storage, super project")[1]
    assert A.clasificar("Perú aprueba el reglamento de generación distribuida")[1]
    assert "gen" in A.clasificar("The AP1000 is ready: nuclear developers")[0]
    gas = {"titulo": "Repsol ultima un acuerdo para explotar un yacimiento", "resumen": ""}
    assert not A.es_del_tema(gas, "noticia") and A.es_del_tema(gas, "investigacion")


def test_elsevier_fecha_en_el_texto_y_relleno_de_ieee():
    rss = """<rss><channel><item><title>Adaptive relaying</title><link>https://www.sciencedirect.com/x</link>
    <description>&lt;p&gt;Publication date: 1 March 2027&lt;/p&gt;&lt;p&gt;Source: EPSR, Volume 252&lt;/p&gt;&lt;p&gt;Available online 9 December 2026&lt;/p&gt;</description></item>
    <item><title>Fault location</title><link>https://www.sciencedirect.com/y</link><description>Publication date: 5 November 2026</description></item>
    <item><title>Table of Contents</title><link>https://ieeexplore.ieee.org/1</link></item>
    <item><title>IEEE Transactions on Power Delivery Information for Authors</title><link>https://ieeexplore.ieee.org/2</link></item>
    <item><title>IEEE Power &amp; Energy Society Information</title><link>https://ieeexplore.ieee.org/3</link></item>
    <item><title>2026 Index IEEE Power and Energy Magazine</title><link>https://ieeexplore.ieee.org/4</link></item>
    <item><title>Information theory for grid state estimation</title><link>https://ieeexplore.ieee.org/5</link></item>
    </channel></rss>"""
    arts = A.parsear(rss)
    assert [a["titulo"] for a in arts] == ["Adaptive relaying", "Fault location", "Information theory for grid state estimation"]
    assert arts[0]["fecha"] == "2026-12-09T00:00:00Z" and arts[1]["fecha"] == "2026-11-05T00:00:00Z"


def test_resumen_recortado():
    t = A.texto_plano("palabra " * 100, 50)
    assert len(t) <= 51 and t.endswith("…")


def test_actualizar_una_fuente_rota_no_tumba_las_demas_y_filtra():
    fuentes = [
        {"id": "r", "nombre": "R", "tipo": "investigacion", "url": "https://r/rss", "sitio": "https://r"},
        {"id": "n", "nombre": "N", "tipo": "noticia", "idioma": "es", "url": "https://n/rss",
         "sitio": "javascript:mal", "filtro": ["subestación"]},
        {"id": "x", "nombre": "X", "tipo": "noticia", "url": "https://x/rss", "sitio": "https://x"},
        {"id": "y", "nombre": "Y", "tipo": "investigacion", "url": "https://y/viejo", "sitio": "https://y",
         "alternativas": ["https://y/roto", "https://y/rss"]},
    ]

    def traer(url):
        if url == "https://x/rss":
            raise OSError("sin respuesta")
        if url == "https://y/viejo":
            raise OSError("404")
        if url == "https://y/roto":   # responde, pero vacío: se pasa a la siguiente
            return b"<rss><channel><title>t</title></channel></rss>"
        return {"https://r/rss": ATOM, "https://n/rss": RSS, "https://y/rss": RDF}[url].encode()

    d = A.actualizar(fuentes, None, traer=traer, ahora=AHORA)
    est = {f["id"]: f for f in d["fuentes"]}
    assert est["r"]["ok"] and est["r"]["n"] == 1
    assert est["n"]["ok"] and est["n"]["n"] == 1  # el filtro deja solo la subestación
    assert est["n"]["sitio"] == ""
    assert not est["x"]["ok"] and "sin respuesta" in est["x"]["error"]
    assert est["y"]["ok"] and est["y"]["canal"] == "https://y/rss" and est["r"]["canal"] == ""
    titulos = [a["titulo"] for a in d["items"] if a["fuente"] != "y"]
    # la revista cuenta desde que está en el canal (hoy), la noticia por su fecha (ayer)
    assert titulos == ["Transformer partial discharge diagnosis", "Subestación en Arequipa entra en servicio"]
    sub = next(a for a in d["items"] if a["tipo"] == "noticia")
    assert sub["peru"] and sub["tipo"] == "noticia" and sub["idioma"] == "es"
    json.dumps(d)  # serializable


def test_fusion_conserva_visto_descarta_viejo_y_aplica_topes(monkeypatch):
    previos = [
        {"id": "v", "titulo": "viejo", "url": "https://v", "fuente": "f", "fecha": "2026-10-01T00:00:00Z", "visto": "2026-10-01T00:00:00Z"},
        {"id": "k", "titulo": "k", "url": "https://k", "fuente": "f", "fecha": "2026-12-05T00:00:00Z", "visto": "2026-12-05T01:00:00Z"},
    ]
    nuevos = [{"id": "k", "titulo": "k2", "url": "https://k", "fuente": "f", "fecha": "2026-12-05T00:00:00Z", "visto": "2026-12-10T12:00:00Z"}]
    out = A.fusionar(previos, nuevos, AHORA)
    assert [a["id"] for a in out] == ["k"]
    assert out[0]["titulo"] == "k2" and out[0]["visto"] == "2026-12-05T01:00:00Z"

    monkeypatch.setattr(A, "POR_FUENTE", 3)
    monkeypatch.setitem(A.TOPE_TIPO, "noticia", 250)
    muchos = [{"id": str(i), "titulo": str(i), "url": f"https://u/{i}", "fuente": "f",
               "fecha": f"2026-12-0{i + 1}T00:00:00Z", "visto": ""} for i in range(6)]
    out = A.fusionar([], muchos, AHORA)
    assert [a["id"] for a in out] == ["5", "4", "3"]


def test_fecha_futura_no_se_acepta():
    rss = RSS.replace("Tue, 08 Dec 2026 09:30:00 GMT", "Tue, 08 Dec 2099 09:30:00 GMT")
    f = [{"id": "r", "nombre": "R", "tipo": "noticia", "url": "u"}]
    d = A.actualizar(f, None, traer=lambda u: rss.encode(), ahora=AHORA)
    item = next(a for a in d["items"] if a["url"].endswith("a1"))
    assert item["fecha"] == ""


def test_archivos_del_repo_validos():
    fuentes = json.loads((RAIZ / "herramientas" / "fuentes-actualidad.json").read_text(encoding="utf-8"))["fuentes"]
    ids = [f["id"] for f in fuentes]
    assert len(ids) == len(set(ids)) >= 10
    for f in fuentes:
        assert f["tipo"] in ("investigacion", "noticia")
        assert A.url_segura(f["url"]) and A.url_segura(f["sitio"])
        assert all(A.url_segura(u) for u in f.get("alternativas", []))
    assert sum(f["tipo"] == "investigacion" for f in fuentes) >= 5
    datos = json.loads((RAIZ / "docs" / "entreno" / "actualidad.json").read_text(encoding="utf-8"))
    assert {"generado", "fuentes", "items"} <= set(datos)
    for a in datos["items"]:
        assert A.url_segura(a["url"])


# ---------------------------------------------------------------- acceso abierto
def _item(**k):
    base = {"id": "i", "titulo": "Adaptive protection of inverter-dominated feeders", "url": "https://www.sciencedirect.com/science/article/pii/S1",
            "fuente": "epsr", "tipo": "investigacion", "fecha": "", "visto": "2026-12-10T00:00:00Z",
            "resumen": "Publication date: May 2027 Source: EPSR Author(s): A. B.", "areas": [], "peru": False, "doi": ""}
    return {**base, **k}


OPENALEX_ABIERTO = {
    "title": "Adaptive protection of inverter-dominated feeders", "doi": "https://doi.org/10.1016/j.epsr.2026.1",
    "abstract_inverted_index": {"We": [0], "propose": [1], "adaptive": [2], "relay": [3], "settings.": [4]},
    "open_access": {"is_oa": True, "oa_status": "green", "oa_url": "https://repo.uni.edu/landing"},
    "best_oa_location": {"pdf_url": "https://repo.uni.edu/paper.pdf", "landing_page_url": "https://repo.uni.edu/landing"},
}


def test_doi_y_resumen_invertido():
    assert A.doi_de("https://ietresearch.onlinelibrary.wiley.com/doi/10.1049/gtd2.70516?af=R") == "10.1049/gtd2.70516"
    assert A.doi_de("sin doi") == ""
    assert A.abstract_de({"b": [1], "a": [0], "c": [2, 3]}) == "a b c c"
    assert A.mismo_titulo("Adaptive Protection: of Feeders", "adaptive protection of feeders")
    assert not A.mismo_titulo("Adaptive protection of feeders", "Battery degradation models")


def test_enriquecer_da_pdf_verificado_y_resumen_real():
    probados = []
    def probar(u):
        probados.append(u)
        return 200 if u.endswith("landing") else 404     # el PDF no abre; la página del repositorio sí
    it = A.enriquecer(_item(), consultar=lambda x: OPENALEX_ABIERTO, probar=probar)
    assert it["acceso"] == "abierto" and it["oa_url"] == "https://repo.uni.edu/landing" and it["oa_tipo"] == "green"
    assert probados == ["https://repo.uni.edu/paper.pdf", "https://repo.uni.edu/landing"]
    assert it["resumen"] == "We propose adaptive relay settings." and it["abstract"] == it["resumen"]
    assert "prot" in it["areas"] and it["doi"] == "10.1016/j.epsr.2026.1"


def test_enriquecer_de_pago_reintentos_y_arxiv():
    cerrado = {**OPENALEX_ABIERTO, "open_access": {"is_oa": False}, "best_oa_location": None}
    assert A.enriquecer(_item(), consultar=lambda x: cerrado, probar=lambda u: 200)["acceso"] == "pago"
    # sin indexar todavía: se reintenta, y tras varios días se da por de pago
    it = A.enriquecer(_item(), consultar=lambda x: None, probar=lambda u: 200)
    assert "acceso" not in it and it["oa_intentos"] == 1
    it = A.enriquecer({**it, "oa_intentos": A.REINTENTOS_OA - 1}, consultar=lambda x: None, probar=lambda u: 200)
    assert it["acceso"] == "pago"
    ax = A.enriquecer(_item(url="https://arxiv.org/abs/2612.1"), consultar=None, probar=None)
    assert ax["oa_url"] == "https://arxiv.org/pdf/2612.1" and ax["acceso"] == "abierto"
    noticia = _item(tipo="noticia")
    assert A.enriquecer(noticia, consultar=None, probar=None) is noticia
    # un enlace inseguro de OpenAlex no se usa
    malo = {**OPENALEX_ABIERTO, "best_oa_location": {"pdf_url": "javascript:alert(1)"}, "open_access": {"is_oa": True}}
    assert A.enriquecer(_item(), consultar=lambda x: malo, probar=lambda u: 200)["acceso"] == "pago"


def test_consultar_openalex_por_doi_y_por_titulo():
    pedidos = []
    def traer(url):
        pedidos.append(url)
        if "/doi:" in url:
            return {"title": "Otro artículo distinto"}
        return {"results": [{"title": "Nada que ver"}, OPENALEX_ABIERTO]}
    w = A.consultar_openalex(_item(doi="10.1016/j.epsr.2026.1"), traer=traer)
    assert w is OPENALEX_ABIERTO
    assert pedidos[0] == "https://api.openalex.org/works/doi:10.1016/j.epsr.2026.1"
    assert pedidos[1].startswith("https://api.openalex.org/works?search=Adaptive%20protection")


def test_la_fusion_conserva_lo_enriquecido():
    viejo = A.enriquecer(_item(), consultar=lambda x: OPENALEX_ABIERTO, probar=lambda u: 200)
    nuevo = _item(visto="2026-12-11T00:00:00Z")          # el canal lo vuelve a traer al día siguiente
    (a,) = A.fusionar([viejo], [nuevo], AHORA)
    assert a["acceso"] == "abierto" and a["oa_url"] and a["abstract"]
    assert a["resumen"] == "We propose adaptive relay settings."
    assert a["visto"] == "2026-12-10T00:00:00Z"


def test_revista_con_fecha_vieja_sigue_mientras_este_en_el_canal():
    revista = _item(id="r", fecha="2026-06-01T00:00:00Z", visto="2026-12-09T00:00:00Z")
    noticia = _item(id="n", tipo="noticia", fecha="2026-06-01T00:00:00Z", visto="2026-12-09T00:00:00Z")
    assert [a["id"] for a in A.fusionar([], [revista, noticia], AHORA)] == ["r"]


def test_editor_que_bloquea_robots_y_topes_por_tipo(monkeypatch):
    gold = {**OPENALEX_ABIERTO, "open_access": {"is_oa": True, "oa_status": "gold"},
            "best_oa_location": {"pdf_url": "https://wiley.com/x.pdf", "landing_page_url": "https://doi.org/10.1049/x"}}
    it = A.enriquecer(_item(), consultar=lambda x: gold, probar=lambda u: 403)
    assert it["acceso"] == "abierto" and it["oa_url"] == "https://doi.org/10.1049/x"
    verde = {**gold, "open_access": {"is_oa": True, "oa_status": "green"}}
    assert A.enriquecer(_item(), consultar=lambda x: verde, probar=lambda u: 403)["acceso"] == "pago"
    assert A.enriquecer(_item(), consultar=lambda x: gold, probar=lambda u: 404)["acceso"] == "pago"
    monkeypatch.setitem(A.TOPE_TIPO, "investigacion", 2)
    monkeypatch.setattr(A, "POR_FUENTE", 99)
    revistas = [_item(id=f"r{i}", fuente=f"f{i}", visto=f"2026-12-10T0{i}:00:00Z") for i in range(5)]
    noticias = [_item(id=f"n{i}", tipo="noticia", fuente=f"g{i}", fecha="2026-12-01T00:00:00Z") for i in range(3)]
    out = A.fusionar([], revistas + noticias, AHORA)
    assert [a["id"] for a in out] == ["r4", "r3", "n0", "n1", "n2"]


def test_openalex_saturado_se_reintenta(monkeypatch):
    import urllib.error
    llamadas = []
    def traer(url):
        llamadas.append(url)
        if len(llamadas) < 3:
            raise urllib.error.HTTPError(url, 429, "Too Many Requests", {"Retry-After": "0"}, None)
        return b'{"ok": 1}'
    monkeypatch.setattr(A, "traer_url", traer)
    monkeypatch.setattr(A.time, "sleep", lambda s: None)
    assert A.traer_json("https://api.openalex.org/works?search=x") == {"ok": 1} and len(llamadas) == 3


def test_enriquecer_todos_por_lote_de_doi_y_con_plazo():
    con_doi = _item(id="a", doi="10.1016/j.epsr.2026.1")
    sin_doi = _item(id="b", titulo="Battery degradation under fast charging")
    noticia = _item(id="c", tipo="noticia")
    pedidos = []
    def traer(url):
        pedidos.append(url)
        if "filter=doi:" in url:
            return {"results": [OPENALEX_ABIERTO]}
        return {"results": [{**OPENALEX_ABIERTO, "title": "Battery degradation under fast charging",
                             "doi": None, "open_access": {"is_oa": False}}]}
    out = A.enriquecer_todos([con_doi, sin_doi, noticia], probar=lambda u: 200, traer=traer, extra=None)
    assert [a.get("acceso") for a in out] == ["abierto", "pago", None]
    assert sum("filter=doi:" in u for u in pedidos) == 1 and sum("search=" in u for u in pedidos) == 1
    # sin tiempo: nada se consulta y todo queda pendiente para mañana
    t = iter([0, 100, 100, 100, 100, 100, 100])
    out = A.enriquecer_todos([sin_doi], probar=lambda u: 200, traer=traer, plazo=10, reloj=lambda: next(t), extra=None)
    assert "acceso" not in out[0]


def test_fusion_reclasifica_con_el_abstract():
    ahora = datetime(2026, 12, 13, tzinfo=timezone.utc)
    viejo = {"id": "x", "titulo": "Field study", "url": "https://e.org/x", "fuente": "epsr", "tipo": "investigacion",
             "fecha": "", "visto": "2026-12-10T00:00:00Z", "resumen": "r", "areas": ["pru"],
             "abstract": "Arc flash incident energy and NFPA 70E electrical safety in mines."}
    sal = A.fusionar([viejo], [], ahora)
    assert "seg" in sal[0]["areas"]

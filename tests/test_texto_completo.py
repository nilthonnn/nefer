"""Texto completo legal (herramientas/texto_completo.py), sin red.

- Junta las copias abiertas de OpenAlex (editor, repositorio, preprint),
  Semantic Scholar y arXiv, sin repetir, y ordena: lo que abre primero, la
  versión publicada antes que el manuscrito aceptado y el preprint.
- Un enlace que no abre (404) se descarta; uno que solo bloquea robots queda
  marcado para abrirlo en el navegador.
- Nunca ofrece bibliotecas sombra aunque un catálogo las devolviera.
- Sin versión abierta, da los buscadores (incluido ALICIA de CONCYTEC) y el
  correo para pedírselo al autor de contacto.
- Una fuente caída no detiene a las demás.
- La recolección diaria usa Semantic Scholar y arXiv cuando OpenAlex no
  conoce copia abierta.
"""
import importlib.util
import sys
import urllib.error
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "herramientas"))
import actualidad as A  # noqa: E402
import texto_completo as T  # noqa: E402

TITULO = "Adaptive protection of inverter-dominated feeders"
DOI = "10.1109/tpwrd.2026.1234567"

OPENALEX = {
    "title": TITULO, "doi": "https://doi.org/" + DOI, "publication_year": 2026,
    "primary_location": {"source": {"display_name": "IEEE Transactions on Power Delivery"}},
    "authorships": [{"author": {"display_name": "Ana María Quispe"}, "is_corresponding": False},
                    {"author": {"display_name": "John Smith"}, "is_corresponding": True}],
    "open_access": {"is_oa": True, "oa_status": "green"},
    "locations": [
        {"is_oa": False, "landing_page_url": "https://ieeexplore.ieee.org/document/1", "version": "publishedVersion"},
        {"is_oa": True, "pdf_url": "https://repo.uni.edu/aam.pdf", "landing_page_url": "https://repo.uni.edu/item/9",
         "version": "acceptedVersion", "license": "cc-by", "source": {"display_name": "Repositorio UNI"}},
        {"is_oa": True, "pdf_url": "https://sci-hub.se/10.1109/x", "version": "publishedVersion"},
        {"is_oa": True, "landing_page_url": "https://roto.edu/404", "version": "publishedVersion"},
    ],
}
S2 = {"title": TITULO, "openAccessPdf": {"url": "https://repo.uni.edu/aam.pdf"}, "externalIds": {"ArXiv": "2612.00042"}}


def traer_falso(pedidos, s2=S2, oa=OPENALEX):
    def traer(url):
        pedidos.append(url)
        if url.startswith(A.OPENALEX):
            if oa is None:
                raise urllib.error.HTTPError(url, 503, "caído", {}, None)
            return oa if "/doi:" in url else {"results": [oa]}
        if url.startswith(T.S2):
            return s2
        raise AssertionError("no debería consultar " + url)
    return traer


def probar(url):
    return {"https://roto.edu/404": 404, "https://repo.uni.edu/item/9": 403}.get(url, 200)


def test_junta_ordena_y_descarta():
    pedidos = []
    r = T.buscar(doi=DOI, traer=traer_falso(pedidos), traer_texto=lambda u: b"", probar=probar,
                 correo_unpaywall="", clave_core="")
    urls = [v["url"] for v in r["versiones"]]
    assert "https://arxiv.org/pdf/2612.00042" in urls                  # el arXiv que conoce Semantic Scholar
    assert not any("sci-hub" in u for u in urls)                         # nunca bibliotecas sombra
    assert "https://roto.edu/404" not in urls                            # no abre: fuera
    assert "https://ieeexplore.ieee.org/document/1" not in urls          # no es copia abierta
    assert urls.count("https://repo.uni.edu/aam.pdf") == 1               # sin repetir
    assert urls[0] == "https://repo.uni.edu/aam.pdf"                     # abre, y es manuscrito aceptado (antes que el preprint)
    assert urls.index("https://repo.uni.edu/aam.pdf") < urls.index("https://arxiv.org/pdf/2612.00042")
    bloqueado = next(v for v in r["versiones"] if v["url"] == "https://repo.uni.edu/item/9")
    assert bloqueado["abre"] is None and urls[-1] == bloqueado["url"]    # al final, para abrir en el navegador
    a = r["articulo"]
    assert a["titulo"] == TITULO and a["revista"] == "IEEE Transactions on Power Delivery" and a["autor_contacto"] == "John Smith"
    assert r["correo_al_autor"] is None                                   # hay versión que abre: no hace falta pedirlo
    assert any("alicia.concytec.gob.pe" in e["url"] for e in r["buscar_a_mano"])
    texto = T.informe(r)
    assert "manuscrito aceptado" in texto and "Repositorio UNI" in texto and "sci-hub" not in texto.lower()


def test_sin_version_abierta_da_el_correo_al_autor():
    cerrado = {**OPENALEX, "locations": [OPENALEX["locations"][0]], "open_access": {"is_oa": False}}
    arxiv_vacio = b'<feed xmlns="http://www.w3.org/2005/Atom"></feed>'
    r = T.buscar(titulo=TITULO, traer=traer_falso([], s2={"data": []}, oa=cerrado), traer_texto=lambda u: arxiv_vacio,
                 probar=probar, correo_unpaywall="", clave_core="")
    assert r["versiones"] == []
    c = r["correo_al_autor"]
    assert c["cuerpo"].startswith("Dear Dr. Smith,") and DOI in c["cuerpo"] and TITULO in c["asunto"]
    assert "Pídeselo al autor" in T.informe(r)


def test_arxiv_por_titulo_y_fuente_caida():
    atom = f"""<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>{TITULO}</title>
      <id>http://arxiv.org/abs/2612.00077v2</id><link href="http://arxiv.org/abs/2612.00077v2" rel="alternate"/>
      <updated>2026-12-01T00:00:00Z</updated></entry></feed>""".encode()
    pedidos = []
    r = T.buscar(titulo=TITULO, traer=traer_falso(pedidos, s2={"data": []}, oa=None), traer_texto=lambda u: atom,
                 probar=lambda u: 200, correo_unpaywall="", clave_core="")
    assert [v["url"] for v in r["versiones"]] == ["https://arxiv.org/pdf/2612.00077v2"]
    assert any(e.startswith("OpenAlex") for e in r["errores"])          # OpenAlex caído, el resto siguió


def test_unpaywall_y_core_solo_con_credenciales_propias():
    pedidos = []
    T.buscar(doi=DOI, traer=traer_falso(pedidos), traer_texto=lambda u: b"", probar=lambda u: 200,
             correo_unpaywall="", clave_core="")
    assert not any("unpaywall" in u or "core.ac.uk" in u for u in pedidos)


def test_la_recoleccion_diaria_usa_semantic_scholar_y_arxiv():
    item = {"id": "i", "titulo": TITULO, "url": "https://ieeexplore.ieee.org/document/1", "fuente": "ieee-tpwrd",
            "tipo": "investigacion", "fecha": "", "visto": "2026-12-10T00:00:00Z", "resumen": "", "areas": [], "doi": DOI}
    cerrado = {**OPENALEX, "open_access": {"is_oa": False}, "best_oa_location": None}
    extra = lambda it: T.versiones_extra(it["doi"], it["titulo"], traer_falso([]), lambda u: b"")
    r = A.enriquecer(item, consultar=lambda x: cerrado, probar=lambda u: 200, extra=extra)
    assert r["acceso"] == "abierto" and r["oa_url"] == "https://repo.uni.edu/aam.pdf"
    r = A.enriquecer(item, consultar=lambda x: cerrado, probar=lambda u: 404, extra=extra)
    assert r["acceso"] == "pago"                                          # nada abre: de pago


def test_el_skill_existe_y_prohibe_bibliotecas_sombra():
    skill = (RAIZ / ".claude" / "skills" / "texto-completo-legal" / "SKILL.md").read_text(encoding="utf-8")
    assert skill.startswith("---\nname: texto-completo-legal\n")
    for prohibido in ("Sci-Hub", "LibGen", "Anna's Archive", "Z-Library"):
        assert prohibido in skill
    assert "herramientas/texto_completo.py" in skill


def test_arxiv_respeta_su_ritmo_y_reintenta():
    llamadas, dormidas = [], []
    def traer(url):
        llamadas.append(url)
        if len(llamadas) == 1:
            raise urllib.error.HTTPError(url, 429, "Too Many Requests", {}, None)
        return b"ok"
    assert T.traer_arxiv("https://export.arxiv.org/api/query?x", traer, dormir=dormidas.append) == b"ok"
    assert len(llamadas) == 2 and any(d >= 5 for d in dormidas)

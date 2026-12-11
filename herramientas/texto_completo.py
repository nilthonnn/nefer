#!/usr/bin/env python3
"""Texto completo legal: dónde leer gratis un artículo científico sin saltarse
a nadie.

Busca versiones gratuitas y legales de un artículo (por DOI o por título) en
catálogos abiertos, comprueba que el enlace abre y, si no hay ninguna, deja
los caminos que quedan: buscadores, repositorios peruanos y un correo para
pedírselo al autor.

    python herramientas/texto_completo.py --doi 10.1109/TPWRS.2026.3705983
    python herramientas/texto_completo.py --titulo "Adaptive protection of microgrids"
    python herramientas/texto_completo.py --doi ... --json

Fuentes (todas legales):
- OpenAlex: todas las copias abiertas que conoce (editor, repositorios, preprints).
- Semantic Scholar: su PDF abierto y el identificador de arXiv.
- arXiv: preprints, por título.
- Unpaywall (si defines UNPAYWALL_EMAIL) y CORE (si defines CORE_API_KEY).

Nunca usa bibliotecas sombra (Sci-Hub, LibGen, Anna's Archive, Z-Library ni
similares), ni proxies o credenciales ajenas para saltar un muro de pago.
Solo biblioteca estándar.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import actualidad as A  # noqa: E402  (mismo cliente HTTP, ritmo y verificación de enlaces)

S2 = "https://api.semanticscholar.org/graph/v1/paper"
ARXIV = "https://export.arxiv.org/api/query"
UNPAYWALL = "https://api.unpaywall.org/v2"
CORE = "https://api.core.ac.uk/v3/search/works"

# arXiv pide no más de una consulta cada 3 segundos; si no, responde 429.
_ARXIV_TURNO = threading.Lock()
_ARXIV_ULTIMA = [0.0]


def traer_arxiv(url: str, traer=None, intentos: int = 3, dormir=time.sleep) -> bytes:
    traer = traer or A.traer_url
    for i in range(intentos):
        with _ARXIV_TURNO:
            espera = _ARXIV_ULTIMA[0] + 3.1 - time.monotonic()
            if espera > 0:
                dormir(espera)
            _ARXIV_ULTIMA[0] = time.monotonic()
            try:
                return traer(url)
            except urllib.error.HTTPError as ex:
                if ex.code not in (429, 503) or i == intentos - 1:
                    raise
                dormir(5.0 * (i + 1))
    raise RuntimeError("inalcanzable")


# Dominios que no se ofrecen nunca, aunque un catálogo los devolviera.
PROHIBIDOS = re.compile(r"sci-hub|scihub|libgen|library\.lol|annas-archive|z-lib|zlibrary|singlelogin|booksc\.", re.I)

ORDEN_VERSION = {"publicada": 0, "aceptada": 1, "preprint": 2, "desconocida": 3}
VERSION_OPENALEX = {"publishedVersion": "publicada", "acceptedVersion": "aceptada", "submittedVersion": "preprint"}


def _version(texto: str | None) -> str:
    return VERSION_OPENALEX.get(texto or "", "desconocida")


def _agregar(versiones: list[dict], fuente: str, url: str | None, tipo: str, donde: str = "", licencia: str = "") -> None:
    url = A.url_segura(url)
    if not url or PROHIBIDOS.search(url) or any(v["url"] == url for v in versiones):
        return
    versiones.append({"fuente": fuente, "donde": donde, "url": url, "tipo": tipo, "licencia": licencia or ""})


# ---------------------------------------------------------------- fuentes
def de_openalex(w: dict, versiones: list[dict]) -> None:
    for loc in w.get("locations") or [w.get("best_oa_location") or {}]:
        if not loc or not loc.get("is_oa", True):
            continue
        donde = ((loc.get("source") or {}).get("display_name")) or ""
        tipo = _version(loc.get("version"))
        _agregar(versiones, "OpenAlex", loc.get("pdf_url"), tipo, donde, loc.get("license") or "")
        _agregar(versiones, "OpenAlex", loc.get("landing_page_url"), tipo, donde, loc.get("license") or "")


def de_semantic_scholar(doi: str, titulo: str, versiones: list[dict], traer) -> str:
    """Devuelve el identificador de arXiv si Semantic Scholar lo conoce."""
    campos = "fields=title,openAccessPdf,externalIds"
    try:
        if doi:
            p = traer(f"{S2}/DOI:{urllib.parse.quote(doi, safe='/')}?{campos}")
        else:
            r = traer(f"{S2}/search/match?query={urllib.parse.quote(titulo[:250])}&{campos}") or {}
            p = (r.get("data") or [None])[0]
    except urllib.error.HTTPError as ex:
        if ex.code == 404:
            return ""
        raise
    if not p or (titulo and not A.mismo_titulo(titulo, p.get("title") or "")):
        return ""
    pdf = (p.get("openAccessPdf") or {}).get("url")
    _agregar(versiones, "Semantic Scholar", pdf, "desconocida", "PDF abierto")
    return ((p.get("externalIds") or {}).get("ArXiv")) or ""


def de_arxiv(titulo: str, arxiv_id: str, versiones: list[dict], traer_texto) -> None:
    if arxiv_id:
        _agregar(versiones, "arXiv", f"https://arxiv.org/pdf/{arxiv_id}", "preprint", "arXiv")
        return
    if not titulo:
        return
    q = urllib.parse.quote(f'ti:"{titulo[:200]}"')
    for e in A.parsear(traer_arxiv(f"{ARXIV}?search_query={q}&max_results=3", traer_texto)):
        if A.mismo_titulo(titulo, e["titulo"]) and "/abs/" in e["url"]:
            _agregar(versiones, "arXiv", e["url"].replace("/abs/", "/pdf/").replace("http://", "https://"), "preprint", "arXiv")
            return


def de_unpaywall(doi: str, versiones: list[dict], traer, correo: str) -> None:
    if not (doi and correo):
        return
    r = traer(f"{UNPAYWALL}/{urllib.parse.quote(doi, safe='/')}?email={urllib.parse.quote(correo)}") or {}
    for loc in r.get("oa_locations") or []:
        tipo = _version(loc.get("version"))
        donde = loc.get("repository_institution") or loc.get("host_type") or ""
        _agregar(versiones, "Unpaywall", loc.get("url_for_pdf"), tipo, donde, loc.get("license") or "")
        _agregar(versiones, "Unpaywall", loc.get("url_for_landing_page"), tipo, donde, loc.get("license") or "")


def de_core(doi: str, titulo: str, versiones: list[dict], traer, clave: str) -> None:
    if not clave:
        return
    q = f'doi:"{doi}"' if doi else f'title:"{titulo[:200]}"'
    r = traer(f"{CORE}?q={urllib.parse.quote(q)}&limit=3&api_key={urllib.parse.quote(clave)}") or {}
    for w in r.get("results") or []:
        if titulo and not A.mismo_titulo(titulo, w.get("title") or ""):
            continue
        _agregar(versiones, "CORE", w.get("downloadUrl"), "desconocida", "repositorio (CORE)")


def versiones_extra(doi: str, titulo: str, traer=None, traer_texto=None) -> list[dict]:
    """Semantic Scholar y arXiv, sin verificar: para la recolección diaria,
    cuando OpenAlex no conoce una versión abierta. Si fallan, no hay extra."""
    traer = traer or A.traer_json
    traer_texto = traer_texto or A.traer_url
    versiones: list[dict] = []
    try:
        arxiv_id = de_semantic_scholar(doi, titulo, versiones, traer)
    except Exception:  # noqa: BLE001
        arxiv_id = ""
    try:
        de_arxiv(titulo, arxiv_id, versiones, traer_texto)
    except Exception:  # noqa: BLE001
        pass
    return versiones


# ---------------------------------------------------------------- caminos manuales
def enlaces_de_busqueda(titulo: str, doi: str) -> list[dict]:
    q = urllib.parse.quote(f'"{titulo}"' if titulo else doi)
    return [
        {"nombre": "Google Académico (versiones del autor)", "url": f"https://scholar.google.com/scholar?q={q}"},
        {"nombre": "CORE (repositorios de universidades)", "url": f"https://core.ac.uk/search?q={q}"},
        {"nombre": "BASE (buscador académico abierto)", "url": f"https://www.base-search.net/Search/Results?lookfor={q}"},
        {"nombre": "ALICIA · CONCYTEC (repositorios peruanos)", "url": f"https://alicia.concytec.gob.pe/vufind/Search/Results?lookfor={q}"},
    ]


def correo_al_autor(titulo: str, doi: str, autor: str = "") -> dict:
    """Borrador para pedir el PDF al autor de contacto: casi siempre lo envían."""
    saludo = f"Dear Dr. {autor.split()[-1]}," if autor else "Dear authors,"
    ref = f"“{titulo}”" + (f" (DOI: {doi})" if doi else "")
    cuerpo = (f"{saludo}\n\nI am a practising electrical engineer in Peru and I am studying your article {ref}. "
              "I do not have access to it through a subscription. Could you kindly share a copy of the paper "
              "(or the accepted manuscript) for my personal study?\n\n"
              "Thank you very much for your work.\n\nBest regards,\n[Tu nombre]\n[Colegio de Ingenieros del Perú, CIP n.º …]")
    return {"para": "[correo del autor de contacto: figura en la primera página del artículo o en la página del editor]",
            "asunto": f"Request for a copy of your article: {titulo[:120]}", "cuerpo": cuerpo}


# ---------------------------------------------------------------- búsqueda
def buscar(doi: str = "", titulo: str = "", *, traer=None, traer_texto=None, probar=None,
           correo_unpaywall: str | None = None, clave_core: str | None = None, verificar: bool = True) -> dict:
    traer = traer or A.traer_json
    traer_texto = traer_texto or A.traer_url
    probar = probar or A.probar_enlace
    correo_unpaywall = os.environ.get("UNPAYWALL_EMAIL", "") if correo_unpaywall is None else correo_unpaywall
    clave_core = os.environ.get("CORE_API_KEY", "") if clave_core is None else clave_core
    doi = A.doi_de(doi) or doi.strip().lower()
    titulo = titulo.strip()
    versiones: list[dict] = []
    errores: list[str] = []
    articulo = {"titulo": titulo, "doi": doi, "autor_contacto": "", "revista": "", "anio": ""}

    def intento(nombre, fn):
        try:
            return fn()
        except Exception as ex:  # noqa: BLE001 — una fuente caída no detiene a las demás
            errores.append(f"{nombre}: {type(ex).__name__} {getattr(ex, 'code', '')}".strip())
            return None

    w = intento("OpenAlex", lambda: A.consultar_openalex({"titulo": titulo or doi, "doi": doi}, traer)
                if titulo else traer(f"{A.OPENALEX}/doi:{urllib.parse.quote(doi, safe='/')}"))
    if w:
        articulo["titulo"] = titulo = titulo or (w.get("title") or "")
        articulo["doi"] = doi = doi or A.doi_de(w.get("doi"))
        articulo["revista"] = ((w.get("primary_location") or {}).get("source") or {}).get("display_name") or ""
        articulo["anio"] = str(w.get("publication_year") or "")
        contacto = [a for a in w.get("authorships") or [] if a.get("is_corresponding")] or (w.get("authorships") or [])[:1]
        if contacto:
            articulo["autor_contacto"] = (contacto[0].get("author") or {}).get("display_name") or ""
        de_openalex(w, versiones)
    arxiv_id = intento("Semantic Scholar", lambda: de_semantic_scholar(doi, titulo, versiones, traer)) or ""
    intento("arXiv", lambda: de_arxiv(titulo, arxiv_id, versiones, traer_texto))
    intento("Unpaywall", lambda: de_unpaywall(doi, versiones, traer, correo_unpaywall))
    intento("CORE", lambda: de_core(doi, titulo, versiones, traer, clave_core))

    for v in versiones:
        codigo = probar(v["url"]) if verificar else 0
        v["codigo"] = codigo
        v["abre"] = True if 200 <= codigo < 400 else None if codigo in A.BLOQUEO_DE_ROBOTS or not verificar else False
    versiones = [v for v in versiones if v["abre"] is not False]
    versiones.sort(key=lambda v: (v["abre"] is not True, ORDEN_VERSION[v["tipo"]], not v["url"].lower().endswith(".pdf")))
    return {"articulo": articulo, "versiones": versiones, "errores": errores,
            "buscar_a_mano": enlaces_de_busqueda(titulo, doi),
            "correo_al_autor": None if any(v["abre"] for v in versiones) else correo_al_autor(titulo, doi, articulo["autor_contacto"])}


# ---------------------------------------------------------------- informe
NOMBRE_VERSION = {"publicada": "versión publicada", "aceptada": "manuscrito aceptado (mismo contenido, sin maquetar)",
                  "preprint": "preprint (puede diferir de lo publicado)", "desconocida": "versión sin identificar"}


def informe(r: dict) -> str:
    a = r["articulo"]
    filas = [f"# Texto completo legal: {a['titulo'] or a['doi']}", ""]
    if a["doi"] or a["revista"]:
        filas += [" · ".join(x for x in (a["revista"], a["anio"], f"DOI {a['doi']}" if a["doi"] else "") if x), ""]
    if r["versiones"]:
        filas += ["## Versiones gratuitas y legales", ""]
        for v in r["versiones"]:
            estado = "✅ abre" if v["abre"] else "⚠️ el sitio bloquea robots: ábrelo en tu navegador"
            extra = f" · licencia {v['licencia']}" if v["licencia"] else ""
            filas.append(f"- {estado} — {NOMBRE_VERSION[v['tipo']]} en {v['donde'] or v['fuente']} (vía {v['fuente']}{extra}): {v['url']}")
    else:
        filas += ["No se encontró una versión gratuita y legal en los catálogos abiertos.", ""]
    filas += ["", "## Buscar a mano", ""] + [f"- {e['nombre']}: {e['url']}" for e in r["buscar_a_mano"]]
    if r["correo_al_autor"]:
        c = r["correo_al_autor"]
        filas += ["", "## Pídeselo al autor", "", f"Para: {c['para']}", f"Asunto: {c['asunto']}", "", c["cuerpo"]]
    filas += ["", "Si tu universidad, el CIP o tu membresía IEEE/PES te dan acceso por suscripción, entra con tu propia cuenta "
              "[VERIFICAR CON LA INSTITUCIÓN qué revistas cubre]."]
    if r["errores"]:
        filas += ["", "Fuentes que no respondieron: " + ", ".join(r["errores"])]
    return "\n".join(filas) + "\n"


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Busca versiones gratuitas y legales de un artículo científico.")
    ap.add_argument("--doi", default="")
    ap.add_argument("--titulo", default="")
    ap.add_argument("--json", action="store_true", help="salida en JSON")
    ap.add_argument("--sin-verificar", action="store_true", help="no comprobar que los enlaces abren")
    args = ap.parse_args(argv)
    if not (args.doi or args.titulo):
        ap.error("indica --doi o --titulo")
    r = buscar(args.doi, args.titulo, verificar=not args.sin_verificar)
    print(json.dumps(r, ensure_ascii=False, indent=1) if args.json else informe(r))
    return 0


if __name__ == "__main__":
    sys.exit(main())

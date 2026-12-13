"""Asistente de investigación: de una lista de DOI, URL o títulos a PDFs legales y texto listo para fichar.

Uso, desde la carpeta de trabajo:
    python3 herramientas/investigar.py                    # lee ./papers_lista.txt
    python3 herramientas/investigar.py 10.1109/x.2026.1 "Otro título"
    python3 herramientas/investigar.py --reprocesar ...   # rehace aunque exista la nota

Pasos 1 a 4a del flujo (preparar, metadatos, PDF, extracción). La ficha ./notas/<slug>.md
la redacta quien lee el texto extraído; este script deja todo listo y no inventa contenido.

Solo vías legales: copias abiertas del editor, repositorios, arXiv, Unpaywall y CORE, a través de
herramientas/texto_completo.py. Nunca Sci-Hub, LibGen ni otras bibliotecas sombra.
"""
from __future__ import annotations

import argparse
import csv
import html
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import actualidad as A  # noqa: E402
import texto_completo as T  # noqa: E402

CROSSREF = "https://api.crossref.org/works/"
CAMPOS_PENDIENTES = ["doi", "titulo_o_entrada", "motivo", "detalle", "fecha"]
MIN_BYTES = 5 * 1024
UA = "Mozilla/5.0 (compatible; asistente-investigacion/1.0)"


# ---------------------------------------------------------------- 1. preparación
def preparar(base: Path) -> dict[str, Path]:
    rutas = {"pdf": base / "papers_pdf", "txt": base / ".cache_txt", "notas": base / "notas",
             "pendientes": base / "pendientes.csv", "lista": base / "papers_lista.txt"}
    for k in ("pdf", "txt", "notas"):
        rutas[k].mkdir(parents=True, exist_ok=True)
    return rutas


def leer_entradas(lista: Path, extra: list[str]) -> list[str]:
    filas = list(extra)
    if not filas and lista.exists():
        filas = lista.read_text(encoding="utf-8").splitlines()
    vistas, salida = set(), []
    for f in (x.strip() for x in filas):
        if f and not f.startswith("#") and f.lower() not in vistas:
            vistas.add(f.lower())
            salida.append(f)
    return salida


def normalizar(entrada: str) -> tuple[str, str]:
    """Devuelve (doi, slug). El doi va vacío si la entrada es un título o una URL sin DOI."""
    doi = A.doi_de(urllib.parse.unquote(entrada)) or ""
    doi = doi.rstrip(".,;)").lower()
    base = doi or entrada
    slug = re.sub(r"[^a-z0-9]+", "-", base.lower()).strip("-")[:90].strip("-")
    return doi, slug or "sin-nombre"


# ---------------------------------------------------------------- 2. metadatos
def metadatos(doi: str, entrada: str, traer=None) -> dict:
    """OpenAlex y Crossref. Lo que no consta queda vacío, nunca supuesto."""
    traer = traer or A.traer_json
    m = {"titulo": "", "autores": [], "anio": "", "revista": "", "doi": doi, "oa_url": "", "oa_estado": "",
         "fuentes": [], "errores": []}
    titulo_busqueda = "" if doi or entrada.lower().startswith("http") else entrada
    try:
        w = (traer(f"{A.OPENALEX}/doi:{urllib.parse.quote(doi, safe='/')}") if doi
             else A.consultar_openalex({"titulo": titulo_busqueda, "doi": ""}, traer) if titulo_busqueda else None)
        if w:
            m["fuentes"].append("OpenAlex")
            m["titulo"] = w.get("title") or ""
            m["autores"] = [(a.get("author") or {}).get("display_name", "") for a in w.get("authorships") or []]
            m["anio"] = str(w.get("publication_year") or "")
            m["revista"] = ((w.get("primary_location") or {}).get("source") or {}).get("display_name") or ""
            m["doi"] = m["doi"] or (A.doi_de(w.get("doi")) or "")
            oa = w.get("open_access") or {}
            m["oa_estado"] = oa.get("oa_status") or ""
            m["oa_url"] = ((w.get("best_oa_location") or {}).get("pdf_url")) or oa.get("oa_url") or ""
    except Exception as ex:  # noqa: BLE001
        m["errores"].append(f"OpenAlex: {type(ex).__name__} {getattr(ex, 'code', '')}".strip())
    if m["doi"]:
        try:
            c = (traer(CROSSREF + urllib.parse.quote(m["doi"], safe="/")) or {}).get("message") or {}
            if c:
                m["fuentes"].append("Crossref")
                m["titulo"] = m["titulo"] or " ".join(c.get("title") or [])
                if not m["autores"]:
                    m["autores"] = [" ".join(x for x in (a.get("given"), a.get("family")) if x) for a in c.get("author") or []]
                partes = ((c.get("issued") or {}).get("date-parts") or [[None]])[0]
                m["anio"] = m["anio"] or (str(partes[0]) if partes and partes[0] else "")
                m["revista"] = m["revista"] or " ".join(c.get("container-title") or [])
        except Exception as ex:  # noqa: BLE001
            m["errores"].append(f"Crossref: {type(ex).__name__} {getattr(ex, 'code', '')}".strip())
    return m


# ---------------------------------------------------------------- 3. PDF
def es_pdf(ruta: Path) -> bool:
    try:
        return ruta.stat().st_size > MIN_BYTES and b"%PDF" in ruta.read_bytes()[:1024]
    except OSError:
        return False


def _bajar(url: str, abrir=None, tiempo: int = 40) -> tuple[int, str, bytes]:
    abrir = abrir or urllib.request.urlopen
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/pdf,text/html;q=0.8,*/*;q=0.5"})
    try:
        with abrir(req, timeout=tiempo) as r:
            return r.status, r.headers.get("Content-Type", ""), r.read(60 * 1024 * 1024)
    except urllib.error.HTTPError as ex:
        return ex.code, ex.headers.get("Content-Type", "") if ex.headers else "", b""


def _pdf_en_html(cuerpo: bytes, base: str) -> str:
    """La página del editor suele anunciar su PDF en <meta name="citation_pdf_url">."""
    m = re.search(rb'<meta[^>]+name=["\']citation_pdf_url["\'][^>]+content=["\']([^"\']+)', cuerpo, re.I) or \
        re.search(rb'<meta[^>]+content=["\']([^"\']+)["\'][^>]+name=["\']citation_pdf_url', cuerpo, re.I)
    return urllib.parse.urljoin(base, html.unescape(m.group(1).decode("utf-8", "ignore"))) if m else ""


def descargar(url: str, destino: Path, abrir=None) -> tuple[bool, str]:
    """Un intento por URL y, como mucho, un salto al PDF que anuncia la página. Nunca en bucle."""
    if T.PROHIBIDOS.search(url):
        return False, "fuente no permitida"
    vistos = set()
    for _ in range(2):
        if url in vistos:
            break
        vistos.add(url)
        try:
            codigo, tipo, cuerpo = _bajar(url, abrir)
        except Exception as ex:  # noqa: BLE001
            return False, f"red: {type(ex).__name__}"
        if codigo in (401, 403, 429, 503) or re.search(rb"captcha|are you a robot|cf-chl", cuerpo[:20000], re.I):
            return False, f"bloqueo o CAPTCHA (HTTP {codigo})"
        if codigo >= 400:
            return False, f"HTTP {codigo}"
        if b"%PDF" in cuerpo[:1024]:
            destino.write_bytes(cuerpo)
            if es_pdf(destino):
                return True, url
            destino.unlink(missing_ok=True)
            return False, "PDF demasiado pequeño o dañado"
        siguiente = _pdf_en_html(cuerpo, url) if "html" in tipo.lower() or cuerpo[:200].lstrip().startswith(b"<") else ""
        if not siguiente or T.PROHIBIDOS.search(siguiente):
            return False, "la página no ofrece un PDF descargable"
        url = siguiente
    return False, "la página no ofrece un PDF descargable"


def registrar_pendiente(ruta: Path, doi: str, entrada: str, motivo: str, detalle: str, hoy: str | None = None) -> None:
    """Una fila por artículo: si ya estaba (mismo doi o misma entrada), se actualiza."""
    filas = []
    if ruta.exists():
        with ruta.open(encoding="utf-8", newline="") as fh:
            filas = list(csv.DictReader(fh))
    clave = (doi or entrada).lower()
    filas = [f for f in filas if (f.get("doi") or f.get("titulo_o_entrada", "")).lower() != clave]
    filas.append({"doi": doi, "titulo_o_entrada": entrada, "motivo": motivo, "detalle": detalle[:300],
                  "fecha": hoy or date.today().isoformat()})
    with ruta.open("w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=CAMPOS_PENDIENTES)
        w.writeheader()
        w.writerows(filas)


def quitar_pendiente(ruta: Path, doi: str, entrada: str) -> None:
    if not ruta.exists():
        return
    with ruta.open(encoding="utf-8", newline="") as fh:
        filas = list(csv.DictReader(fh))
    clave = (doi or entrada).lower()
    resto = [f for f in filas if (f.get("doi") or f.get("titulo_o_entrada", "")).lower() != clave]
    if len(resto) != len(filas):
        with ruta.open("w", encoding="utf-8", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=CAMPOS_PENDIENTES)
            w.writeheader()
            w.writerows(resto)


# ---------------------------------------------------------------- 4a. extracción
def extraer(pdf: Path, txt: Path, carpeta_png: Path) -> dict:
    """Texto con marcas «=== Página N ===». Las páginas casi vacías (escaneadas) se pasan a PNG."""
    r = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, timeout=180)
    paginas = r.stdout.decode("utf-8", "replace").split("\f")
    if paginas and not paginas[-1].strip():
        paginas.pop()
    txt.write_text("".join(f"=== Página {i} ===\n{p.rstrip()}\n\n" for i, p in enumerate(paginas, 1)), encoding="utf-8")
    pobres = [i for i, p in enumerate(paginas, 1) if len(p.strip()) < 200]
    pngs = []
    if pobres:
        carpeta_png.mkdir(parents=True, exist_ok=True)
        for i in pobres[:20]:
            prefijo = carpeta_png / f"p{i:03d}"
            subprocess.run(["pdftoppm", "-png", "-r", "110", "-f", str(i), "-l", str(i), str(pdf), str(prefijo)],
                           capture_output=True, timeout=120)
            pngs += sorted(str(p) for p in carpeta_png.glob(f"p{i:03d}*.png"))
    return {"paginas": len(paginas), "paginas_sin_texto": pobres, "png": pngs, "caracteres": sum(len(p) for p in paginas)}


# ---------------------------------------------------------------- flujo
def procesar(entrada: str, rutas: dict[str, Path], reprocesar: bool = False, traer=None, abrir=None,
             buscar=None) -> dict:
    doi, slug = normalizar(entrada)
    res = {"entrada": entrada, "doi": doi, "slug": slug, "estado": "", "nota": f"notas/{slug}.md", "detalle": ""}
    if (rutas["notas"] / f"{slug}.md").exists() and not reprocesar:
        res["estado"] = "Omitido (ya existe)"
        return res

    meta = metadatos(doi, entrada, traer)
    doi = res["doi"] = meta["doi"] or doi
    pdf = rutas["pdf"] / f"{slug}.pdf"
    if pdf.exists() and not es_pdf(pdf):
        pdf.unlink()
        res["detalle"] = "PDF previo inválido (HTML o dañado): borrado. "
    origen = "local" if pdf.exists() else ""

    candidatos = [meta["oa_url"]] if meta["oa_url"] else []
    if not origen:
        for url in candidatos:
            ok, info = descargar(url, pdf, abrir)
            if ok:
                origen = info
                break
            res["detalle"] += f"{url} → {info}. "
    if not origen:   # herramienta local: texto_completo.py (solo fuentes legales)
        try:
            r = (buscar or T.buscar)(doi=doi, titulo=meta["titulo"] or ("" if entrada.startswith("http") else entrada),
                                     traer=traer)
            meta["errores"] += r.get("errores", [])
            for v in r.get("versiones", []):
                if v["url"] in candidatos:
                    continue
                candidatos.append(v["url"])
                ok, info = descargar(v["url"], pdf, abrir)
                if ok:
                    origen = info
                    meta["oa_url"] = meta["oa_url"] or v["url"]
                    break
                res["detalle"] += f"{v['url']} → {info}. "
            res["correo_al_autor"] = r.get("correo_al_autor")
        except Exception as ex:  # noqa: BLE001
            res["detalle"] += f"texto_completo: {type(ex).__name__}. "

    (rutas["txt"] / f"{slug}.json").write_text(json.dumps({**meta, "entrada": entrada, "slug": slug,
                                                           "pdf_origen": origen}, ensure_ascii=False, indent=1),
                                              encoding="utf-8")
    titulo = meta["titulo"] or entrada
    if not origen:
        bloqueo = "bloqueo" in res["detalle"].lower() or "captcha" in res["detalle"].lower()
        motivo = "bloqueo/CAPTCHA" if bloqueo else ("sin versión abierta" if not candidatos else "descarga fallida")
        if not meta["fuentes"]:
            motivo, res["detalle"] = "sin metadatos", res["detalle"] + "; ".join(meta["errores"])
        registrar_pendiente(rutas["pendientes"], doi, titulo, motivo, res["detalle"] or "; ".join(meta["errores"]))
        res["estado"] = f"Pendiente: {motivo}"
        return res

    info = extraer(pdf, rutas["txt"] / f"{slug}.txt", rutas["txt"] / f"{slug}_png")
    res.update(info)
    quitar_pendiente(rutas["pendientes"], doi, titulo)
    res["estado"] = "Listo para fichar" + (f" (revisar {len(info['paginas_sin_texto'])} pág. sin texto)"
                                           if info["paginas_sin_texto"] else "")
    return res


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("entradas", nargs="*", help="DOI, URL con DOI o título (si no, ./papers_lista.txt)")
    ap.add_argument("--reprocesar", action="store_true")
    ap.add_argument("--base", default=".", help="carpeta de trabajo")
    args = ap.parse_args(argv)
    rutas = preparar(Path(args.base))
    entradas = leer_entradas(rutas["lista"], args.entradas)
    if not entradas:
        print("No hay entradas: escribe DOI, URL o títulos en papers_lista.txt o pásalos como argumentos.")
        return 1
    resultados = [procesar(e, rutas, args.reprocesar) for e in entradas]
    (rutas["txt"] / "_ultima_corrida.json").write_text(json.dumps(resultados, ensure_ascii=False, indent=1), encoding="utf-8")
    print("| Entrada / DOI | Estado | Nota |\n|---|---|---|")
    for r in resultados:
        print(f"| {r['doi'] or r['entrada']} | {r['estado']} | {r['nota']} |")
    return 0


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""Actualidad diaria de Entreno Eléctrico: revistas y noticias de ingeniería
eléctrica y energía, leídas de sus canales RSS/Atom.

Solo biblioteca estándar. Lo corre una tarea diaria de GitHub Actions y deja
docs/entreno/actualidad.json, que la app lee sin conexión.

    python herramientas/actualidad.py              # trae, fusiona y escribe
    python herramientas/actualidad.py --resumen    # además, tabla de fuentes

Reglas:
- Una fuente que falla no detiene a las demás: queda marcada con su error.
- Solo enlaces http(s); el texto se guarda plano (sin HTML).
- Se conserva lo de los últimos DIAS días, con tope por fuente y total.
- No se inventa nada: título, fecha y resumen son los del canal de origen.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import os
import re
import sys
import threading
import time
from collections import Counter
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
FUENTES = RAIZ / "herramientas" / "fuentes-actualidad.json"
SALIDA = RAIZ / "docs" / "entreno" / "actualidad.json"

DIAS = 30
POR_FUENTE = 40
TOPE_TIPO = {"investigacion": 550, "noticia": 300}   # las revistas no desplazan a las noticias
LARGO_RESUMEN = 300
TOPE_BYTES = 5 * 1024 * 1024
AGENTE = "nefer-actualidad/1.0 (+https://github.com/nilthonnn/nefer)"

# Acceso abierto: OpenAlex (catálogo abierto de publicaciones científicas)
# dice si un artículo tiene una versión legal y gratuita (repositorio de la
# universidad, preprint, revista abierta) y da su resumen real.
OPENALEX = "https://api.openalex.org/works"
REINTENTOS_OA = 5          # días que se vuelve a buscar un artículo aún no indexado
LARGO_ABSTRACT = 1200
PLAZO_OA = 12 * 60         # segundos para enriquecer; lo que no alcance queda para mañana
CLAVE_OPENALEX = os.environ.get("OPENALEX_API_KEY", "")   # opcional: más consultas por día
CONSERVAR = ("abstract", "oa_url", "acceso", "oa_tipo", "oa_intentos", "doi")

# ---------------------------------------------------------------- áreas
# Mismas claves que AREAS en docs/entreno/index.html.
AREAS = {
    "seg": r"arc.flash|arco eléctrico|nfpa 70e|70e\b|electrical safety|seguridad eléctrica|lockout|bloqueo y etiquetado|electrocu|electrical injur|shock hazard",
    "prot": r"protec|relay|relé|rele\b|fault|falla|cortocircuit|short.circuit|breaker|interruptor|arc.flash|arco eléctrico|selectivi|coordinat",
    "gen": r"generat|generador|grupo electr|solar|photovolt|fotovolt|\bpv\b|wind|eólic|eolic|hydro|hidroel|batter|baterí|storage|almacenamiento|bess|grid.forming|inverter|inversor|microgrid|microrred|renewable|renovable|hydrogen|hidrógeno|nuclear|reactor|smr\b",
    "cal": r"power quality|calidad de (la )?energ|harmonic|armónic|flicker|\bsags?\b|hueco|voltage dip|thd|reactive|reactiva|power factor|factor de potencia",
    "maq": r"transformer|transformador|motor|\bmachines?\b(?! learning)|máquina|\bdrives?\b|variador|vfd|rotor|stator|estator",
    "tierra": r"\bground|earthing|puesta a tierra|tierra|lightning|rayo|pararrayo|surge|sobretens|touch voltage|step voltage",
    "ctrl": r"scada|plc|control system|sistema de control|automation|automatiz|instrument|iec 61850|61850|sensor|digital twin|gemelo digital|cyber|ciberseg",
    "ia": r"machine learning|deep learning|neural|red neuronal|artificial intelligence|inteligencia artificial|\bai\b|\bia\b|\bllm\b|reinforcement|data.driven|forecast|pronóstico",
    "bt": r"low.voltage|baja tensión|cable|conductor|wiring|cableado|building|edificio|instalaci",
    "pru": r"testing|ensayo|prueba|commissioning|puesta en servicio|inspection|inspección|diagnos|partial discharge|descarga parcial|thermograph|termograf",
    "prof": r"regulat|regulaci|tariff|tarifa|market|mercado|policy|política|licita|auction|subasta|norma|standard|ley\b|decreto|osinergmin|minem|coes",
    "fund": r"power flow|flujo de potencia|load flow|stability|estabilidad|frequency|frecuencia|inertia|inercia|transmission|transmisión|distribution|distribución|grid|red eléctrica|power system|sistema eléctrico",
}
_AREAS_RE = {k: re.compile(v, re.I) for k, v in AREAS.items()}
_PERU_RE = re.compile(r"\bper[uú]\b|\bperuan|lima\b|osinergmin|minem|\bcoes\b|arequipa|cusco|piura|moquegua|seín\b|\bsein\b", re.I)


def clasificar(texto: str) -> tuple[list[str], bool]:
    """Devuelve (áreas que menciona el texto, si habla de Perú)."""
    areas = [k for k, rx in _AREAS_RE.items() if rx.search(texto)]
    return areas[:4], bool(_PERU_RE.search(texto))


# ---------------------------------------------------------------- texto
_ETIQUETA = re.compile(r"<[^>]+>")
_ESPACIOS = re.compile(r"\s+")


def texto_plano(s: str | None, largo: int | None = None) -> str:
    if not s:
        return ""
    s = html.unescape(_ETIQUETA.sub(" ", s))
    s = html.unescape(_ETIQUETA.sub(" ", s))  # a veces viene escapado dos veces
    s = _ESPACIOS.sub(" ", s).strip()
    if largo and len(s) > largo:
        corte = s[:largo].rsplit(" ", 1)[0]
        s = corte.rstrip(" ,.;:") + "…"
    return s


def url_segura(u: str | None) -> str:
    u = (u or "").strip()
    return u if re.match(r"^https?://[^\s<>\"']+$", u, re.I) else ""


def fecha_iso(s: str | None) -> str:
    """Fecha del canal → ISO-8601 UTC. Vacío si no se entiende."""
    s = (s or "").strip()
    if not s:
        return ""
    d = None
    try:
        d = parsedate_to_datetime(s)
    except (TypeError, ValueError, IndexError):
        try:
            d = datetime.fromisoformat(s.replace("Z", "+00:00"))
        except ValueError:
            m = re.match(r"(\d{4}-\d{2}-\d{2})", s)
            if m:
                d = datetime.fromisoformat(m.group(1))
    if d is None:
        return ""
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return d.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


_MESES = {m: i for i, m in enumerate(["january", "february", "march", "april", "may", "june", "july",
                                       "august", "september", "october", "november", "december"], 1)}
_FECHA_TEXTO = re.compile(r"(available online|publication date)[:\s]+(\d{1,2})\s+([a-z]+)\s+(\d{4})", re.I)


def fecha_del_texto(t: str) -> str:
    """Canales sin fecha (ScienceDirect) la escriben en la descripción:
    «Available online 9 December 2026» o «Publication date: 1 March 2027».
    Se prefiere la de publicación en línea."""
    hallazgos = {}
    for m in _FECHA_TEXTO.finditer(t or ""):
        mes = _MESES.get(m.group(3).lower())
        if mes:
            hallazgos.setdefault(m.group(1).lower(), f"{m.group(4)}-{mes:02d}-{int(m.group(2)):02d}T00:00:00Z")
    return hallazgos.get("available online") or hallazgos.get("publication date") or ""


# Hojas de servicio de las revistas IEEE, que el canal publica como artículos.
_RELLENO = re.compile(r"^(table of contents|blank page|front cover|back cover|\d{4} index\b|ieee .*(information|information for authors|publication information)$|.*information for authors$|ieee women in engineering$|call for papers)", re.I)


def es_relleno(titulo: str) -> bool:
    return bool(_RELLENO.match(titulo.strip()))


_DOI = re.compile(r"\b(10\.\d{4,9}/[^\s\"<>?#&]+)")


def doi_de(texto: str | None) -> str:
    m = _DOI.search(texto or "")
    return m.group(1).rstrip(".,;)").lower() if m else ""


# ---------------------------------------------------------------- canal
def _local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1].lower()


def _hijo(el, *nombres):
    for h in el:
        if _local(h.tag) in nombres:
            return h
    return None


def _texto_hijo(el, *nombres) -> str:
    for n in nombres:
        h = _hijo(el, n)
        if h is not None:
            t = "".join(h.itertext())
            if t.strip():
                return t
    return ""


def parsear(xml: bytes | str) -> list[dict]:
    """RSS 2.0, Atom o RDF (RSS 1.0) → [{titulo, url, fecha, resumen}]."""
    if isinstance(xml, str):
        xml = xml.encode("utf-8")
    if b"<!ENTITY" in xml.upper():
        raise ValueError("el canal declara entidades: se rechaza")
    raiz = ET.fromstring(xml)
    entradas = [e for e in raiz.iter() if _local(e.tag) in ("item", "entry")]
    salida = []
    for e in entradas:
        titulo = texto_plano(_texto_hijo(e, "title"), 300)
        url = ""
        for h in e:
            if _local(h.tag) != "link":
                continue
            rel = (h.get("rel") or "alternate").lower()
            cand = h.get("href") or (h.text or "")
            if rel == "alternate" and url_segura(cand):
                url = url_segura(cand)
                break
        if not url:
            url = url_segura(_texto_hijo(e, "guid", "id"))
        if not url:
            about = e.get("{http://www.w3.org/1999/02/22-rdf-syntax-ns#}about")
            url = url_segura(about)
        fecha = fecha_iso(_texto_hijo(e, "pubdate", "published", "updated", "date", "issued"))
        crudo = texto_plano(_texto_hijo(e, "description", "summary", "encoded", "content", "abstract"))
        resumen = texto_plano(crudo, LARGO_RESUMEN)
        fecha = fecha or fecha_del_texto(crudo)
        doi = doi_de(_texto_hijo(e, "doi", "identifier")) or doi_de(url) or doi_de(crudo)
        if titulo and url and not es_relleno(titulo):
            salida.append({"titulo": titulo, "url": url, "fecha": fecha, "resumen": resumen, "doi": doi})
    return salida


def es_del_tema(art: dict, tipo: str) -> bool:
    """Las revistas se publican enteras; de las noticias solo lo que toca
    algún área eléctrica (fuera gas, petróleo, impuestos y política)."""
    return tipo == "investigacion" or bool(clasificar(art["titulo"] + " " + art["resumen"])[0])


def pasa_filtro(art: dict, filtro: list[str] | None) -> bool:
    if not filtro:
        return True
    t = (art["titulo"] + " " + art["resumen"]).lower()
    return any(p.lower() in t for p in filtro)


# ---------------------------------------------------------------- red
def traer_url(url: str) -> bytes:
    req = urllib.request.Request(url, headers={
        "User-Agent": AGENTE,
        "Accept": "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.1",
    })
    with urllib.request.urlopen(req, timeout=20) as r:  # noqa: S310 (URLs fijas de fuentes-actualidad.json)
        datos = r.read(TOPE_BYTES + 1)
    if len(datos) > TOPE_BYTES:
        raise ValueError("canal demasiado grande")
    return datos


# ---------------------------------------------------------------- fusión
def ident(url: str) -> str:
    return hashlib.sha1(url.encode("utf-8")).hexdigest()[:12]


def vigencia(a: dict) -> str:
    """Una revista publica en su canal el número vigente con la fecha original
    de cada artículo, que puede tener meses: para ellas cuenta desde cuándo
    está en el canal. Una noticia vale por su fecha."""
    if a.get("tipo") == "investigacion":
        return a.get("visto") or a.get("fecha", "")
    return a.get("fecha") or a.get("visto", "")


def fusionar(previos: list[dict], nuevos: list[dict], ahora: datetime) -> list[dict]:
    """Une por id, descarta lo viejo y aplica topes. Más reciente primero."""
    por_id = {a["id"]: a for a in previos}
    for a in nuevos:
        viejo = por_id.get(a["id"])
        if viejo:
            guardado = {k: viejo[k] for k in CONSERVAR if viejo.get(k)}
            if viejo.get("abstract"):        # el resumen real vale más que el del canal
                guardado.update(resumen=viejo["resumen"], areas=viejo.get("areas", a.get("areas", [])))
            a = {**a, **guardado, "visto": viejo.get("visto", a["visto"])}
        por_id[a["id"]] = a
    limite = (ahora - timedelta(days=DIAS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    vivos = [a for a in por_id.values() if vigencia(a) >= limite]
    vivos.sort(key=vigencia, reverse=True)
    cuenta: Counter = Counter()
    por_tipo: Counter = Counter()
    salida = []
    for a in vivos:
        tipo = a.get("tipo", "noticia")
        if cuenta[a["fuente"]] >= POR_FUENTE or por_tipo[tipo] >= TOPE_TIPO.get(tipo, 250):
            continue
        cuenta[a["fuente"]] += 1
        por_tipo[tipo] += 1
        if a.get("abstract"):                # reclasifica con las áreas vigentes (p. ej. una área nueva)
            a = {**a, "areas": clasificar(a["titulo"] + " " + a["abstract"])[0]}
        salida.append(a)
    return salida


def actualizar(fuentes: list[dict], previo: dict | None, traer=traer_url, ahora: datetime | None = None,
               enriquecer_fn=None) -> dict:
    ahora = ahora or datetime.now(timezone.utc)
    sello = ahora.strftime("%Y-%m-%dT%H:%M:%SZ")
    futuro = (ahora + timedelta(days=1)).strftime("%Y-%m-%dT%H:%M:%SZ")
    previo = previo or {}
    estados_previos = {f["id"]: f for f in previo.get("fuentes", [])}

    def una(f):
        # Se prueba la dirección principal y luego las alternativas: los
        # medios cambian la ruta de su canal sin avisar.
        error = ""
        for url in [f["url"], *f.get("alternativas", [])]:
            try:
                todos = parsear(traer(url))
                if not todos:
                    raise ValueError("el canal no trae artículos")
                arts = [a for a in todos if pasa_filtro(a, f.get("filtro")) and es_del_tema(a, f["tipo"])]
                return f, arts, "", url
            except Exception as ex:  # noqa: BLE001 — una fuente rota no tumba las demás
                error = error or f"{type(ex).__name__}: {str(ex)[:160]}"
        return f, [], error, ""

    with ThreadPoolExecutor(max_workers=8) as pool:
        resultados = list(pool.map(una, fuentes))

    nuevos, estados = [], []
    for f, arts, error, usada in resultados:
        for a in arts[:POR_FUENTE]:
            areas, peru = clasificar(a["titulo"] + " " + a["resumen"])
            fecha = a["fecha"] if a["fecha"] and a["fecha"] <= futuro else ""
            nuevos.append({
                "id": ident(a["url"]), "titulo": a["titulo"], "url": a["url"],
                "fuente": f["id"], "tipo": f["tipo"], "idioma": f.get("idioma", "en"),
                "fecha": fecha, "visto": sello, "resumen": a["resumen"],
                "areas": areas, "peru": peru, "doi": a.get("doi", ""),
            })
        ant = estados_previos.get(f["id"], {})
        estados.append({
            "id": f["id"], "nombre": f["nombre"], "tipo": f["tipo"],
            "idioma": f.get("idioma", "en"), "sitio": url_segura(f.get("sitio")),
            "ok": not error, "n": len(arts), "error": error,
            "canal": usada if usada != f["url"] else "",
            "ultimo_ok": sello if not error else ant.get("ultimo_ok", ""),
        })

    items = fusionar(previo.get("items", []), nuevos, ahora)
    if enriquecer_fn is not None:
        items = enriquecer_fn(items)
    return {"generado": sello, "dias": DIAS, "fuentes": estados, "items": items}


# ---------------------------------------------------------------- acceso abierto
def _norm(t: str) -> set[str]:
    return set(re.sub(r"[^a-z0-9]+", " ", (t or "").lower()).split())


def mismo_titulo(a: str, b: str) -> bool:
    A, B = _norm(a), _norm(b)
    return bool(A) and len(A & B) / len(A | B) >= 0.85


def abstract_de(inv: dict | None) -> str:
    """OpenAlex guarda el resumen como índice invertido {palabra: [posiciones]}."""
    if not inv:
        return ""
    pos = sorted((p, w) for w, ps in inv.items() for p in ps)
    return " ".join(w for _, w in pos)


_TURNO = threading.Lock()
_PROXIMA = [0.0]
INTERVALO_OA = 0.35        # segundos entre consultas a OpenAlex (todas las hebras juntas)


def _esperar_turno(pausa: float = 0.0) -> None:
    """Un solo ritmo para todas las hebras: OpenAlex corta (429) si se le pide de golpe."""
    with _TURNO:
        ahora = time.monotonic()
        _PROXIMA[0] = max(_PROXIMA[0], ahora) + INTERVALO_OA + pausa
        espera = _PROXIMA[0] - ahora - INTERVALO_OA
    if espera > 0:
        time.sleep(espera)


def traer_json(url: str, intentos: int = 3):
    """OpenAlex limita las consultas por segundo: ante 429 o 503 se espera y se reintenta."""
    if CLAVE_OPENALEX and url.startswith(OPENALEX):
        url += ("&" if "?" in url else "?") + "api_key=" + urllib.parse.quote(CLAVE_OPENALEX)
    for i in range(intentos):
        _esperar_turno()
        try:
            return json.loads(traer_url(url))
        except urllib.error.HTTPError as ex:
            if ex.code not in (429, 503) or i == intentos - 1:
                raise
            espera = ex.headers.get("Retry-After") if ex.headers else None
            _esperar_turno(min(20.0, float(espera)) if espera and espera.isdigit() else 5.0 * (i + 1))


def consultar_openalex(item: dict, traer=traer_json) -> dict | None:
    """El registro de OpenAlex del artículo: por DOI si lo hay, si no por
    título. Solo se acepta si el título coincide."""
    if item.get("doi"):
        try:
            w = traer(f"{OPENALEX}/doi:{urllib.parse.quote(item['doi'], safe='/')}")
            if w and mismo_titulo(item["titulo"], w.get("title") or ""):
                return w
        except urllib.error.HTTPError as ex:
            if ex.code != 404:
                raise
    q = urllib.parse.quote(item["titulo"][:250])
    for w in (traer(f"{OPENALEX}?search={q}&per-page=3") or {}).get("results", []):
        if mismo_titulo(item["titulo"], w.get("title") or ""):
            return w
    return None


BLOQUEO_DE_ROBOTS = (401, 403, 429, 503)
ABIERTO_POR_EDITOR = ("gold", "diamond", "hybrid", "bronze")


def probar_enlace(url: str) -> int:
    """Código HTTP al pedir el primer trozo, como lo haría el navegador (0: no hubo respuesta)."""
    req = urllib.request.Request(url, headers={"User-Agent": AGENTE, "Range": "bytes=0-4095",
                                               "Accept": "application/pdf,text/html;q=0.9,*/*;q=0.5"})
    try:
        with urllib.request.urlopen(req, timeout=8) as r:  # noqa: S310
            r.read(4096)
            return r.status
    except urllib.error.HTTPError as ex:
        return ex.code
    except Exception:  # noqa: BLE001
        return 0


def enriquecer(item: dict, consultar=consultar_openalex, probar=probar_enlace, extra=None) -> dict:
    """Busca la versión gratuita y el resumen real de un artículo científico."""
    if item.get("tipo") != "investigacion" or item.get("acceso") in ("abierto", "pago"):
        return item
    if "arxiv.org/abs/" in item["url"]:
        return {**item, "acceso": "abierto", "oa_tipo": "preprint", "oa_url": item["url"].replace("/abs/", "/pdf/")}
    it = {**item, "oa_intentos": item.get("oa_intentos", 0) + 1}
    w = consultar(it)
    if not w:
        if it["oa_intentos"] >= REINTENTOS_OA:
            it["acceso"] = "pago"           # sin rastro de versión abierta tras varios días
        return it
    resumen = texto_plano(abstract_de(w.get("abstract_inverted_index")))
    if resumen:
        it["abstract"] = texto_plano(resumen, LARGO_ABSTRACT)
        if not it.get("resumen") or it["resumen"].lower().startswith("publication date"):
            it["resumen"] = texto_plano(resumen, LARGO_RESUMEN)
        it["areas"], _ = clasificar(it["titulo"] + " " + resumen)
    it["doi"] = it.get("doi") or doi_de(w.get("doi"))
    oa = w.get("open_access") or {}
    mejor = w.get("best_oa_location") or {}
    candidatos = []
    for u in (mejor.get("pdf_url"), mejor.get("landing_page_url"), oa.get("oa_url")):
        u = url_segura(u)
        if u and u not in candidatos:
            candidatos.append(u)
    candidatos = candidatos[:2]
    bloqueados = []
    for u in candidatos if oa.get("is_oa") else []:
        codigo = probar(u)
        if 200 <= codigo < 400:
            return {**it, "acceso": "abierto", "oa_url": u, "oa_tipo": oa.get("oa_status", "")}
        if codigo in BLOQUEO_DE_ROBOTS:
            bloqueados.append(u)
    # Editores como Wiley bloquean a los robots, no a las personas: si el
    # catálogo dice que el editor lo publica abierto, se ofrece su página.
    if bloqueados and oa.get("oa_status") in ABIERTO_POR_EDITOR:
        pagina = url_segura(mejor.get("landing_page_url")) or bloqueados[0]
        return {**it, "acceso": "abierto", "oa_url": pagina, "oa_tipo": oa.get("oa_status", "")}
    # OpenAlex no conoce copia abierta: Semantic Scholar y arXiv (preprints de
    # artículos IEEE, sobre todo). Solo se ofrece si el enlace abre.
    for v in (extra(it) if extra else [])[:3]:
        if 200 <= probar(v["url"]) < 400:
            return {**it, "acceso": "abierto", "oa_url": v["url"], "oa_tipo": v["tipo"]}
    return {**it, "acceso": "pago"}


ERRORES_OA: Counter = Counter()


def pendiente(a: dict) -> bool:
    return a.get("tipo") == "investigacion" and a.get("acceso") not in ("abierto", "pago")


def por_doi_en_lote(dois: list[str], traer=traer_json) -> dict:
    """Hasta 50 DOI por consulta: una sola petición en vez de cincuenta."""
    encontrados = {}
    for i in range(0, len(dois), 50):
        lote = dois[i:i + 50]
        q = urllib.parse.quote("doi:" + "|".join(lote), safe=":|/")
        try:
            r = traer(f"{OPENALEX}?filter={q}&per-page=50") or {}
        except Exception as ex:  # noqa: BLE001
            ERRORES_OA[f"lote {type(ex).__name__} {getattr(ex, 'code', '')}".strip()] += 1
            continue
        for w in r.get("results", []):
            d = doi_de(w.get("doi"))
            if d:
                encontrados[d] = w
    return encontrados


def _extra_legal(it: dict) -> list[dict]:
    import texto_completo   # aquí para no importarse en círculo
    # Con las funciones de ESTE módulo: un solo ritmo de consultas para todo.
    return texto_completo.versiones_extra(it.get("doi", ""), it["titulo"], traer_json, traer_url)


def enriquecer_todos(items: list[dict], consultar=None, probar=probar_enlace, traer=traer_json,
                     plazo: float = PLAZO_OA, reloj=time.monotonic, extra=_extra_legal) -> list[dict]:
    fin = reloj() + plazo
    pend = [a for a in items if pendiente(a)]
    lote = por_doi_en_lote(sorted({a["doi"] for a in pend if a.get("doi")}), traer) if consultar is None else {}

    def consultar_con_lote(it):
        w = lote.get(it.get("doi", ""))
        if w and mismo_titulo(it["titulo"], w.get("title") or ""):
            return w
        return consultar_openalex({**it, "doi": ""}, traer)   # sin DOI o no indexado por DOI: por título

    hechos = Counter()

    def uno(a):
        if not pendiente(a) or reloj() > fin:
            return a
        try:
            r = enriquecer(a, consultar or consultar_con_lote, probar, extra)
            hechos[r.get("acceso") or "por confirmar"] += 1
            if sum(hechos.values()) % 50 == 0:
                print(f"  acceso abierto: {dict(hechos)} · errores {dict(ERRORES_OA)}", file=sys.stderr, flush=True)
            return r
        except Exception as ex:  # noqa: BLE001 — OpenAlex caído o saturado: se reintenta mañana
            ERRORES_OA[f"{type(ex).__name__} {getattr(ex, 'code', '')}".strip()] += 1
            return a
    # Se atiende alternando fuentes, lo más nuevo primero: si no alcanza el
    # tiempo, todas las revistas avanzan un poco cada día.
    rango: Counter = Counter()
    orden = []
    for i, a in enumerate(items):
        if pendiente(a):
            orden.append((rango[a["fuente"]], i))
            rango[a["fuente"]] += 1
    resultado = list(items)
    with ThreadPoolExecutor(max_workers=3) as pool:
        for i, r in zip([i for _, i in sorted(orden)], pool.map(uno, [items[i] for _, i in sorted(orden)])):
            resultado[i] = r
    salida = resultado
    if reloj() > fin:
        ERRORES_OA["sin tiempo: quedan para mañana"] += sum(pendiente(a) and not a.get("oa_intentos") for a in salida)
    return salida


def tabla_resumen(datos: dict) -> str:
    items = datos["items"]
    filas = ["| Fuente | Tipo | Estado | En el canal | Guardados | Acceso abierto | Con resumen |", "|---|---|---|---|---|---|---|"]
    for f in datos["fuentes"]:
        estado = ("✅" + (f" (alternativa {f['canal']})" if f.get("canal") else "")) if f["ok"] else "❌ " + f["error"].replace("|", "/")
        suyos = [a for a in items if a["fuente"] == f["id"]]
        abiertos = sum(a.get("acceso") == "abierto" for a in suyos) if f["tipo"] == "investigacion" else "—"
        con_resumen = sum(bool(a.get("abstract")) for a in suyos) if f["tipo"] == "investigacion" else "—"
        filas.append(f"| {f['nombre']} | {f['tipo']} | {estado} | {f['n']} | {len(suyos)} | {abiertos} | {con_resumen} |")
    ok = sum(f["ok"] for f in datos["fuentes"])
    inv = [a for a in items if a["tipo"] == "investigacion"]
    filas += ["", "#### Acceso a los artículos científicos", "",
              f"Abiertos y verificados: {sum(a.get('acceso') == 'abierto' for a in inv)} · de pago: {sum(a.get('acceso') == 'pago' for a in inv)}"
              f" · por confirmar: {sum(not a.get('acceso') for a in inv)} · con resumen real: {sum(bool(a.get('abstract')) for a in inv)} de {len(inv)}", "",
              "Errores al consultar OpenAlex: " + (", ".join(f"{k} ×{n}" for k, n in ERRORES_OA.items()) or "ninguno"), "",
              "Muestra de enlaces abiertos: " + " · ".join(a["oa_url"] for a in inv if a.get("oa_url"))[:900]]
    por_area = {k: sum(k in a["areas"] for a in items) for k in AREAS}
    sin_area = [a for a in items if not a["areas"]]
    peru = [a for a in items if a.get("peru")]
    filas += ["", "#### Clasificación", "",
              "Por área: " + ", ".join(f"{k} {n}" for k, n in sorted(por_area.items(), key=lambda x: -x[1])),
              f"Sin área: {len(sin_area)} · Perú: {len(peru)} · sin fecha: {sum(not a['fecha'] for a in items)}", "",
              "Sin fecha por fuente: " + ", ".join(f"{k} {n}" for k, n in sorted(
                  {f: sum(1 for a in items if a["fuente"] == f and not a["fecha"]) for f in {a["fuente"] for a in items}}.items(),
                  key=lambda x: -x[1]) if n), "",
              "Perú: " + " · ".join(a["titulo"][:80] for a in peru[:10]), "",
              "Sin área (muestra): " + " · ".join(a["titulo"][:80] for a in sin_area[:15])]
    return (f"### Actualidad · {ok}/{len(datos['fuentes'])} fuentes respondieron, "
            f"{len(datos['items'])} artículos guardados\n\n" + "\n".join(filas) + "\n")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--resumen", action="store_true", help="escribe la tabla de fuentes (y en GITHUB_STEP_SUMMARY)")
    ap.add_argument("--salida", default=str(SALIDA))
    args = ap.parse_args(argv)

    fuentes = json.loads(FUENTES.read_text(encoding="utf-8"))["fuentes"]
    salida = Path(args.salida)
    previo = None
    if salida.exists():
        try:
            previo = json.loads(salida.read_text(encoding="utf-8"))
        except ValueError:
            previo = None
    datos = actualizar(fuentes, previo, enriquecer_fn=enriquecer_todos)
    salida.write_text(json.dumps(datos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    if args.resumen:
        t = tabla_resumen(datos)
        print(t)
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as fh:
                fh.write(t)
    ok = sum(f["ok"] for f in datos["fuentes"])
    print(f"{ok}/{len(fuentes)} fuentes respondieron; {len(datos['items'])} artículos.", file=sys.stderr)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())

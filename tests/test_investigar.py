"""Asistente de investigación: normalización, PDF válido, pendientes sin duplicar y extracción con páginas."""
import csv
import importlib.util
import io
import shutil
import subprocess
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("investigar", RAIZ / "herramientas" / "investigar.py")
I = importlib.util.module_from_spec(spec)
spec.loader.exec_module(I)


def _pdf_real(ruta: Path, texto="Hallazgo de prueba en la pagina uno"):
    """Un PDF mínimo de verdad, con texto extraíble y más de 5 KB."""
    relleno = "%" + "x" * 6000 + "\n"
    flujo = f"BT /F1 12 Tf 72 720 Td ({texto}) Tj ET".encode()
    objs = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
            b"<< /Length %d >>\nstream\n" % len(flujo) + flujo + b"\nendstream",
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    salida = io.BytesIO()
    salida.write(b"%PDF-1.4\n" + relleno.encode())
    offs = []
    for i, o in enumerate(objs, 1):
        offs.append(salida.tell())
        salida.write(b"%d 0 obj\n" % i + o + b"\nendobj\n")
    xref = salida.tell()
    salida.write(b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1))
    for o in offs:
        salida.write(b"%010d 00000 n \n" % o)
    salida.write(b"trailer << /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objs) + 1, xref))
    ruta.write_bytes(salida.getvalue())
    return salida.getvalue()


def test_normaliza_doi_url_y_titulo():
    assert I.normalizar("https://doi.org/10.1109/TPWRS.2026.3705983") == ("10.1109/tpwrs.2026.3705983", "10-1109-tpwrs-2026-3705983")
    assert I.normalizar("doi: 10.1016/j.epsr.2026.111.")[0] == "10.1016/j.epsr.2026.111"
    doi, slug = I.normalizar("Arc-flash / incident energy: a review?")
    assert doi == "" and slug == "arc-flash-incident-energy-a-review"


def test_pendientes_no_se_duplican(tmp_path):
    p = tmp_path / "pendientes.csv"
    I.registrar_pendiente(p, "10.1/a", "Título A", "bloqueo/CAPTCHA", "403", "2026-12-12")
    I.registrar_pendiente(p, "10.1/A", "Título A", "sin versión abierta", "nada", "2026-12-13")
    filas = list(csv.DictReader(p.open(encoding="utf-8")))
    assert len(filas) == 1 and filas[0]["motivo"] == "sin versión abierta" and filas[0]["fecha"] == "2026-12-13"
    I.quitar_pendiente(p, "10.1/a", "")
    assert list(csv.DictReader(p.open(encoding="utf-8"))) == []


def test_es_pdf_rechaza_html_y_archivos_chicos(tmp_path):
    h = tmp_path / "a.pdf"
    h.write_bytes(b"<html>" + b"x" * 9000)
    c = tmp_path / "b.pdf"
    c.write_bytes(b"%PDF-1.4 tiny")
    assert not I.es_pdf(h) and not I.es_pdf(c)
    assert I.es_pdf(Path(_pdf_real(tmp_path / "c.pdf") and tmp_path / "c.pdf"))


class _Resp:
    def __init__(self, status, tipo, cuerpo):
        self.status, self.headers, self._c = status, {"Content-Type": tipo}, cuerpo

    def read(self, n=-1):
        return self._c

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def test_descarga_sigue_citation_pdf_url_una_vez_y_detecta_captcha(tmp_path):
    pdf = _pdf_real(tmp_path / "ref.pdf")
    pagina = b'<html><head><meta name="citation_pdf_url" content="/doc.pdf"></head></html>'
    pedidas = []

    def abrir(req, timeout):
        pedidas.append(req.full_url)
        return _Resp(200, "text/html", pagina) if req.full_url.endswith("/art") else _Resp(200, "application/pdf", pdf)

    ok, info = I.descargar("https://editor.org/art", tmp_path / "x.pdf", abrir)
    assert ok and info == "https://editor.org/doc.pdf" and pedidas == ["https://editor.org/art", "https://editor.org/doc.pdf"]

    ok, info = I.descargar("https://editor.org/b", tmp_path / "y.pdf",
                           lambda req, timeout: _Resp(200, "text/html", b"<html>Please complete the CAPTCHA</html>"))
    assert not ok and "CAPTCHA" in info and not (tmp_path / "y.pdf").exists()
    ok, info = I.descargar("https://sci-hub.se/10.1/a", tmp_path / "z.pdf", abrir)
    assert not ok and info == "fuente no permitida"


@pytest.mark.skipif(not shutil.which("pdftotext"), reason="sin pdftotext")
def test_flujo_completo_omitir_reprocesar_y_pendiente(tmp_path):
    rutas = I.preparar(tmp_path)
    pdf = _pdf_real(tmp_path / "ref.pdf")
    obras = {"10.1234/ok": {"title": "Open paper", "publication_year": 2026, "doi": "https://doi.org/10.1234/ok",
                         "authorships": [{"author": {"display_name": "A. Pérez"}}],
                         "primary_location": {"source": {"display_name": "EPSR"}},
                         "open_access": {"oa_status": "gold", "oa_url": "https://oa.org/ok"},
                         "best_oa_location": {"pdf_url": "https://oa.org/ok.pdf"}},
             "10.1234/pago": {"title": "Paywalled", "publication_year": 2025, "doi": "https://doi.org/10.1234/pago",
                           "authorships": [], "open_access": {"oa_status": "closed"}}}

    def traer(url):
        for doi, w in obras.items():
            if url.endswith(doi):
                return {"message": {"title": [w["title"]]}} if "crossref" in url else w
        raise OSError("no")

    abrir = lambda req, timeout: _Resp(200, "application/pdf", pdf)  # noqa: E731
    sin_versiones = lambda **k: {"versiones": [], "errores": [], "correo_al_autor": {"asunto": "x"}}  # noqa: E731
    r = I.procesar("https://doi.org/10.1234/ok", rutas, traer=traer, abrir=abrir, buscar=sin_versiones)
    assert r["estado"].startswith("Listo para fichar")
    texto = (rutas["txt"] / "10-1234-ok.txt").read_text(encoding="utf-8")
    assert "=== Página 1 ===" in texto and "Hallazgo de prueba" in texto

    (rutas["notas"] / "10-1234-ok.md").write_text("# ficha", encoding="utf-8")
    assert I.procesar("10.1234/ok", rutas, traer=traer, abrir=abrir, buscar=sin_versiones)["estado"] == "Omitido (ya existe)"
    (rutas["pdf"] / "10-1234-ok.pdf").write_bytes(b"<html>login</html>" + b" " * 9000)
    r = I.procesar("10.1234/ok", rutas, reprocesar=True, traer=traer, abrir=abrir, buscar=sin_versiones)
    assert "borrado" in r["detalle"] and I.es_pdf(rutas["pdf"] / "10-1234-ok.pdf")

    r = I.procesar("10.1234/pago", rutas, traer=traer, abrir=abrir, buscar=sin_versiones)
    I.procesar("10.1234/pago", rutas, traer=traer, abrir=abrir, buscar=sin_versiones)
    assert r["estado"] == "Pendiente: sin versión abierta"
    filas = list(csv.DictReader(rutas["pendientes"].open(encoding="utf-8")))
    assert [f["doi"] for f in filas] == ["10.1234/pago"]

"""El informe final en PDF, Word y Excel: aviso, ficha, informe, check-list, IPERC y fotos."""

from __future__ import annotations

import base64
import io
import re
import zipfile
import xml.etree.ElementTree as ET

import pytest

pytest.importorskip("playwright.sync_api", reason="Playwright no esta instalado")

from navegador import HAY_CHROMIUM  # noqa: E402
from test_app_navegador import servidor  # noqa: E402,F401
from test_documentos import _paginas, _pdf, _texto, orden, pw  # noqa: E402,F401

pytestmark = pytest.mark.skipif(not HAY_CHROMIUM, reason="no hay Chromium disponible")

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
S = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def _llenar(pg, campos):
    pg.evaluate("""(c) => { for (const [sel, v] of c) { const n = document.querySelector(sel); n.value = v;
        n.dispatchEvent(new Event('input', {bubbles: true})); n.dispatchEvent(new Event('change', {bubbles: true})); } }""",
                campos)


@pytest.fixture(scope="module")
def final(orden):
    pg = orden
    _llenar(pg, [("#m-o-aviso-codigo", "M1 - Maintenance Request"), ("#m-o-aviso-planta", "P001"),
                 ("#m-o-aviso-prioridad", "No urgente"), ("#m-o-aviso-partes", "Radiador"),
                 ("#m-o-ot-operaciones-0-claseCapacidad", "HR"),
                 ("#m-o-ot-operaciones-0-textoLargo", "Inspección eléctrica y arranque del grupo."),
                 ("#m-o-ot-maf", "Sin MAF asociado"), ("#m-o-ot-condiciones-llenaVacia", "FUL")])
    pg.click("[data-accion=aviso-modelo]")
    pg.click("[data-accion=agregar-material]")
    _llenar(pg, [("#m-o-ot-materiales-0-descripcion", "Desengrasante industrial"), ("#m-o-ot-materiales-0-cantidad", "2")])
    pg.click("[data-sn='aviso.averia'][data-valor=false]")
    return pg


def _bytes(pg, expr):
    b64 = pg.evaluate("""async (e) => { const b = await eval(e);
      const u = new Uint8Array(await b.arrayBuffer()); let s = '';
      for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
      return btoa(s); }""", expr)
    return base64.b64decode(b64)


def test_lo_viejo_se_abre_con_aviso_vacio(final):
    a = final.evaluate("() => MANT.modelo.normalizar.mantenimiento({tag: 'X1'})")
    assert a["aviso"]["codigo"] == "" and a["aviso"]["averia"] is None
    assert a["ot"]["materiales"] == [] and a["ot"]["condiciones"]["accesoRestringido"] is None
    assert a["ot"]["operaciones"][0]["textoLargo"] == ""


def test_texto_modelo_solo_si_el_tecnico_lo_pide(final):
    m = final.evaluate("() => MANT.ordenes.actual()")
    assert m["aviso"]["textoLargo"].startswith("EQUIPO REQUIERE INSPECCIÓN COMPLETA")
    final.on("dialog", lambda d: d.dismiss())
    final.click("[data-accion=aviso-modelo]")      # ya hay texto: pregunta y no lo pisa
    assert final.evaluate("() => MANT.ordenes.actual().aviso.textoLargo") == m["aviso"]["textoLargo"]


def test_aviso_pdf_en_dos_paginas(final, tmp_path):
    datos, ruta = _pdf(final, ["aviso"], tmp_path, "aviso.pdf")
    assert _paginas(datos) == 2
    t = _texto(ruta)
    for esperado in ("Notification For Plant Maintenance", "Notification Information", "M1 - Maintenance Request",
                     "P001", "Task Information", "INSP. RUTINARIA",  # la descripción viene de la OT
                     "Task Description - Long Text", "EQUIPO REQUIERE INSPECCIÓN COMPLETA", "TIEMPO: 6,5 h",
                     "Remember HIRA before you start the task", "Notification Item Feedback", "Radiador",
                     "Down Time Details", "Breakdown (Y/N)", "Signatures", "Person Performing Task",
                     "Supervisor (Foreman)", "Técnico eléctrico"):
        assert esperado in t, esperado


def test_ficha_con_texto_largo_maf_condiciones_y_materiales(final, tmp_path):
    datos, ruta = _pdf(final, ["ficha"], tmp_path, "ficha.pdf")
    assert _paginas(datos) == 2
    t = _texto(ruta)
    for esperado in ("Clase", "Texto Largo", "Inspección eléctrica y arranque", "Detalle MAF", "Sin MAF asociado",
                     "Condición y Restricciones", "FUL", "Lista de Materiales", "Desengrasante industrial",
                     "Desviaciones", "Tarea Real (Resumen Hrs Hombre)", "Hacer notificación final"):
        assert esperado in t, esperado


def test_word_con_todo_y_las_fotos(final):
    datos = _bytes(final, "MANT.documentos.docx(MANT.ordenes.actual())")
    z = zipfile.ZipFile(io.BytesIO(datos))
    assert z.testzip() is None
    nombres = z.namelist()
    for parte in ("[Content_Types].xml", "_rels/.rels", "word/document.xml", "word/styles.xml",
                  "word/_rels/document.xml.rels"):
        assert parte in nombres, parte
    raiz = ET.fromstring(z.read("word/document.xml"))     # XML bien formado
    texto = "\n".join("".join(t.text or "" for t in p.iter(W + "t")) for p in raiz.iter(W + "p"))
    for esperado in ("Notification For Plant Maintenance", "EQUIPO REQUIERE INSPECCIÓN COMPLETA",
                     "Ficha de trabajo para Mantenimiento", "Desengrasante industrial", "Detalle MAF",
                     "INFORME TÉCNICO DE GRUPO ELECTRÓGENO", "MINERA DE PRUEBA", "3.1", "Nivel de aceite",
                     "6. Parámetros de operación y prueba", "441", "Panal con polvo", "8. Grupo operativo",
                     "CHECK-LIST DE BATERÍAS", "Verificación de estados de alerta", "ANEXO FOTOGRÁFICO",
                     "c15 · Radiador"):
        assert esperado in texto, esperado
    # Las dos fotos van dentro, cada una con su relación (la del hallazgo en el
    # resumen es la misma del anexo: no se duplica)
    medios = [n for n in nombres if n.startswith("word/media/")]
    assert len(medios) == 2
    rels = z.read("word/_rels/document.xml.rels").decode()
    assert rels.count('relationships/image"') == 2
    assert all(z.read(n)[:2] == b"\xff\xd8" for n in medios), "JPEG"
    # Un documento por página: salto antes de cada uno salvo el primero
    assert z.read("word/document.xml").decode().count('w:type="page"') == 5   # resumen + 5
    # A4
    assert 'w:w="11906" w:h="16838"' in z.read("word/document.xml").decode()


def _hojas(datos):
    z = zipfile.ZipFile(io.BytesIO(datos))
    libro = ET.fromstring(z.read("xl/workbook.xml"))
    nombres = [h.get("name") for h in libro.iter(S + "sheet")]
    hojas = {}
    for i, n in enumerate(nombres):
        raiz = ET.fromstring(z.read(f"xl/worksheets/sheet{i + 1}.xml"))
        celdas = {}
        for c in raiz.iter(S + "c"):
            v = c.find(S + "v")
            t = c.find(f"{S}is/{S}t")
            celdas[c.get("r")] = float(v.text) if v is not None else (t.text if t is not None else None)
        hojas[n] = celdas
    return z, nombres, hojas


def test_excel_una_hoja_por_documento(final):
    datos = _bytes(final, "MANT.documentos.xlsx(MANT.ordenes.actual())")
    z, nombres, hojas = _hojas(datos)
    assert z.testzip() is None
    assert nombres == ["Resumen", "Aviso", "Ficha de trabajo", "Informe técnico", "Check-list baterías", "Fotos"]
    assert all(len(n) <= 31 for n in nombres)
    aviso = hojas["Aviso"]
    assert aviso["A1"] == "Notification For Plant Maintenance"
    assert "P001" in aviso.values() and "M1 - Maintenance Request" in aviso.values()
    assert any(isinstance(v, str) and v.startswith("EQUIPO REQUIERE") for v in aviso.values())
    inf = hojas["Informe técnico"]
    assert 441.0 in inf.values(), "lo medido va como número, no como texto"
    assert "Nivel de aceite" in inf.values() and "MINERA DE PRUEBA" in inf.values()
    ficha = hojas["Ficha de trabajo"]
    assert "Desengrasante industrial" in ficha.values() and 2.0 in ficha.values()
    assert "Demora: Traslado y sin transp." in ficha.values()
    fotos = hojas["Fotos"]
    assert any(isinstance(v, str) and v.startswith("c15 · Radiador") for v in fotos.values())
    assert "Observado: Panal con polvo, se limpió" in fotos.values()
    assert "Verificación de estados de alerta" in " ".join(v for v in hojas["Check-list baterías"].values() if isinstance(v, str))
    estilos = z.read("xl/styles.xml").decode()
    assert "Cambria" in estilos and "Arial" not in estilos and "wrapText" in estilos


def test_botones_de_word_y_excel(final):
    for fmt in ("docx", "xlsx"):
        with final.expect_download() as d:
            final.click(f"#m-orden [data-doc-formato={fmt}] >> nth=0")
        assert d.value.suggested_filename == f"documentos-C450D6-OT4017300492.{fmt}"


def test_pdf_completo_empieza_por_el_resumen(final, tmp_path):
    cuales = final.evaluate("() => MANT.documentos.todos(MANT.ordenes.actual())")
    assert cuales == ["resumen", "aviso", "ficha", "informe", "baterias", "anexo"]
    datos, ruta = _pdf(final, cuales, tmp_path, "todo.pdf")
    assert _paginas(datos) == 1 + 2 + 2 + 2 + 1 + 1
    t = _texto(ruta)
    assert t.index("RESUMEN DE LA ORDEN") < t.index("Notification For Plant Maintenance") < t.index("Ficha de trabajo") < t.index("INFORME TÉCNICO")


def test_resumen_dice_resultado_hallazgos_y_pendientes(final, tmp_path):
    """Lo primero que lee el supervisor: resultado, hallazgos con foto, lo medido y lo pendiente."""
    c = final.evaluate("() => MANT.documentos.contenido(MANT.ordenes.actual(), ['resumen'])[0]")
    assert c["hoja"] == "Resumen" and c["titulo"].startswith("RESUMEN DE LA ORDEN")
    textos = " ".join(str(x) for b in c["bloques"] for x in (b.get("texto"), b.get("filas")) if x)
    assert "APTO PARA OPERAR" in textos or "APTITUD SIN DECLARAR" in textos or "NO APTO" in textos
    assert "Radiador" in textos and "Panal con polvo, se limpió" in textos
    fotos = [b for b in c["bloques"] if b["t"] == "fotos"]
    assert fotos and fotos[0]["lista"][0]["id"], "la foto del hallazgo va al Word"
    datos, ruta = _pdf(final, ["resumen"], tmp_path, "resumen.pdf")
    t = _texto(ruta)
    assert "RESUMEN DE LA ORDEN" in t and "Hallazgos (1)" in t and "OBSERVADO · Radiador" in t
    assert b"/Subtype /Image" in datos or b"/Subtype/Image" in datos, "la foto del hallazgo sale en el resumen"
    # Excel: hoja propia, sin repetir la tabla de fotos
    z = zipfile.ZipFile(io.BytesIO(_bytes(final, "MANT.documentos.xlsx(MANT.ordenes.actual(), ['resumen'])")))
    assert "Resumen" in z.read("xl/workbook.xml").decode()


def test_items_del_informe_desde_las_fotos(final):
    """El técnico ya marcó las fotos: los ítems 3.x/4.x vacíos se proponen, no se llenan solos."""
    r = final.evaluate("""() => {
      const M = MANT.modelo, m = M.mantenimiento('T1');
      m.estados.c13 = {estado: 'OK'}; m.estados.c15 = {estado: 'OBS'};
      m.estados.c18 = {estado: 'FALLA'}; m.estados.g04 = {estado: 'OK'}; m.estados.g06 = {estado: 'OK'};
      m.informe.motor['3.2'] = 'NA'; m.estados.c14 = {estado: 'OK'};
      return M.itemsDesdeFotos(m).map(x => x.item + '=' + x.valor);
    }""")
    assert "3.1=OK" in r and "3.10=NO" in r and "4.1.4=OK" in r
    assert not any(x.startswith("3.2=") for x in r), "lo ya marcado no se toca"
    assert not any(x.startswith(("3.7=", "3.8=", "3.9=")) for x in r), "con falla de fugas elige el técnico"

"""Orquestación de un video completo, por etapas y reanudable.

    guion ─► voz (por escena) ─► línea de tiempo ─► visuales (por escena)
          ─► audio (voz+música, -14 LUFS) ─► subtítulos ─► montaje ─► MP4
          ─► miniatura + metadatos + auditoría

Cada resultado intermedio se guarda en ``<salida>/<slug>/trabajo`` con una
clave de contenido. Si el proceso se corta (o se cambia una sola escena),
volver a ejecutar reutiliza todo lo que sigue siendo válido: no se paga dos
veces la misma voz ni se renderiza dos veces la misma infografía.
"""

from __future__ import annotations

import hashlib
import json
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path

from .config import Config, exigir_herramientas
from .errores import ErrorMonetizacion
from .modelos import Atribucion, ClipEscena, Escena, Guion, Locucion, Palabra, Tramo, Visual
from .monetizacion import (
    Hallazgo,
    auditar_guion,
    auditar_render,
    informe,
    leer_registro,
    registrar,
    registrar_stock,
    stock_de_otros_videos,
)
from .multimedia import audio as m_audio
from .multimedia import montaje, subtitulos
from .multimedia.ffmpeg import es_valido, ffmpeg, verificar
from .publicacion import escribir_paquete, miniatura
from .registro import a_archivo, de_escena, obtener, quitar
from .visuales.selector import Selector
from .voz.base import ProveedorVoz

log = obtener("pipeline")
# Respiro tras cada frase: sin él la narración suena atropellada entre escenas.
RESPIRO = 0.25
# Se sube cuando cambia CÓMO se dibuja un visual: invalida la caché de clips
# aunque el guion no haya cambiado (si no, se reutilizarían dibujos viejos).
VERSION_VISUALES = 4  # 3: frase animada de respaldo; 4: fondo vivo compartido por todas las escenas


@dataclass
class Opciones:
    usar_remotion: bool = True
    usar_stock: bool = True
    # Detener si la auditoría encuentra bloqueos. La parte del guion se revisa
    # ANTES de sintetizar la voz: no se paga ElevenLabs por un video que no
    # se podrá monetizar.
    estricto: bool = False
    # Además del MP4, armar para_editar/ (escenas sueltas, voz, música, SRT)
    # para retocar en Filmora u otro editor de escritorio.
    para_editar: bool = False


@dataclass
class Resultado:
    carpeta: Path
    video: Path
    duracion: float
    hallazgos: list[Hallazgo] = field(default_factory=list)


def _clave(*partes: object) -> str:
    return hashlib.sha256(json.dumps(partes, sort_keys=True, default=str, ensure_ascii=False).encode()).hexdigest()[:20]


def secuencia(guion: Guion, cfg: Config) -> list[tuple[str, Escena]]:
    """Escenas en orden con su capítulo.

    Añade una tarjeta animada sin narración al inicio de cada capítulo (salvo
    el gancho, que debe enganchar sin pausas) y la pantalla final si falta.
    Las tarjetas son visual propio puro y marcan el ritmo del documental.
    """
    escenas: list[tuple[str, Escena]] = []
    m = cfg.monetizacion
    for i, c in enumerate(guion.capitulos):
        if i > 0 and m.tarjetas_capitulo and c.escenas[0].visual.tipo != "titular":
            tarjeta = Escena(
                id=f"capitulo{i:02d}",
                narracion="",
                visual=Visual(tipo="titular", datos={"antetitulo": f"Capítulo {i}", "titulo": c.titulo}),
            )
            escenas.append((c.titulo, tarjeta))
        escenas += [(c.titulo, e) for e in c.escenas]
    if cfg.video.pantalla_final_segundos > 0 and escenas and escenas[-1][1].visual.tipo != "final":
        final = Escena(id="final", narracion=cfg.canal.llamado_final, visual=Visual(tipo="final"))
        escenas.append((escenas[-1][0], final))
    return escenas


# --- Etapa 1: voz -----------------------------------------------------------------


def _silencio(destino: Path, segundos: float) -> Locucion:
    """Audio vacío para las escenas sin narración (tarjetas de capítulo)."""
    ruta = destino.with_suffix(".wav")
    if not es_valido(ruta, duracion=segundos, audio=True, tolerancia=0.05):
        ffmpeg(["-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", f"{segundos:.3f}", str(ruta)], "silencio")
    return Locucion(ruta, verificar(ruta, audio=True).duracion, [])


def _vecina(escenas: list[tuple[str, Escena]], i: int, paso: int) -> str:
    """Narración no vacía más cercana (contexto de entonación para ElevenLabs)."""
    j = i + paso
    while 0 <= j < len(escenas):
        if escenas[j][1].narracion:
            return escenas[j][1].narracion
        j += paso
    return ""


def _voz(escenas: list[tuple[str, Escena]], voz: ProveedorVoz, carpeta: Path, cfg: Config) -> dict[str, Locucion]:
    carpeta.mkdir(parents=True, exist_ok=True)
    resultado: dict[str, Locucion] = {}
    for i, (_, escena) in enumerate(escenas):
        slog = de_escena(log, escena.id)
        if not escena.narracion:
            resultado[escena.id] = _silencio(carpeta / escena.id, cfg.monetizacion.segundos_tarjeta_capitulo)
            continue
        clave = _clave(escena.narracion, voz.huella())
        meta = carpeta / f"{escena.id}.json"
        if meta.is_file():
            datos = json.loads(meta.read_text(encoding="utf-8"))
            ruta = Path(datos["audio"])
            if datos.get("clave") == clave and es_valido(ruta, audio=True):
                resultado[escena.id] = Locucion(ruta, datos["duracion"], [Palabra(**p) for p in datos["palabras"]])
                slog.debug("voz reutilizada")
                continue
        anterior, siguiente = _vecina(escenas, i, -1), _vecina(escenas, i, 1)
        slog.info("voz %d/%d (%s, %d caracteres)", i + 1, len(escenas), voz.nombre, len(escena.narracion))
        loc = voz.sintetizar(escena.narracion, carpeta / escena.id, anterior, siguiente)
        meta.write_text(json.dumps({
            "clave": clave, "audio": str(loc.audio), "duracion": loc.duracion,
            "palabras": [asdict(p) for p in loc.palabras],
        }, ensure_ascii=False), encoding="utf-8")
        resultado[escena.id] = loc
    return resultado


# --- Etapa 2: línea de tiempo ------------------------------------------------------


def linea_de_tiempo(escenas: list[tuple[str, Escena]], voces: dict[str, Locucion], cfg: Config) -> list[Tramo]:
    tramos: list[Tramo] = []
    inicio = 0.0
    for capitulo, escena in escenas:
        loc = voces[escena.id]
        duracion = loc.duracion + escena.pausa + (RESPIRO if escena.narracion else 0.0)
        if escena.visual.tipo == "final":
            duracion = max(duracion, cfg.video.pantalla_final_segundos)
        tramos.append(Tramo(escena=escena, capitulo=capitulo, inicio=round(inicio, 3), duracion=round(duracion, 3), locucion=loc))
        inicio += round(duracion, 3)
    return tramos


# --- Etapa 3: visuales -------------------------------------------------------------


def _visuales(tramos: list[Tramo], selector: Selector, carpeta: Path, cfg: Config,
              rango: tuple[int, int] | None = None) -> dict[str, ClipEscena]:
    """Clips de las escenas ``tramos[desde:hasta]`` (todas si no hay rango)."""
    carpeta.mkdir(parents=True, exist_ok=True)
    T = cfg.video.transicion_segundos
    desde, hasta = rango or (0, len(tramos))
    clips: dict[str, ClipEscena] = {}
    for i in range(desde, hasta):
        tramo = tramos[i]
        escena = tramo.escena
        slog = de_escena(log, escena.id)
        # Todas menos la última DEL TRAMO duran T de más: es el solape del
        # fundido. Entre tramos el corte es seco (se unen sin recodificar).
        duracion = round(tramo.duracion + (T if i + 1 < hasta else 0.0), 3)
        clave = _clave(VERSION_VISUALES, asdict(escena.visual), escena.narracion if escena.visual.tipo == "stock" else "",
                       duracion, asdict(cfg.video))
        destino = carpeta / f"{escena.id}.mp4"
        meta = carpeta / f"{escena.id}.json"
        if meta.is_file() and es_valido(destino, duracion=duracion, video=True, tolerancia=0.15):
            datos = json.loads(meta.read_text(encoding="utf-8"))
            if datos.get("clave") == clave:
                clip = ClipEscena(destino, datos["propio"], [Atribucion(**a) for a in datos["atribuciones"]], datos["ids_stock"])
                if selector.stock is not None:
                    selector.stock.usados.update(clip.ids_stock)
                clips[escena.id] = clip
                if datos.get("respaldo"):
                    selector.respaldos[escena.id] = datos["respaldo"]
                slog.debug("visual reutilizado")
                continue
        slog.info("visual %d/%d: %s (%.1f s)", i + 1, len(tramos), escena.visual.tipo, duracion)
        clip = selector.generar(escena, duracion, destino)
        meta.write_text(json.dumps({
            "clave": clave, "propio": clip.propio, "ids_stock": clip.ids_stock,
            "atribuciones": [asdict(a) for a in clip.atribuciones],
            "respaldo": selector.respaldos.get(escena.id, ""),
        }, ensure_ascii=False), encoding="utf-8")
        clips[escena.id] = clip
    return clips


# --- Orquestación ------------------------------------------------------------------
#
# Tres etapas que también pueden correr en máquinas distintas (CI en paralelo):
#   preparar  → auditoría del guion, voz de cada escena, línea de tiempo y tramos
#   tramo k   → visuales de sus escenas, fundidos, subtítulos → parte_k.mp4
#   ensamblar → audio, unión de tramos con -c copy, paquete de publicación
# ``producir`` las encadena en una sola máquina. Todo lo intermedio queda en
# ``trabajo/`` con claves de contenido: otra etapa (u otro job) lo reutiliza.

SEGUNDOS_POR_TRAMO = 180.0  # con 30 fps, 5400 fotogramas por job de CI


@dataclass
class Plan:
    carpeta: Path
    trabajo: Path
    tramos: list[Tramo]
    total: float
    hallazgos: list[Hallazgo]
    licencia: tuple[bool | None, str]
    previa: bool
    partes: list[tuple[int, int]]


def partir(tramos: list[Tramo], cantidad: int) -> list[tuple[int, int]]:
    """Divide las escenas en ``cantidad`` tramos contiguos de duración parecida.

    Cada corte cae en el inicio de escena más cercano al ideal, prefiriendo
    el inicio de un capítulo si está a menos de un 25 % del tramo de
    distancia: ahí el corte seco entre tramos no se nota.
    """
    n = len(tramos)
    cantidad = max(1, min(cantidad, n))
    if cantidad == 1:
        return [(0, n)]
    total = tramos[-1].inicio + tramos[-1].duracion
    largo = total / cantidad
    cortes: list[int] = []
    for j in range(1, cantidad):
        ideal = j * largo
        minimo = (cortes[-1] if cortes else 0) + 1
        maximo = n - (cantidad - j)
        candidatos = range(minimo, maximo + 1)
        capitulos = [i for i in candidatos
                     if tramos[i].capitulo != tramos[i - 1].capitulo and abs(tramos[i].inicio - ideal) <= 0.25 * largo]
        opciones = capitulos or list(candidatos)
        cortes.append(min(opciones, key=lambda i: abs(tramos[i].inicio - ideal)))
    limites = [0, *cortes, n]
    return [(limites[k], limites[k + 1]) for k in range(cantidad)]


def cantidad_de_tramos(total: float, maximo: int, segundos: float = SEGUNDOS_POR_TRAMO) -> int:
    return max(1, min(maximo, -(-int(total) // max(1, int(segundos)))))


def preparar(guion: Guion, cfg: Config, voz: ProveedorVoz, opciones: Opciones | None = None,
             partes: int = 1) -> Plan:
    """Auditoría del guion, voz y línea de tiempo. ``partes`` = tramos de render."""
    opciones = opciones or Opciones()
    exigir_herramientas("ffmpeg", "ffprobe")
    carpeta = cfg.salida / guion.slug
    trabajo = carpeta / "trabajo"
    trabajo.mkdir(parents=True, exist_ok=True)
    historial = leer_registro(cfg.salida / "registro.jsonl")

    # Auditoría del guion y de la licencia de la voz, antes de gastar nada.
    licencia = voz.licencia()
    previa = licencia[0] is False
    hallazgos = auditar_guion(guion, historial, cfg)
    if opciones.estricto:
        bloqueos = [h.mensaje for h in hallazgos if h.nivel == "bloqueo"]
        if licencia[0] is False and not previa_permitida(voz):
            bloqueos.append(f"voz sin licencia comercial: {licencia[1]}")
        if bloqueos:
            (carpeta / "auditoria.md").write_text(informe(hallazgos), encoding="utf-8")
            raise ErrorMonetizacion("guion no monetizable, no se sintetiza la voz:\n- " + "\n- ".join(bloqueos))
    log.info("voz: %s", licencia[1] or voz.nombre)

    escenas = secuencia(guion, cfg)
    voces = _voz(escenas, voz, trabajo / "voz", cfg)
    tramos = linea_de_tiempo(escenas, voces, cfg)
    total = tramos[-1].inicio + tramos[-1].duracion
    division = partir(tramos, partes)
    log.info("duración: %.1f min en %d escenas, %d tramo(s) de render", total / 60, len(tramos), len(division))
    (trabajo / "plan.json").write_text(json.dumps({
        "slug": guion.slug, "duracion": total, "escenas": len(tramos),
        "partes": [{"desde": a, "hasta": b, "escenas": [t.escena.id for t in tramos[a:b]]} for a, b in division],
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    return Plan(carpeta, trabajo, tramos, total, hallazgos, licencia, previa, division)


def _selector(guion: Guion, cfg: Config, plan: Plan, opciones: Opciones) -> tuple[Selector, dict]:
    ruta_stock = cfg.salida / "stock_usados.jsonl"
    stock_otros = stock_de_otros_videos(ruta_stock, guion.slug) if cfg.monetizacion.stock_unico_en_canal else {}
    return Selector(cfg, plan.trabajo / "stock", opciones.usar_remotion, opciones.usar_stock, set(stock_otros)), stock_otros


def _palabras_globales(tramos: list[Tramo]) -> list[Palabra]:
    return [Palabra(p.texto, round(t.inicio + p.inicio, 3), round(t.inicio + p.fin, 3))
            for t in tramos if t.escena.visual.tipo != "final" for p in t.locucion.palabras]


def _ruta_tramo(plan: Plan, k: int) -> Path:
    return plan.trabajo / "partes" / f"parte_{k:02d}.mp4"


def renderizar_tramo(guion: Guion, cfg: Config, plan: Plan, k: int, opciones: Opciones | None = None) -> Path:
    """Visuales, fundidos y subtítulos de las escenas del tramo ``k`` → video sin audio."""
    opciones = opciones or Opciones()
    if not 0 <= k < len(plan.partes):
        raise ValueError(f"tramo {k} fuera de rango (hay {len(plan.partes)})")
    desde, hasta = plan.partes[k]
    selector, _ = _selector(guion, cfg, plan, opciones)
    clips = _visuales(plan.tramos, selector, plan.trabajo / "visual", cfg, (desde, hasta))
    propios = plan.tramos[desde:hasta]

    ass = plan.trabajo / "subtitulos.ass"
    if cfg.subtitulos.quemados and not ass.is_file():
        ass.write_text(subtitulos.a_ass(_palabras_globales(plan.tramos), cfg), encoding="utf-8")

    fps = cfg.video.fps
    inicio = propios[0].inicio
    fin = propios[-1].inicio + propios[-1].duracion
    fotogramas = round(fin * fps) - round(inicio * fps)
    destino = _ruta_tramo(plan, k)
    destino.parent.mkdir(parents=True, exist_ok=True)
    mudo = destino.with_suffix(".mudo.mp4")
    montaje.encadenar([clips[t.escena.id].ruta for t in propios], [t.duracion for t in propios], mudo, cfg)
    montaje.exportar_tramo(mudo, destino, cfg, round(inicio * fps) / fps, fotogramas,
                           ass if cfg.subtitulos.quemados else None,
                           marca="VISTA PREVIA - NO PUBLICAR" if plan.previa else "")
    mudo.unlink(missing_ok=True)
    log.info("tramo %d/%d listo: escenas %d-%d, %d fotogramas", k + 1, len(plan.partes), desde + 1, hasta, fotogramas)
    return destino


def _clips_guardados(plan: Plan) -> tuple[dict[str, ClipEscena], dict[str, str]]:
    """Metadatos de los clips que dejaron los tramos (pueden venir de otros jobs)."""
    clips: dict[str, ClipEscena] = {}
    respaldos: dict[str, str] = {}
    for t in plan.tramos:
        meta = plan.trabajo / "visual" / f"{t.escena.id}.json"
        if not meta.is_file():
            raise ErrorMonetizacion(f"falta el visual de la escena {t.escena.id}: ¿se renderizaron todos los tramos?")
        datos = json.loads(meta.read_text(encoding="utf-8"))
        clips[t.escena.id] = ClipEscena(plan.trabajo / "visual" / f"{t.escena.id}.mp4", datos["propio"],
                                        [Atribucion(**a) for a in datos["atribuciones"]], datos["ids_stock"])
        if datos.get("respaldo"):
            respaldos[t.escena.id] = datos["respaldo"]
    return clips, respaldos


def ensamblar(guion: Guion, cfg: Config, plan: Plan, opciones: Opciones | None = None) -> Resultado:
    """Audio, unión de los tramos (-c copy) y paquete de publicación."""
    opciones = opciones or Opciones()
    tramos, trabajo, carpeta, total = plan.tramos, plan.trabajo, plan.carpeta, plan.total
    partes = [_ruta_tramo(plan, k) for k in range(len(plan.partes))]
    faltan = [p.name for p in partes if not p.is_file()]
    if faltan:
        raise ErrorMonetizacion("faltan tramos de video: " + ", ".join(faltan))
    clips, respaldos = _clips_guardados(plan)
    for t in tramos:
        t.clip = clips[t.escena.id]

    _, stock_otros = _selector(guion, cfg, plan, opciones)
    hallazgos = plan.hallazgos + auditar_render(guion, tramos, clips, respaldos, plan.licencia, stock_otros, cfg)
    (carpeta / "auditoria.md").write_text(informe(hallazgos), encoding="utf-8")
    for h in hallazgos:
        (log.warning if h.nivel == "bloqueo" else log.info)("auditoría %s: %s", h.nivel, h.mensaje)
    if opciones.estricto and any(h.nivel == "bloqueo" and h.fase == "render" for h in hallazgos if not plan.previa):
        raise ErrorMonetizacion(f"bloqueos de monetización en el render; ver {carpeta / 'auditoria.md'}")

    # Audio
    voz_unida = trabajo / "voz.wav"
    m_audio.unir_voz([(t.locucion.audio, t.duracion) for t in tramos], voz_unida)
    pista, credito_musica, efectos, avisos = _sonido(guion, cfg, tramos, trabajo, total)
    if avisos:
        hallazgos += avisos
        (carpeta / "auditoria.md").write_text(informe(hallazgos), encoding="utf-8")
    audio_final = trabajo / "audio.wav"
    m_audio.mezclar(voz_unida, pista, audio_final, total, cfg, efectos)
    (carpeta / "subtitulos.srt").write_text(subtitulos.a_srt(_palabras_globales(tramos)), encoding="utf-8")

    # Video: una vista previa lleva marca de agua y otro nombre de archivo, así
    # es imposible subirla por error creyendo que es la versión final.
    video = carpeta / (f"{guion.slug}.previa.mp4" if plan.previa else f"{guion.slug}.mp4")
    montaje.unir_tramos(partes, audio_final, video, total)

    # Publicación
    fotograma = _fotograma_miniatura(tramos, trabajo)
    miniatura(guion.miniatura or guion.titulo, fotograma, carpeta / "miniatura.jpg", cfg)
    atribuciones = [a for t in tramos for a in clips[t.escena.id].atribuciones]
    escribir_paquete(carpeta, guion, tramos, atribuciones, credito_musica, sintetica=True, previa=plan.previa)
    registrar(cfg.salida / "registro.jsonl", guion, total, previa=plan.previa)
    registrar_stock(cfg.salida / "stock_usados.jsonl", guion.slug, [i for c in clips.values() for i in c.ids_stock])
    if opciones.para_editar:
        from . import edicion

        edicion.exportar(guion, tramos, cfg, carpeta, voz_unida, pista, efectos[0][0] if efectos else None,
                         carpeta / "subtitulos.srt")
    return Resultado(carpeta=carpeta, video=video, duracion=total, hallazgos=hallazgos)


def _sonido(guion: Guion, cfg: Config, tramos: list[Tramo], trabajo: Path,
            total: float) -> tuple[Path | None, str, list[tuple[Path, float]], list[Hallazgo]]:
    """Música (propia o de ElevenLabs Music) y golpes de capítulo (ElevenLabs Sound Effects).

    Con ``musica_ia = "auto"`` un fallo de ElevenLabs (cuota, plan, red) no
    tumba el render: el video sale sin música o sin efectos y queda avisado.
    """
    from . import sonido
    from .errores import DocumentalError

    pista = m_audio.elegir_musica(cfg.carpeta_musica, guion.slug)
    credito = m_audio.creditos_musica(pista)
    efectos: list[tuple[Path, float]] = []
    avisos: list[Hallazgo] = []
    generador = None
    try:
        if sonido.usar_musica_ia(cfg, pista is not None):
            generador = sonido.SonidoElevenLabs(cfg)
            pista, credito = generador.musica(cfg.audio.prompt_musica, total, trabajo / "sonido"), sonido.CREDITO
        if sonido.usar_efectos(cfg):
            generador = generador or sonido.SonidoElevenLabs(cfg)
            golpe = generador.efecto(cfg.audio.prompt_efecto, 2.0, trabajo / "sonido")
            efectos = [(golpe, t.inicio) for t in tramos if t.escena.id.startswith("capitulo")]
            credito = credito or sonido.CREDITO
    except DocumentalError as e:
        if cfg.audio.musica_ia == "si":
            raise
        log.warning("ElevenLabs no disponible para música/efectos: %s", e)
        avisos.append(Hallazgo("aviso", f"Sin música ni efectos de ElevenLabs: {e}", "render"))
    if generador is not None:
        avisos.append(Hallazgo("aviso", "Música/efectos generados con ElevenLabs: para monetizar, la cuenta debe "
                                        "tener un plan de pago (el gratuito no da licencia comercial).", "render"))
    if pista is None:
        log.warning("sin música de fondo (pon pistas con licencia en %s o define ELEVENLABS_API_KEY)", cfg.carpeta_musica)
    return pista, credito, efectos, avisos


def producir(guion: Guion, cfg: Config, voz: ProveedorVoz, opciones: Opciones | None = None) -> Resultado:
    """Produce el video completo y su paquete de publicación en esta máquina (un solo tramo)."""
    opciones = opciones or Opciones()
    carpeta = cfg.salida / guion.slug
    carpeta.mkdir(parents=True, exist_ok=True)
    manejador = a_archivo(carpeta / "render.log.jsonl")
    t0 = time.monotonic()
    try:
        log.info("«%s» → %s", guion.titulo, carpeta)
        plan = preparar(guion, cfg, voz, opciones, partes=1)
        renderizar_tramo(guion, cfg, plan, 0, opciones)
        r = ensamblar(guion, cfg, plan, opciones)
        log.info("listo en %.0f s: %s", time.monotonic() - t0, r.video)
        return r
    except ErrorMonetizacion:
        raise
    except Exception:
        log.exception("el render falló; los intermedios quedan en %s para reanudar", carpeta / "trabajo")
        raise
    finally:
        quitar(manejador)


def previa_permitida(voz: ProveedorVoz) -> bool:
    """Una voz local declarada como vista previa no bloquea: su salida va marcada."""
    return not getattr(voz, "comercial", True)


def _fotograma_miniatura(tramos: list[Tramo], trabajo: Path) -> Path | None:
    """Toma un fotograma del primer clip de stock (suele ser el más llamativo)."""
    for t in tramos:
        if t.clip is not None and not t.clip.propio and t.clip.ruta.is_file():
            salida = trabajo / "fotograma.jpg"
            try:
                ffmpeg(["-ss", f"{t.duracion / 2:.2f}", "-i", str(t.clip.ruta), "-frames:v", "1", "-q:v", "2", str(salida)], "fotograma miniatura")
                return salida
            except Exception as e:  # la miniatura no debe tumbar un render terminado
                log.warning("no se pudo extraer el fotograma para la miniatura: %s", e)
                return None
    return None

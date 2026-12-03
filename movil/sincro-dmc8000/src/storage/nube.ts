/**
 * Cliente mínimo de Supabase con fetch (Auth por código al correo + PostgREST).
 * Sin supabase-js: la app solo necesita cuatro llamadas.
 */
import type { FilaNube, SesionNube } from "../domain/nube";

export class ErrorNube extends Error {
  constructor(message: string, readonly estado: number) { super(message); }
}

export interface ConfigNube { url: string; anonKey: string }

/** Lee VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY; sin ellas la app queda solo local. */
export function configDesdeEntorno(env: Record<string, string | undefined>): ConfigNube | null {
  const url = env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();
  // https siempre; http solo para un Supabase local (supabase start).
  if (!url || !anonKey || !/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$))/.test(url)) return null;
  return { url, anonKey };
}

type Fetch = typeof fetch;
const TABLA = "pruebas_sincronismo";

export class ClienteNube {
  constructor(private readonly cfg: ConfigNube, private readonly fetchFn: Fetch = (...a) => fetch(...a)) {}

  private async pedir(ruta: string, init: RequestInit & { token?: string } = {}): Promise<Response> {
    const { token, headers, ...resto } = init;
    let r: Response;
    try {
      r = await this.fetchFn(`${this.cfg.url}${ruta}`, {
        ...resto,
        headers: {
          apikey: this.cfg.anonKey,
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
      });
    } catch {
      throw new ErrorNube("Sin conexión con la nube", 0);
    }
    if (!r.ok) {
      let detalle = "";
      try { const j = (await r.json()) as { msg?: string; message?: string; error_description?: string }; detalle = j.msg ?? j.message ?? j.error_description ?? ""; } catch { /* sin cuerpo */ }
      const base = r.status === 401 ? "Sesión vencida o no válida" : r.status === 429 ? "Demasiados intentos: espere un momento" : `Error ${r.status} de la nube`;
      throw new ErrorNube(detalle ? `${base}: ${detalle}` : base, r.status);
    }
    return r;
  }

  async enviarCodigo(email: string): Promise<void> {
    await this.pedir("/auth/v1/otp", { method: "POST", body: JSON.stringify({ email: email.trim(), create_user: true }) });
  }

  private sesionDe(j: { access_token?: string; refresh_token?: string; expires_in?: number; user?: { email?: string } }, email: string, ahora: number): SesionNube {
    if (!j.access_token || !j.refresh_token || !j.expires_in) throw new ErrorNube("Respuesta de sesión incompleta", 500);
    return { accessToken: j.access_token, refreshToken: j.refresh_token, venceEn: ahora + j.expires_in * 1000, email: j.user?.email ?? email };
  }

  async verificarCodigo(email: string, codigo: string, ahora: number): Promise<SesionNube> {
    let r: Response;
    try {
      r = await this.pedir("/auth/v1/verify", { method: "POST", body: JSON.stringify({ type: "email", email: email.trim(), token: codigo.trim() }) });
    } catch (e) {
      if (e instanceof ErrorNube && (e.estado === 400 || e.estado === 403)) throw new ErrorNube("Código incorrecto o vencido: pida uno nuevo", e.estado);
      throw e;
    }
    return this.sesionDe(await r.json(), email.trim(), ahora);
  }

  async renovar(s: SesionNube, ahora: number): Promise<SesionNube> {
    const r = await this.pedir("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: JSON.stringify({ refresh_token: s.refreshToken }) });
    return this.sesionDe(await r.json(), s.email, ahora);
  }

  /** Inserta o vuelve a enviar (idempotente por id). La base rechaza cambios que no sean anular. */
  async subir(s: SesionNube, filas: FilaNube[]): Promise<void> {
    if (filas.length === 0) return;
    await this.pedir(`/rest/v1/${TABLA}?on_conflict=id`, {
      method: "POST", token: s.accessToken,
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(filas),
    });
  }

  /**
   * Filas posteriores al cursor (actualizado, id), en ese orden; de a 500. El id desempata las filas con la
   * misma marca: sin él, las que quedaran en el borde de una página se perderían.
   */
  async bajar(s: SesionNube, desde: { actualizado: string; id: string } | null): Promise<FilaNube[]> {
    const filtro = desde
      ? `&or=${encodeURIComponent(`(actualizado.gt."${desde.actualizado}",and(actualizado.eq."${desde.actualizado}",id.gt."${desde.id}"))`)}`
      : "";
    const r = await this.pedir(`/rest/v1/${TABLA}?select=*&order=actualizado.asc,id.asc&limit=500${filtro}`, { token: s.accessToken });
    const j: unknown = await r.json();
    if (!Array.isArray(j)) throw new ErrorNube("Respuesta inesperada al bajar pruebas", 500);
    return j as FilaNube[];
  }
}

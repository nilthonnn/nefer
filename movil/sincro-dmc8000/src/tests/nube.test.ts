import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { aFila, deFila, fusionar, correoValido, type FilaNube } from "../domain/nube";
import { crearPrueba, anularPrueba } from "../domain/prueba";
import { abrirDb, escribirEstadoSync, leerEstadoSync } from "../storage/db";
import { ClienteNube, ErrorNube, configDesdeEntorno } from "../storage/nube";
import { guardarPrueba, anular, listarPruebas } from "../storage/pruebas";
import { sincronizar } from "../storage/sync";

const medidas = { kVA: 1000, vGenV: 482, vRedV: 480, fGenHz: 60.05, fRedHz: 60, faseDeg: 2, rotacionCorrecta: true, tCierreMs: 60 };
const URL_SB = "https://demo.supabase.co";

/** Supabase simulado: auth por código y una tabla con las reglas de la migración. */
function supabaseFalso() {
  const tabla = new Map<string, FilaNube & { owner: string }>();
  let reloj = 0;
  const llamadas: string[] = [];
  let caido = false;
  const fetchFn = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(entrada)); const metodo = init?.method ?? "GET";
    llamadas.push(`${metodo} ${url.pathname}`);
    if (caido) throw new TypeError("Failed to fetch");
    const h = new Headers(init?.headers); const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s });
    if (h.get("apikey") !== "anon") return json({ message: "no apikey" }, 401);
    if (url.pathname === "/auth/v1/otp") return json({});
    if (url.pathname === "/auth/v1/verify") {
      const b = JSON.parse(String(init?.body));
      return b.token === "123456" ? json({ access_token: `tok-${b.email}`, refresh_token: "r1", expires_in: 3600, user: { email: b.email } }) : json({ msg: "Token has expired or is invalid" }, 403);
    }
    if (url.pathname === "/auth/v1/token") return json({ access_token: "tok-renovado@x.pe", refresh_token: "r2", expires_in: 3600 });
    const auth = h.get("Authorization")?.replace("Bearer tok-", "");
    if (!auth) return json({ message: "JWT expired" }, 401);
    if (metodo === "POST") {
      for (const f of JSON.parse(String(init?.body)) as FilaNube[]) {
        const previa = tabla.get(f.id);
        if (previa && previa.owner !== auth) return json({ message: "RLS" }, 403);
        if (previa && (previa.tag !== f.tag || JSON.stringify(previa.medidas) !== JSON.stringify(f.medidas))) return json({ message: "Una prueba registrada no se modifica" }, 400);
        tabla.set(f.id, { ...f, owner: auth, actualizado: new Date(Date.UTC(2026, 0, 1, 0, 0, ++reloj)).toISOString() });
      }
      return new Response(null, { status: 201 });
    }
    // Cursor (actualizado, id) como lo arma ClienteNube.bajar, en orden actualizado, id.
    const m = /^\(actualizado\.gt\."([^"]+)",and\(actualizado\.eq\."([^"]+)",id\.gt\."([^"]*)"\)\)$/.exec(url.searchParams.get("or") ?? "");
    const despues = (f: FilaNube) => !m || (f.actualizado ?? "") > m[1]! || ((f.actualizado ?? "") === m[2]! && f.id > m[3]!);
    const orden = (a: FilaNube, b: FilaNube) => (a.actualizado ?? "").localeCompare(b.actualizado ?? "") || a.id.localeCompare(b.id);
    const limite = Number(url.searchParams.get("limit") ?? 500);
    return json([...tabla.values()].filter((f) => f.owner === auth && despues(f)).sort(orden).slice(0, limite).map(({ owner: _o, ...f }) => f));
  }) as typeof fetch;
  return { fetchFn, tabla, llamadas, caer: (v: boolean) => { caido = v; } };
}

describe("reglas puras", () => {
  const p = crearPrueba({ sistema: "deepsea", tag: "CAT-01", medidas }, new Date("2026-01-01T00:00:00Z"), "a");
  it("ida y vuelta de una fila recalcula el resultado", () => {
    const f = { ...aFila(p), resultado: { permiteCierre: false } };
    expect(deFila(f)).toEqual(p);
  });
  it("rechaza filas no válidas", () => {
    expect(() => deFila({ ...aFila(p), sistema: "otro" })).toThrow();
    expect(() => deFila({ ...aFila(p), medidas: { ...medidas, vRedV: 0 } })).toThrow();
  });
  it("una anulación gana y nada se pisa", () => {
    const a = anularPrueba(p, "Grupo equivocado", new Date());
    expect(fusionar(undefined, p)).toEqual(p);
    expect(fusionar(p, a)?.anulada?.motivo).toBe("Grupo equivocado");
    expect(fusionar(a, p)).toBeNull();
    expect(fusionar(p, p)).toBeNull();
  });
  it("valida correo y configuración", () => {
    expect(correoValido("tec@planta.pe")).toBe(true);
    expect(correoValido("tec@")).toBe(false);
    expect(configDesdeEntorno({})).toBeNull();
    expect(configDesdeEntorno({ VITE_SUPABASE_URL: "http://x", VITE_SUPABASE_ANON_KEY: "k" })).toBeNull();
    expect(configDesdeEntorno({ VITE_SUPABASE_URL: "http://127.0.0.1:54321", VITE_SUPABASE_ANON_KEY: "k" })?.url).toBe("http://127.0.0.1:54321");
    expect(configDesdeEntorno({ VITE_SUPABASE_URL: "http://127.0.0.1.evil.com", VITE_SUPABASE_ANON_KEY: "k" })).toBeNull();
    expect(configDesdeEntorno({ VITE_SUPABASE_URL: `${URL_SB}/`, VITE_SUPABASE_ANON_KEY: "k" })).toEqual({ url: URL_SB, anonKey: "k" });
  });
});

describe("sincronización con Supabase simulado", () => {
  it("sube pendientes, baja de otro teléfono y la anulación viaja", async () => {
    const sb = supabaseFalso();
    const cliente = new ClienteNube({ url: URL_SB, anonKey: "anon" }, sb.fetchFn);
    const t1 = await abrirDb(`t-${Math.random()}`); const t2 = await abrirDb(`t-${Math.random()}`);
    await expect(cliente.verificarCodigo("tec@x.pe", "000000", 0)).rejects.toThrow(/Código incorrecto o vencido/);
    const sesion = await cliente.verificarCodigo("tec@x.pe", "123456", Date.now());
    await escribirEstadoSync(t1, { sesion }); await escribirEstadoSync(t2, { sesion });

    await guardarPrueba(t1, crearPrueba({ sistema: "deepsea", tag: "CAT-01", medidas }, new Date(), "p1"));
    expect((await leerEstadoSync(t1)).pendientes).toEqual(["p1"]);
    expect(await sincronizar(t1, cliente)).toMatchObject({ subidas: 1 });
    expect((await leerEstadoSync(t1)).pendientes).toEqual([]);

    expect(await sincronizar(t2, cliente)).toMatchObject({ subidas: 0, bajadas: 1 });
    await anular(t2, "p1", "Lectura del grupo equivocado", new Date());
    await sincronizar(t2, cliente);
    await sincronizar(t1, cliente);
    expect((await listarPruebas(t1))[0]?.anulada?.motivo).toBe("Lectura del grupo equivocado");
    expect(sb.tabla.size).toBe(1);
  });
  it("sin red los pendientes quedan en cola", async () => {
    const sb = supabaseFalso();
    const cliente = new ClienteNube({ url: URL_SB, anonKey: "anon" }, sb.fetchFn);
    const db = await abrirDb(`t-${Math.random()}`);
    await escribirEstadoSync(db, { sesion: await cliente.verificarCodigo("a@b.pe", "123456", Date.now()) });
    await guardarPrueba(db, crearPrueba({ sistema: "dmc8000", tag: "GE-01", medidas: { ...medidas, kVA: 2000 } }, new Date(), "x"));
    sb.caer(true);
    await expect(sincronizar(db, cliente)).rejects.toThrow(ErrorNube);
    expect((await leerEstadoSync(db)).pendientes).toEqual(["x"]);
    sb.caer(false);
    await sincronizar(db, cliente);
    expect((await leerEstadoSync(db)).pendientes).toEqual([]);
  });
  it("no pierde filas con la misma marca en el borde de la página", async () => {
    const sb = supabaseFalso();
    const cliente = new ClienteNube({ url: URL_SB, anonKey: "anon" }, sb.fetchFn);
    const db = await abrirDb(`t-${Math.random()}`);
    await escribirEstadoSync(db, { sesion: await cliente.verificarCodigo("a@b.pe", "123456", Date.now()) });
    const misma = "2026-02-01T00:00:00.000Z";
    for (let i = 0; i < 503; i++) {
      const p = crearPrueba({ sistema: "deepsea", tag: `CAT-${i}`, medidas }, new Date("2026-01-01T00:00:00Z"), `id-${String(i).padStart(3, "0")}`);
      sb.tabla.set(p.id, { ...aFila(p), owner: "a@b.pe", actualizado: misma });
    }
    expect(await sincronizar(db, cliente)).toMatchObject({ bajadas: 503 });
    expect((await listarPruebas(db)).length).toBe(503);
    expect(await sincronizar(db, cliente)).toMatchObject({ bajadas: 0 });
  });
  it("una anulación hecha mientras se sube queda en cola y viaja después", async () => {
    const sb = supabaseFalso();
    const db = await abrirDb(`t-${Math.random()}`);
    let anularAMedioEnvio = true;
    const fetchFn = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST" && String(entrada).includes("/rest/") && anularAMedioEnvio) {
        anularAMedioEnvio = false;
        await anular(db, "x", "Grupo equivocado", new Date());
      }
      return sb.fetchFn(entrada, init);
    }) as typeof fetch;
    const cliente = new ClienteNube({ url: URL_SB, anonKey: "anon" }, fetchFn);
    await escribirEstadoSync(db, { sesion: await cliente.verificarCodigo("a@b.pe", "123456", Date.now()) });
    await guardarPrueba(db, crearPrueba({ sistema: "deepsea", tag: "CAT-01", medidas }, new Date(), "x"));
    await sincronizar(db, cliente);
    expect((await leerEstadoSync(db)).pendientes).toEqual(["x"]);
    await sincronizar(db, cliente);
    expect((await leerEstadoSync(db)).pendientes).toEqual([]);
    expect(sb.tabla.get("x")?.anulada?.motivo).toBe("Grupo equivocado");
  });
  it("renueva la sesión por vencer y exige sesión", async () => {
    const sb = supabaseFalso();
    const cliente = new ClienteNube({ url: URL_SB, anonKey: "anon" }, sb.fetchFn);
    const db = await abrirDb(`t-${Math.random()}`);
    await expect(sincronizar(db, cliente)).rejects.toThrow(/Inicie sesión/);
    await escribirEstadoSync(db, { sesion: { accessToken: "tok-a@b.pe", refreshToken: "r1", venceEn: 1000, email: "a@b.pe" } });
    await sincronizar(db, cliente, () => 5000);
    expect((await leerEstadoSync(db)).sesion?.accessToken).toBe("tok-renovado@x.pe");
    expect(sb.llamadas).toContain("POST /auth/v1/token");
  });
});

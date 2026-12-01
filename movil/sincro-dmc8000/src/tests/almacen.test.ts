import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { abrirDb } from "../storage/db";
import { anular, guardarPrueba, listarPruebas } from "../storage/pruebas";
import { crearPrueba } from "../domain/prueba";

const medidas = { kVA: 2000, vGenV: 4170, vRedV: 4160, fGenHz: 60.05, fRedHz: 60, faseDeg: 2, rotacionCorrecta: true, tCierreMs: 80 };

describe("almacén offline", () => {
  it("guarda, filtra por TAG, no duplica y anula sin borrar", async () => {
    const db = await abrirDb(`t-${Math.random()}`);
    const p1 = crearPrueba({ tag: " ge 01 ", medidas }, new Date("2026-01-01T10:00:00Z"), "a");
    const p2 = crearPrueba({ tag: "GE-02", medidas }, new Date("2026-01-02T10:00:00Z"), "b");
    expect(p1.tag).toBe("GE-01");
    await guardarPrueba(db, p1);
    await guardarPrueba(db, p2);
    await expect(guardarPrueba(db, p1)).rejects.toThrow();
    expect((await listarPruebas(db)).map((p) => p.id)).toEqual(["b", "a"]);
    expect(await listarPruebas(db, "GE-01")).toHaveLength(1);
    await anular(db, "a", "Medida tomada en el grupo equivocado", new Date());
    const [a] = await listarPruebas(db, "GE-01");
    expect(a?.anulada?.motivo).toContain("equivocado");
    await expect(anular(db, "a", "otra vez más", new Date())).rejects.toThrow();
  });
  it("exige TAG", () => {
    expect(() => crearPrueba({ tag: "  ", medidas }, new Date(), "x")).toThrow();
  });
});

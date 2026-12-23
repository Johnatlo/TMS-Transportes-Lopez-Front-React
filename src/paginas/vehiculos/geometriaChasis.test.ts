import { describe, expect, it } from "vitest";
import { ALTO, disposicion, primeraLlanta, zonasAbajo } from "./geometriaChasis";
import { esquemaCamion, nombreCorto } from "./esquemaCamion";

const CONFIGURACIONES = ["3S3", "3S2", "2S2", "2S3", "2S1", "3", "2", null];

describe("vista desde abajo", () => {
  for (const c of CONFIGURACIONES) {
    it(`${c ?? "sin dato"}: cada zona es una parte del esquema, todas las llantas se tocan y nada se sale del dibujo`, () => {
      const d = disposicion(c);
      const z = zonasAbajo(d);
      const e = esquemaCamion(c);
      const ids = new Set(e.partes.map((p) => p.id));
      expect(z.filter((x) => !ids.has(x.parte)).map((x) => x.parte)).toEqual([]);
      expect(new Set(z.map((x) => x.parte)).size).toBe(z.length);
      const llantas = e.partes.filter((p) => p.grupo === "llantas").map((p) => p.id);
      expect(llantas.filter((id) => !z.some((x) => x.parte === id))).toEqual([]);
      for (const x of z) {
        expect(x.x).toBeGreaterThanOrEqual(0);
        expect(x.y).toBeGreaterThanOrEqual(0);
        expect(x.x + x.w).toBeLessThanOrEqual(d.ancho);
        expect(x.y + x.h).toBeLessThanOrEqual(ALTO);
        expect(x.w).toBeGreaterThan(0);
      }
      // Las llantas no se montan una sobre otra.
      const ll = z.filter((x) => x.parte.startsWith("llanta-"));
      for (const a of ll) for (const b of ll) if (a !== b) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
    });
  }

  it("ejes, quinta rueda y remolque segun la configuracion", () => {
    const m = disposicion("3S3");
    expect(m.ejes.map((e) => e.tipo)).toEqual(["direccional", "motriz", "motriz", "remolque", "remolque", "remolque"]);
    expect([m.articulado, m.quinta !== null, m.remolque !== null]).toEqual([true, true, true]);
    const r = disposicion("3");
    expect([r.articulado, r.quinta, r.remolque, r.carroceria !== null]).toEqual([false, null, null, true]);
    expect(r.ejes.map((e) => e.doble)).toEqual([false, true, true]);
    expect([primeraLlanta(1), primeraLlanta(2), primeraLlanta(4)]).toEqual([1, 3, 11]);
  });

  it("los frenos y la suspension tienen nombre corto por eje y lado", () => {
    const e = esquemaCamion("3S3");
    const corto = (id: string) => nombreCorto(e.partes.find((p) => p.id === id)!);
    expect([corto("freno-3-izq"), corto("muelle-5-der"), corto("king-pin")]).toEqual(["Freno eje 3 izq.", "Susp. eje 5 der.", "King pin"]);
    expect(e.partes.find((p) => p.id === "freno-1-der")?.nombre).toBe("Freno del eje delantero, derecho");
  });
});

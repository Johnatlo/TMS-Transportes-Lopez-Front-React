import { describe, expect, it } from "vitest";
import type { LlantaInventario } from "../../api/cliente";
import { hoyLocal, posicionesLlanta } from "./inventarioUtil";

const llanta = (id: number, vehiculoId: number | null, posicion: string | null, estado: LlantaInventario["estado"] = "MONTADA") =>
  ({ id, numero: `LL-${String(id).padStart(4, "0")}`, vehiculoId, posicion, estado }) as LlantaInventario;

describe("inventario", () => {
  it("posiciones de una 3S3 con la llanta que tiene cada una", () => {
    const p = posicionesLlanta("3S3", [llanta(1, 7, "llanta-16"), llanta(2, 8, "llanta-1"), llanta(3, null, null, "DISPONIBLE")], 7);
    expect(p).toHaveLength(22);
    expect(p.find((x) => x.id === "llanta-16")?.ocupada?.numero).toBe("LL-0001");
    expect(p.find((x) => x.id === "llanta-1")?.ocupada).toBeNull();
  });

  it("un dobletroque tiene 10 posiciones; sin vehiculo, ninguna", () => {
    expect(posicionesLlanta("3", [], 4)).toHaveLength(10);
    expect(posicionesLlanta("3S3", [], null)).toEqual([]);
  });

  it("hoy en formato AAAA-MM-DD", () => {
    expect(hoyLocal()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

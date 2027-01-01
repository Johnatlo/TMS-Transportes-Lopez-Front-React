import { describe, expect, it } from "vitest";
import type { Arreglo, LlantaInventario, MantenimientoVehiculo, SalidaRepuesto } from "../../../api/cliente";
import { historialParte, hoyLocal, kmDesde, posicionesLlanta, ultimoArreglo } from "./inventarioUtil";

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

describe("historial de una pieza", () => {
  const arreglo = (id: number, tipo: Arreglo["tipo"], parte: string | null, fecha: string, km: number | null) =>
    ({ id, tipo, parte, fecha, km, descripcion: tipo === "ACEITE" ? "Cambio de aceite" : "Arreglo", costo: 100, socio: null }) as Arreglo;
  const m: MantenimientoVehiculo = {
    arreglos: [
      arreglo(1, "ACEITE", "motor", "2026-10-01", 500_000),
      arreglo(2, "ACEITE", "motor", "2026-12-10", 512_000),
      arreglo(3, "ARREGLO", "frenos-1", "2026-12-20", 514_000),
    ],
    salidas: [{ id: 9, parte: "motor", fecha: "2026-11-15", cantidad: 2, descripcion: "Filtro de aceite", km: 508_000, costo: 80 } as SalidaRepuesto],
    llantas: [
      {
        ...llanta(5, 7, "llanta-3"),
        montadaDesde: "2026-09-01T05:00:00.000Z",
        kmMontada: 490_000,
        marca: "Michelin",
        referencia: null,
        costo: 900,
        socio: "Ana",
      } as LlantaInventario,
    ],
    odometro: 515_250,
    odometroEn: null,
  };

  it("junta arreglos y repuestos de la pieza, el mas reciente primero", () => {
    const h = historialParte(m, "motor");
    expect(h.map((e) => [e.clase, e.fecha])).toEqual([
      ["arreglo", "2026-12-10"],
      ["repuesto", "2026-11-15"],
      ["arreglo", "2026-10-01"],
    ]);
    expect(h[1].que).toBe("2 Filtro de aceite");
  });

  it("en una posicion de llanta, el montaje de la llanta que tiene", () => {
    const h = historialParte(m, "llanta-3");
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ clase: "llanta", fecha: "2026-09-01", km: 490_000, quien: "Ana" });
    expect(historialParte(m, "llanta-4")).toEqual([]);
  });

  it("ultimo cambio de aceite y km desde entonces", () => {
    const u = ultimoArreglo(m, "ACEITE");
    expect(u?.id).toBe(2);
    expect(kmDesde(u?.km ?? null, m.odometro)).toBe(3_250);
    expect(kmDesde(null, 5)).toBeNull();
    expect(kmDesde(600_000, m.odometro)).toBeNull();
    expect(ultimoArreglo(m, "ENGRASE")).toBeNull();
  });
});

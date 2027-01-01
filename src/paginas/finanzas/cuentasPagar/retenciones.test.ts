import { describe, expect, it } from "vitest";
import { calcularRetenciones, vencimientoDe } from "./retenciones";
import type { ConceptoRetencion } from "../../../api/cliente";

const compras: ConceptoRetencion = {
  id: 1,
  nombre: "Compras",
  tarifaRetefuente: 2.5,
  baseMinima: 500_000,
  tarifaReteIva: 15,
  aplicaReteIva: true,
  tarifaReteIca: 4.14,
  baseMinimaIca: 500_000,
  activo: true,
};
const proveedor = { responsableIva: true, autorretenedor: false, aplicaReteIca: true };

describe("retenciones en pantalla (igual que el servidor)", () => {
  it("la base se mira sin IVA", () => {
    expect(calcularRetenciones(1_000_000, 190_000, compras, proveedor)).toMatchObject({ retefuente: 25_000, reteiva: 28_500, reteica: 4_140 });
    expect(calcularRetenciones(450_000, 85_500, compras, proveedor)).toMatchObject({ retefuente: 0, reteiva: 0, reteica: 0 });
  });

  it("al autorretenedor no se le retiene la fuente", () => {
    expect(calcularRetenciones(1_000_000, 190_000, compras, { ...proveedor, autorretenedor: true }).retefuente).toBe(0);
  });

  it("sin proveedor o concepto no hay retenciones", () => {
    expect(calcularRetenciones(1_000_000, 0, null, proveedor).retefuente).toBe(0);
    expect(calcularRetenciones(1_000_000, 0, compras, null).retefuente).toBe(0);
  });

  it("vencimiento por dias de credito", () => {
    expect(vencimientoDe("2026-11-20", 30)).toBe("2026-12-20");
    expect(vencimientoDe("", 30)).toBe("");
  });
});

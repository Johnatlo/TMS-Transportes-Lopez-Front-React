import { describe, expect, it } from "vitest";
import { descuentosAlPeso } from "./excelCuadroCarro";

const detalle = (d: Record<string, number>) =>
  ({
    retencion: 0,
    reteIca: 0,
    anticipoRenta: 0,
    bancaria: 0,
    supertransporte: 0,
    comision: 0,
    tLopez: 0,
    descargue: 0,
    poliza: 0,
    pctEmpresa: 0,
    despachos: 0,
    otrosDescuentos: 0,
    ...d,
  }) as Parameters<typeof descuentosAlPeso>[0]["detalleDescuentos"];

describe("descuentosAlPeso", () => {
  it("deja cada descuento redondeado cuando ya cuadra", () => {
    const r = descuentosAlPeso({ flete: 1_000_000, producido: 950_000, detalleDescuentos: detalle({ retencion: 30_000, bancaria: 20_000 }) });
    expect(r.retencion).toBe(30_000);
    expect(r.bancaria).toBe(20_000);
  });

  it("los centavos los absorbe el descuento mas grande: flete - descuentos = producido al peso", () => {
    // 0,4 + 0,4 + 0,4 de centavos: redondeados suman 1 peso menos que el total.
    const d = detalle({ retencion: 10_000.4, reteIca: 5_000.4, bancaria: 2_000.4 });
    const flete = 1_000_000;
    const producido = flete - 17_001.2;
    const r = descuentosAlPeso({ flete, producido, detalleDescuentos: d });
    const suma = Object.values(r).reduce((a, b) => a + b, 0);
    expect(Math.round(flete) - suma).toBe(Math.round(producido));
    expect(r.retencion).toBe(10_001);
    expect(r.reteIca).toBe(5_000);
    expect(r.bancaria).toBe(2_000);
  });
});

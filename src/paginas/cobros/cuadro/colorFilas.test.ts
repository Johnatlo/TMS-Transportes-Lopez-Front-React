import { describe, expect, test } from "vitest";
import { claseColor, colorCuadroPagos, colorFacturaCartera, colorLiquidacion, colorPagadoCliente, colorTercero, colorViajeCartera } from "./colorFilas";

describe("color de las filas", () => {
  const cuadro = { anulado: false, facturaFechaPago: null, revisadoContabilidadPor: null, revisadoGerenciaPor: null };

  test("cuadro pagos: contabilidad naranja, gerencia amarillo, pago de la factura verde", () => {
    expect(colorCuadroPagos(cuadro)).toBeNull();
    expect(colorCuadroPagos({ ...cuadro, revisadoContabilidadPor: "Ana" })).toBe("naranja");
    expect(colorCuadroPagos({ ...cuadro, revisadoContabilidadPor: "Ana", revisadoGerenciaPor: "Luisa" })).toBe("amarillo");
    expect(colorCuadroPagos({ ...cuadro, revisadoGerenciaPor: "Luisa", facturaFechaPago: "2026-12-10" })).toBe("verde");
    expect(colorCuadroPagos({ ...cuadro, anulado: true, facturaFechaPago: "2026-12-10" })).toBeNull();
    expect(claseColor("naranja")).toBe("fila-naranja");
    expect(claseColor(null)).toBeUndefined();
  });

  test("cartera: cada viaje por su revision y la factura por el menos avanzado", () => {
    const c = { revisadoContabilidad: true, revisadoGerencia: false };
    const g = { revisadoContabilidad: true, revisadoGerencia: true };
    const n = { revisadoContabilidad: false, revisadoGerencia: false };
    expect([colorViajeCartera(c), colorViajeCartera(g), colorViajeCartera(n)]).toEqual(["naranja", "amarillo", null]);
    expect(colorFacturaCartera({ viajes: [g, g] })).toBe("amarillo");
    expect(colorFacturaCartera({ viajes: [g, c] })).toBe("naranja");
    expect(colorFacturaCartera({ viajes: [g, n] })).toBeNull();
    expect(colorFacturaCartera({ viajes: [] })).toBeNull();
  });

  test("liquidacion de viajes: naranja, amarillo (gerencia o pagado por el cliente) y verde al revisar los descuentos", () => {
    const f = { rentRevisadoEn: null, fechaPagoEmpresa: null, revisadoContabilidad: false, revisadoGerencia: false };
    expect(colorLiquidacion(f)).toBeNull();
    expect(colorLiquidacion({ ...f, revisadoContabilidad: true })).toBe("naranja");
    expect(colorLiquidacion({ ...f, revisadoContabilidad: true, revisadoGerencia: true })).toBe("amarillo");
    expect(colorLiquidacion({ ...f, fechaPagoEmpresa: "2026-12-10" })).toBe("amarillo");
    expect(colorLiquidacion({ ...f, fechaPagoEmpresa: "2026-12-10", rentRevisadoEn: "2026-12-11T10:00:00Z" })).toBe("verde");
  });

  test("pago a terceros: amarillo cuando paga el cliente y verde cuando se le paga al tercero", () => {
    const v = { anulado: false, fechaPagoSaldo: null, facturaFechaPago: null };
    expect(colorTercero(v)).toBeNull();
    expect(colorTercero({ ...v, facturaFechaPago: "2026-12-10" })).toBe("amarillo");
    expect(colorTercero({ ...v, facturaFechaPago: "2026-12-10", fechaPagoSaldo: "2026-12-12" })).toBe("verde");
  });

  test("conductores y vehiculos: verde cuando paga el cliente", () => {
    expect(colorPagadoCliente({ pagadoCliente: true })).toBe("verde");
    expect(colorPagadoCliente({ pagadoCliente: false })).toBeNull();
  });
});

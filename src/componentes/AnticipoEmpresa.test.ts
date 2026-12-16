import { describe, expect, test } from "vitest";
import { columnasAnticipoEmpresa, textoAnticipoEmpresa } from "./AnticipoEmpresa";
import type { DatosAnticipoEmpresa } from "./AnticipoEmpresa";

describe("anticipo de la empresa en liquidacion y cuenta del vehiculo", () => {
  const v: DatosAnticipoEmpresa = { anticipoEmpresa: 500_000, anticipoEmpresaFechaPago: "2026-12-10", estadoAnticipoEmpresa: "PAGADO" };

  test("el estado en texto", () => {
    expect(textoAnticipoEmpresa(v)).toBe("Pagado");
    expect(textoAnticipoEmpresa({ ...v, estadoAnticipoEmpresa: "POR_COBRAR" })).toBe("Por cobrar");
    expect(textoAnticipoEmpresa({ ...v, estadoAnticipoEmpresa: "FALTA_REGISTRAR" })).toBe("Falta registrar");
    expect(textoAnticipoEmpresa({ anticipoEmpresa: null, anticipoEmpresaFechaPago: null, estadoAnticipoEmpresa: null })).toBe("No aplica");
  });

  test("el valor suma como pesos, el estado se filtra y la fecha de pago va aparte", () => {
    const [valor, estado, fecha] = columnasAnticipoEmpresa<DatosAnticipoEmpresa>();
    expect(fecha.valor?.(v)).toBe("2026-12-10");
    expect(fecha.valor?.({ ...v, anticipoEmpresaFechaPago: null })).toBe("");
    expect(valor.valor?.(v)).toBe(500_000);
    expect(valor.sumar).toBe("pesos");
    expect(estado.valor?.(v)).toBe("Pagado");
    expect(estado.filtrable).toBe(true);
  });
});

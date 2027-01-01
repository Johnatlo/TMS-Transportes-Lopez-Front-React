import { describe, expect, it } from "vitest";
import { gastosPorCategoria, sinCeros } from "./excelReporteEmpresa";
import type { ColumnaReporte } from "./excelCuadroCarro";

describe("gastosPorCategoria", () => {
  it("suma por categoria (los ingresos restan), cuenta los registros y ordena de mayor a menor", () => {
    expect(
      gastosPorCategoria([
        { categoria: "Arriendo", monto: 2_000_000 },
        { categoria: "Servicios", monto: 300_000 },
        { categoria: "Arriendo", monto: 500_000 },
        { categoria: "Servicios", monto: -100_000 },
        { categoria: "", monto: 50_000 },
      ]),
    ).toEqual([
      { categoria: "Arriendo", total: 2_500_000, cantidad: 2 },
      { categoria: "Servicios", total: 200_000, cantidad: 2 },
      { categoria: "Sin categoría", total: 50_000, cantidad: 1 },
    ]);
  });
});

describe("sinCeros", () => {
  type F = { fecha: string; remision: string | null; flete: number; comision: number; saldo: number };
  const columnas: Array<ColumnaReporte<F> & { siempre?: boolean }> = [
    { titulo: "Fecha", ancho: 10, tipo: "fecha", valor: (f) => f.fecha },
    { titulo: "Remisión", ancho: 10, tipo: "texto", valor: (f) => f.remision },
    { titulo: "Flete", ancho: 10, tipo: "pesos", valor: (f) => f.flete },
    { titulo: "Comisión", ancho: 10, tipo: "pesos", valor: (f) => f.comision },
    { titulo: "Saldo", ancho: 10, tipo: "pesos", valor: (f) => f.saldo, siempre: true },
  ];
  it("quita las de pesos en cero y las de texto vacias, deja las fechas y las 'siempre'", () => {
    const filas = [
      { fecha: "2026-11-01", remision: null, flete: 100, comision: 0, saldo: 0 },
      { fecha: "2026-11-02", remision: " ", flete: 200, comision: 0, saldo: 0 },
    ];
    expect(sinCeros(columnas, filas).map((c) => c.titulo)).toEqual(["Fecha", "Flete", "Saldo"]);
  });
  it("deja la remision si algun viaje la tiene", () => {
    const filas = [{ fecha: "2026-11-01", remision: "6934", flete: 100, comision: 5, saldo: 1 }];
    expect(sinCeros(columnas, filas).map((c) => c.titulo)).toEqual(["Fecha", "Remisión", "Flete", "Comisión", "Saldo"]);
  });
});

import { describe, expect, test } from "vitest";
import {
  ajusteInicial,
  anioDeLey,
  calcularAjuste,
  carroNuevo,
  basicoConductor,
  costoConductorMes,
  costoPersonaMes,
  mesesEntre,
  numeroPegado,
  oficinaEfAnio,
  parteOficinaPorIngresos,
  partirSocios,
} from "./calculoAjusteHistorico";

const p2026 = { ...anioDeLey(2026, 1_750_905, 249_095), yaCargado: 0 };

describe("ajuste historico", () => {
  test("meses entre dos fechas", () => {
    expect(mesesEntre("2025-11", "2026-02")).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
    expect(mesesEntre("2026-02", "2026-01")).toEqual([]);
  });

  test("el costo de empresa de un conductor cuadra con la nomina de SOFI (Holman, agosto 2026: 1.279.772)", () => {
    // Producido 32.073.000 -> 4 % = 1.282.920 de variable; SOFI redondea los aportes a la centena (PILA).
    // Holman no tiene auxilio de transporte en SOFI.
    expect(Math.abs(costoConductorMes({ ...p2026, auxilio: 0 }, 32_073_000, 4) - 1_279_772)).toBeLessThan(200);
  });

  test("con solo el basico entra el auxilio a prima y cesantias, y se resta lo que ya cargaba el cuadro", () => {
    const sin = costoConductorMes(p2026, 0, 4);
    const con = costoConductorMes({ ...p2026, yaCargado: 8 }, 0, 4);
    expect(sin - con).toBeCloseTo(1_750_905 * 0.08, 2);
    expect(costoConductorMes({ ...p2026, auxilio: 0 }, 0, 4)).toBeLessThan(sin);
  });

  test("duenos con y sin porcentaje", () => {
    expect(partirSocios("Ana 60%; Luis 40%")).toEqual([
      ["Ana", 0.6],
      ["Luis", 0.4],
    ]);
    expect(partirSocios("Ana; Luis")).toEqual([
      ["Ana", 0.5],
      ["Luis", 0.5],
    ]);
    expect(partirSocios("")).toEqual([["Sin dueño", 1]]);
  });

  test("oficina entre los carros por peso, tambien los que no se cobran; aportes solo desde su fecha", () => {
    const a = ajusteInicial([
      { ...carroNuevo("AAA111", "Ana"), cobrar: true },
      { ...carroNuevo("BBB222", "Luis"), cobrar: false, peso: 2 },
    ]);
    a.desde = "2022-01";
    a.hasta = "2022-12";
    a.aportesDesde = "2022-07";
    a.oficinaDesde = "";
    a.anios = a.anios.map((x) => (x.anio === 2022 ? { ...x, oficinaAnual: 12_000_000, yaCargado: 0 } : x));
    const r = calcularAjuste(a);
    const [ana, luis] = r.carros;
    expect(ana.oficina).toBe(4_000_000);
    expect(luis.oficina).toBe(8_000_000);
    expect(ana.anios[0].mesesAportes).toBe(6);
    expect(ana.aportes).toBe(Math.round(costoConductorMes({ ...a.anios.find((x) => x.anio === 2022)! }, 0, 4) * 6));
    expect(r.cobrado).toBe(ana.total);
    expect(r.asumido).toBe(luis.total);
    expect(r.socios).toEqual([{ socio: "Ana", carros: ["AAA111"], total: ana.total }]);
  });

  test("las fechas del carro mandan sobre las generales y avisa los anos sin parametros", () => {
    const a = ajusteInicial([{ ...carroNuevo("AAA111"), desde: "2014-06", hasta: "2015-03", aportesDesde: "2014-01" }]);
    a.desde = "2014-01";
    const r = calcularAjuste(a);
    expect(r.carros[0].meses).toBe(10);
    expect(r.faltanAnios).toEqual([2014]);
    expect(r.carros[0].anios.find((x) => x.anio === 2015)!.mesesAportes).toBe(3);
  });
});

describe("ajuste historico: oficina con su personal y otros cargos", () => {
  const base = () => {
    const a = ajusteInicial([{ ...carroNuevo("AAA111", "Ana") }, { ...carroNuevo("BBB-222", "Luis"), desde: "2022-07" }]);
    a.desde = "2022-01";
    a.hasta = "2022-12";
    a.aportesDesde = "2030-01";
    a.oficinaDesde = "";
    return a;
  };
  test("el personal de oficina con prestaciones cuesta su sueldo mas auxilio, aportes y prestaciones; por servicios solo el sueldo", () => {
    const p = anioDeLey(2022, 1_000_000, 117_172);
    const x = { id: "1", nombre: "Auxiliar", sueldo: 1_000_000, desde: "", hasta: "", auxilio: true, prestaciones: true };
    expect(costoPersonaMes(p, x)).toBeGreaterThan(1_117_172);
    expect(costoPersonaMes(p, { ...x, prestaciones: false })).toBe(1_000_000);
  });
  test("el personal se reparte entre los carros de cada mes", () => {
    const a = base();
    a.personal = [{ id: "1", nombre: "Contador", sueldo: 1_200_000, desde: "2022-01", hasta: "2022-12", auxilio: false, prestaciones: false }];
    const r = calcularAjuste(a);
    // Enero a junio solo AAA111; julio a diciembre los dos.
    expect(r.carros[0].oficina).toBe(1_200_000 * 6 + 600_000 * 6);
    expect(r.carros[1].oficina).toBe(600_000 * 6);
    expect(r.personal).toEqual([{ id: "1", meses: 12, costo: 14_400_000 }]);
  });
  test("otros cargos: a los carros dados o a todos los del mes", () => {
    const a = base();
    a.otros = [
      { id: "1", concepto: "Credito volando", desde: "2022-01", hasta: "2022-04", valor: 4_000_000, placas: "bbb222" },
      { id: "2", concepto: "Liquidacion extra", desde: "2022-08", hasta: "", valor: 1_000_000, placas: "" },
    ];
    const r = calcularAjuste(a);
    // El credito es de BBB-222 aunque aun no estaba en la empresa: se le da igual.
    expect(r.carros[1].otros).toBe(4_000_000 + 500_000);
    expect(r.carros[0].otros).toBe(500_000);
    expect(r.sinRepartir).toBe(0);
  });
});

describe("ajuste historico: oficina con los estados financieros", () => {
  const conEf = () => {
    const a = ajusteInicial([carroNuevo("AAA111", "Ana"), carroNuevo("BBB222", "Luis")]);
    a.desde = "2023-01";
    a.hasta = "2023-12";
    a.aportesDesde = "2030-01";
    a.oficinaDesde = "";
    // Gastos de administracion de un año (valores de ejemplo).
    a.anios = a.anios.map((x) =>
      x.anio === 2023
        ? {
            ...x,
            ef: {
              personal: 5_000_000,
              impuestos: 3_000_000,
              arrendamiento: 10_000_000,
              seguros: 2_000_000,
              servicios: 1_000_000,
              legales: 500_000,
              diversos: 4_000_000,
            },
          }
        : x,
    );
    a.personal = [{ id: "1", nombre: "Auxiliar", sueldo: 1_000_000, desde: "2023-01", hasta: "", auxilio: false, prestaciones: false }];
    return a;
  };
  test("por defecto: arriendo, servicios, honorarios, legales, seguros y el personal; sin impuestos ni diversos", () => {
    const a = conEf();
    const p = a.anios.find((x) => x.anio === 2023);
    expect(oficinaEfAnio(a, p)).toBe(10_000_000 + 2_000_000 + 1_000_000 + 500_000 + 5_000_000);
    const r = calcularAjuste(a);
    // La lista de personas no cuenta ese año: el personal ya viene en los estados financieros.
    expect(r.personal).toEqual([{ id: "1", meses: 0, costo: 0 }]);
    expect(r.carros[0].oficina + r.carros[1].oficina).toBe(18_500_000);
  });
  test("sin el personal de los estados financieros cuenta la lista de personas", () => {
    const a = { ...conEf(), efPersonal: false };
    const r = calcularAjuste(a);
    expect(r.personal[0]).toEqual({ id: "1", meses: 12, costo: 12_000_000 });
    expect(r.carros[0].oficina + r.carros[1].oficina).toBe(18_500_000 - 5_000_000 + 12_000_000);
  });
  test("los conceptos marcados mandan, y los otros gastos del año se suman", () => {
    const a = { ...conEf(), efConceptos: ["impuestos" as const] };
    a.anios = a.anios.map((x) => (x.anio === 2023 ? { ...x, oficinaAnual: 1_200_000 } : x));
    const r = calcularAjuste(a);
    // Redondeado a pesos en cada carro.
    expect(Math.abs(r.carros[0].oficina + r.carros[1].oficina - (3_000_000 + 5_000_000 + 1_200_000))).toBeLessThanOrEqual(2);
  });
  test("numeros pegados de Excel o de los PDF", () => {
    expect(numeroPegado("12.345.678")).toBe(12_345_678);
    expect(numeroPegado("12,345,678")).toBe(12_345_678);
    expect(numeroPegado(" $ 1.200.000 ")).toBe(1_200_000);
    expect(numeroPegado("-")).toBeUndefined();
    expect(numeroPegado("")).toBeUndefined();
    expect(numeroPegado("(1.000.000)")).toBe(-1_000_000);
  });
});

describe("minimo de cada año", () => {
  test("una persona con el minimo toma el minimo de cada año, sin escribir el sueldo", () => {
    const a = ajusteInicial([carroNuevo("AAA111", "Ana")]);
    a.desde = "2023-07";
    a.hasta = "2024-06";
    a.aportesDesde = "2030-01";
    a.personal = [{ id: "1", nombre: "Auxiliar", minimo: true, sueldo: 0, desde: "", hasta: "", auxilio: false, prestaciones: false }];
    // Seis meses de 2023 (1.160.000) y seis de 2024 (1.300.000).
    expect(calcularAjuste(a).personal[0].costo).toBe(1_160_000 * 6 + 1_300_000 * 6);
    const p = anioDeLey(2024, 1_300_000, 162_000);
    expect(costoPersonaMes(p, { ...a.personal[0], prestaciones: true })).toBe(
      costoPersonaMes(p, { ...a.personal[0], minimo: false, sueldo: 1_300_000, prestaciones: true }),
    );
  });
  test("el basico de los conductores: el fijo del carro, si no el del año, si no el minimo", () => {
    const p = anioDeLey(2024, 1_300_000, 162_000);
    expect(basicoConductor(p)).toBe(1_300_000);
    expect(basicoConductor({ ...p, basicoConductor: 1_500_000 })).toBe(1_500_000);
    expect(basicoConductor({ ...p, basicoConductor: 1_500_000 }, 2_000_000)).toBe(2_000_000);
    expect(costoConductorMes(p, 0, 4, 2_000_000)).toBeGreaterThan(costoConductorMes(p, 0, 4));
  });
});

describe("ajuste historico: oficina por ingresos", () => {
  const porIngresos = () => {
    const a = ajusteInicial([carroNuevo("AAA111", "Ana"), carroNuevo("BBB222", "Luis")]);
    a.desde = "2023-01";
    a.hasta = "2023-12";
    a.aportesDesde = "2030-01";
    a.oficinaDesde = "";
    a.oficinaPor = "ingresos";
    // Oficina de 12.000.000 al año (1.000.000 al mes); la empresa factura 1.200.000.000 (100.000.000 al mes).
    a.anios = a.anios.map((x) => (x.anio === 2023 ? { ...x, oficinaAnual: 12_000_000, ingresos: 1_200_000_000 } : x));
    a.carros[0].producido = { 2023: 10_000_000 };
    a.carros[1].producido = { 2023: 5_000_000 };
    return a;
  };

  test("cada carro paga la parte de su producido frente a los ingresos, sin importar los demas", () => {
    const r = calcularAjuste(porIngresos());
    expect(r.carros.map((c) => c.oficina)).toEqual([1_200_000, 600_000]);
    const solo = porIngresos();
    solo.carros = [solo.carros[0]];
    expect(calcularAjuste(solo).carros[0].oficina).toBe(1_200_000);
    expect(calcularAjuste(solo).sinRepartir).toBe(0);
  });

  test("sin los ingresos del año no suma oficina y avisa", () => {
    const a = porIngresos();
    a.anios = a.anios.map((x) => (x.anio === 2023 ? { ...x, ingresos: undefined } : x));
    const r = calcularAjuste(a);
    expect(r.carros.map((c) => c.oficina)).toEqual([0, 0]);
    expect(r.faltanIngresos).toEqual([2023]);
  });

  test("con la plata sin repartir, muestra lo que queda despues del ajuste (si se le cobra)", () => {
    const a = porIngresos();
    a.carros[0].saldoSinRepartir = 10_000_000;
    a.carros[1].saldoSinRepartir = 5_000_000;
    a.carros[1].cobrar = false;
    const r = calcularAjuste(a);
    expect(r.carros.map((c) => c.quedaParaRepartir)).toEqual([8_800_000, 5_000_000]);
    expect(calcularAjuste(porIngresos()).carros[0].quedaParaRepartir).toBeUndefined();
  });

  test("la parte nunca pasa de toda la oficina", () => {
    expect(parteOficinaPorIngresos(40_000_000, 4_800_000_000)).toBeCloseTo(0.1);
    expect(parteOficinaPorIngresos(50_000_000, 120_000_000)).toBe(1);
    expect(parteOficinaPorIngresos(50_000_000, undefined)).toBe(0);
  });
});

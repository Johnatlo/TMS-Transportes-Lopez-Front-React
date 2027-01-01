import { describe, expect, test } from "vitest";
import type { CuentaVehiculo, PartidaUtilidad } from "../../../api/cliente";
import { arreglosDe, esCuentaViaje, resumenCarro } from "./cuadroCarro";

const partida = (gastoId: number, descripcion: string, monto: number, paso: PartidaUtilidad["paso"], origen: string | null = "MANUAL"): PartidaUtilidad => ({
  gastoId,
  descripcion,
  categoria: "VEHICULO",
  monto,
  vehiculoId: 9,
  socioId: null,
  paso,
  empresa: "MYC",
  origen,
});

/**
 * SWK-973 en noviembre con Luis: 10 viajes con cuenta de viaje (su rojo ya paso
 * a la nomina, asi que cargan lo recibido: 24.457.000), un arreglo, la nomina
 * de Luis con el rojo (3.532.610) y un gasto general.
 */
function swk(): CuentaVehiculo {
  const descuentos = {
    retencion: 400_000,
    reteIca: 160_000,
    anticipoRenta: 1_400_000,
    bancaria: 250_000,
    supertransporte: 48_000,
    comision: 1_100_000,
    tLopez: 0,
    descargue: 198_000,
    poliza: 30_000,
    pctEmpresa: 0,
    despachos: 0,
    otrosDescuentos: 0,
  };
  const totalDescuentos = Object.values(descuentos).reduce((s, x) => s + x, 0);
  const cuentaViaje = partida(1, "Cuenta de viaje SWK973 CORAME (rem. 1) - LUIS", 24_457_000, "DIRECTO", "CUENTA_VIAJE");
  const arreglo = partida(2, "REENCAUCHE", 300_000, "DIRECTO");
  const nomina = partida(3, "Nomina 2026-11: Luis Eduardo Romero Cardenas (liquidado en Cuentas conductores)", 3_532_610, "CONDUCTOR", "LIQUIDACION");
  const general = partida(4, "Contadora (prorrateo)", 120_000, "GENERAL");
  const ingresos = 40_000_000;
  const utilidad = ingresos - totalDescuentos - 24_457_000 - 300_000 - 3_532_610 - 120_000;
  return {
    vehiculoId: 9,
    placa: "SWK973",
    empresa: "MYC",
    dueno: "SOCIEDAD",
    viajes: [],
    conductores: [],
    cascada: {
      vehiculoId: 9,
      viajes: 10,
      ingresos,
      descuentos,
      totalDescuentos,
      anticipos: 0,
      directos: [cuentaViaje, arreglo],
      totalDirectos: 24_757_000,
      conductor: [nomina],
      totalConductor: 3_532_610,
      generales: [general],
      totalGenerales: 120_000,
      utilidad,
      saldoViajes: 0,
    },
    nomina: [
      {
        gastoId: 3,
        descripcion: nomina.descripcion,
        monto: 3_532_610,
        conceptos: [
          { clave: "basico", nombre: "Sueldo basico", monto: 1_750_905 },
          { clave: "variable", nombre: "% salarial del producido", monto: 1_570_280 },
          { clave: "viaticos", nombre: "Viaticos", monto: 1_962_850 },
          { clave: "pensionEmpleador", nombre: "Pension (empresa)", monto: 398_600 },
          { clave: "arl", nombre: "ARL", monto: 144_500 },
          { clave: "caja", nombre: "Caja de compensacion", monto: 132_900 },
          { clave: "prima", nombre: "Prima", monto: 276_655 },
          { clave: "cesantias", nombre: "Cesantias", monto: 276_655 },
          { clave: "interesesCesantias", nombre: "Intereses de cesantias", monto: 33_198 },
          { clave: "vacaciones", nombre: "Vacaciones", monto: 138_493 },
          { clave: "rojo", nombre: "Rojo de los viajes", monto: -3_152_426 },
        ],
      },
    ],
  };
}

describe("cuadro del carro como la hoja SWK-973", () => {
  test("las cuentas de viaje van en anticipos y los arreglos aparte", () => {
    const c = swk();
    expect(c.cascada.directos.filter(esCuentaViaje).map((p) => p.gastoId)).toEqual([1]);
    expect(arreglosDe(c).map((p) => p.descripcion)).toEqual(["REENCAUCHE"]);
  });

  test("sueldo = % + rojo + sueldo, y las prestaciones una por una", () => {
    const r = resumenCarro(swk());
    const de = (t: string) => r.lineas.find((l) => l.texto === t)?.valor;
    expect(de("anticipos (y cuentas de viaje)")).toBe(24_457_000);
    expect(de("sueldo (% + rojo + sueldo)")).toBe(1_750_905 + 1_570_280 + 1_962_850 - 3_152_426);
    expect(de("   rojo de los viajes")).toBe(-3_152_426);
    expect(de("pension (empresa)")).toBe(398_600);
    expect(de("ARL")).toBe(144_500);
    expect(de("vacaciones")).toBe(138_493);
    expect(de("arreglos")).toBe(300_000);
    expect(de("gastos generales")).toBe(120_000);
  });

  test("producido - lo que se resta = queda, que es la utilidad del carro del reparto", () => {
    const c = swk();
    const r = resumenCarro(c);
    const restado = r.lineas.filter((l) => !l.informativa).reduce((s, l) => s + l.valor, 0);
    expect(r.lineas.find((l) => l.texto === "otros")).toBeUndefined();
    expect(Math.round(r.producido - restado)).toBe(Math.round(c.cascada.utilidad));
    expect(r.queda).toBe(c.cascada.utilidad);
  });
});

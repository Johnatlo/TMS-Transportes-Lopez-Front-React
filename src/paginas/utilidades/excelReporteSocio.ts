/**
 * Excel del reporte de un socio en el mes (Reparto a socios > Reporte por
 * socio): una hoja con el resumen de sus carros, una hoja por carro con la
 * forma del cuadro de antes (SWK-973: viajes, arreglos, "producido - anticipos
 * - sueldo - ... = queda" y el bloque del conductor), ahora con los aportes,
 * las prestaciones y los gastos generales; su reparto y su cuenta mes a mes.
 */
import type { CuentaSocio, CuentaVehiculo, LiquidacionConductor, RepartoSocioUtilidad, UtilidadesMes } from "../../api/cliente";
import type { ColumnaTabla, HojaLibro } from "../../componentes/excelTabla";
import { armarCuadroCarro } from "./excelCuadroCarro";
import { nombreMes } from "./pasos";

type FilaVehiculo = UtilidadesMes["vehiculos"][number];

/** Una columna del Excel. */
const col = (titulo: string, valores: Array<string | number | null>, derecha = false): ColumnaTabla => ({ titulo, valores, derecha });
/** Pesos enteros (el Excel les pone separador de miles y total). */
const pesos = (v: number) => Math.round(v);

/** Descarga el reporte del socio en el mes. */
export async function exportarReporteSocio(d: {
  u: UtilidadesMes;
  socio: { socioId: number; nombre: string };
  carros: FilaVehiculo[];
  parte: (v: FilaVehiculo) => number;
  reparto: RepartoSocioUtilidad | null;
  cuenta: CuentaSocio | null;
  viajes: CuentaVehiculo[];
  /** Las liquidaciones de conductores del mes (para el bloque del conductor de cada carro). */
  liquidaciones?: LiquidacionConductor[];
}): Promise<void> {
  const { u, socio, carros, parte, reparto, cuenta, viajes } = d;
  const { descargarLibro } = await import("../../componentes/excelTabla");
  const suParte = (v: FilaVehiculo) => pesos((v.cascada.utilidad * parte(v)) / 100);

  const resumen: ColumnaTabla[] = [
    col(
      "Vehiculo",
      carros.map((v) => v.placa),
    ),
    col(
      "Empresa",
      carros.map((v) => (v.empresa === "MYC" ? "T. M&C" : "T. Lopez")),
    ),
    col(
      "Su parte (%)",
      carros.map((v) => parte(v)),
    ),
    col(
      "Viajes",
      carros.map((v) => v.cascada.viajes),
    ),
    col(
      "Fletes",
      carros.map((v) => pesos(v.cascada.ingresos)),
      true,
    ),
    col(
      "Descuentos del viaje",
      carros.map((v) => pesos(v.cascada.totalDescuentos)),
      true,
    ),
    col(
      "Anticipos y gastos directos",
      carros.map((v) => pesos(v.cascada.totalDirectos)),
      true,
    ),
    col(
      "Nomina del conductor",
      carros.map((v) => pesos(v.cascada.totalConductor)),
      true,
    ),
    col(
      "Gastos generales",
      carros.map((v) => pesos(v.cascada.totalGenerales)),
      true,
    ),
    col(
      "Utilidad del carro",
      carros.map((v) => pesos(v.cascada.utilidad)),
      true,
    ),
    col(
      "Su utilidad",
      carros.map((v) => suParte(v)),
      true,
    ),
    col(
      "Fondo: saldo anterior",
      carros.map((v) => (v.fondo ? pesos(v.fondo.saldoAnterior) : null)),
      true,
    ),
    col(
      "Fondo: se reparte",
      carros.map((v) => (v.fondo ? pesos(v.fondo.repartimos) : null)),
      true,
    ),
    col(
      "Fondo: saldo al cierre",
      carros.map((v) => (v.fondo ? pesos(v.fondo.saldoFinal) : null)),
      true,
    ),
  ];

  const conceptos: Array<[string, number]> = reparto
    ? [
        ["Su parte de lo repartido", pesos(reparto.repartido)],
        ["4 x 1000 de la transferencia", -pesos(reparto.gmf)],
        ["Su parte de lo liquidado por los viajes", pesos(reparto.liquidado)],
        ["Lo que el recibio de los viajes", -pesos(reparto.recibido)],
        ...reparto.gastosPropios.map((g): [string, number] => [`Gasto propio: ${g.descripcion}`, -pesos(g.monto)]),
      ]
    : [];
  const hojaReparto: ColumnaTabla[] = [
    col("Concepto", [
      ...conceptos.map(([t]) => t),
      reparto ? (reparto.neto < 0 ? "NETO DEL MES (lo debe el)" : "NETO DEL MES (se le debe)") : "Sin reparto en el mes",
    ]),
    col("Valor", [...conceptos.map(([, v]) => v), reparto ? pesos(reparto.neto) : null], true),
  ];

  const meses = cuenta?.meses ?? [];
  const hojaCuenta: ColumnaTabla[] = [
    col(
      "Mes",
      meses.map((m) => nombreMes(m.mes)),
    ),
    col(
      "Saldo anterior",
      meses.map((m) => pesos(m.saldoAnterior)),
      true,
    ),
    col(
      "Neto del mes",
      meses.map((m) => pesos(m.neto)),
      true,
    ),
    col(
      "Pagos",
      meses.map((m) => pesos(m.pagos)),
      true,
    ),
    col(
      "Saldo",
      meses.map((m) => pesos(m.saldo)),
      true,
    ),
  ];

  // Una hoja por carro, como el cuadro de antes (en el orden de sus carros).
  const hojasCarros: HojaLibro[] = carros.flatMap((c) => {
    const carro = viajes.find((v) => v.vehiculoId === c.vehiculoId);
    return carro
      ? [{ nombre: c.placa, armar: (hoja) => armarCuadroCarro(hoja, { carro, mes: u.mes, parte: parte(c), liquidaciones: d.liquidaciones ?? [] }) }]
      : [];
  });

  await descargarLibro(
    [{ nombre: "Sus carros", columnas: resumen }, ...hojasCarros, { nombre: "Reparto", columnas: hojaReparto }, { nombre: "Cuenta", columnas: hojaCuenta }],
    `reporte-${socio.nombre.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${u.mes}`,
  );
}

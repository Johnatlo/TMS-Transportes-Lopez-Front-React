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
import { resumenCarro } from "./cuadroCarro";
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

  // Lo mismo que la hoja de cada carro y el desglose de la pantalla (cuadroCarro.ts).
  const linea = (v: FilaVehiculo, texto: string) => resumenCarro(v).lineas.find((l) => l.texto === texto)?.valor ?? 0;
  const prestaciones = (v: FilaVehiculo) =>
    resumenCarro(v)
      .lineas.filter(
        (l) => !l.informativa && !["anticipos (y cuentas de viaje)", "sueldo (% + rojo + sueldo)", "arreglos", "gastos generales"].includes(l.texto),
      )
      .reduce((t, l) => t + l.valor, 0);
  const fondo = (v: FilaVehiculo, k: keyof NonNullable<FilaVehiculo["fondo"]>) => (v.fondo ? pesos(v.fondo[k] ?? 0) : null);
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
      "Producido",
      carros.map((v) => pesos(resumenCarro(v).producido)),
      true,
    ),
    col(
      "Anticipos",
      carros.map((v) => pesos(linea(v, "anticipos (y cuentas de viaje)"))),
      true,
    ),
    col(
      "Sueldo (% + rojo + sueldo)",
      carros.map((v) => pesos(linea(v, "sueldo (% + rojo + sueldo)"))),
      true,
    ),
    col(
      "Aportes y prestaciones",
      carros.map((v) => pesos(prestaciones(v))),
      true,
    ),
    col(
      "Arreglos",
      carros.map((v) => pesos(linea(v, "arreglos"))),
      true,
    ),
    col(
      "Gastos generales",
      carros.map((v) => pesos(v.cascada.totalGenerales)),
      true,
    ),
    col(
      "Queda (utilidad del carro)",
      carros.map((v) => pesos(v.cascada.utilidad)),
      true,
    ),
    col(
      "Su utilidad",
      carros.map((v) => suParte(v)),
      true,
    ),
    col(
      "Fondo: mes anterior",
      carros.map((v) => fondo(v, "saldoAnterior")),
      true,
    ),
    col(
      "Fondo: liquidado al dueno",
      carros.map((v) => fondo(v, "liquidado")),
      true,
    ),
    col(
      "Fondo: gastos aplazados (deuda del socio)",
      carros.map((v) => fondo(v, "aplazado")),
      true,
    ),
    col(
      "Fondo: descontado de deudas",
      carros.map((v) => fondo(v, "descontado")),
      true,
    ),
    col(
      "Fondo: antes de repartir",
      carros.map((v) => fondo(v, "antesDeRepartir")),
      true,
    ),
    col(
      "Fondo: base",
      carros.map((v) => fondo(v, "base")),
      true,
    ),
    col(
      "Fondo: repartimos",
      carros.map((v) => fondo(v, "repartimos")),
      true,
    ),
    col(
      "Fondo: queda (pasa al mes siguiente)",
      carros.map((v) => fondo(v, "saldoFinal")),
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
      ? [
          {
            nombre: c.placa,
            armar: (hoja) => armarCuadroCarro(hoja, { carro, mes: u.mes, parte: parte(c), fondo: c.fondo, liquidaciones: d.liquidaciones ?? [] }),
          },
        ]
      : [];
  });

  await descargarLibro(
    [{ nombre: "Sus carros", columnas: resumen }, ...hojasCarros, { nombre: "Reparto", columnas: hojaReparto }, { nombre: "Cuenta", columnas: hojaCuenta }],
    `reporte-${socio.nombre.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${u.mes}`,
  );
}

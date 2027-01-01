/**
 * Excel del reporte de un socio en el mes (Reparto a socios > Reporte por
 * socio):
 *
 * - Hoja "Resumen" (lo primero que se abre): si el mes es definitivo o
 *   preliminar; lo que le toca (su parte de lo repartido - 4 x 1000 - sus
 *   gastos propios = neto; lo liquidado por los viajes va como dato; en verde si se le
 *   debe o en rojo si lo debe el); sus carros (su %, viajes, producido,
 *   gastos, utilidad, su parte, lo repartido y lo que queda en el fondo) y
 *   su cuenta de los ultimos 6 meses.
 * - Una hoja por carro (ver excelCuadroCarro.ts): resumen con signos, fondo,
 *   conductor, arreglos, gastos generales y los viajes.
 *
 * Todo con valores (no formulas), para que se vea bien en el celular.
 */
import type { Worksheet } from "exceljs";
import type { CuentaSocio, CuentaVehiculo, LiquidacionConductor, RepartoSocioUtilidad, UtilidadesMes } from "../../../api/cliente";
import type { HojaLibro } from "../../../componentes/excelTabla";
import { armarCuadroCarro, mayuscula, nota, placaGuion, renglon, seccion, tabla, tituloHoja } from "./excelCuadroCarro";
import type { ColumnaReporte } from "./excelCuadroCarro";
import { resumenCarro } from "./cuadroCarro";
import { nombreMes } from "../../../formato";

type FilaVehiculo = UtilidadesMes["vehiculos"][number];
type MesCuenta = CuentaSocio["meses"][number];

/** Datos del reporte de un socio en el mes. */
export interface DatosReporteSocio {
  u: UtilidadesMes;
  socio: { socioId: number; nombre: string };
  carros: FilaVehiculo[];
  parte: (v: FilaVehiculo) => number;
  reparto: RepartoSocioUtilidad | null;
  cuenta: CuentaSocio | null;
  viajes: CuentaVehiculo[];
  /** Las liquidaciones de conductores del mes (para el bloque del conductor de cada carro). */
  liquidaciones?: LiquidacionConductor[];
}

/** Hoy en Colombia, dd/mm/aaaa. */
const hoy = () => new Date().toLocaleDateString("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "2-digit", year: "numeric" });

/** Arma la hoja Resumen del socio. */
export function armarResumenSocio(hoja: Worksheet, d: DatosReporteSocio): void {
  const { u, socio, carros, parte, reparto, cuenta } = d;
  const mes = mayuscula(nombreMes(u.mes));
  const columnasCarros: ColumnaReporte<FilaVehiculo>[] = [
    { titulo: "Placa", ancho: 12, tipo: "texto", valor: (v) => placaGuion(v.placa) },
    { titulo: "Empresa", ancho: 16, tipo: "texto", valor: (v) => (v.empresa === "MYC" ? "Transportes M&C" : "Transportes López") },
    { titulo: "Su parte", ancho: 9, tipo: "porcentaje", valor: (v) => parte(v) },
    { titulo: "Viajes", ancho: 8, tipo: "numero", valor: (v) => v.cascada.viajes, sumar: true },
    { titulo: "Producido", ancho: 16, tipo: "pesos", valor: (v) => resumenCarro(v).producido, sumar: true },
    { titulo: "Gastos del carro", ancho: 16, tipo: "pesos", valor: (v) => resumenCarro(v).producido - v.cascada.utilidad, sumar: true },
    { titulo: "Utilidad del carro", ancho: 16, tipo: "pesos", valor: (v) => v.cascada.utilidad, sumar: true },
    { titulo: "Su parte de la utilidad", ancho: 16, tipo: "pesos", valor: (v) => (v.cascada.utilidad * parte(v)) / 100, sumar: true },
    {
      titulo: "Se le reparte",
      ancho: 16,
      tipo: "pesos",
      valor: (v) => reparto?.porVehiculo.find((x) => x.vehiculoId === v.vehiculoId)?.repartido ?? 0,
      sumar: true,
    },
    { titulo: "Queda en el fondo del carro", ancho: 16, tipo: "pesos", valor: (v) => v.fondo?.saldoFinal ?? null, sumar: true },
  ];
  const ancho = columnasCarros.length;
  tituloHoja(
    hoja,
    `Reporte de ${socio.nombre} · ${mes}`,
    `SOFI por Transportes López · generado el ${hoy()} · ${u.aprobado ? "mes aprobado: valores definitivos" : "PRELIMINAR: el mes aún no está aprobado, los valores pueden cambiar"}`,
    ancho,
  );
  columnasCarros.forEach((c, i) => (hoja.getColumn(i + 1).width = c.ancho));

  // Lo que le toca: texto de la A a la D, valor en la E.
  const [A, B] = [1, 5];
  let f = 4;
  seccion(hoja, f++, A, B, `Lo que le toca en ${mes}`);
  const suUtilidad = carros.reduce((s, v) => s + (v.cascada.utilidad * parte(v)) / 100, 0);
  renglon(hoja, f++, A, B, "Su parte de la utilidad de sus carros", suUtilidad, "info");
  if (reparto) {
    renglon(hoja, f++, A, B, "+ Su parte de lo que se reparte", reparto.repartido);
    renglon(hoja, f++, A, B, "− 4×1000 de la transferencia", reparto.gmf);
    if (reparto.liquidado) renglon(hoja, f++, A, B, "Dato: su parte de lo pagado por los viajes (no suma)", reparto.liquidado, "info");
    if (reparto.recibido) renglon(hoja, f++, A, B, "Dato: lo que ya recibió de los viajes (no resta)", reparto.recibido, "info");
    for (const g of reparto.gastosPropios) renglon(hoja, f++, A, B, `− Gasto propio: ${g.descripcion}`, g.monto);
    renglon(
      hoja,
      f++,
      A,
      B,
      reparto.neto < 0 ? "= NETO DEL MES: LO DEBE ÉL" : "= NETO DEL MES: SE LE DEBE",
      Math.abs(reparto.neto),
      reparto.neto < 0 ? "neto-contra" : "neto-favor",
    );
  } else nota(hoja, f++, A, B, "Sin reparto en este mes (antes del inicio de los fondos o sin carros).");
  nota(hoja, f++, A, ancho, "Lo que se reparte sale del fondo de cada carro (ver la hoja de cada placa): no siempre es toda la utilidad del mes.");

  // Sus carros.
  f++;
  seccion(hoja, f++, 1, ancho, `Sus carros en ${mes}`);
  if (carros.length) f = tabla(hoja, f, columnasCarros, carros);
  else nota(hoja, f++, 1, ancho, "No tiene carros en este mes.");

  // Su cuenta, los ultimos 6 meses.
  f++;
  seccion(hoja, f++, 1, 5, "Su cuenta (últimos 6 meses)");
  const meses = (cuenta?.meses ?? []).slice(-6);
  if (meses.length) {
    const columnasCuenta: ColumnaReporte<MesCuenta>[] = [
      { titulo: "Mes", ancho: 12, tipo: "texto", valor: (m) => mayuscula(nombreMes(m.mes)) },
      { titulo: "Saldo anterior", ancho: 16, tipo: "pesos", valor: (m) => m.saldoAnterior },
      { titulo: "+ Neto del mes", ancho: 16, tipo: "pesos", valor: (m) => m.neto },
      { titulo: "− Pagos", ancho: 16, tipo: "pesos", valor: (m) => m.pagos },
      { titulo: "= Saldo", ancho: 16, tipo: "pesos", valor: (m) => m.saldo },
    ];
    f = tabla(hoja, f, columnasCuenta, meses, null);
    nota(hoja, f++, 1, ancho, "Saldo positivo: se le debe. Negativo: lo debe él.");
  } else nota(hoja, f++, 1, ancho, "Aún no tiene meses aprobados ni pagos registrados.");
  if (cuenta && !cuenta.meses.some((m) => m.mes === u.mes)) nota(hoja, f++, 1, ancho, `${mes} aún no entra a la cuenta porque el mes no está aprobado.`);

  hoja.pageSetup.margins = { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 };
}

/** Descarga el reporte del socio en el mes. */
export async function exportarReporteSocio(d: DatosReporteSocio): Promise<void> {
  const { u, socio, carros, parte, viajes } = d;
  const { descargarLibro } = await import("../../../componentes/excelTabla");
  // Una hoja por carro (en el orden de sus carros).
  const hojasCarros: HojaLibro[] = carros.flatMap((c) => {
    const carro = viajes.find((v) => v.vehiculoId === c.vehiculoId);
    return carro
      ? [
          {
            nombre: placaGuion(c.placa),
            armar: (hoja: Worksheet) =>
              armarCuadroCarro(hoja, { carro, mes: u.mes, parte: parte(c), fondo: c.fondo, liquidaciones: d.liquidaciones ?? [], aprobado: !!u.aprobado }),
          },
        ]
      : [];
  });
  await descargarLibro(
    [{ nombre: "Resumen", armar: (hoja: Worksheet) => armarResumenSocio(hoja, d) }, ...hojasCarros],
    `reporte-${socio.nombre.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${u.mes}`,
  );
}

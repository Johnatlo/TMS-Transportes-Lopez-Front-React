/**
 * Excel del reporte de la empresa en el mes (Rentabilidad > Empresa >
 * Generar reporte), con el mismo estilo del reporte por socio:
 *
 * - Hoja "Resumen": el estado de resultados con signos (+ rentabilidad de
 *   los viajes de terceros, + reconocidos, + T. Lopez, + % empresa = total
 *   ingresos; - gastos de la empresa por categoria = total gastos; = utilidad
 *   en verde o rojo), el anticipo de renta aparte y lo que le queda a la
 *   empresa; luego el T. Lopez y el % empresa por vehiculo.
 * - "Viajes de terceros": cada descuento en su columna. Flete - retencion -
 *   ReteICA - Supertransporte - comision - T. Lopez - despachos = saldo
 *   empresa; flete pactado - sus descuentos = saldo tercero; saldo empresa -
 *   saldo tercero - otros descuentos = rentabilidad; - anticipo de renta =
 *   ganancia.
 * - "Reconocidos": flete - retencion - ReteICA - Supertransporte - otros =
 *   para la empresa, y su anticipo de renta.
 * - "Gastos de la empresa": cada gasto (los ingresos en negativo).
 *
 * Las columnas que salen en cero en todo el mes no se ponen. Todo con
 * valores (no formulas). Los meses aprobados antes de guardar el detalle de
 * los descuentos solo traen los totales: se avisa en la hoja.
 */
import type { Worksheet } from "exceljs";
import type { UtilidadesMes } from "../../../api/cliente";
import type { HojaLibro } from "../../../componentes/excelTabla";
import { fechaExcel, mayuscula, nota, placaGuion, renglon, seccion, tabla, tituloHoja } from "./excelCuadroCarro";
import type { ColumnaReporte } from "./excelCuadroCarro";
import { nombreMes } from "../../../formato";

type Empresa = UtilidadesMes["empresa"];
type ViajeTercero = Empresa["detalleTerceros"][number];
type Reconocido = Empresa["detalleReconocidos"][number];
type Gasto = Empresa["gastos"][number];
type PorVehiculo = Empresa["detalleTLopez"][number];

/** Hoy en Colombia, dd/mm/aaaa. */
const hoy = () => new Date().toLocaleDateString("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "2-digit", year: "numeric" });
/** "2026-11-27" -> "27/11/2026". */
const fecha = (f: string | undefined) => (f ? f.slice(0, 10).split("-").reverse().join("/") : "");
/** Un valor opcional (las fotos viejas no lo traen) como numero. */
const n = (v: number | undefined | null) => Math.round(Number(v ?? 0));

/** Gastos de la empresa sumados por categoria (los ingresos restan), de mayor a menor. */
export function gastosPorCategoria(gastos: Pick<Gasto, "categoria" | "monto">[]): Array<{ categoria: string; total: number; cantidad: number }> {
  const m = new Map<string, { categoria: string; total: number; cantidad: number }>();
  for (const g of gastos) {
    const k = g.categoria || "Sin categoría";
    const x = m.get(k) ?? { categoria: k, total: 0, cantidad: 0 };
    x.total += g.monto;
    x.cantidad += 1;
    m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}

/** Solo las columnas con algun dato: sin las de pesos en cero ni las de texto vacias en todo el mes (las "siempre" van siempre). */
export function sinCeros<T>(columnas: Array<ColumnaReporte<T> & { siempre?: boolean }>, filas: T[]): ColumnaReporte<T>[] {
  return columnas.filter((c) =>
    c.siempre || c.tipo === "fecha"
      ? true
      : c.tipo === "pesos"
        ? filas.some((f) => Number(c.valor(f)) !== 0)
        : filas.some((f) => {
            const v = c.valor(f);
            return v !== null && v !== undefined && String(v).trim() !== "";
          }),
  );
}

/** El viaje trae los descuentos uno por uno (las fotos de meses aprobados antes no). */
const conDetalle = (v: { retencion?: number }) => v.retencion !== undefined;

/** Columnas de los viajes de terceros. */
function columnasTerceros(viajes: ViajeTercero[]): ColumnaReporte<ViajeTercero>[] {
  const detalle = viajes.every(conDetalle);
  const base: Array<ColumnaReporte<ViajeTercero> & { siempre?: boolean }> = [
    { titulo: "Fecha", ancho: 11, tipo: "fecha", valor: (v) => fechaExcel(v.fecha) },
    { titulo: "Remisión", ancho: 11, tipo: "texto", valor: (v) => v.remision ?? null },
    { titulo: "Manifiesto", ancho: 11, tipo: "texto", valor: (v) => v.manifiesto },
    { titulo: "Placa", ancho: 9, tipo: "texto", valor: (v) => placaGuion(v.placa) },
    { titulo: "Tercero", ancho: 22, tipo: "texto", valor: (v) => v.tercero },
    { titulo: "Cliente", ancho: 26, tipo: "texto", valor: (v) => v.cliente },
    { titulo: "Flete", ancho: 13, tipo: "pesos", valor: (v) => n(v.flete), sumar: true, siempre: true },
  ];
  const empresa: Array<ColumnaReporte<ViajeTercero> & { siempre?: boolean }> = detalle
    ? [
        { titulo: "− Retención en la fuente", ancho: 12, tipo: "pesos", valor: (v) => n(v.retencion), sumar: true },
        { titulo: "− ReteICA", ancho: 11, tipo: "pesos", valor: (v) => n(v.reteIca), sumar: true },
        { titulo: "− Supertransporte", ancho: 12, tipo: "pesos", valor: (v) => n(v.supertransporte), sumar: true },
        { titulo: "− Comisión", ancho: 11, tipo: "pesos", valor: (v) => n(v.comision), sumar: true },
        { titulo: "− T. López", ancho: 11, tipo: "pesos", valor: (v) => n(v.tLopez), sumar: true },
        { titulo: "− Despachos", ancho: 11, tipo: "pesos", valor: (v) => n(v.despachos), sumar: true },
      ]
    : [];
  const tercero: Array<ColumnaReporte<ViajeTercero> & { siempre?: boolean }> = detalle
    ? [
        { titulo: "Flete pactado con el tercero", ancho: 13, tipo: "pesos", valor: (v) => n(v.fletePactado), sumar: true, siempre: true },
        { titulo: "− Retención del tercero", ancho: 12, tipo: "pesos", valor: (v) => n(v.retencionTercero), sumar: true },
        { titulo: "− ReteICA del tercero", ancho: 11, tipo: "pesos", valor: (v) => n(v.reteIcaTercero), sumar: true },
        { titulo: "− 4×1000 y comisión bancaria", ancho: 12, tipo: "pesos", valor: (v) => n(v.bancaria), sumar: true },
        { titulo: "− Supertransporte del tercero", ancho: 12, tipo: "pesos", valor: (v) => n(v.supertransporteTercero), sumar: true },
        { titulo: "− Póliza RCE", ancho: 11, tipo: "pesos", valor: (v) => n(v.poliza), sumar: true },
        { titulo: "− Otros descuentos", ancho: 12, tipo: "pesos", valor: (v) => n(v.otrosDescuentos), sumar: true },
      ]
    : [];
  return sinCeros(
    [
      ...base,
      ...empresa,
      { titulo: "= Saldo empresa", ancho: 13, tipo: "pesos", valor: (v) => n(v.saldoEmpresa), sumar: true, siempre: true },
      ...tercero,
      { titulo: "= Saldo tercero", ancho: 13, tipo: "pesos", valor: (v) => n(v.saldoTercero), sumar: true, siempre: true },
      { titulo: "Rentabilidad (saldo empresa − saldo tercero − otros)", ancho: 14, tipo: "pesos", valor: (v) => n(v.rentabilidad), sumar: true, siempre: true },
      { titulo: "− Anticipo de renta", ancho: 12, tipo: "pesos", valor: (v) => n(v.anticipoRenta), sumar: true },
      { titulo: "= Ganancia", ancho: 13, tipo: "pesos", valor: (v) => n(v.ganancia), sumar: true, siempre: true },
      {
        titulo: "Nota",
        ancho: 26,
        tipo: "texto",
        valor: (v) => [v.sinPactar ? "Sin valor pactado" : null, v.otrosConcepto].filter(Boolean).join(" · ") || null,
      },
    ],
    viajes,
  );
}

/** Columnas de los reconocidos. */
function columnasReconocidos(filas: Reconocido[]): ColumnaReporte<Reconocido>[] {
  const detalle = filas.every(conDetalle);
  return sinCeros<Reconocido>(
    [
      { titulo: "Fecha", ancho: 11, tipo: "fecha", valor: (v) => fechaExcel(v.fecha) },
      { titulo: "Manifiesto", ancho: 11, tipo: "texto", valor: (v) => v.manifiesto },
      { titulo: "Placa", ancho: 9, tipo: "texto", valor: (v) => placaGuion(v.placa) },
      { titulo: "Carro", ancho: 10, tipo: "texto", valor: (v) => (v.propio ? "Propio" : "Tercero") },
      { titulo: "Cliente", ancho: 26, tipo: "texto", valor: (v) => v.cliente },
      { titulo: "Flete", ancho: 13, tipo: "pesos", valor: (v) => n(v.flete), sumar: true, siempre: true },
      ...(detalle
        ? ([
            { titulo: "− Retención en la fuente", ancho: 12, tipo: "pesos", valor: (v) => n(v.retencion), sumar: true },
            { titulo: "− ReteICA", ancho: 11, tipo: "pesos", valor: (v) => n(v.reteIca), sumar: true },
            { titulo: "− Supertransporte", ancho: 12, tipo: "pesos", valor: (v) => n(v.supertransporte), sumar: true },
            { titulo: "− Otros descuentos", ancho: 12, tipo: "pesos", valor: (v) => n(v.otrosDescuentos), sumar: true },
          ] as ColumnaReporte<Reconocido>[])
        : [{ titulo: "− Descuentos", ancho: 13, tipo: "pesos", valor: (v: Reconocido) => n(v.descuentos), sumar: true } as ColumnaReporte<Reconocido>]),
      { titulo: "= Para la empresa", ancho: 13, tipo: "pesos", valor: (v) => n(v.ingreso), sumar: true, siempre: true } as ColumnaReporte<Reconocido> & {
        siempre: boolean;
      },
      { titulo: "Anticipo de renta", ancho: 12, tipo: "pesos", valor: (v) => n(v.anticipoRenta), sumar: true },
      { titulo: "Nota", ancho: 24, tipo: "texto", valor: (v) => v.otrosConcepto ?? null },
    ],
    filas,
  );
}

/** Arma la hoja Resumen de la empresa. */
export function armarResumenEmpresa(hoja: Worksheet, u: UtilidadesMes, verTerceros: boolean): void {
  const e = u.empresa;
  const mes = mayuscula(nombreMes(u.mes));
  const periodo = u.desde && u.hasta ? `periodo del ${fecha(u.desde)} al ${fecha(u.hasta)}` : null;
  tituloHoja(
    hoja,
    `Reporte de la empresa · ${mes}`,
    [
      "SOFI por Transportes López",
      `generado el ${hoy()}`,
      periodo,
      u.cerrado ? "mes cerrado en Gastos" : "PRELIMINAR: el mes no está cerrado, los valores pueden cambiar",
    ]
      .filter(Boolean)
      .join(" · "),
    5,
  );
  [40, 10, 14, 14, 18].forEach((w, i) => (hoja.getColumn(i + 1).width = w));
  const [A, B] = [1, 5];
  let f = 4;

  seccion(hoja, f++, A, B, "1. Ingresos de la empresa");
  if (verTerceros) renglon(hoja, f++, A, B, `+ Rentabilidad de ${e.viajesTerceros} viaje(s) de terceros (hoja Viajes de terceros)`, e.gananciaTerceros);
  renglon(hoja, f++, A, B, `+ Reconocidos: ${e.detalleReconocidos.length} (hoja Reconocidos)`, e.reconocidos);
  renglon(hoja, f++, A, B, "+ T. López cobrado en los viajes", e.tLopez);
  if (e.pctEmpresa) renglon(hoja, f++, A, B, "+ % empresa cobrado a los carros de Transportes López", e.pctEmpresa);
  renglon(hoja, f++, A, B, "= Total ingresos", e.ingresos, "total");

  f++;
  seccion(hoja, f++, A, B, "2. Gastos de la empresa (hoja Gastos de la empresa)");
  const categorias = gastosPorCategoria(e.gastos);
  if (categorias.length)
    for (const c of categorias)
      renglon(hoja, f++, A, B, `${c.total < 0 ? "+" : "−"} ${c.categoria} (${c.cantidad} ${c.cantidad === 1 ? "registro" : "registros"})`, Math.abs(c.total));
  else nota(hoja, f++, A, B, "Ningún gasto de la empresa en el mes.");
  renglon(hoja, f++, A, B, "= Total gastos", e.totalGastos, "total");

  f++;
  seccion(hoja, f++, A, B, "3. Utilidad de la empresa");
  renglon(
    hoja,
    f++,
    A,
    B,
    e.utilidad < 0 ? "= PÉRDIDA DE LA EMPRESA (ingresos − gastos)" : "= UTILIDAD DE LA EMPRESA (ingresos − gastos)",
    e.utilidad,
    e.utilidad < 0 ? "neto-contra" : "neto-favor",
  );
  if (!verTerceros) nota(hoja, f++, A, B, "Sin los viajes de terceros.");

  f++;
  seccion(hoja, f++, A, B, "Anticipo de renta (no es gasto: se cruza en la declaración)");
  renglon(hoja, f++, A, B, "Lo asume la empresa (terceros y reconocidos)", e.anticipoRenta.asumido);
  renglon(hoja, f++, A, B, "Se les descuenta a los socios (sus carros)", e.anticipoRenta.descontadoSocios, "info");
  renglon(hoja, f++, A, B, "Total del mes", e.anticipoRenta.total, "total");
  renglon(
    hoja,
    f++,
    A,
    B,
    "= Plata que le queda a la empresa (utilidad − anticipo que asume)",
    e.despuesDeAnticipo,
    e.despuesDeAnticipo < 0 ? "neto-contra" : "neto-favor",
  );

  const porVehiculo: ColumnaReporte<PorVehiculo>[] = [
    { titulo: "Placa", ancho: 14, tipo: "texto", valor: (t) => placaGuion(t.placa) },
    { titulo: "Viajes", ancho: 10, tipo: "numero", valor: (t) => t.viajes, sumar: true },
    { titulo: "Carro", ancho: 14, tipo: "texto", valor: (t) => (t.propio ? "Propio" : "Tercero") },
    { titulo: "Total", ancho: 14, tipo: "pesos", valor: (t) => n(t.total), sumar: true },
  ];
  f++;
  seccion(hoja, f++, A, B, "T. López por vehículo");
  if (e.detalleTLopez.length) f = tabla(hoja, f, porVehiculo, e.detalleTLopez);
  else nota(hoja, f++, A, B, "No se cobró T. López en los viajes del mes.");
  if ((e.detallePctEmpresa ?? []).length) {
    f++;
    seccion(hoja, f++, A, B, "% empresa por vehículo");
    f = tabla(hoja, f, porVehiculo, e.detallePctEmpresa ?? []);
  }
  hoja.pageSetup.margins = { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 };
}

/** Hoja con una tabla de detalle: titulo, una nota y la tabla. */
function hojaDetalle<T>(hoja: Worksheet, titulo: string, subtitulo: string, columnas: ColumnaReporte<T>[], filas: T[], avisos: string[], vacio: string): void {
  tituloHoja(hoja, titulo, subtitulo, Math.max(columnas.length, 4));
  let f = 4;
  for (const a of avisos) nota(hoja, f++, 1, Math.max(columnas.length, 4), a);
  if (avisos.length) f++;
  if (filas.length) tabla(hoja, f, columnas, filas);
  else nota(hoja, f, 1, Math.max(columnas.length, 4), vacio);
  hoja.views = [{ state: "frozen", ySplit: f, xSplit: 0 }];
}

/** Descarga el reporte de la empresa del mes. verTerceros: false para quien no ve los viajes de terceros. */
export async function exportarReporteEmpresa(u: UtilidadesMes, verTerceros: boolean): Promise<void> {
  const e = u.empresa;
  const mes = mayuscula(nombreMes(u.mes));
  const { descargarLibro } = await import("../../../componentes/excelTabla");
  const viejo = "Este mes se aprobó antes de guardar el detalle de los descuentos: aquí solo salen los totales.";
  const hojas: HojaLibro[] = [{ nombre: "Resumen", armar: (hoja: Worksheet) => armarResumenEmpresa(hoja, u, verTerceros) }];
  if (verTerceros)
    hojas.push({
      nombre: "Viajes de terceros",
      armar: (hoja: Worksheet) => {
        const sinPactar = e.detalleTerceros.filter((v) => v.sinPactar).length;
        hojaDetalle(
          hoja,
          `Viajes de terceros · ${mes}`,
          `${e.detalleTerceros.length} viaje(s) · flete − descuentos de la empresa = saldo empresa; pactado − descuentos del tercero = saldo tercero`,
          columnasTerceros(e.detalleTerceros),
          [...e.detalleTerceros].sort((a, b) => a.fecha.localeCompare(b.fecha)),
          [
            ...(e.detalleTerceros.every(conDetalle) ? [] : [viejo]),
            ...(sinPactar
              ? [`${sinPactar} viaje(s) sin valor pactado con el tercero: su rentabilidad no es real (sale todo el flete). Pacta el valor en Pago a terceros.`]
              : []),
          ],
          "No hay viajes de terceros en el mes.",
        );
      },
    });
  hojas.push({
    nombre: "Reconocidos",
    armar: (hoja: Worksheet) =>
      hojaDetalle(
        hoja,
        `Reconocidos · ${mes}`,
        `${e.detalleReconocidos.length} reconocido(s) · convenio entre empresas: flete − descuentos de la factura = para la empresa`,
        columnasReconocidos(e.detalleReconocidos),
        [...e.detalleReconocidos].sort((a, b) => a.fecha.localeCompare(b.fecha)),
        e.detalleReconocidos.every(conDetalle) ? [] : [viejo],
        "No hay reconocidos en el mes.",
      ),
  });
  hojas.push({
    nombre: "Gastos de la empresa",
    armar: (hoja: Worksheet) =>
      hojaDetalle<Gasto>(
        hoja,
        `Gastos de la empresa · ${mes}`,
        `${e.gastos.length} registro(s) que asume la empresa (los que en el libro de gastos van a "Empresa") · los ingresos van en negativo`,
        [
          { titulo: "Descripción", ancho: 48, tipo: "texto", valor: (g) => g.descripcion },
          { titulo: "Categoría", ancho: 22, tipo: "texto", valor: (g) => g.categoria },
          { titulo: "Empresa", ancho: 18, tipo: "texto", valor: (g) => (g.empresa === "MYC" ? "Transportes M&C" : "Transportes López") },
          { titulo: "Valor", ancho: 16, tipo: "pesos", valor: (g) => n(g.monto), sumar: true },
        ],
        [...e.gastos].sort((a, b) => a.categoria.localeCompare(b.categoria) || b.monto - a.monto),
        [],
        "Ningún gasto de la empresa en el mes.",
      ),
  });
  await descargarLibro(hojas, `reporte-empresa-${u.mes}`);
}

/**
 * Hoja de Excel del cuadro de un carro en el mes (reporte del socio):
 *
 * - Arriba: la placa, el mes y el dueno; si el mes no esta aprobado, que es
 *   preliminar.
 * - A la izquierda, el resumen con signos: producido - anticipos - sueldo del
 *   conductor (y "de los cuales" % / rojo / basico) - prestaciones - arreglos
 *   - gastos generales = utilidad del carro, y su parte. A la derecha, el
 *   fondo del carro en palabras: utilidad + mes anterior = disponible (lo
 *   liquidado al dueno, solo como dato); - se reparte = queda para el mes siguiente; debajo el bloque
 *   de cada conductor (%, rojo, sueldo, seguro, prestamo y total).
 * - Los arreglos y los gastos generales del carro, con su total.
 * - Al final los viajes: flete, cada descuento en su columna (retencion,
 *   ICA, 3,5 %, 4 x 1000, comision, poliza...; al peso: flete - descuentos =
 *   producido en cada fila), producido, anticipo y saldo. Lo del conductor
 *   por viaje queda agrupado y plegado (se abre con el "+" de Excel). Las
 *   columnas que salen en cero en todo el mes no se ponen.
 *
 * Todo va con valores (no formulas), para que se vea igual en el celular.
 * Los estilos (estiloReporte, tituloHoja, seccion, renglon, tabla) los usa
 * tambien la hoja Resumen del socio (excelReporteSocio.ts).
 */
import type { Cell, Worksheet } from "exceljs";
import type { CuentaVehiculo, FondoVehiculo, LiquidacionConductor } from "../../../api/cliente";
import { arreglosDe, resumenCarro } from "./cuadroCarro";
import { nombreMes } from "../../../formato";

/** Colores y formatos del reporte del socio. */
export const estiloReporte = {
  MORADO: "FF5B21B6",
  LILA: "FFEDE7F6",
  GRIS: "FFF3F4F6",
  CEBRA: "FFFAFAFC",
  VERDE: "FFDCFCE7",
  VERDE_TEXTO: "FF166534",
  ROJO: "FFFEE2E2",
  ROJO_TEXTO: "FF991B1B",
  TEXTO_SUAVE: "FF6B7280",
  /** Pesos con signo $ y los negativos en rojo. */
  PESOS: '"$" #,##0;[Red]-"$" #,##0',
  FECHA: "dd/mm/yyyy",
};
const E = estiloReporte;
const LINEA = { style: "thin" as const, color: { argb: "FFD1D5DB" } };
const BORDE_ABAJO = { bottom: LINEA };

/** "2026-10-05" -> Date a mediodia (Excel no la corre de dia). */
export const fechaExcel = (f: string | null | undefined) => {
  if (!f) return null;
  const [a, m, d] = f.slice(0, 10).split("-").map(Number);
  return new Date(a, m - 1, d, 12);
};
/** Pesos enteros. */
const p = (v: number | null | undefined) => (v === null || v === undefined ? null : Math.round(v));
/** Nombre sin tildes en mayusculas (para cruzar el conductor del viaje con el de la liquidacion). */
const normal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
/** Tildes de los textos que vienen del calculo (viaticos, basico, nomina...). */
const conTildes = (s: string) =>
  s
    .replace(/\bviaticos\b/g, "viáticos")
    .replace(/\bbasico\b/g, "básico")
    .replace(/\bnomina\b/g, "nómina")
    .replace(/\bpension\b/g, "pensión")
    .replace(/\bcesantias\b/g, "cesantías")
    .replace(/\bcompensacion\b/g, "compensación");
/** Primera letra en mayuscula. */
export const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Placa con guion (SWK973 -> SWK-973). */
export const placaGuion = (placa: string) => (/^[A-Z]{3}\d{3}$/.test(placa) ? `${placa.slice(0, 3)}-${placa.slice(3)}` : placa);

/** Titulo de la hoja (fila 1, de la columna 1 a `hasta`) y subtitulo (fila 2); se repiten al imprimir. */
export function tituloHoja(hoja: Worksheet, titulo: string, subtitulo: string, hasta: number): void {
  hoja.mergeCells(1, 1, 1, hasta);
  const t = hoja.getCell(1, 1);
  t.value = titulo;
  t.font = { bold: true, size: 15, color: { argb: "FFFFFFFF" } };
  t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: E.MORADO } };
  t.alignment = { vertical: "middle", indent: 1 };
  hoja.getRow(1).height = 28;
  hoja.mergeCells(2, 1, 2, hasta);
  const s = hoja.getCell(2, 1);
  s.value = subtitulo;
  s.font = { size: 10, italic: true, color: { argb: E.TEXTO_SUAVE } };
  s.alignment = { indent: 1 };
  hoja.pageSetup.printTitlesRow = "1:2";
}

/** Encabezado de una seccion (fila, de la columna `desde` a `hasta`). */
export function seccion(hoja: Worksheet, fila: number, desde: number, hasta: number, texto: string): void {
  hoja.mergeCells(fila, desde, fila, hasta);
  const c = hoja.getCell(fila, desde);
  c.value = texto.toUpperCase();
  c.font = { bold: true, size: 10, color: { argb: E.MORADO } };
  c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: E.LILA } };
  c.alignment = { indent: 1, vertical: "middle" };
  hoja.getRow(fila).height = 20;
}

/** Como se ve un renglon del desglose. */
export type TipoRenglon = "normal" | "info" | "total" | "neto-favor" | "neto-contra";

/**
 * Un renglon "texto ... valor": el texto unido de `desde` a `hasta - 1` y el
 * valor en `hasta`. info: gris y en cursiva (no suma); total: en negrilla con
 * fondo; neto: verde (a favor) o rojo (en contra).
 */
export function renglon(hoja: Worksheet, fila: number, desde: number, hasta: number, texto: string, valor: number | null, tipo: TipoRenglon = "normal"): void {
  if (hasta - 1 > desde) hoja.mergeCells(fila, desde, fila, hasta - 1);
  const a = hoja.getCell(fila, desde);
  const b = hoja.getCell(fila, hasta);
  a.value = texto;
  b.value = p(valor);
  b.numFmt = E.PESOS;
  const info = tipo === "info";
  const neto = tipo === "neto-favor" || tipo === "neto-contra";
  const fondo = tipo === "total" ? E.GRIS : tipo === "neto-favor" ? E.VERDE : tipo === "neto-contra" ? E.ROJO : null;
  const color = info ? E.TEXTO_SUAVE : tipo === "neto-favor" ? E.VERDE_TEXTO : tipo === "neto-contra" ? E.ROJO_TEXTO : undefined;
  for (const c of [a, b]) {
    c.font = { size: neto ? 12 : 10, bold: tipo !== "normal" && !info, italic: info, color: color ? { argb: color } : undefined };
    if (fondo) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fondo } };
    c.border = BORDE_ABAJO;
  }
  a.alignment = { indent: info ? 3 : 1 };
  if (neto) hoja.getRow(fila).height = 22;
}

/** Una nota en gris unida de `desde` a `hasta`. */
export function nota(hoja: Worksheet, fila: number, desde: number, hasta: number, texto: string): void {
  hoja.mergeCells(fila, desde, fila, hasta);
  const c = hoja.getCell(fila, desde);
  c.value = texto;
  c.font = { size: 9, italic: true, color: { argb: E.TEXTO_SUAVE } };
  c.alignment = { indent: 1, wrapText: true, vertical: "top" };
}

/** Una columna de una tabla del reporte: titulo, ancho, tipo y su valor en cada fila. */
export interface ColumnaReporte<T> {
  titulo: string;
  ancho: number;
  tipo: "texto" | "fecha" | "pesos" | "numero" | "porcentaje";
  valor: (fila: T) => string | number | Date | null;
  /** Suma en la fila de total. */
  sumar?: boolean;
  /** Va agrupada y plegada (se abre con el "+"). */
  detalle?: boolean;
}

/**
 * Tabla con encabezado, filas en cebra y fila de total (valores, sin
 * formulas), desde la fila `fila` y la columna 1. Pone el ancho de cada
 * columna y pliega las de detalle. Devuelve la fila siguiente a la tabla.
 */
export function tabla<T>(hoja: Worksheet, fila: number, columnas: ColumnaReporte<T>[], filas: T[], total: string | null = "TOTAL"): number {
  columnas.forEach((c, i) => {
    const col = hoja.getColumn(i + 1);
    col.width = Math.max(col.width ?? 0, c.ancho);
    if (c.detalle) {
      col.outlineLevel = 1;
      col.hidden = true;
    }
  });
  const formato = (c: ColumnaReporte<T>, celda: Cell) => {
    if (c.tipo === "pesos") celda.numFmt = E.PESOS;
    if (c.tipo === "fecha") celda.numFmt = E.FECHA;
    if (c.tipo === "numero") celda.numFmt = "#,##0";
    if (c.tipo === "porcentaje") celda.numFmt = '0.##" %"';
  };
  const enc = hoja.getRow(fila);
  columnas.forEach((c, i) => {
    const celda = enc.getCell(i + 1);
    celda.value = c.titulo;
    celda.font = { bold: true, size: 9, color: { argb: E.MORADO } };
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: E.LILA } };
    celda.alignment = { horizontal: c.tipo === "texto" ? "left" : "center", vertical: "middle", wrapText: true };
    celda.border = BORDE_ABAJO;
  });
  enc.height = 30;
  filas.forEach((f, r) => {
    const row = hoja.getRow(fila + 1 + r);
    columnas.forEach((c, i) => {
      const celda = row.getCell(i + 1);
      const v = c.valor(f);
      celda.value = typeof v === "number" && c.tipo === "pesos" ? Math.round(v) : v;
      celda.font = { size: 9 };
      formato(c, celda);
      if (r % 2 === 1) celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: E.CEBRA } };
      celda.border = BORDE_ABAJO;
    });
  });
  let siguiente = fila + 1 + filas.length;
  if (total !== null) {
    const row = hoja.getRow(siguiente);
    columnas.forEach((c, i) => {
      const celda = row.getCell(i + 1);
      if (i === 0) celda.value = total;
      else if (c.sumar) {
        const suma = filas.reduce((s, f) => s + (Number(c.valor(f)) || 0), 0);
        celda.value = c.tipo === "pesos" ? Math.round(suma) : suma;
      }
      celda.font = { bold: true, size: 9 };
      celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: E.GRIS } };
      formato(c, celda);
      celda.border = { top: LINEA, bottom: LINEA };
    });
    siguiente++;
  }
  return siguiente;
}

type Viaje = CuentaVehiculo["viajes"][number];

type ClaveDescuentoViaje = keyof Viaje["detalleDescuentos"];

/**
 * Los descuentos del viaje en pesos enteros, cuadrados al peso: suman
 * exactamente flete - producido (redondeados), y la diferencia del redondeo
 * (centavos) se le pone al descuento mas grande.
 */
export function descuentosAlPeso(v: Pick<Viaje, "flete" | "producido" | "detalleDescuentos">): Record<string, number> {
  const total = Math.round(v.flete) - Math.round(v.producido);
  const partes: Record<string, number> = {};
  let mayor: string | null = null;
  for (const [k, x] of Object.entries(v.detalleDescuentos)) {
    partes[k] = Math.round(Number(x) || 0);
    if (mayor === null || Math.abs(Number(x) || 0) > Math.abs(Number(v.detalleDescuentos[mayor as ClaveDescuentoViaje]) || 0)) mayor = k;
  }
  const dif = total - Object.values(partes).reduce((a, b) => a + b, 0);
  if (dif && mayor !== null) partes[mayor] += dif;
  return partes;
}

/** Columnas de los viajes: flete, cada descuento, producido, anticipo y saldo; plegado, lo del conductor (sin las que salen en cero). */
function columnasViajes(viajes: Viaje[]): ColumnaReporte<Viaje>[] {
  const alPeso = new Map(viajes.map((v) => [v, descuentosAlPeso(v)]));
  const dd = (k: ClaveDescuentoViaje) => (v: Viaje) => alPeso.get(v)?.[k] ?? 0;
  const descuentos: ColumnaReporte<Viaje>[] = [
    { titulo: "− Retención en la fuente + FOPAT", ancho: 13, tipo: "pesos", valor: dd("retencion"), sumar: true },
    { titulo: "− ReteICA", ancho: 13, tipo: "pesos", valor: dd("reteIca"), sumar: true },
    { titulo: "− Anticipo de renta (3,5 %)", ancho: 13, tipo: "pesos", valor: dd("anticipoRenta"), sumar: true },
    { titulo: "− 4×1000 y comisión bancaria", ancho: 13, tipo: "pesos", valor: dd("bancaria"), sumar: true },
    { titulo: "− Comisión", ancho: 13, tipo: "pesos", valor: dd("comision"), sumar: true },
    { titulo: "− Descargue", ancho: 13, tipo: "pesos", valor: dd("descargue"), sumar: true },
    { titulo: "− Póliza RCE", ancho: 13, tipo: "pesos", valor: dd("poliza"), sumar: true },
    { titulo: "− % empresa", ancho: 13, tipo: "pesos", valor: dd("pctEmpresa"), sumar: true },
    { titulo: "− Despachos", ancho: 13, tipo: "pesos", valor: dd("despachos"), sumar: true },
    { titulo: "− Supertransporte", ancho: 13, tipo: "pesos", valor: dd("supertransporte"), sumar: true },
    { titulo: "− T. López", ancho: 13, tipo: "pesos", valor: dd("tLopez"), sumar: true },
    { titulo: "− Otros descuentos", ancho: 13, tipo: "pesos", valor: dd("otrosDescuentos"), sumar: true },
  ];
  const conductor: ColumnaReporte<Viaje>[] = [
    { titulo: "Flete conductor", ancho: 13, tipo: "pesos", valor: (v) => p(v.fleteConductor), sumar: true, detalle: true },
    { titulo: "Anticipo al conductor", ancho: 13, tipo: "pesos", valor: (v) => p(v.recibido), sumar: true, detalle: true },
    { titulo: "Gastos del viaje", ancho: 12, tipo: "pesos", valor: (v) => p(v.gastosViaje), sumar: true, detalle: true },
    { titulo: "% del conductor", ancho: 12, tipo: "pesos", valor: (v) => p(v.pagoConductor), sumar: true, detalle: true },
    { titulo: "Rojo", ancho: 11, tipo: "pesos", valor: (v) => p(v.rojo), sumar: true, detalle: true },
  ];
  return [
    { titulo: "Fecha", ancho: 11, tipo: "fecha", valor: (v) => fechaExcel(v.fecha) },
    { titulo: "Remisión / Manifiesto", ancho: 13, tipo: "texto", valor: (v) => v.remision ?? v.manifiesto },
    { titulo: "Empresa", ancho: 30, tipo: "texto", valor: (v) => v.cliente },
    { titulo: "Conductor", ancho: 16, tipo: "texto", valor: (v) => v.conductor ?? null },
    { titulo: "Peso (kg)", ancho: 10, tipo: "numero", valor: (v) => v.pesoKg ?? null, sumar: true },
    { titulo: "Flete", ancho: 14, tipo: "pesos", valor: (v) => p(v.flete), sumar: true },
    ...descuentos.filter((c) => viajes.some((v) => Number(c.valor(v)) !== 0)),
    { titulo: "Total descuentos", ancho: 14, tipo: "pesos", valor: (v) => Math.round(v.flete) - Math.round(v.producido), sumar: true },
    { titulo: "Producido", ancho: 14, tipo: "pesos", valor: (v) => p(v.producido), sumar: true },
    { titulo: "Anticipo (bomba)", ancho: 14, tipo: "pesos", valor: (v) => Math.round(v.producido - v.saldo), sumar: true },
    { titulo: "Saldo de la empresa", ancho: 14, tipo: "pesos", valor: (v) => p(v.saldo), sumar: true },
    { titulo: "Pago del saldo", ancho: 11, tipo: "fecha", valor: (v) => fechaExcel(v.fechaPagoSaldo) },
    ...conductor.filter((c) => viajes.some((v) => Number(c.valor(v)) !== 0)),
  ];
}

/** Columnas del resumen (izquierda: A a D) y del fondo y el conductor (derecha: F a J). */
const IZQ = [1, 4] as const;
const DER = [6, 10] as const;

/** Arma en la hoja el cuadro del carro. parte: % del socio en el carro; liquidaciones: las del mes de los conductores. */
export function armarCuadroCarro(
  hoja: Worksheet,
  d: {
    carro: CuentaVehiculo;
    mes: string;
    parte: number | null;
    fondo?: FondoVehiculo | null;
    liquidaciones: LiquidacionConductor[];
    /** false: el mes no esta aprobado (se avisa que es preliminar). */
    aprobado?: boolean;
  },
): void {
  const { carro, mes, parte, liquidaciones } = d;
  const columnas = columnasViajes(carro.viajes);
  const ancho = Math.max(columnas.filter((c) => !c.detalle).length, DER[1]);
  // Los anchos los pone la tabla de viajes; se ponen antes para que el resumen de arriba se vea bien.
  columnas.forEach((c, i) => (hoja.getColumn(i + 1).width = c.ancho));
  tituloHoja(
    hoja,
    `${placaGuion(carro.placa)} · ${mayuscula(nombreMes(mes))}${carro.dueno ? ` · ${carro.dueno}` : ""}`,
    [
      carro.empresa === "MYC" ? "Transportes M&C" : "Transportes López",
      `${carro.viajes.length} viaje(s)`,
      parte !== null ? `su parte: ${parte} %` : null,
      d.aprobado === false ? "PRELIMINAR: el mes aún no está aprobado, los valores pueden cambiar" : null,
    ]
      .filter(Boolean)
      .join(" · "),
    ancho,
  );

  // Izquierda: el resumen con signos.
  const r = resumenCarro(carro);
  let f = 4;
  seccion(hoja, f++, IZQ[0], IZQ[1], "Resumen del mes");
  renglon(hoja, f++, IZQ[0], IZQ[1], "Producido (fletes − descuentos)", r.producido, "total");
  for (const l of r.lineas) {
    const texto = conTildes(l.texto.trim());
    // Lo informativo en cero no se pone (no aporta).
    if (l.informativa && Math.round(l.valor) === 0) continue;
    if (l.informativa) renglon(hoja, f++, IZQ[0], IZQ[1], `de los cuales: ${texto}`, l.valor, "info");
    else {
      const nombre = texto === "sueldo (% + rojo + sueldo)" ? "Sueldo del conductor (% + rojo + sueldo)" : mayuscula(texto);
      renglon(hoja, f++, IZQ[0], IZQ[1], `− ${nombre}`, l.valor);
    }
  }
  renglon(hoja, f++, IZQ[0], IZQ[1], "= Utilidad del carro", r.queda, r.queda < 0 ? "neto-contra" : "neto-favor");
  if (parte !== null) renglon(hoja, f++, IZQ[0], IZQ[1], `Su parte (${parte} %)`, (r.queda * parte) / 100, "total");

  // Derecha: el fondo del carro en palabras y, debajo, el bloque de cada conductor.
  let g = 4;
  if (d.fondo) {
    const fo = d.fondo;
    seccion(hoja, g++, DER[0], DER[1], "Fondo del carro");
    renglon(hoja, g++, DER[0], DER[1], "Utilidad del carro este mes", fo.utilidad);
    renglon(hoja, g++, DER[0], DER[1], "+ Saldo del fondo del mes anterior", fo.saldoAnterior);
    if (fo.aplazado) renglon(hoja, g++, DER[0], DER[1], "+ Gastos aplazados (deuda del socio)", fo.aplazado);
    if (fo.descontado) renglon(hoja, g++, DER[0], DER[1], "− Descontado de deudas de socios", fo.descontado);
    renglon(hoja, g++, DER[0], DER[1], "= Disponible antes de repartir", fo.antesDeRepartir, "total");
    renglon(hoja, g++, DER[0], DER[1], "− Se reparte entre los socios", fo.repartimos);
    renglon(hoja, g++, DER[0], DER[1], "= Queda en el fondo para el mes siguiente", fo.saldoFinal, "total");
    if (fo.liquidado) renglon(hoja, g++, DER[0], DER[1], "Dato: pagado al dueño por los viajes (no resta)", fo.liquidado, "info");
    nota(hoja, g++, DER[0], DER[1], `En el carro se deja una base de $${Math.round(fo.base).toLocaleString("es-CO")} para sus gastos.`);
    g++;
  }
  for (const k of carro.conductores) {
    const liq = liquidaciones.find((x) => normal(x.nombre) === normal(k.nombre));
    const periodo = liq?.nomina ? ` (${liq.nomina.desde.split("-").reverse().join("/")} al ${liq.nomina.hasta.split("-").reverse().join("/")})` : "";
    seccion(hoja, g++, DER[0], DER[1], `Conductor: ${k.nombre}${periodo}`);
    if (liq) {
      renglon(hoja, g++, DER[0], DER[1], "% salarial y viáticos", liq.salarial + liq.viaticos);
      renglon(hoja, g++, DER[0], DER[1], "+ Rojo", liq.saldoCuentas);
      renglon(hoja, g++, DER[0], DER[1], "+ Sueldo básico y auxilio", (liq.nomina?.basico ?? 0) + (liq.nomina?.auxilio ?? 0));
      renglon(hoja, g++, DER[0], DER[1], "− Seguro (salud y pensión)", (liq.nomina?.salud ?? 0) + (liq.nomina?.pension ?? 0));
      if (liq.prestamos) renglon(hoja, g++, DER[0], DER[1], "− Préstamo", liq.prestamos);
      renglon(hoja, g++, DER[0], DER[1], "= Total que se le paga", liq.totalAPagar ?? 0, "total");
    } else {
      // Sin liquidacion del mes: lo de los viajes de este carro.
      renglon(hoja, g++, DER[0], DER[1], "% de los viajes de este carro", k.pagoConductor);
      renglon(hoja, g++, DER[0], DER[1], "+ Rojo", k.rojo);
      renglon(hoja, g++, DER[0], DER[1], "= Sale a deber al conductor", k.alConductor, "total");
    }
    g++;
  }

  // Los arreglos (izquierda) y los gastos generales (derecha).
  const desde = Math.max(f, g) + 1;
  const arreglos = arreglosDe(carro);
  const generales = carro.cascada.generales;
  let i = desde;
  seccion(hoja, i++, IZQ[0], IZQ[1], "Arreglos del carro");
  for (const a of arreglos) renglon(hoja, i++, IZQ[0], IZQ[1], a.descripcion, a.monto);
  if (!arreglos.length) nota(hoja, i++, IZQ[0], IZQ[1], "Sin arreglos en el mes.");
  else
    renglon(
      hoja,
      i++,
      IZQ[0],
      IZQ[1],
      "Total arreglos",
      arreglos.reduce((s, a) => s + a.monto, 0),
      "total",
    );
  let j = desde;
  seccion(hoja, j++, DER[0], DER[1], "Gastos generales (lo que le toca al carro)");
  for (const x of generales) renglon(hoja, j++, DER[0], DER[1], x.descripcion, x.monto);
  if (!generales.length) nota(hoja, j++, DER[0], DER[1], "Sin gastos generales en el mes.");
  else
    renglon(
      hoja,
      j++,
      DER[0],
      DER[1],
      "Total gastos generales",
      generales.reduce((s, x) => s + x.monto, 0),
      "total",
    );

  // Al final, los viajes.
  let v = Math.max(i, j) + 1;
  seccion(
    hoja,
    v++,
    1,
    ancho,
    `Viajes del mes (${carro.viajes.length}) · flete − descuentos = producido · lo del conductor por viaje se abre con el "+" de arriba a la derecha`,
  );
  tabla(hoja, v, columnas, carro.viajes);
}

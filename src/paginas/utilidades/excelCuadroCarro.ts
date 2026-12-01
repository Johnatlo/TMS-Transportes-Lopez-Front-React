/**
 * Hoja de Excel del cuadro de un carro en el mes, con la forma de la hoja
 * SWK-973 de antes: arriba la placa; la tabla de viajes (flete, descuentos,
 * producido, anticipo, saldo, lo del conductor y su rojo) con su total; abajo
 * a la izquierda los arreglos y los gastos generales; a la derecha el resumen
 * "producido - anticipos - sueldo - aportes y prestaciones - arreglos - gastos
 * generales = queda" (ver cuadroCarro.ts) y debajo el bloque de cada
 * conductor (%, rojo, sueldo, seguro, prestamo y total), como el de LUIS.
 */
import type { Cell, Worksheet } from "exceljs";
import type { CuentaVehiculo, FondoVehiculo, LiquidacionConductor } from "../../api/cliente";
import { arreglosDe, lineasFondo, resumenCarro } from "./cuadroCarro";
import { nombreMes } from "./pasos";

const AZUL = "FFB4C6E7";
const GRIS = "FFEDEDED";
const BORDE = { style: "thin" as const, color: { argb: "FF000000" } };
const BORDES = { top: BORDE, left: BORDE, bottom: BORDE, right: BORDE };
const PESOS = "#,##0";

/** "2026-10-05" -> Date a mediodia (Excel no la corre de dia). */
const fecha = (f: string | null) => {
  if (!f) return null;
  const [a, m, d] = f.slice(0, 10).split("-").map(Number);
  return new Date(a, m - 1, d, 12);
};
/** Pesos enteros. */
const p = (v: number | null | undefined) => (v === null || v === undefined ? null : Math.round(v));
/** Letra de la columna n (1 = A). */
const letra = (n: number): string => (n <= 26 ? String.fromCharCode(64 + n) : letra(Math.floor((n - 1) / 26)) + letra(((n - 1) % 26) + 1));
/** Nombre sin tildes en mayusculas (para cruzar el conductor del viaje con el de la liquidacion). */
const normal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

/** Columnas de la tabla de viajes: titulo, ancho y si es plata. */
const COLUMNAS: Array<[string, number, boolean]> = [
  ["Conductor", 14, false],
  ["Fecha", 11, false],
  ["Rem.", 11, false],
  ["Empresa", 28, false],
  ["Peso", 9, false],
  ["Flete Empresa", 13, true],
  ["Flete Conductor", 13, true],
  ["Producido", 13, true],
  ["Anticipo", 12, true],
  ["Descuento Viaje", 12, true],
  ["Retef. Ret.Fopat", 11, true],
  ["ICA", 10, true],
  ["3,5 %", 10, true],
  ["4*1000", 10, true],
  ["Comision", 10, true],
  ["Descargue", 10, true],
  ["Poliza RCE", 10, true],
  ["% empresa", 10, true],
  ["Despachos", 10, true],
  ["Supertransp.", 10, true],
  ["T. Lopez", 10, true],
  ["Otros desc.", 10, true],
  ["Saldo Empresa", 13, true],
  ["Fecha Pago Saldo", 11, false],
  ["Anticipo (conductor)", 13, true],
  ["Gastos", 12, true],
  ["Porcentaje", 12, true],
  ["Rojo", 12, true],
  ["Sale A Deber Cond.", 13, true],
];

/** Columna (1 = A) de la fecha de pago del saldo, para darle formato de fecha. */
const COL_FECHA_PAGO = COLUMNAS.findIndex(([t]) => t === "Fecha Pago Saldo") + 1;

/** Arma en la hoja el cuadro del carro. parte: % del socio en el carro (para su utilidad); liquidaciones: las del mes de los conductores. */
export function armarCuadroCarro(
  hoja: Worksheet,
  d: { carro: CuentaVehiculo; mes: string; parte: number | null; fondo?: FondoVehiculo | null; liquidaciones: LiquidacionConductor[] },
): void {
  const { carro, mes, parte, liquidaciones } = d;
  hoja.columns = COLUMNAS.map(([, width]) => ({ width }));
  const n = COLUMNAS.length;
  const borde = (c: Cell) => (c.border = BORDES);

  // Titulo: la placa y el mes.
  hoja.mergeCells(1, 1, 1, n);
  const t = hoja.getCell(1, 1);
  t.value = `${carro.placa} · ${nombreMes(mes)}${carro.dueno ? ` · ${carro.dueno}` : ""}`;
  t.font = { bold: true, size: 14 };
  t.alignment = { horizontal: "center" };

  // Encabezado de la tabla de viajes.
  const enc = hoja.getRow(2);
  COLUMNAS.forEach(([titulo], i) => (enc.getCell(i + 1).value = titulo));
  enc.height = 30;
  enc.eachCell((c) => {
    c.font = { bold: true, size: 9 };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
    borde(c);
  });

  // Un viaje por fila.
  const viajes = carro.viajes;
  viajes.forEach((v, i) => {
    const dd = v.detalleDescuentos;
    // El anticipo del viaje (bomba): lo que separa el producido del saldo que se le liquida.
    const anticipo = Math.round(v.producido - v.saldo);
    const fila = hoja.getRow(3 + i);
    fila.values = [
      v.conductor ? v.conductor.split(" ")[0] : null,
      fecha(v.fecha),
      v.remision ?? v.manifiesto,
      v.cliente,
      v.pesoKg,
      p(v.flete),
      p(v.fleteConductor),
      p(v.producido),
      anticipo,
      p(v.descuentos),
      p(dd.retencion),
      p(dd.reteIca),
      p(dd.anticipoRenta),
      p(dd.bancaria),
      p(dd.comision),
      p(dd.descargue),
      p(dd.poliza),
      p(dd.pctEmpresa ?? 0),
      p(dd.despachos ?? 0),
      p(dd.supertransporte),
      p(dd.tLopez),
      p(dd.otrosDescuentos),
      p(v.saldo),
      fecha(v.fechaPagoSaldo),
      p(v.recibido),
      p(v.gastosViaje),
      p(v.pagoConductor),
      p(v.rojo),
      p((v.pagoConductor ?? 0) + (v.rojo ?? 0)),
    ];
    fila.eachCell({ includeEmpty: true }, (c, col) => {
      if (col > n) return;
      c.font = { size: 9 };
      borde(c);
      if (COLUMNAS[col - 1][2]) c.numFmt = PESOS;
      if (col === 2 || col === COL_FECHA_PAGO) c.numFmt = "dd/mm/yyyy";
    });
  });

  // Total de la tabla (con formulas).
  const filaTotal = 3 + viajes.length;
  const total = hoja.getRow(filaTotal);
  total.getCell(4).value = "TOTAL";
  COLUMNAS.forEach(([, , plata], i) => {
    if (!plata) return;
    const col = letra(i + 1);
    total.getCell(i + 1).value = viajes.length ? { formula: `SUM(${col}3:${col}${filaTotal - 1})` } : 0;
  });
  total.eachCell({ includeEmpty: true }, (c, col) => {
    if (col > n) return;
    c.font = { bold: true, size: 9 };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
    borde(c);
    if (COLUMNAS[col - 1][2]) c.numFmt = PESOS;
  });

  const inicio = filaTotal + 2;

  // Izquierda: arreglos y gastos generales del carro.
  let f = inicio;
  const titulo = (fila: number, col: number, texto: string, valor = "VALOR") => {
    const a = hoja.getCell(fila, col);
    const b = hoja.getCell(fila, col + 2);
    a.value = texto;
    b.value = valor;
    for (const c of [a, b]) {
      c.font = { bold: true, size: 10 };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
    }
  };
  const renglon = (fila: number, col: number, texto: string, valor: number | { formula: string; result: number }, negrita = false, gris = false) => {
    const a = hoja.getCell(fila, col);
    const b = hoja.getCell(fila, col + 2);
    a.value = texto;
    b.value = typeof valor === "number" ? Math.round(valor) : valor;
    b.numFmt = PESOS;
    for (const c of [a, b]) {
      c.font = { size: 10, bold: negrita, italic: gris, color: gris ? { argb: "FF666666" } : undefined };
      if (negrita) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GRIS } };
    }
  };
  titulo(f++, 2, "ARREGLOS");
  const arreglos = arreglosDe(carro);
  const desdeArreglos = f;
  for (const a of arreglos) renglon(f++, 2, a.descripcion, a.monto);
  if (!arreglos.length) renglon(f++, 2, "Sin arreglos en el mes", 0, false, true);
  const sumaArreglos = arreglos.reduce((s, a) => s + Math.round(a.monto), 0);
  renglon(f++, 2, "total", arreglos.length ? { formula: `SUM(D${desdeArreglos}:D${f - 2})`, result: sumaArreglos } : 0, true);
  f++;
  titulo(f++, 2, "GASTOS GENERALES (lo que le toca al carro)");
  const generales = carro.cascada.generales;
  const desdeGenerales = f;
  for (const g of generales) renglon(f++, 2, g.descripcion, g.monto);
  if (!generales.length) renglon(f++, 2, "Sin gastos generales en el mes", 0, false, true);
  const sumaGenerales = generales.reduce((s, g) => s + Math.round(g.monto), 0);
  renglon(f++, 2, "total", generales.length ? { formula: `SUM(D${desdeGenerales}:D${f - 2})`, result: sumaGenerales } : 0, true);

  // Derecha: el resumen (producido - ... = queda), en las columnas H e I como en el Excel.
  const r = resumenCarro(carro);
  let g = inicio;
  const filaProducido = g;
  renglon(g++, 7, "producido", { formula: `H${filaTotal}`, result: Math.round(r.producido) }, true);
  const restas: number[] = [];
  for (const l of r.lineas) {
    if (!l.informativa) restas.push(g);
    renglon(g++, 7, l.texto, l.valor, false, l.informativa);
  }
  const formula = `I${filaProducido}${restas.map((x) => `-I${x}`).join("")}`;
  const filaQueda = g;
  renglon(g++, 7, "queda (utilidad del carro)", { formula, result: Math.round(r.queda) }, true);
  if (parte !== null) {
    renglon(g++, 7, `su parte (${parte} %)`, { formula: `ROUND(I${filaQueda}*${parte}/100,0)`, result: Math.round((r.queda * parte) / 100) }, true);
  }

  // El fondo del carro, como en el Excel: + mes anterior - lo liquidado = antes de repartir; la base; - repartimos = queda.
  if (d.fondo) {
    g += 1;
    const filas: Record<string, number> = {};
    for (const l of lineasFondo(d.fondo)) {
      const fila = g++;
      filas[l.texto] = fila;
      const formula =
        l.texto === "queda (utilidad del carro)"
          ? `I${filaQueda}`
          : l.texto === "antes de repartir"
            ? `I${fila - 3}+I${fila - 2}-I${fila - 1}`
            : l.texto === "queda en el fondo (pasa al mes siguiente)"
              ? `I${filas["antes de repartir"]}-I${fila - 1}`
              : null;
      renglon(fila, 7, l.texto, formula ? { formula, result: Math.round(l.valor) } : l.valor, !!l.total || l.signo === "", l.texto.startsWith(" "));
    }
  }

  // Debajo del resumen: el bloque de cada conductor del carro (como el de LUIS).
  g += 1;
  for (const k of carro.conductores) {
    const liq = liquidaciones.find((x) => normal(x.nombre) === normal(k.nombre));
    hoja.getCell(g, 7).value = k.nombre;
    hoja.getCell(g, 7).font = { bold: true, size: 10 };
    if (liq?.nomina)
      hoja.getCell(g, 9).value = `liquidacion del ${liq.nomina.desde.split("-").reverse().join("/")} al ${liq.nomina.hasta.split("-").reverse().join("/")}`;
    hoja.getCell(g, 9).font = { size: 9, italic: true };
    g++;
    const desde = g;
    if (liq) {
      renglon(g++, 7, "%", liq.salarial + liq.viaticos);
      renglon(g++, 7, "rojo", liq.saldoCuentas);
      renglon(g++, 7, "sueldo", (liq.nomina?.basico ?? 0) + (liq.nomina?.auxilio ?? 0));
      renglon(g++, 7, "seguro (salud y pension)", -((liq.nomina?.salud ?? 0) + (liq.nomina?.pension ?? 0)));
      if (liq.prestamos) renglon(g++, 7, "prestamo", -liq.prestamos);
      renglon(g++, 7, "TOTAL", { formula: `SUM(I${desde}:I${g - 1})`, result: Math.round(liq.totalAPagar ?? 0) }, true);
    } else {
      // Sin liquidacion del mes: lo de los viajes de este carro.
      renglon(g++, 7, "% (viajes de este carro)", k.pagoConductor);
      renglon(g++, 7, "rojo", k.rojo);
      renglon(g++, 7, "sale a deber conductor", { formula: `I${desde}+I${desde + 1}`, result: Math.round(k.alConductor) }, true);
    }
    g += 1;
  }

  hoja.views = [{ state: "frozen", ySplit: 2 }];
}

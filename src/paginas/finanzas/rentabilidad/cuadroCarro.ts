/**
 * El cuadro de un carro en el mes como la hoja de Excel de antes (SWK-973):
 * la tabla de viajes, los arreglos, el resumen "producido - anticipos -
 * sueldo - ... = queda" y el bloque de cada conductor. Lo nuevo frente al
 * Excel: los aportes y las prestaciones de la nomina (pension, ARL, caja,
 * prima, cesantias, intereses, vacaciones...) y los gastos generales que le
 * tocan al carro, que antes no se contaban.
 *
 * El resumen sale de la cascada de Utilidades, asi que "queda" es la utilidad
 * del carro del reparto:
 * - anticipos: los anticipos de los viajes sin cuenta de viaje + lo que
 *   cargan los viajes con cuenta (lo que recibio el conductor; si su rojo aun
 *   no paso a la nomina, sus gastos);
 * - sueldo: % + rojo + sueldo (el rojo de los viajes es un adelanto o un
 *   reembolso del sueldo y va en la nomina del conductor al liquidarlo);
 * - los aportes y prestaciones, uno por uno;
 * - arreglos (gastos directos del carro) y gastos generales.
 * Este archivo no depende de exceljs (se prueba aparte).
 */
import type { CascadaVehiculo, FondoVehiculo, NominaVehiculo, PartidaUtilidad } from "../../../api/cliente";

/** Lo que se necesita de un carro para su resumen (de Rentabilidad, del reparto o de su cuenta). */
export type CarroResumen = { cascada: CascadaVehiculo; nomina?: NominaVehiculo[] };

/**
 * Una linea del resumen: lo que se le resta al producido (positivo = gasto).
 * `informativa`: detalle de la linea de arriba con su signo (no se resta otra vez).
 */
export interface LineaResumen {
  texto: string;
  valor: number;
  informativa?: boolean;
}

/** El resumen del carro: producido - lineas = queda (la utilidad del carro). */
export interface ResumenCarro {
  producido: number;
  lineas: LineaResumen[];
  queda: number;
}

/** Centavos exactos. */
const c2 = (v: number) => Math.round(v * 100 + Number.EPSILON) / 100;
/** Suma a centavos exactos. */
const suma = (xs: number[]) => c2(xs.reduce((s, x) => s + x, 0));

/** El gasto que es la cuenta de viaje de un viaje (lo que carga el viaje). */
export const esCuentaViaje = (p: PartidaUtilidad) => p.origen === "CUENTA_VIAJE" || /^Cuenta de viaje /.test(p.descripcion);

/** Conceptos que forman el "sueldo" del Excel (% + rojo + sueldo). */
const SUELDO = new Set(["basico", "auxilio", "variable", "viaticos", "rojo"]);
/** Orden y nombre de los aportes y prestaciones en el resumen. */
const PRESTACIONES: Array<[string, string]> = [
  ["pensionEmpleador", "pension (empresa)"],
  ["saludEmpleador", "salud (empresa)"],
  ["arl", "ARL"],
  ["caja", "caja de compensacion"],
  ["prima", "prima"],
  ["cesantias", "cesantias"],
  ["interesesCesantias", "intereses de cesantias"],
  ["vacaciones", "vacaciones"],
  ["upcAdicional", "UPC adicional"],
  ["ajuste", "ajuste de nomina"],
  ["otros", "otros de nomina"],
];

/** Lo de la nomina del carro sumado por concepto. */
export function nominaPorConcepto(carro: CarroResumen): Map<string, number> {
  const r = new Map<string, number>();
  const lineas =
    carro.nomina ?? carro.cascada.conductor.map((p) => ({ monto: p.monto, conceptos: [{ clave: "otros", nombre: p.descripcion, monto: p.monto }] }));
  for (const l of lineas) for (const c of l.conceptos) r.set(c.clave, c2((r.get(c.clave) ?? 0) + c.monto));
  return r;
}

/** Los arreglos (gastos directos del carro que no son cuentas de viaje). */
export const arreglosDe = (carro: CarroResumen) => carro.cascada.directos.filter((p) => !esCuentaViaje(p));

/** El resumen del carro como en el Excel, de producido a queda (la utilidad del carro del reparto). */
export function resumenCarro(carro: CarroResumen): ResumenCarro {
  const c = carro.cascada;
  const producido = c2(c.ingresos - c.totalDescuentos);
  const anticipos = c2(c.anticipos + suma(c.directos.filter(esCuentaViaje).map((p) => p.monto)));
  const nomina = nominaPorConcepto(carro);
  const de = (k: string) => nomina.get(k) ?? 0;
  const sueldo = suma([...nomina].filter(([k]) => SUELDO.has(k)).map(([, v]) => v));
  const lineas: LineaResumen[] = [
    { texto: "anticipos (y cuentas de viaje)", valor: anticipos },
    { texto: "sueldo (% + rojo + sueldo)", valor: sueldo },
    { texto: "   % salarial y viaticos", valor: c2(de("variable") + de("viaticos")), informativa: true },
    { texto: "   rojo de los viajes", valor: de("rojo"), informativa: true },
    { texto: "   sueldo basico y auxilio", valor: c2(de("basico") + de("auxilio")), informativa: true },
    ...PRESTACIONES.filter(([k]) => de(k)).map(([k, t]): LineaResumen => ({ texto: t, valor: de(k) })),
    { texto: "arreglos", valor: suma(arreglosDe(carro).map((p) => p.monto)) },
    { texto: "gastos generales", valor: c.totalGenerales },
  ];
  // Por si algo de la cascada no quedo en ninguna linea (no deberia): que "queda" sea la utilidad del reparto.
  const restado = suma(lineas.filter((l) => !l.informativa).map((l) => l.valor));
  const diferencia = c2(producido - restado - c.utilidad);
  if (Math.abs(diferencia) >= 1) lineas.push({ texto: "otros", valor: diferencia });
  return { producido, lineas, queda: c.utilidad };
}

/**
 * Lo del fondo del carro despues de "queda", como en el Excel: + mes anterior
 * = antes de repartir; - repartimos = lo que queda en el fondo. Lo liquidado
 * al dueno por los viajes va al final, solo como dato (no resta). La base (lo que se deja en el carro) no se resta:
 * dice cuanto se puede repartir (disponible = antes de repartir - base).
 */
export function lineasFondo(f: FondoVehiculo): Array<{ texto: string; valor: number; total?: boolean; signo: "+" | "-" | "=" | "" }> {
  return [
    { texto: "queda (utilidad del carro)", valor: f.utilidad, signo: "" },
    { texto: "mes anterior (saldo del fondo)", valor: f.saldoAnterior, signo: "+" },
    // Deudas de los socios (Gastos > Deudas de socios): solo si las hay en el mes.
    ...(f.aplazado ? [{ texto: "gastos aplazados (deuda del socio con la empresa)", valor: f.aplazado, signo: "+" as const }] : []),
    ...(f.descontado ? [{ texto: "descontado de deudas de socios", valor: f.descontado, signo: "-" as const }] : []),
    { texto: "antes de repartir", valor: f.antesDeRepartir, signo: "=", total: true },
    { texto: `   base que se deja en el carro: ${Math.round(f.base).toLocaleString("es-CO")} -> disponible`, valor: f.disponible, signo: "" },
    { texto: "repartimos", valor: f.repartimos, signo: "-" },
    { texto: "queda en el fondo (pasa al mes siguiente)", valor: f.saldoFinal, signo: "=", total: true },
    ...(f.liquidado ? [{ texto: "dato: pagado al dueno por los viajes (no resta)", valor: f.liquidado, signo: "" as const }] : []),
  ];
}

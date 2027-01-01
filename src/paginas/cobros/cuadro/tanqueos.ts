/**
 * El cuadro de anticipos por tanqueo: lo que se entrego de una vez en una
 * bomba (la ida y, si la hay, su vuelta), con su estado frente a la bomba.
 * Sin dependencias de React: se prueba aparte (tanqueos.test.ts).
 */
import type { AnticipoBomba } from "../../../api/cliente";
import type { TonoPastilla } from "../../../componentes/TablaDatos";

/**
 * Cruce con la relacion de la bomba:
 * - CRUZADO: todo lo que dio la bomba (combustible y efectivo) tiene su vale
 *   (o, sin ningun vale, ya traia la factura de la bomba del Excel) y coincide.
 * - DIFERENCIA: el valor de algun vale no es el que se habia registrado
 *   (1.000 o mas), aunque aun falten vales: hay que revisarlo.
 * - SIN_CRUZAR: aun no aparece en ninguna relacion de la bomba.
 * - SOLO_EFECTIVO: no paso por la bomba; no hay nada que cruzar.
 */
export type EstadoCruce = "CRUZADO" | "DIFERENCIA" | "SIN_CRUZAR" | "SOLO_EFECTIVO";

/** Un tanqueo con sus tramos (ida y vuelta) y sus totales. */
export interface Tanqueo {
  clave: string;
  tanqueoId: number | null;
  fecha: string;
  placa: string;
  bombaId: number | null;
  bomba: string | null;
  idaYVuelta: boolean;
  facturaBomba: string | null;
  fechaFacturaBomba: string | null;
  fechaVencimientoBomba: string | null;
  flota: string | null;
  ida: AnticipoBomba;
  vuelta: AnticipoBomba | null;
  tramos: AnticipoBomba[];
  efectivo: number;
  combustible: number;
  total: number;
  cruce: EstadoCruce;
  /** Combustible del vale - lo que se habia registrado (suma de los tramos cruzados). */
  diferencia: number;
  /** Todo lo de la bomba pagado (fecha de pago en cada tramo). */
  pagado: boolean;
  /** Fecha de pago (la de la ida). */
  fechaPago: string | null;
  /** Todos sus tramos marcados a mano como cruzados. */
  cruzadoManual: boolean;
}

/** Diferencia que se toma como real (por debajo son redondeos). */
export const DIFERENCIA_MINIMA = 1000;

/** Lo que cambio el combustible de un tramo al cruzarlo: valor del vale (o de los galones) - lo registrado. */
export const diferenciaCombustible = (t: AnticipoBomba) => (t.combustibleEntregado === null ? 0 : t.combustible - t.combustibleEntregado);
/** Lo que cambio el efectivo de un tramo al cruzarlo con el vale de efectivo. */
export const diferenciaEfectivo = (t: AnticipoBomba) => (t.efectivoEntregado === null ? 0 : t.efectivo - t.efectivoEntregado);
/** Lo que un tramo cambio al cruzarlo (combustible y efectivo). */
export const diferenciaTramo = (t: AnticipoBomba) => diferenciaCombustible(t) + diferenciaEfectivo(t);

/**
 * Lo que le falta a un tramo para quedar cruzado: el vale de combustible y/o
 * el de efectivo (solo de lo que dio la bomba).
 */
export function faltaCruzar(t: AnticipoBomba): { combustible: boolean; efectivo: boolean } {
  const deBomba = t.bombaId !== null;
  return {
    combustible: deBomba && t.combustible > 0 && !t.cruzadoCombustible,
    efectivo: deBomba && t.efectivo > 0 && !t.cruzadoEfectivo,
  };
}

/** Agrupa los tramos por tanqueo (los anticipos viejos sin tanqueo quedan solos). */
export function agruparPorTanqueo(tramos: AnticipoBomba[]): Tanqueo[] {
  const grupos = new Map<string, AnticipoBomba[]>();
  for (const t of tramos) {
    const clave = t.tanqueoId ? `t${t.tanqueoId}` : `a${t.id}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), t]);
  }
  return [...grupos.entries()].map(([clave, ts]) => {
    const ida = ts.find((t) => t.tramo === "IDA") ?? ts[0];
    const vuelta = ts.find((t) => t.tramo === "VUELTA" && t !== ida) ?? null;
    const conCombustible = ts.filter((t) => t.combustible > 0 && t.bombaId !== null);
    const diferencia = ts.reduce((s, t) => s + diferenciaTramo(t), 0);
    const conBomba = ts.filter((t) => t.bombaId !== null);
    const pagado = conBomba.length > 0 && conBomba.every((t) => !!t.fechaPago);
    // Cruzado: marcado a mano; o con la factura de la bomba y ya pagado; o con
    // todos sus vales. Sin ningun vale y con la factura: se cargo del Excel ya cruzado.
    const conVales = ts.some((t) => t.cruzadoCombustible || t.cruzadoEfectivo);
    const aMano = ts.every((t) => !!t.cruzadoManual);
    const cruzado =
      conCombustible.length > 0 &&
      (aMano || (!!ida.facturaBomba && pagado) || (conVales ? ts.every((t) => !faltaCruzar(t).combustible && !faltaCruzar(t).efectivo) : !!ida.facturaBomba));
    return {
      clave,
      tanqueoId: ida.tanqueoId,
      fecha: ida.fecha,
      placa: ida.placa ?? "",
      bombaId: ida.bombaId,
      bomba: ida.bomba,
      idaYVuelta: ida.idaYVuelta || !!vuelta,
      facturaBomba: ida.facturaBomba,
      fechaFacturaBomba: ida.fechaFacturaBomba,
      fechaVencimientoBomba: ida.fechaVencimientoBomba ?? null,
      flota: ida.flota,
      ida,
      vuelta,
      tramos: vuelta ? [ida, vuelta] : ts,
      efectivo: ts.reduce((s, t) => s + t.efectivo, 0),
      combustible: ts.reduce((s, t) => s + t.combustible, 0),
      total: ts.reduce((s, t) => s + t.valor, 0),
      // Una diferencia se muestra aunque aun falten vales: es lo que hay que revisar.
      cruzadoManual: aMano,
      cruce:
        conCombustible.length === 0
          ? "SOLO_EFECTIVO"
          : aMano
            ? "CRUZADO"
            : Math.abs(diferencia) >= DIFERENCIA_MINIMA
              ? "DIFERENCIA"
              : cruzado
                ? "CRUZADO"
                : "SIN_CRUZAR",
      diferencia,
      pagado,
      fechaPago: ida.fechaPago,
    };
  });
}

/**
 * Posibles vueltas de un tanqueo (indicio): otros tanqueos de un solo tramo
 * de la misma placa y el mismo dia que no se juntaron solos (pasa cuando hay
 * 3 o mas ese dia, o en distinta bomba). Se juntan a mano con un clic.
 */
export function posiblesVueltas(g: Tanqueo, todos: Tanqueo[]): Tanqueo[] {
  if (g.idaYVuelta || !g.tanqueoId) return [];
  return todos.filter((o) => o !== g && !o.idaYVuelta && !!o.tanqueoId && o.placa === g.placa && o.fecha === g.fecha);
}

/** Colores de las bombas (no se usa el verde: es el de los cruzados). */
const COLORES_BOMBA: TonoPastilla[] = ["azul", "naranja", "morado", "turquesa", "amarillo"];

/**
 * Color de cada bomba: por orden alfabetico, uno distinto a cada una (con
 * mas de 5 bombas se repiten). El mismo nombre siempre da el mismo color
 * mientras no se agreguen bombas.
 */
export function coloresBombas(nombres: Array<string | null>): Map<string, TonoPastilla> {
  const unicos = [...new Set(nombres.filter((n): n is string => !!n))].sort((a, b) => a.localeCompare(b, "es"));
  return new Map(unicos.map((n, i) => [n, COLORES_BOMBA[i % COLORES_BOMBA.length]]));
}

/**
 * Estado de un solo tramo frente a la bomba (la vista por tramo, como el
 * cuadro de la empresa), con las mismas reglas del tanqueo: marcado a mano,
 * diferencia con el vale, con factura y pagado, o con sus vales (sin ningun
 * vale, la factura de la bomba basta).
 */
export function estadoTramo(t: AnticipoBomba): EstadoCruce {
  // Como en el tanqueo: sin combustible de la bomba no hay nada que cruzar.
  if (t.bombaId === null || t.combustible <= 0) return "SOLO_EFECTIVO";
  if (t.cruzadoManual) return "CRUZADO";
  if (Math.abs(diferenciaTramo(t)) >= DIFERENCIA_MINIMA) return "DIFERENCIA";
  if (t.facturaBomba && t.fechaPago) return "CRUZADO";
  const falta = faltaCruzar(t);
  if (t.cruzadoCombustible || t.cruzadoEfectivo) return !falta.combustible && !falta.efectivo ? "CRUZADO" : "SIN_CRUZAR";
  return t.facturaBomba ? "CRUZADO" : "SIN_CRUZAR";
}

/**
 * Boton de la columna Cruce para cruzar a mano un tanqueo (sus tramos) sin la
 * relacion de la bomba (diferencias pequenas, un anticipo que hubo que
 * borrar): "Cruzar a mano" si tiene bomba y no esta cruzado; si ya lo esta a
 * mano, "Quitar". null si no aplica.
 */
export function accionCruceManual(tramos: AnticipoBomba[], estado: EstadoCruce): "CRUZAR" | "QUITAR" | null {
  if (!tramos.length || tramos[0].bombaId === null) return null;
  if (tramos.every((t) => !!t.cruzadoManual)) return "QUITAR";
  return estado === "CRUZADO" ? null : "CRUZAR";
}

/** Sugerencia del otro tramo (la vuelta de una ida o la ida de una vuelta). */
export interface SugerenciaTramo {
  /** PAREJA: ya estan juntos en el tanqueo; POSIBLE: otro tramo suelto de la placa ese dia. */
  tipo: "PAREJA" | "POSIBLE";
  otro: AnticipoBomba;
}

/**
 * El otro tramo de un anticipo: su pareja en el tanqueo, o (indicio) los
 * tramos sueltos de la misma placa el mismo dia que estan en otro tanqueo de
 * un solo tramo, para juntarlos con un clic.
 */
export function sugerenciasTramo(t: AnticipoBomba, todos: AnticipoBomba[]): SugerenciaTramo[] {
  const delTanqueo = (x: AnticipoBomba) => (x.tanqueoId ? todos.filter((o) => o.tanqueoId === x.tanqueoId) : [x]);
  const pareja = t.tanqueoId ? todos.find((o) => o.tanqueoId === t.tanqueoId && o.id !== t.id) : undefined;
  if (pareja) return [{ tipo: "PAREJA", otro: pareja }];
  if (!t.tanqueoId) return [];
  const placa = (p: string | null) =>
    String(p ?? "")
      .replace(/[^A-Z0-9]/gi, "")
      .toUpperCase();
  return todos
    .filter(
      (o) =>
        o.id !== t.id && !!o.tanqueoId && o.tanqueoId !== t.tanqueoId && placa(o.placa) === placa(t.placa) && o.fecha === t.fecha && delTanqueo(o).length === 1,
    )
    .map((otro) => ({ tipo: "POSIBLE" as const, otro }));
}

/** El combustible de un tramo del formulario de anticipo y con que se calculo. */
export interface TramoCombustible {
  combustible: number;
  galones: number | null;
  precio: number;
  descuento: number;
  /** true: salio de los galones (no se escribio el valor). */
  calculado: boolean;
}

/**
 * Combustible de un tramo segun lo escrito: si se escribio el valor, ese; si
 * no, con los galones y la formula de la bomba (galones x precio - descuento,
 * redondeado). Precio vacio = el de la bomba; descuento vacio = galones x el
 * descuento por galon de la bomba elegida en esa fecha.
 */
export function combustibleDelTramo(
  t: { combustible: string; galones: string; precioGalon: string; descuento: string },
  precioSugerido: number,
  descuentoGalon: number,
): TramoCombustible {
  const numero = (v: string) => (v.trim() === "" ? 0 : Number(v) || 0);
  const galones = numero(t.galones) > 0 ? Number(t.galones) : null;
  const precio = t.precioGalon.trim() ? numero(t.precioGalon) : precioSugerido;
  const descuento = t.descuento.trim() ? numero(t.descuento) : galones ? Math.round(galones * descuentoGalon) : 0;
  const formula = galones ? Math.round(galones * precio - descuento) : 0;
  const escrito = numero(t.combustible);
  return { combustible: escrito || formula, galones, precio, descuento, calculado: !escrito && !!galones };
}

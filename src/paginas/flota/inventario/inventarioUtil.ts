/**
 * Calculos de la pantalla de inventario sin React (se prueban aparte en
 * inventarioUtil.test.ts).
 */
import type { LlantaInventario, MantenimientoVehiculo, TipoArreglo } from "../../../api/cliente";
import { esquemaCamion, nombreCorto } from "../vehiculos/esquemaCamion";

/** Hoy "AAAA-MM-DD" en hora de Colombia. */
export const hoyLocal = () => new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);

/** Una posicion de llanta del vehiculo y la llanta que tiene (si tiene). */
export interface PosicionLlanta {
  id: string;
  nombre: string;
  ocupada: LlantaInventario | null;
}

/**
 * Posiciones de llanta de un vehiculo segun su configuracion (las mismas de
 * la vista desde abajo), con la llanta montada en cada una.
 */
export function posicionesLlanta(configuracion: string | null, llantas: LlantaInventario[], vehiculoId: number | null): PosicionLlanta[] {
  if (vehiculoId === null) return [];
  const montadas = new Map(llantas.filter((l) => l.estado === "MONTADA" && l.vehiculoId === vehiculoId).map((l) => [l.posicion, l]));
  return esquemaCamion(configuracion)
    .partes.filter((p) => p.grupo === "llantas")
    .map((p) => ({ id: p.id, nombre: nombreCorto(p), ocupada: montadas.get(p.id) ?? null }));
}

/** Tipos de arreglo con su nombre y la pieza que se les pone por defecto (los mismos del backend). */
export const TIPOS_ARREGLO: Record<TipoArreglo, { nombre: string; parte: string | null }> = {
  ACEITE: { nombre: "Cambio de aceite", parte: "aceite" },
  FILTROS: { nombre: "Cambio de filtros", parte: "motor" },
  ENGRASE: { nombre: "Engrase", parte: null },
  ALINEACION: { nombre: "Alineacion y balanceo", parte: null },
  REVISION: { nombre: "Revision", parte: null },
  ARREGLO: { nombre: "Arreglo", parte: null },
  OTRO: { nombre: "Otro", parte: null },
};

/** Algo que se le hizo a una pieza: un arreglo, un repuesto del inventario o el montaje de una llanta. */
export interface EventoParte {
  clase: "arreglo" | "repuesto" | "llanta";
  fecha: string;
  /** "Cambio de aceite", "2 Filtro de aceite", "Montada la llanta LL-0007 · Michelin". */
  que: string;
  km: number | null;
  costo: number | null;
  /** Quien lo pago o lo compro (null = la empresa). */
  quien: string | null;
  /** Id del arreglo (para anularlo). */
  arregloId?: number;
}

/**
 * Lo que se le ha hecho a una pieza del vehiculo, lo mas reciente primero:
 * sus arreglos, los repuestos del inventario puestos en ella y, si es una
 * posicion de llanta, el montaje de la llanta que tiene. El primero es el
 * ultimo arreglo o cambio.
 */
export function historialParte(m: MantenimientoVehiculo, parte: string): EventoParte[] {
  const ev: EventoParte[] = [
    ...m.arreglos
      .filter((a) => a.parte === parte)
      .map((a) => ({ clase: "arreglo" as const, fecha: a.fecha, que: a.descripcion, km: a.km, costo: a.costo, quien: a.socio, arregloId: a.id })),
    ...m.salidas
      .filter((x) => x.parte === parte)
      .map((x) => ({ clase: "repuesto" as const, fecha: x.fecha, que: `${x.cantidad} ${x.descripcion}`, km: x.km, costo: x.costo, quien: null })),
    ...m.llantas
      .filter((l) => l.posicion === parte && l.montadaDesde)
      .map((l) => ({
        clase: "llanta" as const,
        fecha: String(l.montadaDesde).slice(0, 10),
        que: `Montada la llanta ${l.numero} · ${l.marca}${l.referencia ? ` ${l.referencia}` : ""}`,
        km: l.kmMontada,
        costo: l.costo,
        quien: l.socio,
      })),
  ];
  return ev.sort((a, b) => (a.fecha === b.fecha ? 0 : a.fecha < b.fecha ? 1 : -1));
}

/** Ultimo arreglo de un tipo en el vehiculo (p. ej. el ultimo cambio de aceite), o null. */
export function ultimoArreglo(m: MantenimientoVehiculo, tipo: TipoArreglo) {
  return m.arreglos.filter((a) => a.tipo === tipo).sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : b.id - a.id))[0] ?? null;
}

/** Km recorridos desde un evento segun el odometro del GPS (null si falta alguno o no tiene sentido). */
export function kmDesde(km: number | null, odometro: number | null): number | null {
  if (km === null || odometro === null) return null;
  const d = Math.round(odometro - km);
  return d >= 0 ? d : null;
}

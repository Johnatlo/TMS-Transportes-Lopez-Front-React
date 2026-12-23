/**
 * Calculos de la pantalla de inventario sin React (se prueban aparte en
 * inventarioUtil.test.ts).
 */
import type { LlantaInventario } from "../../api/cliente";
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

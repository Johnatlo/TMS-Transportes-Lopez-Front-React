/**
 * Reglas del GPS en la pantalla (sin React ni Leaflet: se prueban aparte):
 * color y nombre de cada estado, "hace cuanto", filtros del mapa y la
 * tarjeta del carro al pasar el mouse.
 */
import type { EstadoGps, UnidadGps } from "../api/tipos";

/** Color del punto y nombre de cada estado. */
export const ESTADOS_GPS: Record<EstadoGps, { color: string; nombre: string }> = {
  MOVIMIENTO: { color: "#16a34a", nombre: "En movimiento" },
  DETENIDO: { color: "#eab308", nombre: "Detenido, motor encendido" },
  APAGADO: { color: "#94a3b8", nombre: "Apagado" },
  SIN_REPORTE: { color: "#dc2626", nombre: "Sin reportar" },
};

/** "hace 5 min", "hace 2 h 10 min", "hace 3 dias" (vacio sin fecha). */
export function haceCuanto(iso: string | null | undefined, ahora: Date): string {
  if (!iso) return "";
  const min = Math.max(0, Math.floor((ahora.getTime() - Date.parse(iso)) / 60_000));
  if (min < 1) return "hace menos de 1 min";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `hace ${h} h${min % 60 ? ` ${min % 60} min` : ""}`;
  return `hace ${Math.floor(h / 24)} dias`;
}

/** Minutos en el mismo sitio en texto ("45 min", "3 h 20 min"); vacio si se esta moviendo. */
export function tiempoQuieto(min: number | null | undefined): string {
  if (!min || min < 1) return "";
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `${Math.floor(h / 24)} dias`;
}

/** Filtros del mapa. */
export type FiltroGps = "TODOS" | "PROPIOS" | "TERCEROS" | "EN_VIAJE" | "SIN_REPORTE";
export const FILTROS_GPS: Array<{ id: FiltroGps; nombre: string }> = [
  { id: "TODOS", nombre: "Todos" },
  { id: "PROPIOS", nombre: "Propios" },
  { id: "TERCEROS", nombre: "Terceros" },
  { id: "EN_VIAJE", nombre: "En viaje" },
  { id: "SIN_REPORTE", nombre: "Sin reportar" },
];

/** Los carros que deja ver el filtro. */
export function filtrarGps(unidades: UnidadGps[], filtro: FiltroGps): UnidadGps[] {
  return unidades.filter((u) => {
    if (filtro === "PROPIOS") return !u.tercero;
    if (filtro === "TERCEROS") return u.tercero;
    if (filtro === "EN_VIAJE") return !!u.viaje;
    if (filtro === "SIN_REPORTE") return u.estado === "SIN_REPORTE";
    return true;
  });
}

/** Placa con guion para mostrar ("XJB207" -> "XJB-207"). */
export const placaConGuion = (p: string) => (/^[A-Z]{3}\d{3}$/.test(p) ? `${p.slice(0, 3)}-${p.slice(3)}` : p);

/** Escapa texto para el HTML de la tarjeta de Leaflet. */
function escapar(t: string): string {
  return t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Donde esta, en una linea: "Viterbo, Caldas · Aut Conexion Pacifico 3". */
export function lugarGps(u: Pick<UnidadGps, "ciudad" | "departamento" | "direccion">): string {
  const ciudad = [u.ciudad, u.departamento].filter(Boolean).join(", ");
  return [ciudad, u.direccion].filter(Boolean).join(" · ") || "Sin direccion";
}

/** Tarjeta del carro al pasar el mouse por el mapa (HTML para Leaflet). */
export function tarjetaGps(u: UnidadGps, ahora: Date): string {
  const e = ESTADOS_GPS[u.estado];
  const quieto = u.estado !== "MOVIMIENTO" ? tiempoQuieto(u.minutosMismoSitio) : "";
  const filas = [
    `<span class="carro-estado"><i style="background:${e.color}"></i>${escapar(e.nombre)}${u.estado === "MOVIMIENTO" && u.velocidad ? ` · ${u.velocidad} km/h` : ""}</span>`,
    `<span>${escapar(lugarGps(u))}</span>`,
    quieto && `<span>En el mismo sitio hace ${escapar(quieto)}</span>`,
    u.viaje && `<span>Manifiesto ${escapar(u.viaje.manifiesto ?? "-")}${u.viaje.ruta ? ` · ${escapar(u.viaje.ruta)}` : ""}</span>`,
    u.viaje?.cliente && `<span>${escapar(u.viaje.cliente)}</span>`,
    u.viaje?.conductor && `<span>Conductor: ${escapar(u.viaje.conductor)}</span>`,
    `<span class="carro-pie">Reporto ${escapar(haceCuanto(u.fechaEvento, ahora))}${u.tercero ? " · tercero" : ""}</span>`,
  ].filter(Boolean);
  return `<div class="carro-tarjeta"><strong>${escapar(placaConGuion(u.placa))}</strong>${filas.join("")}</div>`;
}

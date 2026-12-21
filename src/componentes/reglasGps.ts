/**
 * Reglas del GPS en la pantalla (sin React ni Leaflet: se prueban aparte):
 * color y nombre de cada estado, "hace cuanto", filtros del mapa y la
 * tarjeta del carro al pasar el mouse.
 */
import type { EstadoGps, ParadaGps, TipoTramo, TramoGps, UnidadGps } from "../api/tipos";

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

/** Fecha y hora de Colombia corta: "18/12 13:24". */
export const horaGps = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date(iso))
    .replace(",", "");

/** Solo la hora de Colombia: "13:24". */
const soloHora = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));

/** Cuando arranco: "Arranco entre 18/12 13:01 y 13:24", "Arranco a las 18/12 13:24" o "Sigue ahi". */
export function textoArranque(p: Pick<ParadaGps, "arranqueDesde" | "arranqueHasta">): string {
  if (!p.arranqueHasta) return "Sigue ahi";
  const min = (Date.parse(p.arranqueHasta) - Date.parse(p.arranqueDesde)) / 60_000;
  if (min <= 1) return `Arranco a las ${horaGps(p.arranqueHasta)}`;
  const mismoDia = horaGps(p.arranqueDesde).slice(0, 5) === horaGps(p.arranqueHasta).slice(0, 5);
  return `Arranco entre ${horaGps(p.arranqueDesde)} y ${mismoDia ? soloHora(p.arranqueHasta) : horaGps(p.arranqueHasta)}`;
}

/** Cada tipo de tramo del recorrido: nombre, color e icono (como en Satrack). */
export const TRAMOS_GPS: Record<TipoTramo, { nombre: string; color: string; icono: string }> = {
  MOVIMIENTO: { nombre: "En movimiento", color: "#16a34a", icono: "➤" },
  RALENTI: { nombre: "Detenido (ralenti)", color: "#f59e0b", icono: "❚❚" },
  APAGADO: { nombre: "Apagado", color: "#6b7280", icono: "■" },
};

/** Duracion como en Satrack: "2h 17min 50s", "52min 28s", "40s". */
export function duracionGps(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return [h ? `${h}h` : "", h || m ? `${m}min` : "", `${s % 60}s`].filter(Boolean).join(" ");
}

/** Hora de Colombia con segundos: "10:02:56 a. m.". */
export const horaSegGps = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date(iso));

/** Fecha de Colombia: "21/12/2026". */
export const fechaGps = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(iso));

/** El lapso de un tramo: "21/12/2026 - 10:01:04 a. m. a 10:02:56 a. m." (con la otra fecha si cambia de dia). */
export function lapsoTramo(t: Pick<TramoGps, "desde" | "hasta">): string {
  const otroDia = fechaGps(t.desde) !== fechaGps(t.hasta);
  return `${fechaGps(t.desde)} - ${horaSegGps(t.desde)} a ${otroDia ? `${fechaGps(t.hasta)} - ` : ""}${horaSegGps(t.hasta)}`;
}

/** Donde fue la parada: nuestro sitio cercano o la direccion y ciudad. */
export function lugarParada(p: Pick<ParadaGps, "cerca" | "direccion" | "ciudad">): string {
  return textoCerca({ cerca: p.cerca, puntoSatrack: null }) || [p.direccion, p.ciudad].filter(Boolean).join(", ") || "Sin direccion";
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

/** "En Planta A (cargue)" o "A 300 m de Bodega B"; vacio si no esta cerca de ninguno de nuestros sitios. */
export function textoCerca(u: Pick<UnidadGps, "cerca" | "puntoSatrack">): string {
  const c = u.cerca;
  if (c) {
    const papel = c.papel === "CARGUE" ? " (cargue)" : c.papel === "DESCARGUE" ? " (descargue)" : "";
    return c.metros < 150
      ? `En ${c.nombre}${papel}`
      : `A ${c.metros >= 1000 ? `${(c.metros / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(c.metros / 10) * 10} m`} de ${c.nombre}${papel}`;
  }
  return u.puntoSatrack ? `En ${u.puntoSatrack}` : "";
}

/** Donde esta, en una linea: "Viterbo, Caldas · Aut Conexion Pacifico 3". */
export function lugarGps(u: Pick<UnidadGps, "ciudad" | "departamento" | "direccion">): string {
  const ciudad = [u.ciudad, u.departamento].filter(Boolean).join(", ");
  return [ciudad, u.direccion].filter(Boolean).join(" · ") || "Sin direccion";
}

/**
 * Icono A, la flecha de rumbo: circulo del color del estado con anillo
 * violeta de SOFI; flecha hacia donde va si se mueve, punto blanco si no.
 */
export function iconoFlecha(u: Pick<UnidadGps, "estado" | "rumbo">, elegida: boolean): string {
  const c = ESTADOS_GPS[u.estado].color;
  const centro =
    u.estado === "MOVIMIENTO" && u.rumbo !== null
      ? `<path d="M24 13 L31 31 L24 27 L17 31 Z" fill="#fff" transform="rotate(${u.rumbo} 24 24)"/>`
      : `<circle cx="24" cy="24" r="4.5" fill="#fff"/>`;
  return (
    `<svg width="${elegida ? 44 : 36}" height="${elegida ? 44 : 36}" viewBox="0 0 48 48" aria-hidden="true">` +
    `<circle cx="24" cy="24" r="21" fill="none" stroke="#a855f7" stroke-width="${elegida ? 5 : 3}" stroke-opacity="${elegida ? 0.9 : 0.55}"/>` +
    `<circle cx="24" cy="24" r="16" fill="${c}" stroke="#fff" stroke-width="3"/>${centro}</svg>`
  );
}

/** Icono C, la etiqueta con la placa: punto de estado con flecha pequena de rumbo y la placa. */
export function iconoEtiqueta(u: Pick<UnidadGps, "estado" | "rumbo" | "placa">, elegida: boolean): string {
  const c = ESTADOS_GPS[u.estado].color;
  const centro =
    u.estado === "MOVIMIENTO" && u.rumbo !== null
      ? `<path d="M8 3.5 L11 11 L8 9.4 L5 11 Z" fill="#fff" transform="rotate(${u.rumbo} 8 8)"/>`
      : `<circle cx="8" cy="8" r="2" fill="#fff"/>`;
  return (
    `<div class="etiqueta-gps${elegida ? " elegida" : ""}" style="border-color:${c}">` +
    `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="${c}"/>${centro}</svg>` +
    `<span>${escapar(placaConGuion(u.placa))}</span></div><i class="etiqueta-gps-pico" style="border-top-color:${c}"></i>`
  );
}

/** Tarjeta del carro al pasar el mouse por el mapa (HTML para Leaflet). */
export function tarjetaGps(u: UnidadGps, ahora: Date): string {
  const e = ESTADOS_GPS[u.estado];
  const quieto = u.estado !== "MOVIMIENTO" ? tiempoQuieto(u.minutosMismoSitio) : "";
  const cerca = textoCerca(u);
  const filas = [
    cerca && `<span class="carro-cerca">${escapar(cerca)}</span>`,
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

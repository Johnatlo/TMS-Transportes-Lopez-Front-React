/**
 * Mapa (Leaflet) con la posicion REAL de los carros segun Satrack.
 *
 * - Icono: lejos, la flecha de rumbo (color del estado, anillo violeta de
 *   SOFI); de cerca (zoom >= ZOOM_ETIQUETA), la etiqueta con la placa. Ver
 *   reglasGps.ts. Tarjeta del carro al pasar el mouse; clic = elegirlo.
 * - Nuestros sitios (remitentes y destinatarios con coordenadas) como
 *   cuadritos violeta con su nombre, desde ZOOM_SITIOS.
 * - El trayecto de un carro (si se da): la linea del recorrido y las paradas
 *   numeradas; al llegar uno nuevo, el mapa lo encuadra. foco centra un punto.
 * - Boton Mapa / Satelite (imagenes de Esri con los nombres de lugares encima).
 *
 * Encuadra los carros solo cuando cambia cuales se muestran (no en cada
 * actualizacion, para no mover el mapa mientras alguien lo mira). Al elegir
 * un carro desde afuera (seleccionada), lo centra.
 */
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { SitioGps, Trayecto, UnidadGps } from "../api/tipos";
import { ESTADOS_GPS, horaGps, iconoEtiqueta, iconoFlecha, lugarParada, placaConGuion, tarjetaGps, textoArranque, textoCerca, tiempoQuieto } from "./reglasGps";

/** Desde este zoom el carro se ve con la etiqueta de la placa. */
const ZOOM_ETIQUETA = 12;
/** Desde este zoom se ven nuestros sitios. */
const ZOOM_SITIOS = 10;
/** Por debajo de esta altura (px) la tarjeta completa no cabe: se muestra una linea corta. */
const ALTO_TARJETA = 320;

/** Escapa texto para la tarjeta del sitio. */
const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** El mapa con los carros dados; seleccionada resalta y centra uno; sitios = nuestros lugares con nombre. */
export default function MapaGps({
  unidades,
  sitios = [],
  trayecto = null,
  foco = null,
  seleccionada,
  alSeleccionar,
  zoomUno = 14,
}: {
  unidades: UnidadGps[];
  sitios?: SitioGps[];
  /** Recorrido y paradas de un carro. */
  trayecto?: Trayecto | null;
  /** Punto a centrar (por ejemplo la parada tocada en la lista). */
  foco?: [number, number] | null;
  seleccionada?: string | null;
  alSeleccionar?: (placa: string) => void;
  /** Zoom cuando hay un solo carro. */
  zoomUno?: number;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const capaCarros = useRef<L.LayerGroup | null>(null);
  const capaSitios = useRef<L.LayerGroup | null>(null);
  const capaTrayecto = useRef<L.LayerGroup | null>(null);
  const encuadrado = useRef("");
  const elegir = useRef(alSeleccionar);
  elegir.current = alSeleccionar;
  const [zoom, setZoom] = useState(5);

  useEffect(() => {
    if (!contenedor.current) return;
    const m = L.map(contenedor.current, { zoomControl: true, attributionControl: true }).setView([4.6, -74.1], 5);
    const calles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" });
    const satelite = L.layerGroup([
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 19,
        attribution: "Imagenes &copy; Esri, Maxar, Earthstar Geographics",
      }),
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19 }),
    ]);
    calles.addTo(m);
    L.control.layers({ Mapa: calles, Satelite: satelite }, undefined, { position: "topright" }).addTo(m);
    // Los sitios van en su propia capa, debajo de los carros.
    m.createPane("sitiosGps").style.zIndex = "450";
    m.createPane("paradasGps").style.zIndex = "550";
    capaSitios.current = L.layerGroup().addTo(m);
    capaTrayecto.current = L.layerGroup().addTo(m);
    capaCarros.current = L.layerGroup().addTo(m);
    mapa.current = m;
    m.on("zoomend", () => setZoom(m.getZoom()));
    const observador = new ResizeObserver(() => m.invalidateSize());
    observador.observe(contenedor.current);
    return () => {
      observador.disconnect();
      m.remove();
      mapa.current = null;
      capaCarros.current = null;
      capaSitios.current = null;
      capaTrayecto.current = null;
      encuadrado.current = "";
    };
  }, []);

  // Nuestros sitios: solo de cerca, para no llenar el mapa.
  useEffect(() => {
    const g = capaSitios.current;
    if (!g) return;
    g.clearLayers();
    if (zoom < ZOOM_SITIOS) return;
    for (const s of sitios) {
      L.marker([s.latitud, s.longitud], {
        icon: L.divIcon({ className: "sitio-gps", html: "<i></i>", iconSize: [12, 12], iconAnchor: [6, 6] }),
        keyboard: false,
        pane: "sitiosGps",
      })
        .bindTooltip(`<strong>${escapar(s.nombre)}</strong>${s.ciudad ? `<br>${escapar(s.ciudad)}` : ""}`, {
          direction: "top",
          className: "tooltip-carro",
          offset: [0, -4],
        })
        .addTo(g);
    }
  }, [sitios, zoom]);

  // El trayecto: la linea del recorrido y las paradas numeradas; encuadra al llegar uno nuevo.
  const trayectoClave = trayecto ? `${trayecto.placa}|${trayecto.desde}|${trayecto.hasta}` : "";
  useEffect(() => {
    const m = mapa.current;
    const g = capaTrayecto.current;
    if (!m || !g) return;
    g.clearLayers();
    if (!trayecto?.puntos.length) return;
    const linea = L.polyline(
      trayecto.puntos.map((p) => [p.latitud, p.longitud] as [number, number]),
      { color: "#7c2fc4", weight: 4, opacity: 0.8 },
    ).addTo(g);
    const primero = trayecto.puntos[0];
    L.circleMarker([primero.latitud, primero.longitud], { radius: 5, color: "#fff", weight: 2, fillColor: "#7c2fc4", fillOpacity: 1, pane: "paradasGps" })
      .bindTooltip(`Inicio del rango: ${horaGps(primero.fecha)}`, { direction: "top", className: "tooltip-carro tooltip-corta" })
      .addTo(g);
    trayecto.paradas.forEach((p, i) => {
      L.marker([p.latitud, p.longitud], {
        icon: L.divIcon({ className: "parada-gps", html: `<span>${i + 1}</span>`, iconSize: [22, 22], iconAnchor: [11, 11] }),
        pane: "paradasGps",
      })
        .bindTooltip(
          `<strong>${i + 1}. ${escapar(lugarParada(p))}</strong><br>Llego ${p.llegadaPrecisa ? "" : "~"}${horaGps(p.llegada)}<br>${escapar(textoArranque(p))}<br>Detenido ${
            tiempoQuieto(p.minutos) || "menos de 1 min"
          }${p.apagado ? " · apago el motor" : ""}`,
          { direction: "top", className: "tooltip-carro tooltip-corta", offset: [0, -8] },
        )
        .addTo(g);
    });
    m.fitBounds(linea.getBounds(), { padding: [24, 24], maxZoom: 15 });
    // Solo al cambiar de trayecto (placa o rango), no al recargar el mismo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trayectoClave, trayecto?.paradas.length]);

  useEffect(() => {
    if (foco && mapa.current) mapa.current.setView(foco, Math.max(mapa.current.getZoom(), 15));
  }, [foco]);

  useEffect(() => {
    const m = mapa.current;
    const g = capaCarros.current;
    if (!m || !g) return;
    g.clearLayers();
    const ahora = new Date();
    const etiqueta = zoom >= ZOOM_ETIQUETA;
    const corta = (contenedor.current?.clientHeight ?? 0) < ALTO_TARJETA;
    for (const u of unidades) {
      const elegida = u.placa === seleccionada;
      const icon = etiqueta
        ? L.divIcon({ className: "icono-gps", html: iconoEtiqueta(u, elegida), iconSize: [96, 34], iconAnchor: [48, 34] })
        : L.divIcon({
            className: "icono-gps",
            html: iconoFlecha(u, elegida),
            iconSize: elegida ? [44, 44] : [36, 36],
            iconAnchor: elegida ? [22, 22] : [18, 18],
          });
      L.marker([u.latitud, u.longitud], { icon, zIndexOffset: elegida ? 1000 : 0, title: u.placa })
        .bindTooltip(
          corta ? escapar([placaConGuion(u.placa), ESTADOS_GPS[u.estado].nombre, textoCerca(u)].filter(Boolean).join(" · ")) : tarjetaGps(u, ahora),
          {
            direction: corta ? "top" : "auto",
            className: corta ? "tooltip-carro tooltip-corta" : "tooltip-carro",
            offset: corta ? [0, etiqueta ? -34 : -16] : etiqueta ? [0, -17] : [0, 0],
          },
        )
        .on("click", () => elegir.current?.(u.placa))
        .addTo(g);
    }
    // Encuadra solo si cambio el grupo de carros.
    const clave = unidades
      .map((u) => u.placa)
      .sort()
      .join(",");
    if (clave !== encuadrado.current && !trayectoClave) {
      encuadrado.current = clave;
      if (unidades.length === 1) m.setView([unidades[0].latitud, unidades[0].longitud], zoomUno);
      else if (unidades.length > 1)
        m.fitBounds(L.latLngBounds(unidades.map((u) => [u.latitud, u.longitud] as [number, number])), { padding: [28, 28], maxZoom: 11 });
      else m.setView([4.6, -74.1], 5);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unidades, seleccionada, zoomUno, zoom]);

  // Centra el carro elegido desde afuera (por ejemplo al buscar su placa).
  useEffect(() => {
    const m = mapa.current;
    const u = unidades.find((x) => x.placa === seleccionada);
    if (m && u) m.setView([u.latitud, u.longitud], Math.max(m.getZoom(), 13));
    // Solo al cambiar la seleccion, no en cada actualizacion de posiciones.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seleccionada]);

  return <div ref={contenedor} className="mapa-seguimiento" />;
}

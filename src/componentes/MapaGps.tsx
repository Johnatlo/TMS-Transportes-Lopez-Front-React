/**
 * Mapa (Leaflet) con la posicion REAL de los carros segun Satrack: un punto
 * por carro con el color de su estado (ver reglasGps.ts) y su tarjeta al
 * pasar el mouse. Al hacer clic se elige el carro (alSeleccionar).
 *
 * Encuadra los carros solo cuando cambia cuales se muestran (no en cada
 * actualizacion, para no mover el mapa mientras alguien lo mira). Al elegir
 * un carro desde afuera (seleccionada), lo centra.
 */
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { UnidadGps } from "../api/tipos";
import { ESTADOS_GPS, tarjetaGps } from "./reglasGps";

/** El mapa con los carros dados; seleccionada resalta y centra uno. */
export default function MapaGps({
  unidades,
  seleccionada,
  alSeleccionar,
  zoomUno = 13,
}: {
  unidades: UnidadGps[];
  seleccionada?: string | null;
  alSeleccionar?: (placa: string) => void;
  /** Zoom cuando hay un solo carro. */
  zoomUno?: number;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const capa = useRef<L.LayerGroup | null>(null);
  const encuadrado = useRef("");
  const elegir = useRef(alSeleccionar);
  elegir.current = alSeleccionar;

  useEffect(() => {
    if (!contenedor.current) return;
    const m = L.map(contenedor.current, { zoomControl: true, attributionControl: true }).setView([4.6, -74.1], 5);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "&copy; OpenStreetMap" }).addTo(m);
    capa.current = L.layerGroup().addTo(m);
    mapa.current = m;
    const observador = new ResizeObserver(() => m.invalidateSize());
    observador.observe(contenedor.current);
    return () => {
      observador.disconnect();
      m.remove();
      mapa.current = null;
      capa.current = null;
      encuadrado.current = "";
    };
  }, []);

  useEffect(() => {
    const m = mapa.current;
    const g = capa.current;
    if (!m || !g) return;
    g.clearLayers();
    const ahora = new Date();
    for (const u of unidades) {
      const elegida = u.placa === seleccionada;
      L.circleMarker([u.latitud, u.longitud], {
        radius: elegida ? 10 : 8,
        color: elegida ? "#af50ff" : "#fff",
        weight: elegida ? 4 : 2,
        fillColor: ESTADOS_GPS[u.estado].color,
        fillOpacity: 1,
        className: u.estado === "MOVIMIENTO" ? "marcador-carro" : undefined,
      })
        .bindTooltip(tarjetaGps(u, ahora), { direction: "top", className: "tooltip-carro", offset: [0, -6] })
        .on("click", () => elegir.current?.(u.placa))
        .addTo(g);
    }
    // Encuadra solo si cambio el grupo de carros.
    const clave = unidades
      .map((u) => u.placa)
      .sort()
      .join(",");
    if (clave !== encuadrado.current) {
      encuadrado.current = clave;
      if (unidades.length === 1) m.setView([unidades[0].latitud, unidades[0].longitud], zoomUno);
      else if (unidades.length > 1)
        m.fitBounds(L.latLngBounds(unidades.map((u) => [u.latitud, u.longitud] as [number, number])), { padding: [24, 24], maxZoom: 11 });
      else m.setView([4.6, -74.1], 5);
    }
  }, [unidades, seleccionada, zoomUno]);

  // Centra el carro elegido desde afuera (por ejemplo al buscar su placa).
  useEffect(() => {
    const m = mapa.current;
    const u = unidades.find((x) => x.placa === seleccionada);
    if (m && u) m.setView([u.latitud, u.longitud], Math.max(m.getZoom(), 10));
    // Solo al cambiar la seleccion, no en cada actualizacion de posiciones.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seleccionada]);

  return <div ref={contenedor} className="mapa-seguimiento" />;
}

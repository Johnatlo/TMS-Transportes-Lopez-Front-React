/**
 * Ubicacion de un vehiculo segun Satrack, con "Actualizar ahora".
 *
 * - compacta: una linea (para el despacho): donde esta, estado y hace cuanto.
 * - con mapa: el mapa pequeno, los datos y el recorrido (para el perfil del
 *   vehiculo).
 * - lateral: al lado del formulario al planillar: el mapa centrado en el
 *   carro, donde esta y cuanto lleva ahi, y su recorrido de las ultimas 24 h,
 *   para ver a que hora arranco y escribir las citas a mano. Sin GPS no
 *   muestra nada (el formulario usa todo el ancho).
 *
 * "Actualizar ahora" pide esa placa a Satrack; el servidor deja maximo una
 * consulta cada 30 segundos por placa (si varios oprimen, va una sola). Si
 * el vehiculo no tiene GPS de Satrack (o es un tercero sin viaje en curso),
 * no muestra nada en compacta y un aviso con mapa.
 */
import { useEffect, useState } from "react";
import { api } from "../api/cliente";
import type { GpsVehiculo, TramoGps, Trayecto } from "../api/tipos";
import { useDatos } from "../ganchos/useDatos";
import MapaGps from "./MapaGps";
import TrayectoGps from "./TrayectoGps";
import { ESTADOS_GPS, haceCuanto, lugarGps, placaConGuion, textoCerca, tiempoQuieto } from "./reglasGps";

/** Se refresca solo desde SOFI (no consulta a Satrack) cada minuto. */
const REFRESCO_MS = 60_000;

/** La ubicacion del vehiculo: compacta (una linea), con mapa o al lado del formulario (lateral). */
export default function UbicacionGps({ vehiculoId, conMapa = false, lateral = false }: { vehiculoId: number; conMapa?: boolean; lateral?: boolean }) {
  const lectura = useDatos(() => api.getGpsVehiculo(vehiculoId), [vehiculoId]);
  const [fresco, setFresco] = useState<GpsVehiculo | null>(null);
  const [actualizando, setActualizando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ahora, setAhora] = useState(() => new Date());
  const [trayecto, setTrayecto] = useState<Trayecto | null>(null);
  const [tramo, setTramo] = useState<TramoGps | null>(null);
  const { recargar } = lectura;

  useEffect(() => {
    setFresco(null);
    setAviso(null);
  }, [vehiculoId]);
  useEffect(() => {
    const t = setInterval(() => {
      setAhora(new Date());
      recargar();
    }, REFRESCO_MS);
    return () => clearInterval(t);
  }, [recargar]);
  // Lo ultimo que llego (la lectura de cada minuto o el "Actualizar ahora").
  const d = fresco && lectura.datos && Date.parse(fresco.unidad?.leidoEn ?? "") >= Date.parse(lectura.datos.unidad?.leidoEn ?? "") ? fresco : lectura.datos;

  async function actualizar() {
    setActualizando(true);
    setAviso(null);
    try {
      const r = await api.actualizarGps(vehiculoId);
      setFresco(r);
      setAviso(r.aviso ?? null);
      setAhora(new Date());
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setActualizando(false);
    }
  }

  if (lectura.cargando && !d) return conMapa && !lateral ? <div className="dato-sec">Buscando la ubicacion...</div> : null;
  if (lectura.error) return conMapa && !lateral ? <div className="dato-sec">No se pudo leer la ubicacion: {lectura.error}</div> : null;
  const u = d?.unidad;
  if (!u) return conMapa && !lateral ? <div className="dato-sec">Este vehiculo no tiene GPS de Satrack (o es un tercero sin viaje en curso).</div> : null;

  const e = ESTADOS_GPS[u.estado];
  const quieto = u.estado !== "MOVIMIENTO" ? tiempoQuieto(u.minutosMismoSitio) : "";
  const boton = (
    <button type="button" className="btn-link" onClick={actualizar} disabled={actualizando}>
      {actualizando ? "Actualizando..." : "Actualizar ahora"}
    </button>
  );
  const avisos = (
    <>
      {aviso && <div className="dato-sec texto-vencido">{aviso} Se muestra la ultima posicion guardada.</div>}
      {!aviso && d?.conexion.ultimoError && (
        <div className="dato-sec texto-vencido">
          {d.conexion.ultimoError} Sin datos nuevos de Satrack {haceCuanto(d.conexion.errorDesde, ahora).replace("hace", "desde hace")}.
        </div>
      )}
    </>
  );

  if (lateral)
    return (
      <aside className="gps-lateral" aria-label="GPS del vehiculo">
        <div className="gps-lateral-cabecera">
          <strong>GPS {placaConGuion(u.placa)}</strong>
          <span className="carro-estado">
            <i style={{ background: e.color }} />
            {e.nombre}
            {u.estado === "MOVIMIENTO" && u.velocidad ? ` · ${u.velocidad} km/h` : ""}
            {quieto && ` · lleva ${quieto} en el mismo sitio`}
          </span>
          <span className="dato-sec">
            {textoCerca(u) ? `${textoCerca(u)} · ` : ""}
            {lugarGps(u)} · reporto {haceCuanto(u.fechaEvento, ahora)}
          </span>
          {boton}
        </div>
        {avisos}
        <div className="gps-lateral-mapa">
          <MapaGps unidades={[u]} seleccionada={u.placa} trayecto={trayecto} tramo={tramo} zoomUno={15} encuadrarRecorrido={false} />
        </div>
        <TrayectoGps vehiculoId={vehiculoId} alCargar={setTrayecto} alElegir={setTramo} horasIniciales={24} />
      </aside>
    );

  if (!conMapa)
    return (
      <div className="ubicacion-gps">
        <span className="carro-estado">
          <i style={{ background: e.color }} />
          <strong>Ahora:</strong>&nbsp;
          {textoCerca(u) ? `${textoCerca(u)} · ` : ""}
          {lugarGps(u)}
        </span>
        <span className="dato-sec">
          {e.nombre}
          {u.estado === "MOVIMIENTO" && u.velocidad ? ` · ${u.velocidad} km/h` : ""}
          {quieto && ` · en el mismo sitio hace ${quieto}`} · reporto {haceCuanto(u.fechaEvento, ahora)}
        </span>
        {boton}
        {avisos}
      </div>
    );

  return (
    <div className="ubicacion-gps-mapa">
      <div className="ubicacion-gps-plano">
        <MapaGps unidades={[u]} seleccionada={u.placa} trayecto={trayecto} tramo={tramo} />
      </div>
      <dl className="resumen-vehiculo">
        <div>
          <dt>Donde esta</dt>
          <dd>
            {textoCerca(u) && <strong className="carro-cerca">{textoCerca(u)}</strong>}
            {lugarGps(u)}
          </dd>
        </div>
        <div>
          <dt>Estado</dt>
          <dd>
            <span className="carro-estado">
              <i style={{ background: e.color }} />
              {e.nombre}
              {u.estado === "MOVIMIENTO" && u.velocidad ? ` · ${u.velocidad} km/h` : ""}
            </span>
          </dd>
        </div>
        {quieto && (
          <div>
            <dt>En el mismo sitio</dt>
            <dd>{quieto}</dd>
          </div>
        )}
        <div>
          <dt>Ultimo reporte</dt>
          <dd>
            {haceCuanto(u.fechaEvento, ahora)}
            {d?.reportaCadaMin ? <span className="dato-sec"> · reporta cada ~{d.reportaCadaMin} min</span> : null}
          </dd>
        </div>
        <div>
          <dt>Odometro (GPS)</dt>
          <dd>{u.odometroKm === null ? "-" : `${Math.round(u.odometroKm).toLocaleString("es-CO")} km`}</dd>
        </div>
        {u.viaje && (
          <div>
            <dt>Viaje en curso</dt>
            <dd>
              Manifiesto {u.viaje.manifiesto ?? "-"}
              {u.viaje.ruta ? ` · ${u.viaje.ruta}` : ""}
            </dd>
          </div>
        )}
      </dl>
      <div>
        {boton}
        {d?.conexion.simulado && <span className="dato-sec"> · datos simulados (este equipo no tiene las credenciales de Satrack)</span>}
      </div>
      {avisos}
      <h4 className="trayecto-gps-titulo">Recorrido</h4>
      <TrayectoGps vehiculoId={vehiculoId} alCargar={setTrayecto} alElegir={setTramo} />
    </div>
  );
}

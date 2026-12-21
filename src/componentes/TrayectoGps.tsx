/**
 * Recorrido de un vehiculo, como lo muestra Satrack: arriba los totales
 * (primer encendido, km, velocidad maxima y el tiempo en movimiento, detenido
 * con el motor prendido y apagado) y abajo el detalle por tramos (en
 * movimiento, detenido en ralenti, apagado) con su lapso exacto, duracion,
 * km y velocidad maxima. Tocar un tramo lo resalta en el mapa (alElegir); el
 * recorrido lo dibuja el mapa de quien lo usa (alCargar).
 *
 * Los carros con historial en Satrack traen todos sus eventos (unos cada 2
 * minutos); los demas, lo que SOFI guarda cada 5 minutos (las horas son
 * aproximadas). Se pide solo al abrirlo, al cambiar el rango o con el boton
 * de actualizar: no se refresca solo.
 */
import { useEffect, useMemo, useState } from "react";
import { api } from "../api/cliente";
import type { TipoTramo, Trayecto, TramoGps } from "../api/tipos";
import { useDatos } from "../ganchos/useDatos";
import { TRAMOS_GPS, duracionGps, horaSegGps, lapsoTramo, lugarParada } from "./reglasGps";

/** Rangos rapidos, en horas (0 = hoy desde la medianoche). */
const RANGOS = [
  { horas: 0, nombre: "Hoy" },
  { horas: 24, nombre: "24 h" },
  { horas: 48, nombre: "48 h" },
  { horas: 168, nombre: "7 dias" },
];
/** Filtros del detalle. */
const FILTROS: Array<{ id: TipoTramo | "TODOS"; nombre: string }> = [
  { id: "TODOS", nombre: "Todo" },
  { id: "MOVIMIENTO", nombre: "En movimiento" },
  { id: "RALENTI", nombre: "Detenido" },
  { id: "APAGADO", nombre: "Apagado" },
];

/** Inicio de un dia de Colombia (UTC-5, sin horario de verano). */
const inicioDia = (dia: string) => new Date(`${dia}T00:00:00-05:00`);
/** Hoy en Colombia ("AAAA-MM-DD"). */
const hoyColombia = () => new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);

/** El rango pedido: un dia (hasta ahora si es hoy) o las ultimas horas. */
function rangoDe(dia: string, horas: number): { desde: string; hasta: string } {
  const ahora = Date.now();
  if (dia || horas === 0) {
    const desde = inicioDia(dia || hoyColombia());
    return {
      desde: desde.toISOString(),
      hasta: new Date(Math.min(ahora, desde.getTime() + 24 * 3_600_000)).toISOString(),
    };
  }
  return {
    desde: new Date(ahora - horas * 3_600_000).toISOString(),
    hasta: new Date(ahora).toISOString(),
  };
}

/** Clave de un tramo (su inicio y tipo son unicos en el recorrido). */
const claveTramo = (t: TramoGps) => `${t.desde}|${t.tipo}`;

/** El recorrido con sus totales y tramos; alCargar recibe el recorrido para el mapa y alElegir el tramo tocado. */
export default function TrayectoGps({
  vehiculoId,
  alCargar,
  alElegir,
  horasIniciales = 24,
}: {
  vehiculoId: number;
  alCargar?: (t: Trayecto | null) => void;
  alElegir?: (t: TramoGps | null) => void;
  /** Rango con el que abre (0 = hoy). */
  horasIniciales?: number;
}) {
  const [horas, setHoras] = useState(horasIniciales);
  const [dia, setDia] = useState("");
  const [vuelta, setVuelta] = useState(0);
  const [filtro, setFiltro] = useState<TipoTramo | "TODOS">("TODOS");
  const [recientesPrimero, setRecientesPrimero] = useState(true);
  const [elegido, setElegido] = useState<string | null>(null);
  // El rango se calcula al elegirlo o al actualizar (no cambia solo).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rango = useMemo(() => rangoDe(dia, horas), [dia, horas, vuelta]);
  const t = useDatos(() => api.getGpsTrayecto(vehiculoId, rango.desde, rango.hasta, 10), [vehiculoId, rango]);

  useEffect(() => {
    alCargar?.(t.datos ?? null);
  }, [t.datos, alCargar]);
  useEffect(() => () => alCargar?.(null), [alCargar]);
  useEffect(() => {
    setElegido(null);
    alElegir?.(null);
    // Solo al cambiar de vehiculo o de rango.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehiculoId, rango]);

  const d = t.datos;
  const tramos = useMemo(() => {
    const lista = (d?.tramos ?? []).filter((x) => filtro === "TODOS" || x.tipo === filtro);
    return recientesPrimero ? [...lista].reverse() : lista;
  }, [d, filtro, recientesPrimero]);

  function elegir(x: TramoGps) {
    const k = claveTramo(x);
    setElegido(k === elegido ? null : k);
    alElegir?.(k === elegido ? null : x);
  }

  const r = d?.resumen;
  return (
    <div className="trayecto-gps">
      <div className="trayecto-gps-barra">
        <div className="chips-gps" role="group" aria-label="Rango del recorrido">
          {RANGOS.map((x) => (
            <button
              key={x.horas}
              type="button"
              className={!dia && horas === x.horas ? "chip-gps activo" : "chip-gps"}
              onClick={() => {
                setDia("");
                setHoras(x.horas);
              }}
            >
              {x.nombre}
            </button>
          ))}
        </div>
        <label>
          Dia <input type="date" value={dia} max={hoyColombia()} onChange={(e) => setDia(e.target.value)} />
        </label>
        <button type="button" className="btn-link" onClick={() => setVuelta((v) => v + 1)} disabled={t.cargando} title="Volver a pedir el recorrido">
          {t.cargando && d ? "Actualizando..." : "↻ Actualizar"}
        </button>
      </div>

      {t.cargando && !d && <div className="dato-sec">Cargando el recorrido...</div>}
      {t.error && <div className="dato-sec texto-vencido">No se pudo leer el recorrido: {t.error}</div>}
      {d && r && (
        <>
          {d.puntos.length === 0 ? (
            <div className="dato-sec">Sin posiciones en este rango.</div>
          ) : (
            <dl className="resumen-recorrido">
              <div>
                <dd>{r.primerEncendido ? horaSegGps(r.primerEncendido) : "-"}</dd>
                <dt>1er. encendido</dt>
              </div>
              <div>
                <dd>{r.km === null ? "-" : `${r.km.toLocaleString("es-CO")} km`}</dd>
                <dt>Total recorrido</dt>
              </div>
              <div>
                <dd>{r.velMax === null ? "-" : `${r.velMax} km/h`}</dd>
                <dt>Vel. max.</dt>
              </div>
              <div>
                <dd>{duracionGps(r.segundosMovimiento)}</dd>
                <dt>
                  <i style={{ background: TRAMOS_GPS.MOVIMIENTO.color }} />
                  En movimiento
                </dt>
              </div>
              <div>
                <dd>{duracionGps(r.segundosRalenti)}</dd>
                <dt>
                  <i style={{ background: TRAMOS_GPS.RALENTI.color }} />
                  Detenido (ralenti)
                </dt>
              </div>
              <div>
                <dd>{duracionGps(r.segundosApagado)}</dd>
                <dt>
                  <i style={{ background: TRAMOS_GPS.APAGADO.color }} />
                  Apagado
                </dt>
              </div>
            </dl>
          )}

          {d.tramos.length > 0 && (
            <>
              <div className="recorrido-cabecera">
                <strong>Detalle del recorrido</strong>
                <div className="chips-gps" role="group" aria-label="Que tramos ver">
                  {FILTROS.map((x) => (
                    <button key={x.id} type="button" className={filtro === x.id ? "chip-gps activo" : "chip-gps"} onClick={() => setFiltro(x.id)}>
                      {x.nombre}
                    </button>
                  ))}
                </div>
                <button type="button" className="btn-link" onClick={() => setRecientesPrimero((v) => !v)}>
                  {recientesPrimero ? "↓ Mas recientes primero" : "↑ Mas antiguos primero"}
                </button>
              </div>
              <ol className="tramos-gps">
                {tramos.map((x) => {
                  const k = claveTramo(x);
                  const tipo = TRAMOS_GPS[x.tipo];
                  // El ultimo tramo detenido sigue corriendo: cuanto lleva hasta ahora.
                  const lleva = x.enCurso && x.tipo !== "MOVIMIENTO" ? (Date.now() - Date.parse(x.desde)) / 1000 : null;
                  return (
                    <li key={k}>
                      <button type="button" className={k === elegido ? "elegido" : ""} onClick={() => elegir(x)} title="Ver en el mapa">
                        <span className="tramo-gps-icono" style={{ color: tipo.color }} aria-hidden>
                          {tipo.icono}
                        </span>
                        <span className="tramo-gps-texto">
                          <strong>
                            {tipo.nombre}
                            {x.enCurso && (x.tipo === "MOVIMIENTO" ? " - (fin del recorrido)" : " - sigue ahi")}
                          </strong>
                          {x.tipo !== "MOVIMIENTO" && <span>{lugarParada(x)}</span>}
                          <span className="dato-sec">
                            {lapsoTramo(x)}
                            {x.enCurso ? " (ultimo reporte)" : ""}
                          </span>
                          <span className="tramo-gps-datos">
                            <span>⏱ {lleva !== null ? `Lleva ${duracionGps(lleva)}` : duracionGps(x.segundos)}</span>
                            {x.km !== null && <span>{x.km.toLocaleString("es-CO")} km</span>}
                            {x.velMax !== null && <span>Max. {x.velMax} km/h</span>}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
          <p className="dato-sec">
            {d.fuente === "SATRACK"
              ? "Recorrido de Satrack con todos sus eventos (unos cada 2 minutos)."
              : "Este carro no tiene historial en Satrack o el rango es de hace mas de 5 dias: sale de lo que guarda SOFI cada 5 minutos, asi que las horas son aproximadas (entre dos reportes)."}
          </p>
        </>
      )}
    </div>
  );
}

/**
 * Trayecto de un vehiculo (para planillar): el rango (ultimas horas o un dia),
 * el tiempo minimo de parada y la lista de paradas con llegada, arranque y
 * tiempo detenido. El recorrido lo dibuja el mapa de quien lo usa (alCargar).
 *
 * Sale del historial que guarda SOFI cada 5 minutos: no consulta a Satrack.
 * Por eso el arranque se da como una ventana ("entre 13:01 y 13:24").
 */
import { useEffect, useMemo, useState } from "react";
import { api } from "../api/cliente";
import type { ParadaGps, Trayecto } from "../api/tipos";
import { useDatos } from "../ganchos/useDatos";
import { horaGps, lugarParada, textoArranque, tiempoQuieto } from "./reglasGps";

/** Rangos rapidos, en horas. */
const RANGOS = [
  { horas: 12, nombre: "12 h" },
  { horas: 24, nombre: "24 h" },
  { horas: 48, nombre: "48 h" },
  { horas: 168, nombre: "7 dias" },
];
/** Minutos minimos para contar una parada. */
const MINIMOS = [5, 10, 30, 60];

/** Inicio y fin (ISO) de un dia de Colombia (UTC-5, sin horario de verano). */
function diaColombia(dia: string) {
  const desde = new Date(`${dia}T00:00:00-05:00`);
  return { desde: desde.toISOString(), hasta: new Date(desde.getTime() + 24 * 3_600_000).toISOString() };
}

/** El trayecto con sus paradas; alCargar recibe el recorrido para el mapa y alElegir la parada tocada. */
export default function TrayectoGps({
  vehiculoId,
  alCargar,
  alElegir,
}: {
  vehiculoId: number;
  alCargar?: (t: Trayecto | null) => void;
  alElegir?: (p: ParadaGps) => void;
}) {
  const [horas, setHoras] = useState(24);
  const [dia, setDia] = useState("");
  const [minimo, setMinimo] = useState(10);
  // Las ultimas horas se cuentan desde que se eligio el rango (no cambian solas).
  const rango = useMemo(() => {
    if (dia) return diaColombia(dia);
    const hasta = new Date();
    return { desde: new Date(hasta.getTime() - horas * 3_600_000).toISOString(), hasta: hasta.toISOString() };
  }, [dia, horas]);
  const t = useDatos(() => api.getGpsTrayecto(vehiculoId, rango.desde, rango.hasta, minimo), [vehiculoId, rango, minimo]);

  useEffect(() => {
    alCargar?.(t.datos ?? null);
  }, [t.datos, alCargar]);
  useEffect(() => () => alCargar?.(null), [alCargar]);

  const d = t.datos;
  return (
    <div className="trayecto-gps">
      <div className="trayecto-gps-barra">
        <div className="chips-gps" role="group" aria-label="Rango del trayecto">
          {RANGOS.map((r) => (
            <button
              key={r.horas}
              type="button"
              className={!dia && horas === r.horas ? "chip-gps activo" : "chip-gps"}
              onClick={() => {
                setDia("");
                setHoras(r.horas);
              }}
            >
              {r.nombre}
            </button>
          ))}
        </div>
        <label>
          Dia <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
        </label>
        <label>
          Paradas de
          <select value={minimo} onChange={(e) => setMinimo(Number(e.target.value))}>
            {MINIMOS.map((m) => (
              <option key={m} value={m}>
                {m} min o mas
              </option>
            ))}
          </select>
        </label>
      </div>

      {t.cargando && !d && <div className="dato-sec">Cargando el trayecto...</div>}
      {t.error && <div className="dato-sec texto-vencido">No se pudo leer el trayecto: {t.error}</div>}
      {d && (
        <>
          <div className="dato-sec">
            {d.puntos.length === 0
              ? "Sin posiciones guardadas en este rango."
              : `${d.puntos.length} posiciones${d.km !== null ? ` · ${d.km.toLocaleString("es-CO")} km recorridos` : ""} · ${d.paradas.length} ${
                  d.paradas.length === 1 ? "parada" : "paradas"
                } de ${minimo} min o mas`}
          </div>
          {d.paradas.length > 0 && (
            <ol className="paradas-gps">
              {d.paradas.map((p, i) => (
                <li key={p.llegada}>
                  <button type="button" onClick={() => alElegir?.(p)} title="Ver en el mapa">
                    <span className="parada-gps-num">{i + 1}</span>
                    <span className="parada-gps-texto">
                      <strong>{lugarParada(p)}</strong>
                      <span>
                        Llego {p.llegadaPrecisa ? "" : "~"}
                        {horaGps(p.llegada)} · <strong>{textoArranque(p)}</strong>
                      </span>
                      <span className="dato-sec">
                        Detenido {tiempoQuieto(p.minutos) || "menos de 1 min"}
                        {p.apagado ? " · apago el motor" : " · motor encendido"}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}
          <p className="dato-sec">Satrack reporta cada 5 minutos o mas (menos con el motor apagado): el arranque es el lapso entre dos reportes.</p>
        </>
      )}
    </div>
  );
}

/**
 * Revisar anticipos: los que probablemente estan en el viaje equivocado
 * (vueltas de mas de 15 dias sin viaje, vueltas lejos de su ida, vueltas sin
 * ida, idas lejos de su tanqueo, viajes anulados, viajes con 3 o mas
 * anticipos y posibles duplicados), con el viaje donde se registro y los
 * viajes que podrian ser los correctos.
 *
 * Cada caso se arregla aqui mismo: asignar o mover a otro viaje (avisa si ese
 * viaje ya tiene anticipos), pasar una vuelta a ida, quitar el viaje de una
 * vuelta, borrar un anticipo repetido, o "Esta bien asi" para que no vuelva a
 * salir. Nada se cambia solo.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { apiCuadro } from "../../../api/cliente";
import type { CasoRevision, TipoCasoRevision, TramoCaso, ViajeCandidato } from "../../../api/cliente";
import Modal from "../../../componentes/Modal";
import { Pastilla } from "../../../componentes/TablaDatos";
import type { TonoPastilla } from "../../../componentes/TablaDatos";
import { fechaCorta, moneda, placaConGuion } from "../../../formato";
import { confirmar } from "../../../componentes/Confirmar";

/** Nombre y color de cada tipo de caso. */
export const TIPO_CASO: Record<TipoCasoRevision, { etiqueta: string; tono: TonoPastilla }> = {
  VUELTA_PENDIENTE_VIEJA: { etiqueta: "Vuelta sin viaje (vieja)", tono: "error" },
  VUELTA_LEJANA: { etiqueta: "Vuelta lejos de la ida", tono: "aviso" },
  VUELTA_SIN_IDA: { etiqueta: "Vuelta sin ida", tono: "aviso" },
  IDA_LEJANA: { etiqueta: "Ida lejos del tanqueo", tono: "aviso" },
  VIAJE_ANULADO: { etiqueta: "En viaje anulado", tono: "error" },
  VIAJE_CON_VARIOS: { etiqueta: "Viaje con 3 o más anticipos", tono: "info" },
  POSIBLE_DUPLICADO: { etiqueta: "Posible duplicado", tono: "morado" },
};

/** Viaje en una linea: empresa, manifiesto y fecha. */
const textoViaje = (v: { empresa: string; manifiesto: string | null; fecha: string }) =>
  `${v.empresa}${v.manifiesto ? ` · Manif. ${v.manifiesto}` : ""} · ${fechaCorta(v.fecha)}`;

/** Lo que ya tiene un viaje candidato. */
function yaTiene(c: ViajeCandidato) {
  if (c.esVueltaDe) return <span className="texto-vencido">Ya es la vuelta de otro tanqueo ({moneda(c.anticipos)})</span>;
  if (c.tramos) return <span className="dato-sec">Ya tiene {moneda(c.anticipos)} de anticipos</span>;
  return <span className="dato-sec">Sin anticipos</span>;
}

/** Ventana "Revisar anticipos": los casos por tipo, cada uno con sus botones para arreglarlo. */
export default function VentanaRevisionAnticipos({
  casos: iniciales,
  alCambiar,
  alCerrar,
}: {
  casos: CasoRevision[];
  /** Despues de cada arreglo (recarga el cuadro y la revision). */
  alCambiar: () => Promise<CasoRevision[]>;
  alCerrar: () => void;
}) {
  const [casos, setCasos] = useState(iniciales);
  const [filtro, setFiltro] = useState<TipoCasoRevision | "TODOS">("TODOS");
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Hace un arreglo y recarga. */
  async function hacer(accion: () => Promise<unknown>) {
    setTrabajando(true);
    setError(null);
    try {
      await accion();
      setCasos(await alCambiar());
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
    } finally {
      setTrabajando(false);
    }
  }

  /** Lleva un tramo a otro viaje (asignar la vuelta o mover), avisando si ese viaje ya tiene anticipos. */
  const mover = async (t: TramoCaso, c: ViajeCandidato) => {
    const que = t.tramo === "VUELTA" ? "la vuelta" : "el anticipo";
    const aviso = c.esVueltaDe
      ? `\n\nOjo: ese viaje ya es la vuelta de otro tanqueo (${moneda(c.anticipos)}).`
      : c.tramos
        ? `\n\nOjo: ese viaje ya tiene ${moneda(c.anticipos)} de anticipos.`
        : "";
    if (await confirmar(`¿Pasar ${que} de ${moneda(t.valor)} al viaje ${textoViaje(c)}?${aviso}`))
      void hacer(() => apiCuadro.actualizarTramo(t.id, { cuadroViajeId: c.id }));
  };
  const borrar = async (t: TramoCaso) => {
    if (
      await confirmar(`¿Borrar ${t.tramo === "VUELTA" ? "la vuelta" : "el anticipo"} de ${moneda(t.valor)} del ${fechaCorta(t.fecha)}? No se puede deshacer.`)
    )
      void hacer(() => apiCuadro.borrarTramo(t.id));
  };
  const ok = (c: CasoRevision) => void hacer(async () => setCasos(await apiCuadro.casoRevisadoOk(c.clave)));

  const cuenta = (tipo: TipoCasoRevision) => casos.filter((c) => c.tipo === tipo).length;
  const visibles = casos.filter((c) => filtro === "TODOS" || c.tipo === filtro);

  return (
    <Modal ancho="pantalla" titulo="Revisar anticipos" alCerrar={alCerrar}>
      <p className="ajuste-nota">
        Anticipos que probablemente quedaron en el viaje equivocado o repetidos. SOFI no cambia nada solo: revisa cada caso y arréglalo aquí, o dale «Está bien
        así» para que no vuelva a salir.
      </p>
      {error && <div className="alert danger">{error}</div>}
      <div className="barra-envio" style={{ flexWrap: "wrap", gap: "0.4rem" }}>
        <button type="button" className={filtro === "TODOS" ? "btn-primary" : "boton-barra"} onClick={() => setFiltro("TODOS")}>
          Todos ({casos.length})
        </button>
        {(Object.keys(TIPO_CASO) as TipoCasoRevision[])
          .filter((t) => cuenta(t) > 0)
          .map((t) => (
            <button key={t} type="button" className={filtro === t ? "btn-primary" : "boton-barra"} onClick={() => setFiltro(t)}>
              {TIPO_CASO[t].etiqueta} ({cuenta(t)})
            </button>
          ))}
      </div>
      {visibles.length === 0 && <p className="dato-sec">No hay anticipos para revisar.</p>}
      {visibles.map((c) => (
        <div key={c.clave} className="ajuste-panel" style={{ marginTop: "0.9rem", opacity: trabajando ? 0.6 : 1 }}>
          <div style={{ display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap" }}>
            <strong>{placaConGuion(c.placa)}</strong>
            <Pastilla tono={TIPO_CASO[c.tipo].tono}>{TIPO_CASO[c.tipo].etiqueta}</Pastilla>
            <span className="dato-sec">Tanqueo del {fechaCorta(c.fecha)}</span>
            <button type="button" className="btn-link" style={{ marginLeft: "auto" }} disabled={trabajando} onClick={() => ok(c)}>
              Está bien así
            </button>
          </div>
          <p style={{ margin: "0.5rem 0" }}>{c.detalle}</p>
          {c.ida && (
            <p className="dato-sec" style={{ margin: "0 0 0.5rem" }}>
              La ida se registró en: <strong>{textoViaje(c.ida)}</strong>{" "}
              <Link className="btn-link" target="_blank" rel="noreferrer" to={`/cuadro?viaje=${c.ida.id}&anticipos=1`}>
                Ver
              </Link>
            </p>
          )}
          <div className="ajuste-scroll">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Anticipo</th>
                  <th className="num">Valor</th>
                  <th>Viaje donde está</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {c.tramos.map((t) => (
                  <tr key={t.id}>
                    <td>
                      {t.tramo === "VUELTA" ? "Vuelta" : "Ida"} · tanqueo {fechaCorta(t.fecha)}
                      <span className="dato-sec" style={{ display: "block" }}>
                        {[t.bomba, t.deExcel ? "Cargado del Excel" : "Registrado a mano", t.conVale ? "con vale de la bomba" : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </td>
                    <td className="num">
                      {moneda(t.valor)}
                      {t.igualA && <span className="dato-sec texto-vencido"> mismo valor</span>}
                    </td>
                    <td>
                      {t.viaje ? (
                        <>
                          {textoViaje(t.viaje)}
                          {t.viaje.anulado && <span className="texto-vencido"> (anulado)</span>}{" "}
                          <Link className="btn-link" target="_blank" rel="noreferrer" to={`/cuadro?viaje=${t.viaje.id}&anticipos=1`}>
                            Ver
                          </Link>
                        </>
                      ) : (
                        <span className="texto-vencido">Sin viaje</span>
                      )}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {c.tipo === "VUELTA_SIN_IDA" && t.tramo === "VUELTA" && (
                        <button
                          type="button"
                          className="btn-link"
                          disabled={trabajando}
                          onClick={async () =>
                            (await confirmar("¿Pasar esta vuelta a ida? Queda como el anticipo de ese viaje.")) &&
                            void hacer(() => apiCuadro.actualizarTramo(t.id, { tramo: "IDA" }))
                          }
                        >
                          Pasar a ida
                        </button>
                      )}
                      {c.tipo === "VUELTA_LEJANA" && t.tramo === "VUELTA" && t.viaje && (
                        <button
                          type="button"
                          className="btn-link"
                          disabled={trabajando}
                          onClick={async () =>
                            (await confirmar("¿Quitarle el viaje a esta vuelta? Queda como vuelta pendiente.")) &&
                            void hacer(() => apiCuadro.actualizarTramo(t.id, { cuadroViajeId: null }))
                          }
                        >
                          Quitar el viaje
                        </button>
                      )}{" "}
                      {c.tipo === "VIAJE_CON_VARIOS" && c.candidatos.length > 0 && (
                        <select
                          value=""
                          disabled={trabajando}
                          aria-label="Mover a otro viaje"
                          onChange={(e) => {
                            const destino = c.candidatos.find((x) => x.id === Number(e.target.value));
                            if (destino) mover(t, destino);
                          }}
                        >
                          <option value="">Mover a otro viaje…</option>
                          {c.candidatos.map((x) => (
                            <option key={x.id} value={x.id}>
                              {fechaCorta(x.fecha)} · {x.empresa}
                              {x.manifiesto ? ` · ${x.manifiesto}` : ""}
                              {x.tramos ? ` (ya tiene ${moneda(x.anticipos)})` : " (sin anticipos)"}
                            </option>
                          ))}
                        </select>
                      )}{" "}
                      <button type="button" className="btn-link texto-vencido" disabled={trabajando} onClick={() => borrar(t)}>
                        Borrar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {c.tipo !== "VIAJE_CON_VARIOS" && c.tipo !== "POSIBLE_DUPLICADO" && (
            <div style={{ marginTop: "0.7rem" }}>
              <div className="dato-sec" style={{ marginBottom: "0.3rem" }}>
                {c.tramos[0].tramo === "VUELTA" && c.ida
                  ? "Viajes de la placa después de la ida (el que podría ser la vuelta):"
                  : "Viajes de la placa cerca de esa fecha:"}
              </div>
              {c.candidatos.length === 0 ? (
                <p className="dato-sec" style={{ margin: 0 }}>
                  No hay viajes de {placaConGuion(c.placa)} en esas fechas. Si la vuelta no se hizo o el viaje no está en el Cuadro pagos, revísalo; si el
                  anticipo sobra, bórralo.
                </p>
              ) : (
                <div className="ajuste-scroll">
                  <table className="tabla">
                    <tbody>
                      {c.candidatos.map((x) => (
                        <tr key={x.id}>
                          <td>
                            {textoViaje(x)} {x.recomendado && <Pastilla tono="ok">Sugerido</Pastilla>}
                          </td>
                          <td>{yaTiene(x)}</td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            <Link className="btn-link" target="_blank" rel="noreferrer" to={`/cuadro?viaje=${x.id}&anticipos=1`}>
                              Ver
                            </Link>{" "}
                            <button type="button" className="btn-link" disabled={trabajando} onClick={() => mover(c.tramos[0], x)}>
                              {c.tramos[0].tramo === "VUELTA" && !c.tramos[0].viaje ? "Asignar como vuelta" : "Mover aquí"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </Modal>
  );
}

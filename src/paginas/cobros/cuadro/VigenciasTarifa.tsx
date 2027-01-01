/**
 * Vigencias de una tarifa de la matriz de fletes: lo que se factura (y, con
 * acuerdo de excedente, lo acordado) desde cada fecha. Cambiar un precio es
 * agregar un valor desde una fecha, no sobrescribir: cada viaje toma el que
 * regia en su fecha. Despues de cambiar, muestra los viajes de la tarifa que
 * quedaron con otro flete para actualizarlos (los facturados no se tocan).
 * Se usa en la Matriz de fletes y en el Control de excedentes.
 */
import { useEffect, useState } from "react";
import { apiCuadro } from "../../../api/cliente";
import type { TarifaFlete, TipoAcordado, VigenciaTarifa, ViajeRecalculo } from "../../../api/cliente";
import { useSesion } from "../../../ganchos/useSesion";
import Modal from "../../../componentes/Modal";
import { fechaCorta, hoyColombia, moneda } from "../../../formato";
import { confirmar } from "../../../componentes/Confirmar";

/** Lo que se muestra de la tarifa. */
export interface TarifaConVigencias {
  id: number;
  nombre: string;
  /** TON, FIJO, POR, POR3 (como se factura). */
  tipo: string;
  vigencias: VigenciaTarifa[];
}

/** "Desde siempre" para la primera (01/01/2000). */
const textoDesde = (d: string) => (d <= "2000-01-01" ? "Desde siempre" : `Desde el ${fechaCorta(d)}`);

/** Numero escrito ("120.000" o "120000"); vacio -> null; NaN si no es numero. */
const leer = (t: string) => (t.trim() === "" ? null : Number(t.replace(/\./g, "").replace(",", ".")));

/** "por tonelada" o "por viaje" segun el tipo de la tarifa. */
const unidad = (tipo: string) => (tipo === "FIJO" ? "por viaje" : tipo === "TON" ? "por tonelada" : `por tonelada (${tipo})`);

/** La ventana de valores (vigencias) de una tarifa, con los viajes por recalcular. */
export default function VigenciasTarifa({
  tarifa,
  alCerrar,
  alCambiar,
}: {
  tarifa: TarifaConVigencias;
  alCerrar: () => void;
  /** Se guardo o borro un valor (la matriz ya cambio). */
  alCambiar: () => void;
}) {
  // El valor acordado lo cambian el rol total y el administrativo.
  const rol = useSesion().usuario?.rol;
  const total = rol === "TOTAL" || rol === "ADMINISTRATIVO";
  const [vigencias, setVigencias] = useState(tarifa.vigencias);
  const hoy = hoyColombia();
  const vigenteEn = (fecha: string) => vigencias.find((v) => v.desde <= fecha) ?? null;
  const [desde, setDesde] = useState(hoy);
  const [valor, setValor] = useState(String(vigenteEn(hoy)?.valor ?? ""));
  const [acordado, setAcordado] = useState(vigenteEn(hoy)?.valorAcordado === null ? "" : String(vigenteEn(hoy)?.valorAcordado ?? ""));
  const [tipoAcordado, setTipoAcordado] = useState<TipoAcordado>(vigenteEn(hoy)?.tipoAcordado ?? (tarifa.tipo === "FIJO" ? "FIJO" : "TON"));
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [recalculo, setRecalculo] = useState<ViajeRecalculo[] | null>(null);
  const [elegidos, setElegidos] = useState<Set<number>>(new Set());

  /** Al cambiar la fecha, el formulario parte de lo que regia en ella. */
  function cambiarDesde(d: string) {
    setDesde(d);
    const v = vigenteEn(d);
    if (v) {
      setValor(v.valor === null ? "" : String(v.valor));
      setAcordado(v.valorAcordado === null ? "" : String(v.valorAcordado));
      if (v.tipoAcordado) setTipoAcordado(v.tipoAcordado);
    }
  }

  async function revisarViajes() {
    const lista = await apiCuadro.recalculoTarifa(tarifa.id);
    setRecalculo(lista);
    setElegidos(new Set(lista.filter((v) => !v.facturado).map((v) => v.id)));
  }

  /** Corre una accion que devuelve la matriz: actualiza las vigencias y revisa los viajes. */
  async function hacer(accion: () => Promise<TarifaFlete[]>, mensaje: string) {
    setError(null);
    setAviso(null);
    setTrabajando(true);
    try {
      const matriz = await accion();
      setVigencias(matriz.find((t) => t.id === tarifa.id)?.vigencias ?? vigencias);
      setAviso(mensaje);
      alCambiar();
      await revisarViajes();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
    } finally {
      setTrabajando(false);
    }
  }

  async function actualizarViajes() {
    setError(null);
    setTrabajando(true);
    try {
      const r = await apiCuadro.aplicarRecalculo(tarifa.id, [...elegidos]);
      setAviso(`Se actualizo el flete de ${r.cambiados} viaje(s).`);
      alCambiar();
      await revisarViajes();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudieron actualizar los viajes.");
    } finally {
      setTrabajando(false);
    }
  }

  // Al abrir: los viajes que ya no cuadran con su vigencia (p. ej. registrados antes de cargar el historico).
  useEffect(() => {
    revisarViajes().catch(() => setRecalculo([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nValor = leer(valor);
  const nAcordado = leer(acordado);
  const valido = desde >= "2000-01-01" && (nValor === null || Number.isFinite(nValor)) && (nAcordado === null || Number.isFinite(nAcordado));
  const antes = vigenteEn(desde);
  const cambiaAcordado = (antes?.valorAcordado ?? null) !== nAcordado || (nAcordado !== null && (antes?.tipoAcordado ?? "TON") !== tipoAcordado);

  return (
    <Modal
      ancho="pantalla"
      titulo={`Valores de ${tarifa.nombre}`}
      alCerrar={alCerrar}
      pie={
        <button className="btn-secondary" onClick={alCerrar}>
          Cerrar
        </button>
      }
    >
      <p className="dato-sec" style={{ marginTop: 0 }}>
        Cada valor rige desde su fecha hasta el siguiente: un viaje toma el que regia en su fecha (un viaje de septiembre registrado hoy se factura con el de
        septiembre). Para cambiar un precio agrega un valor desde la fecha en que cambio. El valor acordado es lo que vale el viaje con un acuerdo de excedente
        (Liquidacion de viajes &gt; Control de excedentes); vacio, el viaje vale lo facturado.
      </p>
      {error && <div className="alert danger">{error}</div>}
      {aviso && <div className="alert success">{aviso}</div>}
      <table className="tabla tabla-compacta">
        <thead>
          <tr>
            <th>Rige</th>
            <th style={{ textAlign: "right" }}>Se factura ({unidad(tarifa.tipo)})</th>
            <th style={{ textAlign: "right" }}>Valor acordado</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {vigencias.map((v, i) => (
            <tr key={v.id}>
              <td>
                {textoDesde(v.desde)}
                {i === vigencias.findIndex((x) => x.desde <= hoy) && <span className="dato-sec"> (vigente hoy)</span>}
              </td>
              <td className="num">{v.valor === null ? "Sin valor" : moneda(v.valor)}</td>
              <td className="num">
                {v.valorAcordado === null ? (
                  <span className="dato-sec">-</span>
                ) : (
                  `${moneda(v.valorAcordado)} ${v.tipoAcordado === "FIJO" ? "por viaje" : "por t"}`
                )}
              </td>
              <td>
                {vigencias.length > 1 && (
                  <button
                    type="button"
                    className="btn-link"
                    disabled={trabajando}
                    onClick={async () =>
                      (await confirmar(`¿Borrar el valor ${textoDesde(v.desde).toLowerCase()}? Esas fechas vuelven al valor anterior.`)) &&
                      hacer(() => apiCuadro.borrarVigencia(tarifa.id, v.id), "Valor borrado.")
                    }
                  >
                    Borrar
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="panel" style={{ marginTop: "0.75rem", padding: "0.8rem 1rem" }}>
        <strong>Agregar o corregir un valor</strong>
        <div className="campos-cuadro" style={{ marginTop: "0.5rem" }}>
          <div>
            <label>Desde (fecha del viaje)</label>
            <input type="date" value={desde} onChange={(e) => cambiarDesde(e.target.value)} />
            {antes?.desde === desde && <span className="dato-sec">Ya hay un valor desde esa fecha: se corrige.</span>}
          </div>
          <div>
            <label>Se factura ({unidad(tarifa.tipo)})</label>
            <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Vacio: se escribe a mano" />
          </div>
          <div>
            <label>Valor acordado (opcional)</label>
            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
              <input
                inputMode="decimal"
                value={acordado}
                onChange={(e) => setAcordado(e.target.value)}
                placeholder="Sin acuerdo"
                style={{ width: "9rem", flex: "1 1 9rem" }}
                disabled={!total}
                title={total ? undefined : "Solo los roles total y administrativo cambian lo acordado"}
              />
              <select style={{ width: "auto" }} value={tipoAcordado} onChange={(e) => setTipoAcordado(e.target.value as TipoAcordado)} disabled={!total}>
                <option value="TON">por tonelada</option>
                <option value="FIJO">por viaje</option>
              </select>
            </div>
            {cambiaAcordado && <span className="dato-sec">Cambia lo que valen los viajes de un cliente con acuerdo desde esa fecha.</span>}
          </div>
        </div>
        <div style={{ marginTop: "0.6rem" }}>
          <button
            className="btn-primary"
            disabled={trabajando || !valido}
            onClick={() =>
              hacer(
                () =>
                  apiCuadro.guardarVigencia(tarifa.id, {
                    desde,
                    valor: nValor,
                    valorAcordado: nAcordado,
                    tipoAcordado: nAcordado === null ? null : tipoAcordado,
                  }),
                "Valor guardado.",
              )
            }
          >
            Guardar valor
          </button>
        </div>
      </div>

      <div style={{ marginTop: "0.75rem" }}>
        <strong>Viajes con un flete distinto al de su fecha</strong>
        {recalculo === null && <p className="dato-sec">Revisando los viajes...</p>}
        {recalculo?.length === 0 && <p className="dato-sec">Todos los viajes de esta tarifa tienen el flete de su fecha.</p>}
        {recalculo && recalculo.length > 0 && (
          <>
            <p className="dato-sec">
              Cada viaje guarda su flete. Estos quedaron con otro valor que el de su fecha: marca los que se deben actualizar. Los ya facturados no se cambian
              (es lo que se cobro).
            </p>
            <table className="tabla tabla-compacta">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Todos"
                      style={{ width: "auto" }}
                      checked={recalculo.filter((v) => !v.facturado).every((v) => elegidos.has(v.id))}
                      onChange={(e) => setElegidos(new Set(e.target.checked ? recalculo.filter((v) => !v.facturado).map((v) => v.id) : []))}
                    />
                  </th>
                  <th>Fecha</th>
                  <th>Placa</th>
                  <th>Empresa</th>
                  <th>Manifiesto</th>
                  <th style={{ textAlign: "right" }}>Flete actual</th>
                  <th style={{ textAlign: "right" }}>Flete de su fecha</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {recalculo.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Actualizar ${v.placa} del ${fechaCorta(v.fecha)}`}
                        style={{ width: "auto" }}
                        disabled={v.facturado}
                        checked={elegidos.has(v.id)}
                        onChange={(e) => {
                          const s = new Set(elegidos);
                          if (e.target.checked) s.add(v.id);
                          else s.delete(v.id);
                          setElegidos(s);
                        }}
                      />
                    </td>
                    <td>{fechaCorta(v.fecha)}</td>
                    <td>{v.placa}</td>
                    <td>{v.empresa}</td>
                    <td className="codigo">{v.manifiesto ?? "-"}</td>
                    <td className="num">{v.valorActual === null ? "-" : moneda(v.valorActual)}</td>
                    <td className="num">{v.valorNuevo === null ? "-" : moneda(v.valorNuevo)}</td>
                    <td className="dato-sec">{v.facturado ? "Facturado" : v.enviado ? "Enviado a facturar" : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="btn-primary" style={{ marginTop: "0.5rem" }} disabled={trabajando || elegidos.size === 0} onClick={actualizarViajes}>
              Actualizar {elegidos.size} viaje(s)
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

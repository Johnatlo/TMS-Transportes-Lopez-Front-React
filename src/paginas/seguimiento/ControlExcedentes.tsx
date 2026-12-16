/**
 * Control de excedentes (Liquidacion de viajes): con algunos clientes (Aburra
 * Limpio) se factura el SICETAC pero el viaje vale lo ACORDADO; la diferencia
 * se le debe al cliente y se devuelve con viajes de CRUCE (sin factura). Como
 * el Excel "Control fletes Aburra": cada viaje con su factura, lo acordado, la
 * diferencia y el saldo a favor del cliente, y aviso cuando alcanza para un
 * cruce. El rol total arma el acuerdo (desde cuando, saldo inicial) y los
 * valores acordados de cada tarifa con su vigencia.
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiSeguimiento, moneda } from "../../api/cliente";
import type { ControlExcedente, DatosExcedentes, TipoAcordado, ViajeExcedente } from "../../api/cliente";
import { useDatos } from "../../ganchos/useDatos";
import { useSesion } from "../../ganchos/useSesion";
import { Cargando, ErrorCarga } from "../../componentes/Estado";
import Indicador from "../../componentes/Indicador";
import Modal from "../../componentes/Modal";
import TablaDatos, { Pastilla } from "../../componentes/TablaDatos";
import type { Columna } from "../../componentes/TablaDatos";
import { fechaCorta, hoyColombia } from "../cuadro/estadosCuadro";

/** Toneladas con dos decimales ("32,70"). */
const toneladas = (kg: number | null) => (kg === null ? "-" : (kg / 1000).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

/** Las columnas del control (como el Excel). */
const COLUMNAS: Columna<ViajeExcedente>[] = [
  { id: "fecha", titulo: "Fecha", valor: (v) => v.fecha, celda: (v) => fechaCorta(v.fecha) },
  { id: "placa", titulo: "Placa", valor: (v) => v.placa, celda: (v) => <strong>{v.placa}</strong> },
  { id: "empresa", titulo: "Empresa", valor: (v) => v.empresa, celda: (v) => v.empresa, prioridad: 60 },
  { id: "manifiesto", titulo: "Manifiesto", valor: (v) => v.manifiesto ?? "", celda: (v) => <span className="codigo">{v.manifiesto ?? "-"}</span> },
  { id: "remision", titulo: "Remision", valor: (v) => v.remision ?? "", celda: (v) => <span className="codigo">{v.remision ?? "-"}</span> },
  { id: "peso", titulo: "Peso (t)", alinear: "derecha", valor: (v) => (v.pesoKg === null ? null : v.pesoKg / 1000), celda: (v) => toneladas(v.pesoKg) },
  {
    id: "factura",
    titulo: "Factura",
    filtrable: true,
    valor: (v) => (v.cruce ? "CRUCE" : (v.facturaNumero ?? "")),
    celda: (v) =>
      v.cruce ? (
        <Pastilla tono="morado">Cruce</Pastilla>
      ) : (
        <>
          {v.facturaNumero ?? "-"}
          {v.facturaFecha && <span className="dato-sec">{fechaCorta(v.facturaFecha)}</span>}
        </>
      ),
  },
  { id: "valorFactura", titulo: "Valor facturado", alinear: "derecha", sumar: "pesos", valor: (v) => v.valorFactura, celda: (v) => moneda(v.valorFactura) },
  { id: "valorAcordado", titulo: "Valor del viaje", alinear: "derecha", sumar: "pesos", valor: (v) => v.valorAcordado, celda: (v) => moneda(v.valorAcordado) },
  {
    id: "diferencia",
    titulo: "Diferencia",
    alinear: "derecha",
    sumar: "pesos",
    valor: (v) => v.diferencia,
    celda: (v) => <span className={v.diferencia < 0 ? "texto-vencido" : undefined}>{moneda(v.diferencia)}</span>,
  },
  { id: "saldo", titulo: "Saldo a favor del cliente", alinear: "derecha", valor: (v) => v.saldo, celda: (v) => <strong>{moneda(v.saldo)}</strong> },
];

/** Numero escrito ("120.000" o "120000") o null. */
const leerNumero = (t: string) => {
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return t.trim() === "" || !Number.isFinite(n) ? null : n;
};

/** La ventana: un acuerdo por cliente (pestanas si hay varios). */
export default function ControlExcedentes({ alCerrar }: { alCerrar: () => void }) {
  const carga = useDatos(() => apiSeguimiento.excedentes(), []);
  const [datos, setDatos] = useState<DatosExcedentes | null>(null);
  const [elegido, setElegido] = useState<number | null>(null);
  const total = useSesion().usuario?.rol === "TOTAL";
  const d = datos ?? carga.datos;
  const acuerdo = d?.acuerdos.find((a) => a.id === elegido) ?? d?.acuerdos[0] ?? null;

  return (
    <Modal ancho="pantalla" titulo="Control de excedentes" alCerrar={alCerrar}>
      {carga.cargando && !d && <Cargando que="los acuerdos" />}
      {carga.error && <ErrorCarga mensaje={carga.error} alReintentar={carga.recargar} />}
      {d && (
        <>
          <p className="dato-sec" style={{ marginTop: 0 }}>
            Con estos clientes se factura el SICETAC, pero el viaje vale lo acordado: la diferencia queda en la empresa y se le debe al cliente. Cuando alcanza
            para un viaje, el cliente planilla uno aparte que no se factura (viaje de cruce, marcado en el Cuadro pagos) y con eso se le paga al vehiculo. La
            Liquidacion de viajes, la Rentabilidad y las cuentas de conductores usan lo acordado; el Cuadro pagos y la Cartera, lo facturado.
          </p>
          {d.acuerdos.length > 1 && (
            <div className="tabla-pestanas" style={{ marginBottom: "0.75rem" }}>
              {d.acuerdos.map((a) => (
                <button key={a.id} type="button" className={a.id === acuerdo?.id ? "activa" : ""} onClick={() => setElegido(a.id)}>
                  {a.cliente}
                </button>
              ))}
            </div>
          )}
          {acuerdo ? (
            <Acuerdo acuerdo={acuerdo} total={total} alCambiar={setDatos} />
          ) : (
            <p>Aun no hay acuerdos de excedente.{total ? " Crea el primero abajo." : " El rol total los crea."}</p>
          )}
          {total && <NuevoAcuerdo datos={d} alCambiar={setDatos} />}
        </>
      )}
    </Modal>
  );
}

/** Un acuerdo: saldo, tabla de viajes y (rol total) su configuracion. */
function Acuerdo({ acuerdo, total, alCambiar }: { acuerdo: ControlExcedente; total: boolean; alCambiar: (d: DatosExcedentes) => void }) {
  const navegar = useNavigate();
  const cruces = acuerdo.viajes.filter((v) => v.cruce).length;
  return (
    <>
      <div className="tarjeta indicadores" style={{ marginBottom: "0.75rem" }}>
        <Indicador
          dinero
          titulo={`Saldo a favor de ${acuerdo.cliente}`}
          valor={moneda(acuerdo.saldo)}
          detalle={`desde el ${fechaCorta(acuerdo.desde)} (empezo en ${moneda(acuerdo.saldoInicial)})`}
        />
        <Indicador
          dinero
          titulo="Valor de un viaje"
          valor={acuerdo.valorViaje === null ? "-" : moneda(acuerdo.valorViaje)}
          detalle={acuerdo.alcanzaCruce ? "Ya alcanza para un viaje de cruce" : "Aun no alcanza para un cruce"}
          alerta={acuerdo.alcanzaCruce}
        />
        <Indicador titulo="Viajes" valor={acuerdo.viajes.length} detalle={`${cruces} de cruce`} />
      </div>
      {acuerdo.alcanzaCruce && (
        <div className="alert warning">
          El saldo ({moneda(acuerdo.saldo)}) ya alcanza para un viaje de {moneda(acuerdo.valorViaje ?? 0)}: el cliente puede planillar un viaje de cruce.
          Registralo como viaje sin manifiesto en el Cuadro pagos y marca &quot;Viaje de cruce&quot;.
        </div>
      )}
      <div className="panel">
        <TablaDatos
          filas={acuerdo.viajes}
          columnas={COLUMNAS}
          clave={(v) => v.id}
          nombreArchivo={`control-excedentes-${acuerdo.cliente.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
          placeholderBusqueda="Buscar placa, manifiesto, remision, factura..."
          vacio="Aun no hay viajes con valor acordado desde que rige el acuerdo."
          alClicFila={(v) => navegar(`/cuadro?viaje=${v.id}`)}
        />
      </div>
      <Configuracion acuerdo={acuerdo} total={total} alCambiar={alCambiar} />
    </>
  );
}

/** El acuerdo (desde, saldo inicial) y los valores acordados de cada tarifa del cliente. */
function Configuracion({ acuerdo, total, alCambiar }: { acuerdo: ControlExcedente; total: boolean; alCambiar: (d: DatosExcedentes) => void }) {
  const [desde, setDesde] = useState(acuerdo.desde);
  const [saldo, setSaldo] = useState(String(acuerdo.saldoInicial));
  const [nota, setNota] = useState(acuerdo.nota ?? "");
  const [nuevo, setNuevo] = useState<Record<number, { valor: string; tipo: TipoAcordado; desde: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  async function hacer(accion: () => Promise<DatosExcedentes>) {
    setError(null);
    setTrabajando(true);
    try {
      alCambiar(await accion());
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <div className="panel" style={{ marginTop: "0.75rem", padding: "0.9rem 1rem" }}>
      <h3 style={{ marginTop: 0 }}>Acuerdo y valores acordados</h3>
      {error && <div className="alert danger">{error}</div>}
      {total ? (
        <div className="campos-cuadro">
          <div>
            <label>Rige desde (fecha del viaje)</label>
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
          </div>
          <div>
            <label>Saldo inicial a favor del cliente</label>
            <input inputMode="decimal" value={saldo} onChange={(e) => setSaldo(e.target.value)} />
            <span className="dato-sec">Lo que se le debia cuando empezo a llevarse aqui (el del Excel).</span>
          </div>
          <div>
            <label>Nota</label>
            <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} />
          </div>
          <div style={{ alignSelf: "end" }}>
            <button
              className="btn-primary"
              disabled={trabajando || leerNumero(saldo) === null || desde < "2000"}
              onClick={() =>
                hacer(() =>
                  apiSeguimiento.guardarAcuerdoExcedente({ id: acuerdo.id, cliente: acuerdo.cliente, desde, saldoInicial: leerNumero(saldo) ?? 0, nota }),
                )
              }
            >
              Guardar el acuerdo
            </button>
          </div>
        </div>
      ) : (
        <p className="dato-sec">
          Rige desde el {fechaCorta(acuerdo.desde)}; saldo inicial {moneda(acuerdo.saldoInicial)}.{acuerdo.nota ? ` ${acuerdo.nota}` : ""}
        </p>
      )}
      <p className="dato-sec">
        Valor del viaje por tarifa: por tonelada (sobre el peso de la remision) o fijo por viaje, desde la fecha del viaje en que aplica. Sin valor acordado, el
        viaje vale lo facturado. En cada viaje del Cuadro pagos se puede escribir a mano.
      </p>
      <table className="tabla">
        <thead>
          <tr>
            <th>Tarifa</th>
            <th style={{ textAlign: "right" }}>Se factura</th>
            <th>Valor acordado (vigencias)</th>
            {total && <th>Nuevo valor</th>}
          </tr>
        </thead>
        <tbody>
          {acuerdo.tarifas.map((t) => {
            const n = nuevo[t.tarifaFleteId] ?? { valor: "", tipo: "TON" as TipoAcordado, desde: hoyColombia() };
            const cambiar = (c: Partial<typeof n>) => setNuevo({ ...nuevo, [t.tarifaFleteId]: { ...n, ...c } });
            return (
              <tr key={t.tarifaFleteId}>
                <td>{t.nombre}</td>
                <td className="num">
                  {t.valorFactura === null ? "-" : moneda(t.valorFactura)} <span className="dato-sec">{t.tipoFactura === "FIJO" ? "por viaje" : "por t"}</span>
                </td>
                <td>
                  {t.valores.length === 0 && <span className="dato-sec">Sin valor acordado (vale lo facturado)</span>}
                  {t.valores.map((v) => (
                    <div key={v.id}>
                      {moneda(v.valor)} {v.tipo === "FIJO" ? "por viaje" : "por tonelada"} <span className="dato-sec">desde {fechaCorta(v.desde)}</span>
                      {total && (
                        <button
                          type="button"
                          className="btn-link"
                          disabled={trabajando}
                          onClick={() => window.confirm("¿Borrar este valor acordado?") && hacer(() => apiSeguimiento.borrarValorAcordado(v.id))}
                        >
                          Borrar
                        </button>
                      )}
                    </div>
                  ))}
                </td>
                {total && (
                  <td>
                    <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "nowrap" }}>
                      <input
                        inputMode="decimal"
                        placeholder={n.tipo === "FIJO" ? "3.200.000" : "120.000"}
                        aria-label={`Valor acordado de ${t.nombre}`}
                        value={n.valor}
                        onChange={(e) => cambiar({ valor: e.target.value })}
                        style={{ width: "8rem" }}
                      />
                      <select
                        style={{ width: "auto" }}
                        value={n.tipo}
                        onChange={(e) => cambiar({ tipo: e.target.value as TipoAcordado })}
                        aria-label="Como se cobra"
                      >
                        <option value="TON">por tonelada</option>
                        <option value="FIJO">por viaje</option>
                      </select>
                      <input type="date" style={{ width: "auto" }} value={n.desde} onChange={(e) => cambiar({ desde: e.target.value })} aria-label="Desde" />
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={trabajando || leerNumero(n.valor) === null || n.desde < "2000"}
                        onClick={() =>
                          hacer(async () => {
                            const r = await apiSeguimiento.guardarValorAcordado({
                              tarifaFleteId: t.tarifaFleteId,
                              valor: leerNumero(n.valor)!,
                              tipo: n.tipo,
                              desde: n.desde,
                            });
                            setNuevo({ ...nuevo, [t.tarifaFleteId]: { ...n, valor: "" } });
                            return r;
                          })
                        }
                      >
                        Agregar
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
          {acuerdo.tarifas.length === 0 && (
            <tr>
              <td colSpan={total ? 4 : 3} className="dato-sec">
                No hay tarifas de la matriz con la razon social {acuerdo.cliente}.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Crear el acuerdo de otro cliente (rol total): la razon social de sus tarifas, desde cuando y el saldo inicial. */
function NuevoAcuerdo({ datos, alCambiar }: { datos: DatosExcedentes; alCambiar: (d: DatosExcedentes) => void }) {
  const yaTienen = new Set(datos.acuerdos.map((a) => a.cliente.toUpperCase()));
  const clientes = [...new Set(datos.tarifas.map((t) => t.razonSocial).filter((r): r is string => !!r))].filter((c) => !yaTienen.has(c.toUpperCase())).sort();
  const [abierto, setAbierto] = useState(datos.acuerdos.length === 0);
  const [cliente, setCliente] = useState("");
  const [desde, setDesde] = useState(hoyColombia());
  const [saldo, setSaldo] = useState("0");
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  if (!abierto)
    return (
      <button type="button" className="btn-link" style={{ marginTop: "0.75rem" }} onClick={() => setAbierto(true)}>
        + Acuerdo con otro cliente
      </button>
    );
  return (
    <div className="panel" style={{ marginTop: "0.75rem", padding: "0.9rem 1rem" }}>
      <h3 style={{ marginTop: 0 }}>Nuevo acuerdo</h3>
      {error && <div className="alert danger">{error}</div>}
      <div className="campos-cuadro">
        <div>
          <label>Cliente (razon social de sus tarifas)</label>
          <select value={cliente} onChange={(e) => setCliente(e.target.value)}>
            <option value="">Elige el cliente</option>
            {clientes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Rige desde (fecha del viaje)</label>
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </div>
        <div>
          <label>Saldo inicial a favor del cliente</label>
          <input inputMode="decimal" value={saldo} onChange={(e) => setSaldo(e.target.value)} />
        </div>
        <div style={{ alignSelf: "end" }}>
          <button
            className="btn-primary"
            disabled={trabajando || !cliente || leerNumero(saldo) === null || desde < "2000"}
            onClick={async () => {
              setError(null);
              setTrabajando(true);
              try {
                alCambiar(await apiSeguimiento.guardarAcuerdoExcedente({ cliente, desde, saldoInicial: leerNumero(saldo) ?? 0 }));
                setCliente("");
                setAbierto(false);
              } catch (exc) {
                setError(exc instanceof Error ? exc.message : "No se pudo crear el acuerdo.");
              } finally {
                setTrabajando(false);
              }
            }}
          >
            Crear el acuerdo
          </button>
        </div>
      </div>
    </div>
  );
}

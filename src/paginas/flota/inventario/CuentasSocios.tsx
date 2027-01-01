/**
 * Inventario > Cuentas entre socios: lo que cada socio le debe a otro (o a la
 * empresa) por llantas y repuestos que uso en sus vehiculos y que compro el
 * otro. Se paga por aparte del reparto de utilidades (decision de la gerencia,
 * 23/12/2026). La ven todos los que ven el inventario, tambien las
 * administrativas. El calculo esta en el backend (cuentasRepuestos.ts).
 */
import { useState } from "react";
import { apiCuentasRepuestos } from "../../../api/cliente";
import type { CuentasRepuestos, PagoRepuestos, SaldoRepuestos } from "../../../api/cliente";
import { useDatos } from "../../../ganchos/useDatos";
import { Cargando, ErrorCarga } from "../../../componentes/Estado";
import Modal from "../../../componentes/Modal";
import { hoyLocal } from "./inventarioUtil";
import { fechaCorta, moneda } from "../../../formato";
import { confirmar } from "../../../componentes/Confirmar";

/** Pestana de cuentas entre socios. */
export default function CuentasSocios({ socios }: { socios: Array<{ id: number; nombre: string }> }) {
  const { datos, cargando, error, recargar } = useDatos(() => apiCuentasRepuestos.ver(), []);
  const [propios, setPropios] = useState<CuentasRepuestos | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [pago, setPago] = useState<{ deudorId: string; acreedorId: string; monto: string } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const c = propios ?? datos;
  if (cargando && !c) return <Cargando que="las cuentas entre socios" />;
  if (error && !c) return <ErrorCarga mensaje={error} alReintentar={recargar} />;
  if (!c) return null;

  const pendientes = c.saldos.filter((s) => s.saldo > 0);
  const clave = (s: SaldoRepuestos) => `${s.deudorId}-${s.acreedorId ?? "e"}`;
  const anular = async (p: PagoRepuestos) => {
    if (!(await confirmar(`¿Anular el pago de ${p.deudor} a ${p.acreedor} por ${moneda(p.monto)}?`))) return;
    try {
      setAviso(null);
      setPropios(await apiCuentasRepuestos.anular(p.id));
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo anular.");
    }
  };

  return (
    <>
      <div className="dato-sec" style={{ marginBottom: "0.6rem" }}>
        Lo que cada socio le debe a otro por llantas y repuestos que compro el otro y se usaron en sus vehiculos, segun su participacion en el vehiculo ese dia.
        Se paga por aparte (no por el reparto de utilidades). Una llanta se cobra una sola vez, en el vehiculo donde se monto primero. Lo que se deben uno al
        otro se cruza.
      </div>
      {aviso && <div className="alert danger">{aviso}</div>}
      {c.sinDueno.length > 0 && (
        <div className="alert warning">
          {c.sinDueno.length === 1 ? "Hay 1 cosa usada" : `Hay ${c.sinDueno.length} cosas usadas`} en vehiculos sin participacion registrada ese dia (
          {moneda(c.sinDueno.reduce((s, x) => s + x.monto, 0))}), que no se le cobran a nadie:{" "}
          {c.sinDueno
            .slice(0, 4)
            .map((x) => `${x.que} en ${x.placa} (${fechaCorta(x.fecha)})`)
            .join(", ")}
          {c.sinDueno.length > 4 ? "..." : ""}. Revisa las participaciones en Reparto a socios.
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "0.5rem" }}>
        <button className="btn-primary" onClick={() => setPago({ deudorId: "", acreedorId: "", monto: "" })}>
          Registrar pago
        </button>
      </div>
      {pendientes.length === 0 ? (
        <div className="tarjeta" style={{ padding: "0.9rem" }}>
          Nadie le debe a nadie por repuestos.
        </div>
      ) : (
        <table className="tabla">
          <thead>
            <tr>
              <th>Quien debe</th>
              <th>A quien</th>
              <th style={{ textAlign: "right" }}>Uso de lo del otro</th>
              <th style={{ textAlign: "right" }}>Se cruza</th>
              <th style={{ textAlign: "right" }}>Pagado</th>
              <th style={{ textAlign: "right" }}>Debe</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {pendientes.map((s) => (
              <FilaSaldo
                key={clave(s)}
                s={s}
                abierto={abierto === clave(s)}
                alAbrir={() => setAbierto(abierto === clave(s) ? null : clave(s))}
                alPagar={() => setPago({ deudorId: String(s.deudorId), acreedorId: s.acreedorId === null ? "" : String(s.acreedorId), monto: String(s.saldo) })}
              />
            ))}
          </tbody>
        </table>
      )}

      <h3 style={{ margin: "1.2rem 0 0.5rem" }}>Pagos registrados</h3>
      {c.pagos.length === 0 ? (
        <div className="dato-sec">Aun no hay pagos.</div>
      ) : (
        <table className="tabla tabla-compacta">
          <tbody>
            {c.pagos.map((p) => (
              <tr key={p.id}>
                <td>{fechaCorta(p.fecha)}</td>
                <td>
                  <strong>{p.deudor}</strong> le pago a <strong>{p.acreedor}</strong>
                  {p.nota && <span className="dato-sec"> · {p.nota}</span>}
                </td>
                <td style={{ textAlign: "right" }}>{moneda(p.monto)}</td>
                <td>
                  <button className="btn-link" onClick={() => void anular(p)}>
                    Anular
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {pago && <VentanaPago inicial={pago} socios={socios} alCerrar={() => setPago(null)} alGuardar={(d) => (setPropios(d), setPago(null))} />}
    </>
  );
}

/** Un saldo con su detalle desplegable. */
function FilaSaldo({ s, abierto, alAbrir, alPagar }: { s: SaldoRepuestos; abierto: boolean; alAbrir: () => void; alPagar: () => void }) {
  return (
    <>
      <tr onClick={alAbrir} style={{ cursor: "pointer" }}>
        <td className="principal">{s.deudor}</td>
        <td>{s.acreedor}</td>
        <td style={{ textAlign: "right" }}>{moneda(s.cargado)}</td>
        <td style={{ textAlign: "right" }}>{s.cruzado ? `- ${moneda(s.cruzado)}` : "-"}</td>
        <td style={{ textAlign: "right" }}>{s.pagado ? moneda(s.pagado) : "-"}</td>
        <td style={{ textAlign: "right" }}>
          <strong>{moneda(s.saldo)}</strong>
        </td>
        <td>
          <button
            className="btn-link"
            onClick={(e) => {
              e.stopPropagation();
              alPagar();
            }}
          >
            Registrar pago
          </button>
        </td>
      </tr>
      {abierto && (
        <tr>
          <td colSpan={7} style={{ background: "var(--fondo-suave, rgba(127,127,127,0.06))" }}>
            {s.lineas.length === 0 ? (
              <span className="dato-sec">Sin usos propios (el saldo viene de pagos o del cruce).</span>
            ) : (
              <table className="tabla tabla-compacta">
                <tbody>
                  {s.lineas.map((l, i) => (
                    <tr key={i}>
                      <td>{fechaCorta(l.fecha)}</td>
                      <td>{l.que}</td>
                      <td>{l.placa}</td>
                      <td className="dato-sec">
                        {moneda(l.costo)} x {l.porcentaje} %
                      </td>
                      <td style={{ textAlign: "right" }}>{moneda(l.monto)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

/** Registrar un pago de un socio a otro (o a la empresa). */
function VentanaPago({
  inicial,
  socios,
  alCerrar,
  alGuardar,
}: {
  inicial: { deudorId: string; acreedorId: string; monto: string };
  socios: Array<{ id: number; nombre: string }>;
  alCerrar: () => void;
  alGuardar: (d: CuentasRepuestos) => void;
}) {
  const [f, setF] = useState({ ...inicial, fecha: hoyLocal(), nota: "" });
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const monto = Number(f.monto.replace(/\D/g, "")) || 0;
  const guardar = async () => {
    setEnviando(true);
    setAviso(null);
    try {
      alGuardar(await apiCuentasRepuestos.pagar({ ...f, monto, deudorId: Number(f.deudorId), acreedorId: f.acreedorId || null }));
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setEnviando(false);
    }
  };
  return (
    <Modal
      titulo="Registrar pago entre socios"
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={() => void guardar()} disabled={enviando || !f.deudorId || monto <= 0}>
            {enviando ? "Guardando..." : "Registrar"}
          </button>
        </>
      }
    >
      {aviso && <div className="alert danger">{aviso}</div>}
      <div className="inventario-form">
        <div>
          <label>Quien pago</label>
          <select value={f.deudorId} onChange={(e) => setF({ ...f, deudorId: e.target.value })}>
            <option value="">Elige el socio</option>
            {socios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>A quien</label>
          <select value={f.acreedorId} onChange={(e) => setF({ ...f, acreedorId: e.target.value })}>
            <option value="">La empresa</option>
            {socios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Monto</label>
          <input
            inputMode="numeric"
            value={monto ? moneda(monto) : ""}
            placeholder="$ 0"
            onChange={(e) => setF({ ...f, monto: e.target.value.replace(/\D/g, "") })}
          />
        </div>
        <div>
          <label>Fecha</label>
          <input type="date" value={f.fecha} max={hoyLocal()} onChange={(e) => setF({ ...f, fecha: e.target.value })} />
        </div>
        <div>
          <label>Nota (opcional)</label>
          <input value={f.nota} placeholder="Transferencia, efectivo..." onChange={(e) => setF({ ...f, nota: e.target.value })} />
        </div>
      </div>
    </Modal>
  );
}

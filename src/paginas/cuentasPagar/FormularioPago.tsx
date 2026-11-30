/**
 * Registrar un pago a un proveedor (comprobante de egreso): empresa,
 * proveedor, fecha, forma de pago y referencia (sin datos bancarios), y cuanto
 * se abona a cada factura con saldo. "Pagar todo" llena el saldo de cada una;
 * un abono no puede pasar del saldo de su factura.
 */
import { useMemo, useState } from "react";
import { apiCuentasPagar, hoyColombia, moneda } from "../../api/cliente";
import type { EmpresaGasto, FacturaProveedor, FormaPago, Proveedor } from "../../api/cliente";
import ComboBuscable from "../../componentes/ComboBuscable";
import Modal from "../../componentes/Modal";
import { fechaCorta } from "../cuadro/estadosCuadro";
import { NOMBRE_FORMA_PAGO } from "./retenciones";

/** Formulario de un pago. inicial: la factura desde la que se abrio (se preselecciona). */
export default function FormularioPago({
  facturas,
  proveedores,
  inicial,
  soloMyc,
  alCerrar,
  alGuardar,
}: {
  facturas: FacturaProveedor[];
  proveedores: Proveedor[];
  inicial: FacturaProveedor | null;
  soloMyc: boolean;
  alCerrar: () => void;
  alGuardar: () => void;
}) {
  const hoy = hoyColombia();
  const [empresa, setEmpresa] = useState<EmpresaGasto>(inicial?.empresa ?? (soloMyc ? "MYC" : "LOPEZ"));
  const [proveedorId, setProveedorId] = useState<number | null>(inicial?.proveedorId ?? null);
  const [fecha, setFecha] = useState(hoy);
  const [forma, setForma] = useState<FormaPago>("TRANSFERENCIA");
  const [referencia, setReferencia] = useState("");
  const [nota, setNota] = useState("");
  const [abonos, setAbonos] = useState<Record<number, string>>(inicial ? { [inicial.id]: String(inicial.saldo) } : {});
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const abiertas = useMemo(
    () =>
      facturas
        .filter((f) => !f.anulada && f.saldo > 0 && f.empresa === empresa && f.proveedorId === proveedorId)
        .sort((a, b) => a.vencimiento.localeCompare(b.vencimiento)),
    [facturas, empresa, proveedorId],
  );
  const conDeuda = proveedores.filter((p) => facturas.some((f) => !f.anulada && f.saldo > 0 && f.proveedorId === p.id && f.empresa === empresa));
  const aplicaciones = abiertas.map((f) => ({ facturaId: f.id, valor: Math.max(0, Number(abonos[f.id]) || 0) })).filter((a) => a.valor > 0);
  const total = aplicaciones.reduce((s, a) => s + a.valor, 0);
  const pasada = abiertas.find((f) => (Number(abonos[f.id]) || 0) > f.saldo);
  const listo = !!proveedorId && !!fecha && total > 0 && !pasada;

  async function guardar() {
    if (!proveedorId) return;
    setGuardando(true);
    setError(null);
    try {
      await apiCuentasPagar.registrarPago({
        empresa,
        proveedorId,
        fecha,
        forma,
        referencia: referencia.trim() || null,
        nota: nota.trim() || null,
        aplicaciones,
      });
      alGuardar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
      setGuardando(false);
    }
  }

  return (
    <Modal
      titulo="Registrar pago a proveedor"
      ancho="wide"
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={guardar} disabled={!listo || guardando}>
            {guardando ? "Guardando..." : `Registrar pago de ${moneda(total)}`}
          </button>
        </>
      }
    >
      {error && <div className="alert danger">{error}</div>}
      <div className="campos-cuadro">
        <div>
          <label>Empresa que paga</label>
          <select
            value={empresa}
            disabled={soloMyc}
            onChange={(e) => {
              setEmpresa(e.target.value as EmpresaGasto);
              setAbonos({});
            }}
          >
            <option value="LOPEZ">Transportes Lopez C SAS</option>
            <option value="MYC">Transportes M&C SAS</option>
          </select>
        </div>
        <div style={{ gridColumn: "span 2" }}>
          <label>Proveedor</label>
          <ComboBuscable
            opciones={conDeuda}
            valor={proveedorId}
            alCambiar={(id) => {
              setProveedorId(id);
              setAbonos({});
            }}
            obtenerId={(p) => p.id}
            obtenerEtiqueta={(p) => `${p.nombre} · NIT ${p.nit}`}
            placeholder="Proveedores con saldo..."
          />
        </div>
        <div>
          <label>Fecha del pago</label>
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
        <div>
          <label>Forma de pago</label>
          <select value={forma} onChange={(e) => setForma(e.target.value as FormaPago)}>
            {Object.entries(NOMBRE_FORMA_PAGO).map(([id, nombre]) => (
              <option key={id} value={id}>
                {nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Referencia (opcional)</label>
          <input value={referencia} maxLength={60} onChange={(e) => setReferencia(e.target.value)} placeholder="N° de comprobante" />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label>Nota (opcional)</label>
          <input value={nota} maxLength={300} onChange={(e) => setNota(e.target.value)} />
        </div>
      </div>

      {proveedorId && (
        <>
          <h4 style={{ margin: "1rem 0 0.4rem" }}>
            Facturas con saldo{" "}
            {abiertas.length > 0 && (
              <button type="button" className="btn-link" onClick={() => setAbonos(Object.fromEntries(abiertas.map((f) => [f.id, String(f.saldo)])))}>
                Pagar todo
              </button>
            )}
          </h4>
          {abiertas.length === 0 ? (
            <p className="dato-sec">Este proveedor no tiene facturas con saldo en esa empresa.</p>
          ) : (
            <table className="tabla">
              <thead>
                <tr>
                  <th>Factura</th>
                  <th>Vence</th>
                  <th className="num">Neto</th>
                  <th className="num">Saldo</th>
                  <th className="num">Abono</th>
                </tr>
              </thead>
              <tbody>
                {abiertas.map((f) => (
                  <tr key={f.id}>
                    <td>
                      <span className="principal">{f.numero}</span>
                      <span className="dato-sec">{f.descripcion}</span>
                    </td>
                    <td className={f.diasVencida > 0 ? "texto-vencido" : undefined}>{fechaCorta(f.vencimiento)}</td>
                    <td className="num">{moneda(f.neto)}</td>
                    <td className="num">{moneda(f.saldo)}</td>
                    <td className="num">
                      <input
                        type="number"
                        min={0}
                        max={f.saldo}
                        step="any"
                        style={{ maxWidth: 140 }}
                        value={abonos[f.id] ?? ""}
                        onChange={(e) => setAbonos({ ...abonos, [f.id]: e.target.value })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {pasada && (
            <div className="alert warning">
              El abono a la factura {pasada.numero} pasa de su saldo ({moneda(pasada.saldo)}).
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

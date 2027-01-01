/**
 * Registrar o corregir un pago a un proveedor (comprobante de egreso):
 * empresa, proveedor, CUANDO se hizo el pago (se pregunta siempre, no se
 * asume hoy), forma de pago y referencia (sin datos bancarios), y cuanto se
 * abona a cada factura con saldo. "Pagar todo" llena el saldo de cada una; un
 * abono no puede pasar del saldo de su factura.
 *
 * Al corregir (pago): empresa y proveedor quedan fijos; se cambian la fecha,
 * la forma, la referencia, la nota y a que facturas abona. El saldo de cada
 * factura cuenta de nuevo lo que este pago le habia abonado.
 */
import { useMemo, useState } from "react";
import { apiCuentasPagar } from "../../../api/cliente";
import type { EmpresaGasto, FacturaProveedor, FormaPago, PagoProveedor, Proveedor } from "../../../api/cliente";
import ComboBuscable from "../../../componentes/ComboBuscable";
import Modal from "../../../componentes/Modal";
import { NOMBRE_FORMA_PAGO } from "./retenciones";
import { fechaCorta, hoyColombia, moneda } from "../../../formato";

/** Formulario de un pago. inicial: la factura desde la que se abrio (se preselecciona). pago: el que se corrige. */
export default function FormularioPago({
  facturas,
  proveedores,
  inicial,
  pago,
  soloMyc,
  alCerrar,
  alGuardar,
}: {
  facturas: FacturaProveedor[];
  proveedores: Proveedor[];
  inicial: FacturaProveedor | null;
  pago?: PagoProveedor | null;
  soloMyc: boolean;
  alCerrar: () => void;
  alGuardar: () => void;
}) {
  const hoy = hoyColombia();
  const editando = !!pago;
  const [empresa, setEmpresa] = useState<EmpresaGasto>(pago?.empresa ?? inicial?.empresa ?? (soloMyc ? "MYC" : "LOPEZ"));
  const [proveedorId, setProveedorId] = useState<number | null>(pago?.proveedorId ?? inicial?.proveedorId ?? null);
  // La fecha no se asume: quien registra dice cuando se hizo el pago.
  const [fecha, setFecha] = useState(pago?.fecha ?? "");
  const [forma, setForma] = useState<FormaPago>(pago?.forma ?? "TRANSFERENCIA");
  const [referencia, setReferencia] = useState(pago?.referencia ?? "");
  const [nota, setNota] = useState(pago?.nota ?? "");
  const [abonos, setAbonos] = useState<Record<number, string>>(
    pago ? Object.fromEntries(pago.facturas.map((f) => [f.facturaId, String(f.valor)])) : inicial ? { [inicial.id]: String(inicial.saldo) } : {},
  );
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  /** Lo que este pago ya le abonaba a cada factura (al corregir, vuelve al saldo). */
  const propio = useMemo(() => new Map((pago?.facturas ?? []).map((f) => [f.facturaId, f.valor])), [pago]);
  const saldoDe = (f: FacturaProveedor) => Math.round((f.saldo + (propio.get(f.id) ?? 0)) * 100) / 100;

  const abiertas = useMemo(
    () =>
      facturas
        .filter((f) => !f.anulada && f.empresa === empresa && f.proveedorId === proveedorId && (f.saldo > 0 || propio.has(f.id)))
        .sort((a, b) => a.vencimiento.localeCompare(b.vencimiento)),
    [facturas, empresa, proveedorId, propio],
  );
  const conDeuda = proveedores.filter((p) => facturas.some((f) => !f.anulada && f.saldo > 0 && f.proveedorId === p.id && f.empresa === empresa));
  const aplicaciones = abiertas.map((f) => ({ facturaId: f.id, valor: Math.max(0, Number(abonos[f.id]) || 0) })).filter((a) => a.valor > 0);
  const total = aplicaciones.reduce((s, a) => s + a.valor, 0);
  const pasada = abiertas.find((f) => (Number(abonos[f.id]) || 0) > saldoDe(f));
  const futura = !!fecha && fecha > hoy;
  const listo = !!proveedorId && !!fecha && total > 0 && !pasada;

  async function guardar() {
    if (!proveedorId) return;
    setGuardando(true);
    setError(null);
    const datos = {
      empresa,
      proveedorId,
      fecha,
      forma,
      referencia: referencia.trim() || null,
      nota: nota.trim() || null,
      aplicaciones,
    };
    try {
      if (pago) await apiCuentasPagar.actualizarPago(pago.id, datos);
      else await apiCuentasPagar.registrarPago(datos);
      alGuardar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
      setGuardando(false);
    }
  }

  return (
    <Modal
      titulo={editando ? "Corregir pago a proveedor" : "Registrar pago a proveedor"}
      ancho="wide"
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={guardar} disabled={!listo || guardando}>
            {guardando ? "Guardando..." : editando ? `Guardar pago de ${moneda(total)}` : `Registrar pago de ${moneda(total)}`}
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
            disabled={soloMyc || editando}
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
          {editando ? (
            <input value={pago?.proveedor ?? ""} disabled />
          ) : (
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
          )}
        </div>
        <div>
          <label>¿Cuándo se hizo el pago? *</label>
          <input type="date" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha en que se hizo el pago" />
          {!fecha && <span className="dato-sec">Escribe la fecha real del pago (la del comprobante).</span>}
          {futura && <span className="texto-aviso">Esa fecha todavia no ha llegado.</span>}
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
            {editando ? "Facturas a las que abona" : "Facturas con saldo"}{" "}
            {abiertas.length > 0 && (
              <button type="button" className="btn-link" onClick={() => setAbonos(Object.fromEntries(abiertas.map((f) => [f.id, String(saldoDe(f))])))}>
                Pagar todo
              </button>
            )}
          </h4>
          {editando && <p className="dato-sec">Para mover el pago a otra factura, deja en blanco el abono de la que no va y escribelo en la correcta.</p>}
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
                    <td className="num">{moneda(saldoDe(f))}</td>
                    <td className="num">
                      <input
                        type="number"
                        min={0}
                        max={saldoDe(f)}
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
              El abono a la factura {pasada.numero} pasa de su saldo ({moneda(saldoDe(pasada))}).
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

/**
 * Formulario de un proveedor: NIT, nombre, lo que cambia sus retenciones
 * (responsable de IVA, autorretenedor, si se le retiene ICA y su concepto por
 * defecto), los dias de credito y un contacto. Sin datos bancarios.
 */
import { useState } from "react";
import { apiCuentasPagar } from "../../../api/cliente";
import type { ConceptoRetencion, Proveedor } from "../../../api/cliente";
import Modal from "../../../componentes/Modal";

/** Formulario para crear o cambiar un proveedor. */
export default function FormularioProveedor({
  proveedor,
  conceptos,
  alCerrar,
  alGuardar,
}: {
  proveedor: Proveedor | null;
  conceptos: ConceptoRetencion[];
  alCerrar: () => void;
  alGuardar: (p: Proveedor) => void;
}) {
  const [f, setF] = useState({
    nit: proveedor?.nit ?? "",
    nombre: proveedor?.nombre ?? "",
    responsableIva: proveedor?.responsableIva ?? true,
    autorretenedor: proveedor?.autorretenedor ?? false,
    aplicaReteIca: proveedor?.aplicaReteIca ?? true,
    conceptoId: proveedor?.conceptoId ?? (null as number | null),
    diasCredito: String(proveedor?.diasCredito ?? 30),
    contacto: proveedor?.contacto ?? "",
    telefono: proveedor?.telefono ?? "",
    correo: proveedor?.correo ?? "",
    activo: proveedor?.activo ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      const p = await apiCuentasPagar.guardarProveedor(
        {
          ...f,
          diasCredito: Number(f.diasCredito) || 0,
          contacto: f.contacto.trim() || null,
          telefono: f.telefono.trim() || null,
          correo: f.correo.trim() || null,
        },
        proveedor?.id,
      );
      alGuardar(p);
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
      setGuardando(false);
    }
  }

  /** Una casilla si/no. */
  const casilla = (clave: "responsableIva" | "autorretenedor" | "aplicaReteIca" | "activo", texto: string) => (
    <label className="casilla-linea">
      <input type="checkbox" checked={f[clave]} onChange={(e) => setF({ ...f, [clave]: e.target.checked })} />
      {texto}
    </label>
  );

  return (
    <Modal
      titulo={proveedor ? `Proveedor ${proveedor.nombre}` : "Nuevo proveedor"}
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={guardar} disabled={guardando || !f.nit.trim() || !f.nombre.trim()}>
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </>
      }
    >
      {error && <div className="alert danger">{error}</div>}
      <div className="campos-cuadro">
        <div>
          <label>NIT o cedula</label>
          <input value={f.nit} maxLength={20} onChange={(e) => setF({ ...f, nit: e.target.value })} placeholder="900123456-7" />
        </div>
        <div style={{ gridColumn: "span 2" }}>
          <label>Nombre o razon social</label>
          <input value={f.nombre} maxLength={150} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
        </div>
        <div>
          <label>Concepto de retencion por defecto</label>
          <select value={f.conceptoId ?? ""} onChange={(e) => setF({ ...f, conceptoId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Ninguno</option>
            {conceptos
              .filter((c) => c.activo || c.id === f.conceptoId)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
          </select>
        </div>
        <div>
          <label>Dias de credito</label>
          <input type="number" min={0} max={365} value={f.diasCredito} onChange={(e) => setF({ ...f, diasCredito: e.target.value })} />
        </div>
        <div>
          <label>Contacto (opcional)</label>
          <input value={f.contacto} maxLength={100} onChange={(e) => setF({ ...f, contacto: e.target.value })} />
        </div>
        <div>
          <label>Telefono (opcional)</label>
          <input value={f.telefono} maxLength={30} onChange={(e) => setF({ ...f, telefono: e.target.value })} />
        </div>
        <div>
          <label>Correo (opcional)</label>
          <input type="email" value={f.correo} maxLength={120} onChange={(e) => setF({ ...f, correo: e.target.value })} />
        </div>
      </div>
      <div style={{ display: "grid", gap: "0.3rem", marginTop: "0.8rem" }}>
        {casilla("responsableIva", "Responsable de IVA (se le practica ReteIVA)")}
        {casilla("autorretenedor", "Autorretenedor (no se le practica retefuente)")}
        {casilla("aplicaReteIca", "Se le retiene ICA")}
        {proveedor && casilla("activo", "Activo")}
      </div>
    </Modal>
  );
}

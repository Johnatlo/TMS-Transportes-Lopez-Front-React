/**
 * Formulario de un concepto de retencion: tarifa de retefuente y su base
 * minima (sobre el subtotal sin IVA), si lleva ReteIVA y con que tarifa, y la
 * tarifa de ReteICA por mil con su base. Cambiarlo no toca las facturas ya
 * registradas.
 */
import { useState } from "react";
import { apiCuentasPagar } from "../../../api/cliente";
import type { ConceptoRetencion } from "../../../api/cliente";
import Modal from "../../../componentes/Modal";

/** Formulario para crear o cambiar un concepto de retencion. */
export default function FormularioConcepto({
  concepto,
  alCerrar,
  alGuardar,
}: {
  concepto: ConceptoRetencion | null;
  alCerrar: () => void;
  alGuardar: () => void;
}) {
  const [f, setF] = useState({
    nombre: concepto?.nombre ?? "",
    tarifaRetefuente: String(concepto?.tarifaRetefuente ?? ""),
    baseMinima: String(concepto?.baseMinima ?? 500000),
    aplicaReteIva: concepto?.aplicaReteIva ?? true,
    tarifaReteIva: String(concepto?.tarifaReteIva ?? 15),
    tarifaReteIca: String(concepto?.tarifaReteIca ?? 0),
    baseMinimaIca: String(concepto?.baseMinimaIca ?? 500000),
    activo: concepto?.activo ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      await apiCuentasPagar.guardarConcepto(
        {
          nombre: f.nombre,
          tarifaRetefuente: Number(f.tarifaRetefuente) || 0,
          baseMinima: Number(f.baseMinima) || 0,
          aplicaReteIva: f.aplicaReteIva,
          tarifaReteIva: Number(f.tarifaReteIva) || 0,
          tarifaReteIca: Number(f.tarifaReteIca) || 0,
          baseMinimaIca: Number(f.baseMinimaIca) || 0,
          activo: f.activo,
        },
        concepto?.id,
      );
      alGuardar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
      setGuardando(false);
    }
  }

  return (
    <Modal
      titulo={concepto ? `Concepto ${concepto.nombre}` : "Nuevo concepto de retencion"}
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={guardar} disabled={guardando || !f.nombre.trim()}>
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </>
      }
    >
      {error && <div className="alert danger">{error}</div>}
      <div className="campos-cuadro">
        <div style={{ gridColumn: "1 / -1" }}>
          <label>Nombre</label>
          <input value={f.nombre} maxLength={80} onChange={(e) => setF({ ...f, nombre: e.target.value })} placeholder="Compras, servicios, honorarios..." />
        </div>
        <div>
          <label>Retefuente (%)</label>
          <input type="number" min={0} max={100} step="any" value={f.tarifaRetefuente} onChange={(e) => setF({ ...f, tarifaRetefuente: e.target.value })} />
        </div>
        <div>
          <label>Base minima (subtotal sin IVA)</label>
          <input type="number" min={0} step="any" value={f.baseMinima} onChange={(e) => setF({ ...f, baseMinima: e.target.value })} />
        </div>
        <div>
          <label>ReteIVA (% del IVA)</label>
          <input
            type="number"
            min={0}
            max={100}
            step="any"
            disabled={!f.aplicaReteIva}
            value={f.tarifaReteIva}
            onChange={(e) => setF({ ...f, tarifaReteIva: e.target.value })}
          />
        </div>
        <div>
          <label>ReteICA (por mil)</label>
          <input type="number" min={0} step="any" value={f.tarifaReteIca} onChange={(e) => setF({ ...f, tarifaReteIca: e.target.value })} />
        </div>
        <div>
          <label>Base minima de ReteICA</label>
          <input type="number" min={0} step="any" value={f.baseMinimaIca} onChange={(e) => setF({ ...f, baseMinimaIca: e.target.value })} />
        </div>
      </div>
      <div style={{ display: "grid", gap: "0.3rem", marginTop: "0.8rem" }}>
        <label className="casilla-linea">
          <input type="checkbox" checked={f.aplicaReteIva} onChange={(e) => setF({ ...f, aplicaReteIva: e.target.checked })} />
          Lleva ReteIVA (a proveedores responsables de IVA)
        </label>
        {concepto && (
          <label className="casilla-linea">
            <input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} />
            Activo
          </label>
        )}
      </div>
      <p className="dato-sec" style={{ marginTop: "0.6rem" }}>
        Cambiar el concepto no cambia las facturas ya registradas.
      </p>
    </Modal>
  );
}

/**
 * El periodo de un mes del reparto (Reparto a socios y Rentabilidad): va del
 * dia siguiente al cierre del mes anterior hasta el cierre de este, como las
 * cuentas de los conductores (por defecto el 26: noviembre = del 27 de octubre
 * al 26 de noviembre). El rol total puede mover el cierre de un mes; el mes
 * siguiente arranca al dia siguiente.
 */
import { useState } from "react";
import { apiUtilidades } from "../../api/cliente";
import type { UtilidadesMes } from "../../api/cliente";
import { fechaCorta } from "../cuadro/estadosCuadro";

/** Linea con el periodo del mes y, para el rol total, el cambio del cierre. */
export default function PeriodoReparto({ u, editable, alCambiar }: { u: UtilidadesMes; editable: boolean; alCambiar: () => void }) {
  const [cambiando, setCambiando] = useState(false);
  const [fecha, setFecha] = useState(u.hasta ?? "");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  if (!u.desde || !u.hasta) return null;

  async function guardar(hasta: string | null) {
    setGuardando(true);
    setError(null);
    try {
      await apiUtilidades.fijarCierre(u.mes, hasta);
      setCambiando(false);
      alCambiar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo cambiar el cierre.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="periodo-reparto">
      <span className="dato-sec">
        Periodo: <strong>{fechaCorta(u.desde)}</strong> al <strong>{fechaCorta(u.hasta)}</strong>
        {u.cierreManual ? " (cierre cambiado)" : " (cierre del 26)"} · es el cierre general: el mismo de las cuentas de los conductores y la nomina
      </span>
      {editable && !u.aprobado && !cambiando && (
        <button
          type="button"
          className="btn-link"
          onClick={() => {
            setFecha(u.hasta ?? "");
            setCambiando(true);
          }}
        >
          Cambiar el cierre
        </button>
      )}
      {cambiando && (
        <>
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Cierre del mes" style={{ width: "auto" }} />
          <button type="button" className="btn-secondary" disabled={guardando || !fecha} onClick={() => guardar(fecha)}>
            Guardar
          </button>
          {u.cierreManual && (
            <button type="button" className="btn-link" disabled={guardando} onClick={() => guardar(null)}>
              Volver al 26
            </button>
          )}
          <button type="button" className="btn-link" onClick={() => setCambiando(false)}>
            Cancelar
          </button>
          <span className="dato-sec">El mes siguiente arranca al dia siguiente. Cambia tambien el periodo de las cuentas de los conductores.</span>
        </>
      )}
      {error && <span className="texto-vencido">{error}</span>}
    </div>
  );
}

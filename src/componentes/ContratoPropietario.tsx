/**
 * Contrato del propietario de un viaje de tercero: la oficina le manda por
 * WhatsApp el enlace para que firme (con el dedo) el contrato de transporte de
 * ese cargue, cuando lo decida: desde el despacho apenas se guarda el viaje o
 * despues desde los documentos del viaje. No bloquea nada.
 *
 * Todo el contrato sale del viaje; al mandarlo solo se pide el celular (la
 * primera vez, luego se recuerda). Tambien abre la orden de viaje (documento
 * aparte) y el contrato para leerlo o imprimirlo con su firma.
 */
import { useEffect, useRef, useState } from "react";
import { api } from "../api/cliente";
import type { EstadoContratoViaje } from "../api/tipos";
import { useDatos } from "../ganchos/useDatos";
import Modal from "./Modal";
import { fechaHora } from "../formato";

/** Fila "Contrato del propietario": estado, mandar por WhatsApp, ver contrato y orden. No se muestra si al viaje no le toca. */
export default function ContratoPropietario({ viajeId }: { viajeId: number }) {
  const estado = useDatos(() => api.contratoViaje(viajeId), [viajeId]);
  const [abierto, setAbierto] = useState(false);
  const e = estado.datos;
  const c = e?.contrato ?? null;
  const pendiente = c?.estado === "PENDIENTE" && !c.vencido;

  // Mientras espera la firma, revisa cada 20 s si ya firmo.
  const recargar = useRef(estado.recargar);
  recargar.current = estado.recargar;
  useEffect(() => {
    if (!pendiente) return;
    const t = window.setInterval(() => recargar.current(), 20_000);
    return () => window.clearInterval(t);
  }, [pendiente]);

  if (!e || !e.aplica) return null;
  const firmado = c?.estado === "FIRMADO";
  const situacion = e.firmaVale ? (
    <span className="badge badge-success">✓ Firmado el {fechaHora(c?.firmadoEn ?? null)}</span>
  ) : e.cambios?.length ? (
    <span className="badge badge-danger">Despues de firmar cambio {e.cambios.join(", ")}</span>
  ) : c?.vencido ? (
    <span className="badge badge-danger">El enlace vencio sin firmar</span>
  ) : pendiente ? (
    <span className="badge badge-warning">Pendiente de firma · enviado {fechaHora(c?.creadoEn ?? null)}</span>
  ) : (
    <span className="badge badge-neutral">Sin enviar</span>
  );

  return (
    <div className="documento-fila contrato-propietario">
      <div>
        <strong>Contrato del propietario</strong>
        <span className="dato-sec">
          {e.propuesta ? `${e.propuesta.propietario} · ` : ""}
          {situacion}
        </span>
        {e.error && <div className="alert danger">{e.error}</div>}
      </div>
      <div className="documento-acciones">
        {e.propuesta && (
          <button className={e.firmaVale ? "btn-secondary" : "btn-primary"} onClick={() => setAbierto(true)}>
            {c ? "Mandar otra vez" : "Mandar por WhatsApp"}
          </button>
        )}
        {c && (
          <button className="btn-secondary" onClick={() => window.open(api.urlContratoViaje(viajeId), "_blank")}>
            {firmado ? "Ver contrato firmado" : "Ver contrato"}
          </button>
        )}
        <button className="btn-secondary" onClick={() => window.open(api.urlOrdenViaje(viajeId), "_blank")}>
          Orden de viaje
        </button>
        <button className="btn-link" onClick={estado.recargar}>
          Actualizar
        </button>
      </div>
      {abierto && e.propuesta && (
        <MandarContrato
          viajeId={viajeId}
          estado={e}
          alCerrar={() => setAbierto(false)}
          alMandar={() => {
            setAbierto(false);
            estado.recargar();
          }}
        />
      )}
    </div>
  );
}

/** Ventana para mandar el contrato: solo el celular del propietario. */
function MandarContrato({ viajeId, estado, alCerrar, alMandar }: { viajeId: number; estado: EstadoContratoViaje; alCerrar: () => void; alMandar: () => void }) {
  const p = estado.propuesta!;
  const [celular, setCelular] = useState(p.celular ?? "");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enlace, setEnlace] = useState<string | null>(null);
  const firmadoAntes = estado.contrato?.estado === "FIRMADO";

  async function mandar() {
    setEnviando(true);
    setError(null);
    // La pestana de WhatsApp se abre de una vez (si no, el navegador la bloquea) y se llena al tener el enlace.
    const pestana = celular.trim() ? window.open("", "_blank") : null;
    try {
      const r = await api.enviarContrato(viajeId, { celular });
      if (r.whatsapp && pestana) {
        pestana.location.href = r.whatsapp;
        alMandar();
      } else {
        pestana?.close();
        setEnlace(r.enlace);
      }
    } catch (exc) {
      pestana?.close();
      setError(exc instanceof Error ? exc.message : "No se pudo armar el contrato.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo="Mandar contrato al propietario"
      alCerrar={enlace ? alMandar : alCerrar}
      pie={
        enlace ? (
          <button className="btn-primary" onClick={alMandar}>
            Listo
          </button>
        ) : (
          <>
            <button className="btn-secondary" onClick={alCerrar}>
              Cancelar
            </button>
            <button className="btn-primary" disabled={enviando} onClick={mandar}>
              {enviando ? "Armando..." : celular.trim() ? "Mandar por WhatsApp" : "Crear enlace"}
            </button>
          </>
        )
      }
    >
      {enlace ? (
        <>
          <p>Contrato listo. Copia el enlace y mandaselo al propietario:</p>
          <input readOnly value={enlace} onFocus={(ev) => ev.target.select()} style={{ width: "100%" }} />
          <button className="btn-link" onClick={() => navigator.clipboard?.writeText(enlace)}>
            Copiar enlace
          </button>
        </>
      ) : (
        <>
          <p>
            <strong>{p.propietario}</strong> <span className="dato-sec">({p.documento})</span>
          </p>
          <p className="section-desc">
            El contrato va lleno con los datos del viaje. El propietario solo lo lee y firma con el dedo en el celular.
            {estado.contrato ? " El enlace anterior deja de servir." : ""}
          </p>
          {firmadoAntes && <div className="alert warning">Este viaje ya tiene el contrato firmado. Si lo mandas otra vez, tiene que volver a firmarlo.</div>}
          {(estado.faltan?.length ?? 0) > 0 && (
            <div className="alert warning">El viaje no tiene: {estado.faltan!.join(", ")}. Quedaria en blanco en el contrato.</div>
          )}
          <label>Celular del propietario (WhatsApp)</label>
          <input value={celular} inputMode="tel" placeholder="300 123 4567" autoFocus onChange={(ev) => setCelular(ev.target.value)} />
          {!celular.trim() && <p className="dato-sec">Sin celular se crea el enlace para copiarlo y mandarlo a mano.</p>}
          {error && <div className="alert danger">{error}</div>}
        </>
      )}
    </Modal>
  );
}

/**
 * Contrato del propietario en los documentos de un viaje de tercero: el
 * propietario firma el contrato de transporte de cada cargue por un enlace
 * que se le manda por WhatsApp. Mientras no este firmado (o si despues
 * cambiaron el flete, el anticipo, el vehiculo, el titular o la ruta), el
 * manifiesto no se imprime: avisa a DocumentosViaje con alCambiarBloqueo.
 * Tambien abre la orden de viaje (documento aparte) y el contrato para leerlo
 * o imprimirlo con su constancia de firma.
 */
import { useEffect, useRef, useState } from "react";
import { api, fechaHora } from "../api/cliente";
import type { EstadoContratoViaje } from "../api/tipos";
import { useDatos } from "../ganchos/useDatos";
import Modal from "./Modal";

/** Nombres de los campos que la oficina completa antes de mandar el contrato. */
const ETIQUETAS: Record<string, string> = {
  expedida_en: "Documento expedido en",
  marca: "Marca",
  modelo: "Modelo",
  configuracion: "Configuracion",
  dias_pago: "Dias para pagar el saldo",
  ciudad: "Ciudad de firma",
};

/** Por que el manifiesto no se puede imprimir (null = se puede). */
export function bloqueoPorContrato(e: EstadoContratoViaje | null): string | null {
  if (!e || !e.aplica || e.firmaVale) return null;
  if (e.cambios?.length) return `Despues de firmar cambio ${e.cambios.join(", ")}: manda el contrato otra vez.`;
  return "El manifiesto se entrega cuando el propietario firme el contrato del viaje.";
}

/** Fila "Contrato del propietario" en los documentos del viaje: estado, mandar por WhatsApp, ver contrato y orden. */
export default function ContratoPropietario({ viajeId, alCambiarBloqueo }: { viajeId: number; alCambiarBloqueo: (motivo: string | null) => void }) {
  const estado = useDatos(() => api.contratoViaje(viajeId), [viajeId]);
  const [abierto, setAbierto] = useState(false);
  const e = estado.datos;
  const c = e?.contrato ?? null;
  const pendiente = c?.estado === "PENDIENTE" && !c.vencido;

  useEffect(() => alCambiarBloqueo(bloqueoPorContrato(e)), [e, alCambiarBloqueo]);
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
    <span className="badge badge-danger">Cambio {e.cambios.join(", ")} despues de firmar: hay que mandarlo otra vez</span>
  ) : c?.vencido ? (
    <span className="badge badge-danger">El enlace vencio sin firmar: mandalo otra vez</span>
  ) : pendiente ? (
    <span className="badge badge-warning">
      Pendiente de firma · enviado {fechaHora(c?.creadoEn ?? null)}
      {c && c.intentos > 0 ? ` · ${c.intentos} intento(s) fallido(s)` : ""}
    </span>
  ) : (
    <span className="badge badge-warning">Sin enviar</span>
  );

  return (
    <div className="documento-fila contrato-propietario">
      <div>
        <strong>Contrato del propietario</strong>
        <span className="dato-sec">
          {e.propuesta ? `${e.propuesta.valores.propietario} · ` : ""}
          {situacion}
        </span>
        {e.error && <div className="alert danger">{e.error}</div>}
      </div>
      <div className="documento-acciones">
        {!e.firmaVale && e.propuesta && (
          <button className="btn-primary" onClick={() => setAbierto(true)}>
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

/** Ventana para revisar los datos del contrato, el celular y mandarlo por WhatsApp. */
function MandarContrato({ viajeId, estado, alCerrar, alMandar }: { viajeId: number; estado: EstadoContratoViaje; alCerrar: () => void; alMandar: () => void }) {
  const p = estado.propuesta!;
  const [valores, setValores] = useState<Record<string, string>>(() => Object.fromEntries(p.editables.map((k) => [k, p.valores[k] ?? ""])));
  const [celular, setCelular] = useState(p.celular ?? "");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enlace, setEnlace] = useState<string | null>(null);
  const v = p.valores;
  // Lo que queda sin llenar en el contrato y no se puede escribir aqui (sale del viaje).
  const faltanFijos = (estado.faltan ?? []).filter((k) => !p.editables.includes(k));
  const vacios = p.editables.filter((k) => (estado.faltan ?? []).includes(k) && !valores[k]?.trim());

  async function mandar() {
    setEnviando(true);
    setError(null);
    // La pestana de WhatsApp se abre de una vez (si no, el navegador la bloquea) y se llena al tener el enlace.
    const pestana = celular.trim() ? window.open("", "_blank") : null;
    try {
      const r = await api.enviarContrato(viajeId, { valores, celular });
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
      titulo={`Contrato del manifiesto ${v.manifiesto}`}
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
          <p className="section-desc">
            {v.propietario} ({v.tipo_documento} {v.documento}) · {v.placa} · {v.origen} → {v.destino} · flete {v.flete} · anticipo {v.anticipo}. Lo demas del
            contrato sale del viaje. El propietario firma con los ultimos 4 digitos de su documento; si ya habia un enlace, deja de servir.
          </p>
          {faltanFijos.length > 0 && (
            <div className="alert warning">Quedan sin dato en el contrato: {faltanFijos.join(", ")} (salen del viaje o del vehiculo).</div>
          )}
          <div className="detalle-datos">
            {p.editables.map((k) => (
              <div key={k}>
                <label>{ETIQUETAS[k] ?? k}</label>
                <input value={valores[k] ?? ""} onChange={(ev) => setValores({ ...valores, [k]: ev.target.value })} />
              </div>
            ))}
            <div>
              <label>Celular del propietario (WhatsApp)</label>
              <input value={celular} inputMode="tel" placeholder="300 123 4567" onChange={(ev) => setCelular(ev.target.value)} />
            </div>
          </div>
          {vacios.length > 0 && (
            <div className="alert warning">Sin llenar: {vacios.map((k) => ETIQUETAS[k] ?? k).join(", ")}. Quedarian en blanco en el contrato.</div>
          )}
          {!celular.trim() && <p className="dato-sec">Sin celular se crea el enlace para copiarlo y mandarlo a mano.</p>}
          {error && <div className="alert danger">{error}</div>}
        </>
      )}
    </Modal>
  );
}

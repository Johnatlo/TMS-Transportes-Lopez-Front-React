/**
 * Preoperacional del conductor de un viaje: la oficina le manda por WhatsApp
 * el enlace para que haga la revision del vehiculo en el celular (ver
 * backend/src/preopConductor.ts). Hasta que lo llene, el manifiesto no se
 * entrega (lo dice `alCambiarBloqueo` a los documentos del viaje).
 *
 * "Llenar en la oficina" abre el formulario completo, para cuando el
 * conductor no puede (la pagina del conductor no lo menciona).
 */
import { useEffect, useRef, useState } from "react";
import { api } from "../api/cliente";
import type { EstadoPreopConductor } from "../api/cliente";
import { useDatos } from "../ganchos/useDatos";
import Modal from "./Modal";
import FormularioPreoperacional from "../paginas/flota/preoperacional/FormularioPreoperacional";
import { fechaHora } from "../formato";

/** Fila "Preoperacional del conductor". No se muestra si el viaje no lo necesita y no tiene. */
export default function PreopConductor({
  viajeId,
  titulo,
  alCambiarBloqueo,
}: {
  viajeId: number;
  titulo?: string;
  alCambiarBloqueo?: (bloqueado: boolean) => void;
}) {
  const estado = useDatos(() => api.preopConductor(viajeId), [viajeId]);
  const [mandar, setMandar] = useState(false);
  const [oficina, setOficina] = useState(false);
  const e = estado.datos;

  // Avisa a los documentos si el manifiesto se puede entregar.
  const aviso = useRef(alCambiarBloqueo);
  aviso.current = alCambiarBloqueo;
  useEffect(() => {
    if (e) aviso.current?.(e.bloqueado);
  }, [e]);

  // Mientras espera al conductor, revisa cada 15 s si ya lo lleno.
  const recargar = useRef(estado.recargar);
  recargar.current = estado.recargar;
  const esperando = !!e?.bloqueado && !!e.enlace && !e.enlace.vencido;
  useEffect(() => {
    if (!esperando) return;
    const t = window.setInterval(() => recargar.current(), 15_000);
    return () => window.clearInterval(t);
  }, [esperando]);

  if (!e || (!e.aplica && !e.lleno)) return null;
  const l = e.lleno;
  const situacion = l ? (
    l.problemas.length || !l.aprobo ? (
      <span className="badge badge-danger">
        {l.origen === "CONDUCTOR" ? "El conductor reporto" : "Con novedad"}: {l.problemas.join(", ") || "no aprobo"} · {fechaHora(l.en)}
      </span>
    ) : (
      <span className="badge badge-success">
        ✓ {l.origen === "CONDUCTOR" ? "Lo lleno el conductor" : "Lleno en la oficina"} el {fechaHora(l.en)}
      </span>
    )
  ) : e.enlace?.vencido ? (
    <span className="badge badge-danger">El enlace vencio sin llenar</span>
  ) : e.enlace ? (
    <span className="badge badge-warning">Esperando al conductor · enviado {fechaHora(e.enlace.creadoEn)}</span>
  ) : (
    <span className="badge badge-warning">Sin enviar: el manifiesto no se entrega hasta que lo llene</span>
  );

  return (
    <div className="documento-fila contrato-propietario">
      <div>
        <strong>Preoperacional del conductor</strong>
        <span className="dato-sec">
          {e.conductor ? `${e.conductor.nombre} · ` : ""}
          {situacion}
        </span>
      </div>
      <div className="documento-acciones">
        {!l && (
          <button className="btn-primary" onClick={() => setMandar(true)}>
            {e.enlace ? "Mandar otra vez" : "Mandar por WhatsApp"}
          </button>
        )}
        {!l && (
          <button className="btn-link" title="Para cuando el conductor no puede llenarlo" onClick={() => setOficina(true)}>
            Llenar en la oficina
          </button>
        )}
        <button className="btn-link" onClick={estado.recargar}>
          Actualizar
        </button>
      </div>
      {mandar && (
        <MandarPreop
          viajeId={viajeId}
          estado={e}
          alCerrar={() => setMandar(false)}
          alMandar={() => {
            setMandar(false);
            estado.recargar();
          }}
        />
      )}
      {oficina && (
        <FormularioPreoperacional
          viajeId={viajeId}
          titulo={titulo}
          alCerrar={() => setOficina(false)}
          alGuardar={() => {
            setOficina(false);
            estado.recargar();
          }}
        />
      )}
    </div>
  );
}

/** Ventana para mandar el enlace: solo el celular del conductor. */
function MandarPreop({ viajeId, estado, alCerrar, alMandar }: { viajeId: number; estado: EstadoPreopConductor; alCerrar: () => void; alMandar: () => void }) {
  const [celular, setCelular] = useState(estado.conductor?.celular ?? "");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enlace, setEnlace] = useState<string | null>(null);

  async function mandar() {
    setEnviando(true);
    setError(null);
    // La pestana de WhatsApp se abre de una vez (si no, el navegador la bloquea) y se llena al tener el enlace.
    const pestana = celular.trim() ? window.open("", "_blank") : null;
    try {
      const r = await api.enviarPreopConductor(viajeId, { celular });
      if (r.whatsapp && pestana) {
        pestana.location.href = r.whatsapp;
        alMandar();
      } else {
        pestana?.close();
        setEnlace(r.enlace);
      }
    } catch (exc) {
      pestana?.close();
      setError(exc instanceof Error ? exc.message : "No se pudo crear el enlace.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo="Mandar preoperacional al conductor"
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
              {enviando ? "Creando..." : celular.trim() ? "Mandar por WhatsApp" : "Crear enlace"}
            </button>
          </>
        )
      }
    >
      {enlace ? (
        <>
          <p>Enlace listo. Copialo y mandaselo al conductor:</p>
          <input readOnly value={enlace} onFocus={(ev) => ev.target.select()} style={{ width: "100%" }} />
          <button className="btn-link" onClick={() => navigator.clipboard?.writeText(enlace)}>
            Copiar enlace
          </button>
        </>
      ) : (
        <>
          {estado.conductor && (
            <p>
              <strong>{estado.conductor.nombre}</strong>
            </p>
          )}
          <p className="section-desc">
            El conductor abre el enlace en el celular y revisa el vehiculo con unos pocos toques (todo lo demas lo llena SOFI). Cuando termine, se puede
            entregar el manifiesto. El enlace sirve 3 dias.{estado.enlace ? " El enlace anterior deja de servir." : ""}
          </p>
          <label>Celular del conductor (WhatsApp)</label>
          <input value={celular} inputMode="tel" placeholder="300 123 4567" autoFocus onChange={(ev) => setCelular(ev.target.value)} />
          {!celular.trim() && <p className="dato-sec">Sin celular se crea el enlace para copiarlo y mandarlo a mano.</p>}
          {error && <div className="alert danger">{error}</div>}
        </>
      )}
    </Modal>
  );
}

/**
 * Operacion > Ordenes de carga (30/12/2026).
 *
 * Antes del manifiesto se asigna un vehiculo y un conductor a un lugar de
 * cargue con su cita. La carga (plantilla: cliente y destino) es opcional:
 * en sitios que cargan para varios clientes se sabe solo al salir, y en el
 * despacho todo se puede cambiar. La orden es un
 * documento que dice que el vehiculo lo envia la empresa y a donde va a
 * cargar: se le manda al conductor por WhatsApp junto con el enlace del
 * preoperacional (asi lo hace antes de salir, con el carro quieto) y su
 * enlace se le puede pasar al cliente para que verifique el vehiculo.
 * "Despachar" abre el despacho con la orden elegida; al expedir, el
 * preoperacional queda como el del viaje y el manifiesto sale sin bloqueo.
 * Si ese manifiesto falla o se anula, la orden vuelve a pendientes. Una
 * pendiente de mas de 3 dias queda "vencida" (ya no se junta sola). La orden
 * nueva se arma como la ultima del vehiculo (lugar, carga y remolque).
 * "Editar" corrige una pendiente con la misma ventana; si cambia el vehiculo
 * o el conductor, la revision y el enlace anteriores se sueltan y se vuelve a
 * mandar al conductor nuevo.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { api, apiOrdenesCarga } from "../../api/cliente";
import type { OrdenCarga } from "../../api/cliente";
import { useDatos } from "../../ganchos/useDatos";
import { Cargando, ErrorCarga } from "../../componentes/Estado";
import ComboBuscable from "../../componentes/ComboBuscable";
import Indicador from "../../componentes/Indicador";
import Modal from "../../componentes/Modal";
import TablaDatos, { Pastilla } from "../../componentes/TablaDatos";
import type { Columna } from "../../componentes/TablaDatos";
import { aInputLocal } from "../../formato";
import { confirmar } from "../../componentes/Confirmar";

/** "2026-12-31 14:30" -> "31/12 2:30 p. m.". */
function cita(c: string): string {
  const [f, h] = c.split(" ");
  const [, m, d] = f.split("-");
  const [hh, mm] = (h ?? "00:00").split(":").map(Number);
  return `${d}/${m} ${hh % 12 || 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "a. m." : "p. m."}`;
}

/** Como va el preoperacional de la orden. */
function preop(o: OrdenCarga): { texto: string; tono: "ok" | "error" | "aviso" | "neutro" } {
  if (o.preop) return o.preop.aprobo ? { texto: "Listo", tono: "ok" } : { texto: "Con novedad", tono: "error" };
  if (o.estado === "ANULADA") return { texto: "-", tono: "neutro" };
  return { texto: "Pendiente", tono: "aviso" };
}

/** Pagina del modulo. */
export default function OrdenesCarga() {
  const ordenes = useDatos(() => apiOrdenesCarga.listar(), []);
  const [nueva, setNueva] = useState(false);
  const [editando, setEditando] = useState<OrdenCarga | null>(null);
  const [mandar, setMandar] = useState<OrdenCarga | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "success" | "danger"; texto: string } | null>(null);

  if (ordenes.cargando && !ordenes.datos) return <Cargando que="las ordenes de carga" />;
  if (ordenes.error || !ordenes.datos) return <ErrorCarga mensaje={ordenes.error ?? "Sin datos"} alReintentar={ordenes.recargar} />;
  const lista = ordenes.datos;
  const pendientes = lista.filter((o) => o.estado === "PENDIENTE");

  const copiarEnlaceCliente = async (o: OrdenCarga) => {
    try {
      const { enlace } = await apiOrdenesCarga.enlace(o.id);
      await navigator.clipboard?.writeText(enlace);
      setAviso({ tipo: "success", texto: `Enlace de la orden ${o.codigo} copiado: pegaselo al cliente para que verifique el vehiculo. ${enlace}` });
    } catch (e) {
      setAviso({ tipo: "danger", texto: e instanceof Error ? e.message : "No se pudo copiar el enlace." });
    }
  };
  const anular = async (o: OrdenCarga) => {
    if (!(await confirmar(`¿Anular la orden ${o.codigo} de ${o.placa}? Su enlace deja de servir.`))) return;
    try {
      await apiOrdenesCarga.anular(o.id);
      ordenes.recargar();
    } catch (e) {
      setAviso({ tipo: "danger", texto: e instanceof Error ? e.message : "No se pudo anular." });
    }
  };

  const columnas: Columna<OrdenCarga>[] = [
    { id: "codigo", prioridad: 0, titulo: "Orden", valor: (o) => o.numero, celda: (o) => <span className="principal">{o.codigo}</span> },
    { id: "cita", prioridad: 1, titulo: "Cita de cargue", valor: (o) => o.citaCargue, celda: (o) => cita(o.citaCargue) },
    { id: "placa", prioridad: 0, titulo: "Vehiculo", filtrable: true, valor: (o) => o.placa, celda: (o) => o.placa },
    { id: "conductor", prioridad: 3, titulo: "Conductor", filtrable: true, valor: (o) => o.conductor, celda: (o) => o.conductor },
    {
      id: "cargue",
      prioridad: 0,
      titulo: "Carga en",
      filtrable: true,
      valor: (o) => o.cargue.nombre,
      celda: (o) => (
        <span>
          {o.cargue.nombre}
          <span className="dato-sec"> {o.cargue.ciudad ?? o.origen ?? ""}</span>
        </span>
      ),
    },
    {
      id: "destino",
      prioridad: 4,
      titulo: "Destino",
      valor: (o) => o.destino,
      celda: (o) => (o.plantillaId ? (o.destino ?? "-") : <span className="dato-sec">Por confirmar</span>),
    },
    {
      id: "preop",
      prioridad: 0,
      titulo: "Preoperacional",
      filtrable: true,
      valor: (o) => preop(o).texto,
      celda: (o) => <Pastilla tono={preop(o).tono}>{preop(o).texto}</Pastilla>,
    },
    {
      id: "estado",
      prioridad: 0,
      titulo: "Estado",
      filtrable: true,
      valor: (o) => (o.estado === "DESPACHADA" ? "Despachada" : o.estado === "ANULADA" ? "Anulada" : o.vencida ? "Vencida" : "Pendiente"),
      celda: (o) =>
        o.estado === "DESPACHADA" ? (
          <span>Manifiesto {o.manifiesto ?? ""}</span>
        ) : o.estado === "ANULADA" ? (
          <span className="dato-sec">Anulada</span>
        ) : o.vencida ? (
          <span title="Tiene mas de 3 dias: ya no se junta sola con un manifiesto. Anulala o eligela a mano al despachar.">
            <Pastilla tono="aviso">Vencida</Pastilla>
          </span>
        ) : (
          "Pendiente"
        ),
    },
    {
      id: "acciones",
      titulo: "",
      celda: (o) => (
        <span style={{ whiteSpace: "nowrap" }} onClick={(e) => e.stopPropagation()}>
          <a className="btn-link" href={apiOrdenesCarga.urlDocumento(o.id)} target="_blank" rel="noreferrer">
            Ver
          </a>
          {o.estado === "PENDIENTE" && (
            <>
              {" · "}
              <button className="btn-link" onClick={() => setEditando(o)}>
                Editar
              </button>
              {" · "}
              <button className="btn-link" onClick={() => setMandar(o)}>
                Mandar al conductor
              </button>
              {" · "}
              <button className="btn-link" onClick={() => void copiarEnlaceCliente(o)}>
                Enlace para el cliente
              </button>
              {" · "}
              <Link className="btn-link" to={`/despacho?orden=${o.id}`}>
                Despachar
              </Link>
              {" · "}
              <button className="btn-link" onClick={() => void anular(o)}>
                Anular
              </button>
            </>
          )}
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="tarjeta indicadores" style={{ marginBottom: "0.75rem" }}>
        <Indicador titulo="Pendientes" valor={pendientes.length} />
        <Indicador titulo="Con preoperacional listo" valor={pendientes.filter((o) => o.preop).length} />
        <Indicador titulo="Sin preoperacional" valor={pendientes.filter((o) => !o.preop).length} />
        <Indicador titulo="Vencidas" valor={pendientes.filter((o) => o.vencida).length} />
      </div>
      <div className="dato-sec" style={{ marginBottom: "0.5rem" }}>
        La orden de carga va antes del manifiesto: dice a donde va a cargar el vehiculo y que lo envia la empresa. Al mandarsela al conductor le llega tambien
        el enlace del preoperacional, para que lo haga antes de salir. Al expedir el manifiesto con la orden, la revision ya queda hecha.
      </div>
      {aviso && <div className={`alert ${aviso.tipo}`}>{aviso.texto}</div>}
      <TablaDatos
        filas={lista}
        columnas={columnas}
        clave={(o) => o.id}
        pestanas={[
          { id: "pendientes", etiqueta: "Pendientes", incluye: (o) => o.estado === "PENDIENTE" },
          { id: "todas", etiqueta: "Todas", incluye: () => true },
        ]}
        nombreArchivo="ordenes-de-carga"
        placeholderBusqueda="Buscar orden, placa, conductor, cliente..."
        vacio="Aun no hay ordenes de carga."
        acciones={
          <>
            <button className="btn-secondary" onClick={ordenes.recargar}>
              Actualizar
            </button>
            <button className="btn-primary" onClick={() => setNueva(true)}>
              Nueva orden de carga
            </button>
          </>
        }
      />
      {editando && (
        <NuevaOrden
          anteriores={lista}
          orden={editando}
          alCerrar={() => setEditando(null)}
          alCrear={(o, volverAMandar) => {
            setEditando(null);
            ordenes.recargar();
            if (volverAMandar) {
              setAviso({ tipo: "success", texto: `Orden ${o.codigo} corregida. Cambio el vehiculo o el conductor: mandasela al conductor nuevo.` });
              setMandar(o);
            } else setAviso({ tipo: "success", texto: `Orden ${o.codigo} corregida. El enlace que ya tienen sigue sirviendo con los datos nuevos.` });
          }}
        />
      )}
      {nueva && (
        <NuevaOrden
          anteriores={lista}
          alCerrar={() => setNueva(false)}
          alCrear={(o) => {
            setNueva(false);
            ordenes.recargar();
            setMandar(o);
          }}
        />
      )}
      {mandar && (
        <MandarOrden
          orden={mandar}
          alCerrar={() => setMandar(null)}
          alMandar={() => {
            setMandar(null);
            ordenes.recargar();
          }}
        />
      )}
    </>
  );
}

/** Crear una orden: vehiculo (con su conductor y remolque habituales), la carga y la cita. */
function NuevaOrden({
  anteriores,
  orden,
  alCerrar,
  alCrear,
}: {
  anteriores: OrdenCarga[];
  /** Si viene, se corrige esa orden (pendiente). */
  orden?: OrdenCarga;
  alCerrar: () => void;
  alCrear: (o: OrdenCarga, volverAMandar?: boolean) => void;
}) {
  const vehiculos = useDatos(() => api.getVehiculos(), []);
  const conductores = useDatos(() => api.getConductores(), []);
  const remolques = useDatos(() => api.getRemolques(), []);
  const plantillas = useDatos(() => api.getPlantillas(), []);
  const terceros = useDatos(() => api.getTerceros(), []);
  const [remitenteId, setRemitenteId] = useState<number | null>(orden?.remitenteId ?? null);
  const [vehiculoId, setVehiculoId] = useState<number | null>(orden?.vehiculoId ?? null);
  const [conductorId, setConductorId] = useState<number | null>(orden?.conductorId ?? null);
  const [remolqueId, setRemolqueId] = useState<number | null>(orden?.remolqueId ?? null);
  const [plantillaId, setPlantillaId] = useState<number | null>(orden?.plantillaId ?? null);
  const [citaCargue, setCitaCargue] = useState(() => {
    if (orden) return orden.citaCargue.replace(" ", "T");
    const d = new Date();
    d.setHours(d.getHours() + 1, 0, 0, 0);
    return aInputLocal(d);
  });
  const [observaciones, setObservaciones] = useState(orden?.observaciones ?? "");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** La ultima orden del vehiculo, si de ahi se tomaron lugar, carga y remolque. */
  const [como, setComo] = useState<OrdenCarga | null>(null);

  /**
   * Al elegir el vehiculo se ponen su conductor y su remolque habituales (como
   * en el despacho) y, si ya tuvo ordenes, el lugar, la carga y el remolque de
   * la ultima (los carros que hacen la misma ruta).
   */
  const elegirVehiculo = async (id: number | null) => {
    setVehiculoId(id);
    // Al corregir una orden no se toma la ultima del vehiculo (se cambia solo lo que se toque).
    const ultima =
      !orden && id ? (anteriores.filter((o) => o.vehiculoId === id && o.estado !== "ANULADA").sort((a, b) => b.numero - a.numero)[0] ?? null) : null;
    setComo(ultima);
    if (ultima) {
      setRemitenteId(ultima.remitenteId);
      setPlantillaId(ultima.plantillaId);
    }
    if (!id) return;
    try {
      const s = await api.getSugerencias(id);
      setConductorId(s.conductor?.id ?? ultima?.conductorId ?? null);
      setRemolqueId(s.remolque?.id ?? ultima?.remolqueId ?? null);
    } catch {
      // Sin sugerencia: los de la ultima orden, o se eligen a mano.
      setConductorId(ultima?.conductorId ?? null);
      setRemolqueId(ultima?.remolqueId ?? null);
    }
  };
  const crear = async () => {
    setEnviando(true);
    setError(null);
    try {
      const datos = { vehiculoId, conductorId, remolqueId, remitenteId, plantillaId, citaCargue, observaciones };
      if (orden) {
        const r = await apiOrdenesCarga.editar(orden.id, datos);
        alCrear(r.orden, r.volverAMandar);
      } else alCrear(await apiOrdenesCarga.crear(datos));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo crear la orden.");
    } finally {
      setEnviando(false);
    }
  };
  const cargando = !vehiculos.datos || !conductores.datos || !remolques.datos || !plantillas.datos || !terceros.datos;
  // Con el lugar elegido, solo las cargas que salen de ahi.
  const cargas = (plantillas.datos ?? []).filter((p) => !remitenteId || p.remitenteId === remitenteId);
  return (
    <Modal
      titulo={orden ? `Corregir la orden ${orden.codigo}` : "Nueva orden de carga"}
      ancho="wide"
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" disabled={enviando || !vehiculoId || !conductorId || (!remitenteId && !plantillaId) || !citaCargue} onClick={crear}>
            {enviando ? "Guardando..." : orden ? "Guardar cambios" : "Crear orden"}
          </button>
        </>
      }
    >
      {error && <div className="alert danger">{error}</div>}
      {cargando ? (
        <Cargando que="los vehiculos y las cargas" />
      ) : (
        <div className="inventario-form">
          <div>
            <label>Vehiculo</label>
            <ComboBuscable
              opciones={vehiculos.datos ?? []}
              valor={vehiculoId}
              alCambiar={(id) => void elegirVehiculo(id)}
              obtenerId={(v) => v.id}
              obtenerEtiqueta={(v) => `${v.placa}${v.configuracion ? ` (${v.configuracion})` : ""}`}
              placeholder="Busca por placa..."
            />
            {como && <div className="dato-sec">Lugar, carga y remolque como la {como.codigo}: cambialos si esta vez es otro.</div>}
          </div>
          <div>
            <label>Conductor</label>
            <ComboBuscable
              opciones={conductores.datos ?? []}
              valor={conductorId}
              alCambiar={setConductorId}
              obtenerId={(c) => c.id}
              obtenerEtiqueta={(c) => `${c.nombre} · ${c.cedula}`}
              placeholder="Busca por nombre o cedula..."
            />
          </div>
          <div>
            <label>Remolque (opcional)</label>
            <ComboBuscable
              opciones={remolques.datos ?? []}
              valor={remolqueId}
              alCambiar={setRemolqueId}
              obtenerId={(r) => r.id}
              obtenerEtiqueta={(r) => r.placa}
              placeholder="Busca por placa..."
            />
          </div>
          <div>
            <label>Lugar de cargue</label>
            <ComboBuscable
              opciones={terceros.datos ?? []}
              valor={remitenteId}
              alCambiar={(id) => {
                setRemitenteId(id);
                // Si la carga elegida es de otro lugar, se quita.
                if (id && plantillas.datos?.find((p) => p.id === plantillaId)?.remitenteId !== id) setPlantillaId(null);
              }}
              obtenerId={(t) => t.id}
              obtenerEtiqueta={(t) =>
                `${t.nombre}${t.nombreSede ? ` · ${t.nombreSede}` : ""}${t.direccion ? ` · ${t.direccion}` : ""}${t.ciudad ? ` (${t.ciudad})` : ""}`
              }
              placeholder="Busca la empresa o la sede donde carga..."
            />
          </div>
          <div>
            <label>Carga: cliente y destino (opcional)</label>
            <ComboBuscable
              opciones={cargas}
              valor={plantillaId}
              alCambiar={(id) => {
                setPlantillaId(id);
                const p = plantillas.datos?.find((x) => x.id === id);
                if (p) setRemitenteId(p.remitenteId);
              }}
              obtenerId={(p) => p.id}
              obtenerEtiqueta={(p) => p.nombre}
              placeholder={remitenteId ? "Si ya se sabe para donde va..." : "Busca por nombre de la plantilla..."}
            />
            <div className="dato-sec">Dejala vacia si el destino se sabe solo al salir: se elige al despachar.</div>
          </div>
          <div>
            <label>Cita de cargue</label>
            <input type="datetime-local" value={citaCargue} onChange={(e) => setCitaCargue(e.target.value)} />
          </div>
          <div>
            <label>Observaciones (opcional)</label>
            <input value={observaciones} onChange={(e) => setObservaciones(e.target.value)} />
          </div>
        </div>
      )}
    </Modal>
  );
}

/** Mandar la orden al conductor por WhatsApp (con el enlace del preoperacional si aun no lo ha llenado). */
function MandarOrden({ orden, alCerrar, alMandar }: { orden: OrdenCarga; alCerrar: () => void; alMandar: () => void }) {
  const [celular, setCelular] = useState(orden.celularConductor ?? "");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  async function mandar() {
    setEnviando(true);
    setError(null);
    // La pestana de WhatsApp se abre de una vez (si no, el navegador la bloquea) y se llena al tener el mensaje.
    const pestana = celular.trim() ? window.open("", "_blank") : null;
    try {
      const r = await apiOrdenesCarga.enviar(orden.id, { celular });
      if (r.whatsapp && pestana) {
        pestana.location.href = r.whatsapp;
        alMandar();
      } else {
        pestana?.close();
        setMensaje(r.mensaje);
      }
    } catch (e) {
      pestana?.close();
      setError(e instanceof Error ? e.message : "No se pudo armar el mensaje.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo={`Mandar la orden ${orden.codigo} al conductor`}
      alCerrar={mensaje ? alMandar : alCerrar}
      pie={
        mensaje ? (
          <button className="btn-primary" onClick={alMandar}>
            Listo
          </button>
        ) : (
          <>
            <button className="btn-secondary" onClick={alCerrar}>
              Despues
            </button>
            <button className="btn-primary" disabled={enviando} onClick={mandar}>
              {enviando ? "Armando..." : celular.trim() ? "Mandar por WhatsApp" : "Armar el mensaje"}
            </button>
          </>
        )
      }
    >
      {mensaje ? (
        <>
          <p>Copia el mensaje y mandaselo al conductor:</p>
          <textarea readOnly rows={9} value={mensaje} onFocus={(e) => e.target.select()} style={{ width: "100%" }} />
          <button className="btn-link" onClick={() => navigator.clipboard?.writeText(mensaje)}>
            Copiar mensaje
          </button>
        </>
      ) : (
        <>
          <p>
            <strong>{orden.conductor}</strong> · {orden.placa} · carga en {orden.cargue.nombre} el {cita(orden.citaCargue)}
          </p>
          <p className="section-desc">
            Le llega la orden de carga y
            {orden.preop ? " (ya lleno el preoperacional)" : " el enlace del preoperacional, para que revise el vehiculo antes de salir"}.
          </p>
          <label>Celular del conductor (WhatsApp)</label>
          <input value={celular} inputMode="tel" placeholder="300 123 4567" autoFocus onChange={(e) => setCelular(e.target.value)} />
          {!celular.trim() && <p className="dato-sec">Sin celular se arma el mensaje para copiarlo y mandarlo a mano.</p>}
          {error && <div className="alert danger">{error}</div>}
        </>
      )}
    </Modal>
  );
}

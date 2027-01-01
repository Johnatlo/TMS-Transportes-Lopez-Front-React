/**
 * Mantenimiento en el perfil del vehiculo (30/12/2026). Con una pieza elegida
 * en la vista del camion: el ultimo arreglo o cambio de esa pieza (con los km
 * desde entonces segun el GPS), su historial y, ahi mismo, el registro de un
 * arreglo con solo fecha, descripcion y costo (el vehiculo y la pieza son los
 * elegidos, el km sale del GPS y lo paga la empresa; para mas detalle esta
 * Inventario > Arreglos). El cambio de aceite se registra eligiendo la pieza
 * "Aceite del motor (carter)". Los repuestos del inventario y las llantas se
 * ponen con las mismas ventanas de Inventario. Sin pieza: el ultimo cambio de
 * aceite del vehiculo.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { apiInventario } from "../../../api/cliente";
import type { DatosInventario, MantenimientoVehiculo } from "../../../api/cliente";
import { useDatos } from "../../../ganchos/useDatos";
import { Cargando } from "../../../componentes/Estado";
import { VentanaMontar, VentanaUsar } from "../inventario/Inventario";
import { historialParte, hoyLocal, kmDesde, ultimoArreglo } from "../inventario/inventarioUtil";
import type { EventoParte } from "../inventario/inventarioUtil";
import type { Parte } from "./esquemaCamion";
import { fechaCorta, moneda } from "../../../formato";

/** Ventana abierta desde el perfil (repuesto del inventario o llanta). */
type Ventana = { tipo: "usar"; parte: string } | { tipo: "montar"; posicion: string };

/** Pieza donde se registra el cambio de aceite. */
export const PARTE_ACEITE = "aceite";

/** Km con punto de miles. */
const km = (n: number | null) => (n === null ? null : `${n.toLocaleString("es-CO")} km`);

/** "12/12/2026 · 512.340 km · hace 3.250 km". */
function cuando(e: { fecha: string; km: number | null }, odometro: number | null): string {
  const desde = kmDesde(e.km, odometro);
  return [fechaCorta(e.fecha), km(e.km), desde ? `hace ${desde.toLocaleString("es-CO")} km` : null].filter(Boolean).join(" · ");
}

/** Un evento de la pieza en una linea. */
function LineaEvento({ e, odometro }: { e: EventoParte; odometro: number | null }) {
  return (
    <div>
      <strong>{e.que}</strong>
      <div className="dato-sec">
        {cuando(e, odometro)}
        {e.costo ? ` · ${moneda(e.costo)}` : ""}
        {e.clase !== "arreglo" && e.quien ? ` · compro ${e.quien}` : ""}
      </div>
    </div>
  );
}

/** Ventanas del inventario: cargan los lotes y llantas disponibles solo al abrirse. */
function Ventanas({ ventana, vehiculoId, alCerrar, alGuardar }: { ventana: Ventana; vehiculoId: number; alCerrar: () => void; alGuardar: () => void }) {
  const { datos, error } = useDatos<DatosInventario>(() => apiInventario.todo(), []);
  if (error) return <div className="alert danger">{error}</div>;
  if (!datos) return <Cargando que="el inventario" />;
  if (ventana.tipo === "usar")
    return <VentanaUsar d={datos} compra={null} vehiculoId={vehiculoId} parte={ventana.parte} alCerrar={alCerrar} alGuardar={alGuardar} />;
  return <VentanaMontar d={datos} llanta={null} vehiculoId={vehiculoId} posicion={ventana.posicion} alCerrar={alCerrar} alGuardar={alGuardar} />;
}

/**
 * Registro rapido en la pieza: fecha, descripcion y costo. En el aceite es un
 * cambio de aceite (la descripcion viene puesta); en las demas, un arreglo.
 */
function RegistroRapido({ vehiculoId, parte, alGuardar }: { vehiculoId: number; parte: Parte; alGuardar: () => void }) {
  const aceite = parte.id === PARTE_ACEITE;
  const [fecha, setFecha] = useState(hoyLocal());
  const [descripcion, setDescripcion] = useState(aceite ? "Cambio de aceite" : "");
  const [costo, setCosto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const guardar = async () => {
    setEnviando(true);
    setAviso(null);
    try {
      await apiInventario.arreglo({
        vehiculoId,
        tipo: aceite ? "ACEITE" : "ARREGLO",
        parte: parte.id,
        descripcion: descripcion.trim(),
        fecha,
        costo: costo.replace(/\D/g, "") || 0,
      });
      setDescripcion(aceite ? "Cambio de aceite" : "");
      setCosto("");
      setAviso({ ok: true, texto: "Guardado." });
      alGuardar();
    } catch (e) {
      setAviso({ ok: false, texto: e instanceof Error ? e.message : "No se pudo guardar." });
    } finally {
      setEnviando(false);
    }
  };
  return (
    <form
      className="registro-rapido"
      onSubmit={(e) => {
        e.preventDefault();
        void guardar();
      }}
    >
      <span className="dato-sec">{aceite ? "Registrar cambio de aceite" : "Registrar arreglo"}</span>
      <input type="date" aria-label="Fecha" value={fecha} max={hoyLocal()} onChange={(e) => setFecha(e.target.value)} />
      <input
        aria-label="Descripcion"
        value={descripcion}
        placeholder="Que se le hizo (ej.: cambio de bandas)"
        onChange={(e) => setDescripcion(e.target.value)}
      />
      <input aria-label="Costo" inputMode="numeric" value={costo} placeholder="Costo" onChange={(e) => setCosto(e.target.value)} />
      <button type="submit" className="btn-primary" disabled={enviando || !descripcion.trim()}>
        {enviando ? "Guardando..." : "Guardar"}
      </button>
      {aviso && <div className={aviso.ok ? "texto-ok" : "alert danger"}>{aviso.texto}</div>}
    </form>
  );
}

/**
 * Mantenimiento de una pieza (o, sin pieza, del vehiculo). `propio` = flota
 * propia: solo a esos se les registra (el inventario no lleva terceros).
 * `alElegirAceite` elige la pieza del aceite (desde el panel sin pieza).
 */
export function MantenimientoParte({
  vehiculoId,
  propio,
  parte,
  alElegirAceite,
}: {
  vehiculoId: number;
  propio: boolean;
  parte: Parte | null;
  alElegirAceite?: () => void;
}) {
  const { datos: m, recargar } = useDatos<MantenimientoVehiculo>(() => apiInventario.vehiculo(vehiculoId), [vehiculoId]);
  const [ventana, setVentana] = useState<Ventana | null>(null);
  const [verTodo, setVerTodo] = useState(false);
  if (!propio) return parte ? null : <div className="dato-sec">El mantenimiento se lleva solo en los vehiculos de la flota propia.</div>;
  if (!m) return null;

  // Sin pieza: el cambio de aceite del vehiculo.
  if (!parte) {
    const aceite = ultimoArreglo(m, "ACEITE");
    return (
      <div className="mantenimiento-parte">
        <span className="dato-sec">Ultimo cambio de aceite</span>
        {aceite ? (
          <div>
            <strong>{cuando(aceite, m.odometro)}</strong>
            {aceite.costo > 0 && <div className="dato-sec">{moneda(aceite.costo)}</div>}
          </div>
        ) : (
          <div className="dato-sec">Aun no se ha registrado.</div>
        )}
        {alElegirAceite && (
          <button type="button" className="btn-secondary" onClick={alElegirAceite}>
            Elegir el aceite para registrar el cambio
          </button>
        )}
      </div>
    );
  }

  const llanta = parte.grupo === "llantas" ? (m.llantas.find((l) => l.posicion === parte.id) ?? null) : null;
  const historial = historialParte(m, parte.id);
  const ultimo = historial[0];
  return (
    <div className="mantenimiento-parte">
      {parte.grupo === "llantas" &&
        (llanta ? (
          <div>
            <span className="dato-sec">Llanta montada</span>
            <div>
              <strong>{llanta.numero}</strong> · {llanta.marca}
              {llanta.referencia ? ` ${llanta.referencia}` : ""}
            </div>
            <div className="dato-sec">
              {llanta.kmRodados !== null ? `${llanta.kmRodados.toLocaleString("es-CO")} km rodados` : "km sin calcular"} · costo {moneda(llanta.costo)}
              {llanta.socio ? ` (compro ${llanta.socio})` : ""} · <Link to="/inventario">ver en el inventario</Link>
            </div>
          </div>
        ) : (
          <div className="dato-sec">No hay llanta registrada en esta posicion.</div>
        ))}
      <div>
        <span className="dato-sec">{parte.id === PARTE_ACEITE ? "Ultimo cambio de aceite" : "Ultimo arreglo o cambio"}</span>
        {ultimo ? <LineaEvento e={ultimo} odometro={m.odometro} /> : <div className="dato-sec">Aun no hay nada registrado en esta pieza.</div>}
      </div>
      <RegistroRapido key={parte.id} vehiculoId={vehiculoId} parte={parte} alGuardar={recargar} />
      <button
        type="button"
        className="btn-link"
        style={{ alignSelf: "flex-start" }}
        onClick={() => setVentana(parte.grupo === "llantas" ? { tipo: "montar", posicion: parte.id } : { tipo: "usar", parte: parte.id })}
      >
        {parte.grupo === "llantas" ? (llanta ? "Cambiar la llanta (inventario)" : "Montar una llanta (inventario)") : "Poner un repuesto del inventario"}
      </button>
      {historial.length > 1 && (
        <div>
          <span className="dato-sec">Antes</span>
          {(verTodo ? historial.slice(1) : historial.slice(1, 4)).map((e, i) => (
            <LineaEvento key={`${e.clase}-${e.fecha}-${i}`} e={e} odometro={m.odometro} />
          ))}
          {historial.length > 4 && (
            <button type="button" className="btn-link" onClick={() => setVerTodo(!verTodo)}>
              {verTodo ? "Ver menos" : `Ver todo (${historial.length - 1})`}
            </button>
          )}
        </div>
      )}
      {ventana && (
        <Ventanas
          ventana={ventana}
          vehiculoId={vehiculoId}
          alCerrar={() => setVentana(null)}
          alGuardar={() => {
            setVentana(null);
            recargar();
          }}
        />
      )}
    </div>
  );
}

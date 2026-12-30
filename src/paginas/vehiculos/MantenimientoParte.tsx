/**
 * Mantenimiento en el perfil del vehiculo (30/12/2026). Con una pieza elegida
 * en la vista del camion: el ultimo arreglo o cambio de esa pieza (con los km
 * desde entonces segun el GPS), su historial y los botones para registrar
 * ahi mismo un arreglo, un repuesto del inventario o el cambio de la llanta.
 * Sin pieza: el ultimo cambio de aceite del vehiculo y el boton para
 * registrarlo. Las ventanas son las mismas de Inventario.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { apiInventario, moneda, soloDia } from "../../api/cliente";
import type { DatosInventario, MantenimientoVehiculo, TipoArreglo } from "../../api/cliente";
import { useDatos } from "../../ganchos/useDatos";
import { Cargando } from "../../componentes/Estado";
import { VentanaArreglo, VentanaMontar, VentanaUsar } from "../inventario/Inventario";
import { historialParte, kmDesde, ultimoArreglo } from "../inventario/inventarioUtil";
import type { EventoParte } from "../inventario/inventarioUtil";
import type { Parte } from "./esquemaCamion";

/** Ventana abierta desde el perfil. */
type Ventana = { tipo: "arreglo"; tipoArreglo?: TipoArreglo; parte?: string } | { tipo: "usar"; parte: string } | { tipo: "montar"; posicion: string };

/** Km con punto de miles. */
const km = (n: number | null) => (n === null ? null : `${n.toLocaleString("es-CO")} km`);

/** "12/12/2026 · 512.340 km · hace 3.250 km". */
function cuando(e: { fecha: string; km: number | null }, odometro: number | null): string {
  const desde = kmDesde(e.km, odometro);
  return [soloDia(e.fecha), km(e.km), desde ? `hace ${desde.toLocaleString("es-CO")} km` : null].filter(Boolean).join(" · ");
}

/** Un evento de la pieza en una linea. */
function LineaEvento({ e, odometro }: { e: EventoParte; odometro: number | null }) {
  return (
    <div>
      <strong>{e.que}</strong>
      <div className="dato-sec">
        {cuando(e, odometro)}
        {e.costo ? ` · ${moneda(e.costo)}` : ""}
        {e.clase === "arreglo" ? ` · pago ${e.quien ?? "la empresa"}` : e.quien ? ` · compro ${e.quien}` : ""}
      </div>
    </div>
  );
}

/**
 * Ventanas de registro: cargan el inventario (lotes y llantas disponibles,
 * socios) solo al abrirse.
 */
function Ventanas({ ventana, vehiculoId, alCerrar, alGuardar }: { ventana: Ventana; vehiculoId: number; alCerrar: () => void; alGuardar: () => void }) {
  const { datos, error } = useDatos<DatosInventario>(() => apiInventario.todo(), []);
  if (error) return <div className="alert danger">{error}</div>;
  if (!datos) return <Cargando que="el inventario" />;
  if (ventana.tipo === "arreglo")
    return <VentanaArreglo d={datos} tipo={ventana.tipoArreglo} vehiculoId={vehiculoId} parte={ventana.parte} alCerrar={alCerrar} alGuardar={alGuardar} />;
  if (ventana.tipo === "usar")
    return <VentanaUsar d={datos} compra={null} vehiculoId={vehiculoId} parte={ventana.parte} alCerrar={alCerrar} alGuardar={alGuardar} />;
  return <VentanaMontar d={datos} llanta={null} vehiculoId={vehiculoId} posicion={ventana.posicion} alCerrar={alCerrar} alGuardar={alGuardar} />;
}

/**
 * Mantenimiento de una pieza (o, sin pieza, del vehiculo). `propio` = flota
 * propia: solo a esos se les registra (el inventario no lleva terceros).
 */
export function MantenimientoParte({ vehiculoId, propio, parte }: { vehiculoId: number; propio: boolean; parte: Parte | null }) {
  const { datos: m, recargar } = useDatos<MantenimientoVehiculo>(() => apiInventario.vehiculo(vehiculoId), [vehiculoId]);
  const [ventana, setVentana] = useState<Ventana | null>(null);
  const [verTodo, setVerTodo] = useState(false);
  if (!propio) return parte ? null : <div className="dato-sec">El mantenimiento se lleva solo en los vehiculos de la flota propia.</div>;
  if (!m) return null;
  const abrir = ventana && (
    <Ventanas
      ventana={ventana}
      vehiculoId={vehiculoId}
      alCerrar={() => setVentana(null)}
      alGuardar={() => {
        setVentana(null);
        recargar();
      }}
    />
  );

  // Sin pieza: el cambio de aceite del vehiculo.
  if (!parte) {
    const aceite = ultimoArreglo(m, "ACEITE");
    return (
      <div className="mantenimiento-parte">
        <span className="dato-sec">Ultimo cambio de aceite</span>
        {aceite ? (
          <div>
            <strong>{cuando(aceite, m.odometro)}</strong>
            <div className="dato-sec">
              {aceite.costo ? `${moneda(aceite.costo)} · ` : ""}pago {aceite.socio ?? "la empresa"}
              {aceite.taller ? ` · ${aceite.taller}` : ""}
            </div>
          </div>
        ) : (
          <div className="dato-sec">Aun no se ha registrado.</div>
        )}
        <div className="acciones-parte">
          <button className="btn-primary" onClick={() => setVentana({ tipo: "arreglo", tipoArreglo: "ACEITE" })}>
            Registrar cambio de aceite
          </button>
          <button className="btn-secondary" onClick={() => setVentana({ tipo: "arreglo" })}>
            Otro arreglo
          </button>
        </div>
        {abrir}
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
        <span className="dato-sec">Ultimo arreglo o cambio</span>
        {ultimo ? <LineaEvento e={ultimo} odometro={m.odometro} /> : <div className="dato-sec">Aun no hay nada registrado en esta pieza.</div>}
      </div>
      <div className="acciones-parte">
        {parte.grupo === "llantas" ? (
          <button className="btn-primary" onClick={() => setVentana({ tipo: "montar", posicion: parte.id })}>
            {llanta ? "Cambiar la llanta" : "Montar una llanta"}
          </button>
        ) : (
          <button className="btn-primary" onClick={() => setVentana({ tipo: "usar", parte: parte.id })}>
            Poner repuesto del inventario
          </button>
        )}
        <button
          className="btn-secondary"
          onClick={() => setVentana({ tipo: "arreglo", parte: parte.id, tipoArreglo: parte.id === "motor" ? "ACEITE" : undefined })}
        >
          {parte.id === "motor" ? "Cambio de aceite o arreglo" : "Registrar arreglo"}
        </button>
      </div>
      {historial.length > 1 && (
        <div>
          <span className="dato-sec">Antes</span>
          {(verTodo ? historial.slice(1) : historial.slice(1, 4)).map((e, i) => (
            <LineaEvento key={`${e.clase}-${e.fecha}-${i}`} e={e} odometro={m.odometro} />
          ))}
          {historial.length > 4 && (
            <button className="btn-link" onClick={() => setVerTodo(!verTodo)}>
              {verTodo ? "Ver menos" : `Ver todo (${historial.length - 1})`}
            </button>
          )}
        </div>
      )}
      {abrir}
    </div>
  );
}

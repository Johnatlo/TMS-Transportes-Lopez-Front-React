/**
 * Configuracion > Empresa: plantilla del contrato de transporte que firma el
 * propietario de cada vehiculo de tercero en cada cargue (ver
 * backend contratosTerceros.ts). Texto con marcadores ({propietario},
 * {placa}...) que SOFI llena con los datos del viaje. Cada guardado es una
 * version nueva; los contratos ya mandados conservan la suya. Hasta que se
 * guarda la primera, no aparece el boton de mandar contrato.
 */
import { useState } from "react";
import { api } from "../../api/cliente";
import { useDatos } from "../../ganchos/useDatos";
import { Cargando, ErrorCarga } from "../../componentes/Estado";
import { fechaHora } from "../../formato";

/** Editor de la plantilla del contrato con los terceros. */
export default function ContratoTerceros() {
  const { datos, cargando, error, recargar } = useDatos(() => api.contratoTerceros(), []);
  const [texto, setTexto] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  if (cargando) return <Cargando que="contrato de terceros" />;
  if (error) return <ErrorCarga mensaje={error} alReintentar={recargar} />;
  if (!datos) return null;
  const actual = texto ?? datos.texto;
  const cambiado = texto !== null && texto.trim() !== datos.texto.trim();
  // Marcadores escritos que SOFI no conoce (quedarian tal cual en el contrato).
  const conocidos = new Set(datos.marcadores.map(([k]) => k));
  const desconocidos = [...new Set([...actual.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]))].filter((k) => !conocidos.has(k));

  async function guardar() {
    setGuardando(true);
    setAviso(null);
    try {
      await api.guardarContratoTerceros(actual);
      setTexto(null);
      setAviso("Guardado: los contratos que se manden desde ahora usan este texto.");
      recargar();
    } catch (exc) {
      setAviso(exc instanceof Error ? exc.message : "No se pudo guardar.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="form-section">
      <div>
        <div className="section-title">Contrato con los terceros</div>
        <div className="section-desc">
          El propietario de cada vehiculo de tercero firma este contrato en cada cargue, con el dedo, por un enlace que se le manda por WhatsApp desde el
          despacho o desde los documentos del viaje, cuando la oficina lo decida (no bloquea la impresion del manifiesto). Escribe los datos que cambian con
          marcadores entre llaves; SOFI los llena con los datos del viaje. El membrete, el cuadro con los datos del viaje y las firmas los pone SOFI. Cada
          guardado es una version nueva: los contratos ya mandados no cambian.
          {datos.texto ? "" : " Aun no hay contrato: no aparece el boton de mandarlo."}
        </div>
      </div>
      <div>
        <textarea value={actual} onChange={(e) => setTexto(e.target.value)} rows={18} style={{ width: "100%", fontFamily: "inherit" }} />
        {desconocidos.length > 0 && <div className="alert warning">SOFI no conoce estos marcadores: {desconocidos.map((k) => `{${k}}`).join(", ")}.</div>}
        <details style={{ margin: "0.5rem 0" }}>
          <summary>Marcadores que se pueden usar</summary>
          <table className="tabla tabla-compacta">
            <tbody>
              {datos.marcadores.map(([k, d]) => (
                <tr key={k}>
                  <td>
                    <code>{`{${k}}`}</code>
                  </td>
                  <td>{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <button className="btn-primary" onClick={guardar} disabled={guardando || !cambiado}>
          {guardando ? "Guardando..." : "Guardar contrato"}
        </button>{" "}
        <span className="dato-sec">{datos.actualizadoEn ? `Ultima version: ${fechaHora(datos.actualizadoEn)}` : ""}</span>
        {aviso && <div className="dato-sec">{aviso}</div>}
      </div>
    </div>
  );
}

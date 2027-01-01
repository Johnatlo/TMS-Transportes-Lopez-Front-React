/**
 * Botones para abrir la remision y la factura de un viaje (links al Drive
 * dedicado que se llena a diario; se escriben en el viaje del Cuadro pagos).
 * Van en todas las listas de viajes. Sin link, el boton se ve apagado y dice
 * que aun no se ha subido. El sistema no guarda los archivos: solo el link.
 * Con `cuadroViajeId`, ademas un boton "Cuadro pagos" que abre la ventana del
 * viaje (la misma del Cuadro pagos) encima de la pantalla actual: se revisa o
 * corrige y al cerrarla se sigue donde se estaba.
 */
import { lazy, Suspense, useState } from "react";

// La ventana del viaje se carga solo cuando se abre (es grande).
const DetalleCuadro = lazy(() => import("../paginas/cobros/cuadro/DetalleCuadro"));

/** Links de un viaje: uno o varios (un viaje del RNDC con varias remesas puede tener varios, separados por espacio). */
type Links = string | null | undefined;

/** Separa los links (vienen uno o varios separados por espacio). */
const lista = (l: Links) =>
  String(l ?? "")
    .split(/\s+/)
    .filter((x) => /^https?:\/\//i.test(x));

/** Un boton por link (o uno apagado si no hay). */
function Boton({ links, nombre }: { links: Links; nombre: string }) {
  const urls = lista(links);
  if (!urls.length)
    return (
      <span className="link-viaje apagado" title={`Aun no se ha subido el link de la ${nombre.toLowerCase()} (se pone en el viaje del Cuadro pagos)`}>
        {nombre}
      </span>
    );
  return (
    <>
      {urls.map((u, i) => (
        <a
          key={u}
          className="link-viaje"
          href={u}
          target="_blank"
          rel="noreferrer"
          title={`Abrir la ${nombre.toLowerCase()} en otra pestana`}
          onClick={(e) => e.stopPropagation()}
        >
          {nombre}
          {urls.length > 1 ? ` ${i + 1}` : ""}
        </a>
      ))}
    </>
  );
}

/** Botones "Remision" y "Factura" de un viaje (y "Cuadro pagos" si se da su id). */
export default function LinksViaje({
  remisionUrl,
  facturaUrl,
  cuadroViajeId,
  alCambiar,
}: {
  remisionUrl: Links;
  facturaUrl: Links;
  /** El viaje en el Cuadro pagos: agrega el boton que abre su ventana. */
  cuadroViajeId?: number | null;
  /** Se llama al cerrar la ventana del viaje si se cambio algo (para recargar la pantalla de atras). */
  alCambiar?: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [cambiado, setCambiado] = useState(false);
  return (
    <span className="links-viaje">
      <Boton links={remisionUrl} nombre="Remision" />
      <Boton links={facturaUrl} nombre="Factura" />
      {cuadroViajeId ? (
        <button
          type="button"
          className="link-viaje"
          title="Ver este viaje del Cuadro pagos sin salir de aqui"
          onClick={(e) => {
            e.stopPropagation();
            setAbierto(true);
          }}
        >
          Cuadro pagos
        </button>
      ) : null}
      {abierto && cuadroViajeId ? (
        <Suspense fallback={null}>
          <span onClick={(e) => e.stopPropagation()}>
            <DetalleCuadro
              id={cuadroViajeId}
              alCambiar={() => setCambiado(true)}
              alCerrar={() => {
                setAbierto(false);
                if (cambiado) alCambiar?.();
                setCambiado(false);
              }}
            />
          </span>
        </Suspense>
      ) : null}
    </span>
  );
}

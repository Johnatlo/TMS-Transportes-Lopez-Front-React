/**
 * Ventana modal comun: se cierra con la X o Escape (no con clic fuera), se
 * puede maximizar o cambiar de tamano, y puede mostrar pasos de un asistente.
 */
import type { ReactNode } from "react";
import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Ventana modal. Equivale a modal.component de Angular y reutiliza sus mismas
 * clases de CSS (.modal-overlay, .modal-card, .stepper-header).
 *
 * `pasos` dibuja el indicador del asistente cuando la ventana tiene varios
 * pasos; si se omite, la ventana es simple.
 *
 * Solo se cierra con la X o con Escape: un clic fuera no la cierra, para no
 * perder lo escrito. Se puede maximizar con el boton de la cabecera o cambiar
 * de tamano arrastrando la esquina inferior derecha.
 */
export default function Modal({
  titulo,
  ancho = "normal",
  pasos,
  pasoActual = 0,
  children,
  pie,
  alCerrar,
}: {
  titulo: string;
  /**
   * normal y wide crecen con el contenido. pantalla ocupa casi toda la
   * pantalla y su contenido no se desplaza entero: una tabla .tabla-envio
   * toma el alto que sobra y se desplaza sola, asi su barra lateral queda
   * siempre a la vista.
   */
  ancho?: "normal" | "wide" | "pantalla";
  pasos?: string[];
  pasoActual?: number;
  children: ReactNode;
  pie?: ReactNode;
  alCerrar: () => void;
}) {
  const [maximizada, setMaximizada] = useState(false);

  const capa = useRef<HTMLDivElement>(null);
  // Escape cierra la ventana: en el despacho nocturno se agradece no tener que
  // buscar el boton con el mouse. Con varias abiertas (una encima de otra),
  // solo la de arriba: la de abajo no pierde lo que se estaba escribiendo.
  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const abiertas = document.querySelectorAll(".modal-overlay");
      if (abiertas[abiertas.length - 1] === capa.current) alCerrar();
    };
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [alCerrar]);

  // Se dibuja directo en la pagina (no dentro de la tabla o el panel que la abre): asi
  // ocupa la pantalla aunque quien la abre tenga animacion o desplazamiento propio.
  return createPortal(
    <div className="modal-overlay" ref={capa}>
      <div className={`modal-card ${ancho === "normal" ? "" : ancho} ${maximizada ? "maximizada" : ""}`}>
        <div className="modal-header">
          <h2>{titulo}</h2>
          <div className="modal-botones">
            <button
              className="modal-close"
              onClick={() => setMaximizada((m) => !m)}
              aria-label={maximizada ? "Restaurar tamano" : "Maximizar"}
              title={maximizada ? "Restaurar tamano" : "Maximizar"}
            >
              {maximizada ? "🗗" : "🗖"}
            </button>
            <button className="modal-close" onClick={alCerrar} aria-label="Cerrar" title="Cerrar">
              ×
            </button>
          </div>
        </div>

        {pasos && pasos.length > 1 && (
          <div className="stepper-header">
            {pasos.map((p, i) => (
              <Fragment key={p}>
                <div className={i === pasoActual ? "stepper-step active" : i < pasoActual ? "stepper-step done" : "stepper-step"}>
                  <span className="dot">{i < pasoActual ? "✓" : i + 1}</span>
                  <span>{p}</span>
                </div>
                {i < pasos.length - 1 && <div className="stepper-line" />}
              </Fragment>
            ))}
          </div>
        )}

        <div className="modal-body">{children}</div>

        {pie && <div className="modal-footer">{pie}</div>}
      </div>
    </div>,
    document.body,
  );
}

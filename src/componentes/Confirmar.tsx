/**
 * Confirmacion con el estilo de SOFI, en lugar de window.confirm (que sale
 * gris, distinta en cada navegador y sin el estilo de la aplicacion).
 *
 * confirmar(mensaje) abre la ventana y devuelve una promesa: true con el boton
 * principal, false con "Cancelar", la X o Escape. El boton principal dice el
 * verbo de la pregunta ("¿Borrar el prestamo?" -> "Borrar") y sale en rojo si
 * borra, anula o quita algo. Enter acepta. <VentanaConfirmacion /> va una sola
 * vez (main.tsx); sin ella (pruebas) se usa window.confirm.
 */
import { useEffect, useRef, useState } from "react";
import Modal from "./Modal";

/** Una confirmacion pendiente. */
interface Pedido {
  mensaje: string;
  titulo: string;
  boton: string;
  peligro: boolean;
  responder: (si: boolean) => void;
}

/** La ventana montada (null mientras no lo este). */
let abrir: ((p: Pedido) => void) | null = null;

/** Verbos que borran o deshacen algo: el boton sale en rojo. */
const PELIGRO = /^(borrar|anular|eliminar|quitar|deshacer|restablecer|separar|terminar|reemplazar)/i;

/**
 * El texto del boton: el primer verbo en infinitivo de la pregunta
 * ("¿Anular la factura...?" -> "Anular"); si no hay, "Aceptar".
 */
export function botonDe(mensaje: string): string {
  const pregunta = mensaje.includes("¿") ? mensaje.slice(mensaje.indexOf("¿") + 1) : "";
  const verbo = /^([A-Za-zÁÉÍÓÚáéíóúñÑ]+?(?:ar|er|ir))\b/.exec(pregunta.trim())?.[1];
  return verbo ? verbo.charAt(0).toUpperCase() + verbo.slice(1).toLowerCase() : "Aceptar";
}

/** Pide confirmacion: true si acepta, false si cancela o cierra. */
export function confirmar(mensaje: string, opciones: { titulo?: string; boton?: string; peligro?: boolean } = {}): Promise<boolean> {
  if (!abrir) return Promise.resolve(window.confirm(mensaje));
  const boton = opciones.boton ?? botonDe(mensaje);
  const peligro = opciones.peligro ?? PELIGRO.test(boton);
  return new Promise((responder) => abrir?.({ mensaje, titulo: opciones.titulo ?? "Confirmar", boton, peligro, responder }));
}

/** La ventana de las confirmaciones (una a la vez, en orden). */
export function VentanaConfirmacion() {
  const [cola, setCola] = useState<Pedido[]>([]);
  const aceptar = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    abrir = (p) => setCola((c) => [...c, p]);
    return () => {
      abrir = null;
    };
  }, []);
  const actual = cola[0];
  // El boton principal queda listo: Enter acepta.
  useEffect(() => aceptar.current?.focus(), [actual]);
  if (!actual) return null;
  const responder = (si: boolean) => {
    actual.responder(si);
    setCola((c) => c.slice(1));
  };
  return (
    <Modal
      titulo={actual.titulo}
      alCerrar={() => responder(false)}
      pie={
        <>
          <button className="btn-secondary" onClick={() => responder(false)}>
            Cancelar
          </button>
          <button ref={aceptar} className={actual.peligro ? "btn-danger" : "btn-primary"} onClick={() => responder(true)}>
            {actual.boton}
          </button>
        </>
      }
    >
      <p className="confirmacion-texto">{actual.mensaje}</p>
    </Modal>
  );
}

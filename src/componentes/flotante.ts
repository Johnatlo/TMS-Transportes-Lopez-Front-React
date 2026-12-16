/**
 * Listas y menus que se abren desde un boton de una tabla (Columnas, Filtros,
 * Mas) van directo en la pagina (createPortal a document.body), no dentro de
 * la tabla: el panel de la tabla recorta lo que se sale (overflow: clip) y,
 * con una sola fila, el menu quedaba cortado. Este gancho los pone pegados a
 * su boton, con posicion fija en la ventana, y los sigue al desplazar.
 */
import { useLayoutEffect, useState } from "react";
import type { CSSProperties, RefObject } from "react";

/** Capa de los menus flotantes: encima de las ventanas (100) y del panel de filtros (110). */
export const CAPA_FLOTANTE = 120;

/**
 * Donde va el menu: debajo del boton, alineado a su borde derecho (o al
 * izquierdo si se pide o si a la izquierda no cabe), y con alto maximo hasta
 * el fondo de la ventana (lo demas se desplaza dentro del menu).
 */
export function posicionFlotante(
  r: { top: number; bottom: number; left: number; right: number },
  ventana: { ancho: number; alto: number },
  alinear: "izquierda" | "derecha",
  separacion = 6,
  anchoMinimo = 260,
): CSSProperties {
  const top = r.bottom + separacion;
  const aLaIzquierda = alinear === "izquierda" || r.right < anchoMinimo + 8;
  return {
    position: "fixed",
    top,
    ...(aLaIzquierda ? { left: Math.max(8, r.left), right: "auto" } : { right: Math.max(8, ventana.ancho - r.right), left: "auto" }),
    maxHeight: Math.max(160, ventana.alto - top - 12),
    overflowY: "auto",
    zIndex: CAPA_FLOTANTE,
  };
}

/** La posicion del menu mientras esta abierto; se recalcula al desplazar o cambiar el tamano de la ventana. */
export function usePosicionFlotante(ancla: RefObject<HTMLElement | null>, abierto: boolean, alinear: "izquierda" | "derecha" = "derecha"): CSSProperties {
  const [estilo, setEstilo] = useState<CSSProperties>({ position: "fixed", visibility: "hidden" });
  useLayoutEffect(() => {
    if (!abierto) return;
    const ubicar = () => {
      const el = ancla.current;
      if (el) setEstilo(posicionFlotante(el.getBoundingClientRect(), { ancho: window.innerWidth, alto: window.innerHeight }, alinear));
    };
    ubicar();
    window.addEventListener("scroll", ubicar, true);
    window.addEventListener("resize", ubicar);
    return () => {
      window.removeEventListener("scroll", ubicar, true);
      window.removeEventListener("resize", ubicar);
    };
  }, [ancla, abierto, alinear]);
  return estilo;
}

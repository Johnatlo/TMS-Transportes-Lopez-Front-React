import { describe, expect, test } from "vitest";
import { CAPA_FLOTANTE, posicionFlotante } from "./flotante";

describe("menus flotantes de las tablas", () => {
  const ventana = { ancho: 1400, alto: 900 };

  test("debajo del boton, alineado a su borde derecho y encima de las ventanas", () => {
    const p = posicionFlotante({ top: 370, bottom: 406, left: 890, right: 1040 }, ventana, "derecha");
    expect(p).toMatchObject({ position: "fixed", top: 412, right: 360, left: "auto", zIndex: CAPA_FLOTANTE });
    // Llega hasta el fondo de la ventana: lo demas se desplaza dentro del menu.
    expect(p.maxHeight).toBe(900 - 412 - 12);
  });

  test("a la izquierda si se pide o si a la derecha no cabe (boton pegado al borde)", () => {
    expect(posicionFlotante({ top: 0, bottom: 40, left: 300, right: 400 }, ventana, "izquierda")).toMatchObject({ left: 300, right: "auto" });
    expect(posicionFlotante({ top: 0, bottom: 40, left: 10, right: 120 }, ventana, "derecha")).toMatchObject({ left: 10, right: "auto" });
  });

  test("abajo del todo, igual deja un alto minimo", () => {
    expect(posicionFlotante({ top: 860, bottom: 890, left: 900, right: 1000 }, ventana, "derecha").maxHeight).toBe(160);
  });
});

import { describe, expect, test } from "vitest";
import { botonDe } from "./Confirmar";

describe("texto del boton de la confirmacion", () => {
  test("toma el verbo de la pregunta", () => {
    expect(botonDe('¿Eliminar la plantilla "X"? Dejara de aparecer.')).toBe("Eliminar");
    expect(botonDe("Hay cambios sin guardar. ¿Cerrar de todas formas?")).toBe("Cerrar");
    expect(botonDe("¿Cargar 3 anticipos a sus viajes?")).toBe("Cargar");
  });
  test("sin pregunta o sin verbo claro: Aceptar", () => {
    expect(botonDe("Se reemplazan las tarifas.")).toBe("Aceptar");
    expect(botonDe("¿Ya se imprimio el manifiesto oficial?")).toBe("Aceptar");
    expect(botonDe("Ese viaje ya tiene anticipos. ¿Asignarle tambien esta vuelta?")).toBe("Aceptar");
  });
});

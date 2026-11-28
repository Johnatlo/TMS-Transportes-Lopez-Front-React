import { describe, expect, test } from "vitest";
import { cifraCorta, etiquetaVariacion } from "./FichaInicio";
import { recordatorios } from "./TarjetasSofi";
import { inicioUsable } from "./catalogoInicio";
import { primerNombre, saludoDeLaHora } from "../../componentes/Shell";
import type { PrioridadSofi } from "../../api/cliente";

describe("fichas del inicio", () => {
  test("cifras cortas para que quepan grandes", () => {
    expect(cifraCorta(634_669_761)).toEqual({ valor: "635", unidad: "M" });
    expect(cifraCorta(19_381_414)).toEqual({ valor: "19,4", unidad: "M" });
    expect(cifraCorta(2_644_019_224.483)).toEqual({ valor: "2,6", unidad: "mil M" });
    expect(cifraCorta(45_300)).toEqual({ valor: "45", unidad: "mil" });
    expect(cifraCorta(0)).toEqual({ valor: "0", unidad: "" });
  });

  test("la variacion lleva signo y flecha", () => {
    expect(etiquetaVariacion(12)).toEqual({ etiqueta: "▲ +12%", tono: "ok" });
    expect(etiquetaVariacion(-8)).toEqual({ etiqueta: "▼ -8%", tono: "alerta" });
    expect(etiquetaVariacion(null)).toBeNull();
  });

  test("Sofi cuenta en orden de prioridad y los urgentes primero en cada grupo", () => {
    const grupo = (titulo: string, items: Array<["urgente" | "atencion", string]>) => ({
      titulo,
      total: items.length,
      urgentes: items.filter(([n]) => n === "urgente").length,
      ruta: "/",
      items: items.map(([nivel, texto]) => ({ nivel, texto, ruta: "/" })),
    });
    const prioridades: PrioridadSofi[] = [
      { numero: 2, titulo: "Papeles", grupos: [grupo("Se deben", [["atencion", "b"]])] },
      {
        numero: 1,
        titulo: "Documentos",
        grupos: [
          grupo("Flota", [
            ["atencion", "a2"],
            ["urgente", "a1"],
          ]),
        ],
      },
    ];
    expect(recordatorios(prioridades).map((r) => r.item.texto)).toEqual(["a1", "a2", "b"]);
    expect(recordatorios([])).toEqual([]);
  });

  test("las tablas guardadas con el tamano viejo se encogen a ficha", () => {
    expect(inicioUsable([{ id: "tabla-por-facturar", x: 6, y: 3, w: 6, h: 7 }], "TOTAL")).toEqual([{ id: "tabla-por-facturar", x: 6, y: 3, w: 6, h: 5 }]);
    expect(inicioUsable([{ id: "sofi", x: 0, y: 6, w: 6, h: 7 }], "TOTAL")).toEqual([{ id: "sofi", x: 0, y: 6, w: 6, h: 6 }]);
  });

  test("saludo segun la hora y el primer nombre", () => {
    expect(saludoDeLaHora(8)).toBe("Buenos dias");
    expect(saludoDeLaHora(15)).toBe("Buenas tardes");
    expect(saludoDeLaHora(20)).toBe("Buenas noches");
    expect(primerNombre("MARIA fernanda lopez")).toBe("Maria");
    expect(primerNombre(undefined)).toBe("");
  });
});

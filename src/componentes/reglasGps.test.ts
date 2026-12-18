import { describe, expect, it } from "vitest";
import type { UnidadGps } from "../api/tipos";
import { filtrarGps, haceCuanto, lugarGps, placaConGuion, tarjetaGps, tiempoQuieto } from "./reglasGps";

const unidad = (extra: Partial<UnidadGps> = {}): UnidadGps => ({
  placa: "XJB207",
  vehiculoId: 1,
  flota: "LOPEZ",
  tercero: false,
  latitud: 5.12,
  longitud: -75.72,
  direccion: "Aut Conexion Pacifico 3",
  ciudad: "Viterbo",
  departamento: "Caldas",
  sentido: null,
  fechaEvento: "2026-12-18T10:33:00Z",
  evento: null,
  velocidad: 63,
  odometroKm: 260542,
  encendido: true,
  minutosMismoSitio: 0,
  estado: "MOVIMIENTO",
  leidoEn: "2026-12-18T10:34:00Z",
  viaje: null,
  ...extra,
});

describe("reglas del GPS", () => {
  const ahora = new Date("2026-12-18T10:40:00Z");

  it("hace cuanto", () => {
    expect(haceCuanto("2026-12-18T10:39:30Z", ahora)).toBe("hace menos de 1 min");
    expect(haceCuanto("2026-12-18T10:33:00Z", ahora)).toBe("hace 7 min");
    expect(haceCuanto("2026-12-18T08:30:00Z", ahora)).toBe("hace 2 h 10 min");
    expect(haceCuanto("2026-12-15T10:40:00Z", ahora)).toBe("hace 3 dias");
    expect(haceCuanto(null, ahora)).toBe("");
  });

  it("tiempo en el mismo sitio", () => {
    expect(tiempoQuieto(0)).toBe("");
    expect(tiempoQuieto(45)).toBe("45 min");
    expect(tiempoQuieto(205.4)).toBe("3 h 25 min");
  });

  it("filtros: propios, terceros, en viaje y sin reportar", () => {
    const lista = [
      unidad(),
      unidad({ placa: "SPS199", tercero: true, viaje: { id: 1, manifiesto: "7220", ruta: null, cliente: null, conductor: null } }),
      unidad({ placa: "SZX826", estado: "SIN_REPORTE" }),
    ];
    expect(filtrarGps(lista, "TODOS")).toHaveLength(3);
    expect(filtrarGps(lista, "PROPIOS").map((u) => u.placa)).toEqual(["XJB207", "SZX826"]);
    expect(filtrarGps(lista, "TERCEROS").map((u) => u.placa)).toEqual(["SPS199"]);
    expect(filtrarGps(lista, "EN_VIAJE").map((u) => u.placa)).toEqual(["SPS199"]);
    expect(filtrarGps(lista, "SIN_REPORTE").map((u) => u.placa)).toEqual(["SZX826"]);
  });

  it("placa con guion y lugar", () => {
    expect(placaConGuion("XJB207")).toBe("XJB-207");
    expect(placaConGuion("SZX826_VIDEO")).toBe("SZX826_VIDEO");
    expect(lugarGps(unidad())).toBe("Viterbo, Caldas · Aut Conexion Pacifico 3");
    expect(lugarGps(unidad({ ciudad: null, departamento: null, direccion: null }))).toBe("Sin direccion");
  });

  it("la tarjeta escapa el texto y muestra velocidad y viaje", () => {
    const t = tarjetaGps(
      unidad({ direccion: "<b>Calle</b>", viaje: { id: 1, manifiesto: "7220", ruta: "Itagui - Cali", cliente: "Aburra", conductor: null } }),
      ahora,
    );
    expect(t).toContain("XJB-207");
    expect(t).toContain("63 km/h");
    expect(t).toContain("Manifiesto 7220 · Itagui - Cali");
    expect(t).toContain("&lt;b&gt;Calle&lt;/b&gt;");
    expect(t).not.toContain("<b>Calle");
  });
});

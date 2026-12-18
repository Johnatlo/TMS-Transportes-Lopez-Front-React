import { describe, expect, it } from "vitest";
import type { UnidadGps } from "../api/tipos";
import {
  filtrarGps,
  haceCuanto,
  horaGps,
  iconoEtiqueta,
  iconoFlecha,
  lugarGps,
  lugarParada,
  placaConGuion,
  tarjetaGps,
  textoArranque,
  textoCerca,
  tiempoQuieto,
} from "./reglasGps";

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
  rumbo: 225,
  cerca: null,
  puntoSatrack: null,
  ...extra,
});

describe("iconos y sitios del GPS", () => {
  it("texto de cerca de un sitio nuestro o del punto de Satrack", () => {
    expect(textoCerca(unidad())).toBe("");
    expect(textoCerca(unidad({ cerca: { nombre: "Planta A", metros: 40, papel: "CARGUE" } }))).toBe("En Planta A (cargue)");
    expect(textoCerca(unidad({ cerca: { nombre: "Bodega B", metros: 312, papel: null } }))).toBe("A 310 m de Bodega B");
    expect(textoCerca(unidad({ cerca: { nombre: "Bodega B", metros: 1240, papel: "DESCARGUE" } }))).toBe("A 1,2 km de Bodega B (descargue)");
    expect(textoCerca(unidad({ puntoSatrack: "Patio Soacha" }))).toBe("En Patio Soacha");
  });
  it("la flecha gira con el rumbo solo en movimiento; la etiqueta escapa la placa", () => {
    expect(iconoFlecha(unidad(), false)).toContain("rotate(225 24 24)");
    expect(iconoFlecha(unidad({ estado: "DETENIDO" }), false)).not.toContain("rotate");
    expect(iconoEtiqueta(unidad(), true)).toContain("XJB-207");
    expect(iconoEtiqueta(unidad({ placa: "<b>" }), false)).not.toContain("<b>");
  });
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

describe("trayecto", () => {
  it("horas de Colombia y el arranque como ventana", () => {
    expect(horaGps("2026-12-18T18:01:00Z")).toBe("18/12 13:01");
    expect(textoArranque({ arranqueDesde: "2026-12-18T18:01:00Z", arranqueHasta: "2026-12-18T18:24:00Z" })).toBe("Arranco entre 18/12 13:01 y 13:24");
    expect(textoArranque({ arranqueDesde: "2026-12-19T04:50:00Z", arranqueHasta: "2026-12-19T05:10:00Z" })).toBe("Arranco entre 18/12 23:50 y 19/12 00:10");
    expect(textoArranque({ arranqueDesde: "2026-12-18T18:23:30Z", arranqueHasta: "2026-12-18T18:24:00Z" })).toBe("Arranco a las 18/12 13:24");
    expect(textoArranque({ arranqueDesde: "2026-12-18T18:01:00Z", arranqueHasta: null })).toBe("Sigue ahi");
  });
  it("lugar de la parada: nuestro sitio o la direccion", () => {
    expect(lugarParada({ cerca: { nombre: "Planta A", metros: 20, papel: "CARGUE" }, direccion: "Calle 1", ciudad: "Itagui" })).toBe("En Planta A (cargue)");
    expect(lugarParada({ cerca: null, direccion: "Calle 1", ciudad: "Itagui" })).toBe("Calle 1, Itagui");
    expect(lugarParada({ cerca: null, direccion: null, ciudad: null })).toBe("Sin direccion");
  });
});

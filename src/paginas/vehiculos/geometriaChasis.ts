/**
 * Vista desde abajo del camion (mantenimiento): donde va cada eje, cada
 * llanta (tambien las interiores de los ejes dobles) y cada pieza, segun la
 * configuracion RNDC ("3S3", "2S2", "3", "2"...). De aqui salen el dibujo
 * (ChasisAbajo.tsx) y las zonas que se tocan, con las mismas coordenadas.
 *
 * Coordenadas en un lienzo de ANCHO x ALTO. Visto desde abajo con el frente a
 * la izquierda, el lado del conductor (izquierdo) queda ARRIBA.
 * No depende de React: se prueba aparte (geometriaChasis.test.ts).
 */
import { ejesDe } from "./esquemaCamion";

export const ALTO = 440;

/** Tipo de eje para dibujarlo. */
export type TipoEje = "direccional" | "motriz" | "remolque";

/** Un eje en el dibujo. */
export interface EjeDibujo {
  /** 1 es el delantero; los del remolque siguen la cuenta. */
  n: number;
  x: number;
  tipo: TipoEje;
  doble: boolean;
}

/** Tramo horizontal [x0, x1]. */
export interface Tramo {
  x0: number;
  x1: number;
}

/** Donde va todo para una configuracion. */
export interface Disposicion {
  ancho: number;
  articulado: boolean;
  /** Chasis del camion o del tracto. */
  tracto: Tramo;
  /** Semirremolque (null si es rigido). */
  remolque: Tramo | null;
  /** Carroceria de estacas del camion rigido (null si es articulado). */
  carroceria: Tramo | null;
  ejes: EjeDibujo[];
  /** Centro de la quinta rueda, del king pin y de las patas del remolque. */
  quinta: number | null;
  kingPin: number | null;
  patas: number | null;
}

/** Zona que se toca en el dibujo. */
export interface ZonaAbajo {
  parte: string;
  x: number;
  y: number;
  w: number;
  h: number;
  redonda?: boolean;
}

/** Largo (diametro) y ancho de una llanta vista desde abajo. */
export const LLANTA = { largo: 66, ancho: 26 };
/** Filas de llantas (y): dobles y sencillas. Arriba = izquierda (conductor). */
export const FILAS_DOBLE = { izqAfuera: 70, izqAdentro: 100, derAdentro: 314, derAfuera: 344 };
export const FILAS_SENCILLA = { izq: 92, der: 322 };
/** Rieles del chasis (y de su borde superior), de 14 de alto. */
export const RIELES = [180, 248];

/** Reparte n ejes alrededor de un centro, separados `paso`. */
function alrededor(centro: number, n: number, paso: number): number[] {
  return Array.from({ length: n }, (_, i) => Math.round(centro + (i - (n - 1) / 2) * paso));
}

/** Arma la disposicion de una configuracion. */
export function disposicion(configuracion: string | null | undefined): Disposicion {
  const { tracto, remolque } = ejesDe(configuracion);
  const traseros = tracto - 1;
  const ejes: EjeDibujo[] = [{ n: 1, x: 100, tipo: "direccional", doble: false }];
  if (remolque > 0) {
    alrededor(350, traseros, 76).forEach((x, i) => ejes.push({ n: 2 + i, x, tipo: "motriz", doble: true }));
    const r: Tramo = { x0: 470, x1: 994 };
    for (let i = 0; i < remolque; i++) ejes.push({ n: tracto + 1 + i, x: r.x1 - 54 - (remolque - 1 - i) * 70, tipo: "remolque", doble: true });
    return {
      ancho: 1000,
      articulado: true,
      tracto: { x0: 30, x1: 460 },
      remolque: r,
      carroceria: null,
      ejes,
      quinta: 350,
      kingPin: r.x0 + 34,
      patas: r.x0 + 107,
    };
  }
  alrededor(596, traseros, 76).forEach((x, i) => ejes.push({ n: 2 + i, x, tipo: "motriz", doble: true }));
  return {
    ancho: 760,
    articulado: false,
    tracto: { x0: 30, x1: 736 },
    remolque: null,
    carroceria: { x0: 200, x1: 744 },
    ejes,
    quinta: null,
    kingPin: null,
    patas: null,
  };
}

/** Numero de la primera llanta de un eje (la izquierda de afuera), como en esquemaCamion. */
export function primeraLlanta(n: number): number {
  return n === 1 ? 1 : 3 + (n - 2) * 4;
}

/** Las zonas de todas las partes que se ven desde abajo. */
export function zonasAbajo(d: Disposicion): ZonaAbajo[] {
  const z: ZonaAbajo[] = [];
  const L = LLANTA;
  for (const e of d.ejes) {
    const x = e.x - L.largo / 2;
    const n0 = primeraLlanta(e.n);
    if (e.doble) {
      const f = FILAS_DOBLE;
      [f.izqAfuera, f.izqAdentro, f.derAdentro, f.derAfuera].forEach((y, i) => z.push({ parte: `llanta-${n0 + i}`, x, y, w: L.largo, h: L.ancho }));
    } else {
      z.push({ parte: `llanta-${n0}`, x, y: FILAS_SENCILLA.izq, w: L.largo, h: L.ancho });
      z.push({ parte: `llanta-${n0 + 1}`, x, y: FILAS_SENCILLA.der, w: L.largo, h: L.ancho });
    }
    const [fi, fd] = e.doble ? [128, 298] : [120, 306];
    z.push({ parte: `freno-${e.n}-izq`, x: e.x - 13, y: fi, w: 26, h: 14 });
    z.push({ parte: `freno-${e.n}-der`, x: e.x - 13, y: fd, w: 26, h: 14 });
    z.push({ parte: `muelle-${e.n}-izq`, x: e.x - 36, y: 164, w: 72, h: 14 });
    z.push({ parte: `muelle-${e.n}-der`, x: e.x - 36, y: 262, w: 72, h: 14 });
    z.push({ parte: `eje-${e.n}`, x: e.x - 7, y: e.doble ? 146 : 140, w: 14, h: e.tipo === "motriz" ? 48 : e.doble ? 148 : 160 });
    if (e.tipo === "motriz") z.push({ parte: `diferencial-${e.n - 1}`, x: e.x - 22, y: 196, w: 44, h: 48, redonda: true });
  }
  const motrices = d.ejes.filter((e) => e.tipo === "motriz");
  const primerMotriz = motrices[0]?.x ?? 300;
  z.push({ parte: "parachoques", x: 16, y: 110, w: 16, h: 220 });
  z.push({ parte: "luz-del-izq", x: 18, y: 112, w: 12, h: 22 });
  z.push({ parte: "luz-del-der", x: 18, y: 306, w: 12, h: 22 });
  z.push({ parte: "radiador", x: 36, y: 146, w: 18, h: 148 });
  z.push({ parte: "direccion", x: 58, y: 132, w: 26, h: 30 });
  z.push({ parte: "motor", x: 64, y: 186, w: 96, h: 68 });
  // El carter (con su tapon) va encima del motor: es donde se registra el cambio de aceite.
  z.push({ parte: "aceite", x: 78, y: 198, w: 68, h: 44 });
  z.push({ parte: "filtro-aire", x: 118, y: 126, w: 44, h: 32, redonda: true });
  z.push({ parte: "alternador", x: 132, y: 256, w: 26, h: 20 });
  z.push({ parte: "escape", x: 168, y: 282, w: 22, h: 40 });
  z.push({ parte: "embrague", x: 162, y: 196, w: 20, h: 48 });
  z.push({ parte: "transmision", x: 184, y: 198, w: 62, h: 44 });
  z.push({ parte: "cardan", x: 248, y: 212, w: primerMotriz - 22 - 248, h: 16 });
  if (motrices.length > 1)
    z.push({ parte: "cardan-intermedio", x: motrices[0].x + 22, y: 212, w: motrices[motrices.length - 1].x - motrices[0].x - 44, h: 16 });
  z.push({ parte: "baterias", x: 196, y: 126, w: 54, h: 36 });
  z.push({ parte: "tanques-aire", x: 256, y: 128, w: 40, h: 34 });
  z.push({ parte: "tanque", x: 196, y: 276, w: 84, h: 36 });
  z.push({ parte: "chasis-izq", x: d.tracto.x0 + 34, y: RIELES[0], w: 24, h: 14 });
  z.push({ parte: "chasis-der", x: d.tracto.x0 + 34, y: RIELES[1], w: 24, h: 14 });
  if (d.quinta !== null) z.push({ parte: "quinta-rueda", x: d.quinta - 13, y: 172, w: 26, h: 96 });
  const r = d.remolque ?? d.carroceria;
  if (r) {
    z.push({ parte: "plataforma", x: r.x0 + 150, y: 206, w: 140, h: 28 });
    z.push({ parte: "luz-tras-izq", x: r.x1 - 10, y: 116, w: 10, h: 24 });
    z.push({ parte: "luz-tras-der", x: r.x1 - 10, y: 300, w: 10, h: 24 });
  }
  if (d.kingPin !== null) z.push({ parte: "king-pin", x: d.kingPin - 13, y: 207, w: 26, h: 26, redonda: true });
  if (d.patas !== null) {
    z.push({ parte: "pata-izq", x: d.patas - 12, y: 136, w: 24, h: 26 });
    z.push({ parte: "pata-der", x: d.patas - 12, y: 278, w: 24, h: 26 });
  }
  return z;
}

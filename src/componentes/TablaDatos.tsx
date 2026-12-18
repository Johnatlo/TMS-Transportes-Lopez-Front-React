import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CSSProperties, ReactNode } from "react";
import { CAPA_FLOTANTE, usePosicionFlotante } from "./flotante";
import FiltrosTabla from "./FiltrosTabla";
import MenuMas from "./MenuMas";
import type { ValoresFiltro } from "./FiltrosTabla";
import { mesDeFecha } from "./mesDeFecha";

/**
 * Tabla de listados del sistema (ver GUIA-UI.md, "Tablas").
 *
 * Arriba: pestanas de estado con su contador, buscador, boton de filtros y
 * exportar. En el encabezado se ordena al hacer clic. Abajo, paginas de 50.
 *
 * Cada columna dice como pintarse (`celda`) y, aparte, su valor en texto
 * plano (`valor`): con ese se busca, se ordena, se filtra y se exporta, asi
 * que lo que se ve y lo que se compara pueden ser distintos (un monto con
 * formato se ordena por su numero).
 */
export interface Columna<T> {
  id: string;
  titulo: string;
  celda: (fila: T) => ReactNode;
  /** Valor para buscar, ordenar, filtrar y exportar. Sin el, la columna no participa. */
  valor?: (fila: T) => string | number | null | undefined;
  /**
   * Texto que tambien encuentra la fila al buscar, aunque no sea el `valor`
   * (por ejemplo la placa que va debajo del nombre del tercero).
   */
  buscar?: (fila: T) => string | null | undefined;
  /** Ofrece un filtro con los valores distintos de la columna. */
  filtrable?: boolean;
  alinear?: "derecha";
  /** Clase de la celda (por ejemplo para la vista de tarjetas en el celular). */
  claseCelda?: string | ((fila: T) => string);
  /** Titulo del dato en la vista de tarjetas. null = sin titulo. Por defecto, `titulo`. */
  etiquetaMovil?: string | null;
  /**
   * Si la tabla no cabe en el ancho, las columnas se ocultan solas (y se ven en
   * el panel de la fila). 0 = nunca se oculta; mayor = se oculta antes. Sin
   * darla: la(s) primera(s) columna(s), el estado, los documentos (remision,
   * factura, soportes) y los botones nunca se ocultan; las demas, de derecha a
   * izquierda. Con 50 o mas tampoco se muestra en las tarjetas del celular.
   */
  prioridad?: number;
  /** Suma la columna (lo filtrado) en la barra de abajo: "pesos" con $, "numero" sin. */
  sumar?: "pesos" | "numero";
}

/** Filtro que no tiene columna en la tabla (por ejemplo el mes, si ya se ve la fecha). */
export interface FiltroSinColumna<T> {
  id: string;
  titulo: string;
  valor: (fila: T) => string;
}

export interface PestanaTabla<T> {
  id: string;
  etiqueta: string;
  incluye: (fila: T) => boolean;
}

/** La pestana "Todos"/"Todas" (sin filtrar), si la tabla la tiene. */
const esTodas = (id: string) => id === "todos" || id === "todas";

/** Opciones de "Filas por pagina"; la primera es la de siempre. */
export const OPCIONES_POR_PAGINA = [15, 25, 50, 100];

/**
 * Filas por pagina que eligio el usuario (la misma para todas las tablas). Es
 * solo comodidad del navegador: si no se puede leer, 15.
 */
export function usarFilasPorPagina(): [number, (n: number) => void] {
  const [n, setN] = useState(() => {
    try {
      const v = Number(localStorage.getItem("filasPorPagina"));
      return OPCIONES_POR_PAGINA.includes(v) ? v : OPCIONES_POR_PAGINA[0];
    } catch {
      return OPCIONES_POR_PAGINA[0];
    }
  });
  const cambiar = (v: number) => {
    setN(v);
    try {
      localStorage.setItem("filasPorPagina", String(v));
    } catch {
      // Sin almacenamiento solo se pierde la preferencia.
    }
  };
  return [n, cambiar];
}

/** Valor de una celda como texto (null y undefined -> ""). */
const texto = (v: unknown) => (v === null || v === undefined ? "" : String(v));
/** Texto sin tildes y en minuscula, para buscar sin importar acentos ni mayusculas. */
const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/**
 * true si el texto contiene lo buscado (ya pasado por sinTildes). Tambien sin
 * guiones de ningun lado: "SPS-199" encuentra "SPS199" y al reves.
 */
export const contieneBusqueda = (texto: string, q: string) => {
  const t = sinTildes(texto);
  return t.includes(q) || t.replace(/-/g, "").includes(q.replace(/-/g, ""));
};

/** Columna que nunca se oculta sola (ver Columna.prioridad). */
export function esEsencial<T>(c: Columna<T>, i: number, fijas: number): boolean {
  if (c.prioridad !== undefined) return c.prioridad === 0;
  const doc = /^(estado|remisi[oó]n|factura|soportes?|documentos?|links?|acciones?|cruce)$/i;
  return i < Math.max(1, fijas) || !c.titulo.trim() || doc.test(c.id) || doc.test(c.titulo.trim());
}

/** Orden en que se ocultan las columnas cuando la tabla no cabe: primero la de mayor prioridad (sin darla, la de mas a la derecha). */
export function ordenParaOcultar<T>(columnas: Columna<T>[], fijas: number): string[] {
  return columnas
    .map((c, i) => ({ c, i }))
    .filter(({ c, i }) => !esEsencial(c, i, fijas))
    .sort((a, b) => (b.c.prioridad ?? b.i) - (a.c.prioridad ?? a.i) || b.i - a.i)
    .map(({ c }) => c.id);
}

/** Suma de una columna en las filas dadas (solo valores numericos). */
export function sumaColumna<T>(filas: T[], c: Columna<T>): number {
  return filas.reduce((s, f) => {
    const v = c.valor?.(f);
    return typeof v === "number" && Number.isFinite(v) ? s + v : s;
  }, 0);
}

/** Total con formato: "$1.234.567" (pesos) o "1.234,5" (numero). */
export const formatoTotal = (n: number, tipo: "pesos" | "numero") =>
  tipo === "pesos" ? `$${Math.round(n).toLocaleString("es-CO")}` : n.toLocaleString("es-CO", { maximumFractionDigits: 2 });

/** Altura de las filas que eligio el usuario (la misma para todas las tablas). Solo comodidad del navegador. */
function usarDensidad(): ["comoda" | "compacta", (d: "comoda" | "compacta") => void] {
  const [d, setD] = useState<"comoda" | "compacta">(() => {
    try {
      return localStorage.getItem("densidadTablas") === "compacta" ? "compacta" : "comoda";
    } catch {
      return "comoda";
    }
  });
  const cambiar = (v: "comoda" | "compacta") => {
    setD(v);
    try {
      localStorage.setItem("densidadTablas", v);
    } catch {
      // Sin almacenamiento solo se pierde la preferencia.
    }
  };
  return [d, cambiar];
}

/** Columnas que el usuario oculto en esta tabla (se recuerdan en el navegador, por tabla). */
function usarColumnasOcultas(clave: string): [Set<string>, (s: Set<string>) => void] {
  const [s, setS] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(`tablaColumnas:${clave}`) ?? "[]"));
    } catch {
      return new Set();
    }
  });
  const cambiar = (v: Set<string>) => {
    setS(v);
    try {
      localStorage.setItem(`tablaColumnas:${clave}`, JSON.stringify([...v]));
    } catch {
      // Sin almacenamiento solo se pierde la preferencia.
    }
  };
  return [s, cambiar];
}

/** true en el computador (en el celular las filas son tarjetas: ahi no se oculta nada). */
const esComputador = () => typeof window.matchMedia !== "function" || window.matchMedia("(min-width: 821px)").matches;

/**
 * Tabla de listados con pestanas, busqueda, filtros, orden, exportacion y paginas.
 *
 * Como funciona (en este orden, con useMemo para no recalcular de mas):
 * 1. Pestanas: filtra por la pestana activa y cuenta las filas de cada una.
 * 2. Busqueda: compara el texto sin tildes contra el 'valor' de cada columna.
 * 3. Filtros: un desplegable por columna 'filtrable' con sus valores reales.
 * 4. Orden: clic en el encabezado (ascendente, descendente, sin orden).
 * 5. Paginas de 15 filas (o las que se elijan en "Filas por pagina"); al
 *    cambiar busqueda, filtros u orden vuelve a la primera.
 * La tabla no tiene scroll vertical propio: crece con la pagina (una sola
 * barra). Los textos largos se cortan con "..." y se leen completos al pasar
 * el mouse (title con el valor de la columna).
 * 6. Cabe en el ancho: si no, se ocultan solas las columnas menos importantes
 *    (ver ordenParaOcultar; el estado, los documentos y los botones nunca) y
 *    se ven en el panel de la fila (clic en la fila, o el boton "..." si la
 *    fila ya abre otra cosa). "Columnas" deja elegir que ver (se recuerda).
 * 7. El encabezado queda fijo arriba y la barra de abajo (paginas, totales de
 *    las columnas que suman, Comoda / Compacta) fija abajo, al desplazar.
 * 8. Los filtros puestos se ven encima de la tabla, cada uno con su X.
 * Exportar descarga un Excel organizado (ver excelTabla.ts: encabezado azul,
 * pesos, fechas y totales) con todo lo filtrado, no solo la pagina visible.
 */
export default function TablaDatos<T>({
  filas,
  columnas,
  clave,
  pestanas,
  pestanaInicial,
  nombreArchivo,
  placeholderBusqueda = "Buscar...",
  acciones,
  vacio = "Sin resultados.",
  claseTabla = "",
  alClicFila,
  claseFila,
  columnasFijas = 1,
  detalle,
  busquedaInicial,
  alExportar,
  filtrosSinColumna,
  fechaMes,
  alFiltrar,
}: {
  filas: T[];
  columnas: Columna<T>[];
  clave: (fila: T) => string | number;
  pestanas?: PestanaTabla<T>[];
  pestanaInicial?: string;
  /** Si se da, aparece "Exportar" y descarga un Excel con lo filtrado (este es el nombre del archivo). */
  nombreArchivo?: string;
  placeholderBusqueda?: string;
  /** Botones propios de la pantalla, a la derecha de la barra (ej. "+"). */
  acciones?: ReactNode;
  vacio?: string;
  claseTabla?: string;
  alClicFila?: (fila: T) => void;
  /** Clase extra de cada fila (ej. pintar de verde las que ya estan pagadas). */
  claseFila?: (fila: T) => string | undefined;
  /**
   * Columnas de la izquierda que se quedan quietas al desplazar la tabla de
   * lado (como "inmovilizar" en Excel), para no perder de que fila se trata.
   */
  columnasFijas?: number;
  /**
   * Si se da, clic en la fila la despliega: debajo aparece lo que devuelve
   * (otro clic la recoge). Varias filas pueden quedar abiertas.
   */
  detalle?: (fila: T) => ReactNode;
  /** Texto con que arranca el buscador (por ejemplo, el cliente de una alerta). */
  busquedaInicial?: string;
  /**
   * Exportar propio (un Excel con su formato) en vez del generico: recibe las filas
   * que quedan con la pestana, la busqueda y los filtros puestos.
   */
  alExportar?: (filas: T[]) => void;
  /** Filtros que no tienen columna visible (van con los de las columnas filtrables). */
  filtrosSinColumna?: FiltroSinColumna<T>[];
  /**
   * Fecha de cada fila para el filtro "Mes". Sin darla, se usa la columna
   * "fecha" si la tabla la tiene; si la tabla ya tiene columna "mes", no se agrega.
   */
  fechaMes?: (fila: T) => string | null | undefined;
  /** Se llama con las filas que quedan con la pestana, los filtros y la busqueda (para sumar lo filtrado afuera). */
  alFiltrar?: (filas: T[]) => void;
}) {
  const [porPagina, setPorPagina] = usarFilasPorPagina();
  const tabla = useRef<HTMLTableElement>(null);
  /** Donde empieza cada columna fija (px desde la izquierda). */
  const [izquierdas, setIzquierdas] = useState<number[]>([]);
  // Arranca sin filtrar (en "Todos") salvo que la pantalla pida otra pestana.
  const [pestana, setPestana] = useState(pestanaInicial ?? pestanas?.find((p) => esTodas(p.id))?.id ?? pestanas?.[0]?.id ?? "");
  const [busqueda, setBusqueda] = useState(busquedaInicial ?? "");
  const [verFiltros, setVerFiltros] = useState(false);
  /** Valores elegidos en cada filtro (seleccion multiple; vacio = todos). */
  const [filtros, setFiltros] = useState<ValoresFiltro>({});
  const [orden, setOrden] = useState<{ id: string; asc: boolean } | null>(null);
  const [pagina, setPagina] = useState(0);
  /** Filas desplegadas (por su clave). */
  const [abiertas, setAbiertas] = useState<Set<string | number>>(new Set());
  const alternar = (k: string | number) =>
    setAbiertas((a) => {
      const n = new Set(a);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  // Cualquier cambio de criterio vuelve a la primera pagina.
  useEffect(() => setPagina(0), [pestana, busqueda, filtros, orden, porPagina]);

  const [densidad, setDensidad] = usarDensidad();
  /** Columnas que el usuario oculto ("Columnas"), y las que se ocultaron solas porque no cabian. */
  const [ocultasUsuario, setOcultasUsuario] = usarColumnasOcultas(nombreArchivo ?? columnas.map((c) => c.id).join(","));
  const [ocultasAuto, setOcultasAuto] = useState<string[]>([]);
  /** Aun ocultando todo lo que se puede, la tabla no cabe: se desplaza de lado dentro de su recuadro. */
  const [desborda, setDesborda] = useState(false);
  const [verColumnas, setVerColumnas] = useState(false);
  const botonColumnas = useRef<HTMLDivElement>(null);
  const posicionColumnas = usePosicionFlotante(botonColumnas, verColumnas);
  /** Fila abierta en el panel de la derecha (con todas sus columnas, tambien las ocultas). */
  const [filaPanel, setFilaPanel] = useState<T | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const cols = columnas.filter((c) => !ocultasUsuario.has(c.id) && !ocultasAuto.includes(c.id));
  const hayOcultas = cols.length < columnas.length;

  // Que la tabla quepa en el ancho: si es mas ancha que su recuadro, se oculta
  // la siguiente columna (ver ordenParaOcultar) y se vuelve a medir. Al cambiar
  // el ancho de la ventana se empieza de nuevo (puede caber mas).
  useLayoutEffect(() => {
    const t = tabla.current;
    const c = caja.current;
    if (!t || !c) return;
    if (!esComputador()) {
      if (ocultasAuto.length) setOcultasAuto([]);
      if (desborda) setDesborda(false);
      return;
    }
    if (t.offsetWidth > c.clientWidth + 1) {
      const siguiente = ordenParaOcultar(columnas, columnasFijas).find((id) => !ocultasAuto.includes(id) && !ocultasUsuario.has(id));
      if (siguiente) setOcultasAuto([...ocultasAuto, siguiente]);
      else if (!desborda) setDesborda(true);
    } else if (desborda && t.offsetWidth <= c.clientWidth) setDesborda(false);
  });
  // Se mide el recuadro de afuera (no el que se desplaza): la barra de lado que
  // sale al desbordar le quita ancho al de adentro y volvia a empezar sin fin.
  useEffect(() => {
    const c = caja.current?.parentElement;
    if (!c) return;
    let ancho = c.clientWidth;

    const observador = new ResizeObserver(() => {
      if (Math.abs(c.clientWidth - ancho) < 2) return;
      ancho = c.clientWidth;
      setOcultasAuto([]);
      setDesborda(false);
    });
    observador.observe(c);
    return () => observador.disconnect();
  }, []);

  const conValor = columnas.filter((c) => c.valor);
  const conBuscar = columnas.filter((c) => c.buscar);
  // Filtro "Mes" en todas las tablas con fecha (sin mostrar la columna).
  const fechaParaMes = fechaMes ?? columnas.find((c) => c.id === "fecha" && c.valor)?.valor;
  const yaHayMes = columnas.some((c) => c.id === "mes") || !!filtrosSinColumna?.some((f) => f.id === "mes");
  const filtrables: FiltroSinColumna<T>[] = [
    ...columnas.filter((c) => c.filtrable && c.valor).map((c) => ({ id: c.id, titulo: c.titulo, valor: (f: T) => texto(c.valor!(f)) })),
    ...(filtrosSinColumna ?? []),
    ...(fechaParaMes && !yaHayMes ? [{ id: "mes", titulo: "Mes", valor: (f: T) => mesDeFecha(fechaParaMes(f)) }] : []),
  ];
  const filtrosActivos = Object.values(filtros).filter((v) => v?.length).length;

  /** Filas de cada pestana, para los contadores. */
  const porPestana = useMemo(() => {
    const m = new Map<string, T[]>();
    for (const p of pestanas ?? []) m.set(p.id, filas.filter(p.incluye));
    return m;
  }, [filas, pestanas]);

  const base = pestanas ? (porPestana.get(pestana) ?? filas) : filas;

  /** Valores distintos de cada columna filtrable (dentro de la pestana actual). */
  const opcionesFiltro = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const c of filtrables) {
      const set = new Set(base.map((f) => texto(c.valor(f))).filter(Boolean));
      m.set(
        c.id,
        [...set].sort((a, b) => a.localeCompare(b, "es")),
      );
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, columnas, filtrosSinColumna]);

  /** Si la fila tiene el texto buscado (q ya sin tildes) en algun valor o texto de busqueda. */
  const coincide = (f: T, q: string) =>
    conValor.some((c) => contieneBusqueda(texto(c.valor!(f)), q)) || conBuscar.some((c) => contieneBusqueda(texto(c.buscar!(f)), q));

  /** Si la fila pasa los filtros puestos. */
  const pasaFiltros = (f: T) =>
    Object.entries(filtros).every(([id, v]) => {
      if (!v?.length) return true;
      const filtro = filtrables.find((c) => c.id === id);
      return filtro ? v.includes(texto(filtro.valor(f))) : true;
    });

  const visibles = useMemo(() => {
    const q = sinTildes(busqueda.trim());
    let r = base.filter(pasaFiltros);
    if (q) r = r.filter((f) => coincide(f, q));
    if (orden) {
      const col = columnas.find((c) => c.id === orden.id);
      if (col?.valor) {
        r = [...r].sort((a, b) => {
          const va = col.valor!(a);
          const vb = col.valor!(b);
          const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : texto(va).localeCompare(texto(vb), "es", { numeric: true });
          return orden.asc ? cmp : -cmp;
        });
      }
    }
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, busqueda, filtros, orden, columnas, filtrosSinColumna]);

  // Busqueda sin resultados en esta pestana: en cuales otras si hay (por ejemplo una factura ya pagada buscada en "Por pagar").
  const enOtrasPestanas = useMemo(() => {
    const q = sinTildes(busqueda.trim());
    if (!q || visibles.length || !pestanas) return [];
    return pestanas
      .filter((p) => p.id !== pestana)
      .map((p) => ({ id: p.id, etiqueta: p.etiqueta, cuantas: (porPestana.get(p.id) ?? []).filter((f) => pasaFiltros(f) && coincide(f, q)).length }))
      .filter((p) => p.cuantas > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibles, busqueda, pestana, porPestana, filtros]);

  // Quien usa la tabla puede sumar lo filtrado (p. ej. el total de los gastos que se ven).
  useEffect(() => {
    alFiltrar?.(visibles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibles]);

  const paginas = Math.max(1, Math.ceil(visibles.length / porPagina));
  const paginaActual = Math.min(pagina, paginas - 1);
  const desde = paginaActual * porPagina;
  const enPagina = visibles.slice(desde, desde + porPagina);

  function ordenarPor(c: Columna<T>) {
    if (!c.valor) return;
    setOrden((o) => (o?.id !== c.id ? { id: c.id, asc: true } : o.asc ? { id: c.id, asc: false } : null));
  }

  /** Descarga en Excel las filas que quedan (pestana, busqueda, filtros y orden), con las columnas que tienen valor. */
  async function exportar() {
    try {
      const { descargarTabla } = await import("./excelTabla");
      const columnasExcel = conValor
        .filter((c) => c.titulo.trim())
        .map((c) => ({ titulo: c.titulo, derecha: c.alinear === "derecha", valores: visibles.map((f) => c.valor!(f)) }));
      await descargarTabla(columnasExcel, nombreArchivo ?? "Datos", nombreArchivo ?? "datos");
    } catch (exc) {
      window.alert(exc instanceof Error ? `No se pudo armar el Excel: ${exc.message}` : "No se pudo armar el Excel.");
    }
  }

  // Columnas fijas: cada una empieza donde termina la anterior. Se mide al
  // pintar y cuando la tabla cambia de tamano (otra pagina, otra pestana).
  useLayoutEffect(() => {
    const t = tabla.current;
    if (!t || columnasFijas <= 0) return;
    const medir = () => {
      // Suma de anchos (no offsetLeft: las celdas fijas ya movidas lo cambian).
      const anchos = [...t.querySelectorAll<HTMLTableCellElement>("thead th")].slice(0, columnasFijas).map((th) => th.offsetWidth);
      const nuevas = anchos.map((_, i) => anchos.slice(0, i).reduce((s, a) => s + a, 0));
      setIzquierdas((previas) => (previas.join() === nuevas.join() ? previas : nuevas));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(t);
    return () => observador.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columnasFijas, columnas, cols.length]);

  /** Totales de las columnas que suman (todo lo filtrado, no solo la pagina). */
  const totales = columnas
    .filter((c) => c.sumar && c.valor)
    .map((c) => ({ id: c.id, titulo: c.titulo, texto: formatoTotal(sumaColumna(visibles, c), c.sumar!) }));
  /** Filtros puestos, para mostrarlos encima de la tabla (con su X). */
  const chipsFiltros = Object.entries(filtros)
    .filter(([, v]) => v?.length)
    .map(([id, v]) => ({ id, titulo: filtrables.find((c) => c.id === id)?.titulo ?? id, valores: v }));
  /** Clic en la fila: lo de la pantalla; si no tiene nada y hay columnas ocultas, el panel con la fila completa. */
  const alClic = (f: T, k: string | number) => (detalle ? alternar(k) : alClicFila ? alClicFila(f) : hayOcultas ? setFilaPanel(f) : undefined);

  /** Clase y posicion de la columna i si es fija (la ultima lleva la sombra). */
  const fija = (i: number) =>
    i < columnasFijas && izquierdas[i] !== undefined
      ? { clase: i === columnasFijas - 1 ? "col-fija col-fija-ultima" : "col-fija", estilo: { left: izquierdas[i] } }
      : { clase: "", estilo: undefined };

  // Prioridad 50 o mas: en el celular (tarjetas) no se muestra; se ve al abrir la fila.
  const clase = (c: Columna<T>, f: T) =>
    [
      typeof c.claseCelda === "function" ? c.claseCelda(f) : c.claseCelda,
      c.alinear === "derecha" ? "num" : "",
      (c.prioridad ?? 0) >= 50 ? "opcional-movil" : "",
    ]
      .filter(Boolean)
      .join(" ");

  return (
    <div className="tabla-datos">
      <div className="tabla-barra">
        {pestanas && (
          <div className="tabla-pestanas">
            {/* Todas las pestanas van dentro de "Filtros": la barra queda limpia y
                el boton dice cual esta puesta (solo "Filtros" si es "Todos"). */}
            <MenuMas
              clase=""
              alinear="izquierda"
              activo={!esTodas(pestana)}
              etiqueta={
                esTodas(pestana) ? (
                  "Filtros"
                ) : (
                  <>
                    {pestanas.find((p) => p.id === pestana)?.etiqueta}
                    <span className="contador">{porPestana.get(pestana)?.length ?? 0}</span>
                  </>
                )
              }
              opciones={pestanas.map((p) => ({
                etiqueta: p.etiqueta,
                extra: porPestana.get(p.id)?.length ?? 0,
                activa: p.id === pestana,
                alElegir: () => setPestana(p.id),
              }))}
            />
          </div>
        )}
        <div className="tabla-herramientas">
          <BuscadorLupa valor={busqueda} alCambiar={setBusqueda} placeholder={placeholderBusqueda} abiertoAlInicio={!!busquedaInicial} />
          {filtrables.length > 0 && (
            <button
              type="button"
              className={`boton-icono ${filtrosActivos ? "activo" : ""}`}
              title={filtrosActivos ? `Filtros (${filtrosActivos} activos)` : "Filtros"}
              aria-label="Filtros"
              onClick={() => setVerFiltros(true)}
            >
              <IconoFiltro />
              {filtrosActivos > 0 && <span className="insignia">{filtrosActivos}</span>}
            </button>
          )}
          <div className="menu-columnas-contenedor" ref={botonColumnas}>
            <button
              type="button"
              className={`boton-barra ${hayOcultas ? "activo" : ""}`}
              aria-expanded={verColumnas}
              title={hayOcultas ? `${columnas.length - cols.length} columna(s) oculta(s): se ven en el panel de cada fila` : "Elegir las columnas"}
              onClick={() => setVerColumnas(!verColumnas)}
            >
              <IconoColumnas /> Columnas
              {hayOcultas && (
                <span className="insignia-texto">
                  {cols.length}/{columnas.length}
                </span>
              )}
            </button>
            {verColumnas &&
              // Directo en la pagina (ver flotante.ts): con pocas filas la tabla lo recortaba.
              createPortal(
                <>
                  <div className="capa-cierre" style={{ zIndex: CAPA_FLOTANTE - 1 }} onClick={() => setVerColumnas(false)} />
                  <div
                    className="menu-columnas"
                    role="dialog"
                    aria-label="Columnas"
                    style={{ ...posicionColumnas, maxHeight: Math.min(420, Number(posicionColumnas.maxHeight) || 420) }}
                  >
                    <p className="dato-sec">Elige que columnas ver. Si no caben todas, las de la derecha se ocultan solas y se ven al abrir la fila.</p>
                    {columnas
                      .filter((c) => c.titulo.trim())
                      .map((c) => {
                        const porEspacio = ocultasAuto.includes(c.id);
                        return (
                          <label key={c.id} className="check-linea">
                            <input
                              type="checkbox"
                              checked={!ocultasUsuario.has(c.id)}
                              onChange={(e) => {
                                const n = new Set(ocultasUsuario);
                                if (e.target.checked) n.delete(c.id);
                                else n.add(c.id);
                                setOcultasAuto([]);
                                setOcultasUsuario(n);
                              }}
                            />
                            {c.titulo}
                            {porEspacio && <span className="dato-sec"> (no cabe)</span>}
                          </label>
                        );
                      })}
                    {ocultasUsuario.size > 0 && (
                      <button
                        type="button"
                        className="btn-link"
                        onClick={() => {
                          setOcultasAuto([]);
                          setOcultasUsuario(new Set());
                        }}
                      >
                        Ver todas
                      </button>
                    )}
                  </div>
                </>,
                document.body,
              )}
          </div>
          {(nombreArchivo || alExportar) && (
            <button
              type="button"
              className="boton-barra boton-exportar"
              onClick={() => (alExportar ? alExportar(visibles) : exportar())}
              disabled={visibles.length === 0}
            >
              <IconoExportar /> Exportar
            </button>
          )}
          {acciones}
        </div>
      </div>

      {/* Filtros puestos, a la vista (sin desplazar: bajan de linea si no caben). */}
      {chipsFiltros.length > 0 && (
        <div className="tabla-filtros-activos">
          {chipsFiltros.map((c) => (
            <span key={c.id} className="chip-filtro">
              <strong>{c.titulo}:</strong> {c.valores.join(", ")}
              <button
                type="button"
                aria-label={`Quitar el filtro ${c.titulo}`}
                onClick={() => {
                  const n = { ...filtros };
                  delete n[c.id];
                  setFiltros(n);
                }}
              >
                ×
              </button>
            </span>
          ))}
          <button type="button" className="btn-link" onClick={() => setFiltros({})}>
            Limpiar filtros
          </button>
        </div>
      )}

      {verFiltros && filtrables.length > 0 && (
        <FiltrosTabla
          filtros={filtrables.map((c) => ({ id: c.id, titulo: c.titulo, opciones: opcionesFiltro.get(c.id) ?? [] }))}
          valores={filtros}
          alAplicar={setFiltros}
          alCerrar={() => setVerFiltros(false)}
        />
      )}

      <div className={`tabla-scroll ${desborda ? "desborda" : "cabe"} ${densidad === "compacta" ? "compacta" : ""}`} ref={caja}>
        <table className={`tabla ${claseTabla}`} ref={tabla}>
          <thead>
            <tr>
              {cols.map((c, i) => (
                <th
                  key={c.id}
                  className={[c.valor ? "ordenable" : "", c.alinear === "derecha" ? "num" : "", fija(i).clase].join(" ")}
                  style={fija(i).estilo}
                  onClick={() => ordenarPor(c)}
                  aria-sort={orden?.id === c.id ? (orden.asc ? "ascending" : "descending") : undefined}
                >
                  {c.titulo}
                  {orden?.id === c.id && <span className="flecha-orden">{orden.asc ? "↑" : "↓"}</span>}
                </th>
              ))}
              {hayOcultas && (
                <th className="col-ver-fila" aria-label="Ver la fila completa">
                  <span className="dato-sec">+{columnas.length - cols.length}</span>
                </th>
              )}
            </tr>
          </thead>
          {/* La key cambia con la pestana, los filtros, el orden y la pagina: las
              filas se vuelven a montar y entran con la animacion por columnas. */}
          <tbody key={`${pestana}|${JSON.stringify(filtros)}|${orden?.id ?? ""}${orden?.asc ?? ""}|${paginaActual}|${porPagina}`}>
            {enPagina.map((f) => {
              const k = clave(f);
              const abierta = !!detalle && abiertas.has(k);
              return (
                <Fragment key={k}>
                  <tr
                    className={
                      [alClicFila || detalle || hayOcultas ? "fila-clic" : "", abierta ? "fila-abierta" : "", claseFila?.(f) ?? ""].filter(Boolean).join(" ") ||
                      undefined
                    }
                    onClick={alClicFila || detalle || hayOcultas ? () => alClic(f, k) : undefined}
                    aria-expanded={detalle ? abierta : undefined}
                  >
                    {cols.map((c, i) => {
                      const etiqueta = c.etiquetaMovil === undefined ? c.titulo : c.etiquetaMovil;
                      // Texto completo al pasar el mouse (la celda puede ir cortada con "...").
                      const completo = c.valor ? texto(c.valor(f)) : "";
                      return (
                        <td
                          key={c.id}
                          className={[clase(c, f), fija(i).clase].filter(Boolean).join(" ")}
                          // --col: orden de la columna para la animacion de entrada (de izquierda a derecha).
                          style={{ ...fija(i).estilo, ["--col" as string]: Math.min(i, 12) } as CSSProperties}
                          data-label={etiqueta || undefined}
                          title={completo.length > 18 ? completo : undefined}
                        >
                          {c.celda(f)}
                        </td>
                      );
                    })}
                    {hayOcultas && (
                      <td className="col-ver-fila">
                        <button
                          type="button"
                          className="boton-ver-fila"
                          aria-label="Ver la fila completa"
                          title="Ver la fila completa (tambien las columnas ocultas)"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFilaPanel(f);
                          }}
                        >
                          ⋯
                        </button>
                      </td>
                    )}
                  </tr>
                  {abierta && (
                    <tr className="fila-detalle">
                      <td colSpan={cols.length + (hayOcultas ? 1 : 0)}>{detalle!(f)}</td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {visibles.length === 0 && (
              <tr>
                <td colSpan={cols.length + (hayOcultas ? 1 : 0)} className="empty-row">
                  {vacio}
                  {enOtrasPestanas.length > 0 && (
                    <span className="buscar-otras-pestanas">
                      Con esta busqueda hay resultados en:
                      {enOtrasPestanas.map((p) => (
                        <button key={p.id} type="button" className="chip-gps" onClick={() => setPestana(p.id)}>
                          {p.etiqueta} {p.cuantas}
                        </button>
                      ))}
                    </span>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Paginacion
        total={visibles.length}
        desde={desde}
        hasta={desde + enPagina.length}
        pagina={paginaActual}
        paginas={paginas}
        alCambiar={setPagina}
        porPagina={porPagina}
        alCambiarPorPagina={setPorPagina}
        totales={totales}
        densidad={densidad}
        alCambiarDensidad={setDensidad}
      />

      {filaPanel && <PanelFila fila={filaPanel} columnas={columnas} alCerrar={() => setFilaPanel(null)} />}
    </div>
  );
}

/**
 * Panel de la derecha con la fila completa: todas las columnas (tambien las
 * que no caben en la tabla), cada una con su titulo y como se pinta en la
 * tabla (pastillas, links de remision y factura, botones).
 */
function PanelFila<T>({ fila, columnas, alCerrar }: { fila: T; columnas: Columna<T>[]; alCerrar: () => void }) {
  const [cerrando, setCerrando] = useState(false);
  const cerrar = () => {
    setCerrando(true);
    window.setTimeout(alCerrar, 160);
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const conTitulo = columnas.filter((c) => c.titulo.trim());
  // Titulo: el primer dato que no sea una fecha (la placa, el nombre, el numero).
  const titulo = conTitulo.find((c) => !/fecha|^en$|mes|cuando/i.test(`${c.id} ${c.titulo}`)) ?? conTitulo[0];
  // Directo en la pagina (no dentro de la tabla): ocupa la pantalla y no el tamano de la tabla.
  return createPortal(
    <div className={`filtros-capa ${cerrando ? "saliendo" : ""}`} onClick={cerrar}>
      <aside className="filtros-panel panel-fila" role="dialog" aria-label="Fila completa" onClick={(e) => e.stopPropagation()}>
        <header className="filtros-cabecera">
          <h3>{titulo ? texto(titulo.valor?.(fila)) || titulo.titulo : "Detalle"}</h3>
          <button className="boton-suave" onClick={cerrar}>
            Cerrar
          </button>
        </header>
        <dl className="filtros-cuerpo panel-fila-datos">
          {conTitulo.map((c) => (
            <div key={c.id} className="panel-fila-dato">
              <dt>{c.titulo}</dt>
              <dd className={c.alinear === "derecha" ? "num" : undefined}>{c.celda(fila)}</dd>
            </div>
          ))}
        </dl>
      </aside>
    </div>,
    document.body,
  );
}

/**
 * Pie de la tabla: "Filas por pagina", "1-15 de 312" y los botones de pagina
 * (primera, anterior, numeros, siguiente, ultima). Tambien la usan tablas que
 * no son TablaDatos.
 */
export function Paginacion({
  total,
  desde,
  hasta,
  pagina,
  paginas,
  alCambiar,
  porPagina,
  alCambiarPorPagina,
  totales,
  densidad,
  alCambiarDensidad,
}: {
  total: number;
  desde: number;
  hasta: number;
  pagina: number;
  paginas: number;
  alCambiar: (p: number) => void;
  porPagina?: number;
  alCambiarPorPagina?: (n: number) => void;
  /** Totales de las columnas que suman (ver Columna.sumar). */
  totales?: Array<{ id: string; titulo: string; texto: string }>;
  /** Altura de las filas y como cambiarla (boton Comoda / Compacta). */
  densidad?: "comoda" | "compacta";
  alCambiarDensidad?: (d: "comoda" | "compacta") => void;
}) {
  const pie = useRef<HTMLDivElement>(null);
  if (total === 0) return null;
  /** Al cambiar de pagina se vuelve al comienzo de la tabla. */
  const ir = (p: number) => {
    alCambiar(p);
    const tabla = pie.current?.parentElement?.querySelector("table") ?? pie.current?.parentElement;
    tabla?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  // Paginas a la vista: la primera, la ultima, la actual y una a cada lado.
  const numeros = [...new Set([0, paginas - 1, pagina - 1, pagina, pagina + 1])].filter((p) => p >= 0 && p < paginas).sort((a, b) => a - b);
  return (
    <div className="tabla-paginacion" ref={pie}>
      <div className="tabla-paginacion-info">
        {porPagina && alCambiarPorPagina && (
          <label className="filas-por-pagina">
            Filas por pagina
            <select value={porPagina} onChange={(e) => alCambiarPorPagina(Number(e.target.value))}>
              {OPCIONES_POR_PAGINA.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
        <span>
          {desde + 1}–{hasta} de {total}
        </span>
        {totales?.map((t) => (
          <span key={t.id} className="tabla-total">
            {t.titulo} <strong>{t.texto}</strong>
          </span>
        ))}
        {densidad && alCambiarDensidad && (
          <span className="selector-densidad" role="group" aria-label="Altura de las filas">
            <button type="button" className={densidad === "comoda" ? "activo" : ""} onClick={() => alCambiarDensidad("comoda")}>
              Cómoda
            </button>
            <button type="button" className={densidad === "compacta" ? "activo" : ""} onClick={() => alCambiarDensidad("compacta")}>
              Compacta
            </button>
          </span>
        )}
      </div>
      {paginas > 1 && (
        <div className="tabla-paginas">
          <button type="button" onClick={() => ir(0)} disabled={pagina === 0} aria-label="Primera pagina">
            «
          </button>
          <button type="button" onClick={() => ir(pagina - 1)} disabled={pagina === 0} aria-label="Pagina anterior">
            ‹
          </button>
          {numeros.map((p, i) => (
            <span key={p}>
              {i > 0 && p - numeros[i - 1] > 1 && <span className="puntos">…</span>}
              <button type="button" className={p === pagina ? "actual" : ""} onClick={() => ir(p)} aria-current={p === pagina ? "page" : undefined}>
                {p + 1}
              </button>
            </span>
          ))}
          <button type="button" onClick={() => ir(pagina + 1)} disabled={pagina >= paginas - 1} aria-label="Pagina siguiente">
            ›
          </button>
          <button type="button" onClick={() => ir(paginas - 1)} disabled={pagina >= paginas - 1} aria-label="Ultima pagina">
            »
          </button>
        </div>
      )}
    </div>
  );
}

/** Colores posibles de una pastilla de estado. */
export type TonoPastilla =
  | "ok"
  | "aviso"
  | "error"
  | "info"
  | "neutro"
  // Colores del cuadro pagos (los mismos significados del Excel).
  | "morado"
  | "verde"
  | "azul"
  | "naranja"
  | "amarillo"
  | "turquesa";

/** Pastilla de estado con punto de color (ver GUIA-UI.md, "Estados"). */
export function Pastilla({ tono, children }: { tono: TonoPastilla; children: ReactNode }) {
  return <span className={`pastilla pastilla-${tono}`}>{children}</span>;
}

/**
 * Buscador que no ocupa espacio mientras no se usa: se ve la lupa y al hacerle
 * clic se abre el campo; vacio y sin foco, se vuelve a cerrar. Lo usan
 * TablaDatos y las tablas que no son TablaDatos (catalogo).
 */
export function BuscadorLupa({
  valor,
  alCambiar,
  placeholder = "Buscar...",
  abiertoAlInicio = false,
}: {
  valor: string;
  alCambiar: (v: string) => void;
  placeholder?: string;
  /** Abierto desde el principio (llega con texto, por ejemplo desde una alerta). */
  abiertoAlInicio?: boolean;
}) {
  const [buscando, setBuscando] = useState(abiertoAlInicio);
  return buscando || valor ? (
    <input
      className="tabla-buscar abierto"
      type="search"
      autoFocus={!abiertoAlInicio}
      placeholder={placeholder}
      value={valor}
      onChange={(e) => alCambiar(e.target.value)}
      onBlur={() => !valor && setBuscando(false)}
    />
  ) : (
    <button type="button" className="boton-icono" title="Buscar" aria-label="Buscar" onClick={() => setBuscando(true)}>
      <IconoBuscar />
    </button>
  );
}

/** Icono del boton Buscar (lupa). */
const IconoBuscar = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </svg>
);
/** Icono del boton Filtros. */
const IconoFiltro = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M4 6h16M7 12h10M10 18h4" />
  </svg>
);
/** Icono del boton Columnas. */
const IconoColumnas = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M9 4v16M15 4v16" />
  </svg>
);
/** Icono del boton Exportar. */
const IconoExportar = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
  </svg>
);

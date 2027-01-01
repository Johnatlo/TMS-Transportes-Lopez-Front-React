/**
 * Liquidacion de viajes: cuanto se le paga a cada quien por cada viaje (el
 * dueno o el tercero) despues de los impuestos y descuentos de la factura
 * (reemplaza el Excel "ejemplo rentabilidad"). Lo que deja cada carro y la
 * empresa esta en Rentabilidad. Una pestana por grupo de
 * carros (TERCEROS, CELSO, MAURICIO, MILLER, SOCIEDAD, JTY-221, SWK-973,
 * XGJ-197); las cuentas las hace el backend (src/rentabilidad.ts) con lo que
 * ya esta en el Cuadro pagos, Anticipos y Pago a terceros.
 *
 * Clic en un viaje: se corrigen a mano la comision, T. Lopez, el descargue,
 * la poliza, el ReteICA del cliente y la fecha en que se repartio la ganancia.
 * De entrada se ven todos los grupos juntos. Exportar descarga en Excel solo
 * lo que esta en pantalla (pestana, busqueda y filtros), una hoja por grupo. "Liquidar dueno" arma las cuentas de un
 * dueno (ver LiquidarDueno.tsx).
 */
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useSesion } from "../../../ganchos/useSesion";
import { puede } from "../../../permisos";
import { apiCuadro, apiSeguimiento } from "../../../api/cliente";
import type { ClaveRetencion, ComisionCliente, FilaRentabilidad, RetencionCliente } from "../../../api/cliente";
import { useDatos } from "../../../ganchos/useDatos";
import { Cargando, ErrorCarga } from "../../../componentes/Estado";
import Indicador from "../../../componentes/Indicador";
import Modal from "../../../componentes/Modal";
import MenuMas from "../../../componentes/MenuMas";
import TablaDatos, { Pastilla } from "../../../componentes/TablaDatos";
import type { Columna, PestanaTabla } from "../../../componentes/TablaDatos";
import { numeroONulo } from "../../cobros/terceros/liquidacionTerceros";
import { descargarRentabilidad, leerMatrices } from "./excelRentabilidad";
import LiquidarDueno from "../../cobros/terceros/LiquidarDueno";
import ControlExcedentes from "./ControlExcedentes";
import LinksViaje from "../../../componentes/LinksViaje";
import LeyendaColores from "../../../componentes/LeyendaColores";
import { columnasAnticipoEmpresa } from "../../../componentes/AnticipoEmpresa";
import { claseColor, colorLiquidacion } from "../../cobros/cuadro/colorFilas";
import { fechaCorta, fechaHora, hoyColombia, moneda } from "../../../formato";

/** Orden de las pestanas (los grupos que no esten aqui van al final). */
const ORDEN_GRUPOS = ["TERCEROS", "CELSO", "MAURICIO", "MILLER", "SOCIEDAD", "JTY-221", "SWK-973", "XGJ-197"];

const PESTANAS: PestanaTabla<FilaRentabilidad>[] = [
  { id: "pagados", etiqueta: "Pagados por el cliente", incluye: (f) => !!f.fechaPagoEmpresa },
  { id: "porCobrar", etiqueta: "Por cobrar", incluye: (f) => f.valorEmpresa > 0 && !f.fechaPagoEmpresa },
  { id: "sinFlete", etiqueta: "Sin flete", incluye: (f) => f.valorEmpresa === 0 },
  { id: "sinPagarDueno", etiqueta: "Cobrados sin pagar al dueno", incluye: (f) => !!f.fechaPagoEmpresa && !f.fechaPagoBeneficiario },
  { id: "porCruzar", etiqueta: "Anticipos por cruzar", incluye: (f) => f.anticipo > 0 && !f.fechaPagoBeneficiario },
  { id: "sinRepartir", etiqueta: "Ganancia sin repartir", incluye: (f) => !!f.fechaPagoEmpresa && !f.fechaPagoRentabilidad },
  { id: "todos", etiqueta: "Todos", incluye: () => true },
];

/** Retenciones del flete de la empresa (retefuente y FOPAT, ICA y Supertransporte; la comision bancaria no). */
const descuentosEmpresa = (f: FilaRentabilidad) => f.retencion + f.reteIca + f.supertransporte;

/** Lo que sale del flete del tercero o del dueno: comision bancaria (4 x 1000 + 5.000) y otros descuentos con su concepto. */
const columnasDescuentoBeneficiario: Columna<FilaRentabilidad>[] = [
  { id: "bancaria", titulo: "Comision bancaria", alinear: "derecha", valor: (f) => f.bancaria, celda: (f) => moneda(f.bancaria) },
  {
    id: "otros",
    titulo: "Otros descuentos",
    alinear: "derecha",
    valor: (f) => f.otrosDescuentos,
    buscar: (f) => f.rentOtrosConcepto,
    celda: (f) =>
      f.otrosDescuentos ? (
        <>
          {moneda(f.otrosDescuentos)}
          {f.rentOtrosConcepto && <span className="dato-sec">{f.rentOtrosConcepto}</span>}
        </>
      ) : (
        "-"
      ),
  },
];

/** Fecha corta o "-". */
const fechaO = (f: string | null) => (f ? fechaCorta(f) : "-");

/** Dias de entrega de un anticipo (un viaje puede tener varios). */
const dias = (fechas: string[]) => fechas.map(fechaCorta).join(", ");

/** Valor de un anticipo con los dias en que se entrego. */
const celdaAnticipo = (valor: number, fechas: string) =>
  valor ? (
    <>
      {moneda(valor)}
      {fechas && <span className="dato-sec">{fechas}</span>}
    </>
  ) : (
    "-"
  );

/** Los anticipos con sus fechas de entrega; se cruzan el dia que se liquida al tercero o al dueno. */
const columnasAnticipo: Columna<FilaRentabilidad>[] = [
  {
    id: "efectivo",
    titulo: "Anticipo efectivo",
    alinear: "derecha",
    valor: (f) => f.efectivo,
    celda: (f) => celdaAnticipo(f.efectivo, dias(f.fechasEfectivo)),
  },
  {
    id: "combustible",
    titulo: "Anticipo combustible",
    alinear: "derecha",
    valor: (f) => f.combustible,
    celda: (f) => celdaAnticipo(f.combustible, dias(f.fechasCombustible)),
  },
  {
    id: "transferencia",
    titulo: "Transferencia",
    alinear: "derecha",
    valor: (f) => f.transferencia,
    celda: (f) => celdaAnticipo(f.transferencia, f.fechaTransferencia ? fechaCorta(f.fechaTransferencia) : ""),
  },
  {
    id: "cruce",
    titulo: "Cruce del anticipo",
    filtrable: true,
    valor: (f) => (!f.anticipo ? "Sin anticipo" : f.fechaPagoBeneficiario ? "Cruzado" : "Por cruzar"),
    celda: (f) =>
      !f.anticipo ? (
        <span className="dato-sec">-</span>
      ) : f.fechaPagoBeneficiario ? (
        <Pastilla tono="ok">Cruzado {fechaCorta(f.fechaPagoBeneficiario)}</Pastilla>
      ) : (
        <Pastilla tono="aviso">Por cruzar</Pastilla>
      ),
  },
  // Solo dato, para contabilidad: el anticipo que da el cliente (Cuadro pagos y Cartera > Anticipos de empresas).
  ...columnasAnticipoEmpresa<FilaRentabilidad>(),
];

/** Columnas comunes al principio de las dos tablas. */
const columnasInicio = (terceros: boolean): Columna<FilaRentabilidad>[] => [
  { id: "fecha", titulo: "Fecha", valor: (f) => f.fecha, celda: (f) => fechaCorta(f.fecha) },
  {
    id: "placa",
    titulo: terceros ? "Placa / tercero" : "Placa",
    filtrable: true,
    valor: (f) => f.placa,
    buscar: (f) => f.tercero,
    celda: (f) => (
      <>
        <span className="principal">{f.placa}</span>
        {terceros && f.tercero && <span className="dato-sec">{f.tercero}</span>}
      </>
    ),
  },
  { id: "empresa", titulo: "Empresa", filtrable: true, valor: (f) => f.empresa, celda: (f) => f.empresa },
  {
    id: "remision",
    titulo: "Remision / factura",
    valor: (f) => f.remision ?? f.manifiesto ?? "",
    buscar: (f) => `${f.facturaNumero ?? ""} ${f.manifiesto ?? ""}`,
    celda: (f) => (
      <>
        <span>{f.remision ?? f.manifiesto ?? "-"}</span>
        {f.facturaNumero && <span className="dato-sec">Fact. {f.facturaNumero}</span>}
        <LinksViaje remisionUrl={f.remisionUrl} facturaUrl={f.facturaUrl} />
      </>
    ),
  },
  {
    id: "valor",
    titulo: "Valor empresa",
    alinear: "derecha",
    valor: (f) => f.valorEmpresa,
    celda: (f) =>
      f.valorEmpresa ? (
        <>
          {moneda(f.valorEmpresa)}
          {/* Acuerdo de excedente: el viaje vale lo acordado; lo facturado de mas se le debe al cliente (Control de excedentes). */}
          {f.cruceExcedente ? (
            <span className="dato-sec">Cruce (sin factura)</span>
          ) : (
            f.valorFactura !== null && <span className="dato-sec">Facturado {moneda(f.valorFactura)}</span>
          )}
        </>
      ) : (
        <span className="texto-vencido">Sin flete</span>
      ),
  },
  {
    id: "descuentos",
    titulo: "Retenciones",
    alinear: "derecha",
    valor: descuentosEmpresa,
    celda: (f) => (
      <span title={`Retef. + FOPAT ${moneda(f.retencion)} · ICA ${f.icaPorMil} por mil ${moneda(f.reteIca)} · Supertransporte ${moneda(f.supertransporte)}`}>
        {moneda(descuentosEmpresa(f))}
      </span>
    ),
  },
];

/** Fechas al final (terceros: "Pago al tercero" y reparto de la ganancia; socios: "Pago al dueno"). */
const columnasFin = (terceros: boolean): Columna<FilaRentabilidad>[] => [
  // Filtrables por fecha de pago (o sin pagar): para ver lo pagado en una semana.
  {
    id: "pagoCliente",
    titulo: "Pago del cliente",
    filtrable: true,
    valor: (f) => f.fechaPagoEmpresa ?? "Sin cobrar",
    celda: (f) => fechaO(f.fechaPagoEmpresa),
  },
  {
    id: "pagoDueno",
    titulo: terceros ? "Pago al tercero" : "Pago al dueno",
    filtrable: true,
    valor: (f) => f.fechaPagoBeneficiario ?? "Sin pagar",
    celda: (f) => (f.fechaPagoBeneficiario ? fechaCorta(f.fechaPagoBeneficiario) : <span className="dato-sec">Sin pagar</span>),
  },
  ...(terceros
    ? [
        {
          id: "reparto",
          titulo: "Reparto ganancia",
          valor: (f: FilaRentabilidad) => f.fechaPagoRentabilidad ?? "",
          celda: (f: FilaRentabilidad) => fechaO(f.fechaPagoRentabilidad),
        },
      ]
    : []),
];

const COLUMNAS_TERCEROS: Columna<FilaRentabilidad>[] = [
  ...columnasInicio(true),
  { id: "despachos", titulo: "Despachos", alinear: "derecha", valor: (f) => f.despachos ?? 0, celda: (f) => (f.despachos ? moneda(f.despachos) : "-") },
  { id: "saldoEmpresa", titulo: "Saldo empresa", alinear: "derecha", valor: (f) => f.saldoEmpresa, celda: (f) => moneda(f.saldoEmpresa) },
  {
    id: "flete",
    titulo: "Flete tercero",
    alinear: "derecha",
    valor: (f) => f.fleteTercero,
    celda: (f) => (f.fleteTercero ? moneda(f.fleteTercero) : <span className="dato-sec">{f.concepto ? "Reconocido" : "Sin pactar"}</span>),
  },
  ...columnasDescuentoBeneficiario,
  {
    id: "saldoTercero",
    titulo: "Saldo tercero",
    alinear: "derecha",
    valor: (f) => f.saldoBeneficiario,
    celda: (f) => (
      <span
        title={`Retef. + FOPAT ${moneda(f.retencionTercero)} · ICA ${moneda(f.reteIcaTercero)} · comision bancaria ${moneda(f.bancaria)} · Supertransporte ${moneda(f.supertransporteTercero)} · poliza ${moneda(f.poliza)}`}
      >
        {moneda(f.saldoBeneficiario)}
      </span>
    ),
  },
  ...columnasAnticipo,
  { id: "renta", titulo: "Anticipo renta", alinear: "derecha", valor: (f) => f.anticipoRenta, celda: (f) => moneda(f.anticipoRenta) },
  // Ganancia de la empresa: solo la dejan los terceros.
  {
    id: "ganancia",
    titulo: "Para la empresa",
    alinear: "derecha",
    valor: (f) => f.ganancia,
    celda: (f) => <strong className={f.ganancia < 0 ? "texto-vencido" : ""}>{moneda(f.ganancia)}</strong>,
  },
  ...columnasFin(true),
];

const COLUMNAS_SOCIOS: Columna<FilaRentabilidad>[] = [
  ...columnasInicio(false),
  { id: "renta", titulo: "Anticipo renta", alinear: "derecha", valor: (f) => f.anticipoRenta, celda: (f) => moneda(f.anticipoRenta) },
  // Gastos del dueno, cada uno en su columna (no son ganancia de la empresa).
  { id: "comision", titulo: "Comision (gasto)", alinear: "derecha", valor: (f) => f.comision, celda: (f) => moneda(f.comision) },
  { id: "tLopez", titulo: "T. Lopez (gasto)", alinear: "derecha", valor: (f) => f.tLopez, celda: (f) => moneda(f.tLopez) },
  { id: "pctEmpresa", titulo: "% empresa", alinear: "derecha", valor: (f) => f.pctEmpresa ?? 0, celda: (f) => (f.pctEmpresa ? moneda(f.pctEmpresa) : "-") },
  { id: "despachos", titulo: "Despachos", alinear: "derecha", valor: (f) => f.despachos ?? 0, celda: (f) => (f.despachos ? moneda(f.despachos) : "-") },
  {
    id: "descargue",
    titulo: "Descargue + poliza",
    alinear: "derecha",
    valor: (f) => f.descargue + f.poliza,
    celda: (f) => <span title={`Descargue CAME ${moneda(f.descargue)} · planilla-poliza ${moneda(f.poliza)}`}>{moneda(f.descargue + f.poliza)}</span>,
  },
  ...columnasAnticipo,
  ...columnasDescuentoBeneficiario,
  {
    id: "saldo",
    titulo: "Saldo al dueno",
    alinear: "derecha",
    valor: (f) => f.saldoBeneficiario,
    celda: (f) => <span className={f.saldoBeneficiario < 0 ? "texto-vencido" : ""}>{moneda(f.saldoBeneficiario)}</span>,
  },
  ...columnasFin(false),
];

/** Pestana con los viajes de todos los grupos (la de entrada). */
const TODOS = "TODOS";

/** "Revisado" o "Sin revisar" (para filtrar y ordenar). */
const estadoRevision = (f: FilaRentabilidad) => (f.rentRevisadoEn ? "Revisado" : "Sin revisar");

/** Estado de revision con la fecha (y quien, al pasar el mouse) debajo. */
function celdaRevision(f: FilaRentabilidad) {
  return (
    <span title={f.rentRevisadoPor ? `Lo marco ${f.rentRevisadoPor}` : undefined}>
      <Pastilla tono={f.rentRevisadoEn ? "ok" : "neutro"}>{estadoRevision(f)}</Pastilla>
      {f.rentRevisadoEn && <span className="dato-sec">{fechaHora(f.rentRevisadoEn)}</span>}
    </span>
  );
}

/** Estado de revision: se marca al abrir el viaje. */
const COLUMNA_REVISADO: Columna<FilaRentabilidad> = {
  id: "revisado",
  titulo: "Revision",
  filtrable: true,
  valor: estadoRevision,
  celda: celdaRevision,
};

/** Todos los grupos juntos: lo comun a terceros y socios, con el grupo de cada viaje. */
const COLUMNAS_TODOS: Columna<FilaRentabilidad>[] = [
  ...columnasInicio(true).slice(0, 2),
  { id: "grupo", titulo: "Grupo", filtrable: true, valor: (f) => f.grupo, celda: (f) => f.grupo },
  ...columnasInicio(true).slice(2),
  {
    id: "saldo",
    titulo: "Saldo tercero / dueno",
    alinear: "derecha",
    valor: (f) => f.saldoBeneficiario,
    celda: (f) => <span className={f.saldoBeneficiario < 0 ? "texto-vencido" : ""}>{moneda(f.saldoBeneficiario)}</span>,
  },
  ...columnasAnticipo,
  {
    id: "ganancia",
    titulo: "Para la empresa",
    alinear: "derecha",
    valor: (f) => f.ganancia,
    celda: (f) => <strong className={f.ganancia < 0 ? "texto-vencido" : ""}>{moneda(f.ganancia)}</strong>,
  },
  ...columnasFin(true).map((c) => (c.id === "pagoDueno" ? { ...c, titulo: "Pago al tercero / dueno" } : c)),
];

/** Pagina de la rentabilidad. */
export default function Rentabilidad() {
  const { usuario } = useSesion();
  const datos = useDatos(() => apiSeguimiento.rentabilidad(), []);
  const [grupo, setGrupo] = useState(TODOS);
  const [editando, setEditando] = useState<FilaRentabilidad | null>(null);
  const [matrices, setMatrices] = useState(false);
  const [excedentes, setExcedentes] = useState(false);
  const [parametros, setParametros] = useState(false);
  const [liquidando, setLiquidando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useSearchParams();

  // ?viaje=<id del cuadro>: abre ese viaje (desde el detalle del cuadro de pagos).
  const filasCargadas = datos.datos;
  useEffect(() => {
    const id = Number(busqueda.get("viaje"));
    if (!id || !filasCargadas) return;
    const fila = filasCargadas.find((f) => f.id === id);
    if (fila) {
      setGrupo(fila.grupo);
      setEditando(fila);
    } else setError("Ese viaje no esta en Liquidacion de viajes.");
    setBusqueda({}, { replace: true });
  }, [busqueda, setBusqueda, filasCargadas]);

  if (datos.cargando && !datos.datos) return <Cargando que="la liquidacion de los viajes" />;
  if (datos.error || !datos.datos) return <ErrorCarga mensaje={datos.error ?? "Sin datos"} alReintentar={datos.recargar} />;

  const filas = datos.datos;
  const presentes = [...new Set(filas.map((f) => f.grupo))];
  const grupos = [...ORDEN_GRUPOS.filter((g) => presentes.includes(g)), ...presentes.filter((g) => !ORDEN_GRUPOS.includes(g)).sort()];
  const actual = grupo === TODOS || grupos.includes(grupo) ? grupo : TODOS;
  const todos = actual === TODOS;
  const delGrupo = todos ? filas : filas.filter((f) => f.grupo === actual);
  const conFlete = delGrupo.filter((f) => f.valorEmpresa > 0);
  const porCruzar = delGrupo.filter((f) => f.anticipo > 0 && !f.fechaPagoBeneficiario);
  const terceros = actual === "TERCEROS";
  const duenos = grupos.filter((g) => g !== "TERCEROS");
  const suma = (fs: FilaRentabilidad[], v: (f: FilaRentabilidad) => number) => fs.reduce((s, f) => s + v(f), 0);

  /** El estado de revision va despues de la fecha, en todas las tablas. */
  const conRevisado = (columnas: Columna<FilaRentabilidad>[]) => [columnas[0], COLUMNA_REVISADO, ...columnas.slice(1)];

  /**
   * Descarga en Excel lo que esta en pantalla (con la pestana, la busqueda y
   * los filtros), una hoja por grupo.
   */
  async function exportar(visibles: FilaRentabilidad[]) {
    setError(null);
    const lista = grupos.map((g) => ({ grupo: g, filas: visibles.filter((f) => f.grupo === g) })).filter((h) => h.filas.length);
    try {
      await descargarRentabilidad(lista, `rentabilidad-${actual.toLowerCase()}-${hoyColombia()}`);
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo armar el Excel.");
    }
  }

  return (
    <>
      <div className="tarjeta indicadores" style={{ marginBottom: "0.75rem" }}>
        <Indicador dinero titulo="Fletes cobrados" valor={moneda(suma(conFlete, (f) => f.valorEmpresa))} detalle={`${conFlete.length} viajes con flete`} />
        {terceros || todos ? (
          <Indicador dinero titulo="Para la empresa" valor={moneda(suma(conFlete, (f) => f.ganancia))} detalle="terceros y reconocidos (ver Rentabilidad)" />
        ) : (
          <>
            <Indicador dinero titulo="Comisiones" valor={moneda(suma(conFlete, (f) => f.comision))} detalle="se le pagan a cada empresa" />
            <Indicador dinero titulo="T. Lopez" valor={moneda(suma(conFlete, (f) => f.tLopez))} detalle="ingreso de la empresa (Rentabilidad)" />
          </>
        )}
        <Indicador
          dinero
          titulo={todos ? "Para terceros y duenos" : terceros ? "Para los terceros" : "Para el dueno"}
          valor={moneda(suma(conFlete, (f) => f.saldoBeneficiario))}
          detalle="despues de descuentos"
        />
        <Indicador
          dinero
          titulo="Anticipos por cruzar"
          valor={moneda(suma(porCruzar, (f) => f.anticipo))}
          detalle={`${porCruzar.length} viajes sin liquidar`}
        />
        <Indicador titulo="Viajes sin flete" valor={delGrupo.length - conFlete.length} detalle="no suman en los totales" />
      </div>
      <div className="dato-sec" style={{ marginBottom: "0.5rem" }}>
        {todos
          ? "Todos los grupos juntos: lo que se le paga a cada dueno o tercero por cada viaje. Los reconocidos son de la empresa (no se le pagan al dueno). Lo que deja cada carro y la empresa esta en Rentabilidad. Elige un grupo para ver todas sus columnas."
          : terceros
            ? "Terceros: retefuente y FOPAT, ReteICA y Supertransporte se calculan dos veces, sobre el flete de la empresa y sobre el del tercero. La comision bancaria sale del flete del tercero. Saldo empresa - saldo tercero = rentabilidad, sin contar los otros descuentos (prestamos, descuentos del cliente), que no son ganancia de la empresa; el anticipo de renta 3,5 % lo asume la empresa (impuesto adelantado que se cruza en la declaracion). Los reconocidos no se le pagan al tercero."
            : "Socios y carros propios: lo que paga el cliente menos retenciones, anticipo de renta, comision bancaria, comision, T. Lopez, descargue, poliza, anticipo y otros descuentos = saldo al dueno. El anticipo se cruza el dia que se le liquida al dueno. La comision se le paga a cada empresa y T. Lopez es ingreso de la empresa. Los reconocidos son de la empresa: no se le pagan al dueno."}{" "}
        Clic en un viaje para corregir sus valores.
      </div>
      {error && <div className="alert danger">{error}</div>}
      <div className="tabla-pestanas selector-vista">
        <button className={todos ? "activa" : ""} onClick={() => setGrupo(TODOS)}>
          Todos
          <span className="contador">{filas.length}</span>
        </button>
        {grupos.map((g) => (
          <button key={g} className={g === actual ? "activa" : ""} onClick={() => setGrupo(g)}>
            {g}
            <span className="contador">{filas.filter((f) => f.grupo === g).length}</span>
          </button>
        ))}
        {/* Despues de guardar se vuelven a pedir los datos: mientras llegan se ven los de antes. */}
        {datos.cargando && (
          <span className="aviso-actualizando">
            <Pastilla tono="info">Actualizando...</Pastilla>
          </span>
        )}
      </div>
      <LeyendaColores
        colores={[
          ["naranja", "Revisado por contabilidad"],
          ["amarillo", "Revisado por gerencia o el cliente ya pago"],
          ["verde", "Descuentos revisados (marca Revisado)"],
        ]}
      />
      <div className={`panel${datos.cargando ? " actualizando" : ""}`} aria-busy={datos.cargando}>
        <TablaDatos
          key={actual}
          filas={delGrupo}
          columnas={conRevisado(todos ? COLUMNAS_TODOS : terceros ? COLUMNAS_TERCEROS : COLUMNAS_SOCIOS)}
          clave={(f) => f.id}
          pestanas={terceros || todos ? PESTANAS : PESTANAS.filter((p) => p.id !== "sinRepartir")}
          columnasFijas={1}
          placeholderBusqueda="Buscar placa, tercero, empresa, remision, factura..."
          vacio="No hay viajes con estos criterios."
          alClicFila={setEditando}
          claseFila={(f) => claseColor(colorLiquidacion(f))}
          alExportar={exportar}
          acciones={
            <>
              <button className="boton-barra" onClick={() => setExcedentes(true)}>
                Control de excedentes
              </button>
              {usuario?.rol === "TOTAL" && (
                <MenuMas
                  opciones={[
                    { etiqueta: "Matrices de comisiones y retenciones", alElegir: () => setMatrices(true) },
                    { etiqueta: "% empresa y despachos", alElegir: () => setParametros(true) },
                  ]}
                />
              )}
              {duenos.length > 0 && puede(usuario?.rol, "LIQUIDACION") && (
                <button className="btn-primary boton-con-texto" onClick={() => setLiquidando(true)}>
                  Liquidar dueno
                </button>
              )}
            </>
          }
        />
      </div>
      {editando && (
        <EditarRentabilidad
          fila={editando}
          alCerrar={() => setEditando(null)}
          alGuardar={() => {
            setEditando(null);
            datos.recargar();
          }}
        />
      )}
      {liquidando && (
        <LiquidarDueno
          filas={filas}
          grupos={duenos}
          grupoInicial={terceros || todos ? duenos[0] : actual}
          alCerrar={() => setLiquidando(false)}
          alGuardar={() => {
            setLiquidando(false);
            datos.recargar();
          }}
        />
      )}
      {parametros && (
        <VentanaParametros
          alCerrar={() => setParametros(false)}
          alGuardar={() => {
            setParametros(false);
            datos.recargar();
          }}
        />
      )}
      {excedentes && <ControlExcedentes alCerrar={() => setExcedentes(false)} />}
      {matrices && (
        <VentanaMatrices
          alCerrar={() => setMatrices(false)}
          alGuardar={() => {
            setMatrices(false);
            datos.recargar();
          }}
        />
      )}
    </>
  );
}

/** Retenciones del flete de la empresa: se editan en todos los carros. */
const RETENCIONES_EMPRESA: Array<[ClaveRetencion, string]> = [
  ["retencion", "Retefuente 1 % + FOPAT 0,1 %"],
  ["reteIca", "ReteICA"],
  ["supertransporte", "Supertransporte 0,1201 %"],
];
/** Retenciones del flete pactado con el tercero. */
const RETENCIONES_TERCERO: Array<[ClaveRetencion, string]> = [
  ["retencionTercero", "Retefuente 1 % + FOPAT 0,1 %"],
  ["reteIcaTercero", "ReteICA"],
  ["supertransporteTercero", "Supertransporte 0,1201 %"],
  ["bancaria", "Comision bancaria (4 x 1000 + 5.000)"],
  ["poliza", "Planilla - poliza RCE"],
];
/** Terceros: lo demas que se le resta a la empresa (comision, T. Lopez y el anticipo de renta de la rentabilidad). */
const EMPRESA_TERCEROS: Array<[ClaveRetencion, string]> = [
  ["comision", "Comision"],
  ["tLopez", "T. Lopez"],
  ["despachos", "Despachos Cartones America (por tonelada)"],
  ["anticipoRenta", "Anticipo de renta 3,5 % (de la rentabilidad)"],
];
/** Todo lo que sale del flete del dueno. */
const RETENCIONES_DUENO: Array<[ClaveRetencion, string]> = [
  ["anticipoRenta", "Anticipo de renta 3,5 %"],
  ["bancaria", "Comision bancaria (4 x 1000 + 5.000)"],
  ["comision", "Comision"],
  ["tLopez", "T. Lopez"],
  ["descargue", "Descargue CAME"],
  ["poliza", "Planilla - poliza RCE"],
  ["pctEmpresa", "% empresa (Transportes Lopez)"],
  ["despachos", "Despachos Cartones America (por tonelada)"],
];
/** Las que solo se desmarcan: su valor se escribe arriba, en su campo. */
const SOLO_CASILLA = new Set<ClaveRetencion>(["comision", "tLopez", "descargue", "poliza"]);

/** Texto de un numero para un campo (null = vacio). */
const enCampo = (n: number | null) => (n === null ? "" : String(n));

/**
 * Lo que se corrige a mano en un viaje para la rentabilidad. Vacio = el valor
 * de siempre (el que se muestra en gris).
 */
function EditarRentabilidad({ fila, alCerrar, alGuardar }: { fila: FilaRentabilidad; alCerrar: () => void; alGuardar: () => void }) {
  // El pago al dueno y el reparto de ganancias solo los marca quien liquida (no los administrativos).
  const liquida = puede(useSesion().usuario?.rol, "LIQUIDACION");
  const terceros = fila.grupo === "TERCEROS";
  const [f, setF] = useState({
    rentComision: enCampo(fila.rentComision),
    rentTLopez: enCampo(fila.rentTLopez),
    rentDescargue: enCampo(fila.rentDescargue),
    rentPoliza: enCampo(fila.rentPoliza),
    rentIcaPorMil: enCampo(fila.rentIcaPorMil),
    fechaPagoRentabilidad: fila.fechaPagoRentabilidad ?? "",
    fechaPagoSaldo: fila.fechaPagoBeneficiario ?? "",
    rentOtrosDescuentos: enCampo(fila.rentOtrosDescuentos),
    rentOtrosConcepto: fila.rentOtrosConcepto ?? "",
  });
  /** Revisado: se guarda (con quien y cuando) solo si cambia. */
  const [revisado, setRevisado] = useState(!!fila.rentRevisadoEn);
  /** Cada retencion: su valor escrito (vacio = el calculado) y si aplica (todas marcadas de entrada). */
  const [retenciones, setRetenciones] = useState<Partial<Record<ClaveRetencion, { valor: string; aplica: boolean }>>>(() =>
    Object.fromEntries(Object.entries(fila.rentRetenciones).map(([clave, a]) => [clave, { valor: enCampo(a?.valor ?? null), aplica: a?.aplica !== false }])),
  );
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Guarda en el viaje del cuadro (vacio = null = el valor de siempre). */
  async function guardar() {
    setEnviando(true);
    setError(null);
    try {
      await apiCuadro.actualizar(fila.id, {
        rentComision: numeroONulo(f.rentComision),
        rentTLopez: numeroONulo(f.rentTLopez),
        rentDescargue: numeroONulo(f.rentDescargue),
        rentPoliza: numeroONulo(f.rentPoliza),
        rentIcaPorMil: numeroONulo(f.rentIcaPorMil),
        fechaPagoRentabilidad: f.fechaPagoRentabilidad || null,
        // La misma fecha de pago al dueno del Cuadro pagos.
        fechaPagoSaldo: f.fechaPagoSaldo || null,
        rentOtrosDescuentos: numeroONulo(f.rentOtrosDescuentos),
        rentOtrosConcepto: f.rentOtrosConcepto.trim() || null,
        // Solo las que se cambiaron; las demas se calculan y aplican.
        rentRetenciones: JSON.stringify(
          Object.fromEntries(
            Object.entries(retenciones)
              .filter(([, a]) => a && (a.valor !== "" || !a.aplica))
              .map(([clave, a]) => [clave, { valor: numeroONulo(a!.valor), aplica: a!.aplica }]),
          ),
        ),
      });
      if (revisado !== !!fila.rentRevisadoEn) await apiCuadro.revisar(fila.id, "RENTABILIDAD", revisado);
      alGuardar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
      setEnviando(false);
    }
  }

  /** Una retencion: casilla de si aplica y su valor (en gris, el calculado). */
  const retencion = ([clave, etiqueta]: [ClaveRetencion, string]) => {
    const a = retenciones[clave] ?? { valor: "", aplica: true };
    const cambiar = (c: Partial<typeof a>) => setRetenciones({ ...retenciones, [clave]: { ...a, ...c } });
    return (
      <tr key={clave} className={a.aplica ? "" : "dato-sec"}>
        <td>
          <label className="check-linea" style={{ margin: 0 }}>
            <input type="checkbox" checked={a.aplica} onChange={(e) => cambiar({ aplica: e.target.checked })} />
            {etiqueta}
          </label>
        </td>
        <td>
          {SOLO_CASILLA.has(clave) ? (
            <span className="dato-sec">{moneda(fila.retencionesCalculadas[clave])} (se cambia arriba)</span>
          ) : (
            <input
              type="number"
              min={0}
              aria-label={etiqueta}
              disabled={!a.aplica}
              value={a.valor}
              onChange={(e) => cambiar({ valor: e.target.value })}
              placeholder={String(fila.retencionesCalculadas[clave])}
            />
          )}
        </td>
      </tr>
    );
  };

  const campo = (clave: Exclude<keyof typeof f, "rentOtrosConcepto">, etiqueta: string, calculado: number, paso = "1") => (
    <div>
      <label>{etiqueta}</label>
      <input
        type="number"
        min={0}
        step={paso}
        value={f[clave]}
        onChange={(e) => setF({ ...f, [clave]: e.target.value })}
        // Sin nada escrito: el valor de siempre.
        placeholder={f[clave] === "" ? String(calculado) : ""}
      />
    </div>
  );
  const renglon = (etiqueta: string, valor: number, signo = "-") => (
    <tr key={etiqueta} className={signo === "=" ? "desglose-total" : valor ? "" : "desglose-cero"}>
      <td>{etiqueta}</td>
      <td className="num">{valor ? `${signo} ${moneda(valor)}` : "-"}</td>
    </tr>
  );
  const titulo = (texto: string) => (
    <tr className="desglose-titulo">
      <th colSpan={2}>{texto}</th>
    </tr>
  );
  const otros = () => renglon(fila.rentOtrosConcepto ? `Otros descuentos (${fila.rentOtrosConcepto})` : "Otros descuentos", fila.otrosDescuentos);

  return (
    <Modal
      ancho="wide"
      titulo={`Liquidacion del viaje · ${fila.placa} · ${fechaCorta(fila.fecha)}`}
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={guardar} disabled={enviando}>
            {enviando ? "Guardando..." : "Guardar"}
          </button>
        </>
      }
    >
      {error && <div className="alert danger">{error}</div>}
      <div className="dato-sec" style={{ marginBottom: "0.6rem" }}>
        {fila.empresa} · {fila.remision ?? fila.manifiesto ?? "sin remision"}
        {fila.facturaNumero ? ` · factura ${fila.facturaNumero}` : " · sin factura"} · grupo {fila.grupo}
        {fila.tercero ? ` · ${fila.tercero}` : ""}
      </div>
      <div className="revision-viaje">
        <label className="check-linea" style={{ margin: 0 }}>
          <input type="checkbox" style={{ width: "auto" }} checked={revisado} onChange={(e) => setRevisado(e.target.checked)} />
          Revisado
        </label>
        <Pastilla tono={revisado ? "ok" : "neutro"}>{revisado ? "Revisado" : "Sin revisar"}</Pastilla>
        <span className="dato-sec">
          {revisado && fila.rentRevisadoEn
            ? `Marcado el ${fechaHora(fila.rentRevisadoEn)}${fila.rentRevisadoPor ? ` por ${fila.rentRevisadoPor}` : ""}`
            : revisado
              ? "Se marca al guardar, con la fecha de hoy."
              : fila.rentRevisadoEn
                ? "Se quita la marca al guardar."
                : ""}
        </span>
      </div>
      <div className="campos-cuadro">
        {campo("rentComision", "Comision", fila.comision)}
        {campo("rentTLopez", "T. Lopez", fila.tLopez)}
        {!terceros && campo("rentDescargue", "Descargue CAME", fila.descargue)}
        {campo("rentPoliza", "Planilla - poliza RCE", fila.poliza)}
        {campo("rentIcaPorMil", "ReteICA del cliente (por mil)", fila.icaPorMil, "0.01")}
        {campo("rentOtrosDescuentos", "Otros descuentos", 0)}
        <div>
          <label>Concepto de otros descuentos</label>
          <input
            value={f.rentOtrosConcepto}
            maxLength={200}
            onChange={(e) => setF({ ...f, rentOtrosConcepto: e.target.value })}
            placeholder="Bateria, arreglo..."
          />
        </div>
        {(terceros || liquida) && (
          <div>
            <label>{terceros ? "Pago al tercero" : "Pago al dueno"}</label>
            <input type="date" value={f.fechaPagoSaldo} onChange={(e) => setF({ ...f, fechaPagoSaldo: e.target.value })} />
          </div>
        )}
        {terceros && liquida && (
          <div>
            <label>Pago de la rentabilidad</label>
            <input type="date" value={f.fechaPagoRentabilidad} onChange={(e) => setF({ ...f, fechaPagoRentabilidad: e.target.value })} />
          </div>
        )}
      </div>
      <div className="dato-sec">
        En gris, el valor de siempre (matriz de comisiones, descargue de 198.000, poliza de 3.000). Borrar un campo lo devuelve a ese valor.
      </div>

      <h4>Descuentos (desmarca los que no aplican)</h4>
      <table className="tabla tabla-compacta desglose" style={{ maxWidth: 560 }}>
        <tbody className="desglose-empresa">
          {titulo("Flete de la empresa")}
          {(terceros ? [...RETENCIONES_EMPRESA, ...EMPRESA_TERCEROS] : RETENCIONES_EMPRESA).map(retencion)}
        </tbody>
        <tbody className={terceros ? "desglose-tercero" : "desglose-dueno"}>
          {titulo(terceros ? "Flete del tercero" : "Flete del dueno")}
          {(terceros ? RETENCIONES_TERCERO : RETENCIONES_DUENO).map(retencion)}
        </tbody>
      </table>
      <div className="dato-sec">Los valores de abajo se actualizan al guardar.</div>

      <table className="tabla desglose" style={{ maxWidth: 560, marginTop: "0.6rem" }}>
        <tbody className="desglose-empresa">
          {titulo("Empresa")}
          {renglon("Valor empresa (lo que paga el cliente)", fila.valorEmpresa, "")}
          {renglon("Retefuente 1 % + FOPAT 0,1 %", fila.retencion)}
          {renglon(`ReteICA ${fila.icaPorMil} por mil`, fila.reteIca)}
          {renglon("Supertransporte 0,1201 %", fila.supertransporte)}
          {terceros && renglon("T. Lopez", fila.tLopez)}
          {terceros && renglon("Comision", fila.comision)}
          {terceros && !!fila.despachos && renglon("Despachos Cartones America", fila.despachos)}
          {terceros && renglon("Saldo empresa", fila.saldoEmpresa, "=")}
        </tbody>
        <tbody className={terceros ? "desglose-tercero" : "desglose-dueno"}>
          {titulo(terceros ? "Tercero" : "Dueno")}
          {terceros ? (
            <>
              {renglon("Flete pactado con el tercero", fila.fleteTercero, "")}
              {renglon("Retefuente 1 % + FOPAT 0,1 % del tercero", fila.retencionTercero)}
              {renglon("ReteICA del tercero", fila.reteIcaTercero)}
              {renglon("Gestion financiera (4 x 1000 + 5.000 + Supertransporte)", fila.bancaria + fila.supertransporteTercero)}
              {renglon("Planilla - poliza RCE", fila.poliza)}
              {otros()}
              {renglon("Saldo al tercero", fila.saldoBeneficiario, "=")}
            </>
          ) : (
            <>
              {renglon("Anticipo de renta 3,5 %", fila.anticipoRenta)}
              {renglon("Comision bancaria (4 x 1000 + 5.000)", fila.bancaria)}
              {renglon("T. Lopez", fila.tLopez)}
              {renglon("Comision", fila.comision)}
              {renglon("Descargue CAME", fila.descargue)}
              {renglon("Planilla - poliza RCE", fila.poliza)}
              {!!fila.pctEmpresa && renglon("% empresa (Transportes Lopez)", fila.pctEmpresa)}
              {!!fila.despachos && renglon("Despachos Cartones America", fila.despachos)}
              {renglon("Anticipo (bomba y transferencia)", fila.anticipo)}
              {otros()}
              {renglon("Saldo al dueno", fila.saldoBeneficiario, "=")}
            </>
          )}
        </tbody>
        <tbody className="desglose-anticipo">
          {titulo(
            !fila.anticipo
              ? "Anticipos"
              : fila.fechaPagoBeneficiario
                ? `Anticipos · cruzados el ${fechaCorta(fila.fechaPagoBeneficiario)}`
                : "Anticipos · por cruzar",
          )}
          {renglon(`Efectivo${fila.fechasEfectivo.length ? ` (${dias(fila.fechasEfectivo)})` : ""}`, fila.efectivo, "")}
          {renglon(`Combustible${fila.fechasCombustible.length ? ` (${dias(fila.fechasCombustible)})` : ""}`, fila.combustible, "")}
          {renglon(`Transferencia${fila.fechaTransferencia ? ` (${fechaCorta(fila.fechaTransferencia)})` : ""}`, fila.transferencia, "")}
          {terceros && renglon("Saldo al tercero - anticipos (neto al liquidar)", fila.saldoBeneficiario - fila.anticipo, "=")}
        </tbody>
        {terceros && (
          <tbody className="desglose-resultado">
            {titulo("Resultado")}
            {renglon("Rentabilidad (saldo empresa - saldo tercero - otros descuentos)", fila.rentabilidad, "")}
            {renglon("Anticipo de renta 3,5 %", fila.anticipoRenta)}
            <tr className="desglose-total">
              <td>
                <strong>Para la empresa (despues del anticipo de renta)</strong>
              </td>
              <td className="num">
                <strong className={fila.ganancia < 0 ? "texto-vencido" : ""}>{moneda(fila.ganancia)}</strong>
              </td>
            </tr>
          </tbody>
        )}
      </table>
      <div className="dato-sec" style={{ marginTop: "0.4rem" }}>
        Pago del cliente {fechaO(fila.fechaPagoEmpresa)} · pago {terceros ? "al tercero" : "al dueno"} {fechaO(fila.fechaPagoBeneficiario)}
        {fila.valorEmpresa === 0 && (
          <>
            {" "}
            · <Pastilla tono="aviso">Sin flete: falta facturarlo en el Cuadro pagos</Pastilla>
          </>
        )}
      </div>
    </Modal>
  );
}

/**
 * Matrices de la rentabilidad: comision y T. Lopez por cliente, y ReteICA por
 * cliente. Se pueden cargar del Excel (hojas "Matriz Comisiones" y "Matriz
 * Retenciones") y corregir aqui. El nombre del cliente se busca dentro del de
 * la empresa del viaje (CORAME tambien encuentra CARTONES AMERICA). Cada
 * comision puede llevar municipio de cargue y/o de descargue (por sitio o ruta).
 */
function VentanaMatrices({ alCerrar, alGuardar }: { alCerrar: () => void; alGuardar: () => void }) {
  /** Desde que fecha rigen los cambios: se ve la matriz de ese dia y los viajes anteriores no cambian. */
  const [desde, setDesde] = useState(hoyColombia());
  const actuales = useDatos(() => apiSeguimiento.matricesRentabilidad(desde), [desde]);
  const [comisiones, setComisiones] = useState<ComisionCliente[] | null>(null);
  const [retenciones, setRetenciones] = useState<RetencionCliente[] | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const listaC = comisiones ?? actuales.datos?.comisiones ?? [];
  const listaR = retenciones ?? actuales.datos?.retenciones ?? [];

  /** Carga las dos matrices del Excel (aun no guarda). */
  async function importar(archivo: File | undefined) {
    if (!archivo) return;
    setError(null);
    setTrabajando(true);
    try {
      const m = await leerMatrices(archivo);
      if (!m.comisiones.length && !m.retenciones.length) throw new Error('No se encontraron las hojas "Matriz Comisiones" ni "Matriz Retenciones".');
      // En orden alfabetico, como salen las guardadas.
      const abc = (a: string, b: string) => a.trim().localeCompare(b.trim(), "es", { sensitivity: "base", numeric: true });
      if (m.comisiones.length) setComisiones([...m.comisiones].sort((a, b) => abc(a.cliente, b.cliente)));
      if (m.retenciones.length) setRetenciones([...m.retenciones].sort((a, b) => abc(a.cliente, b.cliente) || abc(a.ciudad ?? "", b.ciudad ?? "")));
      setAviso(`Leidas ${m.comisiones.length} comisiones y ${m.retenciones.length} retenciones. Revisalas y guarda.`);
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo leer el archivo.");
    } finally {
      setTrabajando(false);
    }
  }

  /** Cambia la fecha desde la que rigen: carga la matriz de ese dia (se pierde lo que no se guardo). */
  function cambiarDesde(fecha: string) {
    if (!fecha) return;
    setDesde(fecha);
    setComisiones(null);
    setRetenciones(null);
    setAviso(null);
  }

  /** Guarda las dos matrices desde la fecha elegida (lo anterior no se borra). */
  async function guardar() {
    setError(null);
    setTrabajando(true);
    try {
      await apiSeguimiento.guardarMatricesRentabilidad({ vigenteDesde: desde, comisiones: listaC, retenciones: listaR });
      alGuardar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
      setTrabajando(false);
    }
  }

  const cambiarC = (i: number, c: Partial<ComisionCliente>) => setComisiones(listaC.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const cambiarR = (i: number, c: Partial<RetencionCliente>) => setRetenciones(listaR.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const numero = (t: string) => (t.trim() === "" ? 0 : Number(t));

  return (
    <Modal
      ancho="pantalla"
      titulo="Matrices de comisiones y retenciones"
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={guardar} disabled={trabajando || actuales.cargando}>
            {trabajando ? "Guardando..." : "Guardar las matrices"}
          </button>
        </>
      }
    >
      {error && <div className="alert danger">{error}</div>}
      {aviso && <div className="alert info">{aviso}</div>}
      {actuales.cargando && <Cargando que="las matrices" />}
      <div className="campos-cuadro">
        <div>
          <label>Los cambios rigen desde</label>
          <input type="date" value={desde} onChange={(e) => cambiarDesde(e.target.value)} />
        </div>
      </div>
      <div className="dato-sec" style={{ marginBottom: "0.6rem" }}>
        Se ve la matriz como rige el {fechaCorta(desde)}. Al guardar, los viajes con fecha desde ese dia usan los valores nuevos; los anteriores conservan los
        que tenian.
      </div>
      <div className="barra-envio">
        <label className="boton-barra" style={{ cursor: "pointer" }}>
          Cargar desde el Excel de rentabilidad
          <input type="file" accept=".xlsx" hidden onChange={(e) => importar(e.target.files?.[0])} />
        </label>
        <span className="dato-sec">El nombre del cliente se busca dentro del nombre de la empresa del viaje.</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))", gap: "1rem" }}>
        <div>
          <h4>Comisiones ({listaC.length})</h4>
          <div className="tabla-scroll" style={{ maxHeight: "50vh" }}>
            <table className="tabla tabla-compacta">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th title="Municipio de origen del manifiesto. Vacio = cualquiera">Cargue</th>
                  <th title="Municipio de destino del manifiesto. Vacio = cualquiera">Descargue</th>
                  <th className="num">Comision</th>
                  <th className="num">T. Lopez</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {listaC.map((c, i) => (
                  <tr key={i}>
                    <td>
                      <input value={c.cliente} onChange={(e) => cambiarC(i, { cliente: e.target.value })} />
                    </td>
                    {/* Municipio de cargue y de descargue: opcionales, para cualquier cliente. */}
                    <td>
                      <input value={c.origen ?? ""} placeholder="Cualquiera" onChange={(e) => cambiarC(i, { origen: e.target.value || null })} />
                    </td>
                    <td>
                      <input value={c.destino ?? ""} placeholder="Cualquiera" onChange={(e) => cambiarC(i, { destino: e.target.value || null })} />
                    </td>
                    <td>
                      <input type="number" min={0} value={c.comision} onChange={(e) => cambiarC(i, { comision: numero(e.target.value) })} />
                    </td>
                    <td>
                      <input type="number" min={0} value={c.tLopez} onChange={(e) => cambiarC(i, { tLopez: numero(e.target.value) })} />
                    </td>
                    <td>
                      <button className="btn-link" onClick={() => setComisiones(listaC.filter((_, j) => j !== i))}>
                        Quitar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn-link" onClick={() => setComisiones([...listaC, { cliente: "", comision: 0, tLopez: 0 }])}>
            + Agregar cliente
          </button>
          <p className="dato-sec" style={{ margin: "0.3rem 0 0" }}>
            Si la comision cambia segun el sitio, pon una fila por cada municipio de cargue y/o descargue (Tolua: descargue Girardota, descargue Duitama;
            Porcelatino: Buenaventura → Yumbo...). El viaje toma la de la ruta de su manifiesto (sin manifiesto, el municipio escrito en el cliente, como
            TOLUA-GIRARDOTA); si hay varias, la mas especifica, y si ninguna coincide, la fila del cliente sin municipios.
          </p>
        </div>
        <div>
          <h4>ReteICA por cliente ({listaR.length})</h4>
          <div className="tabla-scroll" style={{ maxHeight: "50vh" }}>
            <table className="tabla tabla-compacta">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="num">ReteICA (por mil)</th>
                  <th>Ciudad</th>
                  <th title="Si el cliente nos descuenta el ICA al pagar. En la rentabilidad se resta siempre: la empresa siempre lo reporta.">Al pagar</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {listaR.map((r, i) => (
                  <tr key={i}>
                    <td>
                      <input value={r.cliente} onChange={(e) => cambiarR(i, { cliente: e.target.value })} />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={r.reteicaPorMil}
                        onChange={(e) => cambiarR(i, { reteicaPorMil: numero(e.target.value) })}
                      />
                    </td>
                    <td>
                      <input value={r.ciudad ?? ""} onChange={(e) => cambiarR(i, { ciudad: e.target.value || null })} />
                    </td>
                    <td>
                      <select
                        style={{ minWidth: "8.5rem" }}
                        value={r.descuenta === false ? "NO" : "SI"}
                        onChange={(e) => cambiarR(i, { descuenta: e.target.value === "SI" })}
                      >
                        <option value="SI">Descuenta</option>
                        <option value="NO">No descuenta</option>
                      </select>
                    </td>
                    <td>
                      <button className="btn-link" onClick={() => setRetenciones(listaR.filter((_, j) => j !== i))}>
                        Quitar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn-link" onClick={() => setRetenciones([...listaR, { cliente: "", reteicaPorMil: 0, ciudad: null, descuenta: true }])}>
            + Agregar cliente
          </button>
        </div>
      </div>
      <div className="dato-sec" style={{ marginTop: "0.5rem" }}>
        Si un cliente sale varias veces (por ciudad), se usa el primero. Sin cliente en la matriz, el ReteICA es el sugerido del sistema. &quot;Al pagar&quot;:
        si el cliente nos descuenta el ICA o no; la empresa siempre lo reporta, asi que en la rentabilidad el ICA se resta igual (pon la tarifa del municipio
        aunque el cliente no lo descuente).
      </div>
    </Modal>
  );
}

/**
 * El "% empresa" (lo que Transportes Lopez le descuenta a cada viaje de sus
 * carros, 5 % del flete) y los "despachos" de Cartones America (pesos por
 * tonelada del viaje, 3.000): valen para todos los viajes; en cada viaje se
 * pueden corregir o quitar.
 */
function VentanaParametros({ alCerrar, alGuardar }: { alCerrar: () => void; alGuardar: () => void }) {
  const actuales = useDatos(() => apiSeguimiento.parametrosRentabilidad(), []);
  const [pct, setPct] = useState<string | null>(null);
  const [despachos, setDespachos] = useState<string | null>(null);
  const [pctDesde, setPctDesde] = useState<string | null>(null);
  const [despachosDesde, setDespachosDesde] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const valorPct = pct ?? String(actuales.datos?.pctEmpresa ?? "");
  const valorDespachos = despachos ?? String(actuales.datos?.despachosPorTon ?? "");
  const valorPctDesde = pctDesde ?? actuales.datos?.pctEmpresaDesde ?? "";
  const valorDespachosDesde = despachosDesde ?? actuales.datos?.despachosDesde ?? "";

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      await apiSeguimiento.guardarParametrosRentabilidad({
        pctEmpresa: Number(valorPct),
        pctEmpresaDesde: valorPctDesde,
        despachosPorTon: Number(valorDespachos),
        despachosDesde: valorDespachosDesde,
      });
      alGuardar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
      setGuardando(false);
    }
  }

  return (
    <Modal
      titulo="% empresa y despachos"
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={guardar} disabled={guardando || !actuales.datos || valorPct === "" || valorDespachos === ""}>
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </>
      }
    >
      {actuales.cargando && <Cargando que="los valores" />}
      {error && <div className="alert danger">{error}</div>}
      <div className="campos-cuadro">
        <div>
          <label>% empresa (carros de Transportes Lopez)</label>
          <input type="number" min={0} max={100} step="any" value={valorPct} onChange={(e) => setPct(e.target.value)} />
          <span className="dato-sec">% del flete de cada viaje de los carros de Transportes Lopez. Es ingreso de la empresa.</span>
        </div>
        <div>
          <label>Desde (fecha del viaje)</label>
          <input type="date" value={valorPctDesde} onChange={(e) => setPctDesde(e.target.value)} />
        </div>
        <div>
          <label>Despachos Cartones America (por tonelada)</label>
          <input type="number" min={0} step="any" value={valorDespachos} onChange={(e) => setDespachos(e.target.value)} />
          <span className="dato-sec">
            Pesos por tonelada de cada viaje de Cartones America, salvo los urbanos (el flete se toma a 168.000 y queda en 165.000).
          </span>
        </div>
        <div>
          <label>Desde (fecha del viaje)</label>
          <input type="date" value={valorDespachosDesde} onChange={(e) => setDespachosDesde(e.target.value)} />
        </div>
      </div>
      <p className="dato-sec">
        Cuenta para los viajes desde su fecha. Las liquidaciones a los duenos ya hechas y los meses ya aprobados en el reparto quedan como se hicieron. En cada
        viaje se puede corregir o quitar (Editar el viaje).
      </p>
    </Modal>
  );
}

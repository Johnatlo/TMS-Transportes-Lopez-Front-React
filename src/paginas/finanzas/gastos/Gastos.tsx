/**
 * Pantalla Gastos: el libro unico de gastos de Transportes Lopez y
 * Transportes M&C (fase 1 del modulo de gastos, prorrateo y reparto).
 *
 * - Libro: cada gasto con su empresa, categoria, causacion (a que mes
 *   corresponde), pago y a quien se reparte. Clic en un gasto muestra cuanto
 *   le toco a cada vehiculo o socio. Exportar saca lo que esta en pantalla.
 * - Por vehiculo: lo que le toco a cada vehiculo y socio en un mes.
 * - Recurrentes: los gastos que se repiten cada mes o quincena, con el
 *   historial de su valor (ver Recurrentes.tsx).
 * - Deudas de socios: lo que cada socio le debe a la empresa, que pagan sus
 *   vehiculos; se descuenta en los repartos (ver DeudasSocios.tsx).
 * - Las facturas de proveedor (y su reporte de facturas credito) van en
 *   Cuentas por pagar; un gasto a mano con proveedor se puede pasar alla.
 * - Creditos: tabla de amortizacion y pago de cuotas (ver Creditos.tsx).
 * - Descontar: sacar de cuotas pagadas al vehiculo o socio que no pago; su
 *   parte la cubren los demas carros y queda como deuda con la empresa, con
 *   sus abonos (ver Descontar.tsx).
 * - El formulario cambia segun como es el gasto (ver FormularioGasto.tsx).
 * - El rol total cierra meses (sus gastos ya no cambian) y fija la fecha
 *   desde la que se registran. Transportes M&C solo ve lo de su empresa.
 */
import HistorialCambios from "../../../componentes/HistorialCambios";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiCuentasPagar, apiGastos } from "../../../api/cliente";
import type { DestinoGasto, Gasto, OpcionesGastos } from "../../../api/cliente";
import { useDatos } from "../../../ganchos/useDatos";
import { useSesion } from "../../../ganchos/useSesion";
import { Cargando, ErrorCarga } from "../../../componentes/Estado";
import CampoFecha from "../../../componentes/CampoFecha";
import Indicador from "../../../componentes/Indicador";
import MenuMas from "../../../componentes/MenuMas";
import Modal from "../../../componentes/Modal";
import TablaDatos, { Pastilla } from "../../../componentes/TablaDatos";
import type { Columna, PestanaTabla } from "../../../componentes/TablaDatos";
import Creditos from "./Creditos";
import Descontar from "./Descontar";
import FormularioGasto from "./FormularioGasto";
import Recurrentes from "./Recurrentes";
import DeudasSocios from "./DeudasSocios";
import { NOMBRE_CATEGORIA, NOMBRE_EMPRESA, NOMBRE_TIPO_FACTURA } from "./nombres";
import MiniTabla from "../../../componentes/MiniTabla";
import { fechaCorta, hoyColombia, moneda, nombreMes, placaConGuion } from "../../../formato";
import { confirmar } from "../../../componentes/Confirmar";

/** A quien va el gasto, en pocas palabras ("CELSO + 13 vehiculos"). */
function resumenDestino(g: Gasto): string {
  const vehiculos = g.destinos.filter((d) => d.tipo === "VEHICULO").length;
  const socios = [...new Set(g.reparto.filter((r) => r.socio).map((r) => r.socio as string))];
  const unico = vehiculos === 1 ? g.reparto.find((r) => r.placa)?.placa : null;
  const empresa = g.destinos.some((d) => d.tipo === "EMPRESA") ? "Empresa" : "";
  return [...socios, unico ? placaConGuion(unico) : vehiculos ? `${vehiculos} vehiculos` : "", empresa].filter(Boolean).join(" + ") || "-";
}

type Vista = "libro" | "vehiculos" | "recurrentes" | "creditos" | "descontar" | "deudas";

/** El gasto va solo a vehiculos visibles para todos (XGJ-197): M&C lo puede cambiar aunque sea de T. Lopez. */
const deVehiculosDeTodos = (destinos: DestinoGasto[], opciones: OpcionesGastos) =>
  destinos.length > 0 && destinos.every((d) => d.tipo === "VEHICULO" && opciones.vehiculos.some((v) => v.id === d.id && v.visibleTodos));

/** Pantalla de gastos. */
export default function Gastos() {
  const { usuario } = useSesion();
  const total = usuario?.rol === "TOTAL";
  const carga = useDatos(() => Promise.all([apiGastos.opciones(), apiGastos.listar()]), []);
  // Lo que se le debe a los proveedores (Cuentas por pagar): el saldo real, con retenciones y abonos.
  const cxp = useDatos(() => apiCuentasPagar.facturas().catch(() => null), []);
  // Las deudas de los socios las ven el total y M&C (los que ven el reparto).
  const veDeudas = usuario?.rol === "TOTAL" || usuario?.rol === "MYC";
  const [vista, setVista] = useState<Vista>("libro");
  const [formulario, setFormulario] = useState<{ gasto: Gasto | null; base: Gasto | null } | null>(null);
  const [cierres, setCierres] = useState(false);
  const [concepto, setConcepto] = useState<Gasto | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Los gastos que quedan con la pestana, los filtros y la busqueda del libro (para su total). */
  const [filtrados, setFiltrados] = useState<Gasto[] | null>(null);

  if (carga.cargando && !carga.datos) return <Cargando que="los gastos" />;
  if (carga.error || !carga.datos) return <ErrorCarga mensaje={carga.error ?? "Sin datos"} alReintentar={carga.recargar} />;
  const [opciones, lista] = carga.datos;
  const vigentes = lista.filter((g) => !g.anulado);
  const mesActual = hoyColombia().slice(0, 7);
  const delMes = vigentes.flatMap((g) => g.causaciones.filter((c) => c.fecha.startsWith(mesActual)).map((c) => (g.tipo === "INGRESO" ? -c.monto : c.monto)));
  // Por pagar fuera de Cuentas por pagar (nomina, liquidaciones, recurrentes sin proveedor...).
  const porPagar = vigentes.filter((g) => g.tipo === "GASTO" && !g.fechaPago && g.origen !== "PROVEEDOR");
  // Total de lo que se ve en el libro (gastos suman, ingresos restan; sin los anulados).
  const enFiltro = (filtrados ?? vigentes).filter((g) => !g.anulado);
  const totalFiltrado = enFiltro.reduce((s, g) => s + (g.tipo === "INGRESO" ? -g.monto : g.monto), 0);
  // Nominas sin cerrar: sus gastos estan en el libro como provisionales.
  const sinCerrar = vigentes.filter((g) => g.origen === "NOMINA_PROV");
  const facturasConSaldo = (cxp.datos ?? []).filter((x) => !x.anulada && x.saldo > 0);
  const debeProveedores = facturasConSaldo.reduce((t, x) => t + x.saldo, 0);

  /** Ejecuta una accion sobre un gasto y recarga el libro. */
  async function accion(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
      carga.recargar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
    }
  }

  const columnas: Columna<Gasto>[] = [
    { id: "causacion", titulo: "Causacion", valor: (g) => g.causaDesde, celda: (g) => fechaCorta(g.causaDesde) },
    {
      id: "empresa",
      titulo: "Empresa",
      filtrable: true,
      valor: (g) => NOMBRE_EMPRESA[g.empresa],
      celda: (g) => <Pastilla tono={g.empresa === "MYC" ? "morado" : "azul"}>{NOMBRE_EMPRESA[g.empresa]}</Pastilla>,
    },
    {
      id: "categoria",
      titulo: "Categoria",
      filtrable: true,
      valor: (g) => NOMBRE_CATEGORIA[g.categoria] ?? g.categoria,
      celda: (g) => NOMBRE_CATEGORIA[g.categoria] ?? g.categoria,
    },
    {
      id: "descripcion",
      titulo: "Descripcion",
      valor: (g) => g.descripcion,
      celda: (g) => (
        <>
          <span className="principal">{g.descripcion}</span>
          {g.origen === "NOMINA_PROV" && <Pastilla tono="aviso">Nomina sin cerrar</Pastilla>}
          {g.causaHasta ? (
            <span className="dato-sec">Causado por dias hasta {fechaCorta(g.causaHasta)}</span>
          ) : g.origen === "RECURRENTE" ? (
            <span className="dato-sec">Recurrente {g.periodicidad === "QUINCENAL" ? "quincenal" : "mensual"}</span>
          ) : (
            g.causaCuotas > 1 && (
              <span className="dato-sec">
                Se causa en {g.causaCuotas} cuotas {g.periodicidad === "QUINCENAL" ? "quincenales" : "mensuales"}
              </span>
            )
          )}
          {(g.proveedor || g.numeroFactura) && (
            <span className="dato-sec">{[g.proveedor, g.numeroFactura && `Fact. ${g.numeroFactura}`].filter(Boolean).join(" · ")}</span>
          )}
        </>
      ),
    },
    {
      id: "valor",
      titulo: "Valor",
      alinear: "derecha",
      valor: (g) => (g.tipo === "INGRESO" ? -g.monto : g.monto),
      celda: (g) => (
        <strong className={g.tipo === "INGRESO" ? "texto-ok" : undefined}>{g.tipo === "INGRESO" ? `+ ${moneda(g.monto)}` : moneda(g.monto)}</strong>
      ),
    },
    { id: "destino", titulo: "Se reparte a", valor: resumenDestino, celda: resumenDestino },
    {
      id: "factura",
      titulo: "Factura",
      filtrable: true,
      valor: (g) => (g.tipoFactura ? NOMBRE_TIPO_FACTURA[g.tipoFactura] : "Sin factura"),
      celda: (g) =>
        g.tipoFactura ? (
          <Pastilla tono={g.tipoFactura === "CREDITO" ? "amarillo" : "neutro"}>{NOMBRE_TIPO_FACTURA[g.tipoFactura]}</Pastilla>
        ) : (
          <span className="dato-sec">-</span>
        ),
    },
    {
      id: "pago",
      titulo: "Pago",
      valor: (g) => g.fechaPago ?? "",
      celda: (g) => (g.fechaPago ? fechaCorta(g.fechaPago) : <span className="texto-vencido">{g.tipo === "INGRESO" ? "Por recibir" : "Por pagar"}</span>),
    },
    {
      id: "soporte",
      titulo: "Soporte",
      valor: (g) => g.soporteUrl ?? "",
      celda: (g) =>
        g.soporteUrl ? (
          <a href={g.soporteUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
            Abrir
          </a>
        ) : (
          <span className="dato-sec">-</span>
        ),
    },
    { id: "registro", titulo: "Registro", valor: (g) => g.creadoPor ?? "", celda: (g) => <span className="dato-sec">{g.creadoPor ?? "-"}</span> },
  ];

  const pestanas: PestanaTabla<Gasto>[] = [
    { id: "todos", etiqueta: "Todos", incluye: (g) => !g.anulado },
    { id: "lopez", etiqueta: "T. Lopez", incluye: (g) => !g.anulado && g.empresa === "LOPEZ" },
    { id: "myc", etiqueta: "T. M&C", incluye: (g) => !g.anulado && g.empresa === "MYC" },
    { id: "porPagar", etiqueta: "Por pagar", incluye: (g) => !g.anulado && g.tipo === "GASTO" && !g.fechaPago },
    { id: "proveedores", etiqueta: "Facturas de proveedor", incluye: (g) => !g.anulado && g.origen === "PROVEEDOR" },
    // Gastos a mano con proveedor o factura: deberian estar en Cuentas por pagar (retenciones, vencimiento, abonos).
    {
      id: "pasarCxp",
      etiqueta: "Con proveedor, fuera de Cuentas por pagar",
      incluye: (g) => !g.anulado && g.origen === "MANUAL" && g.tipo === "GASTO" && !!(g.proveedor || g.numeroFactura),
    },
    { id: "ingresos", etiqueta: "Ingresos", incluye: (g) => !g.anulado && g.tipo === "INGRESO" },
    { id: "creditos", etiqueta: "Cuotas de creditos", incluye: (g) => !g.anulado && g.origen === "CREDITO" },
    { id: "recurrentes", etiqueta: "Recurrentes", incluye: (g) => !g.anulado && g.origen === "RECURRENTE" },
    { id: "anulados", etiqueta: "Anulados", incluye: (g) => g.anulado },
  ];

  return (
    <>
      <div className="tarjeta indicadores" style={{ marginBottom: "0.75rem" }}>
        <Indicador dinero titulo={`Gastos de ${nombreMes(mesActual)}`} valor={moneda(delMes.reduce((s, x) => s + x, 0))} detalle="por fecha de causacion" />
        <Indicador
          dinero
          titulo="Por pagar a proveedores"
          valor={cxp.datos ? moneda(debeProveedores) : "-"}
          detalle={`${facturasConSaldo.length} factura(s) con saldo en Cuentas por pagar`}
          alerta={debeProveedores > 0}
        />
        <Indicador
          dinero
          titulo="Otros por pagar"
          valor={moneda(porPagar.reduce((s, g) => s + g.monto, 0))}
          detalle={`${porPagar.length} gasto(s) sin fecha de pago (nomina, liquidaciones, recurrentes...)`}
          alerta={porPagar.length > 0}
        />
        <Indicador
          dinero
          titulo="Total de lo filtrado"
          valor={moneda(totalFiltrado)}
          detalle={`${enFiltro.length} gasto(s) del libro con los filtros puestos`}
        />
        <Indicador
          titulo="Se registra desde"
          valor={fechaCorta(opciones.corte)}
          detalle={opciones.cerrados.length ? `${opciones.cerrados.length} mes(es) cerrado(s)` : "sin meses cerrados"}
        />
      </div>
      {error && <div className="alert danger">{error}</div>}
      {sinCerrar.length > 0 && (
        <div className="alert warning">
          Hay {sinCerrar.length} gasto(s) de nomina sin cerrar ({moneda(sinCerrar.reduce((s, g) => s + g.monto, 0))}): estan en el libro como provisionales y
          cambian solos con la nomina. Cierrala (aprobarla) en <Link to="/nomina">Nomina</Link> para que queden definitivos.
        </div>
      )}
      <div className="barra-envio">
        <button className="btn-primary boton-con-texto" onClick={() => setFormulario({ gasto: null, base: null })}>
          Nuevo gasto
        </button>
        <div className="selector-vista" role="group" aria-label="Vista">
          {(
            [
              ["libro", "Libro de gastos"],
              ["vehiculos", "Por vehiculo"],
              ["recurrentes", "Recurrentes"],
              ["creditos", "Creditos"],
              ["descontar", "Descontar"],
              ...(veDeudas ? [["deudas", "Deudas de socios"] as [Vista, string]] : []),
            ] as Array<[Vista, string]>
          ).map(([id, etiqueta]) => (
            <button key={id} type="button" className={vista === id ? "activo" : ""} onClick={() => setVista(id)}>
              {etiqueta}
            </button>
          ))}
        </div>
        {total && <MenuMas opciones={[{ etiqueta: "Cierre de meses y fecha de inicio", alElegir: () => setCierres(true) }]} />}
      </div>

      {vista === "libro" && (
        <div className="panel">
          <TablaDatos
            filas={lista}
            columnas={columnas}
            clave={(g) => g.id}
            pestanas={pestanas}
            nombreArchivo={`gastos-${hoyColombia()}`}
            fechaMes={(g) => g.causaDesde}
            alFiltrar={setFiltrados}
            placeholderBusqueda="Buscar descripcion, categoria, placa..."
            vacio="No hay gastos con estos criterios."
            claseFila={(g) => (g.anulado ? "fila-inactiva" : undefined)}
            detalle={(g) => (
              <DetalleGasto
                g={g}
                soloLectura={usuario?.rol === "MYC" && g.empresa !== "MYC" && !deVehiculosDeTodos(g.destinos, opciones)}
                cerrados={opciones.cerrados}
                alEditar={() => setFormulario({ gasto: g, base: null })}
                alConcepto={() => setConcepto(g)}
                alDuplicar={() => setFormulario({ gasto: null, base: g })}
                alAnular={async () => (await confirmar(`¿Anular "${g.descripcion}"? Deja de contar en los repartos.`)) && accion(() => apiGastos.anular(g.id))}
                alPagar={(fecha) => accion(() => apiGastos.pago(g.id, { fechaPago: fecha || null }))}
              />
            )}
          />
        </div>
      )}
      {vista === "vehiculos" && <PorVehiculo gastos={vigentes} opciones={opciones} />}
      {vista === "recurrentes" && <Recurrentes opciones={opciones} soloMyc={usuario?.rol === "MYC"} alCambiar={carga.recargar} />}
      {vista === "creditos" && <Creditos opciones={opciones} alCambiar={carga.recargar} />}
      {vista === "descontar" && <Descontar opciones={opciones} alCambiar={carga.recargar} />}
      {vista === "deudas" && veDeudas && <DeudasSocios />}

      {formulario && (
        <FormularioGasto
          opciones={opciones}
          gasto={formulario.gasto}
          base={formulario.base}
          soloMyc={usuario?.rol === "MYC"}
          alCerrar={() => setFormulario(null)}
          alGuardar={() => {
            setFormulario(null);
            carga.recargar();
          }}
        />
      )}
      {concepto && (
        <VentanaConcepto
          gasto={concepto}
          categorias={opciones.categorias}
          alCerrar={() => setConcepto(null)}
          alGuardar={() => {
            setConcepto(null);
            carga.recargar();
          }}
        />
      )}
      {cierres && <VentanaCierres opciones={opciones} alCerrar={() => setCierres(false)} alCambiar={carga.recargar} />}
    </>
  );
}

/** Lo que le toco a cada vehiculo o socio, las causaciones y las acciones del gasto. */
function DetalleGasto({
  g,
  soloLectura,
  cerrados,
  alEditar,
  alConcepto,
  alDuplicar,
  alAnular,
  alPagar,
}: {
  g: Gasto;
  /** M&C ve los gastos de Lopez pero no los cambia. */
  soloLectura: boolean;
  cerrados: string[];
  alEditar: () => void;
  /** Corregir categoria y descripcion (cualquier gasto). */
  alConcepto: () => void;
  alDuplicar: () => void;
  alAnular: () => void;
  alPagar: (fecha: string) => void;
}) {
  // Suma por vehiculo o socio de todas las causaciones.
  const porDestino = new Map<string, { nombre: string; monto: number }>();
  for (const r of g.reparto) {
    const clave = r.vehiculoId ? `v${r.vehiculoId}` : r.socioId ? `s${r.socioId}` : "empresa";
    const previo = porDestino.get(clave) ?? { nombre: r.placa ? placaConGuion(r.placa) : r.socioId ? `Socio ${r.socio ?? ""}` : "Empresa", monto: 0 };
    previo.monto += r.monto;
    porDestino.set(clave, previo);
  }
  const cerrado = g.causaciones.some((c) => cerrados.includes(c.fecha.slice(0, 7)));
  return (
    <div className="detalle-tanqueo" onClick={(e) => e.stopPropagation()}>
      <div className="reparto-gasto">
        {[...porDestino.values()].map((d) => (
          <span key={d.nombre} className="reparto-gasto-parte">
            <span className="dato-sec">{d.nombre}</span>
            <strong>{moneda(d.monto)}</strong>
          </span>
        ))}
        {g.anulado && <span className="dato-sec">Anulado: no se reparte.</span>}
      </div>
      {g.causaciones.length > 1 && (
        <div style={{ marginTop: "0.5rem", maxWidth: 360 }}>
          <MiniTabla
            filas={g.causaciones}
            clave={(c, i) => `${c.fecha}-${i}`}
            nombre="causaciones"
            visibles={4}
            columnas={[
              { titulo: "Se causa", celda: (c) => fechaCorta(c.fecha) },
              { titulo: "Valor", num: true, celda: (c) => moneda(c.monto) },
            ]}
            total={[`${g.causaciones.length} cuotas`, moneda(g.causaciones.reduce((s, c) => s + c.monto, 0))]}
          />
        </div>
      )}
      {soloLectura && (
        <div className="dato-sec" style={{ marginTop: "0.4rem" }}>
          Gasto de Transportes Lopez: solo se consulta.
        </div>
      )}
      <div style={{ marginTop: "0.4rem" }}>
        <HistorialCambios tabla="gastos" id={g.id} titulo={g.descripcion} />
      </div>
      {!g.anulado && !soloLectura && (
        <div className="detalle-tanqueo-pie">
          {g.origen === "PROVEEDOR" ? (
            <span className="dato-sec">
              Factura de proveedor: se cambia y se paga en <Link to={`/cuentas-pagar?factura=${g.facturaProveedorId}`}>Cuentas por pagar</Link>.
            </span>
          ) : (
            <label>
              <span className="dato-sec">Fecha de pago</span>
              <CampoFecha valor={g.fechaPago} alGuardar={alPagar} />
            </label>
          )}
          {cerrado && <Pastilla tono="neutro">Mes cerrado</Pastilla>}
          {/* Los manuales con el mes abierto se cambian completos con Editar; los demas solo el concepto. */}
          {!(g.origen === "MANUAL" && !cerrado) && (
            <button className="btn-secondary" onClick={alConcepto}>
              Editar concepto
            </button>
          )}
          {g.origen === "MANUAL" && !cerrado && (
            <button className="btn-secondary" onClick={alEditar}>
              Editar
            </button>
          )}
          {g.origen === "MANUAL" && g.tipo === "GASTO" && !g.anulado && (g.proveedor || g.numeroFactura) && (
            <Link
              className="btn-link"
              to={`/cuentas-pagar?reemplazar=${g.id}`}
              title="La factura reemplaza este gasto: calcula retenciones y queda en la deuda con el proveedor"
            >
              Pasar a Cuentas por pagar
            </Link>
          )}
          {g.origen === "MANUAL" && (
            <button className="btn-link" onClick={alDuplicar}>
              Duplicar (otro mes)
            </button>
          )}
          {(g.origen === "MANUAL" || g.origen === "RECURRENTE") && !cerrado && (
            <button className="btn-link" onClick={alAnular}>
              Anular
            </button>
          )}
          {g.origen === "CREDITO" && <span className="dato-sec">Cuota de un credito: se cambia en Creditos.</span>}
          {g.origen === "DEUDA" && <span className="dato-sec">Abono a una deuda de creditos: se cambia en Descontar.</span>}
          {g.origen === "NOMINA" && <span className="dato-sec">Sale de la nomina: para cambiarlo, reabre la nomina en Nomina.</span>}
          {g.origen === "RECURRENTE" && <span className="dato-sec">Sale de un gasto recurrente: su valor se cambia en Recurrentes, desde una fecha.</span>}
        </div>
      )}
    </div>
  );
}

/** Fila de la vista por vehiculo. */
interface FilaVehiculo {
  clave: string;
  nombre: string;
  empresa: string;
  dueno: string;
  gastos: number;
  ingresos: number;
  cantidad: number;
  detalle: Array<{ descripcion: string; categoria: string; monto: number; tipo: Gasto["tipo"] }>;
}

/** Lo que le toco a cada vehiculo y socio en un mes (por fecha de causacion). */
function PorVehiculo({ gastos, opciones }: { gastos: Gasto[]; opciones: OpcionesGastos }) {
  const meses = useMemo(() => [...new Set(gastos.flatMap((g) => g.reparto.map((r) => r.fecha.slice(0, 7))))].sort().reverse(), [gastos]);
  const [mes, setMes] = useState(meses.includes(hoyColombia().slice(0, 7)) ? hoyColombia().slice(0, 7) : (meses[0] ?? hoyColombia().slice(0, 7)));
  const filas = useMemo(() => {
    const mapa = new Map<string, FilaVehiculo>();
    for (const g of gastos) {
      for (const r of g.reparto.filter((x) => x.fecha.startsWith(mes))) {
        const v = opciones.vehiculos.find((x) => x.id === r.vehiculoId);
        const clave = r.vehiculoId ? `v${r.vehiculoId}` : r.socioId ? `s${r.socioId}` : "empresa";
        const fila = mapa.get(clave) ?? {
          clave,
          nombre: r.placa ? placaConGuion(r.placa) : r.socioId ? `Socio ${r.socio ?? ""}` : "Empresa",
          empresa: v ? NOMBRE_EMPRESA[v.empresa] : "-",
          dueno: v?.dueno ?? (r.socio ? r.socio : "-"),
          gastos: 0,
          ingresos: 0,
          cantidad: 0,
          detalle: [],
        };
        if (g.tipo === "INGRESO") fila.ingresos += r.monto;
        else fila.gastos += r.monto;
        fila.cantidad += 1;
        fila.detalle.push({ descripcion: g.descripcion, categoria: NOMBRE_CATEGORIA[g.categoria] ?? g.categoria, monto: r.monto, tipo: g.tipo });
        mapa.set(clave, fila);
      }
    }
    return [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [gastos, mes, opciones]);

  const columnas: Columna<FilaVehiculo>[] = [
    { id: "nombre", titulo: "Vehiculo / socio", valor: (f) => f.nombre, celda: (f) => <span className="principal">{f.nombre}</span> },
    { id: "empresa", titulo: "Empresa", filtrable: true, valor: (f) => f.empresa, celda: (f) => f.empresa },
    { id: "dueno", titulo: "Dueno", filtrable: true, valor: (f) => f.dueno, celda: (f) => f.dueno },
    { id: "cantidad", titulo: "Gastos", alinear: "derecha", valor: (f) => f.cantidad, celda: (f) => f.cantidad },
    {
      id: "gastos",
      titulo: "Total gastos",
      alinear: "derecha",
      sumar: "pesos",
      valor: (f) => Math.round(f.gastos),
      celda: (f) => <strong>{moneda(f.gastos)}</strong>,
    },
    {
      id: "ingresos",
      titulo: "Ingresos",
      alinear: "derecha",
      sumar: "pesos",
      valor: (f) => Math.round(f.ingresos),
      celda: (f) => (f.ingresos ? moneda(f.ingresos) : "-"),
    },
    {
      id: "neto",
      titulo: "Neto",
      alinear: "derecha",
      sumar: "pesos",
      valor: (f) => Math.round(f.gastos - f.ingresos),
      celda: (f) => moneda(f.gastos - f.ingresos),
    },
  ];

  return (
    <div className="panel">
      <TablaDatos
        filas={filas}
        columnas={columnas}
        clave={(f) => f.clave}
        nombreArchivo={`gastos-por-vehiculo-${mes}`}
        placeholderBusqueda="Buscar placa o socio..."
        vacio="No hay gastos causados en ese mes."
        acciones={
          <select value={mes} onChange={(e) => setMes(e.target.value)} aria-label="Mes">
            {(meses.includes(mes) ? meses : [mes, ...meses]).map((m) => (
              <option key={m} value={m}>
                {nombreMes(m)}
              </option>
            ))}
          </select>
        }
        detalle={(f) => (
          <table className="tabla tabla-compacta">
            <tbody>
              {f.detalle.map((d, i) => (
                <tr key={i}>
                  <td>{d.descripcion}</td>
                  <td className="dato-sec">{d.categoria}</td>
                  <td className="num">{d.tipo === "INGRESO" ? `+ ${moneda(d.monto)}` : moneda(d.monto)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      />
    </div>
  );
}

/** Cierre de meses y fecha desde la que se registran gastos (solo el rol total). */
function VentanaCierres({ opciones, alCerrar, alCambiar }: { opciones: OpcionesGastos; alCerrar: () => void; alCambiar: () => void }) {
  const [cerrados, setCerrados] = useState(opciones.cerrados);
  const [corte, setCorte] = useState(opciones.corte);
  const [error, setError] = useState<string | null>(null);
  // Meses desde el corte hasta el actual.
  const meses: string[] = [];
  for (let m = opciones.corte.slice(0, 7); m <= hoyColombia().slice(0, 7);) {
    meses.push(m);
    const [a, n] = m.split("-").map(Number);
    m = n === 12 ? `${a + 1}-01` : `${a}-${String(n + 1).padStart(2, "0")}`;
  }
  /** Ejecuta un cambio y avisa a la pantalla. */
  async function hacer(fn: () => Promise<void>) {
    setError(null);
    try {
      await fn();
      alCambiar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
    }
  }
  return (
    <Modal
      titulo="Cierre de meses"
      alCerrar={alCerrar}
      pie={
        <button className="btn-primary" onClick={alCerrar}>
          Listo
        </button>
      }
    >
      {error && <div className="alert danger">{error}</div>}
      <div className="section-desc" style={{ marginBottom: "0.6rem" }}>
        Con el mes cerrado sus gastos no se pueden crear, cambiar ni anular (el reparto queda como esta). La fecha de pago y el link del soporte si se pueden
        completar. Es solo contable: el reparto a socios se aprueba carro por carro y no depende de este cierre. Lo ya repartido no cambia si abres un mes.
      </div>
      <table className="tabla">
        <tbody>
          {meses.reverse().map((m) => (
            <tr key={m}>
              <td>{nombreMes(m)}</td>
              <td>{cerrados.includes(m) ? <Pastilla tono="neutro">Cerrado</Pastilla> : <Pastilla tono="ok">Abierto</Pastilla>}</td>
              <td className="num">
                <button className="btn-link" onClick={() => hacer(async () => setCerrados(await apiGastos.cerrarMes(m, !cerrados.includes(m))))}>
                  {cerrados.includes(m) ? "Abrir" : "Cerrar"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="dato-sec" style={{ margin: "0.8rem 0 0.3rem" }}>
        Desde esta fecha: se registran gastos (y cuentas de viaje de los conductores, tambien de los viajes cargados del Excel de pagos), y en Reparto a socios
        arrancan los fondos de los vehiculos con su saldo inicial (Fondos y reparto &gt; Base y saldo inicial) y la cuenta de cada socio con el suyo.
      </p>
      <div className="detalle-tanqueo-pie">
        <label>
          <span className="dato-sec">Se registran gastos desde (y arrancan los fondos, el reparto y las cuentas de los conductores)</span>
          <input type="date" value={corte} onChange={(e) => setCorte(e.target.value)} />
        </label>
        <button
          className="btn-secondary"
          disabled={!corte || corte === opciones.corte}
          onClick={() => hacer(async () => void (await apiGastos.fijarCorte(corte)))}
        >
          Guardar fecha
        </button>
      </div>
    </Modal>
  );
}

/** Corrige la categoria y la descripcion de un gasto (cualquier origen; no cambia valores ni reparto). */
function VentanaConcepto({ gasto, categorias, alCerrar, alGuardar }: { gasto: Gasto; categorias: string[]; alCerrar: () => void; alGuardar: () => void }) {
  const [categoria, setCategoria] = useState(gasto.categoria);
  const [descripcion, setDescripcion] = useState(gasto.descripcion);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      await apiGastos.concepto(gasto.id, { categoria, descripcion });
      alGuardar();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setGuardando(false);
    }
  };
  return (
    <Modal
      titulo="Editar concepto"
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" disabled={guardando || !descripcion.trim()} onClick={guardar}>
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </>
      }
    >
      <p className="dato-sec" style={{ marginTop: 0 }}>
        Solo cambia la categoria y la descripcion; el valor ({moneda(gasto.monto)}) y el reparto quedan igual.
      </p>
      <div className="form-grid">
        <label>
          <span>Categoria</span>
          <select value={categoria} onChange={(e) => setCategoria(e.target.value as Gasto["categoria"])}>
            {categorias.map((c) => (
              <option key={c} value={c}>
                {NOMBRE_CATEGORIA[c] ?? c}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Descripcion</span>
          <input value={descripcion} maxLength={255} onChange={(e) => setDescripcion(e.target.value)} />
        </label>
      </div>
      {error && <div className="alert error">{error}</div>}
    </Modal>
  );
}

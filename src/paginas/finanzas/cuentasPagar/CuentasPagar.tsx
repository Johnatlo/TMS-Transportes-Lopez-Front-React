/**
 * Pantalla Cuentas por pagar (fase 1): facturas de proveedor, pagos y cartera
 * de proveedores de Transportes Lopez y Transportes M&C.
 *
 * - Facturas: cada una con su total (el gasto), retenciones, neto a pagar,
 *   lo pagado, el saldo y su estado. Clic muestra el detalle, sus pagos y las
 *   acciones (editar, pagar, anular). Toda factura pasa por aqui, de credito o
 *   de contado, y crea su gasto en el libro de Gastos.
 * - Por proveedor: lo que se le debe a cada uno por edades (por vencer, 1-30,
 *   31-60, 61-90 y mas de 90 dias de vencida).
 * - Pagos: los comprobantes de egreso y a que facturas abonaron.
 * - Proveedores y conceptos de retencion (las tarifas y bases minimas).
 * - Facturas credito: el reporte de la contadora por mes o quincena (antes
 *   estaba en Gastos).
 * - Pasar un gasto a mano del libro (con proveedor) a una factura: se abre
 *   el formulario lleno con ?reemplazar=<id del gasto>; al guardarla el gasto
 *   a mano se anula (la factura crea el suyo).
 * - Transportes M&C ve todo y registra, cambia y paga solo lo de su empresa;
 *   los conceptos no los cambia.
 */
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiCuentasPagar, apiGastos } from "../../../api/cliente";
import type { Gasto } from "../../../api/cliente";
import type { ConceptoRetencion, FacturaProveedor, PagoProveedor, Proveedor } from "../../../api/cliente";
import { useDatos } from "../../../ganchos/useDatos";
import { useSesion } from "../../../ganchos/useSesion";
import { Cargando, ErrorCarga } from "../../../componentes/Estado";
import HistorialCambios from "../../../componentes/HistorialCambios";
import Indicador from "../../../componentes/Indicador";
import TablaDatos, { Pastilla } from "../../../componentes/TablaDatos";
import type { Columna, PestanaTabla } from "../../../componentes/TablaDatos";
import { NOMBRE_EMPRESA } from "../gastos/nombres";
import FormularioConcepto from "./FormularioConcepto";
import FormularioFactura from "./FormularioFactura";
import FormularioPago from "./FormularioPago";
import FormularioProveedor from "./FormularioProveedor";
import ReporteFacturas from "../gastos/ReporteFacturas";
import { EDADES, NOMBRE_EDAD, NOMBRE_ESTADO, NOMBRE_FORMA_PAGO } from "./retenciones";
import { fechaCorta, hoyColombia, moneda } from "../../../formato";
import { confirmar } from "../../../componentes/Confirmar";

type Vista = "facturas" | "edades" | "pagos" | "facturasCredito" | "proveedores" | "conceptos";

/** Color de la pastilla de cada estado. */
const TONO_ESTADO = { PENDIENTE: "neutro", PARCIAL: "amarillo", VENCIDA: "error", PAGADA: "ok", ANULADA: "neutro" } as const;

/** Pantalla de cuentas por pagar. */
export default function CuentasPagar() {
  const { usuario } = useSesion();
  const soloMyc = usuario?.rol === "MYC";
  const [parametros, setParametros] = useSearchParams();
  const carga = useDatos(() => Promise.all([apiCuentasPagar.opciones(), apiCuentasPagar.facturas(), apiCuentasPagar.pagos(), apiGastos.opciones()]), []);
  const [vista, setVista] = useState<Vista>("facturas");
  const [formFactura, setFormFactura] = useState<{ factura: FacturaProveedor | null; reemplaza?: Gasto } | null>(null);
  // Un gasto a mano del libro que se pasa a factura (?reemplazar=<id>): se abre el formulario lleno con sus datos.
  const idReemplazo = Number(parametros.get("reemplazar")) || null;
  const reemplazo = useDatos(
    () => (idReemplazo ? apiGastos.listar().then((l) => l.find((g) => g.id === idReemplazo) ?? null) : Promise.resolve(null)),
    [idReemplazo],
  );
  const [formPago, setFormPago] = useState<{ inicial: FacturaProveedor | null; pago?: PagoProveedor } | null>(null);
  const [formProveedor, setFormProveedor] = useState<{ proveedor: Proveedor | null } | null>(null);
  const [formConcepto, setFormConcepto] = useState<{ concepto: ConceptoRetencion | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (carga.cargando && !carga.datos) return <Cargando que="las cuentas por pagar" />;
  if (carga.error || !carga.datos) return <ErrorCarga mensaje={carga.error ?? "Sin datos"} alReintentar={carga.recargar} />;
  const [{ conceptos, proveedores }, facturas, pagos, opcionesGastos] = carga.datos;
  const hoy = hoyColombia();
  const conSaldo = facturas.filter((f) => !f.anulada && f.saldo > 0);
  const vencidas = conSaldo.filter((f) => f.diasVencida > 0);
  const semana = conSaldo.filter((f) => f.diasVencida <= 0 && f.diasVencida >= -7);
  const delMes = facturas.filter((f) => !f.anulada && f.fecha.startsWith(hoy.slice(0, 7)));
  const suma = (l: FacturaProveedor[], v: (f: FacturaProveedor) => number) => l.reduce((s, f) => s + v(f), 0);
  const puedeCambiar = (empresa: string) => !soloMyc || empresa === "MYC";
  const facturaPedida = facturas.find((f) => f.id === Number(parametros.get("factura")));

  /** Ejecuta una accion y recarga. */
  async function accion(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
      carga.recargar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
    }
  }

  const columnas: Columna<FacturaProveedor>[] = [
    { id: "fecha", titulo: "Fecha", valor: (f) => f.fecha, celda: (f) => fechaCorta(f.fecha) },
    {
      id: "empresa",
      titulo: "Empresa",
      filtrable: true,
      valor: (f) => NOMBRE_EMPRESA[f.empresa],
      celda: (f) => <Pastilla tono={f.empresa === "MYC" ? "morado" : "azul"}>{NOMBRE_EMPRESA[f.empresa]}</Pastilla>,
    },
    {
      id: "proveedor",
      titulo: "Proveedor",
      filtrable: true,
      valor: (f) => f.proveedor,
      // El numero y la descripcion se ven debajo del proveedor: tambien se buscan.
      buscar: (f) => `${f.numero} ${f.descripcion ?? ""}`,
      celda: (f) => (
        <>
          <span className="principal">{f.proveedor}</span>
          <span className="dato-sec">
            Fact. {f.numero} · {f.descripcion}
          </span>
        </>
      ),
    },
    {
      id: "tipo",
      titulo: "Tipo",
      filtrable: true,
      valor: (f) => (f.contado ? "Contado" : "Credito"),
      celda: (f) => <Pastilla tono={f.contado ? "verde" : "neutro"}>{f.contado ? "Contado" : "Credito"}</Pastilla>,
    },
    { id: "total", titulo: "Total (gasto)", alinear: "derecha", valor: (f) => f.total, celda: (f) => moneda(f.total) },
    {
      id: "retenciones",
      titulo: "Retenciones",
      alinear: "derecha",
      valor: (f) => f.retefuente + f.reteiva + f.reteica,
      celda: (f) => moneda(f.retefuente + f.reteiva + f.reteica),
    },
    { id: "neto", titulo: "A pagar", alinear: "derecha", valor: (f) => f.neto, celda: (f) => moneda(f.neto) },
    { id: "saldo", titulo: "Saldo", alinear: "derecha", valor: (f) => f.saldo, celda: (f) => <strong>{moneda(f.saldo)}</strong> },
    {
      id: "vence",
      titulo: "Vence",
      valor: (f) => f.vencimiento,
      celda: (f) => (
        <>
          <span className={f.estado === "VENCIDA" ? "texto-vencido" : undefined}>{fechaCorta(f.vencimiento)}</span>
          {f.estado === "VENCIDA" && <span className="dato-sec">hace {f.diasVencida} dia(s)</span>}
        </>
      ),
    },
    {
      id: "estado",
      titulo: "Estado",
      filtrable: true,
      valor: (f) => NOMBRE_ESTADO[f.estado],
      celda: (f) => <Pastilla tono={TONO_ESTADO[f.estado]}>{NOMBRE_ESTADO[f.estado]}</Pastilla>,
    },
  ];
  const pestanas: PestanaTabla<FacturaProveedor>[] = [
    { id: "pendientes", etiqueta: "Por pagar", incluye: (f) => !f.anulada && f.saldo > 0 },
    { id: "vencidas", etiqueta: "Vencidas", incluye: (f) => f.estado === "VENCIDA" },
    { id: "pagadas", etiqueta: "Pagadas", incluye: (f) => f.estado === "PAGADA" },
    { id: "todas", etiqueta: "Todas", incluye: (f) => !f.anulada },
    { id: "anuladas", etiqueta: "Anuladas", incluye: (f) => f.anulada },
  ];

  return (
    <>
      <div className="tarjeta indicadores" style={{ marginBottom: "0.75rem" }}>
        <Indicador dinero titulo="Por pagar" valor={moneda(suma(conSaldo, (f) => f.saldo))} detalle={`${conSaldo.length} factura(s) con saldo`} />
        <Indicador
          dinero
          titulo="Vencido"
          valor={moneda(suma(vencidas, (f) => f.saldo))}
          detalle={`${vencidas.length} factura(s)`}
          alerta={vencidas.length > 0}
        />
        <Indicador dinero titulo="Vence esta semana" valor={moneda(suma(semana, (f) => f.saldo))} detalle={`${semana.length} factura(s)`} />
        <Indicador
          dinero
          titulo="Retenciones del mes"
          valor={moneda(suma(delMes, (f) => f.retefuente + f.reteiva + f.reteica))}
          detalle="se le deben a la DIAN y al municipio"
        />
      </div>
      {error && <div className="alert danger">{error}</div>}
      <div className="barra-envio">
        <button className="btn-primary boton-con-texto" onClick={() => setFormFactura({ factura: null })}>
          Nueva factura
        </button>
        <button className="btn-secondary boton-con-texto" onClick={() => setFormPago({ inicial: null })} disabled={!conSaldo.length}>
          Registrar pago
        </button>
        <div className="selector-vista" role="group" aria-label="Vista">
          {(
            [
              ["facturas", "Facturas"],
              ["edades", "Por proveedor"],
              ["pagos", "Pagos"],
              ["facturasCredito", "Facturas credito"],
              ["proveedores", "Proveedores"],
              ["conceptos", "Conceptos de retencion"],
            ] as Array<[Vista, string]>
          ).map(([id, etiqueta]) => (
            <button key={id} type="button" className={vista === id ? "activo" : ""} onClick={() => setVista(id)}>
              {etiqueta}
            </button>
          ))}
        </div>
      </div>

      {vista === "facturas" && (
        <div className="panel">
          <TablaDatos
            filas={facturas}
            columnas={columnas}
            clave={(f) => f.id}
            pestanas={pestanas}
            pestanaInicial={facturaPedida ? "todas" : undefined}
            busquedaInicial={facturaPedida?.numero}
            nombreArchivo={`cuentas-por-pagar-${hoy}`}
            placeholderBusqueda="Buscar proveedor, factura, descripcion..."
            vacio="No hay facturas con estos criterios."
            claseFila={(f) => (f.anulada ? "fila-inactiva" : undefined)}
            detalle={(f) => (
              <DetalleFactura
                f={f}
                soloLectura={!puedeCambiar(f.empresa)}
                alEditar={() => setFormFactura({ factura: f })}
                alPagar={() => setFormPago({ inicial: f })}
                alCorregirPago={(pagoId) => {
                  const pago = pagos.find((p) => p.id === pagoId);
                  if (pago) setFormPago({ inicial: null, pago });
                }}
                alAnular={async () =>
                  (await confirmar(`¿Anular la factura ${f.numero} de ${f.proveedor}? Su gasto tambien se anula.`)) &&
                  accion(() => apiCuentasPagar.anularFactura(f.id))
                }
                alEliminar={async () =>
                  (await confirmar(
                    `¿Eliminar la factura ${f.numero} de ${f.proveedor}? Se borra del todo, con su gasto${f.pagos.length ? " y sus pagos" : ""}. No queda como anulada.`,
                  )) && accion(() => apiCuentasPagar.eliminarFactura(f.id))
                }
              />
            )}
          />
        </div>
      )}
      {vista === "edades" && <PorEdades facturas={conSaldo} />}
      {vista === "facturasCredito" && <ReporteCredito soloMyc={soloMyc} />}
      {vista === "pagos" && (
        <TablaPagos
          pagos={pagos}
          puedeCambiar={puedeCambiar}
          alEditar={(p) => setFormPago({ inicial: null, pago: p })}
          alAnular={(p) => accion(() => apiCuentasPagar.anularPago(p.id))}
        />
      )}
      {vista === "proveedores" && (
        <TablaProveedores
          proveedores={proveedores}
          conceptos={conceptos}
          alNuevo={() => setFormProveedor({ proveedor: null })}
          alEditar={(p) => setFormProveedor({ proveedor: p })}
        />
      )}
      {vista === "conceptos" && (
        <TablaConceptos
          conceptos={conceptos}
          puedeCambiar={!soloMyc}
          alNuevo={() => setFormConcepto({ concepto: null })}
          alEditar={(c) => setFormConcepto({ concepto: c })}
        />
      )}

      {/* El gasto que se pidio pasar a factura (desde Gastos): se abre una vez. */}
      {!formFactura && reemplazo.datos && (
        <FormularioFactura
          factura={null}
          reemplaza={reemplazo.datos}
          opciones={opcionesGastos}
          conceptos={conceptos}
          proveedores={proveedores}
          soloMyc={soloMyc}
          alCerrar={() => setParametros({})}
          alGuardar={() => {
            setParametros({});
            carga.recargar();
          }}
        />
      )}
      {formFactura && (
        <FormularioFactura
          factura={formFactura.factura}
          opciones={opcionesGastos}
          conceptos={conceptos}
          proveedores={proveedores}
          soloMyc={soloMyc}
          alCerrar={() => setFormFactura(null)}
          alGuardar={() => {
            setFormFactura(null);
            carga.recargar();
          }}
        />
      )}
      {formPago && (
        <FormularioPago
          facturas={facturas}
          proveedores={proveedores}
          inicial={formPago.inicial}
          pago={formPago.pago ?? null}
          soloMyc={soloMyc}
          alCerrar={() => setFormPago(null)}
          alGuardar={() => {
            setFormPago(null);
            carga.recargar();
          }}
        />
      )}
      {formProveedor && (
        <FormularioProveedor
          proveedor={formProveedor.proveedor}
          conceptos={conceptos}
          alCerrar={() => setFormProveedor(null)}
          alGuardar={() => {
            setFormProveedor(null);
            carga.recargar();
          }}
        />
      )}
      {formConcepto && (
        <FormularioConcepto
          concepto={formConcepto.concepto}
          alCerrar={() => setFormConcepto(null)}
          alGuardar={() => {
            setFormConcepto(null);
            carga.recargar();
          }}
        />
      )}
    </>
  );
}

/** Detalle de una factura: retenciones, gasto, pagos y acciones. */
function DetalleFactura({
  f,
  soloLectura,
  alEditar,
  alPagar,
  alCorregirPago,
  alAnular,
  alEliminar,
}: {
  f: FacturaProveedor;
  soloLectura: boolean;
  alEditar: () => void;
  alPagar: () => void;
  alCorregirPago: (pagoId: number) => void;
  alAnular: () => void;
  /** Borra la factura del todo, con su gasto y sus pagos. */
  alEliminar: () => void;
}) {
  return (
    <div className="detalle-tanqueo" onClick={(e) => e.stopPropagation()}>
      <div className="reparto-gasto">
        {(
          [
            ["Subtotal", f.subtotal],
            ["IVA", f.iva],
            ["Total (gasto)", f.total],
            ["Retefuente", -f.retefuente],
            ["ReteIVA", -f.reteiva],
            ["ReteICA", -f.reteica],
            ["A pagar", f.neto],
            ["Pagado", f.pagado],
            ["Saldo", f.saldo],
          ] as Array<[string, number]>
        ).map(([nombre, valor]) => (
          <span key={nombre} className="reparto-gasto-parte">
            <span className="dato-sec">{nombre}</span>
            <strong>{moneda(valor)}</strong>
          </span>
        ))}
      </div>
      <p className="dato-sec" style={{ marginTop: "0.4rem" }}>
        {f.contado ? "De contado" : "A credito"} · NIT {f.nit} · {f.concepto ? `Concepto: ${f.concepto}` : "Sin concepto de retencion"}
        {f.retencionesManual ? " · retenciones escritas a mano" : ""} · Registro: {f.creadoPor ?? "-"}
        {f.soporteUrl && (
          <>
            {" · "}
            <a href={f.soporteUrl} target="_blank" rel="noreferrer">
              Soporte
            </a>
          </>
        )}
      </p>
      {f.pagos.length > 0 && (
        <ul className="dato-sec" style={{ margin: "0.3rem 0" }}>
          {f.pagos.map((p) => (
            <li key={p.pagoId}>
              Pago {fechaCorta(p.fecha)} · {NOMBRE_FORMA_PAGO[p.forma]}
              {p.referencia ? ` ${p.referencia}` : ""}: {moneda(p.valor)}
              {!f.anulada && !soloLectura && (
                <>
                  {" "}
                  <button type="button" className="btn-link" onClick={() => alCorregirPago(p.pagoId)}>
                    Corregir fecha o factura
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <div style={{ marginTop: "0.4rem" }}>
        <HistorialCambios tabla="facturas_proveedor" id={f.id} titulo={`Factura ${f.numero}`} />
      </div>
      {!f.anulada && !soloLectura && (
        <div className="detalle-tanqueo-pie">
          {f.saldo > 0 && (
            <button className="btn-primary" onClick={alPagar}>
              Registrar pago
            </button>
          )}
          <button className="btn-secondary" onClick={alEditar}>
            Editar
          </button>
          {f.pagos.length === 0 && (
            <button className="btn-secondary" onClick={alAnular}>
              Anular
            </button>
          )}
          <button className="btn-link" onClick={alEliminar}>
            Eliminar
          </button>
        </div>
      )}
      {f.anulada && !soloLectura && (
        <div className="detalle-tanqueo-pie">
          <button className="btn-link" onClick={alEliminar}>
            Eliminar
          </button>
        </div>
      )}
      {soloLectura && <p className="dato-sec">Factura de Transportes Lopez: solo se consulta.</p>}
    </div>
  );
}

/** Lo que se le debe a cada proveedor por edades de la deuda. */
function PorEdades({ facturas }: { facturas: FacturaProveedor[] }) {
  type Fila = { clave: string; proveedor: string; empresa: FacturaProveedor["empresa"]; total: number; facturas: number } & Record<string, number | string>;
  const filas = new Map<string, Fila>();
  for (const f of facturas) {
    const clave = `${f.proveedorId}|${f.empresa}`;
    const fila =
      filas.get(clave) ??
      ({ clave, proveedor: f.proveedor, empresa: f.empresa, total: 0, facturas: 0, ...Object.fromEntries(EDADES.map((e) => [e, 0])) } as Fila);
    fila[f.edad] = (fila[f.edad] as number) + f.saldo;
    fila.total += f.saldo;
    fila.facturas += 1;
    filas.set(clave, fila);
  }
  const columnas: Columna<Fila>[] = [
    {
      id: "proveedor",
      titulo: "Proveedor",
      valor: (r) => r.proveedor,
      celda: (r) => (
        <>
          <span className="principal">{r.proveedor}</span>
          <span className="dato-sec">{r.facturas} factura(s)</span>
        </>
      ),
    },
    { id: "empresa", titulo: "Empresa", filtrable: true, valor: (r) => NOMBRE_EMPRESA[r.empresa], celda: (r) => NOMBRE_EMPRESA[r.empresa] },
    ...EDADES.map((e): Columna<Fila> => ({
      id: e,
      titulo: NOMBRE_EDAD[e],
      alinear: "derecha",
      valor: (r) => r[e] as number,
      celda: (r) => ((r[e] as number) ? <span className={e === "POR_VENCER" ? undefined : "texto-vencido"}>{moneda(r[e] as number)}</span> : "-"),
    })),
    { id: "total", titulo: "Total", alinear: "derecha", valor: (r) => r.total, celda: (r) => <strong>{moneda(r.total)}</strong> },
  ];
  return (
    <div className="panel">
      <TablaDatos
        filas={[...filas.values()].sort((a, b) => b.total - a.total)}
        columnas={columnas}
        clave={(r) => r.clave}
        nombreArchivo={`proveedores-por-edades-${hoyColombia()}`}
        placeholderBusqueda="Buscar proveedor..."
        vacio="No se le debe a ningun proveedor."
      />
    </div>
  );
}

/** Pagos a proveedores con las facturas que abonaron. */
function TablaPagos({
  pagos,
  puedeCambiar,
  alEditar,
  alAnular,
}: {
  pagos: PagoProveedor[];
  puedeCambiar: (empresa: string) => boolean;
  alEditar: (p: PagoProveedor) => void;
  alAnular: (p: PagoProveedor) => void;
}) {
  const columnas: Columna<PagoProveedor>[] = [
    { id: "fecha", titulo: "Fecha", valor: (p) => p.fecha, celda: (p) => fechaCorta(p.fecha) },
    { id: "empresa", titulo: "Empresa", filtrable: true, valor: (p) => NOMBRE_EMPRESA[p.empresa], celda: (p) => NOMBRE_EMPRESA[p.empresa] },
    { id: "proveedor", titulo: "Proveedor", filtrable: true, valor: (p) => p.proveedor, celda: (p) => <span className="principal">{p.proveedor}</span> },
    {
      id: "forma",
      titulo: "Forma",
      filtrable: true,
      valor: (p) => NOMBRE_FORMA_PAGO[p.forma],
      celda: (p) => `${NOMBRE_FORMA_PAGO[p.forma]}${p.referencia ? ` · ${p.referencia}` : ""}`,
    },
    { id: "facturas", titulo: "Facturas", valor: (p) => p.facturas.map((f) => f.numero).join(", "), celda: (p) => p.facturas.map((f) => f.numero).join(", ") },
    { id: "valor", titulo: "Valor", alinear: "derecha", valor: (p) => p.valor, celda: (p) => <strong>{moneda(p.valor)}</strong> },
    { id: "registro", titulo: "Registro", valor: (p) => p.creadoPor ?? "", celda: (p) => <span className="dato-sec">{p.creadoPor ?? "-"}</span> },
  ];
  return (
    <div className="panel">
      <TablaDatos
        filas={pagos}
        columnas={columnas}
        clave={(p) => p.id}
        pestanas={[
          { id: "vigentes", etiqueta: "Pagos", incluye: (p) => !p.anulado },
          { id: "anulados", etiqueta: "Anulados", incluye: (p) => p.anulado },
        ]}
        nombreArchivo={`pagos-proveedores-${hoyColombia()}`}
        placeholderBusqueda="Buscar proveedor, factura, referencia..."
        vacio="No hay pagos."
        claseFila={(p) => (p.anulado ? "fila-inactiva" : undefined)}
        detalle={(p) => (
          <div className="detalle-tanqueo" onClick={(e) => e.stopPropagation()}>
            <ul className="dato-sec" style={{ margin: 0 }}>
              {p.facturas.map((f) => (
                <li key={f.facturaId}>
                  Factura {f.numero}: {moneda(f.valor)}
                </li>
              ))}
            </ul>
            {p.nota && <p className="dato-sec">{p.nota}</p>}
            {!p.anulado && puedeCambiar(p.empresa) && (
              <div className="detalle-tanqueo-pie">
                <button className="btn-primary" onClick={() => alEditar(p)}>
                  Editar pago
                </button>
                <button
                  className="btn-secondary"
                  onClick={async () =>
                    (await confirmar(`¿Anular el pago de ${moneda(p.valor)} a ${p.proveedor}? Sus facturas vuelven a quedar con saldo.`)) && alAnular(p)
                  }
                >
                  Anular pago
                </button>
              </div>
            )}
          </div>
        )}
      />
    </div>
  );
}

/** Proveedores con lo que se les debe. */
function TablaProveedores({
  proveedores,
  conceptos,
  alNuevo,
  alEditar,
}: {
  proveedores: Proveedor[];
  conceptos: ConceptoRetencion[];
  alNuevo: () => void;
  alEditar: (p: Proveedor) => void;
}) {
  const concepto = (id: number | null) => conceptos.find((c) => c.id === id)?.nombre ?? "-";
  const columnas: Columna<Proveedor>[] = [
    {
      id: "nombre",
      titulo: "Proveedor",
      valor: (p) => p.nombre,
      celda: (p) => (
        <>
          <span className="principal">{p.nombre}</span>
          <span className="dato-sec">NIT {p.nit}</span>
        </>
      ),
    },
    { id: "concepto", titulo: "Concepto", filtrable: true, valor: (p) => concepto(p.conceptoId), celda: (p) => concepto(p.conceptoId) },
    {
      id: "condiciones",
      titulo: "Retenciones",
      valor: (p) =>
        [p.autorretenedor && "Autorretenedor", !p.responsableIva && "No responsable de IVA", !p.aplicaReteIca && "Sin ReteICA"].filter(Boolean).join(", "),
      celda: (p) =>
        [p.autorretenedor && "Autorretenedor", !p.responsableIva && "No responsable de IVA", !p.aplicaReteIca && "Sin ReteICA"].filter(Boolean).join(", ") || (
          <span className="dato-sec">Normal</span>
        ),
    },
    { id: "credito", titulo: "Credito", alinear: "derecha", valor: (p) => p.diasCredito, celda: (p) => `${p.diasCredito} dias` },
    { id: "saldo", titulo: "Se le debe", alinear: "derecha", valor: (p) => p.saldo, celda: (p) => (p.saldo ? <strong>{moneda(p.saldo)}</strong> : "-") },
  ];
  return (
    <div className="panel">
      <TablaDatos
        filas={proveedores}
        columnas={columnas}
        clave={(p) => p.id}
        pestanas={[
          { id: "activos", etiqueta: "Activos", incluye: (p) => p.activo },
          { id: "inactivos", etiqueta: "Inactivos", incluye: (p) => !p.activo },
        ]}
        placeholderBusqueda="Buscar nombre o NIT..."
        vacio="No hay proveedores. Crea el primero."
        alClicFila={alEditar}
        acciones={
          <button className="btn-primary" onClick={alNuevo}>
            Nuevo proveedor
          </button>
        }
      />
    </div>
  );
}

/** Conceptos de retencion: tarifas y bases minimas. */
function TablaConceptos({
  conceptos,
  puedeCambiar,
  alNuevo,
  alEditar,
}: {
  conceptos: ConceptoRetencion[];
  puedeCambiar: boolean;
  alNuevo: () => void;
  alEditar: (c: ConceptoRetencion) => void;
}) {
  const columnas: Columna<ConceptoRetencion>[] = [
    { id: "nombre", titulo: "Concepto", valor: (c) => c.nombre, celda: (c) => <span className="principal">{c.nombre}</span> },
    { id: "fuente", titulo: "Retefuente", alinear: "derecha", valor: (c) => c.tarifaRetefuente, celda: (c) => `${c.tarifaRetefuente} %` },
    { id: "base", titulo: "Base minima (sin IVA)", alinear: "derecha", valor: (c) => c.baseMinima, celda: (c) => moneda(c.baseMinima) },
    {
      id: "iva",
      titulo: "ReteIVA",
      alinear: "derecha",
      valor: (c) => (c.aplicaReteIva ? c.tarifaReteIva : 0),
      celda: (c) => (c.aplicaReteIva ? `${c.tarifaReteIva} %` : "No"),
    },
    {
      id: "ica",
      titulo: "ReteICA",
      alinear: "derecha",
      valor: (c) => c.tarifaReteIca,
      celda: (c) => (c.tarifaReteIca ? `${c.tarifaReteIca} por mil desde ${moneda(c.baseMinimaIca)}` : <span className="texto-vencido">Sin tarifa</span>),
    },
  ];
  const sinIca = conceptos.filter((c) => c.activo && c.tarifaReteIca <= 0 && c.tarifaRetefuente > 0).length;
  return (
    <div className="panel">
      {sinIca > 0 && (
        <div className="alert info">
          {sinIca} concepto(s) no tienen tarifa de ReteICA: ponle la de tu municipio (por mil) para que se calcule. Las bases minimas de arranque son de $
          500.000 sin IVA; ajustalas si tu contadora usa otras.
        </div>
      )}
      <TablaDatos
        filas={conceptos}
        columnas={columnas}
        clave={(c) => c.id}
        pestanas={[
          { id: "activos", etiqueta: "Activos", incluye: (c) => c.activo },
          { id: "inactivos", etiqueta: "Inactivos", incluye: (c) => !c.activo },
        ]}
        vacio="No hay conceptos."
        alClicFila={puedeCambiar ? alEditar : undefined}
        acciones={
          puedeCambiar ? (
            <button className="btn-primary" onClick={alNuevo}>
              Nuevo concepto
            </button>
          ) : undefined
        }
      />
    </div>
  );
}

/** Facturas credito para la contadora (mes o quincena): las del libro de gastos marcadas como credito. */
function ReporteCredito({ soloMyc }: { soloMyc: boolean }) {
  const carga = useDatos(() => apiGastos.listar(), []);
  if (carga.cargando && !carga.datos) return <Cargando que="las facturas credito" />;
  if (carga.error || !carga.datos) return <ErrorCarga mensaje={carga.error ?? "Sin datos"} alReintentar={carga.recargar} />;
  return <ReporteFacturas gastos={carga.datos} soloMyc={soloMyc} />;
}

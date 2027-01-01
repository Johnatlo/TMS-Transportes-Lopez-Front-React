/**
 * Liquidacion a un dueno (docs/Liq duenos ejemplo.xlsx), como la de Pago a
 * terceros: se elige el grupo (y, si se quiere, un solo carro del grupo: los
 * carros en sociedad tienen duenos distintos y se pagan aparte) y sus viajes, se escriben los conceptos, se ve el
 * total y se descarga en Excel; "Registrar pago" ademas marca los viajes como
 * pagados al dueno y guarda la liquidacion. Lo que no se pague pasa como saldo
 * pendiente a la siguiente.
 *
 * Gastos de los carros (Celso, Miller, Luisa: se les paga cada semana): salen
 * los gastos del libro que le tocaron a los carros del grupo y aun no se le han
 * descontado; se marcan los que se descuentan ahora y los demas quedan para la
 * siguiente liquidacion.
 *
 * Salen los viajes sin fecha de pago al dueno y los que ya la tienen (la fecha
 * en que se le va a pagar, de los ultimos 30 dias o futura) pero no estan en
 * ninguna liquidacion; se filtran por esa fecha.
 *
 * Los conceptos que se van escribiendo quedan como borrador en este navegador
 * hasta que se registra.
 */
import { useEffect, useState } from "react";
import { apiSeguimiento } from "../../../api/cliente";
import type { ConceptoLiquidacion, FilaRentabilidad, GastoDueno, LiquidacionDueno } from "../../../api/cliente";
import { useDatos } from "../../../ganchos/useDatos";
import Modal from "../../../componentes/Modal";
import { Pastilla } from "../../../componentes/TablaDatos";
import { numeroONulo } from "./liquidacionTerceros";
import { armarLiquidacionDueno, conceptoDeGasto, conceptosAutomaticos, evaluarExpresion, tituloCuenta } from "./liquidacionDuenos";
import { descargarLiquidacionDueno } from "./excelLiquidacionDueno";
import LinksViaje from "../../../componentes/LinksViaje";
import { fechaCorta, hoyColombia, moneda } from "../../../formato";
import { confirmar } from "../../../componentes/Confirmar";

/** Un concepto escrito a mano: la cuenta va en texto y "suma" dice si se le suma o descuenta. */
interface ConceptoEscrito {
  descripcion: string;
  valor: string;
  suma: boolean;
}

const VACIO: ConceptoEscrito = { descripcion: "", valor: "", suma: false };
/** Donde queda el borrador de un grupo en este navegador. */
const claveBorrador = (grupo: string) => `tms-liquidacion-dueno-${grupo}`;

/** Borrador guardado de un grupo (el navegador puede no dejar leerlo). */
function leerBorrador(grupo: string): ConceptoEscrito[] {
  try {
    const guardado: unknown = JSON.parse(localStorage.getItem(claveBorrador(grupo)) ?? "[]");
    return Array.isArray(guardado) ? (guardado as ConceptoEscrito[]) : [];
  } catch {
    return [];
  }
}

/** Guarda o borra el borrador de un grupo. */
function guardarBorrador(grupo: string, conceptos: ConceptoEscrito[]) {
  try {
    if (conceptos.length) localStorage.setItem(claveBorrador(grupo), JSON.stringify(conceptos));
    else localStorage.removeItem(claveBorrador(grupo));
  } catch {
    // Sin borrador: se pierde lo escrito si se cierra la ventana.
  }
}

/** Llave de un gasto pendiente (la causacion de un gasto en un carro). */
const llaveGasto = (g: GastoDueno) => `${g.gastoId}|${g.vehiculoId}|${g.fecha}`;
/** Fecha valida "AAAA-MM-DD". */
const esFecha = (f: string) => /^\d{4}-\d{2}-\d{2}$/.test(f);

/** Sirve el concepto para liquidar: tiene descripcion y una cuenta que se entiende. */
const conceptoValido = (c: ConceptoEscrito) => !!c.descripcion.trim() && evaluarExpresion(c.valor) !== null;
/** Renglon a medio escribir o con una cuenta que no se entiende. */
const conceptoIncompleto = (c: ConceptoEscrito) => (c.descripcion.trim() !== "" || c.valor.trim() !== "") && !conceptoValido(c);

/** Ventana de la liquidacion a un dueno. */
export default function LiquidarDueno({
  filas,
  grupos,
  grupoInicial,
  alCerrar,
  alGuardar,
}: {
  filas: FilaRentabilidad[];
  grupos: string[];
  grupoInicial: string;
  alCerrar: () => void;
  alGuardar: () => void;
}) {
  const historial = useDatos(() => apiSeguimiento.liquidacionesDuenos(), []);
  const [grupo, setGrupo] = useState(grupoInicial);
  const [nombre, setNombre] = useState(grupoInicial);
  // Viajes ya liquidados (en cualquier liquidacion) y desde cuando se tienen en cuenta las fechas de pago.
  const liquidados = new Set((historial.datos ?? []).flatMap((l) => l.filas.map((f) => f.id)));
  const desdePago = new Date(Date.parse(`${hoyColombia()}T12:00:00Z`) - 30 * 86_400_000).toISOString().slice(0, 10);
  const sinPagar = (g: string) =>
    filas
      .filter((f) => f.grupo === g && f.valorEmpresa > 0 && !liquidados.has(f.id) && (!f.fechaPagoBeneficiario || f.fechaPagoBeneficiario >= desdePago))
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id);
  /** Marcados de entrada: los que el cliente ya pago. */
  const cobrados = (g: string) =>
    new Set(
      sinPagar(g)
        .filter((f) => f.fechaPagoEmpresa)
        .map((f) => f.id),
    );
  const [marcados, setMarcados] = useState<Set<number>>(() => cobrados(grupoInicial));
  // Un solo carro del grupo ("" = todos).
  const [placa, setPlaca] = useState("");
  const [fecha, setFecha] = useState(hoyColombia());
  const [pagado, setPagado] = useState("");
  const [escritos, setEscritos] = useState<ConceptoEscrito[]>(() => leerBorrador(grupoInicial));
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Gastos de los carros: desde que fecha se cuentan (la primera vez; despues queda fija) y los que se descuentan ahora.
  const [gastosDesde, setGastosDesde] = useState(() => `${hoyColombia().slice(0, 7)}-01`);
  const [gastosMarcados, setGastosMarcados] = useState<Set<string>>(new Set());
  const pendientes = useDatos(
    () => (esFecha(fecha) && esFecha(gastosDesde) ? apiSeguimiento.gastosDueno(grupo, gastosDesde, fecha) : Promise.resolve(null)),
    [grupo, gastosDesde, fecha],
  );

  useEffect(() => guardarBorrador(grupo, escritos), [grupo, escritos]);

  const placasGrupo = [...new Set(sinPagar(grupo).map((f) => f.placa))].sort();
  // Por la fecha de pago al dueno: "" = todos, "-" = sin fecha, o una fecha.
  const [pagoDueno, setPagoDueno] = useState("");
  const delCarro = sinPagar(grupo).filter((f) => !placa || f.placa === placa);
  const fechasPago = [...new Set(delCarro.map((f) => f.fechaPagoBeneficiario).filter((x): x is string => !!x))].sort().reverse();
  const viajes = delCarro.filter((f) => !pagoDueno || (pagoDueno === "-" ? !f.fechaPagoBeneficiario : f.fechaPagoBeneficiario === pagoDueno));
  const todosVisibles = viajes.length > 0 && viajes.every((v) => marcados.has(v.id));
  const elegidos = viajes.filter((v) => marcados.has(v.id));
  // Con un carro elegido: sus liquidaciones (de ahi sale su saldo pendiente); si no, las del grupo.
  const delGrupo = (historial.datos ?? []).filter((l) => l.grupo === grupo && (!placa || l.filas.every((f) => f.placa === placa)));
  const automaticos = conceptosAutomaticos(elegidos, delGrupo[0] ?? null);
  const manuales: ConceptoLiquidacion[] = escritos.filter(conceptoValido).map((c) => {
    const v = evaluarExpresion(c.valor) ?? 0;
    return { descripcion: c.descripcion.trim(), expresion: c.valor, valor: c.suma ? v : -v };
  });
  const gastosVisibles = (pendientes.datos?.gastos ?? []).filter((g) => !placa || g.placa === placa);
  const gastosElegidos = gastosVisibles.filter((g) => gastosMarcados.has(llaveGasto(g)));
  const deGastos = gastosElegidos.map((g) => conceptoDeGasto(g, g.pendiente));
  // Mismo orden que guarda el servidor: automaticos, escritos y los gastos.
  const conceptos = [...automaticos, ...manuales, ...deGastos];
  const valorPagado = numeroONulo(pagado);
  const l = armarLiquidacionDueno(elegidos, conceptos, { grupo, nombre: nombre.trim() || grupo, fecha, pagado: valorPagado });
  const incompletos = escritos.filter(conceptoIncompleto).length;
  // El saldo pendiente sale de la liquidacion anterior: hay que esperar a tenerla.
  const bloqueado =
    enviando ||
    historial.cargando ||
    !!historial.error ||
    pendientes.cargando ||
    !fecha ||
    (l.filas.length === 0 && gastosElegidos.length === 0) ||
    incompletos > 0;

  /** Cambia de grupo con sus viajes cobrados y su borrador. */
  function elegirGrupo(g: string) {
    setGrupo(g);
    setNombre(g);
    setPlaca("");
    setPagoDueno("");
    setMarcados(cobrados(g));
    setEscritos(leerBorrador(g));
    setPagado("");
    setGastosMarcados(new Set());
  }

  const alternarGasto = (g: GastoDueno) =>
    setGastosMarcados((m) => {
      const n = new Set(m);
      if (n.has(llaveGasto(g))) n.delete(llaveGasto(g));
      else n.add(llaveGasto(g));
      return n;
    });
  const todosGastos = gastosVisibles.length > 0 && gastosElegidos.length === gastosVisibles.length;
  const totalGastosPendientes = gastosVisibles.reduce((s, g) => s + g.pendiente, 0);
  const totalGastosElegidos = gastosElegidos.reduce((s, g) => s + g.pendiente, 0);

  /** Filtra por la fecha de pago al dueno: con una fecha, se marcan esos viajes y la liquidacion va con esa fecha. */
  function elegirPagoDueno(p: string) {
    setPagoDueno(p);
    if (p && p !== "-") {
      setFecha(p);
      setMarcados(new Set(delCarro.filter((f) => f.fechaPagoBeneficiario === p).map((f) => f.id)));
    }
  }

  /** Liquida solo un carro del grupo: sus viajes cobrados, y a su nombre. */
  function elegirPlaca(p: string) {
    setPlaca(p);
    setNombre(p ? `${grupo} ${p}` : grupo);
    setMarcados(new Set([...cobrados(grupo)].filter((id) => !p || filas.find((f) => f.id === id)?.placa === p)));
  }

  const alternar = (id: number) =>
    setMarcados((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const cambiar = (i: number, c: Partial<ConceptoEscrito>) => setEscritos(escritos.map((x, j) => (j === i ? { ...x, ...c } : x)));

  /** Descarga el Excel y, si se pide, antes registra la liquidacion. */
  async function descargar(registrar: boolean) {
    setEnviando(true);
    setError(null);
    try {
      if (!registrar) {
        await descargarLiquidacionDueno(l);
        setEnviando(false);
        return;
      }
      const nueva = await apiSeguimiento.registrarLiquidacionDueno({
        grupo,
        nombre: l.nombre,
        fecha,
        ids: elegidos.map((v) => v.id),
        // Los conceptos de los gastos los arma el servidor con lo que sigue pendiente.
        conceptos: [...automaticos, ...manuales],
        pagado: valorPagado,
        gastos: gastosElegidos.map((g) => ({ gastoId: g.gastoId, vehiculoId: g.vehiculoId, fecha: g.fecha, monto: g.pendiente })),
        gastosDesde: pendientes.datos?.desde ?? gastosDesde,
      });
      setGastosMarcados(new Set());
      setEscritos([]);
      guardarBorrador(grupo, []);
      await descargarLiquidacionDueno(nueva);
      alGuardar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo generar la liquidacion.");
      setEnviando(false);
    }
  }

  /** Anula la ultima liquidacion del grupo. */
  async function anular(a: LiquidacionDueno) {
    if (a.id === null) return;
    if (
      !(await confirmar(
        `¿Anular ${tituloCuenta(a.nombre, a.fecha)}? Sus ${a.filas.length} viajes vuelven a quedar sin pagar al dueno y sus gastos, sin descontar.`,
      ))
    )
      return;
    setError(null);
    try {
      await apiSeguimiento.anularLiquidacionDueno(a.id);
      alGuardar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo anular.");
    }
  }

  return (
    <Modal
      ancho="pantalla"
      titulo="Liquidar a un dueno"
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-secondary" onClick={() => descargar(false)} disabled={bloqueado}>
            Descargar Excel
          </button>
          <button className="btn-primary" onClick={() => descargar(true)} disabled={bloqueado}>
            {enviando ? "Guardando..." : "Registrar pago y descargar"}
          </button>
        </>
      }
    >
      {error && <div className="alert danger">{error}</div>}
      {historial.error && <div className="alert danger">No se pudo leer la liquidacion anterior: {historial.error}</div>}
      <div className="campos-cuadro">
        <div>
          <label>Grupo de carros</label>
          <select value={grupo} onChange={(e) => elegirGrupo(e.target.value)}>
            {grupos.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
        {placasGrupo.length > 1 && (
          <div>
            <label>Vehiculo</label>
            <select value={placa} onChange={(e) => elegirPlaca(e.target.value)}>
              <option value="">Todos los del grupo</option>
              {placasGrupo.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label>A nombre de</label>
          <input value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <div>
          <label>Fecha (de la liquidacion y del pago)</label>
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
        <div>
          <label>Pago al dueno</label>
          <select value={pagoDueno} onChange={(e) => elegirPagoDueno(e.target.value)}>
            <option value="">Todos</option>
            <option value="-">Sin fecha de pago</option>
            {fechasPago.map((f) => (
              <option key={f} value={f}>
                Pago del {fechaCorta(f)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="tabla-scroll" style={{ margin: "0.6rem 0" }}>
        <table className="tabla tabla-compacta">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Marcar los viajes que se ven"
                  style={{ width: "auto", margin: 0 }}
                  checked={todosVisibles}
                  disabled={viajes.length === 0}
                  onChange={() =>
                    setMarcados((m) => {
                      const n = new Set(m);
                      for (const v of viajes)
                        if (todosVisibles) n.delete(v.id);
                        else n.add(v.id);
                      return n;
                    })
                  }
                />
              </th>
              <th>Fecha</th>
              <th>Placa</th>
              <th>Empresa</th>
              <th>Remision</th>
              <th>Factura</th>
              <th className="num">Valor empresa</th>
              <th className="num">Anticipo</th>
              <th className="num">Saldo</th>
              <th>Pago del cliente</th>
              <th>Pago al dueno</th>
            </tr>
          </thead>
          <tbody>
            {viajes.map((v) => (
              <tr key={v.id}>
                <td>
                  <input type="checkbox" style={{ width: "auto", margin: 0 }} checked={marcados.has(v.id)} onChange={() => alternar(v.id)} />
                </td>
                <td>{fechaCorta(v.fecha)}</td>
                <td>{v.placa}</td>
                <td>{v.empresa}</td>
                <td>
                  {v.remision ?? v.manifiesto ?? "-"} <LinksViaje remisionUrl={v.remisionUrl} facturaUrl={v.facturaUrl} />
                </td>
                <td>{v.facturaNumero ?? "-"}</td>
                <td className="num">{moneda(v.valorEmpresa)}</td>
                <td className="num">{moneda(v.anticipo)}</td>
                <td className="num">{moneda(v.saldoBeneficiario + v.otrosDescuentos)}</td>
                <td>{v.fechaPagoEmpresa ? fechaCorta(v.fechaPagoEmpresa) : <Pastilla tono="aviso">Sin cobrar</Pastilla>}</td>
                <td>{v.fechaPagoBeneficiario ? fechaCorta(v.fechaPagoBeneficiario) : <span className="dato-sec">Sin fecha</span>}</td>
              </tr>
            ))}
            {viajes.length === 0 && (
              <tr>
                <td colSpan={11} className="empty-row">
                  {pagoDueno ? "No hay viajes sin liquidar con esa fecha de pago al dueno." : "Este grupo no tiene viajes con flete sin pagar al dueno."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h4>Gastos de los carros</h4>
      <div className="dato-sec">
        Los gastos del libro que le tocaron a {placa || `los carros de ${grupo}`} y aun no se le han descontado, causados hasta la fecha de la liquidacion.
        Marca los que se descuentan ahora; los demas quedan para la siguiente.
      </div>
      <div className="campos-cuadro" style={{ margin: "0.4rem 0" }}>
        <div>
          <label>Gastos desde</label>
          {pendientes.datos?.fija ? (
            <input value={fechaCorta(pendientes.datos.desde)} disabled title="La eligio la primera liquidacion con gastos del grupo" />
          ) : (
            <input type="date" value={gastosDesde} onChange={(e) => setGastosDesde(e.target.value)} />
          )}
        </div>
      </div>
      {pendientes.error && <div className="alert danger">No se pudieron leer los gastos: {pendientes.error}</div>}
      <div className="tabla-scroll" style={{ margin: "0.4rem 0", maxHeight: 320 }}>
        <table className="tabla tabla-compacta">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Marcar todos los gastos"
                  style={{ width: "auto", margin: 0 }}
                  checked={todosGastos}
                  disabled={gastosVisibles.length === 0}
                  onChange={() => setGastosMarcados(todosGastos ? new Set() : new Set(gastosVisibles.map(llaveGasto)))}
                />
              </th>
              <th>Causado</th>
              <th>Placa</th>
              <th>Gasto</th>
              <th>Categoria</th>
              <th className="num">Le toco al carro</th>
              <th className="num">Ya descontado</th>
              <th className="num">Pendiente</th>
            </tr>
          </thead>
          <tbody>
            {gastosVisibles.map((g) => (
              <tr key={llaveGasto(g)}>
                <td>
                  <input type="checkbox" style={{ width: "auto", margin: 0 }} checked={gastosMarcados.has(llaveGasto(g))} onChange={() => alternarGasto(g)} />
                </td>
                <td>{fechaCorta(g.fecha)}</td>
                <td>{g.placa}</td>
                <td>{g.descripcion}</td>
                <td>{g.categoria}</td>
                <td className="num">{moneda(g.monto)}</td>
                <td className="num">{g.descontado ? moneda(g.descontado) : "-"}</td>
                <td className="num">{moneda(g.pendiente)}</td>
              </tr>
            ))}
            {gastosVisibles.length === 0 && (
              <tr>
                <td colSpan={8} className="empty-row">
                  {pendientes.cargando ? "Cargando gastos..." : "No hay gastos pendientes de descontar en esas fechas."}
                </td>
              </tr>
            )}
          </tbody>
          {gastosVisibles.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={5}>
                  {gastosElegidos.length} de {gastosVisibles.length} marcados: se descuentan {moneda(Math.round(totalGastosElegidos))}
                </td>
                <td colSpan={2} />
                <td className="num">{moneda(Math.round(totalGastosPendientes))}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <h4>Conceptos</h4>
      <div className="dato-sec">El valor acepta cuentas, como en el Excel: 82000/12*2. Quedan como formula en el archivo.</div>
      <table className="tabla tabla-compacta" style={{ margin: "0.4rem 0" }}>
        <tbody>
          {automaticos.map((c) => (
            <tr key={c.descripcion} className="dato-sec">
              <td colSpan={3}>{c.descripcion}</td>
              <td className="num">{moneda(Math.round(c.valor))}</td>
              <td />
            </tr>
          ))}
          {deGastos.map((c, i) => (
            <tr key={`gasto-${i}`} className="dato-sec">
              <td colSpan={3}>{c.descripcion}</td>
              <td className="num">{moneda(Math.round(c.valor))}</td>
              <td />
            </tr>
          ))}
          {escritos.map((c, i) => {
            const v = evaluarExpresion(c.valor);
            return (
              <tr key={i}>
                <td>
                  <input
                    aria-label="Descripcion del concepto"
                    value={c.descripcion}
                    maxLength={300}
                    placeholder="Sueldo, peajes, cuota del credito..."
                    onChange={(e) => cambiar(i, { descripcion: e.target.value })}
                  />
                </td>
                <td style={{ width: 160 }}>
                  <select
                    aria-label="Se suma o se descuenta"
                    value={c.suma ? "suma" : "resta"}
                    onChange={(e) => cambiar(i, { suma: e.target.value === "suma" })}
                  >
                    <option value="resta">Descuenta</option>
                    <option value="suma">Suma</option>
                  </select>
                </td>
                <td style={{ width: 170 }}>
                  <input aria-label="Valor del concepto" value={c.valor} placeholder="0" onChange={(e) => cambiar(i, { valor: e.target.value })} />
                </td>
                <td className="num" style={{ width: 120 }}>
                  {v === null ? c.valor.trim() ? <span className="texto-vencido">No se entiende</span> : "-" : moneda(Math.round(c.suma ? v : -v))}
                </td>
                <td style={{ width: 70 }}>
                  <button className="btn-link" onClick={() => setEscritos(escritos.filter((_, j) => j !== i))}>
                    Quitar
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button className="btn-link" onClick={() => setEscritos([...escritos, VACIO])}>
        + Agregar concepto
      </button>
      {incompletos > 0 && <div className="dato-sec texto-vencido">Hay {incompletos} concepto(s) sin descripcion o sin un valor valido.</div>}

      <div className="campos-cuadro" style={{ marginTop: "0.6rem" }}>
        <div>
          <label>Valor pagado (si no se le paga todo)</label>
          <input type="number" min={0} value={pagado} onChange={(e) => setPagado(e.target.value)} placeholder={String(Math.max(l.total, 0))} />
        </div>
      </div>

      {l.filas.length > 0 && (
        <table className="tabla" style={{ maxWidth: 560 }}>
          <tbody>
            <tr>
              <td>Saldo de {l.filas.length} viaje(s)</td>
              <td className="num">{moneda(l.totalViajes)}</td>
            </tr>
            <tr>
              <td>Conceptos ({conceptos.length})</td>
              <td className="num">{moneda(l.total - l.totalViajes)}</td>
            </tr>
            <tr>
              <td>
                <strong>Total</strong>
              </td>
              <td className="num">
                <strong className={l.total < 0 ? "texto-vencido" : ""}>{moneda(l.total)}</strong>
              </td>
            </tr>
            <tr>
              <td>Se le paga</td>
              <td className="num">{moneda(l.pagado)}</td>
            </tr>
            {l.saldoPendiente !== 0 && (
              <tr>
                <td>Saldo pendiente (pasa a la siguiente)</td>
                <td className="num">{moneda(l.saldoPendiente)}</td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      {delGrupo.length > 0 && (
        <>
          <h4>
            Liquidaciones registradas de {grupo}
            {placa ? ` (${placa})` : ""}
          </h4>
          <table className="tabla tabla-compacta">
            <tbody>
              {delGrupo.map((a, i) => (
                <tr key={a.id}>
                  <td>{tituloCuenta(a.nombre, a.fecha)}</td>
                  <td className="num">{a.filas.length} viaje(s)</td>
                  <td className="num">{moneda(a.total)}</td>
                  <td className="num">{a.saldoPendiente ? `Pendiente ${moneda(a.saldoPendiente)}` : "-"}</td>
                  <td>
                    <button className="btn-link" onClick={() => descargarLiquidacionDueno(a)}>
                      Excel
                    </button>
                    {i === 0 && (
                      <button className="btn-link" onClick={() => anular(a)}>
                        Anular
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <div className="dato-sec" style={{ marginTop: "0.5rem" }}>
        Salen los viajes con flete que no estan en ninguna liquidacion: sin fecha de pago al dueno o con una de los ultimos 30 dias. Al filtrar por una fecha de
        pago se marcan esos viajes. "Registrar pago" les pone la fecha de la liquidacion, deja los gastos marcados como descontados y guarda la liquidacion; si
        se anula, cada viaje vuelve a la fecha que tenia.
      </div>
    </Modal>
  );
}

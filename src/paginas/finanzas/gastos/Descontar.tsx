/**
 * Descontar: cuando un dueno o socio no tiene con que pagar su parte de una
 * cuota de un credito, la pagan los demas carros. Aqui se saca ese vehiculo
 * (o socio) de las cuotas que no pago: su parte se le carga al resto de los
 * carros de la cuota (se rehace el reparto de su gasto, si el mes esta
 * abierto) y queda como deuda con la empresa, a nombre del mismo vehiculo o
 * de un socio (el dueno). Abajo, la deuda de cada uno con lo que ha abonado;
 * cada abono entra como ingreso de la empresa en el libro.
 */
import { useMemo, useState } from "react";
import { apiGastos } from "../../../api/cliente";
import type { Credito, Deuda, EmpresaGasto, OpcionesGastos, TipoDeudor } from "../../../api/cliente";
import { useDatos } from "../../../ganchos/useDatos";
import { useSesion } from "../../../ganchos/useSesion";
import { Cargando, ErrorCarga } from "../../../componentes/Estado";
import MiniTabla from "../../../componentes/MiniTabla";
import TablaDatos, { Pastilla } from "../../../componentes/TablaDatos";
import type { Columna } from "../../../componentes/TablaDatos";
import { NOMBRE_EMPRESA } from "./nombres";
import { fechaCorta, hoyColombia, moneda, placaConGuion } from "../../../formato";
import { confirmar } from "../../../componentes/Confirmar";

/** "VEHICULO|3" o "SOCIO|5". */
type Clave = string;
/** Clave de un vehiculo o socio. */
const clave = (tipo: TipoDeudor, id: number): Clave => `${tipo}|${id}`;
/** Tipo e id de una clave. */
const deClave = (c: Clave) => {
  const [tipo, id] = c.split("|");
  return { tipo: tipo as TipoDeudor, id: Number(id) };
};

/** Pestana Descontar del modulo de gastos. */
export default function Descontar({ opciones, alCambiar }: { opciones: OpcionesGastos; alCambiar: () => void }) {
  const { usuario } = useSesion();
  const carga = useDatos(() => Promise.all([apiGastos.creditos(), apiGastos.deudas()]), []);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  if (carga.cargando && !carga.datos) return <Cargando que="las deudas" />;
  if (carga.error || !carga.datos) return <ErrorCarga mensaje={carga.error ?? "Sin datos"} alReintentar={carga.recargar} />;
  const [creditos, deudas] = carga.datos;

  /** Nombre de un vehiculo (placa y dueno) o de un socio. */
  const nombre = (tipo: TipoDeudor, id: number) => {
    if (tipo === "SOCIO") return opciones.socios.find((s) => s.id === id)?.nombre ?? `Socio ${id}`;
    const v = opciones.vehiculos.find((x) => x.id === id);
    return v ? `${placaConGuion(v.placa)}${v.dueno ? ` (${v.dueno})` : ""}` : `Vehiculo ${id}`;
  };

  /** Ejecuta una accion y recarga las deudas, los creditos y el libro. */
  async function accion(fn: () => Promise<unknown>, mensaje?: string) {
    setError(null);
    setAviso(null);
    try {
      await fn();
      carga.recargar();
      alCambiar();
      if (mensaje) setAviso(mensaje);
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
    }
  }

  const columnas: Columna<Deuda>[] = [
    {
      id: "deudor",
      titulo: "Quien debe",
      valor: (d) => d.deudor,
      celda: (d) => <span className="principal">{nombre(d.deudorTipo, d.deudorId)}</span>,
    },
    {
      id: "tipo",
      titulo: "Tipo",
      filtrable: true,
      valor: (d) => (d.deudorTipo === "SOCIO" ? "Socio" : "Vehiculo"),
      celda: (d) => <Pastilla tono={d.deudorTipo === "SOCIO" ? "morado" : "azul"}>{d.deudorTipo === "SOCIO" ? "Socio" : "Vehiculo"}</Pastilla>,
    },
    { id: "cuotas", titulo: "Cuotas sin pagar", alinear: "derecha", valor: (d) => d.descuentos.length, celda: (d) => d.descuentos.length },
    { id: "deuda", titulo: "Deuda", alinear: "derecha", valor: (d) => Math.round(d.deuda), celda: (d) => moneda(d.deuda) },
    { id: "abonado", titulo: "Abonado", alinear: "derecha", valor: (d) => Math.round(d.abonado), celda: (d) => moneda(d.abonado) },
    {
      id: "saldo",
      titulo: "Debe hoy",
      alinear: "derecha",
      valor: (d) => Math.round(d.saldo),
      celda: (d) => <strong className={d.saldo > 0 ? "texto-vencido" : undefined}>{moneda(d.saldo)}</strong>,
    },
  ];

  const totalSaldo = deudas.reduce((s, d) => s + d.saldo, 0);

  return (
    <>
      {error && <div className="alert danger">{error}</div>}
      {aviso && <div className="alert success">{aviso}</div>}
      <FormularioDescontar
        creditos={creditos}
        deudas={deudas}
        opciones={opciones}
        nombre={nombre}
        alDescontar={(c, d, cuantas) =>
          accion(
            () => apiGastos.descontar(c, d),
            `Listo: ${cuantas} cuota${cuantas === 1 ? "" : "s"} descontada${cuantas === 1 ? "" : "s"}; su parte la cubren los demas carros y queda como deuda.`,
          )
        }
      />
      <div className="panel">
        <div className="detalle-tanqueo-pie" style={{ marginTop: 0, marginBottom: "0.5rem" }}>
          <span>
            Le deben a la empresa: <strong>{moneda(totalSaldo)}</strong>
          </span>
        </div>
        <TablaDatos
          filas={deudas}
          columnas={columnas}
          clave={(d) => clave(d.deudorTipo, d.deudorId)}
          nombreArchivo={`deudas-creditos-${hoyColombia()}`}
          placeholderBusqueda="Buscar placa, dueno, socio..."
          vacio="Nadie debe cuotas. Cuando un vehiculo o socio no pague su parte, descuentalo arriba."
          detalle={(d) => (
            <DetalleDeuda
              d={d}
              nombre={nombre}
              soloMyc={usuario?.rol === "MYC"}
              alQuitarDescuento={async (id) =>
                (await confirmar("¿Quitar este descuento? Vuelve a pagar su parte de la cuota y baja su deuda.")) && accion(() => apiGastos.quitarDescuento(id))
              }
              alAbonar={(datos) => accion(() => apiGastos.abonarDeuda({ deudorTipo: d.deudorTipo, deudorId: d.deudorId, ...datos }), "Abono registrado.")}
              alQuitarAbono={async (id) => (await confirmar("¿Quitar este abono? Se borra su ingreso del libro.")) && accion(() => apiGastos.quitarAbono(id))}
            />
          )}
        />
      </div>
    </>
  );
}

/** Saca un vehiculo o socio de un rango de cuotas pagadas de un credito. */
function FormularioDescontar({
  creditos,
  deudas,
  opciones,
  nombre,
  alDescontar,
}: {
  creditos: Credito[];
  deudas: Deuda[];
  opciones: OpcionesGastos;
  nombre: (tipo: TipoDeudor, id: number) => string;
  alDescontar: (
    creditoId: number,
    d: { numeros: number[]; tipo: TipoDeudor; destinoId: number; deudorTipo: TipoDeudor; deudorId: number; nota: string | null },
    cuantas: number,
  ) => Promise<unknown>;
}) {
  const conPagos = creditos.filter((c) => c.cuotasPagadas > 0);
  const [creditoId, setCreditoId] = useState<number | "">("");
  const [quien, setQuien] = useState<Clave>("");
  const [deudor, setDeudor] = useState<Clave>("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const credito = conPagos.find((c) => c.id === creditoId) ?? null;
  // Los vehiculos y socios que pagan las cuotas de ese credito.
  const quienes = useMemo(
    () => [...new Set((credito?.destinos ?? []).filter((d) => d.tipo !== "EMPRESA").map((d) => clave(d.tipo as TipoDeudor, d.id)))],
    [credito],
  );
  // Las cuotas pagadas del rango que aun no se le han descontado.
  const ya = new Set(deudas.flatMap((d) => d.descuentos.filter((x) => x.creditoId === creditoId && clave(x.tipo, x.destinoId) === quien).map((x) => x.numero)));
  const numeros = (credito?.cuotas ?? [])
    .filter((q) => q.fechaPago && q.numero >= (Number(desde) || 1) && q.numero <= (Number(hasta) || Number(desde) || 0) && !ya.has(q.numero))
    .map((q) => q.numero);
  const sacado = quien ? deClave(quien) : null;
  const aQuien = deudor || quien;
  const listo = !!credito && !!sacado && numeros.length > 0 && !!aQuien;

  async function descontar() {
    if (!credito || !sacado) return;
    const d = deClave(aQuien);
    setGuardando(true);
    await alDescontar(
      credito.id,
      { numeros, tipo: sacado.tipo, destinoId: sacado.id, deudorTipo: d.tipo, deudorId: d.id, nota: nota.trim() || null },
      numeros.length,
    );
    setGuardando(false);
    setDesde("");
    setHasta("");
    setNota("");
  }

  return (
    <div className="panel">
      <h3 style={{ marginTop: 0 }}>Sacar de cuotas que no pago</h3>
      <p className="dato-sec" style={{ marginTop: 0 }}>
        Su parte de esas cuotas se le carga al resto de los carros del credito y queda como deuda con la empresa. Las cuotas de meses cerrados no se pueden
        descontar (abre el mes primero); las de antes del inicio de los gastos solo dejan la deuda.
      </p>
      <div className="campos-cuadro">
        <div>
          <label>Credito</label>
          <select
            value={creditoId}
            onChange={(e) => {
              setCreditoId(e.target.value ? Number(e.target.value) : "");
              setQuien("");
              setDeudor("");
            }}
          >
            <option value="">Elige el credito</option>
            {conPagos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre} ({NOMBRE_EMPRESA[c.empresa]}) · {c.cuotasPagadas} de {c.plazo} pagadas
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Quien no pago</label>
          <select value={quien} disabled={!credito} onChange={(e) => setQuien(e.target.value)}>
            <option value="">Elige el vehiculo o socio</option>
            {quienes.map((k) => (
              <option key={k} value={k}>
                {deClave(k).tipo === "SOCIO" ? "Socio: " : ""}
                {nombre(deClave(k).tipo, deClave(k).id)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Desde la cuota</label>
          <input type="number" min={1} value={desde} onChange={(e) => setDesde(e.target.value)} placeholder="1" />
        </div>
        <div>
          <label>Hasta la cuota</label>
          <input type="number" min={1} value={hasta} onChange={(e) => setHasta(e.target.value)} placeholder={desde || "1"} />
        </div>
        <div>
          <label>La deuda queda a nombre de</label>
          <select value={deudor} onChange={(e) => setDeudor(e.target.value)}>
            <option value="">{quien ? `El mismo (${nombre(deClave(quien).tipo, deClave(quien).id)})` : "El mismo"}</option>
            <optgroup label="Socios">
              {opciones.socios.map((s) => (
                <option key={s.id} value={clave("SOCIO", s.id)}>
                  {s.nombre}
                </option>
              ))}
            </optgroup>
            <optgroup label="Vehiculos">
              {opciones.vehiculos.map((v) => (
                <option key={v.id} value={clave("VEHICULO", v.id)}>
                  {nombre("VEHICULO", v.id)}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
        <div>
          <label>Nota (opcional)</label>
          <input value={nota} maxLength={300} onChange={(e) => setNota(e.target.value)} />
        </div>
      </div>
      <div className="detalle-tanqueo-pie">
        <span className="dato-sec">
          {!credito
            ? "Solo salen los creditos con cuotas pagadas."
            : !quien
              ? "Elige quien no pago."
              : numeros.length
                ? `Se descuentan ${numeros.length} cuota${numeros.length === 1 ? "" : "s"} pagada${numeros.length === 1 ? "" : "s"}: ${numeros.length > 12 ? `${numeros[0]} a ${numeros[numeros.length - 1]}` : numeros.join(", ")}.`
                : "No hay cuotas pagadas sin descontar en ese rango."}
        </span>
        <button className="btn-primary" disabled={!listo || guardando} onClick={descontar}>
          {guardando ? "Descontando..." : "Descontar"}
        </button>
      </div>
    </div>
  );
}

/** Las cuotas que no pago, sus abonos y el formulario para abonar. */
function DetalleDeuda({
  d,
  nombre,
  soloMyc,
  alQuitarDescuento,
  alAbonar,
  alQuitarAbono,
}: {
  d: Deuda;
  nombre: (tipo: TipoDeudor, id: number) => string;
  soloMyc: boolean;
  alQuitarDescuento: (id: number) => void;
  alAbonar: (datos: { empresa: EmpresaGasto; fecha: string; monto: number; nota: string | null }) => void;
  alQuitarAbono: (id: number) => void;
}) {
  // La empresa que recibe el abono: la de sus creditos (la que mas le deben).
  const porEmpresa = d.descuentos.reduce<Record<string, number>>((s, x) => ({ ...s, [x.empresa]: (s[x.empresa] ?? 0) + x.monto }), {});
  const sugerida = (soloMyc ? "MYC" : (Object.entries(porEmpresa).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "LOPEZ")) as EmpresaGasto;
  const [empresa, setEmpresa] = useState<EmpresaGasto>(sugerida);
  const [fecha, setFecha] = useState(hoyColombia());
  const [monto, setMonto] = useState("");
  const [nota, setNota] = useState("");
  const valor = Number(monto) || 0;
  return (
    <div className="detalle-tanqueo" onClick={(e) => e.stopPropagation()}>
      <h4 style={{ margin: "0 0 0.4rem" }}>Cuotas que no pago</h4>
      <MiniTabla
        filas={d.descuentos}
        clave={(x) => x.id}
        visibles={8}
        nombre="cuotas"
        columnas={[
          { titulo: "Credito", celda: (x) => `${x.credito} (${NOMBRE_EMPRESA[x.empresa]})` },
          { titulo: "Cuota", celda: (x) => `${x.numero} · ${fechaCorta(x.fecha)}` },
          {
            titulo: "Sacado de",
            celda: (x) => (
              <>
                {nombre(x.tipo, x.destinoId)}
                {!x.conGasto && <span className="dato-sec"> (antes del inicio: solo deuda)</span>}
                {x.nota && <span className="dato-sec"> · {x.nota}</span>}
              </>
            ),
          },
          { titulo: "Valor", num: true, celda: (x) => moneda(x.monto) },
          {
            titulo: "",
            celda: (x) => (
              <button className="btn-link" onClick={() => alQuitarDescuento(x.id)}>
                Quitar
              </button>
            ),
          },
        ]}
        total={["Total", "", "", moneda(d.deuda), ""]}
      />
      <h4 style={{ margin: "0.8rem 0 0.4rem" }}>Abonos</h4>
      <MiniTabla
        filas={d.abonos}
        clave={(a) => a.id}
        visibles={8}
        nombre="abonos"
        columnas={[
          { titulo: "Fecha", celda: (a) => fechaCorta(a.fecha) },
          { titulo: "Empresa", celda: (a) => NOMBRE_EMPRESA[a.empresa] },
          { titulo: "Nota", celda: (a) => a.nota ?? "-" },
          { titulo: "Valor", num: true, celda: (a) => moneda(a.monto) },
          {
            titulo: "",
            celda: (a) => (
              <button className="btn-link" onClick={() => alQuitarAbono(a.id)}>
                Quitar
              </button>
            ),
          },
        ]}
        total={["Total", "", "", moneda(d.abonado), ""]}
      />
      {d.saldo > 0 && (
        <div className="detalle-tanqueo-pie">
          <span>
            Debe hoy: <strong>{moneda(d.saldo)}</strong>
          </span>
          <select
            style={{ width: "auto" }}
            value={empresa}
            disabled={soloMyc}
            onChange={(e) => setEmpresa(e.target.value as EmpresaGasto)}
            aria-label="Empresa que recibe el abono"
          >
            <option value="LOPEZ">{NOMBRE_EMPRESA.LOPEZ}</option>
            <option value="MYC">{NOMBRE_EMPRESA.MYC}</option>
          </select>
          <input type="date" style={{ width: "auto" }} value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha del abono" />
          <input
            type="number"
            min={0}
            step="any"
            style={{ width: "9rem", textAlign: "right" }}
            placeholder={String(Math.round(d.saldo))}
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            aria-label="Valor del abono"
          />
          <input
            style={{ width: "14rem" }}
            value={nota}
            maxLength={300}
            placeholder="Nota (opcional)"
            onChange={(e) => setNota(e.target.value)}
            aria-label="Nota del abono"
          />
          <button
            className="btn-primary"
            disabled={!(valor > 0) || valor > d.saldo + 0.005 || !fecha}
            onClick={() => {
              alAbonar({ empresa, fecha, monto: valor, nota: nota.trim() || null });
              setMonto("");
              setNota("");
            }}
          >
            Registrar abono
          </button>
          <span className="dato-sec">Entra como ingreso de la empresa en el libro.</span>
        </div>
      )}
    </div>
  );
}

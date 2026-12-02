/**
 * Deudas de socios: lo que cada socio le debe a la empresa (una cuenta por
 * cobrar), que pagan sus vehiculos.
 *
 * - Una deuda es del socio; al crearla se eligen sus vehiculos y se divide
 *   entre ellos por su participacion en cada uno o en partes iguales. Es una
 *   sola deuda: se ve a nombre del socio y en cada vehiculo con su parte.
 * - Gasto aplazado: el socio pidio no asumir un gasto ese mes; la empresa lo
 *   cubre y en el reparto de ese mes vuelve al fondo de sus vehiculos. La
 *   rentabilidad no cambia (el gasto si ocurrio).
 * - Prestamo o anticipo, y saldo anterior (lo que ya debia).
 * - Abonar: descontarlo en el reparto de un mes (sale del fondo de los
 *   vehiculos de la deuda) o un pago directo del socio. El reparto no lo
 *   descuenta solo: avisa de las deudas y aqui se decide cuanto.
 */
import { useEffect, useMemo, useState } from "react";
import { apiGastos, hoyColombia, moneda } from "../../api/cliente";
import type { DatosDeudaSocio, DeudaSocio, ParteVehiculoDeuda, RepartoDeuda, SocioConVehiculos, TipoDeudaSocio } from "../../api/cliente";
import { useDatos } from "../../ganchos/useDatos";
import { Cargando, ErrorCarga } from "../../componentes/Estado";
import Indicador from "../../componentes/Indicador";
import MiniTabla from "../../componentes/MiniTabla";
import Modal from "../../componentes/Modal";
import TablaDatos, { Pastilla } from "../../componentes/TablaDatos";
import type { Columna, PestanaTabla, TonoPastilla } from "../../componentes/TablaDatos";
import { fechaCorta } from "../cuadro/estadosCuadro";
import { placaConGuion } from "../cuadro/facturacion";
import { nombreMes } from "./nombres";

const TIPO: Record<TipoDeudaSocio, { etiqueta: string; tono: TonoPastilla; ayuda: string }> = {
  APLAZADO: {
    etiqueta: "Gasto aplazado",
    tono: "amarillo",
    ayuda: "El socio pidio no asumir un gasto este mes: la empresa lo cubre y en el reparto de ese mes vuelve al fondo de sus vehiculos.",
  },
  PRESTAMO: { etiqueta: "Prestamo o anticipo", tono: "azul", ayuda: "Plata que la empresa le presto o le adelanto al socio." },
  ANTERIOR: { etiqueta: "Saldo anterior", tono: "neutro", ayuda: "Lo que ya debia antes de empezar a llevar la cuenta aqui." },
};

/** El mes siguiente a "AAAA-MM". */
const mesSiguiente = (m: string) => {
  const [a, n] = m.split("-").map(Number);
  return n === 12 ? `${a + 1}-01` : `${a}-${String(n + 1).padStart(2, "0")}`;
};

/** Vista Deudas de socios del libro de gastos. */
export default function DeudasSocios() {
  const carga = useDatos(() => apiGastos.deudasSocios(), []);
  const [nueva, setNueva] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (carga.cargando && !carga.datos) return <Cargando que="las deudas de los socios" />;
  if (carga.error || !carga.datos) return <ErrorCarga mensaje={carga.error ?? "Sin datos"} alReintentar={carga.recargar} />;
  const deudas = carga.datos;
  const vigentes = deudas.filter((d) => !d.anulada);
  const pendientes = vigentes.filter((d) => d.saldo > 0);
  const totalDebe = pendientes.reduce((s, d) => s + d.saldo, 0);
  const porSocio = new Map<string, number>();
  for (const d of pendientes) porSocio.set(d.socio, (porSocio.get(d.socio) ?? 0) + d.saldo);
  const mayor = [...porSocio.entries()].sort((a, b) => b[1] - a[1])[0];

  /** Ejecuta una accion y recarga. */
  async function hacer(fn: () => Promise<unknown>) {
    setError(null);
    try {
      await fn();
      carga.recargar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
    }
  }

  const columnas: Columna<DeudaSocio>[] = [
    { id: "fecha", titulo: "Fecha", valor: (d) => d.fecha, celda: (d) => fechaCorta(d.fecha) },
    { id: "socio", titulo: "Socio", filtrable: true, valor: (d) => d.socio, celda: (d) => <strong>{d.socio}</strong> },
    {
      id: "tipo",
      titulo: "Tipo",
      filtrable: true,
      valor: (d) => TIPO[d.tipo].etiqueta,
      celda: (d) => <Pastilla tono={d.anulada ? "neutro" : TIPO[d.tipo].tono}>{d.anulada ? "Anulada" : TIPO[d.tipo].etiqueta}</Pastilla>,
    },
    { id: "descripcion", titulo: "De que es", valor: (d) => d.descripcion, celda: (d) => d.descripcion },
    {
      id: "vehiculos",
      titulo: "La pagan",
      filtrable: true,
      valor: (d) => d.vehiculos.map((v) => placaConGuion(v.placa)).join(", "),
      celda: (d) => (
        <span className="dato-sec">
          {d.vehiculos.map((v) => `${placaConGuion(v.placa)} ${moneda(v.monto)}`).join(" · ")}
          {d.vehiculos.length > 1 ? ` (${d.reparto === "IGUALES" ? "partes iguales" : "por participacion"})` : ""}
        </span>
      ),
    },
    { id: "monto", titulo: "Valor", alinear: "derecha", valor: (d) => d.monto, celda: (d) => moneda(d.monto) },
    { id: "abonado", titulo: "Abonado", alinear: "derecha", valor: (d) => d.abonado, celda: (d) => (d.abonado ? moneda(d.abonado) : "-") },
    {
      id: "saldo",
      titulo: "Debe",
      alinear: "derecha",
      valor: (d) => d.saldo,
      celda: (d) => (d.saldo > 0 ? <strong>{moneda(d.saldo)}</strong> : <Pastilla tono="ok">{d.anulada ? "-" : "Pagada"}</Pastilla>),
    },
  ];
  const pestanas: PestanaTabla<DeudaSocio>[] = [
    { id: "pendientes", etiqueta: "Pendientes", incluye: (d) => !d.anulada && d.saldo > 0 },
    { id: "pagadas", etiqueta: "Pagadas", incluye: (d) => !d.anulada && d.saldo <= 0 },
    { id: "todas", etiqueta: "Todas", incluye: (d) => !d.anulada },
    { id: "anuladas", etiqueta: "Anuladas", incluye: (d) => d.anulada },
  ];

  return (
    <div>
      <div className="tarjeta indicadores" style={{ marginBottom: "0.75rem" }}>
        <Indicador
          dinero
          titulo="Le deben a la empresa"
          valor={moneda(totalDebe)}
          detalle={`${pendientes.length} deuda(s) pendiente(s)`}
          alerta={totalDebe > 0}
        />
        <Indicador titulo="Socios que deben" valor={porSocio.size} detalle={mayor ? `el que mas: ${mayor[0]} ${moneda(mayor[1])}` : "ninguno"} />
      </div>
      <div className="section-desc" style={{ marginBottom: "0.6rem" }}>
        La deuda es del socio y la pagan sus vehiculos (la parte de cada uno). Para cobrarla, abona: descontada en el reparto de un mes (sale del fondo de sus
        vehiculos) o pagada directo por el socio. El reparto no la descuenta solo: avisa de lo que deben y aqui se decide cuanto.
      </div>
      {error && <div className="alert danger">{error}</div>}
      <div className="barra-envio" style={{ marginBottom: "0.6rem" }}>
        <button className="btn-primary boton-con-texto" onClick={() => setNueva(true)}>
          Nueva deuda
        </button>
      </div>
      <div className="panel">
        <TablaDatos
          filas={deudas}
          columnas={columnas}
          clave={(d) => d.id}
          pestanas={pestanas}
          nombreArchivo={`deudas-socios-${hoyColombia()}`}
          placeholderBusqueda="Buscar socio, placa, descripcion..."
          vacio="No hay deudas en esta pestana."
          detalle={(d) => (
            <DetalleDeuda
              d={d}
              alAbonar={(datos) => hacer(() => apiGastos.abonarDeudaSocio(d.id, datos))}
              alQuitarAbono={(id) => window.confirm("¿Quitar este abono? La deuda vuelve a subir.") && hacer(() => apiGastos.quitarAbonoDeudaSocio(id))}
              alAnular={() => window.confirm(`¿Anular la deuda "${d.descripcion}"?`) && hacer(() => apiGastos.anularDeudaSocio(d.id))}
            />
          )}
        />
      </div>
      {nueva && (
        <FormularioDeuda
          alCerrar={() => setNueva(false)}
          alGuardar={() => {
            setNueva(false);
            carga.recargar();
          }}
        />
      )}
    </div>
  );
}

/** Detalle de una deuda: la parte de cada vehiculo, los abonos y el formulario para abonar. */
function DetalleDeuda({
  d,
  alAbonar,
  alQuitarAbono,
  alAnular,
}: {
  d: DeudaSocio;
  alAbonar: (x: { tipo: "REPARTO" | "PAGO"; mes?: string; fecha?: string; monto: number; nota: string | null }) => void;
  alQuitarAbono: (id: number) => void;
  alAnular: () => void;
}) {
  const hoy = hoyColombia();
  const [tipo, setTipo] = useState<"REPARTO" | "PAGO">("REPARTO");
  // Por defecto, el reparto del mes de la deuda (si es un aplazado) o el del mes actual.
  const [mes, setMes] = useState(d.tipo === "APLAZADO" && d.fecha.slice(0, 7) > hoy.slice(0, 7) ? d.fecha.slice(0, 7) : hoy.slice(0, 7));
  const [fecha, setFecha] = useState(hoy);
  const [monto, setMonto] = useState("");
  const [nota, setNota] = useState("");
  const valor = Number(monto) || 0;
  // Meses para descontar: desde el de la deuda (aplazado) o 12 atras, hasta el siguiente al actual.
  const meses: string[] = [];
  for (
    let m = d.tipo === "APLAZADO" ? d.fecha.slice(0, 7) : `${Number(hoy.slice(0, 4)) - 1}${hoy.slice(4, 7)}`;
    m <= mesSiguiente(hoy.slice(0, 7));
    m = mesSiguiente(m)
  )
    meses.push(m);
  return (
    <div className="detalle-tanqueo" onClick={(e) => e.stopPropagation()}>
      <p className="dato-sec" style={{ margin: "0 0 0.5rem" }}>
        {TIPO[d.tipo].ayuda}
        {d.creadoPor ? ` Registrada por ${d.creadoPor}.` : ""}
      </p>
      <h4 style={{ margin: "0 0 0.4rem" }}>La pagan sus vehiculos</h4>
      <MiniTabla
        filas={d.vehiculos}
        clave={(v) => v.vehiculoId}
        visibles={8}
        nombre="vehiculos"
        columnas={[
          { titulo: "Vehiculo", celda: (v) => placaConGuion(v.placa) },
          { titulo: "Su parte", num: true, celda: (v) => moneda(v.monto) },
        ]}
        total={["Total", moneda(d.monto)]}
      />
      <h4 style={{ margin: "0.8rem 0 0.4rem" }}>Abonos</h4>
      {d.abonos.length === 0 ? (
        <p className="dato-sec">Sin abonos.</p>
      ) : (
        <MiniTabla
          filas={d.abonos}
          clave={(a) => a.id}
          visibles={8}
          nombre="abonos"
          columnas={[
            {
              titulo: "Como",
              celda: (a) => (a.tipo === "REPARTO" ? `Descontado en el reparto de ${nombreMes(a.mes ?? "")}` : `Pago directo · ${fechaCorta(a.fecha)}`),
            },
            {
              titulo: "Vehiculos",
              celda: (a) => <span className="dato-sec">{a.vehiculos.map((v) => `${placaConGuion(v.placa)} ${moneda(v.monto)}`).join(" · ") || "-"}</span>,
            },
            { titulo: "Nota", celda: (a) => a.nota ?? "-" },
            { titulo: "Valor", num: true, celda: (a) => moneda(a.monto) },
            {
              titulo: "",
              celda: (a) =>
                a.bloqueado ? (
                  <span className="dato-sec">Mes aprobado</span>
                ) : (
                  <button className="btn-link" onClick={() => alQuitarAbono(a.id)}>
                    Quitar
                  </button>
                ),
            },
          ]}
          total={["Total", "", "", moneda(d.abonado), ""]}
        />
      )}
      {!d.anulada && d.saldo > 0 && (
        <div className="detalle-tanqueo-pie">
          <span>
            Debe hoy: <strong>{moneda(d.saldo)}</strong>
          </span>
          <select style={{ width: "auto" }} value={tipo} onChange={(e) => setTipo(e.target.value as "REPARTO" | "PAGO")} aria-label="Como abona">
            <option value="REPARTO">Descontar en el reparto de</option>
            <option value="PAGO">Pago directo del socio el</option>
          </select>
          {tipo === "REPARTO" ? (
            <select style={{ width: "auto" }} value={mes} onChange={(e) => setMes(e.target.value)} aria-label="Mes del reparto">
              {meses.map((m) => (
                <option key={m} value={m}>
                  {nombreMes(m)}
                </option>
              ))}
            </select>
          ) : (
            <input type="date" style={{ width: "auto" }} value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha del pago" />
          )}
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
            disabled={!(valor > 0) || valor > d.saldo + 0.005}
            onClick={() => {
              alAbonar({ tipo, ...(tipo === "REPARTO" ? { mes } : { fecha }), monto: valor, nota: nota.trim() || null });
              setMonto("");
              setNota("");
            }}
          >
            Abonar
          </button>
          <span className="dato-sec">
            {tipo === "REPARTO" ? "Sale del fondo de sus vehiculos en ese reparto (en la misma proporcion de la deuda)." : "No mueve los fondos."}
          </span>
        </div>
      )}
      {!d.anulada && d.abonos.length === 0 && !d.bloqueada && (
        <div style={{ marginTop: "0.5rem" }}>
          <button className="btn-link" onClick={alAnular}>
            Anular la deuda
          </button>
        </div>
      )}
    </div>
  );
}

/** Formulario de una deuda nueva: socio, tipo, sus vehiculos y como se divide. */
function FormularioDeuda({ alCerrar, alGuardar }: { alCerrar: () => void; alGuardar: () => void }) {
  const [f, setF] = useState({
    socioId: null as number | null,
    tipo: "APLAZADO" as TipoDeudaSocio,
    fecha: hoyColombia(),
    descripcion: "",
    monto: "",
    vehiculos: [] as number[],
    reparto: "PARTICIPACION" as RepartoDeuda,
  });
  const [socios, setSocios] = useState<SocioConVehiculos[] | null>(null);
  const [previa, setPrevia] = useState<ParteVehiculoDeuda[] | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Los socios y la participacion en la fecha de la deuda.
  useEffect(() => {
    apiGastos
      .sociosDeudas(f.fecha)
      .then(setSocios)
      .catch((exc) => setError(exc instanceof Error ? exc.message : "No se pudieron cargar los socios."));
  }, [f.fecha]);
  const socio = socios?.find((s) => s.id === f.socioId) ?? null;
  const datos: DatosDeudaSocio | null = useMemo(
    () =>
      f.socioId && f.vehiculos.length && Number(f.monto) > 0
        ? {
            socioId: f.socioId,
            tipo: f.tipo,
            fecha: f.fecha,
            descripcion: f.descripcion.trim() || "-",
            monto: Number(f.monto),
            vehiculos: f.vehiculos,
            reparto: f.reparto,
          }
        : null,
    [f],
  );
  // Como queda dividida (la calcula el servidor con la participacion en la fecha).
  useEffect(() => {
    setPrevia(null);
    setProblema(null);
    if (!datos) return;
    let vigente = true;
    apiGastos
      .previaDeuda(datos)
      .then((p) => vigente && setPrevia(p))
      .catch((exc) => vigente && setProblema(exc instanceof Error ? exc.message : "Revisa los datos."));
    return () => {
      vigente = false;
    };
  }, [datos]);

  /** Elige el socio: por defecto, todos sus vehiculos donde tiene parte en la fecha. */
  function elegirSocio(id: number | null) {
    const s = socios?.find((x) => x.id === id);
    setF({ ...f, socioId: id, vehiculos: s ? s.vehiculos.filter((v) => v.porcentaje > 0).map((v) => v.id) : [] });
  }

  async function guardar() {
    if (!datos || !f.descripcion.trim()) return;
    setGuardando(true);
    setError(null);
    try {
      await apiGastos.crearDeudaSocio({ ...datos, descripcion: f.descripcion.trim() });
      alGuardar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
      setGuardando(false);
    }
  }

  return (
    <Modal
      titulo="Nueva deuda de un socio"
      ancho="wide"
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={guardar} disabled={!previa || !f.descripcion.trim() || guardando}>
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </>
      }
    >
      {error && <div className="alert danger">{error}</div>}
      <div className="campos-cuadro">
        <div>
          <label>Socio</label>
          <select value={f.socioId ?? ""} onChange={(e) => elegirSocio(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Elige el socio</option>
            {(socios ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Tipo</label>
          <select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as TipoDeudaSocio })}>
            {(Object.keys(TIPO) as TipoDeudaSocio[]).map((t) => (
              <option key={t} value={t}>
                {TIPO[t].etiqueta}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>{f.tipo === "APLAZADO" ? "Fecha (el mes del reparto en que se aplaza)" : "Fecha"}</label>
          <input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} />
        </div>
        <div>
          <label>Valor</label>
          <input type="number" min={0} step="any" value={f.monto} onChange={(e) => setF({ ...f, monto: e.target.value })} />
        </div>
      </div>
      <div style={{ marginTop: "0.6rem" }}>
        <label>De que es</label>
        <input
          value={f.descripcion}
          maxLength={300}
          placeholder={f.tipo === "APLAZADO" ? "SOAT de agosto, llantas..." : "Anticipo, prestamo..."}
          onChange={(e) => setF({ ...f, descripcion: e.target.value })}
        />
        <p className="dato-sec" style={{ margin: "0.3rem 0 0" }}>
          {TIPO[f.tipo].ayuda}
        </p>
      </div>
      {socio && (
        <div style={{ marginTop: "0.8rem" }}>
          <label>La pagan estos vehiculos</label>
          {socio.vehiculos.length === 0 ? (
            <p className="dato-sec">{socio.nombre} no tiene participacion en ningun vehiculo.</p>
          ) : (
            socio.vehiculos.map((v) => (
              <label key={v.id} className="check-linea">
                <input
                  type="checkbox"
                  checked={f.vehiculos.includes(v.id)}
                  onChange={(e) => setF({ ...f, vehiculos: e.target.checked ? [...f.vehiculos, v.id] : f.vehiculos.filter((x) => x !== v.id) })}
                />
                {placaConGuion(v.placa)} <span className="dato-sec">({v.porcentaje ? `${v.porcentaje} %` : "sin participacion en esa fecha"})</span>
              </label>
            ))
          )}
          <div className="selector-vista" role="group" aria-label="Como se divide" style={{ marginTop: "0.4rem" }}>
            <button type="button" className={f.reparto === "PARTICIPACION" ? "activo" : ""} onClick={() => setF({ ...f, reparto: "PARTICIPACION" })}>
              Por su participacion
            </button>
            <button type="button" className={f.reparto === "IGUALES" ? "activo" : ""} onClick={() => setF({ ...f, reparto: "IGUALES" })}>
              Partes iguales
            </button>
          </div>
          {problema && (
            <div className="alert warning" style={{ marginTop: "0.5rem" }}>
              {problema}
            </div>
          )}
          {previa && (
            <p className="dato-sec" style={{ marginTop: "0.5rem" }}>
              Queda: {previa.map((p) => `${placaConGuion(socio.vehiculos.find((v) => v.id === p.vehiculoId)?.placa ?? "?")} ${moneda(p.monto)}`).join(" · ")}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}

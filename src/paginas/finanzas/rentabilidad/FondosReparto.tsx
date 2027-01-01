/**
 * Fondos y reparto del mes (como la hoja de la SWK-973): por vehiculo, el
 * saldo del mes anterior + la utilidad = lo que hay antes de repartir (lo que
 * se le pago al dueno por los viajes se muestra como dato: no resta); menos la base (lo que se deja por si
 * el carro se accidenta o necesita un arreglo mayor) = disponible. El rol
 * total escribe cuanto se reparte de cada carro ("Repartimos"; se sugiere el
 * disponible), recalcula y aprueba carro por carro (o todos los que falten).
 * Un carro sin aprobar no repartio nada: su saldo pasa completo al mes
 * siguiente. Debajo, lo que le toca a cada socio:
 * su parte de lo repartido menos el 4 x 1000, menos sus gastos propios = neto
 * del mes (lo pagado por los viajes y lo que el recibio, solo como dato).
 */
import { useEffect, useState } from "react";
import { apiUtilidades } from "../../../api/cliente";
import type { ConfigFondo, UtilidadesMes } from "../../../api/cliente";
import Modal from "../../../componentes/Modal";
import TablaDatos, { Pastilla } from "../../../componentes/TablaDatos";
import type { Columna } from "../../../componentes/TablaDatos";
import { exportarFondos, exportarReparto } from "./excelUtilidades";
import DesgloseVehiculo from "./DesgloseVehiculo";
import { fechaCorta, moneda, nombreMes, placaConGuion } from "../../../formato";
import { confirmar } from "../../../componentes/Confirmar";

type FilaVehiculo = UtilidadesMes["vehiculos"][number];
type FilaSocio = UtilidadesMes["socios"][number];

/** Fondos, "Repartimos", aprobacion y reparto por socio del mes. */
export default function FondosReparto({ datos, total, alCambiar }: { datos: UtilidadesMes; total: boolean; alCambiar: () => void }) {
  // Lo que se muestra: lo que llega del servidor o la ultima simulacion.
  const [u, setU] = useState(datos);
  const [repartimos, setRepartimos] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [configurar, setConfigurar] = useState(false);
  useEffect(() => {
    setU(datos);
    setRepartimos(Object.fromEntries(datos.vehiculos.filter((v) => v.fondo).map((v) => [v.vehiculoId, String(v.fondo!.repartimos)])));
  }, [datos]);
  const editable = total && !u.aprobado;
  // Carros que faltan por aprobar en el mes.
  const sinAprobar = u.vehiculos.filter((v) => v.fondo && !v.aprobado);
  const antesDelInicio = u.mes < u.inicio;
  // El reparto no espera al cierre de Gastos: se avisa que lo que entre despues no lo cambia.
  const avisoAbierto = u.cerrado ? "" : "\n\nLos gastos del mes siguen abiertos: los que entren despues no cambian lo aprobado.";
  const montos = () => Object.fromEntries(Object.entries(repartimos).map(([k, v]) => [Number(k), Number(v || 0)]));
  const cambiado = u.vehiculos.some((v) => v.fondo && Number(repartimos[v.vehiculoId] ?? v.fondo.repartimos) !== v.fondo.repartimos);

  /** Ejecuta una accion del servidor. */
  async function hacer(fn: () => Promise<unknown>) {
    setError(null);
    setOcupado(true);
    try {
      await fn();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
    } finally {
      setOcupado(false);
    }
  }

  if (antesDelInicio)
    return (
      <div className="panel vacio">
        Los fondos y el reparto arrancan en {nombreMes(u.inicio)} (la fecha de inicio de los gastos). Elige ese mes o uno posterior.
      </div>
    );

  const hayDeudas = u.vehiculos.some((v) => v.fondo?.aplazado || v.fondo?.descontado);
  const placa = (id: number) => placaConGuion(u.vehiculos.find((v) => v.vehiculoId === id)?.placa ?? "?");
  const num = (titulo: string, f: (x: NonNullable<FilaVehiculo["fondo"]>) => number, fuerte = false): Columna<FilaVehiculo> => ({
    id: titulo,
    titulo,
    alinear: "derecha",
    valor: (v) => (v.fondo ? Math.round(f(v.fondo)) : 0),
    celda: (v) => {
      if (!v.fondo) return "-";
      const x = f(v.fondo);
      return fuerte ? (
        <strong className={x < 0 ? "texto-vencido" : undefined}>{moneda(x)}</strong>
      ) : (
        <span className={x < 0 ? "texto-vencido" : undefined}>{moneda(x)}</span>
      );
    },
  });
  const columnas: Columna<FilaVehiculo>[] = [
    {
      id: "placa",
      titulo: "Vehiculo",
      valor: (v) => v.placa,
      celda: (v) => (
        <>
          <span className="principal">{placaConGuion(v.placa)}</span>
          <span className="dato-sec">
            {v.participaciones.map((p) => (p.porcentaje === 100 ? p.socio : `${p.socio} ${p.porcentaje} %`)).join(" + ") || "Sin participacion"}
          </span>
        </>
      ),
    },
    num("Saldo anterior", (f) => f.saldoAnterior),
    num("+ Utilidad", (f) => f.utilidad),
    num("Pagado al dueno (dato)", (f) => f.liquidado),
    // Deudas de los socios (Gastos > Deudas de socios): solo si las hay en el mes.
    ...(hayDeudas ? [num("+ Aplazado (deuda)", (f) => f.aplazado ?? 0), num("- Descontado de deudas", (f) => f.descontado ?? 0)] : []),
    num("= Antes de repartir", (f) => f.antesDeRepartir, true),
    num("Base", (f) => f.base),
    num("Disponible", (f) => f.disponible),
    {
      id: "repartimos",
      titulo: "Repartimos",
      alinear: "derecha",
      valor: (v) => (v.fondo ? Math.round(v.fondo.repartimos) : 0),
      celda: (v) =>
        !v.fondo ? (
          "-"
        ) : editable && !v.aprobado ? (
          <input
            type="number"
            min={0}
            step="any"
            style={{ width: "8.5rem", textAlign: "right" }}
            value={repartimos[v.vehiculoId] ?? ""}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setRepartimos({ ...repartimos, [v.vehiculoId]: e.target.value })}
            aria-label={`Repartimos ${v.placa}`}
          />
        ) : (
          <strong>{moneda(v.fondo.repartimos)}</strong>
        ),
    },
    num("Saldo final", (f) => f.saldoFinal, true),
    {
      id: "aprobado",
      titulo: "Aprobacion",
      valor: (v) => (v.aprobado ? "Aprobado" : "Sin aprobar"),
      celda: (v) =>
        !v.fondo ? (
          "-"
        ) : v.aprobado ? (
          <span onClick={(e) => e.stopPropagation()}>
            <Pastilla tono="ok">Aprobado</Pastilla>
            <span className="dato-sec">
              {v.aprobado.por ?? "-"} · {fechaCorta(v.aprobado.en.slice(0, 10))}
            </span>
            {total && (
              <button
                className="btn-link"
                disabled={ocupado}
                onClick={async () =>
                  (await confirmar(`¿Anular la aprobacion de ${placaConGuion(v.placa)} en ${nombreMes(u.mes)}?`)) &&
                  hacer(async () => {
                    await apiUtilidades.anularVehiculo(u.mes, v.vehiculoId);
                    alCambiar();
                  })
                }
              >
                Anular
              </button>
            )}
          </span>
        ) : total ? (
          <button
            className="btn-secondary"
            disabled={ocupado}
            title="Aprueba lo que de verdad se le repartio a este carro (puede ser 0)"
            onClick={async (e) => {
              e.stopPropagation();
              const monto = Number(repartimos[v.vehiculoId] ?? v.fondo!.repartimos) || 0;
              if (
                await confirmar(
                  `¿Aprobar ${placaConGuion(v.placa)} en ${nombreMes(u.mes)} repartiendo ${moneda(monto)}? Su saldo final pasa al mes siguiente.${avisoAbierto}`,
                )
              )
                void hacer(async () => {
                  await apiUtilidades.aprobarVehiculo(u.mes, v.vehiculoId, monto);
                  alCambiar();
                });
            }}
          >
            Aprobar
          </button>
        ) : (
          <span className="dato-sec">Sin aprobar</span>
        ),
    },
  ];

  const columnasSocio: Columna<FilaSocio>[] = [
    {
      id: "socio",
      titulo: "Socio",
      valor: (s) => s.nombre,
      celda: (s) => (
        <>
          <span className="principal">{s.nombre}</span>
          {s.externo && <Pastilla tono="morado">Externo</Pastilla>}
        </>
      ),
    },
    { id: "repartido", titulo: "Su parte de lo repartido", alinear: "derecha", valor: (s) => Math.round(s.repartido), celda: (s) => moneda(s.repartido) },
    { id: "gmf", titulo: `- ${u.gmfPorMil} x 1000`, alinear: "derecha", valor: (s) => Math.round(s.gmf), celda: (s) => (s.gmf ? moneda(s.gmf) : "-") },
    {
      id: "liquidado",
      titulo: "Su parte de lo pagado por viajes (dato)",
      alinear: "derecha",
      valor: (s) => Math.round(s.liquidado),
      celda: (s) => (s.liquidado ? moneda(s.liquidado) : "-"),
    },
    {
      id: "recibido",
      titulo: "Lo que el recibio (dato)",
      alinear: "derecha",
      valor: (s) => Math.round(s.recibido),
      celda: (s) => (s.recibido ? moneda(s.recibido) : "-"),
    },
    {
      id: "gastos",
      titulo: "- Gastos propios",
      alinear: "derecha",
      valor: (s) => Math.round(s.totalGastosPropios),
      celda: (s) => (s.totalGastosPropios ? moneda(s.totalGastosPropios) : "-"),
    },
    {
      id: "neto",
      titulo: "= Neto del mes",
      alinear: "derecha",
      valor: (s) => Math.round(s.neto),
      celda: (s) => (
        <strong
          className={s.neto < 0 ? "texto-vencido" : undefined}
          title={s.neto < 0 ? "Lo que el socio debe (pasa a su cuenta)" : "Lo que se le debe (pasa a su cuenta)"}
        >
          {moneda(s.neto)}
        </strong>
      ),
    },
  ];

  const totalRepartimos = u.vehiculos.reduce((t, v) => t + (v.fondo ? Number(repartimos[v.vehiculoId] ?? v.fondo.repartimos) || 0 : 0), 0);

  return (
    <>
      {error && <div className="alert danger">{error}</div>}
      <div className="barra-envio" style={{ marginBottom: "0.5rem" }}>
        {u.aprobado ? (
          <Pastilla tono="ok">Reparto aprobado</Pastilla>
        ) : u.cerrado ? (
          <Pastilla tono="info">Mes cerrado</Pastilla>
        ) : (
          <Pastilla tono="aviso">Gastos abiertos: lo que falta por aprobar puede cambiar</Pastilla>
        )}
        <span className="dato-sec">
          {u.aprobado
            ? `Aprobado por ${u.aprobado.por ?? "-"} el ${fechaCorta(u.aprobado.en.slice(0, 10))}: es la foto de ese dia.`
            : `Se reparten ${moneda(totalRepartimos)} en total.`}
        </span>
        <span style={{ marginLeft: "auto", display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
          {editable && (
            <button
              className="btn-secondary"
              disabled={ocupado || !cambiado}
              onClick={() => hacer(async () => setU(await apiUtilidades.simular(u.mes, montos())))}
            >
              Recalcular
            </button>
          )}
          {editable && (
            <button
              className="btn-primary"
              disabled={ocupado || !sinAprobar.length}
              onClick={async () =>
                (await confirmar(
                  `¿Aprobar los ${sinAprobar.length} carros que faltan de ${nombreMes(u.mes)} con lo que dice "Repartimos" en cada uno? Queda guardado tal como esta.${avisoAbierto}`,
                )) &&
                hacer(async () => {
                  await apiUtilidades.aprobar(u.mes, montos());
                  alCambiar();
                })
              }
            >
              Aprobar los que faltan
            </button>
          )}
          {total && u.aprobado && (
            <button
              className="btn-secondary"
              disabled={ocupado}
              onClick={async () =>
                (await confirmar("¿Anular la aprobacion? El mes se vuelve a calcular con los datos actuales.")) &&
                hacer(async () => {
                  await apiUtilidades.anular(u.mes);
                  alCambiar();
                })
              }
            >
              Anular aprobacion
            </button>
          )}
          {total && (
            <button className="btn-link" onClick={() => setConfigurar(true)}>
              Base y saldo inicial
            </button>
          )}
        </span>
      </div>
      {!!u.deudasPendientes?.length && (
        <div className="alert info">
          Le deben a la empresa: {u.deudasPendientes.map((d) => `${d.socio} ${moneda(d.saldo)}`).join(" · ")}. Si en este reparto se les descuenta algo,
          registralo en Gastos &gt; Deudas de socios (Abonar &gt; descontar en el reparto de {nombreMes(u.mes)}): sale del fondo de sus vehiculos.
        </div>
      )}
      {u.pendientes.length > 0 && (
        <div className="alert warning">
          {u.pendientes.map(nombreMes).join(", ")} tiene carros sin aprobar: en esos carros no se repartio nada y todo su saldo paso al mes siguiente. Si se les
          repartio algo, apruebalos alla con lo que se les dio.
        </div>
      )}
      {u.sinParticipacion.length > 0 && (
        <div className="alert warning">
          {u.sinParticipacion.map(placaConGuion).join(", ")} reparte o liquida algo sin participacion que sume 100 %: registrala en Participaciones.
        </div>
      )}
      <div className="panel">
        <TablaDatos
          filas={u.vehiculos}
          columnas={columnas}
          clave={(v) => v.vehiculoId}
          nombreArchivo={`fondos-${u.mes}`}
          alExportar={() => exportarFondos(u)}
          placeholderBusqueda="Buscar placa o socio..."
          detalle={(v) => <DesgloseVehiculo v={v} />}
        />
      </div>
      <h4 style={{ margin: "1rem 0 0.4rem" }}>Lo que le toca a cada socio</h4>
      <div className="section-desc" style={{ marginBottom: "0.5rem" }}>
        Neto del mes = su parte de lo repartido - {u.gmfPorMil} x 1000 + su parte de lo pagado por los viajes - lo que el recibio de los viajes (el dueno en
        Flota) - sus gastos propios. Pasa a su cuenta (pestana Socios): si es negativo, lo debe y se acumula para el mes siguiente.
      </div>
      <div className="panel">
        <TablaDatos
          filas={u.socios}
          columnas={columnasSocio}
          clave={(s) => s.socioId}
          nombreArchivo={`reparto-${u.mes}`}
          alExportar={() => exportarReparto(u)}
          vacio="Nada que repartir en el mes."
          detalle={(s) => (
            <div className="detalle-tanqueo" onClick={(e) => e.stopPropagation()}>
              <div className="detalle-nomina">
                <div>
                  <h5>Por vehiculo</h5>
                  {s.porVehiculo.map((v) => (
                    <div key={v.vehiculoId} className="concepto-nomina">
                      <span>
                        {placa(v.vehiculoId)} ({v.porcentaje ? `${v.porcentaje} %` : "recibio la liquidacion"})
                      </span>
                      <span>
                        {v.repartido ? `repartido ${moneda(v.repartido)}` : ""} {v.liquidado ? `· viajes ${moneda(v.liquidado)}` : ""}{" "}
                        {v.recibido ? `· recibio ${moneda(v.recibido)}` : ""}
                      </span>
                    </div>
                  ))}
                </div>
                <div>
                  <h5>Gastos propios</h5>
                  {s.gastosPropios.length ? (
                    s.gastosPropios.map((g, i) => (
                      <div key={i} className="concepto-nomina">
                        <span>{g.descripcion}</span>
                        <span>{g.monto < 0 ? `+ ${moneda(-g.monto)}` : `- ${moneda(g.monto)}`}</span>
                      </div>
                    ))
                  ) : (
                    <span className="dato-sec">Ninguno en el mes.</span>
                  )}
                </div>
              </div>
            </div>
          )}
        />
      </div>
      {configurar && (
        <VentanaFondos
          gmfPorMil={u.gmfPorMil}
          inicio={u.inicio}
          alCerrar={() => setConfigurar(false)}
          alGuardar={() => {
            setConfigurar(false);
            alCambiar();
          }}
        />
      )}
    </>
  );
}

/** Base y saldo inicial del fondo de cada vehiculo, y el 4 x 1000 (rol total). */
function VentanaFondos({ gmfPorMil, inicio, alCerrar, alGuardar }: { gmfPorMil: number; inicio: string; alCerrar: () => void; alGuardar: () => void }) {
  const [fondos, setFondos] = useState<ConfigFondo[] | null>(null);
  const [gmf, setGmf] = useState(String(gmfPorMil));
  const [error, setError] = useState<string | null>(null);
  const [cambios, setCambios] = useState<Record<number, { base: string; saldoInicial: string; desde: string }>>({});
  useEffect(() => {
    apiUtilidades
      .fondos()
      .then(setFondos)
      .catch((exc) => setError(exc instanceof Error ? exc.message : "No se pudieron cargar los fondos."));
  }, []);
  async function guardar() {
    setError(null);
    try {
      for (const f of fondos ?? []) {
        const c = cambios[f.vehiculoId];
        if (!c) continue;
        await apiUtilidades.guardarFondo(f.vehiculoId, { base: Number(c.base), saldoInicial: Number(c.saldoInicial), nota: f.nota, desde: c.desde || null });
      }
      if (Number(gmf) !== gmfPorMil) await apiUtilidades.guardarGmf(Number(gmf));
      alGuardar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
    }
  }
  const valor = (f: ConfigFondo, k: "base" | "saldoInicial" | "desde") => cambios[f.vehiculoId]?.[k] ?? String(f[k] ?? "");
  const cambiar = (f: ConfigFondo, k: "base" | "saldoInicial" | "desde", v: string) =>
    setCambios({ ...cambios, [f.vehiculoId]: { base: valor(f, "base"), saldoInicial: valor(f, "saldoInicial"), desde: valor(f, "desde"), [k]: v } });
  return (
    <Modal
      titulo="Fondos de los vehiculos"
      ancho="wide"
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={guardar} disabled={!fondos}>
            Guardar
          </button>
        </>
      }
    >
      {error && <div className="alert danger">{error}</div>}
      <div className="section-desc" style={{ marginBottom: "0.6rem" }}>
        Base: lo que se deja en cada carro y no se reparte (por si se accidenta o necesita un arreglo mayor). Saldo inicial: lo que tenia el fondo al empezar{" "}
        {nombreMes(inicio)} (lo que quedo de los meses pasados; el "mes anterior" de la hoja de cada carro). El mes de inicio es el de la fecha desde la que se
        registran gastos (Gastos &gt; Cierre de meses). Despues de aprobar un mes ya no se cambia. Cuentas desde: si la cuenta de un carro empieza despues (por
        ejemplo en octubre), antes de ese mes no acumula ni reparte nada y su saldo inicial arranca ese mes; vacio, desde el inicio.
      </div>
      {!fondos ? (
        <div className="dato-sec">Cargando...</div>
      ) : (
        <table className="tabla tabla-compacta">
          <thead>
            <tr>
              <th>Vehiculo</th>
              <th className="num">Base</th>
              <th className="num">Saldo inicial</th>
              <th>Cuentas desde</th>
            </tr>
          </thead>
          <tbody>
            {fondos.map((f) => (
              <tr key={f.vehiculoId}>
                <td>{placaConGuion(f.placa)}</td>
                <td className="num">
                  <input
                    type="number"
                    min={0}
                    style={{ width: "9rem", textAlign: "right" }}
                    value={valor(f, "base")}
                    onChange={(e) => cambiar(f, "base", e.target.value)}
                  />
                </td>
                <td className="num">
                  <input
                    type="number"
                    style={{ width: "9rem", textAlign: "right" }}
                    value={valor(f, "saldoInicial")}
                    onChange={(e) => cambiar(f, "saldoInicial", e.target.value)}
                  />
                </td>
                <td>
                  <input type="month" min={inicio} value={valor(f, "desde")} onChange={(e) => cambiar(f, "desde", e.target.value)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="campos-cuadro" style={{ marginTop: "0.8rem" }}>
        <div>
          <label>4 x 1000 al repartir (por mil)</label>
          <input type="number" min={0} step="any" value={gmf} onChange={(e) => setGmf(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}

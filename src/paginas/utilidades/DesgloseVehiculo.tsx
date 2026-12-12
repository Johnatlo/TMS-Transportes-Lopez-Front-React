/**
 * Desglose de un carro en el mes con la forma del cuadro de antes (SWK-973),
 * el mismo en Rentabilidad, en Reparto a socios y en la cuenta del vehiculo:
 * 1. Producido: lo que pagan los clientes menos los descuentos del viaje.
 * 2. Lo del conductor: los anticipos (lo que se le dio en los viajes), el
 *    sueldo (% + rojo + sueldo: el rojo lo asume el conductor, se le descuenta
 *    al liquidarlo) y lo que la empresa paga por el (pension, ARL, caja, prima,
 *    cesantias, intereses, vacaciones...), uno por uno.
 * 3. Arreglos y gastos del carro, y 4. gastos generales, por tipo de gasto.
 * 5. Queda: producido - todo lo anterior (la utilidad del carro).
 * 6. El fondo: + mes anterior = antes de repartir; la base que se deja en el
 *    carro; - repartimos = lo que queda. Lo pagado al dueno es solo dato.
 * Los colores son los del desglose de Rentabilidad.
 */
import { useState } from "react";
import { moneda } from "../../api/cliente";
import type { PartidaUtilidad, UtilidadesMes } from "../../api/cliente";
import { Pastilla } from "../../componentes/TablaDatos";
import type { TonoPastilla } from "../../componentes/TablaDatos";
import { fechaCorta } from "../cuadro/estadosCuadro";
import { NOMBRE_CATEGORIA } from "../gastos/nombres";
import { DESCUENTOS, porCategoria } from "./pasos";
import { arreglosDe, esCuentaViaje, lineasFondo, nominaPorConcepto } from "./cuadroCarro";
import LinksViaje from "../../componentes/LinksViaje";

type FilaVehiculo = UtilidadesMes["vehiculos"][number];

/** Color de cada tipo de gasto (el mismo en todos los pasos). */
const TONO_CATEGORIA: Record<string, TonoPastilla> = {
  VEHICULO: "naranja",
  SEGUROS: "azul",
  IMPUESTOS: "amarillo",
  CREDITO: "morado",
  NOMINA: "verde",
  OFICINA: "turquesa",
  SERVICIOS: "turquesa",
  SOCIO: "morado",
  OTROS: "neutro",
};
const ORDEN_CATEGORIAS = Object.keys(NOMBRE_CATEGORIA);

/** Un renglon: los que restan con "-", los ingresos repartidos (negativos) con "+"; "=" es un total. */
function Renglon({ etiqueta, valor, signo = "-", sangria = false }: { etiqueta: React.ReactNode; valor: number; signo?: "-" | "=" | ""; sangria?: boolean }) {
  const texto = signo === "=" || signo === "" ? moneda(valor) : valor < 0 ? `+ ${moneda(-valor)}` : valor > 0 ? `- ${moneda(valor)}` : "-";
  return (
    <tr className={signo === "=" ? "desglose-total" : valor ? "" : "desglose-cero"}>
      <td style={sangria ? { paddingLeft: "1.4rem" } : undefined}>{etiqueta}</td>
      <td className="num">{texto}</td>
    </tr>
  );
}

/** Titulo de un bloque. */
const Titulo = ({ texto }: { texto: string }) => (
  <tr className="desglose-titulo">
    <th colSpan={2}>{texto}</th>
  </tr>
);

/** Los gastos del libro de un paso, por tipo de gasto: la categoria con su subtotal y debajo cada gasto. */
function GastosPorTipo({ partidas }: { partidas: PartidaUtilidad[] }) {
  return (
    <>
      {porCategoria(partidas, ORDEN_CATEGORIAS).map((g) => (
        <FilasCategoria key={g.categoria} categoria={g.categoria} partidas={g.partidas} total={g.total} />
      ))}
    </>
  );
}

/** Una categoria: su pastilla de color y subtotal; sus gastos debajo (si son varios). */
function FilasCategoria({ categoria, partidas, total }: { categoria: string; partidas: PartidaUtilidad[]; total: number }) {
  const nombre = <Pastilla tono={TONO_CATEGORIA[categoria] ?? "neutro"}>{NOMBRE_CATEGORIA[categoria] ?? categoria}</Pastilla>;
  if (partidas.length === 1)
    return (
      <Renglon
        etiqueta={
          <>
            {nombre} {partidas[0].descripcion}
          </>
        }
        valor={total}
      />
    );
  return (
    <>
      <Renglon
        etiqueta={
          <>
            {nombre} <strong>{partidas.length} gastos</strong>
          </>
        }
        valor={total}
      />
      {partidas.map((p) => (
        <Renglon key={p.gastoId} etiqueta={<span className="dato-sec">{p.descripcion}</span>} valor={p.monto} sangria />
      ))}
    </>
  );
}

/** Aportes y prestaciones de la nomina, en el orden del cuadro. */
const PRESTACIONES: Array<[string, string]> = [
  ["pensionEmpleador", "Pension (empresa)"],
  ["saludEmpleador", "Salud (empresa)"],
  ["arl", "ARL"],
  ["caja", "Caja de compensacion"],
  ["prima", "Prima"],
  ["cesantias", "Cesantias"],
  ["interesesCesantias", "Intereses de cesantias"],
  ["vacaciones", "Vacaciones"],
  ["upcAdicional", "UPC adicional"],
  ["ajuste", "Ajuste de nomina"],
  ["otros", "Otros de nomina"],
];

/** El desglose de un carro en el mes, como el cuadro SWK-973 (ver arriba). */
export default function DesgloseVehiculo({ v }: { v: Pick<FilaVehiculo, "cascada" | "detalleViajes" | "nomina"> & { fondo?: FilaVehiculo["fondo"] } }) {
  const c = v.cascada;
  const [viajes, setViajes] = useState(false);
  const suma = (k: "combustible" | "efectivo" | "transferencia") => v.detalleViajes.reduce((s, t) => s + (t[k] ?? 0), 0);
  const partes = { combustible: suma("combustible"), efectivo: suma("efectivo"), transferencia: suma("transferencia") };
  const conPartes = partes.combustible + partes.efectivo + partes.transferencia > 0;
  const producido = c.ingresos - c.totalDescuentos;
  const cuentas = c.directos.filter(esCuentaViaje);
  const arreglos = arreglosDe(v);
  const nomina = nominaPorConcepto(v);
  const de = (k: string) => nomina.get(k) ?? 0;
  const porcentaje = de("variable") + de("viaticos");
  const sueldo = de("basico") + de("auxilio");
  const rojo = de("rojo");
  const totalSueldo = porcentaje + sueldo + rojo;
  const prestaciones = PRESTACIONES.filter(([k]) => de(k));
  const totalPrestaciones = prestaciones.reduce((s, [k]) => s + de(k), 0);
  const totalAnticipos = c.anticipos + cuentas.reduce((s, p) => s + p.monto, 0);
  const totalArreglos = arreglos.reduce((s, p) => s + p.monto, 0);
  return (
    <div className="detalle-tanqueo" onClick={(e) => e.stopPropagation()}>
      <div className="desglose-cascada">
        <table className="tabla tabla-compacta desglose">
          <tbody className="desglose-empresa">
            <Titulo texto={`1. Producido (${c.viajes} viajes)`} />
            <Renglon etiqueta="Lo que pagan los clientes" valor={c.ingresos} signo="" />
            {DESCUENTOS.filter(([k]) => c.descuentos[k]).map(([k, t]) => (
              <Renglon key={k} etiqueta={t} valor={c.descuentos[k]} sangria />
            ))}
            <Renglon etiqueta="Producido" valor={producido} signo="=" />
          </tbody>
          <tbody className="desglose-anticipo">
            <Titulo texto="2. Lo del conductor" />
            {conPartes ? (
              <>
                <Renglon etiqueta="Anticipos: combustible" valor={partes.combustible} />
                <Renglon etiqueta="Anticipos: efectivo" valor={partes.efectivo} />
                {partes.transferencia > 0 && <Renglon etiqueta="Anticipos: transferencia" valor={partes.transferencia} />}
              </>
            ) : (
              c.anticipos !== 0 && <Renglon etiqueta="Anticipos de los viajes" valor={c.anticipos} />
            )}
            {cuentas.length > 0 && (
              <Renglon
                etiqueta={`Anticipos de los viajes con cuenta (${cuentas.length}): lo que recibio el conductor`}
                valor={cuentas.reduce((s, p) => s + p.monto, 0)}
              />
            )}
            <Renglon etiqueta="Total anticipos" valor={totalAnticipos} signo="=" />
            {c.conductor.length ? (
              <>
                <Renglon etiqueta={<strong>Sueldo (% + rojo + sueldo)</strong>} valor={totalSueldo} />
                <Renglon etiqueta="% salarial y viaticos" valor={porcentaje} sangria />
                <Renglon
                  etiqueta={
                    rojo <= 0 ? "Rojo de los viajes (lo asume el conductor: se le descuenta)" : "Rojo de los viajes (lo puso el conductor: se le devuelve)"
                  }
                  valor={rojo}
                  sangria
                />
                <Renglon etiqueta="Sueldo basico y auxilio" valor={sueldo} sangria />
                {prestaciones.map(([k, t]) => (
                  <Renglon key={k} etiqueta={t} valor={de(k)} />
                ))}
                <Renglon etiqueta="Total nomina del conductor" valor={totalSueldo + totalPrestaciones} signo="=" />
              </>
            ) : (
              <tr className="desglose-cero">
                <td colSpan={2}>Sin nomina cargada en el mes (se carga al liquidar al conductor o al cerrar la nomina).</td>
              </tr>
            )}
          </tbody>
        </table>
        <table className="tabla tabla-compacta desglose">
          <tbody className="desglose-dueno">
            <Titulo texto="3. Arreglos y gastos del carro" />
            {arreglos.length ? (
              <GastosPorTipo partidas={arreglos} />
            ) : (
              <tr className="desglose-cero">
                <td colSpan={2}>Sin arreglos en el mes.</td>
              </tr>
            )}
            <Renglon etiqueta="Total arreglos" valor={totalArreglos} signo="=" />
          </tbody>
          <tbody className="desglose-generales">
            <Titulo texto="4. Gastos generales (lo que le toca al carro)" />
            {c.generales.length ? (
              <GastosPorTipo partidas={c.generales} />
            ) : (
              <tr className="desglose-cero">
                <td colSpan={2}>Sin gastos generales en el mes.</td>
              </tr>
            )}
            <Renglon etiqueta="Total generales" valor={c.totalGenerales} signo="=" />
          </tbody>
          <tbody className="desglose-resultado">
            <Titulo texto="5. Queda" />
            <Renglon etiqueta="Producido" valor={producido} signo="" />
            <Renglon etiqueta="Anticipos" valor={totalAnticipos} />
            <Renglon etiqueta="Nomina del conductor (sueldo, % y rojo)" valor={totalSueldo} />
            <Renglon etiqueta="Aportes y prestaciones" valor={totalPrestaciones} />
            <Renglon etiqueta="Arreglos" valor={totalArreglos} />
            <Renglon etiqueta="Gastos generales" valor={c.totalGenerales} />
            <Renglon etiqueta="Queda (utilidad del carro)" valor={c.utilidad} signo="=" />
          </tbody>
          {v.fondo && (
            <tbody className="desglose-empresa">
              <Titulo texto="6. Fondo y reparto" />
              {lineasFondo(v.fondo).map((l) => (
                <Renglon
                  key={l.texto}
                  etiqueta={l.texto.trim().charAt(0).toUpperCase() + l.texto.trim().slice(1)}
                  valor={l.signo === "+" ? -l.valor : l.valor}
                  signo={l.signo === "=" ? "=" : l.signo === "" ? "" : "-"}
                  sangria={l.texto.startsWith(" ")}
                />
              ))}
            </tbody>
          )}
        </table>
      </div>
      {v.detalleViajes.length > 0 && (
        <>
          <button className="btn-link" onClick={() => setViajes(!viajes)}>
            {viajes ? "Ocultar viajes" : `Ver los ${v.detalleViajes.length} viajes`}
          </button>
          {viajes && (
            <div style={{ overflowX: "auto" }}>
              <table className="tabla tabla-compacta">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Manifiesto</th>
                    <th>Cliente</th>
                    <th className="num">Flete</th>
                    <th className="num">Descuentos</th>
                    <th className="num">Anticipo</th>
                    <th className="num">Saldo al dueno</th>
                  </tr>
                </thead>
                <tbody>
                  {v.detalleViajes.map((t) => (
                    <tr key={t.id}>
                      <td>{fechaCorta(t.fecha)}</td>
                      <td>
                        {t.manifiesto ?? "-"} <LinksViaje remisionUrl={t.remisionUrl} facturaUrl={t.facturaUrl} />
                      </td>
                      <td>{t.cliente}</td>
                      <td className="num">{moneda(t.flete)}</td>
                      <td className="num">{moneda(DESCUENTOS.reduce((s, [k]) => s + (t[k] ?? 0), 0))}</td>
                      <td className="num">{moneda(t.anticipo)}</td>
                      <td className="num">{moneda(t.saldoBeneficiario)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

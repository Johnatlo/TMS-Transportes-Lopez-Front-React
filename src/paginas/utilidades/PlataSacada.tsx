/**
 * "Plata que saco": ventana con todo lo que le salio a un socio (Reparto a
 * socios > Socios) o a los duenos de un carro (Rentabilidad > Cuenta del
 * vehiculo) en un rango de fechas: viajes pagados al dueno, liquidaciones a
 * duenos, pagos de su cuenta, prestamos y gastos propios, en orden de fecha,
 * con el total por tipo y en Excel. El calculo es del servidor (ver
 * backend/src/plataSacada.ts).
 */
import { useState } from "react";
import { apiUtilidades, hoyColombia, moneda } from "../../api/cliente";
import type { PlataSacada as Datos, SalidaSocio } from "../../api/cliente";
import { useDatos } from "../../ganchos/useDatos";
import { Cargando, ErrorCarga } from "../../componentes/Estado";
import Modal from "../../componentes/Modal";
import { fechaCorta } from "../cuadro/estadosCuadro";
import { placaConGuion } from "../cuadro/facturacion";

/** Nombre corto de cada tipo en la tabla. */
const TIPO: Record<SalidaSocio["tipo"], string> = {
  VIAJE: "Pago del saldo de un viaje",
  LIQUIDACION: "Liquidación a dueños",
  PAGO_CUENTA: "Pago de su cuenta",
  PRESTAMO: "Préstamo o adelanto",
  GASTO_PROPIO: "Gasto propio",
};

/** Primer dia del mes de una fecha "AAAA-MM-DD". */
const inicioDeMes = (f: string) => `${f.slice(0, 8)}01`;

/** Descarga el Excel: los movimientos y los totales por tipo. */
async function exportar(d: Datos, titulo: string, nombreArchivo: string, porSocio: boolean) {
  const { descargarLibro } = await import("../../componentes/excelTabla");
  const { fechaExcel, nota, placaGuion, renglon, seccion, tabla, tituloHoja } = await import("./excelCuadroCarro");
  await descargarLibro(
    [
      {
        nombre: "Plata que saco",
        armar: (hoja) => {
          const subtitulo = `SOFI por Transportes López · del ${fechaCorta(d.desde)} al ${fechaCorta(d.hasta)} · generado el ${fechaCorta(hoyColombia())}`;
          tituloHoja(hoja, titulo, subtitulo, 6);
          let fila = 4;
          seccion(hoja, fila++, 1, 6, "Total por tipo");
          for (const t of d.totales) renglon(hoja, fila++, 1, 6, `${t.nombre} (${t.cantidad})`, Math.round(t.valor));
          renglon(hoja, fila++, 1, 6, "= Total que sacó", Math.round(d.total), "total");
          fila++;
          seccion(hoja, fila++, 1, 6, "Movimiento por movimiento");
          if (!d.movimientos.length) {
            nota(hoja, fila, 1, 6, "No le salió plata en esas fechas.");
            return;
          }
          fila = tabla<SalidaSocio>(
            hoja,
            fila,
            [
              { titulo: "Fecha", ancho: 12, tipo: "fecha", valor: (m) => fechaExcel(m.fecha) },
              { titulo: "Qué", ancho: 26, tipo: "texto", valor: (m) => TIPO[m.tipo] },
              { titulo: "Carro", ancho: 10, tipo: "texto", valor: (m) => (m.placa ? placaGuion(m.placa) : "") },
              { titulo: "Detalle", ancho: 60, tipo: "texto", valor: (m) => m.detalle + (m.soporteUrl ? ` · soporte: ${m.soporteUrl}` : "") },
              {
                titulo: porSocio ? "Su parte" : "Participación",
                ancho: 14,
                tipo: "texto",
                valor: (m) => (m.porcentaje !== null ? `${m.porcentaje} % de ${moneda(m.valorCompleto ?? 0)}` : ""),
              },
              { titulo: "Valor", ancho: 16, tipo: "pesos", valor: (m) => Math.round(m.valor), sumar: true },
            ],
            d.movimientos,
          );
          nota(hoja, fila + 1, 1, 6, "Los valores negativos restan: lo que el socio devolvió o los ingresos de sus gastos propios.");
        },
      },
    ],
    nombreArchivo,
  );
}

/** La ventana. Por socio (socioId) o por carro (vehiculoId). */
export default function PlataSacada({
  socioId,
  vehiculoId,
  nombre,
  alCerrar,
}: {
  socioId?: number;
  vehiculoId?: number;
  /** El socio o la placa, para el titulo. */
  nombre: string;
  alCerrar: () => void;
}) {
  const hoy = hoyColombia();
  const [desde, setDesde] = useState(inicioDeMes(hoy));
  const [hasta, setHasta] = useState(hoy);
  const [exportando, setExportando] = useState(false);
  const valido = !!desde && !!hasta && desde <= hasta;
  const carga = useDatos(
    () => (valido ? apiUtilidades.plataSacada({ socioId, vehiculoId }, desde, hasta) : Promise.resolve(null)),
    [socioId, vehiculoId, desde, hasta],
  );
  const porSocio = socioId !== undefined;
  const titulo = porSocio ? `Plata que sacó ${nombre}` : `Plata que sacaron los dueños de ${placaConGuion(nombre)}`;
  const d = carga.datos;

  return (
    <Modal
      ancho="wide"
      titulo={titulo}
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cerrar
          </button>
          <button
            className="btn-primary"
            disabled={!d || exportando}
            onClick={async () => {
              if (!d) return;
              setExportando(true);
              try {
                await exportar(d, titulo, `plata-que-saco-${nombre.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${desde}-a-${hasta}`, porSocio);
              } finally {
                setExportando(false);
              }
            }}
          >
            {exportando ? "Armando el Excel..." : "Descargar Excel"}
          </button>
        </>
      }
    >
      <div className="campos-cuadro" style={{ gridTemplateColumns: "repeat(2, minmax(0, 12rem))" }}>
        <div>
          <label>Desde</label>
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </div>
        <div>
          <label>Hasta</label>
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </div>
      </div>
      <p className="dato-sec" style={{ margin: "0.4rem 0 0.8rem" }}>
        {porSocio
          ? "Viajes pagados al dueño (por la fecha de pago y su participación en cada carro), liquidaciones a dueños de los carros en sociedad con Mauricio, pagos de su cuenta, préstamos y gastos propios."
          : "Viajes pagados al dueño (por la fecha de pago), liquidaciones a dueños si el carro está en sociedad con Mauricio y la parte del carro en los préstamos. Los pagos de la cuenta y los gastos propios son del socio: se ven en Reparto a socios > Socios."}
      </p>
      {!valido ? (
        <div className="alert warning">La fecha desde va antes de la fecha hasta.</div>
      ) : carga.cargando && !d ? (
        <Cargando que="la plata que sacó" />
      ) : carga.error ? (
        <ErrorCarga mensaje={carga.error} alReintentar={carga.recargar} />
      ) : d ? (
        <>
          <div className="tarjetas-vehiculo" style={{ marginBottom: "0.8rem" }}>
            {d.totales.map((t) => (
              <div key={t.tipo} className="tarjeta-vehiculo">
                <strong>{t.nombre}</strong>
                <span className="dato-sec">{t.cantidad} movimiento(s)</span>
                <span>{moneda(t.valor)}</span>
              </div>
            ))}
            <div className="tarjeta-vehiculo activo">
              <strong>Total que sacó</strong>
              <span className="dato-sec">
                del {fechaCorta(d.desde)} al {fechaCorta(d.hasta)}
              </span>
              <span>{moneda(d.total)}</span>
            </div>
          </div>
          {d.movimientos.length ? (
            <div style={{ maxHeight: "50vh", overflowY: "auto" }}>
              <table className="tabla tabla-compacta" style={{ width: "100%" }}>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Qué</th>
                    <th>Carro</th>
                    <th>Detalle</th>
                    <th className="num">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {d.movimientos.map((m, i) => (
                    <tr key={i}>
                      <td style={{ whiteSpace: "nowrap" }}>{fechaCorta(m.fecha)}</td>
                      <td>{TIPO[m.tipo]}</td>
                      <td>{m.placa ? placaConGuion(m.placa) : "-"}</td>
                      <td style={{ whiteSpace: "normal" }}>
                        {m.detalle}{" "}
                        {m.soporteUrl && (
                          <a href={m.soporteUrl} target="_blank" rel="noreferrer">
                            soporte
                          </a>
                        )}
                      </td>
                      <td className="num" style={{ whiteSpace: "nowrap" }}>
                        <strong className={m.valor < 0 ? "texto-vencido" : undefined}>{moneda(m.valor)}</strong>
                        {m.porcentaje !== null && (
                          <span className="dato-sec" style={{ display: "block" }}>
                            {m.porcentaje} % de {moneda(m.valorCompleto ?? 0)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th colSpan={4}>Total</th>
                    <th className="num">{moneda(d.total)}</th>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <p className="dato-sec" style={{ textAlign: "center", padding: "1.2rem 0", margin: 0 }}>
              No le salió plata en esas fechas.
            </p>
          )}
        </>
      ) : null}
    </Modal>
  );
}

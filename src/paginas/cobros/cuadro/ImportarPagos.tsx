/**
 * Carga del Excel de pagos de meses anteriores ("PAGOS LOPEZ": una hoja por
 * mes) al cuadro pagos, con revision antes de guardar:
 *
 * 1. Se elige el archivo; el navegador lee los viajes de cada hoja.
 * 2. El servidor propone que hacer con cada uno:
 *    - Completar: ya esta en el cuadro; se llena solo lo vacio (factura,
 *      fechas de pago, anticipo...). Lo distinto se muestra y no se toca.
 *    - Crear como historial: de antes de septiembre y no esta. Se ve en el
 *      cuadro, Rentabilidad y Liquidacion de viajes, pero no va a Cartera,
 *      alertas, envio a facturacion ni Cuentas conductores.
 *    - Sin cargar: de septiembre en adelante y no se encontro (puede estar con
 *      otro dato): se crea solo si se marca.
 *    - Sin cambios: ya esta igual (o ya se cargo antes).
 * 3. Se revisa y se confirma. Reimportar no duplica.
 */
import { useMemo, useState } from "react";
import { apiCuadro } from "../../../api/cliente";
import type { AccionPago, PagoPropuesto } from "../../../api/cliente";
import Modal from "../../../componentes/Modal";
import Indicador from "../../../componentes/Indicador";
import TablaDatos, { Pastilla } from "../../../componentes/TablaDatos";
import type { Columna, PestanaTabla, TonoPastilla } from "../../../componentes/TablaDatos";
import { leerHojas, pagosDesdeHojas } from "../cargaExcel";
import { fechaCorta, moneda } from "../../../formato";
import { confirmar } from "../../../componentes/Confirmar";

const ACCION: Record<AccionPago, { etiqueta: string; tono: TonoPastilla }> = {
  CREAR_HISTORICO: { etiqueta: "Crear (historial)", tono: "azul" },
  CREAR: { etiqueta: "Crear", tono: "morado" },
  COMPLETAR: { etiqueta: "Completar", tono: "ok" },
  SIN_CAMBIOS: { etiqueta: "Sin cambios", tono: "neutro" },
  OMITIR: { etiqueta: "Sin cargar", tono: "aviso" },
};

/** Valor de un cambio como texto. */
const valorTexto = (v: string | number | null) =>
  v === null || v === "" ? "vacio" : typeof v === "number" ? (v >= 1000 ? moneda(v) : String(v)) : /^\d{4}-\d{2}-\d{2}$/.test(v) ? fechaCorta(v) : v;

/** Ventana de la carga del Excel de pagos. */
export default function ImportarPagos({ alCerrar, alCambiar }: { alCerrar: () => void; alCambiar: () => void }) {
  const [filas, setFilas] = useState<PagoPropuesto[] | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function leer(archivo: File | undefined) {
    if (!archivo) return;
    setError(null);
    setAviso(null);
    setTrabajando(true);
    try {
      const leidas = pagosDesdeHojas(await leerHojas(archivo));
      if (leidas.length === 0) throw new Error("No se encontraron viajes: el libro debe traer una hoja por mes (ENE 26, FEB 26...) con FECHA y PLACA.");
      setFilas(await apiCuadro.previaPagos(leidas));
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo leer el archivo.");
    } finally {
      setTrabajando(false);
    }
  }

  const cuenta = useMemo(() => {
    const c: Record<AccionPago, number> = { CREAR_HISTORICO: 0, CREAR: 0, COMPLETAR: 0, SIN_CAMBIOS: 0, OMITIR: 0 };
    for (const f of filas ?? []) c[f.accion]++;
    return c;
  }, [filas]);
  const conDiferencias = (filas ?? []).filter((f) => f.diferencias.length > 0).length;

  /** Cambia la accion de una fila (solo entre las que tienen sentido para ella). */
  const cambiar = (clave: string, fila: number, hoja: string, accion: AccionPago) =>
    setFilas((fs) => (fs ?? []).map((f) => (f.clave === clave && f.fila === fila && f.hoja === hoja ? { ...f, accion } : f)));

  async function cargar() {
    if (!filas) return;
    const aCargar = filas.filter((f) => f.accion === "CREAR" || f.accion === "CREAR_HISTORICO" || f.accion === "COMPLETAR");
    if (!aCargar.length) return;
    const crear = aCargar.filter((f) => f.accion !== "COMPLETAR").length;
    if (!(await confirmar(`¿Cargar ${crear} viaje(s) nuevos y completar ${aCargar.length - crear}? Se puede volver a cargar el mismo Excel sin duplicar.`)))
      return;
    setTrabajando(true);
    setError(null);
    try {
      const r = await apiCuadro.importarPagos(aCargar);
      setAviso(`Listo: ${r.historicos} viaje(s) creados como historial, ${r.creados} creados como viajes normales y ${r.completados} completados.`);
      setFilas(null);
      alCambiar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo cargar.");
    } finally {
      setTrabajando(false);
    }
  }

  const columnas: Columna<PagoPropuesto>[] = [
    { id: "hoja", titulo: "Hoja", filtrable: true, valor: (f) => f.hoja, celda: (f) => <span className="dato-sec">{`${f.hoja} · fila ${f.fila}`}</span> },
    { id: "fecha", titulo: "Fecha", valor: (f) => f.fecha, celda: (f) => fechaCorta(f.fecha) },
    { id: "placa", titulo: "Placa", filtrable: true, valor: (f) => f.placa, celda: (f) => <strong>{f.placa}</strong> },
    { id: "empresa", titulo: "Empresa", filtrable: true, valor: (f) => f.empresa, celda: (f) => f.empresa },
    {
      id: "documentos",
      titulo: "Manifiesto / remision",
      valor: (f) => `${f.manifiesto ?? ""} ${f.remision ?? ""}`,
      celda: (f) => (
        <>
          <span className="codigo">{f.manifiesto ?? "-"}</span>
          <span className="dato-sec">{f.remision ? `rem. ${f.remision}` : ""}</span>
        </>
      ),
    },
    { id: "flete", titulo: "Flete", alinear: "derecha", valor: (f) => f.flete, celda: (f) => (f.flete === null ? "-" : moneda(f.flete)) },
    {
      id: "factura",
      titulo: "Factura",
      valor: (f) => f.facturaNumero ?? "",
      celda: (f) => (
        <>
          <span className="codigo">{f.facturaNumero ?? "-"}</span>
          <span className="dato-sec">{f.facturaFechaPago ? `pagada ${fechaCorta(f.facturaFechaPago)}` : f.facturaNumero ? "sin pagar" : ""}</span>
        </>
      ),
    },
    {
      id: "accion",
      titulo: "Que se hace",
      filtrable: true,
      valor: (f) => ACCION[f.accion].etiqueta,
      celda: (f) => {
        // Crear o no crear (los que no estan); completar o no (los que si estan).
        const opciones: AccionPago[] = f.cuadroId ? ["COMPLETAR", "SIN_CAMBIOS"] : f.fecha < "2026-09-01" ? ["CREAR_HISTORICO", "OMITIR"] : ["OMITIR", "CREAR"];
        if (f.cuadroId && !f.cambios.length) return <Pastilla tono={ACCION[f.accion].tono}>{ACCION[f.accion].etiqueta}</Pastilla>;
        if (!f.cuadroId && f.accion === "SIN_CAMBIOS") return <Pastilla tono="neutro">Ya cargado</Pastilla>;
        return (
          <select value={f.accion} onClick={(e) => e.stopPropagation()} onChange={(e) => cambiar(f.clave, f.fila, f.hoja, e.target.value as AccionPago)}>
            {opciones.map((a) => (
              <option key={a} value={a}>
                {a === "SIN_CAMBIOS" ? "No completar" : ACCION[a].etiqueta}
              </option>
            ))}
          </select>
        );
      },
    },
    {
      id: "detalle",
      titulo: "Detalle",
      valor: (f) => [...f.cambios, ...f.diferencias].map((c) => c.titulo).join(", "),
      celda: (f) => (
        <div className="detalle-importacion">
          {f.cambios.map((c) => (
            <span key={`c-${c.campo}`} className="dato-sec texto-ok">
              + {c.titulo}: {valorTexto(c.enExcel)}
            </span>
          ))}
          {f.diferencias.map((c) => (
            <span key={`d-${c.campo}`} className="dato-sec texto-aviso">
              {c.titulo}: cuadro {valorTexto(c.enCuadro)} · Excel {valorTexto(c.enExcel)}
            </span>
          ))}
          {f.duda && <span className="dato-sec texto-vencido">{f.duda}</span>}
        </div>
      ),
    },
  ];
  const pestanas: PestanaTabla<PagoPropuesto>[] = [
    { id: "revisar", etiqueta: "Para revisar", incluye: (f) => !!f.duda || f.diferencias.length > 0 },
    { id: "historico", etiqueta: "Historial (crear)", incluye: (f) => !f.cuadroId && f.fecha < "2026-09-01" && f.accion !== "SIN_CAMBIOS" },
    { id: "completar", etiqueta: "Completar", incluye: (f) => !!f.cuadroId && f.cambios.length > 0 },
    { id: "todas", etiqueta: "Todas", incluye: () => true },
  ];
  const omitidosNuevos = (filas ?? []).filter((f) => !f.cuadroId && f.fecha >= "2026-09-01" && f.accion === "OMITIR");

  return (
    <Modal
      titulo="Cargar el Excel de pagos de meses anteriores"
      ancho="pantalla"
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cerrar
          </button>
          {filas && (
            <button className="btn-primary" onClick={cargar} disabled={trabajando || cuenta.CREAR + cuenta.CREAR_HISTORICO + cuenta.COMPLETAR === 0}>
              {trabajando ? "Cargando..." : `Cargar (${cuenta.CREAR + cuenta.CREAR_HISTORICO} nuevos, ${cuenta.COMPLETAR} a completar)`}
            </button>
          )}
        </>
      }
    >
      {error && <div className="alert danger">{error}</div>}
      {aviso && <div className="alert success">{aviso}</div>}
      {!filas && (
        <>
          <div className="section-desc" style={{ marginBottom: "0.8rem" }}>
            Elige el Excel de pagos (una hoja por mes: ENE 26, FEB 26...). Los viajes que ya estan en el cuadro solo se completan con lo que les falta; los de
            antes de septiembre que no estan se crean como historial (no van a Cartera ni a las alertas). Antes de guardar puedes revisar todo.
          </div>
          <input type="file" accept=".xlsx" disabled={trabajando} onChange={(e) => leer(e.target.files?.[0])} />
          {trabajando && <div className="dato-sec">Leyendo y cruzando con el cuadro pagos...</div>}
        </>
      )}
      {filas && (
        <>
          <div className="tarjeta indicadores" style={{ marginBottom: "0.75rem" }}>
            <Indicador titulo="Crear como historial" valor={cuenta.CREAR_HISTORICO} detalle="antes de septiembre, no estaban" />
            <Indicador titulo="Completar" valor={cuenta.COMPLETAR} detalle="ya estan: se llena lo vacio" />
            <Indicador titulo="Con diferencias" valor={conDiferencias} detalle="el cuadro tiene otro dato: no se toca" alerta={conDiferencias > 0} />
            <Indicador titulo="Sin cargar" valor={cuenta.OMITIR} detalle="sep. en adelante, no se encontraron" alerta={cuenta.OMITIR > 0} />
            <Indicador titulo="Sin cambios" valor={cuenta.SIN_CAMBIOS} detalle="ya estan iguales o ya se cargaron" />
          </div>
          {omitidosNuevos.length > 0 && (
            <div className="alert warning" style={{ marginBottom: "0.6rem" }}>
              {omitidosNuevos.length} viaje(s) de septiembre en adelante no se encontraron en el cuadro (casi siempre urbanos o sin manifiesto). No se cargan a
              menos que los marques "Crear":{" "}
              <button
                className="btn-link"
                onClick={() => setFilas((fs) => (fs ?? []).map((f) => (omitidosNuevos.includes(f) ? { ...f, accion: "CREAR" } : f)))}
              >
                crear todos
              </button>
            </div>
          )}
          <div className="panel">
            <TablaDatos
              filas={filas}
              columnas={columnas}
              clave={(f) => `${f.hoja}-${f.fila}`}
              pestanas={pestanas}
              nombreArchivo="revision-excel-pagos"
              placeholderBusqueda="Buscar placa, empresa, manifiesto, remision, factura..."
              vacio="No hay filas en esta pestana."
            />
          </div>
        </>
      )}
    </Modal>
  );
}

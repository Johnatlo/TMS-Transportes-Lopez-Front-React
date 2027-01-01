/**
 * Libro de consecutivos de manifiestos y remesas: una fila por remesa, con
 * las columnas de la hoja de control de la empresa. Desde el 31/12/2026 van
 * tambien los viajes del Cuadro pagos sin manifiesto (urbanos...) con sus
 * datos de carga (municipios, producto, remitente y destinatario), para el
 * reporte a la UIAF: pestana "Sin manifiesto" y en el mismo Excel. Clic en
 * uno de ellos abre "Datos de carga" para completarlos o corregirlos a mano
 * (remitente y destinatario del catalogo de terceros, con su municipio).
 */
import { useState } from "react";
import { api } from "../api/cliente";
import type { FilaConsecutivo } from "../api/cliente";
import type { Tercero } from "../api/tipos";
import ComboBuscable from "./ComboBuscable";
import Modal from "./Modal";
import { useDatos } from "../ganchos/useDatos";
import { Cargando, ErrorCarga } from "./Estado";
import TablaDatos, { Pastilla } from "./TablaDatos";
import type { Columna, PestanaTabla } from "./TablaDatos";
import { ERRORES, ETIQUETA_ESTADO, tonoEstado } from "../paginas/operacion/estadosViaje";
import { descargarConsecutivos } from "./excelConsecutivos";
import LinksViaje from "./LinksViaje";
import { fechaHora, moneda } from "../formato";

/** Estado de la fila: el del viaje, salvo que la remesa ya este cumplida. */
function estadoFila(f: FilaConsecutivo): string {
  if (f.sinManifiesto) return "Sin manifiesto";
  if (f.estadoViaje === "ANULADO") return "Anulado";
  if (f.estadoViaje === "CUMPLIDO" || f.estadoRemesa === "CUMPLIDA") return "Cumplido";
  return ETIQUETA_ESTADO[f.estadoViaje] ?? f.estadoViaje;
}
/**
 * Color de la pastilla de estado: gris si anulado, verde si cumplido, y si no
 * el tono del estado del viaje.
 */
function tonoFila(f: FilaConsecutivo) {
  if (f.sinManifiesto) return f.faltan?.length ? ("aviso" as const) : ("info" as const);
  if (f.estadoViaje === "ANULADO") return "neutro" as const;
  if (f.estadoViaje === "CUMPLIDO" || f.estadoRemesa === "CUMPLIDA") return "ok" as const;
  return tonoEstado(f.estadoViaje);
}

/** Dia en hora de Colombia (el servidor guarda en UTC: de noche ya es el dia siguiente). */
const dia = (fecha: string) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(fecha));

/** "julio de 2026", para filtrar por mes como las hojas mensuales del Excel. */
const mesDe = (fecha: string) => new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", year: "numeric", month: "long" }).format(new Date(fecha));

const PESTANAS: PestanaTabla<FilaConsecutivo>[] = [
  { id: "todos", etiqueta: "Todos", incluye: () => true },
  { id: "expedidos", etiqueta: "Por cumplir", incluye: (f) => f.estadoViaje === "CONFIRMADO" && f.estadoRemesa !== "CUMPLIDA" },
  { id: "sinManifiesto", etiqueta: "Sin manifiesto", incluye: (f) => !!f.sinManifiesto },
  { id: "faltan", etiqueta: "Sin manifiesto con datos por completar", incluye: (f) => !!f.faltan?.length },
  { id: "cumplidos", etiqueta: "Cumplidos", incluye: (f) => estadoFila(f) === "Cumplido" },
  { id: "anulados", etiqueta: "Anulados", incluye: (f) => f.estadoViaje === "ANULADO" },
  { id: "errores", etiqueta: "Con error", incluye: (f) => ERRORES.includes(f.estadoViaje) },
];

/** Nombre de remitente o destinatario y debajo su NIT o CC. */
const persona = (tipo: string | null, nit: string | null, nombre: string | null) => (
  <>
    <span className="principal">{nombre ?? "-"}</span>
    {nit && (
      <span className="dato-sec">
        {tipo === "N" ? "NIT" : tipo === "C" ? "CC" : tipo} {nit}
      </span>
    )}
  </>
);

const COLUMNAS: Columna<FilaConsecutivo>[] = [
  { id: "fecha", titulo: "Fecha planillada", valor: (f) => f.fechaPlanillada, celda: (f) => dia(f.fechaPlanillada) },
  { id: "mes", titulo: "Mes", filtrable: true, valor: (f) => mesDe(f.fechaPlanillada), celda: (f) => mesDe(f.fechaPlanillada) },
  { id: "placa", titulo: "Placa", filtrable: true, valor: (f) => f.placa, celda: (f) => <span className="principal">{f.placa}</span> },
  {
    id: "cliente",
    titulo: "Empresa",
    filtrable: true,
    valor: (f) => f.cliente,
    celda: (f) => (
      <>
        {f.cliente ?? "-"}
        {f.pesoReal !== null && <span className="dato-sec">{f.pesoReal.toLocaleString("es-CO")} kg</span>}
      </>
    ),
  },
  {
    id: "valor",
    titulo: "Valor manifiesto",
    alinear: "derecha",
    valor: (f) => f.valorManifiesto ?? 0,
    celda: (f) => (f.valorManifiesto === null ? "-" : moneda(f.valorManifiesto)),
  },
  {
    id: "facturar",
    titulo: "Valor a facturar",
    alinear: "derecha",
    valor: (f) => f.valorFacturar ?? 0,
    celda: (f) => (f.valorFacturar === null ? <span className="dato-sec">Sin tarifa</span> : moneda(f.valorFacturar)),
  },
  {
    id: "fopat",
    titulo: "FOPAT 0,1%",
    alinear: "derecha",
    valor: (f) => f.retencionFopat ?? 0,
    celda: (f) => (f.retencionFopat === null ? "-" : moneda(f.retencionFopat)),
  },
  {
    id: "citas",
    titulo: "Cita cargue y descargue",
    valor: (f) => `Cargue ${fechaHora(f.citaCargue)} Descargue ${fechaHora(f.citaDescargue)}`,
    celda: (f) => (
      <>
        <span>Cargue {fechaHora(f.citaCargue)}</span>
        <span className="dato-sec">Descargue {fechaHora(f.citaDescargue)}</span>
      </>
    ),
  },
  {
    id: "manifiesto",
    titulo: "N° manifiesto",
    valor: (f) => f.consecutivoManifiesto,
    celda: (f) => <span className="codigo principal">{f.consecutivoManifiesto ?? "-"}</span>,
  },
  {
    id: "remesa",
    titulo: "N° remesa",
    valor: (f) => f.consecutivoRemesa,
    buscar: (f) => f.remision,
    celda: (f) => (
      <>
        <span className="codigo">{f.consecutivoRemesa ?? "-"}</span>
        {f.remision && <span className="dato-sec">Rem. {f.remision}</span>}
        <LinksViaje remisionUrl={f.remisionUrl} facturaUrl={f.facturaUrl} />
      </>
    ),
  },
  { id: "radicado", titulo: "Radicado remesa", valor: (f) => f.radicadoRemesa, celda: (f) => <span className="codigo">{f.radicadoRemesa ?? "-"}</span> },
  {
    id: "estado",
    titulo: "Estado",
    filtrable: true,
    valor: (f) => estadoFila(f),
    celda: (f) => (
      <>
        <Pastilla tono={tonoFila(f)}>{estadoFila(f)}</Pastilla>
        {!!f.faltan?.length && <span className="dato-sec">Falta: {f.faltan.join(", ")}</span>}
      </>
    ),
  },
  {
    id: "cargue",
    titulo: "Municipio de cargue",
    filtrable: true,
    valor: (f) => f.municipioCargue ?? f.codMunicipioCargue,
    celda: (f) => (
      <>
        {f.municipioCargue ?? "-"}
        {f.codMunicipioCargue && <span className="dato-sec codigo">{f.codMunicipioCargue}</span>}
      </>
    ),
  },
  { id: "producto", titulo: "Producto transportado", filtrable: true, valor: (f) => f.producto, celda: (f) => f.producto ?? "-" },
  {
    id: "remitente",
    titulo: "Remitente",
    valor: (f) => `${f.remitenteNombre ?? ""} ${f.remitenteNit ?? ""}`,
    celda: (f) => persona(f.remitenteTipoId, f.remitenteNit, f.remitenteNombre),
  },
  {
    id: "descargue",
    titulo: "Municipio de descargue",
    filtrable: true,
    valor: (f) => f.municipioDescargue ?? f.codMunicipioDescargue,
    celda: (f) => (
      <>
        {f.municipioDescargue ?? "-"}
        {f.codMunicipioDescargue && <span className="dato-sec codigo">{f.codMunicipioDescargue}</span>}
      </>
    ),
  },
  {
    id: "destinatario",
    titulo: "Destinatario",
    valor: (f) => `${f.destinatarioNombre ?? ""} ${f.destinatarioNit ?? ""}`,
    celda: (f) => persona(f.destinatarioTipoId, f.destinatarioNit, f.destinatarioNombre),
  },
  {
    id: "anticipo",
    titulo: "Anticipo",
    alinear: "derecha",
    valor: (f) => f.valorAnticipo ?? 0,
    celda: (f) => (f.valorAnticipo === null ? "-" : moneda(f.valorAnticipo)),
  },
  { id: "conductor", titulo: "Conductor", filtrable: true, valor: (f) => f.conductor, celda: (f) => f.conductor ?? "-" },
];

/**
 * Libro de consecutivos de manifiestos y remesas: una fila por remesa, con
 * las columnas de la hoja de control que llevaba la empresa. El viaje de
 * varias remesas ocupa varias filas (00006193, 00006193B...); el valor del
 * manifiesto y el FOPAT van solo en la primera. Clic en una fila abre todo lo
 * que se registro al despachar.
 */
export default function LibroConsecutivos({ alAbrirViaje }: { alAbrirViaje: (viajeId: number) => void }) {
  const { datos, cargando, error, recargar } = useDatos(() => api.getConsecutivos(), []);
  const [completando, setCompletando] = useState<FilaConsecutivo | null>(null);
  if (cargando && !datos) return <Cargando que="los consecutivos" />;
  if (error) return <ErrorCarga mensaje={error} alReintentar={recargar} />;
  return (
    <>
      <TablaDatos
        filas={datos ?? []}
        columnas={COLUMNAS}
        clave={(f) => f.remesaId}
        pestanas={PESTANAS}
        // Excel como el de la empresa (una hoja por mes) con lo filtrado.
        alExportar={(filas) => descargarConsecutivos(filas, `consecutivos-manifiestos-remesas-${new Date().toISOString().slice(0, 10)}`)}
        placeholderBusqueda="Buscar placa, numero, remision, radicado, NIT..."
        vacio="No hay remesas con estos criterios."
        // Los viajes sin manifiesto no tienen despacho que abrir: se completan sus datos de carga.
        alClicFila={(f) => (f.sinManifiesto ? setCompletando(f) : alAbrirViaje(f.viajeId))}
      />
      {completando && (
        <VentanaCarga
          fila={completando}
          alCerrar={() => setCompletando(null)}
          alGuardar={() => {
            setCompletando(null);
            recargar();
          }}
        />
      )}
    </>
  );
}

/** Etiqueta de un tercero en el buscador: nombre, sede o ciudad y NIT. */
const etiquetaTercero = (t: Tercero) => `${t.nombre}${t.nombreSede ? ` · ${t.nombreSede}` : ""}${t.ciudad ? ` (${t.ciudad})` : ""} · ${t.nit}`;

/**
 * Datos de carga de un viaje sin manifiesto, para completarlos o corregirlos:
 * al elegir el remitente o el destinatario del catalogo se ponen su NIT y el
 * municipio de cargue o descargue (se pueden cambiar). Lo que se deje vacio
 * vuelve a lo que sale de las reglas.
 */
function VentanaCarga({ fila, alCerrar, alGuardar }: { fila: FilaConsecutivo; alCerrar: () => void; alGuardar: () => void }) {
  const terceros = useDatos(() => api.getTerceros(), []);
  const [v, setV] = useState({
    codMunicipioCargue: fila.codMunicipioCargue ?? "",
    producto: fila.producto ?? "",
    remitenteTipoId: fila.remitenteTipoId ?? "N",
    remitenteNit: fila.remitenteNit ?? "",
    remitenteNombre: fila.remitenteNombre ?? "",
    codMunicipioDescargue: fila.codMunicipioDescargue ?? "",
    destinatarioTipoId: fila.destinatarioTipoId ?? "N",
    destinatarioNit: fila.destinatarioNit ?? "",
    destinatarioNombre: fila.destinatarioNombre ?? "",
  });
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const cambiar = (n: Partial<typeof v>) => setV({ ...v, ...n });
  const lista = terceros.datos ?? [];
  const elegir = (lado: "remitente" | "destinatario", id: number | null) => {
    const t = lista.find((x) => x.id === id);
    if (!t) return;
    if (lado === "remitente")
      cambiar({
        remitenteTipoId: t.codTipoId || "N",
        remitenteNit: t.nit,
        remitenteNombre: t.nombre,
        codMunicipioCargue: t.codMunicipioRndc ?? v.codMunicipioCargue,
      });
    else
      cambiar({
        destinatarioTipoId: t.codTipoId || "N",
        destinatarioNit: t.nit,
        destinatarioNombre: t.nombre,
        codMunicipioDescargue: t.codMunicipioRndc ?? v.codMunicipioDescargue,
      });
  };
  const guardar = async () => {
    setEnviando(true);
    setAviso(null);
    try {
      await api.guardarCargaSinManifiesto(fila.cuadroViajeId!, v);
      alGuardar();
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setEnviando(false);
    }
  };
  const persona = (lado: "remitente" | "destinatario") => {
    const tipo = lado === "remitente" ? "remitenteTipoId" : "destinatarioTipoId";
    const nit = lado === "remitente" ? "remitenteNit" : "destinatarioNit";
    const nombre = lado === "remitente" ? "remitenteNombre" : "destinatarioNombre";
    return (
      <>
        <div style={{ gridColumn: "1 / -1" }}>
          <label>{lado === "remitente" ? "Remitente (quien entrega la carga)" : "Destinatario (quien la recibe)"}</label>
          <ComboBuscable
            opciones={lista}
            valor={null}
            alCambiar={(id) => elegir(lado, id === null ? null : Number(id))}
            obtenerId={(t) => t.id}
            obtenerEtiqueta={etiquetaTercero}
            placeholder="Busca en los terceros por nombre o NIT..."
          />
        </div>
        <div>
          <label>Tipo de documento</label>
          <select value={v[tipo]} onChange={(e) => cambiar({ [tipo]: e.target.value })}>
            <option value="N">NIT</option>
            <option value="C">Cedula</option>
          </select>
        </div>
        <div>
          <label>Numero</label>
          <input value={v[nit]} inputMode="numeric" onChange={(e) => cambiar({ [nit]: e.target.value })} />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label>Nombre</label>
          <input value={v[nombre]} onChange={(e) => cambiar({ [nombre]: e.target.value })} />
        </div>
      </>
    );
  };
  return (
    <Modal
      titulo={`Datos de carga · ${fila.placa ?? ""} · ${fila.cliente ?? ""}`}
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" disabled={enviando} onClick={guardar}>
            {enviando ? "Guardando..." : "Guardar"}
          </button>
        </>
      }
    >
      {aviso && <div className="alert danger">{aviso}</div>}
      {!!fila.faltan?.length && <div className="alert warning">Falta: {fila.faltan.join(", ")}.</div>}
      <div className="inventario-form">
        {persona("remitente")}
        <div>
          <label>Codigo municipio de cargue (DIVIPOLA)</label>
          <input value={v.codMunicipioCargue} inputMode="numeric" placeholder="Ej.: 76001" onChange={(e) => cambiar({ codMunicipioCargue: e.target.value })} />
        </div>
        <div>
          <label>Producto transportado</label>
          <input value={v.producto} onChange={(e) => cambiar({ producto: e.target.value.toUpperCase() })} />
        </div>
        {persona("destinatario")}
        <div>
          <label>Codigo municipio de descargue (DIVIPOLA)</label>
          <input
            value={v.codMunicipioDescargue}
            inputMode="numeric"
            placeholder="Ej.: 25473"
            onChange={(e) => cambiar({ codMunicipioDescargue: e.target.value })}
          />
        </div>
      </div>
      <div className="dato-sec" style={{ marginTop: "0.6rem" }}>
        Al elegir el remitente o el destinatario se ponen su NIT y su municipio. Lo que dejes vacio vuelve a lo que SOFI deduce del viaje.
      </div>
    </Modal>
  );
}

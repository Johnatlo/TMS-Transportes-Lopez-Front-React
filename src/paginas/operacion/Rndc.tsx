/**
 * Pantalla RNDC: libro de consecutivos de manifiestos y remesas (con su Excel),
 * lista de despachos con las acciones de cada viaje e historial de los errores
 * del RNDC al despachar.
 */
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../../api/cliente";
import { useDatos } from "../../ganchos/useDatos";
import { Cargando, ErrorCarga } from "../../componentes/Estado";
import { esReintentable } from "../../componentes/ReintentarViaje";
import AnularViaje, { esAnulable } from "../../componentes/AnularViaje";
import CumplirViaje, { esCumplible } from "../../componentes/CumplirViaje";
import VentanaDocumentosViaje from "../../componentes/DocumentosViaje";
import DetalleViaje from "../../componentes/DetalleViaje";
import LibroConsecutivos from "../../componentes/LibroConsecutivos";
import ErroresRndc from "../../componentes/ErroresRndc";
import EstadoSincronizacion from "../../componentes/EstadoSincronizacion";
import TablaDatos, { Pastilla } from "../../componentes/TablaDatos";
import type { Columna, PestanaTabla } from "../../componentes/TablaDatos";
import type { Viaje } from "../../api/tipos";
import { ERRORES, ETIQUETA_ESTADO, tonoEstado } from "./estadosViaje";
import LinksViaje from "../../componentes/LinksViaje";
import { fechaHora, moneda } from "../../formato";

/**
 * Pantalla RNDC. Tres vistas: "Consecutivos manifiestos y remesas" (la de
 * entrada: una fila por remesa, como el libro de control, con su Excel),
 * "Viajes despachados" (uno por fila, con su estado, plazo del cumplido y
 * acciones: imprimir, cumplir, corregir y reintentar, anular) y "Errores del
 * RNDC" (cada rechazo al despachar, ver ErroresRndc.tsx). Clic en una fila
 * abre todo lo que se registro al despachar.
 */
export default function Historial() {
  const { datos, cargando, error, recargar } = useDatos(
    () => api.getHistorial(),
    [],
  );
  // Reintentar abre el viaje completo en Despachar: ahi se puede corregir
  // cualquier dato (cargas, citas, valores, via, FOPAT) antes de reenviarlo.
  const navegar = useNavigate();
  /** Viaje abierto en la ventana de anulacion. */
  const [anulando, setAnulando] = useState<Viaje | null>(null);
  /** Viaje cuyos documentos (manifiesto y remesas) se van a imprimir. */
  const [imprimiendo, setImprimiendo] = useState<Viaje | null>(null);
  /** Viaje abierto en la ventana de cumplido. */
  const [cumpliendo, setCumpliendo] = useState<Viaje | null>(null);
  /** Viaje abierto en la ventana de detalle (clic en una fila). */
  const [viendo, setViendo] = useState<number | null>(null);
  /** Viajes (uno por fila), libro de consecutivos (una fila por remesa) o errores del RNDC. */
  const [vista, setVista] = useState<"viajes" | "consecutivos" | "errores">("consecutivos");
  // ?documentos=<id del viaje>: abre sus documentos (desde la alerta de contingencia).
  const [parametros, setParametros] = useSearchParams();
  useEffect(() => {
    const id = Number(parametros.get("documentos"));
    const v = id && datos ? datos.find((x) => x.id === id) : null;
    if (v) {
      setImprimiendo(v);
      setParametros({}, { replace: true });
    }
  }, [parametros, datos, setParametros]);

  // Solo la primera carga muestra "Cargando". Las recargas (despues de cumplir,
  // anular o reintentar) dejan la tabla y la ventana abierta en pantalla: si se
  // desmontaran, la ventana volveria a abrir con los datos viejos del viaje.
  if (cargando && !datos) return <Cargando que="historial" />;
  if (error) return <ErrorCarga mensaje={error} alReintentar={recargar} />;

  const viajes = datos ?? [];

  const columnas: Columna<Viaje>[] = [
    {
      id: "viaje",
      titulo: "Viaje",
      etiquetaMovil: null,
      claseCelda: "celda-viaje",
      valor: (v) => v.id,
      celda: (v) => (
        <>
          <span className="principal">#{v.id}</span>
          {v.origen === "PORTAL" ? (
            <Pastilla tono="neutro">Portal RNDC</Pastilla>
          ) : (
            v.creadoPorNombre && <span className="dato-sec">por {v.creadoPorNombre}</span>
          )}
        </>
      ),
    },
    {
      id: "cargue",
      titulo: "Cargue",
      valor: (v) => v.fechaHoraCargue,
      celda: (v) => fechaHora(v.fechaHoraCargue),
    },
    {
      id: "estado",
      titulo: "Estado",
      filtrable: true,
      valor: (v) => ETIQUETA_ESTADO[v.estado] ?? v.estado,
      celda: (v) => (
        <>
          <Pastilla tono={tonoEstado(v.estado)}>
            {ETIQUETA_ESTADO[v.estado] ?? v.estado}
          </Pastilla>
          {v.plazoCumplido && (
            <PlazoCumplido dias={v.plazoCumplido.diasHabilesRestantes} />
          )}
          {v.estado === "CUMPLIDO" && v.cumplidoPorNombre && (
            <span className="dato-sec">por {v.cumplidoPorNombre}</span>
          )}
        </>
      ),
    },
    {
      id: "manifiesto",
      titulo: "Manifiesto",
      valor: (v) => v.consecutivoManifiesto,
      buscar: (v) => v.remisiones,
      celda: (v) => (
        <>
          <span className="codigo principal">
            {v.consecutivoManifiesto ?? "-"}
          </span>
          {v.numeroManifiestoRndc && (
            <span className="dato-sec">Radicado {v.numeroManifiestoRndc}</span>
          )}
          {v.remisiones && <span className="dato-sec">Rem. {v.remisiones}</span>}
          <LinksViaje remisionUrl={v.remisionUrls} facturaUrl={v.facturaUrls} />
          {v.radicadoAnulacion && (
            <span className="dato-sec">
              Anulado: radicado {v.radicadoAnulacion}
            </span>
          )}
          {v.estado === "ANULADO" && v.anuladoPorNombre && (
            <span className="dato-sec">
              Anulado por {v.anuladoPorNombre}
              {v.fechaAnulacion ? ` · ${fechaHora(v.fechaAnulacion)}` : ""}
            </span>
          )}
        </>
      ),
    },
    {
      id: "creadoPor",
      titulo: "Despachado por",
      filtrable: true,
      valor: (v) => (v.origen === "PORTAL" ? "Portal RNDC" : v.creadoPorNombre ?? "Sin usuario"),
      celda: (v) => (v.origen === "PORTAL" ? "Portal RNDC" : v.creadoPorNombre ?? "-"),
    },
    {
      id: "flete",
      titulo: "Flete",
      alinear: "derecha",
      valor: (v) => v.valorFleteReal ?? 0,
      celda: (v) => moneda(v.valorFleteReal),
    },
    {
      id: "fopat",
      titulo: "FOPAT",
      alinear: "derecha",
      valor: (v) => v.retencionFopat ?? 0,
      celda: (v) => moneda(v.retencionFopat),
    },
    {
      id: "error",
      titulo: "Error",
      etiquetaMovil: null,
      claseCelda: (v) => `celda-error ${v.mensajeError ? "" : "sin-error"}`,
      valor: (v) => v.mensajeError ?? "",
      // El error completo se ve en la ventana; aqui solo el comienzo.
      celda: (v) =>
        v.mensajeError ? (
          <span className="dato-sec" title={v.mensajeError}>
            {v.codigoError ? `${v.codigoError}: ` : ""}
            {v.mensajeError.slice(0, 110)}
            {v.mensajeError.length > 110 ? "..." : ""}
          </span>
        ) : (
          "-"
        ),
    },
    {
      id: "acciones",
      titulo: "",
      etiquetaMovil: null,
      claseCelda: "celda-acciones",
      // Los botones no abren tambien el detalle de la fila.
      celda: (v) => (
        <span className="acciones-fila" onClick={(e) => e.stopPropagation()}>
          {/* Tambien sin radicado (RNDC caido): ahi se ofrece el manifiesto de contingencia. */}
          {v.estado !== "ANULADO" && (v.estado === "CONFIRMADO" || v.estado === "CUMPLIDO" || v.origen !== "PORTAL") && (
            <button className="btn-primary" onClick={() => setImprimiendo(v)}>
              Imprimir
            </button>
          )}
          {esCumplible(v) && (
            <button className="btn-secondary" onClick={() => setCumpliendo(v)}>
              Cumplir
            </button>
          )}
          {esReintentable(v) && (
            <button
              className="btn-primary"
              onClick={() => navegar(`/despacho?viaje=${v.id}`)}
            >
              Corregir y reintentar
            </button>
          )}
          {esAnulable(v) && (
            <button className="btn-secondary" onClick={() => setAnulando(v)}>
              {v.estado === "ANULACION_ERROR"
                ? "Reintentar anulacion"
                : "Anular"}
            </button>
          )}
        </span>
      ),
    },
  ];

  return (
    <>
      {/* Lo hecho en el portal del RNDC entra solo, cada 10 minutos. */}
      <EstadoSincronizacion alSincronizar={recargar} />
      <div className="tabla-pestanas selector-vista">
        <button
          className={vista === "consecutivos" ? "activa" : ""}
          onClick={() => setVista("consecutivos")}
        >
          Consecutivos manifiestos y remesas
        </button>
        <button
          className={vista === "viajes" ? "activa" : ""}
          onClick={() => setVista("viajes")}
        >
          Viajes despachados
        </button>
        <button
          className={vista === "errores" ? "activa" : ""}
          onClick={() => setVista("errores")}
        >
          Errores del RNDC
        </button>
      </div>
      <div className="panel">
        {vista === "consecutivos" ? (
          <LibroConsecutivos alAbrirViaje={setViendo} />
        ) : vista === "errores" ? (
          <ErroresRndc alAbrirViaje={setViendo} />
        ) : (
          /* En el celular cada fila se ve como tarjeta (ver .tabla-viajes en estilos.css). */
          <TablaDatos
            filas={viajes}
            columnas={columnas}
            clave={(v) => v.id}
            fechaMes={(v) => v.fechaHoraCargue}
            pestanas={PESTANAS_VIAJES}
            claseTabla="tabla-viajes"
            nombreArchivo="viajes"
            placeholderBusqueda="Buscar manifiesto, remision, radicado, error..."
            vacio="No hay viajes con estos criterios."
            alClicFila={(v) => setViendo(v.id)}
          />
        )}
      </div>

      {viendo !== null && (
        <DetalleViaje viajeId={viendo} alCerrar={() => setViendo(null)} />
      )}

      {imprimiendo && (
        <VentanaDocumentosViaje
          viaje={imprimiendo}
          alCambiar={recargar}
          alCerrar={() => setImprimiendo(null)}
        />
      )}
      {anulando && (
        <AnularViaje
          viaje={anulando}
          alCerrar={() => setAnulando(null)}
          alTerminar={recargar}
        />
      )}
      {cumpliendo && (
        <CumplirViaje
          viaje={cumpliendo}
          alCerrar={() => setCumpliendo(null)}
          alTerminar={recargar}
        />
      )}
    </>
  );
}

/** Dias habiles que quedan para cumplir, en la columna de estado. */
function PlazoCumplido({ dias }: { dias: number }) {
  if (dias < 0)
    return (
      <span className="plazo-cumplido vencido">
        Cumplido vencido ({-dias} d)
      </span>
    );
  if (dias <= 1)
    return (
      <span className="plazo-cumplido pronto">
        Cumplir: queda{dias === 1 ? " 1 dia" : "n 0 dias"}
      </span>
    );
  return (
    <span className="plazo-cumplido ok">Cumplir en {dias} dias habiles</span>
  );
}

/** Pestanas de Viajes, como "In progress / Closed / All" del ejemplo. */
const PESTANAS_VIAJES: PestanaTabla<Viaje>[] = [
  {
    id: "curso",
    etiqueta: "En curso",
    incluye: (v) => v.estado === "CONFIRMADO",
  },
  {
    id: "errores",
    etiqueta: "Con error",
    incluye: (v) => ERRORES.includes(v.estado),
  },
  {
    id: "cumplidos",
    etiqueta: "Cumplidos",
    incluye: (v) => v.estado === "CUMPLIDO",
  },
  {
    id: "anulados",
    etiqueta: "Anulados",
    incluye: (v) => v.estado === "ANULADO",
  },
  { id: "todos", etiqueta: "Todos", incluye: () => true },
];

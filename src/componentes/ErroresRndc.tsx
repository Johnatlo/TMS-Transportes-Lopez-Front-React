/**
 * Historial de los errores del RNDC al despachar (pantalla RNDC > Errores del
 * RNDC). Cada rechazo de una remesa o del manifiesto queda con la hora, el
 * codigo, el mensaje, la placa, el conductor, quien despacho y si el viaje
 * paso despues (y cuanto tardo). Arriba, cuantas veces salio cada codigo.
 *
 * "Registrado en el RNDC desde SOFI" es la ultima vez que el conductor se
 * registro alla con el boton del catalogo antes del error. Lo que se haga en
 * el portal del RNDC (abrir el conductor y darle guardar) no se ve aqui.
 */
import { api } from "../api/cliente";
import type { ErrorRndc } from "../api/tipos";
import { useDatos } from "../ganchos/useDatos";
import { Cargando, ErrorCarga } from "./Estado";
import TablaDatos, { Pastilla } from "./TablaDatos";
import type { Columna, PestanaTabla } from "./TablaDatos";
import { fechaHora } from "../formato";

/** Tiempo entre dos fechas ISO en texto corto: "5 min", "2 h 10 min", "3 d 4 h". */
export function tiempoEntre(desde: string, hasta: string): string {
  const min = Math.max(0, Math.round((Date.parse(hasta) - Date.parse(desde)) / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d} d ${h % 24} h` : `${d} d`;
}

/** Si el viaje paso despues del error: "Si, a los 5 min", "Si" (por otro camino), "Anulado" o "Aun no". */
export function pasoDespues(e: Pick<ErrorRndc, "en" | "resueltoEn" | "estadoViaje">): { texto: string; resuelto: boolean } {
  if (e.resueltoEn) return { texto: `Sí, a los ${tiempoEntre(e.en, e.resueltoEn)}`, resuelto: true };
  if (e.estadoViaje === "CONFIRMADO" || e.estadoViaje === "CUMPLIDO") return { texto: "Sí", resuelto: true };
  if (e.estadoViaje === "ANULADO") return { texto: "Anulado", resuelto: true };
  return { texto: "Aún no", resuelto: false };
}

/** Cuantas veces salio cada codigo (los que no traen codigo van como "Sin código"), de mas a menos. */
export function conteoPorCodigo(errores: Pick<ErrorRndc, "codigo">[]): Array<[string, number]> {
  const conteo = new Map<string, number>();
  for (const e of errores) conteo.set(e.codigo ?? "Sin código", (conteo.get(e.codigo ?? "Sin código") ?? 0) + 1);
  return [...conteo].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

const PESTANAS: PestanaTabla<ErrorRndc>[] = [
  { id: "todos", etiqueta: "Todos", incluye: () => true },
  { id: "pendientes", etiqueta: "Sin resolver", incluye: (e) => !pasoDespues(e).resuelto },
  { id: "resueltos", etiqueta: "Resueltos", incluye: (e) => pasoDespues(e).resuelto },
];

/** Historial de errores del RNDC. Clic en una fila abre el viaje. */
export default function ErroresRndc({ alAbrirViaje }: { alAbrirViaje: (viajeId: number) => void }) {
  const carga = useDatos(() => api.getErroresRndc(), []);
  if (carga.cargando && !carga.datos) return <Cargando que="los errores del RNDC" />;
  if (carga.error || !carga.datos) return <ErrorCarga mensaje={carga.error ?? "Sin datos"} alReintentar={carga.recargar} />;
  const errores = carga.datos;

  const columnas: Columna<ErrorRndc>[] = [
    { id: "en", titulo: "Fecha y hora", valor: (e) => e.en, celda: (e) => fechaHora(e.en), prioridad: 0 },
    {
      id: "codigo",
      titulo: "Código",
      valor: (e) => e.codigo ?? "Sin código",
      filtrable: true,
      celda: (e) => <Pastilla tono={e.codigo ? "error" : "neutro"}>{e.codigo ?? "Sin código"}</Pastilla>,
      prioridad: 0,
    },
    {
      id: "documento",
      titulo: "Documento",
      valor: (e) => `${e.documento === "MANIFIESTO" ? "Manifiesto" : "Remesa"} ${e.numero ?? ""}`.trim(),
      celda: (e) => (
        <>
          {e.documento === "MANIFIESTO" ? "Manifiesto" : "Remesa"} <strong>{e.numero ?? "-"}</strong>
          <span className="dato-sec">Viaje #{e.viajeId}</span>
        </>
      ),
    },
    { id: "placa", titulo: "Placa", valor: (e) => e.placa, filtrable: true, celda: (e) => e.placa ?? "-" },
    {
      id: "conductor",
      titulo: "Conductor",
      valor: (e) => e.conductor,
      filtrable: true,
      celda: (e) => (
        <>
          {e.conductor ?? "-"}
          <span className="dato-sec">
            {e.conductorRndcEn ? `Registrado en el RNDC desde SOFI: ${fechaHora(e.conductorRndcEn)}` : "Nunca registrado desde SOFI"}
          </span>
        </>
      ),
    },
    {
      id: "mensaje",
      titulo: "Mensaje del RNDC",
      valor: (e) => e.mensaje,
      celda: (e) => (
        <span title={e.mensaje ?? undefined} style={{ whiteSpace: "pre-line" }}>
          {e.mensaje && e.mensaje.length > 180 ? `${e.mensaje.slice(0, 180)}…` : (e.mensaje ?? "-")}
        </span>
      ),
    },
    {
      id: "paso",
      titulo: "¿Pasó después?",
      valor: (e) => pasoDespues(e).texto,
      filtrable: true,
      celda: (e) => {
        const p = pasoDespues(e);
        return <Pastilla tono={p.resuelto ? "ok" : "aviso"}>{p.texto}</Pastilla>;
      },
    },
    { id: "usuario", titulo: "Quién despachó", valor: (e) => e.usuario, filtrable: true, celda: (e) => e.usuario ?? "-" },
  ];

  const conteo = conteoPorCodigo(errores);
  return (
    <>
      <p className="dato-sec" style={{ margin: 0, padding: "0.8rem 1rem 0" }}>
        Cada vez que el RNDC rechaza una remesa o un manifiesto al despachar queda aquí, aunque después se reintente y pase. Se guarda desde el 09/12/2026.
        {conteo.length > 0 && (
          <>
            {" "}
            Más frecuentes:{" "}
            {conteo
              .slice(0, 6)
              .map(([c, n]) => `${c} (${n})`)
              .join(" · ")}
            .
          </>
        )}
      </p>
      <TablaDatos
        filas={errores}
        columnas={columnas}
        clave={(e) => e.id}
        fechaMes={(e) => e.en}
        pestanas={PESTANAS}
        nombreArchivo="errores-rndc"
        placeholderBusqueda="Buscar código, placa, conductor, mensaje..."
        vacio="No hay errores del RNDC con estos criterios."
        alClicFila={(e) => alAbrirViaje(e.viajeId)}
      />
    </>
  );
}

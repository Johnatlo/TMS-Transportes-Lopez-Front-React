/**
 * Boton "Cruzar a mano" de la columna Cruce de Anticipos (por tanqueo y por
 * tramo): cruza el tanqueo sin la relacion de la bomba, o quita ese cruce.
 */
import { apiCuadro } from "../../../api/cliente";
import type { AnticipoBomba } from "../../../api/cliente";
import { accionCruceManual } from "./tanqueos";
import type { EstadoCruce } from "./tanqueos";
import { fechaCorta, hoyColombia } from "../../../formato";
import { confirmar } from "../../../componentes/Confirmar";

/**
 * Cruzar a mano (o quitarlo) desde la fila: todos los tramos del tanqueo
 * quedan con la fecha de hoy como cruzados, sin la relacion de la bomba.
 */
export default function BotonCruceManual({
  tramos,
  estado,
  guardar,
}: {
  tramos: AnticipoBomba[];
  estado: EstadoCruce;
  guardar: (accion: () => Promise<AnticipoBomba[]>) => Promise<void>;
}) {
  const accion = accionCruceManual(tramos, estado);
  if (!accion) return null;
  const marcar = (valor: string | null) =>
    guardar(async () => {
      let lista: AnticipoBomba[] = [];
      for (const t of tramos) lista = await apiCuadro.actualizarTramo(t.id, { cruzadoManual: valor });
      return lista;
    });
  return (
    <span onClick={(e) => e.stopPropagation()}>
      {accion === "QUITAR" ? (
        <span className="dato-sec">
          A mano ({fechaCorta(tramos[0].cruzadoManual)}){" "}
          <button
            type="button"
            className="btn-link"
            onClick={async () => (await confirmar("¿Quitar el cruce a mano? Vuelve a depender de sus vales.")) && marcar(null)}
          >
            Quitar
          </button>
        </span>
      ) : (
        <button
          type="button"
          className="btn-link"
          style={{ display: "block" }}
          onClick={async () =>
            (await confirmar(
              `¿Cruzar a mano ${tramos.length > 1 ? "la ida y la vuelta de este tanqueo" : "este anticipo"} con la bomba, sin la relacion de vales?`,
            )) && marcar(hoyColombia())
          }
        >
          Cruzar a mano
        </button>
      )}
    </span>
  );
}

/**
 * "del 27/10 al 26/11": las fechas de un mes con el cierre general (el mismo
 * de las cuentas de los conductores, la nomina, la rentabilidad y el reparto;
 * un cierre movido en Reparto a socios se ve aqui). Mientras carga, el del 26.
 */
import { apiConductores } from "../../api/cliente";
import { useDatos } from "../../ganchos/useDatos";
import { textoPeriodo } from "./calculos";

/** Texto del periodo de un mes ("AAAA-MM"). */
export default function TextoPeriodo({ mes }: { mes: string }) {
  const p = useDatos(() => apiConductores.periodo(mes), [mes]);
  if (!p.datos) return <>{textoPeriodo(mes)}</>;
  const corta = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
  return <>{`del ${corta(p.datos.desde)} al ${corta(p.datos.hasta)}`}</>;
}

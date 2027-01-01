/**
 * Leyenda de los colores de las filas de un cuadro (ver
 * paginas/cobros/cuadro/colorFilas.ts): un cuadrito de cada color con lo que quiere
 * decir en ese cuadro.
 */
import type { ColorFila } from "../paginas/cobros/cuadro/colorFilas";

/** La leyenda: los colores que usa el cuadro, en orden. */
export default function LeyendaColores({ colores }: { colores: Array<[Exclude<ColorFila, null>, string]> }) {
  return (
    <div className="leyenda-colores" aria-label="Colores de las filas">
      {colores.map(([color, texto]) => (
        <span key={color}>
          <i className={color} aria-hidden="true" />
          {texto}
        </span>
      ))}
    </div>
  );
}

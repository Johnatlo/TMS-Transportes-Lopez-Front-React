/**
 * La ficha de indicador del Inicio (como la maqueta D con la letra de la F):
 * una etiqueta de color arriba, la cifra grande en letra fina con su unidad
 * ("605 M", "127 viajes") y el titulo abajo. La usan las cifras de operacion,
 * las de dinero y las fichas de cada modulo arrastrado desde la barra lateral.
 */
import type { ReactNode } from "react";
import { useContador } from "../../ganchos/useContador";

/** Color de la etiqueta de una ficha. */
export type TonoFicha = "acento" | "alerta" | "aviso" | "ok" | "neutro";

/**
 * Cifra corta para que quepa grande: 634.669.761 -> "634,7" "M";
 * 2.644.019.224 -> "2,6" "mil M"; 45.300 -> "45" "mil".
 */
export function cifraCorta(v: number): { valor: string; unidad: string } {
  const a = Math.abs(v);
  const f = (n: number, decimales: number) => n.toLocaleString("es-CO", { maximumFractionDigits: decimales });
  if (a >= 1e9) return { valor: f(v / 1e9, 1), unidad: "mil M" };
  if (a >= 1e6) return { valor: f(v / 1e6, a >= 1e8 ? 0 : 1), unidad: "M" };
  if (a >= 1e4) return { valor: f(Math.round(v / 1e3), 0), unidad: "mil" };
  return { valor: f(Math.round(v), 0), unidad: "" };
}

/** Etiqueta de la variacion contra el periodo anterior: "▲ +12%" o "▼ -8%" (signo y flecha, no solo color). */
export function etiquetaVariacion(v: number | null): { etiqueta: string; tono: TonoFicha } | null {
  if (v === null) return null;
  return v >= 0 ? { etiqueta: `▲ +${v}%`, tono: "ok" } : { etiqueta: `▼ ${v}%`, tono: "alerta" };
}

/** Numero que cuenta hasta su valor al aparecer; los textos van tal cual. */
function Valor({ valor }: { valor: number | string }) {
  const n = useContador(typeof valor === "number" ? valor : 0);
  return <>{typeof valor === "number" ? Math.round(n).toLocaleString("es-CO") : valor}</>;
}

/**
 * Una ficha: etiqueta (opcional), cifra con unidad y titulo. `pesos` pone el
 * "$" pequeno antes de la cifra; `tamano` "grande" es la principal de una
 * tarjeta y "mini" las de al lado.
 */
export function Ficha({
  etiqueta,
  tono = "neutro",
  valor,
  unidad,
  pesos,
  titulo,
  tamano = "normal",
  alerta,
}: {
  etiqueta?: ReactNode;
  tono?: TonoFicha;
  valor: number | string;
  unidad?: string;
  pesos?: boolean;
  titulo: ReactNode;
  tamano?: "grande" | "normal" | "mini";
  /** Cifra en rojo (lo que hay que atender). */
  alerta?: boolean;
}) {
  return (
    <div className={`ficha ficha-${tamano}`}>
      {etiqueta && <span className={`ficha-etiqueta ${tono}`}>{etiqueta}</span>}
      <span className={`ficha-cifra${alerta ? " alerta" : ""}`}>
        {pesos && <span className="ficha-pesos">$</span>}
        <span className="ficha-valor">
          <Valor valor={valor} />
        </span>
        {unidad && <span className="ficha-unidad">{unidad}</span>}
      </span>
      <span className="ficha-titulo">{titulo}</span>
    </div>
  );
}

/** Ficha de pesos: la cifra corta con su unidad ("$634,7 M"). */
export function FichaPesos({ pesos, ...resto }: Omit<Parameters<typeof Ficha>[0], "valor" | "unidad" | "pesos"> & { pesos: number }) {
  const c = cifraCorta(pesos);
  return <Ficha {...resto} valor={c.valor} unidad={c.unidad} pesos />;
}

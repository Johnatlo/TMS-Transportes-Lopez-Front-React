/**
 * Anticipo de la empresa (cliente) en un viaje, como dato para contabilidad en
 * Liquidacion de viajes y en la Cuenta del vehiculo: el valor y su estado
 * (pagado, por cobrar o falta registrar) y la fecha en que lo pago, igual que en el Cuadro pagos.
 */
import { moneda } from "../api/cliente";
import type { EstadoAnticipoEmpresa } from "../api/cliente";
import { fechaCorta } from "../paginas/cuadro/estadosCuadro";
import { Pastilla } from "./TablaDatos";
import type { Columna } from "./TablaDatos";

/** Lo que se necesita del viaje. */
export interface DatosAnticipoEmpresa {
  anticipoEmpresa: number | null;
  anticipoEmpresaFechaPago: string | null;
  estadoAnticipoEmpresa: EstadoAnticipoEmpresa | null;
}

/** El estado en texto (para filtrar y exportar). */
export function textoAnticipoEmpresa(v: DatosAnticipoEmpresa): string {
  switch (v.estadoAnticipoEmpresa) {
    case "PAGADO":
      return "Pagado";
    case "POR_COBRAR":
      return "Por cobrar";
    case "FALTA_REGISTRAR":
      return "Falta registrar";
    default:
      return "No aplica";
  }
}

/** Celda del estado: pastilla; "-" si el viaje no lleva anticipo de la empresa. */
export function EstadoAnticipoEmpresaCelda({ v }: { v: DatosAnticipoEmpresa }) {
  if (!v.estadoAnticipoEmpresa || v.estadoAnticipoEmpresa === "NO_APLICA") return <span className="dato-sec">-</span>;
  const tono = v.estadoAnticipoEmpresa === "PAGADO" ? "ok" : v.estadoAnticipoEmpresa === "POR_COBRAR" ? "aviso" : "error";
  return <Pastilla tono={tono}>{textoAnticipoEmpresa(v)}</Pastilla>;
}

/** Las tres columnas (valor que suma, estado filtrable y fecha de pago), para cualquier tabla de viajes. */
export function columnasAnticipoEmpresa<T extends DatosAnticipoEmpresa>(): Columna<T>[] {
  return [
    {
      id: "anticipoEmpresa",
      titulo: "Anticipo empresa",
      alinear: "derecha",
      sumar: "pesos",
      valor: (v) => v.anticipoEmpresa ?? 0,
      celda: (v) => (v.anticipoEmpresa ? moneda(v.anticipoEmpresa) : <span className="dato-sec">-</span>),
    },
    {
      id: "estadoAnticipoEmpresa",
      titulo: "Estado anticipo empresa",
      filtrable: true,
      valor: (v) => textoAnticipoEmpresa(v),
      celda: (v) => <EstadoAnticipoEmpresaCelda v={v} />,
    },
    {
      id: "fechaPagoAnticipoEmpresa",
      titulo: "Fecha pago anticipo empresa",
      valor: (v) => v.anticipoEmpresaFechaPago ?? "",
      celda: (v) => (v.anticipoEmpresaFechaPago ? fechaCorta(v.anticipoEmpresaFechaPago) : <span className="dato-sec">-</span>),
    },
  ];
}

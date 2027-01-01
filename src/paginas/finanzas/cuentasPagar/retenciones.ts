/**
 * Retenciones de una factura de proveedor, para verlas mientras se escribe.
 * Es la misma regla del servidor (backend/src/retenciones.ts), que es el que
 * las guarda: si cambia alla, cambia aqui.
 *
 * - Retefuente: tarifa del concepto sobre el subtotal SIN IVA, si llega a la
 *   base minima. Al autorretenedor no se le practica.
 * - ReteIVA: tarifa sobre el IVA, si el concepto la lleva, el proveedor es
 *   responsable de IVA y el subtotal llega a la base minima.
 * - ReteICA: por mil sobre el subtotal, si el proveedor la lleva y llega a la
 *   base minima de ICA.
 */
import type { ConceptoRetencion, EdadDeuda, EstadoFacturaProveedor, FormaPago, Proveedor } from "../../../api/cliente";

/** Retenciones calculadas, con por que cada una quedo asi. */
export interface CalculoRetenciones {
  retefuente: number;
  reteiva: number;
  reteica: number;
  motivos: { retefuente: string; reteiva: string; reteica: string };
}

/** Pesos con puntos de miles. */
const pesos = (n: number) => `$ ${Math.round(n).toLocaleString("es-CO")}`;

/** Retenciones de una factura segun el concepto y el proveedor. */
export function calcularRetenciones(
  subtotal: number,
  iva: number,
  concepto: ConceptoRetencion | null | undefined,
  proveedor: Pick<Proveedor, "responsableIva" | "autorretenedor" | "aplicaReteIca"> | null | undefined,
): CalculoRetenciones {
  if (!concepto || !proveedor)
    return { retefuente: 0, reteiva: 0, reteica: 0, motivos: { retefuente: "Sin concepto", reteiva: "Sin concepto", reteica: "Sin concepto" } };
  const llegaBase = subtotal >= concepto.baseMinima;
  const bajoBase = `El subtotal no llega a la base de ${pesos(concepto.baseMinima)}`;

  let retefuente = 0;
  let mFuente: string;
  if (proveedor.autorretenedor) mFuente = "Autorretenedor: no se le retiene";
  else if (concepto.tarifaRetefuente <= 0) mFuente = "El concepto no lleva retefuente";
  else if (!llegaBase) mFuente = bajoBase;
  else {
    retefuente = Math.round((subtotal * concepto.tarifaRetefuente) / 100);
    mFuente = `${concepto.tarifaRetefuente} % de ${pesos(subtotal)}`;
  }

  let reteiva = 0;
  let mIva: string;
  if (!concepto.aplicaReteIva || concepto.tarifaReteIva <= 0) mIva = "El concepto no lleva ReteIVA";
  else if (!proveedor.responsableIva) mIva = "El proveedor no es responsable de IVA";
  else if (iva <= 0) mIva = "La factura no tiene IVA";
  else if (!llegaBase) mIva = bajoBase;
  else {
    reteiva = Math.round((iva * concepto.tarifaReteIva) / 100);
    mIva = `${concepto.tarifaReteIva} % del IVA`;
  }

  let reteica = 0;
  let mIca: string;
  if (!proveedor.aplicaReteIca) mIca = "Al proveedor no se le retiene ICA";
  else if (concepto.tarifaReteIca <= 0) mIca = "El concepto no tiene tarifa de ReteICA";
  else if (subtotal < concepto.baseMinimaIca) mIca = `El subtotal no llega a la base de ${pesos(concepto.baseMinimaIca)}`;
  else {
    reteica = Math.round((subtotal * concepto.tarifaReteIca) / 1000);
    mIca = `${concepto.tarifaReteIca} por mil de ${pesos(subtotal)}`;
  }

  return { retefuente, reteiva, reteica, motivos: { retefuente: mFuente, reteiva: mIva, reteica: mIca } };
}

/** Vencimiento: la fecha de la factura mas los dias de credito. */
export function vencimientoDe(fecha: string, diasCredito: number): string {
  if (!fecha) return "";
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Math.max(0, Math.round(diasCredito)));
  return d.toISOString().slice(0, 10);
}

/** Nombres en pantalla. */
export const NOMBRE_EDAD: Record<EdadDeuda, string> = {
  POR_VENCER: "Por vencer",
  D1_30: "1 a 30 dias",
  D31_60: "31 a 60 dias",
  D61_90: "61 a 90 dias",
  MAS_90: "Mas de 90 dias",
};
export const EDADES = Object.keys(NOMBRE_EDAD) as EdadDeuda[];
export const NOMBRE_ESTADO: Record<EstadoFacturaProveedor, string> = {
  PENDIENTE: "Pendiente",
  PARCIAL: "Abonada",
  VENCIDA: "Vencida",
  PAGADA: "Pagada",
  ANULADA: "Anulada",
};
export const NOMBRE_FORMA_PAGO: Record<FormaPago, string> = {
  TRANSFERENCIA: "Transferencia",
  EFECTIVO: "Efectivo",
  CHEQUE: "Cheque",
  OTRO: "Otro",
};

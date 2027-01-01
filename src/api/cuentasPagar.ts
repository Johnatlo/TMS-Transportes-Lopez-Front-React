/** API: Cuentas por pagar. Se reexporta desde api/cliente.ts. */

import { get, post, put, del } from "./http";
import type { DestinoGasto, EmpresaGasto, Periodicidad } from "./gastos";

/** Concepto de retencion (compras, servicios, honorarios...). */
export interface ConceptoRetencion {
  id: number;
  nombre: string;
  /** Retefuente en porcentaje (2.5 = 2,5 %). */
  tarifaRetefuente: number;
  /** Subtotal (sin IVA) desde el que se retiene la fuente y el IVA. */
  baseMinima: number;
  /** ReteIVA en porcentaje del IVA (15). */
  tarifaReteIva: number;
  aplicaReteIva: boolean;
  /** ReteICA por mil. */
  tarifaReteIca: number;
  baseMinimaIca: number;
  activo: boolean;
}

/** Proveedor con lo que se le debe. */
export interface Proveedor {
  id: number;
  nit: string;
  nombre: string;
  responsableIva: boolean;
  autorretenedor: boolean;
  aplicaReteIca: boolean;
  conceptoId: number | null;
  diasCredito: number;
  contacto: string | null;
  telefono: string | null;
  correo: string | null;
  activo: boolean;
  facturasPendientes: number;
  saldo: number;
}

/** Forma de un pago (sin datos bancarios). */
export type FormaPago = "TRANSFERENCIA" | "EFECTIVO" | "CHEQUE" | "OTRO";
/** Estado de una factura de proveedor. */
export type EstadoFacturaProveedor = "ANULADA" | "PAGADA" | "VENCIDA" | "PARCIAL" | "PENDIENTE";
/** Tramo de edad de la deuda. */
export type EdadDeuda = "POR_VENCER" | "D1_30" | "D31_60" | "D61_90" | "MAS_90";

/** Factura de proveedor con su saldo, estado y pagos. */
export interface FacturaProveedor {
  id: number;
  empresa: EmpresaGasto;
  proveedorId: number;
  proveedor: string;
  nit: string;
  numero: string;
  fecha: string;
  vencimiento: string;
  conceptoId: number | null;
  concepto: string | null;
  subtotal: number;
  iva: number;
  /** Subtotal + IVA: lo que va al gasto. */
  total: number;
  retefuente: number;
  reteiva: number;
  reteica: number;
  retencionesManual: boolean;
  /** Total menos retenciones: lo que se le paga al proveedor. */
  neto: number;
  pagado: number;
  saldo: number;
  estado: EstadoFacturaProveedor;
  edad: EdadDeuda;
  /** Dias de vencida (negativo: faltan para vencer). */
  diasVencida: number;
  descripcion: string;
  gastoId: number | null;
  soporteUrl: string | null;
  anulada: boolean;
  /** De contado (se pago al registrarla) o a credito. */
  contado: boolean;
  creadoPor: string | null;
  creadoEn: string;
  pagos: Array<{ pagoId: number; fecha: string; forma: FormaPago; referencia: string | null; valor: number }>;
  /** Su gasto: categoria, a quien se reparte y como se causa (para editar la factura). */
  gasto: {
    categoria: string;
    destinos: DestinoGasto[];
    forma: "UNICO" | "DIFERIDO";
    causaDesde: string;
    causaCuotas: number;
    periodicidad: Periodicidad;
  } | null;
}

/** Pago a un proveedor y las facturas que abono. */
export interface PagoProveedor {
  id: number;
  empresa: EmpresaGasto;
  proveedorId: number;
  proveedor: string;
  fecha: string;
  forma: FormaPago;
  referencia: string | null;
  valor: number;
  nota: string | null;
  anulado: boolean;
  creadoPor: string | null;
  facturas: Array<{ facturaId: number; numero: string; valor: number }>;
}

/** Lo que se envia para registrar o cambiar una factura de proveedor (con los datos de su gasto). */
export interface DatosFacturaProveedor {
  empresa: EmpresaGasto;
  proveedorId: number;
  numero: string;
  fecha: string;
  vencimiento: string;
  conceptoId: number | null;
  subtotal: number;
  iva: number;
  retencionesManual: boolean;
  retefuente: number;
  reteiva: number;
  reteica: number;
  descripcion: string;
  categoria: string;
  destinos: DestinoGasto[];
  forma: "UNICO" | "DIFERIDO";
  causaDesde?: string;
  causaCuotas?: number;
  periodicidad?: Periodicidad;
  soporteUrl: string | null;
  /** De contado: se registra pagada en el mismo paso. */
  pagoContado?: { fecha: string; forma: FormaPago; referencia: string | null } | null;
  /** El gasto manual del libro que esta factura reemplaza (se anula al guardarla). */
  reemplazaGastoId?: number | null;
}

/** Lo que se envia para registrar un pago. */
export interface DatosPagoProveedor {
  empresa: EmpresaGasto;
  proveedorId: number;
  fecha: string;
  forma: FormaPago;
  referencia: string | null;
  nota: string | null;
  aplicaciones: Array<{ facturaId: number; valor: number }>;
}

/** Cuentas por pagar: proveedores, conceptos de retencion, facturas y pagos. */
export const apiCuentasPagar = {
  /** Conceptos de retencion y proveedores. */
  opciones: () => get<{ conceptos: ConceptoRetencion[]; proveedores: Proveedor[] }>("/cuentas-pagar/opciones"),
  /** Facturas de proveedor con saldo y pagos. */
  facturas: () => get<FacturaProveedor[]>("/cuentas-pagar/facturas"),
  /** Registra una factura y su gasto. */
  crearFactura: (d: DatosFacturaProveedor) => post<FacturaProveedor>("/cuentas-pagar/facturas", d),
  /** Cambia la factura y su gasto. */
  actualizarFactura: (id: number, d: DatosFacturaProveedor) => put<FacturaProveedor>(`/cuentas-pagar/facturas/${id}`, d),
  /** Anula una factura sin pagos y su gasto. */
  anularFactura: (id: number) => del<{ ok: true }>(`/cuentas-pagar/facturas/${id}`),
  /** Elimina la factura del todo, con su gasto y sus pagos (su mes debe estar abierto). */
  eliminarFactura: (id: number) => del<{ ok: true }>(`/cuentas-pagar/facturas/${id}/eliminar`),
  /** Pagos a proveedores. */
  pagos: () => get<PagoProveedor[]>("/cuentas-pagar/pagos"),
  /** Registra un pago (abona a las facturas que se digan). */
  registrarPago: (d: DatosPagoProveedor) => post<PagoProveedor>("/cuentas-pagar/pagos", d),
  /** Corrige un pago: fecha, forma, referencia, nota y a que facturas abona (empresa y proveedor no cambian). */
  actualizarPago: (id: number, d: DatosPagoProveedor) => put<PagoProveedor>(`/cuentas-pagar/pagos/${id}`, d),
  /** Anula un pago: sus facturas vuelven a quedar con saldo. */
  anularPago: (id: number) => del<{ ok: true }>(`/cuentas-pagar/pagos/${id}`),
  /** Crea o cambia un proveedor. */
  guardarProveedor: (d: Partial<Proveedor>, id?: number) =>
    id ? put<Proveedor>(`/cuentas-pagar/proveedores/${id}`, d) : post<Proveedor>("/cuentas-pagar/proveedores", d),
  /** Crea o cambia un concepto de retencion. */
  guardarConcepto: (d: Partial<ConceptoRetencion>, id?: number) =>
    id ? put<ConceptoRetencion>(`/cuentas-pagar/conceptos/${id}`, d) : post<ConceptoRetencion>("/cuentas-pagar/conceptos", d),
};

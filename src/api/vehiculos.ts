/** API: Vehiculos: perfil, mantenimiento, inventario y ordenes de carga. Se reexporta desde api/cliente.ts. */

import { BASE, get, post, put } from "./http";

/** Un viaje reciente del vehiculo. */
export interface ViajePerfil {
  id: number;
  fecha: string;
  empresa: string;
  manifiesto: string | null;
  remision?: string | null;
  /** Link (Drive) de la remision escaneada. */
  remisionUrl?: string | null;
  /** Link (Drive) de la factura. */
  facturaUrl?: string | null;
  conductor: string | null;
  ruta: string | null;
}

/** Perfil de un vehiculo que no es de terceros (ver src/perfilVehiculos.ts del backend). */
export interface PerfilVehiculo {
  id: number;
  placa: string;
  placaRemolque: string | null;
  marca: string | null;
  /** Configuracion RNDC: 3S3, 2S2, 3, 2... */
  configuracion: string | null;
  capacidadKg: number | null;
  pesoVacioKg: number | null;
  grupo: string;
  flota: string;
  conductorHabitual: string | null;
  tieneGps: boolean;
  vencSoat: string | null;
  vencTecno: string | null;
  viajes30Dias: number;
  ultimosViajes: ViajePerfil[];
  ultimoPreoperacional: { fecha: string; conductor: string; aprobo: boolean; respuestas: Record<string, string> } | null;
  preoperacionales: number;
}

/** Compra de inventario (un lote): llantas o repuestos. */
export interface CompraInventario {
  id: number;
  fecha: string;
  tipo: "LLANTA" | "REPUESTO";
  /** Llantas: la marca. Repuestos: que es. */
  descripcion: string;
  /** Medida de la llanta o referencia del repuesto. */
  referencia: string | null;
  cantidad: number;
  costoUnitario: number;
  /** Quien compro (null = la empresa). */
  socioId: number | null;
  socio: string | null;
  proveedor: string | null;
  nota: string | null;
  /** Llantas disponibles o repuestos sin usar. */
  disponibles: number;
}

/** Una llanta numerada por SOFI (LL-0001). */
export interface LlantaInventario {
  id: number;
  numero: string;
  compraId: number;
  marca: string;
  referencia: string | null;
  estado: "DISPONIBLE" | "MONTADA" | "BAJA";
  costo: number;
  socio: string | null;
  fechaCompra: string;
  vehiculoId: number | null;
  placa: string | null;
  /** Posicion en el vehiculo ("llanta-16", la de la vista desde abajo). */
  posicion: string | null;
  montadaDesde: string | null;
  kmMontada: number | null;
  kmAnteriores: number;
  /** Km rodados en total segun el odometro del GPS (null si no se sabe). */
  kmRodados: number | null;
  nota: string | null;
}

/** Repuesto usado en un vehiculo. */
export interface SalidaRepuesto {
  id: number;
  compraId: number;
  descripcion: string;
  vehiculoId: number;
  placa: string;
  /** Pieza de la vista desde abajo (opcional). */
  parte: string | null;
  cantidad: number;
  costo: number;
  fecha: string;
  km: number | null;
  nota: string | null;
}

/** Vehiculo de la flota propia con su odometro del GPS. */
export interface VehiculoInventario {
  id: number;
  placa: string;
  configuracion: string | null;
  odometro: number | null;
  odometroEn: string | null;
}

/** Todo lo de la pantalla de inventario. */
export interface DatosInventario {
  compras: CompraInventario[];
  llantas: LlantaInventario[];
  salidas: SalidaRepuesto[];
  vehiculos: VehiculoInventario[];
  socios: Array<{ id: number; nombre: string }>;
  /** Arreglos y servicios sin repuestos del inventario (los ultimos 300). */
  arreglos: Arreglo[];
}

/** Tipo de arreglo (ver TIPOS_ARREGLO en paginas/flota/inventario/inventarioUtil.ts). */
export type TipoArreglo = "ACEITE" | "FILTROS" | "ENGRASE" | "ALINEACION" | "REVISION" | "ARREGLO" | "OTRO";

/** Un arreglo o servicio de mantenimiento que no saca repuestos del inventario (cambio de aceite, arreglo en el taller...). */
export interface Arreglo {
  id: number;
  vehiculoId: number;
  placa: string;
  /** Pieza de la vista desde abajo (el cambio de aceite va al motor). */
  parte: string | null;
  tipo: TipoArreglo;
  descripcion: string;
  fecha: string;
  km: number | null;
  costo: number;
  socioId: number | null;
  /** Quien lo pago (null = la empresa). */
  socio: string | null;
  taller: string | null;
  nota: string | null;
}

/** Lo de mantenimiento de un vehiculo (GET /inventario/vehiculo/:id). */
export interface MantenimientoVehiculo {
  llantas: LlantaInventario[];
  salidas: SalidaRepuesto[];
  arreglos: Arreglo[];
  /** Odometro del GPS (km) y cuando se leyo. */
  odometro: number | null;
  odometroEn: string | null;
}

/** Movimiento de una llanta. */
export interface MovimientoLlanta {
  tipo: string;
  fecha: string;
  placa: string | null;
  posicion: string | null;
  km: number | null;
  kmRodados: number | null;
  nota: string | null;
}

/** Lo que le toca a un socio de algo usado en un vehiculo. */
export interface LineaCuentaRepuestos {
  que: string;
  fecha: string;
  placa: string;
  costo: number;
  porcentaje: number;
  monto: number;
}

/** Saldo entre dos socios por repuestos (acreedorId null = la empresa). */
export interface SaldoRepuestos {
  deudorId: number;
  deudor: string;
  acreedorId: number | null;
  acreedor: string;
  /** Lo que el deudor ha usado de lo que compro el acreedor. */
  cargado: number;
  /** Lo que el acreedor ha usado de lo del deudor (se cruza). */
  cruzado: number;
  /** Pagos netos del deudor al acreedor. */
  pagado: number;
  saldo: number;
  lineas: LineaCuentaRepuestos[];
}

/** Pago entre socios por repuestos. */
export interface PagoRepuestos {
  id: number;
  fecha: string;
  deudorId: number;
  deudor: string;
  acreedorId: number | null;
  acreedor: string;
  monto: number;
  nota: string | null;
}

/** Cuentas entre socios por repuestos. */
export interface CuentasRepuestos {
  saldos: SaldoRepuestos[];
  pagos: PagoRepuestos[];
  /** Usado en vehiculos sin participacion registrada en esa fecha. */
  sinDueno: Array<{ que: string; fecha: string; placa: string; monto: number }>;
}

/** Cuentas entre socios por repuestos (solo quien ve el reparto de los socios). */
export const apiCuentasRepuestos = {
  /** Saldos, pagos y lo usado sin dueno. */
  ver: () => get<CuentasRepuestos>("/inventario/cuentas"),
  /** Registra un pago entre socios. */
  pagar: (d: Record<string, unknown>) => post<CuentasRepuestos>("/inventario/cuentas/pagos", d),
  /** Anula un pago. */
  anular: (id: number) => post<CuentasRepuestos>(`/inventario/cuentas/pagos/${id}/anular`, {}),
};

/** Orden de carga: vehiculo y conductor asignados a una carga antes del manifiesto (ver backend/src/ordenesCarga.ts). */
export interface OrdenCarga {
  id: number;
  numero: number;
  /** "OC-0007". */
  codigo: string;
  /** PENDIENTE tambien si su manifiesto fallo en el RNDC o se anulo (se puede volver a despachar). */
  estado: "PENDIENTE" | "DESPACHADA" | "ANULADA";
  /** Pendiente hace mas de 3 dias: ya no se junta sola con un manifiesto. */
  vencida: boolean;
  vehiculoId: number;
  placa: string;
  configuracion: string | null;
  remolqueId: number | null;
  remolque: string | null;
  conductorId: number;
  conductor: string;
  cedula: string;
  celularConductor: string | null;
  /** Lugar de cargue (tercero del catalogo). */
  remitenteId: number;
  /** La carga si ya se sabe (cliente y destino); null = se define al despachar. */
  plantillaId: number | null;
  plantilla: string | null;
  cliente: string | null;
  /** Sitio de cargue. */
  cargue: { nombre: string; nit: string; sede: string | null; direccion: string | null; ciudad: string | null };
  origenCodigo: string | null;
  origen: string | null;
  destinatario: string | null;
  destino: string | null;
  producto: string | null;
  /** "AAAA-MM-DD HH:mm" en hora de Colombia. */
  citaCargue: string;
  observaciones: string | null;
  viajeId: number | null;
  manifiesto: string | null;
  creadoEn: string;
  creadoPor: string | null;
  /** El preoperacional del conductor (desde la orden o el del viaje). */
  preop: { id: number; origen: string; aprobo: boolean; en: string } | null;
}

/** Ordenes de carga: crear, mandar al conductor (con el preoperacional), enlace para el cliente y anular. */
export const apiOrdenesCarga = {
  /** Las ultimas ordenes. */
  listar: () => get<OrdenCarga[]>("/ordenes-carga"),
  /** Las pendientes (sin manifiesto), para elegirlas al despachar. */
  pendientes: () => get<OrdenCarga[]>("/ordenes-carga/pendientes"),
  /** Crea una orden. */
  crear: (d: Record<string, unknown>) => post<OrdenCarga>("/ordenes-carga", d),
  /** Corrige una orden pendiente; si cambio el vehiculo o el conductor hay que volver a mandarla. */
  editar: (id: number, d: Record<string, unknown>) => put<{ orden: OrdenCarga; volverAMandar: boolean }>(`/ordenes-carga/${id}`, d),
  /** Arma el mensaje de WhatsApp para el conductor: la orden y el enlace del preoperacional. */
  enviar: (id: number, d: { celular: string }) =>
    post<{ enlaceOrden: string; enlacePreop: string | null; mensaje: string; whatsapp: string | null }>(`/ordenes-carga/${id}/enviar`, d),
  /** El enlace publico de la orden (para el cliente). */
  enlace: (id: number) => get<{ enlace: string }>(`/ordenes-carga/${id}/enlace`),
  /** Anula una orden pendiente. */
  anular: (id: number) => post<OrdenCarga>(`/ordenes-carga/${id}/anular`, {}),
  /** La orden para leer o imprimir. */
  urlDocumento: (id: number) => `${BASE}/ordenes-carga/${id}/documento`,
};

/** Inventario de mantenimiento: compras por lote, llantas y repuestos. */
export const apiInventario = {
  /** Compras, llantas, salidas, vehiculos y socios. */
  todo: () => get<DatosInventario>("/inventario"),
  /** Llantas montadas, repuestos usados y arreglos de un vehiculo, con su odometro. */
  vehiculo: (id: number) => get<MantenimientoVehiculo>(`/inventario/vehiculo/${id}`),
  /** Registra un arreglo o servicio (cambio de aceite, taller...) sin repuestos del inventario. */
  arreglo: (d: Record<string, unknown>) => post<DatosInventario>("/inventario/arreglos", d),
  /** Anula un arreglo mal registrado. */
  anularArreglo: (id: number) => post<DatosInventario>(`/inventario/arreglos/${id}/anular`, {}),
  /** Historial de una llanta. */
  movimientos: (id: number) => get<MovimientoLlanta[]>(`/inventario/llantas/${id}/movimientos`),
  /** Registra una compra (si son llantas, SOFI las numera). */
  comprar: (d: Record<string, unknown>) => post<DatosInventario>("/inventario/compras", d),
  /** Corrige una compra (el tipo no cambia). */
  editarCompra: (id: number, d: Record<string, unknown>) => put<DatosInventario>(`/inventario/compras/${id}`, d),
  /** Anula una compra sin usar. */
  anularCompra: (id: number) => post<DatosInventario>(`/inventario/compras/${id}/anular`, {}),
  /** Monta (o mueve) una llanta en una posicion de un vehiculo. */
  montar: (id: number, d: Record<string, unknown>) => post<DatosInventario>(`/inventario/llantas/${id}/montar`, d),
  /** Desmonta una llanta (queda disponible o de baja). */
  desmontar: (id: number, d: Record<string, unknown>) => post<DatosInventario>(`/inventario/llantas/${id}/desmontar`, d),
  /** Da de baja una llanta disponible. */
  baja: (id: number, d: Record<string, unknown>) => post<DatosInventario>(`/inventario/llantas/${id}/baja`, d),
  /** Usa repuestos de un lote en un vehiculo. */
  usar: (d: Record<string, unknown>) => post<DatosInventario>("/inventario/salidas", d),
  /** Anula una salida (el repuesto vuelve al lote). */
  anularSalida: (id: number) => post<DatosInventario>(`/inventario/salidas/${id}/anular`, {}),
};

/** Perfiles de los vehiculos. */
export const apiVehiculos = {
  /** Todos los vehiculos de los socios y la flota propia. */
  perfiles: () => get<PerfilVehiculo[]>("/catalogo/perfiles-vehiculos"),
  /** El perfil de un vehiculo (con sus ultimos 10 viajes). */
  perfil: (placa: string) => get<PerfilVehiculo>(`/catalogo/perfiles-vehiculos/${encodeURIComponent(placa)}`),
};
